#![cfg_attr(target_os = "windows", windows_subsystem = "windows")]

mod assets;
mod config;
mod db_admin;
mod handlers;
mod logger;
mod media;
mod queue;
mod s3;
mod setup;
mod supabase;
mod tray;
mod updater;
mod webui;
mod webui_setup;
mod win;

use config::ConnectorConfig;
use handlers::{flush_queue_now, handle_request, AppState};
use queue::ActivityQueue;
use serde_json::json;
use std::env;
use std::io::Read;
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use std::sync::{Arc, Mutex};
use std::thread;
use std::time::{Duration, Instant};
use supabase::SupabaseClient;
use tiny_http::{Header, Response, Server, StatusCode};
use tray::run_tray_app;
use updater::{cleanup_old_binary, ConnectorUpdateStatus};
use win::{apply_process_priority, sync_windows_autostart};

fn extract_bearer(headers: &[Header]) -> Option<String> {
    for h in headers {
        let key = h.field.as_str().as_str();
        if key.eq_ignore_ascii_case("x-api-key") {
            let v = h.value.as_str().trim();
            if !v.is_empty() {
                return Some(v.to_string());
            }
        }
        if key.eq_ignore_ascii_case("authorization") {
            let v = h.value.as_str().trim();
            if let Some(rest) = v.strip_prefix("Bearer ").or_else(|| v.strip_prefix("bearer ")) {
                if !rest.trim().is_empty() {
                    return Some(rest.trim().to_string());
                }
            }
        }
    }
    None
}

fn header_value(headers: &[Header], name: &str) -> Option<String> {
    headers.iter().find_map(|h| {
        if h.field.as_str().as_str().eq_ignore_ascii_case(name) {
            Some(h.value.as_str().trim().to_string())
        } else {
            None
        }
    })
}

fn send_control_request(addr: &str, method: &str, path: &str) -> Result<String, String> {
    let url = format!("http://{}{}", addr, path);
    let agent = ureq::AgentBuilder::new()
        .timeout_connect(Duration::from_secs(2))
        .timeout_read(Duration::from_secs(10))
        .build();
    let resp = match method {
        "POST" => agent.post(&url).send_string("{}"),
        _ => agent.get(&url).call(),
    };
    match resp {
        Ok(r) => r.into_string().map_err(|e| format!("Read error: {}", e)),
        Err(ureq::Error::Status(code, r)) => {
            Err(format!("HTTP {}: {}", code, r.into_string().unwrap_or_default()))
        }
        Err(e) => Err(format!("Connector unreachable at {}: {}", addr, e)),
    }
}

fn run_tray_and_server(wait_replace: bool, headless: bool) -> Result<(), String> {
    cleanup_old_binary();
    let cfg = ConnectorConfig::load()?;
    // Persist complete normalized schema on startup so users can edit any flag or endpoint immediately
    let _ = cfg.save();

    apply_process_priority(&cfg.startup_priority);
    if let Ok(exe) = env::current_exe() {
        let _ = sync_windows_autostart(cfg.autostart, &exe);
    }

    let listen_addr = cfg.listen_addr.clone();
    let queue_path = cfg.queue_file_path.clone();
    let offline_persist = cfg.offline_queue_enabled;

    if !wait_replace && send_control_request(&listen_addr, "GET", "/health").is_ok() {
        // Already running quietly in tray
        return Ok(());
    }

    let server = {
        let mut attempts = if wait_replace { 40 } else { 1 };
        loop {
            match Server::http(&listen_addr) {
                Ok(srv) => break srv,
                Err(err) => {
                    attempts -= 1;
                    if attempts == 0 {
                        return Err(format!("Failed binding {}: {}", listen_addr, err));
                    }
                    thread::sleep(Duration::from_millis(100));
                }
            }
        }
    };

    let manifest_url = cfg.update_manifest_url.clone();
    let state = Arc::new(AppState {
        sb: SupabaseClient::new(cfg),
        queue: ActivityQueue::load_or_new(queue_path, offline_persist),
        started_at: Instant::now(),
        requests_served: AtomicU64::new(0),
        running: AtomicBool::new(true),
        update_state: Mutex::new(ConnectorUpdateStatus::initial(manifest_url)),
    });
    let startup_msg = if state.sb.is_offline_mode() {
        format!("chrono-connector started on http://{} (local offline mode)", listen_addr)
    } else {
        format!("chrono-connector started on http://{}", listen_addr)
    };
    state.sb.log("INFO", &startup_msg);

    // Silent startup + periodic update check (respecting localOfflineMode and autoCheckUpdates)
    let update_state_ref = Arc::clone(&state);
    thread::spawn(move || {
        for _ in 0..4 {
            if !update_state_ref.running.load(Ordering::Relaxed) {
                return;
            }
            thread::sleep(Duration::from_secs(1));
        }
        loop {
            if !update_state_ref.running.load(Ordering::Relaxed) {
                return;
            }
            let live_cfg = update_state_ref.sb.get_config();
            if live_cfg.auto_check_updates && !live_cfg.is_offline_mode() {
                let res = updater::check_connector_update(&live_cfg, None);
                if res.available {
                    update_state_ref.sb.log(
                        "INFO",
                        &format!(
                            "Chrono Connector update available: v{}",
                            res.latest_version.as_deref().unwrap_or("")
                        ),
                    );
                }
                let mut guard = update_state_ref
                    .update_state
                    .lock()
                    .unwrap_or_else(|e| e.into_inner());
                *guard = res;
            }
            for _ in 0..43200 {
                if !update_state_ref.running.load(Ordering::Relaxed) {
                    return;
                }
                thread::sleep(Duration::from_secs(2));
            }
        }
    });

    // Background coalescing batch flusher
    let flusher_state = Arc::clone(&state);
    thread::spawn(move || {
        while flusher_state.running.load(Ordering::Relaxed) {
            let live_cfg = flusher_state.sb.get_config();
            let sleep_secs = live_cfg.flush_interval_secs.max(2);
            for _ in 0..sleep_secs {
                if !flusher_state.running.load(Ordering::Relaxed) {
                    return;
                }
                thread::sleep(Duration::from_secs(1));
            }
            if live_cfg.auto_flush_enabled
                && !live_cfg.pause_sync
                && !live_cfg.is_offline_mode()
                && flusher_state.queue.pending_len() > 0
            {
                let _ = flush_queue_now(&flusher_state, false);
            }
        }
    });

    // Bounded worker pool (4 threads) keeps RAM under ~10 MB while serving local HTTP traffic
    let server = Arc::new(server);
    let mut workers = Vec::new();
    for _ in 0..4 {
        let srv = Arc::clone(&server);
        let st = Arc::clone(&state);
        workers.push(thread::spawn(move || {
            while st.running.load(Ordering::Relaxed) {
                let req = match srv.recv_timeout(Duration::from_millis(250)) {
                    Ok(Some(r)) => r,
                    Ok(None) => continue,
                    Err(_) => break,
                };

                let mut req = req;
                let method = req.method().as_str().to_ascii_uppercase();
                let url = req.url().to_string();
                let headers = req.headers().to_vec();
                let content_type = header_value(&headers, "content-type").unwrap_or_default();
                let requested_ws = header_value(&headers, "x-workspace-id");
                let bearer = extract_bearer(&headers);

                let max_read = (st.sb.get_config().media_max_upload_mb.clamp(1, 50) * 1024 * 1024) + (2 * 1024 * 1024);
                let mut body_buf = Vec::new();
                let _ = req
                    .as_reader()
                    .take(max_read)
                    .read_to_end(&mut body_buf);

                let reply = handle_request(
                    &st,
                    &method,
                    &url,
                    &content_type,
                    bearer.as_deref(),
                    requested_ws.as_deref(),
                    &body_buf,
                );

                let ct_header =
                    Header::from_bytes(&b"Content-Type"[..], reply.content_type.as_bytes()).unwrap();
                let mut resp = if let Some(owned) = reply.owned_bytes {
                    Response::from_data(owned).with_status_code(StatusCode(reply.status))
                } else if let Some(raw) = reply.raw_bytes {
                    Response::from_data(raw).with_status_code(StatusCode(reply.status))
                } else {
                    let payload = reply.raw_body.unwrap_or_else(|| {
                        serde_json::to_string(&reply.body)
                            .unwrap_or_else(|_| json!({ "error": "serialization error" }).to_string())
                    });
                    Response::from_string(payload).with_status_code(StatusCode(reply.status))
                }
                .with_header(ct_header);

                if let Some(cc) = reply.cache_control {
                    if let Ok(cc_header) = Header::from_bytes(&b"Cache-Control"[..], cc.as_bytes()) {
                        resp = resp.with_header(cc_header);
                    }
                }
                if let Some(loc) = reply.location {
                    if let Ok(loc_header) = Header::from_bytes(&b"Location"[..], loc.as_bytes()) {
                        resp = resp.with_header(loc_header);
                    }
                }
                let _ = req.respond(resp);
            }
        }));
    }

    if headless {
        while state.running.load(Ordering::Relaxed) {
            thread::sleep(Duration::from_millis(250));
        }
    } else {
        if let Err(err) = run_tray_app(Arc::clone(&state)) {
            state.sb.log("ERROR", &format!("Tray loop failed: {}", err));
        }
        state.running.store(false, Ordering::SeqCst);
    }

    for w in workers {
        let _ = w.join();
    }
    if !state.sb.get_config().pause_sync && !state.sb.is_offline_mode() {
        let _ = flush_queue_now(&state, true);
    }
    state.sb.log("INFO", "chrono-connector stopped cleanly");
    Ok(())
}

fn parse_positional_command(args: &[String]) -> &str {
    let mut i = 0usize;
    while i < args.len() {
        let arg = args[i].as_str();
        if arg == "--config-dir" {
            i += 2;
            continue;
        }
        if arg.starts_with("--") {
            i += 1;
            continue;
        }
        return arg;
    }
    "tray"
}

fn main() {
    let args: Vec<String> = env::args().skip(1).collect();
    let wait_replace = args.iter().any(|a| a == "--replace");
    let headless = args.iter().any(|a| a == "--headless");
    let cmd = parse_positional_command(&args);

    let addr = env::var("CHRONO_CONNECTOR_ADDR")
        .ok()
        .filter(|s| !s.trim().is_empty())
        .or_else(|| ConnectorConfig::load().ok().map(|c| c.listen_addr))
        .unwrap_or_else(|| "127.0.0.1:4789".to_string());

    let res = match cmd {
        "tray" | "daemon" | "serve" => run_tray_and_server(wait_replace, headless),
        "health" | "status" => send_control_request(&addr, "GET", "/connector/stats").map(|_| ()),
        "flush" => send_control_request(&addr, "POST", "/connector/flush").map(|_| ()),
        "reload" => send_control_request(&addr, "POST", "/connector/reload").map(|_| ()),
        "stop" => send_control_request(&addr, "POST", "/connector/shutdown").map(|_| ()),
        _ => Ok(()),
    };

    if res.is_err() {
        std::process::exit(1);
    }
}
