use serde::Serialize;
use std::io::{Read, Write};
use std::net::{SocketAddr, TcpListener, TcpStream};
use std::path::PathBuf;
use std::process::Command;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex, OnceLock};
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};
use tauri::{
    menu::{Menu, MenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    Manager, WindowEvent,
};

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct OAuthLoopbackSession {
    pub session_id: String,
    pub redirect_url: String,
    pub port: u16,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct OAuthLoopbackResult {
    pub ok: bool,
    pub code: Option<String>,
    pub error: Option<String>,
    pub error_description: Option<String>,
}

struct ActiveOAuthSlot {
    session_id: String,
    listener: TcpListener,
    cancelled: Arc<AtomicBool>,
}

static OAUTH_LOOPBACK_SLOT: OnceLock<Mutex<Option<ActiveOAuthSlot>>> = OnceLock::new();

fn oauth_slot_mutex() -> &'static Mutex<Option<ActiveOAuthSlot>> {
    OAUTH_LOOPBACK_SLOT.get_or_init(|| Mutex::new(None))
}

fn from_hex_byte(b: u8) -> Option<u8> {
    match b {
        b'0'..=b'9' => Some(b - b'0'),
        b'a'..=b'f' => Some(b - b'a' + 10),
        b'A'..=b'F' => Some(b - b'A' + 10),
        _ => None,
    }
}

fn percent_decode(raw: &str) -> String {
    let bytes = raw.as_bytes();
    let mut out = Vec::with_capacity(bytes.len());
    let mut i = 0;
    while i < bytes.len() {
        if bytes[i] == b'+' {
            out.push(b' ');
            i += 1;
        } else if bytes[i] == b'%' && i + 2 < bytes.len() {
            if let (Some(hi), Some(lo)) = (from_hex_byte(bytes[i + 1]), from_hex_byte(bytes[i + 2]))
            {
                out.push((hi << 4) | lo);
                i += 3;
                continue;
            }
            out.push(b'%');
            i += 1;
        } else {
            out.push(bytes[i]);
            i += 1;
        }
    }
    String::from_utf8_lossy(&out).to_string()
}

fn parse_query_params(query: &str) -> Vec<(String, String)> {
    query
        .split('&')
        .filter(|pair| !pair.is_empty())
        .map(|pair| match pair.split_once('=') {
            Some((k, v)) => (percent_decode(k), percent_decode(v)),
            None => (percent_decode(pair), String::new()),
        })
        .collect()
}

fn parse_callback_request_target(request_text: &str) -> Option<(String, Vec<(String, String)>)> {
    let first_line = request_text.lines().next()?.trim();
    let mut parts = first_line.split_whitespace();
    let method = parts.next()?;
    let target = parts.next()?;
    if !method.eq_ignore_ascii_case("GET") {
        return None;
    }
    let (path, query) = target.split_once('?').unwrap_or((target, ""));
    Some((path.to_string(), parse_query_params(query)))
}

fn html_escape(raw: &str) -> String {
    let mut escaped = String::with_capacity(raw.len());
    for ch in raw.chars() {
        match ch {
            '&' => escaped.push_str("&amp;"),
            '<' => escaped.push_str("&lt;"),
            '>' => escaped.push_str("&gt;"),
            '"' => escaped.push_str("&quot;"),
            '\'' => escaped.push_str("&#39;"),
            _ => escaped.push(ch),
        }
    }
    escaped
}

fn build_oauth_html_response(title: &str, detail: &str, is_error: bool) -> String {
    let safe_title = html_escape(title);
    let safe_detail = html_escape(detail);
    let badge = if is_error {
        "Errore autenticazione"
    } else {
        "Autenticazione completata"
    };
    let accent = if is_error { "#f87171" } else { "#f1f3f5" };
    let close_script = if is_error {
        ""
    } else {
        "<script>setTimeout(function(){try{window.close();}catch(_){}},1200);</script>"
    };
    let body = format!(
        "<!doctype html><html lang=\"it\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><title>{safe_title}</title><style>*{{box-sizing:border-box}}body{{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;padding:24px;background:#090a0d;color:#f1f3f5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif}}.card{{width:100%;max-width:420px;background:#121317;border:1px solid #262932;border-radius:16px;padding:28px}}.pill{{display:inline-block;padding:4px 10px;border-radius:8px;background:#17191f;border:1px solid #262932;color:{accent};font-size:12px;font-weight:500;margin-bottom:14px}}h1{{margin:0 0 8px;font-size:20px;font-weight:600;letter-spacing:-0.02em}}p{{margin:0;color:#9ea4b0;font-size:13.5px;line-height:1.55}}</style></head><body><main class=\"card\"><div class=\"pill\">{badge}</div><h1>{safe_title}</h1><p>{safe_detail}</p></main>{close_script}</body></html>"
    );
    format!(
        "HTTP/1.1 200 OK\r\nContent-Type: text/html; charset=utf-8\r\nCache-Control: no-store\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{}",
        body.len(),
        body
    )
}

#[cfg(target_os = "windows")]
fn base64_encode(bytes: &[u8]) -> String {
    const TABLE: &[u8; 64] =
        b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    let mut out = String::with_capacity(bytes.len().div_ceil(3) * 4);
    let mut i = 0;
    while i < bytes.len() {
        let b0 = bytes[i];
        let b1 = if i + 1 < bytes.len() { bytes[i + 1] } else { 0 };
        let b2 = if i + 2 < bytes.len() { bytes[i + 2] } else { 0 };
        out.push(TABLE[(b0 >> 2) as usize] as char);
        out.push(TABLE[(((b0 & 0x03) << 4) | (b1 >> 4)) as usize] as char);
        if i + 1 < bytes.len() {
            out.push(TABLE[(((b1 & 0x0f) << 2) | (b2 >> 6)) as usize] as char);
        } else {
            out.push('=');
        }
        if i + 2 < bytes.len() {
            out.push(TABLE[(b2 & 0x3f) as usize] as char);
        } else {
            out.push('=');
        }
        i += 3;
    }
    out
}

#[cfg(target_os = "windows")]
fn open_url_in_default_browser(url: &str) -> Result<(), String> {
    use std::os::windows::process::CommandExt;
    const CREATE_NO_WINDOW: u32 = 0x0800_0000;
    let script = format!("Start-Process '{}'", url.replace('\'', "''"));
    let mut utf16_bytes = Vec::with_capacity(script.len() * 2);
    for unit in script.encode_utf16() {
        utf16_bytes.extend_from_slice(&unit.to_le_bytes());
    }
    let encoded = base64_encode(&utf16_bytes);
    Command::new("powershell.exe")
        .args([
            "-NoProfile",
            "-NonInteractive",
            "-WindowStyle",
            "Hidden",
            "-EncodedCommand",
            &encoded,
        ])
        .creation_flags(CREATE_NO_WINDOW)
        .spawn()
        .map_err(|e| format!("Impossibile aprire il browser predefinito: {}", e))?;
    Ok(())
}

#[cfg(target_os = "macos")]
fn open_url_in_default_browser(url: &str) -> Result<(), String> {
    Command::new("open")
        .arg(url)
        .spawn()
        .map_err(|e| format!("Impossibile aprire il browser predefinito: {}", e))?;
    Ok(())
}

#[cfg(all(unix, not(target_os = "macos")))]
fn open_url_in_default_browser(url: &str) -> Result<(), String> {
    Command::new("xdg-open")
        .arg(url)
        .spawn()
        .map_err(|e| format!("Impossibile aprire il browser predefinito: {}", e))?;
    Ok(())
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DesktopRuntimeInfo {
    pub app_version: String,
    pub install_mode: String,
    pub connector_installed: bool,
    pub connector_path: Option<String>,
    pub connector_url: String,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ConnectorHealthStatus {
    pub reachable: bool,
    pub mode: Option<String>,
    pub offline_mode: Option<bool>,
    pub supabase_configured: Option<bool>,
    pub queue_pending: Option<u64>,
    pub raw: Option<serde_json::Value>,
}

fn resolve_connector_binary() -> Option<PathBuf> {
    let bin_name = if cfg!(target_os = "windows") {
        "chrono-connector.exe"
    } else {
        "chrono-connector"
    };

    if let Ok(exe) = std::env::current_exe() {
        if let Some(dir) = exe.parent() {
            let sibling = dir.join(bin_name);
            if sibling.exists() {
                return Some(sibling);
            }
            let resources_bin = dir.join("resources").join(bin_name);
            if resources_bin.exists() {
                return Some(resources_bin);
            }
        }
    }

    let home = std::env::var("USERPROFILE")
        .or_else(|_| std::env::var("HOME"))
        .ok()?;
    let global_bin = PathBuf::from(home)
        .join(".gemini")
        .join("tools")
        .join("chrono")
        .join(bin_name);
    if global_bin.exists() {
        return Some(global_bin);
    }

    None
}

#[cfg(target_os = "windows")]
fn read_windows_install_mode() -> Option<String> {
    use winreg::enums::HKEY_CURRENT_USER;
    use winreg::RegKey;

    let hkcu = RegKey::predef(HKEY_CURRENT_USER);
    let uninstall = hkcu
        .open_subkey("Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\Chrono")
        .ok()?;
    let mode: String = uninstall.get_value("ChronoInstallMode").ok()?;
    let normalized = mode.trim().to_ascii_lowercase();
    if normalized == "full" || normalized == "dashboard_only" {
        Some(normalized)
    } else {
        None
    }
}

#[cfg(not(target_os = "windows"))]
fn read_windows_install_mode() -> Option<String> {
    None
}

fn normalize_host_port(raw: Option<String>) -> String {
    let cleaned = raw
        .unwrap_or_else(|| "127.0.0.1:4789".to_string())
        .trim()
        .trim_start_matches("http://")
        .trim_start_matches("https://")
        .split('/')
        .next()
        .unwrap_or("127.0.0.1:4789")
        .to_string();
    if cleaned.is_empty() {
        "127.0.0.1:4789".to_string()
    } else {
        cleaned
    }
}

fn probe_connector_http(addr: &str, method: &str, path: &str, body: Option<&str>) -> Option<String> {
    let socket_addr: SocketAddr = addr.parse().ok()?;
    let mut stream = TcpStream::connect_timeout(&socket_addr, Duration::from_millis(450)).ok()?;
    let _ = stream.set_read_timeout(Some(Duration::from_millis(900)));
    let _ = stream.set_write_timeout(Some(Duration::from_millis(600)));

    let req = if let Some(payload) = body {
        format!(
            "{} {} HTTP/1.1\r\nHost: {}\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{}",
            method,
            path,
            addr,
            payload.len(),
            payload
        )
    } else {
        format!(
            "{} {} HTTP/1.1\r\nHost: {}\r\nConnection: close\r\n\r\n",
            method, path, addr
        )
    };

    stream.write_all(req.as_bytes()).ok()?;
    let mut response = String::new();
    let _ = stream.read_to_string(&mut response);
    if let Some((_, resp_body)) = response.split_once("\r\n\r\n") {
        Some(resp_body.trim().to_string())
    } else {
        Some(response)
    }
}

#[tauri::command]
fn get_desktop_runtime_info(app: tauri::AppHandle) -> DesktopRuntimeInfo {
    let connector_bin = resolve_connector_binary();
    let connector_installed = connector_bin.is_some();
    let install_mode = read_windows_install_mode().unwrap_or_else(|| {
        if connector_installed {
            "full".to_string()
        } else {
            "dashboard_only".to_string()
        }
    });

    DesktopRuntimeInfo {
        app_version: app.package_info().version.to_string(),
        install_mode,
        connector_installed,
        connector_path: connector_bin.map(|p| p.to_string_lossy().to_string()),
        connector_url: "http://127.0.0.1:4789".to_string(),
    }
}

#[tauri::command]
fn check_local_connector(addr: Option<String>) -> ConnectorHealthStatus {
    let host_port = normalize_host_port(addr);
    let Some(body) = probe_connector_http(&host_port, "GET", "/health", None) else {
        return ConnectorHealthStatus {
            reachable: false,
            mode: None,
            offline_mode: None,
            supabase_configured: None,
            queue_pending: None,
            raw: None,
        };
    };

    let parsed = serde_json::from_str::<serde_json::Value>(&body).ok();
    let mode = parsed
        .as_ref()
        .and_then(|v| v["mode"].as_str())
        .map(String::from);
    let offline_mode = parsed.as_ref().and_then(|v| v["offlineMode"].as_bool());
    let supabase_configured = parsed
        .as_ref()
        .and_then(|v| v["supabaseConfigured"].as_bool());
    let queue_pending = parsed.as_ref().and_then(|v| v["queuePending"].as_u64());

    ConnectorHealthStatus {
        reachable: true,
        mode,
        offline_mode,
        supabase_configured,
        queue_pending,
        raw: parsed,
    }
}

#[tauri::command]
fn start_local_connector() -> Result<bool, String> {
    if probe_connector_http("127.0.0.1:4789", "GET", "/health", None).is_some() {
        return Ok(true);
    }

    let bin = resolve_connector_binary().ok_or_else(|| {
        "Connettore locale non installato in questa configurazione desktop.".to_string()
    })?;

    let mut cmd = Command::new(&bin);
    cmd.arg("tray");
    #[cfg(target_os = "windows")]
    {
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x0800_0000;
        const DETACHED_PROCESS: u32 = 0x0000_0008;
        cmd.creation_flags(CREATE_NO_WINDOW | DETACHED_PROCESS);
    }

    cmd.spawn()
        .map_err(|e| format!("Impossibile avviare chrono-connector: {}", e))?;

    Ok(true)
}

#[tauri::command]
fn stop_local_connector() -> Result<bool, String> {
    let _ = probe_connector_http("127.0.0.1:4789", "POST", "/connector/shutdown", Some("{}"));
    Ok(true)
}

#[tauri::command]
fn begin_oauth_loopback() -> Result<OAuthLoopbackSession, String> {
    let listener = TcpListener::bind("127.0.0.1:0")
        .map_err(|e| format!("Impossibile aprire porta loopback OAuth: {}", e))?;
    listener
        .set_nonblocking(true)
        .map_err(|e| format!("Errore configurazione listener loopback: {}", e))?;

    let port = listener
        .local_addr()
        .map_err(|e| format!("Impossibile leggere porta loopback: {}", e))?
        .port();

    let now_ms = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis())
        .unwrap_or(0);
    let session_id = format!("oauth-{}-{}", port, now_ms);
    let cancelled = Arc::new(AtomicBool::new(false));

    let mut guard = oauth_slot_mutex()
        .lock()
        .map_err(|_| "Stato OAuth temporaneamente occupato.".to_string())?;
    if let Some(prev) = guard.take() {
        prev.cancelled.store(true, Ordering::SeqCst);
    }
    *guard = Some(ActiveOAuthSlot {
        session_id: session_id.clone(),
        listener,
        cancelled,
    });

    Ok(OAuthLoopbackSession {
        session_id,
        redirect_url: format!("http://127.0.0.1:{}/auth/callback", port),
        port,
    })
}

#[tauri::command]
fn cancel_oauth_loopback() -> Result<(), String> {
    let mut guard = oauth_slot_mutex()
        .lock()
        .map_err(|_| "Stato OAuth temporaneamente occupato.".to_string())?;
    if let Some(slot) = guard.take() {
        slot.cancelled.store(true, Ordering::SeqCst);
    }
    Ok(())
}

#[tauri::command]
async fn complete_oauth_loopback(
    app: tauri::AppHandle,
    session_id: String,
    auth_url: String,
) -> Result<OAuthLoopbackResult, String> {
    let trimmed_url = auth_url.trim().to_string();
    if !(trimmed_url.starts_with("https://") || trimmed_url.starts_with("http://")) {
        return Err("URL OAuth non valido.".to_string());
    }

    let slot = {
        let mut guard = oauth_slot_mutex()
            .lock()
            .map_err(|_| "Stato OAuth temporaneamente occupato.".to_string())?;
        let active = guard.take().ok_or_else(|| {
            "Sessione loopback OAuth scaduta o non inizializzata.".to_string()
        })?;
        if active.session_id != session_id {
            active.cancelled.store(true, Ordering::SeqCst);
            return Err("Sessione loopback OAuth sostituita da un nuovo tentativo.".to_string());
        }
        active
    };

    open_url_in_default_browser(&trimmed_url)?;

    let app_handle = app.clone();
    let result = tauri::async_runtime::spawn_blocking(move || -> Result<OAuthLoopbackResult, String> {
        let started = Instant::now();
        let timeout = Duration::from_secs(180);

        loop {
            if slot.cancelled.load(Ordering::SeqCst) {
                return Err("Accesso OAuth annullato.".to_string());
            }
            if started.elapsed() >= timeout {
                return Err(
                    "Tempo scaduto in attesa del ritorno dal browser. Riprova ad accedere."
                        .to_string(),
                );
            }

            match slot.listener.accept() {
                Ok((mut stream, _addr)) => {
                    let _ = stream.set_read_timeout(Some(Duration::from_millis(1500)));
                    let mut buf = [0u8; 8192];
                    let n = stream.read(&mut buf).unwrap_or(0);
                    if n == 0 {
                        continue;
                    }
                    let req_text = String::from_utf8_lossy(&buf[..n]);
                    let Some((path, params)) = parse_callback_request_target(&req_text) else {
                        let _ = stream.write_all(b"HTTP/1.1 204 No Content\r\nConnection: close\r\n\r\n");
                        continue;
                    };

                    if path != "/auth/callback" && path != "/callback" {
                        let _ = stream.write_all(b"HTTP/1.1 204 No Content\r\nConnection: close\r\n\r\n");
                        continue;
                    }

                    let code = params
                        .iter()
                        .find(|(k, _)| k == "code")
                        .map(|(_, v)| v.clone())
                        .filter(|v| !v.is_empty());
                    let error = params
                        .iter()
                        .find(|(k, _)| k == "error")
                        .map(|(_, v)| v.clone())
                        .filter(|v| !v.is_empty());
                    let error_description = params
                        .iter()
                        .find(|(k, _)| k == "error_description")
                        .map(|(_, v)| v.clone())
                        .filter(|v| !v.is_empty());

                    let (html_response, outcome) = if let Some(auth_code) = code {
                        let resp = build_oauth_html_response(
                            "Accesso completato su Chrono",
                            "Puoi chiudere questa scheda del browser e continuare nell'applicazione desktop.",
                            false,
                        );
                        (
                            resp,
                            OAuthLoopbackResult {
                                ok: true,
                                code: Some(auth_code),
                                error: None,
                                error_description: None,
                            },
                        )
                    } else if error.is_some() || error_description.is_some() {
                        let detail = error_description
                            .clone()
                            .or_else(|| error.clone())
                            .unwrap_or_else(|| "Autorizzazione negata dal provider.".to_string());
                        let resp = build_oauth_html_response(
                            "Accesso non completato",
                            &detail,
                            true,
                        );
                        (
                            resp,
                            OAuthLoopbackResult {
                                ok: false,
                                code: None,
                                error,
                                error_description,
                            },
                        )
                    } else {
                        let msg = "Codice di autorizzazione PKCE mancante. Verifica che Redirect URLs su Supabase includa http://127.0.0.1:**.";
                        let resp = build_oauth_html_response(
                            "Risposta callback incompleta",
                            msg,
                            true,
                        );
                        (
                            resp,
                            OAuthLoopbackResult {
                                ok: false,
                                code: None,
                                error: Some("missing_code".to_string()),
                                error_description: Some(msg.to_string()),
                            },
                        )
                    };

                    let _ = stream.write_all(html_response.as_bytes());
                    let _ = stream.flush();

                    if let Some(window) = app_handle.get_webview_window("main") {
                        let _ = window.show();
                        let _ = window.unminimize();
                        let _ = window.set_focus();
                    }

                    return Ok(outcome);
                }
                Err(err) if err.kind() == std::io::ErrorKind::WouldBlock => {
                    std::thread::sleep(Duration::from_millis(120));
                }
                Err(err) => {
                    return Err(format!("Errore durante la ricezione del callback OAuth: {}", err));
                }
            }
        }
    })
    .await
    .map_err(|e| format!("Errore thread callback OAuth: {}", e))??;

    Ok(result)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_oauth_callback_query_and_decodes() {
        let req = "GET /auth/callback?code=pkce_123%2Dabc&next=%2Fprojects&note=hello+world HTTP/1.1\r\nHost: 127.0.0.1\r\n\r\n";
        let (path, params) = parse_callback_request_target(req).expect("should parse GET request");
        assert_eq!(path, "/auth/callback");
        assert_eq!(
            params.iter().find(|(k, _)| k == "code").map(|(_, v)| v.as_str()),
            Some("pkce_123-abc")
        );
        assert_eq!(
            params.iter().find(|(k, _)| k == "next").map(|(_, v)| v.as_str()),
            Some("/projects")
        );
        assert_eq!(
            params.iter().find(|(k, _)| k == "note").map(|(_, v)| v.as_str()),
            Some("hello world")
        );
    }

    #[test]
    fn percent_decode_handles_malformed_percent_safely() {
        assert_eq!(percent_decode("abc%ZZ%2"), "abc%ZZ%2");
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_log::Builder::default().build())
        .plugin(tauri_plugin_autostart::init(
            Default::default(),
            Some(vec!["--minimized"]),
        ))
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(tauri_plugin_process::init())
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            if let Some(window) = app.get_webview_window("main") {
                let _ = window.show();
                let _ = window.unminimize();
                let _ = window.set_focus();
            }
        }))
        .plugin(tauri_plugin_sql::Builder::default().build())
        .invoke_handler(tauri::generate_handler![
            get_desktop_runtime_info,
            check_local_connector,
            start_local_connector,
            stop_local_connector,
            begin_oauth_loopback,
            cancel_oauth_loopback,
            complete_oauth_loopback
        ])
        .setup(|app| {
            let quit_item = MenuItem::with_id(app, "quit", "Esci da Chrono", true, None::<&str>)?;
            let open_item = MenuItem::with_id(app, "open", "Apri Chrono", true, None::<&str>)?;
            let tray_menu = Menu::with_items(app, &[&open_item, &quit_item])?;

            let mut tray_builder = TrayIconBuilder::new()
                .menu(&tray_menu)
                .show_menu_on_left_click(false)
                .tooltip("Chrono - Issue Tracking");

            if let Some(icon) = app.default_window_icon() {
                tray_builder = tray_builder.icon(icon.clone());
            }

            let _tray = tray_builder
                .on_menu_event(|app, event| match event.id.as_ref() {
                    "quit" => {
                        app.exit(0);
                    }
                    "open" => {
                        if let Some(window) = app.get_webview_window("main") {
                            let _ = window.show();
                            let _ = window.unminimize();
                            let _ = window.set_focus();
                        }
                    }
                    _ => {}
                })
                .on_tray_icon_event(|tray, event| {
                    if let TrayIconEvent::Click {
                        button: MouseButton::Left,
                        button_state: MouseButtonState::Up,
                        ..
                    } = event
                    {
                        let app = tray.app_handle();
                        if let Some(window) = app.get_webview_window("main") {
                            let _ = window.show();
                            let _ = window.unminimize();
                            let _ = window.set_focus();
                        }
                    }
                })
                .build(app)?;

            Ok(())
        })
        .on_window_event(|window, event| {
            if let WindowEvent::CloseRequested { api, .. } = event {
                api.prevent_close();
                let _ = window.hide();
            }
        })
        .run(tauri::generate_context!())
        .expect("error while building tauri application");
}
