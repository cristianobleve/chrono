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
    lang: String,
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

fn normalize_callback_lang(raw: &str) -> &'static str {
    let lower = raw.trim().to_ascii_lowercase();
    if lower == "it" || lower.starts_with("it-") || lower.starts_with("it_") {
        "it"
    } else {
        "en"
    }
}

fn detect_callback_lang(slot_lang: &str, request_text: &str) -> &'static str {
    if slot_lang.eq_ignore_ascii_case("it") {
        return "it";
    }
    if slot_lang.eq_ignore_ascii_case("en") {
        return "en";
    }
    for line in request_text.lines().skip(1) {
        if let Some((name, val)) = line.split_once(':') {
            if name.trim().eq_ignore_ascii_case("accept-language") {
                if let Some(first) = val.split(',').next() {
                    let clean = first.split(';').next().unwrap_or("").trim();
                    return normalize_callback_lang(clean);
                }
            }
        }
    }
    "en"
}

fn build_oauth_html_response(lang: &str, title: &str, detail: &str, is_error: bool) -> String {
    let is_it = normalize_callback_lang(lang) == "it";
    let html_lang = if is_it { "it" } else { "en" };
    let safe_title = html_escape(title);
    let safe_detail = html_escape(detail);

    let status_text = if is_error {
        if is_it { "Accesso interrotto" } else { "Auth failed" }
    } else if is_it {
        "Sessione attiva"
    } else {
        "Session active"
    };
    let status_color = if is_error { "#ef4444" } else { "#22c55e" };
    let target_label = if is_it { "Destinazione" } else { "Target" };
    let channel_label = if is_it { "Canale" } else { "Channel" };
    let state_label = if is_it { "Stato" } else { "State" };
    let state_value = if is_error {
        if is_it { "Verifica richiesta" } else { "Action needed" }
    } else if is_it {
        "Connesso"
    } else {
        "Connected"
    };
    let close_label = if is_it { "Chiudi scheda" } else { "Close tab" };
    let manual_close_hint = if is_it {
        "Il browser ha bloccato la chiusura automatica. Premi Ctrl+W per chiudere."
    } else {
        "Browser blocked automatic closing. Press Ctrl+W to close this tab."
    };

    let icon_svg = if is_error {
        "<svg width=\"20\" height=\"20\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"#ef4444\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M18 6 6 18\"/><path d=\"m6 6 12 12\"/></svg>"
    } else {
        "<svg class=\"tick\" width=\"20\" height=\"20\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"#22c55e\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path pathLength=\"1\" d=\"M5 13l4 4L19 7\"/></svg>"
    };

    let wordmark_svg = "<svg width=\"88\" height=\"15\" viewBox=\"0 0 542 92\" fill=\"none\" xmlns=\"http://www.w3.org/2000/svg\" aria-label=\"Chrono\"><path d=\"M496.562 91.776C469.682 91.776 451.25 72.704 451.25 45.824C451.25 18.944 469.682 0 496.562 0C523.442 0 541.746 18.944 541.746 45.824C541.746 72.704 523.442 91.776 496.562 91.776ZM496.562 79.616C515.122 79.616 528.946 65.28 528.946 45.824C528.946 26.496 515.122 12.16 496.562 12.16C477.874 12.16 464.05 26.496 464.05 45.824C464.05 65.28 477.874 79.616 496.562 79.616Z\" fill=\"#fafafa\"/><path d=\"M363.561 90.7523V1.15234H396.585L414.377 79.2323H425.001V1.15234H437.161V90.7523H404.137L386.345 12.6723H375.721V90.7523H363.561Z\" fill=\"#fafafa\"/><path d=\"M304.312 91.776C277.432 91.776 259 72.704 259 45.824C259 18.944 277.432 0 304.312 0C331.192 0 349.496 18.944 349.496 45.824C349.496 72.704 331.192 91.776 304.312 91.776ZM304.312 79.616C322.872 79.616 336.696 65.28 336.696 45.824C336.696 26.496 322.872 12.16 304.312 12.16C285.624 12.16 271.8 26.496 271.8 45.824C271.8 65.28 285.624 79.616 304.312 79.616Z\" fill=\"#fafafa\"/><path d=\"M183.56 90.7523V1.15234H219.528C239.24 1.15234 250.632 12.8003 250.632 29.1843C250.632 40.5763 245.256 49.5363 235.528 54.0163L255.112 90.7523H241.544L223.368 56.7043C222.472 56.8323 221.576 56.8324 220.68 56.8324H195.72V90.7523H183.56ZM195.72 44.6723H220.68C232.2 44.6723 237.832 38.2723 237.832 29.1843C237.832 19.4563 231.816 12.6723 219.656 12.6723H195.72V44.6723Z\" fill=\"#fafafa\"/><path d=\"M94.4351 90.7523V1.15234H106.595V36.2243H152.291V1.15234H164.451V90.7523H152.291V47.1043H106.595V90.7523H94.4351Z\" fill=\"#fafafa\"/><path d=\"M44.032 91.776C18.304 91.776 0 72.704 0 45.824C0 18.944 18.304 0 44.032 0C59.776 0 72.704 7.04 80.384 18.816L71.04 28.16C65.792 18.304 56.064 12.16 44.032 12.16C25.728 12.16 12.8 26.112 12.8 45.824C12.8 65.664 25.728 79.616 44.032 79.616C56.192 79.616 66.048 73.344 71.168 63.232L80.384 72.832C72.832 84.608 59.904 91.776 44.032 91.776Z\" fill=\"#fafafa\"/></svg>";

    let safe_hint_js = serde_json::to_string(manual_close_hint)
        .unwrap_or_else(|_| "\"Press Ctrl+W to close this tab.\"".to_string());
    let auto_close_js = if is_error {
        "false"
    } else {
        "true"
    };

    let body = format!(
        r#"<!doctype html><html lang="{html_lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>{safe_title}</title><style>:root{{color-scheme:dark}}*{{box-sizing:border-box}}body{{margin:0;min-height:100vh;display:flex;flex-direction:column;background:#09090b;color:#fafafa;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Inter,sans-serif;-webkit-font-smoothing:antialiased}}@keyframes reveal{{from{{opacity:0;transform:translateY(6px)}}to{{opacity:1;transform:none}}}}@keyframes draw{{from{{stroke-dashoffset:1}}to{{stroke-dashoffset:0}}}}.shell{{width:100%;max-width:760px;min-height:100vh;margin:0 auto;padding:28px 24px 40px;display:flex;flex-direction:column;justify-content:space-between;gap:32px}}.topbar{{display:flex;align-items:center;justify-content:space-between;gap:16px}}.brand{{display:inline-flex;align-items:center;gap:10px}}.brand-sub{{font-size:15px;font-weight:400;letter-spacing:-0.015em;color:#a1a1aa;line-height:1}}.status-inline{{display:inline-flex;align-items:center;gap:8px;font-size:12.5px;font-weight:500;color:#d4d4d8}}.dot{{width:7px;height:7px;border-radius:999px;background:{status_color};flex-shrink:0}}.hero{{width:100%;max-width:520px;margin:auto 0;padding:12px 0;animation:reveal .26s cubic-bezier(0.16,1,0.3,1) both}}.icon-box{{width:42px;height:42px;border-radius:10px;background:#111216;border:1px solid rgba(255,255,255,.1);display:inline-flex;align-items:center;justify-content:center;margin-bottom:22px}}.tick path{{stroke-dasharray:1;stroke-dashoffset:1;animation:draw .28s .1s cubic-bezier(0.16,1,0.3,1) forwards}}h1{{margin:0 0 12px;font-size:clamp(1.75rem,3.6vw,2.25rem);font-weight:600;letter-spacing:-0.035em;line-height:1.1;color:#fafafa}}p.lead{{margin:0;color:#a1a1aa;font-size:14.5px;line-height:1.6;max-width:48ch}}.meta{{margin-top:28px;border-top:1px solid rgba(255,255,255,.08);padding-top:14px;display:flex;flex-direction:column}}.meta-row{{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:8px 0;font-size:13px}}.meta-k{{color:#71717a}}.meta-v{{color:#e4e4e7;font-weight:500;display:inline-flex;align-items:center;gap:7px;text-align:right;font-variant-numeric:tabular-nums}}.actions{{margin-top:24px;display:flex;flex-wrap:wrap;align-items:center;gap:14px}}.btn{{appearance:none;height:40px;padding:0 18px;border-radius:8px;border:1px solid #fafafa;background:#fafafa;color:#09090b;font-family:inherit;font-size:13.5px;font-weight:600;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;transition:background .15s ease,opacity .15s ease}}.btn:hover{{background:#e4e4e7}}.btn:focus-visible{{outline:2px solid #fafafa;outline-offset:2px}}.hint{{margin:12px 0 0;min-height:18px;font-size:12px;color:#71717a}}.spacer{{height:16px}}@media (prefers-reduced-motion:reduce){{.hero,.tick path{{animation:none;stroke-dashoffset:0}}}}@media (max-width:480px){{.shell{{padding:22px 18px 28px}}}}</style></head><body><div class="shell"><header class="topbar"><div class="brand">{wordmark_svg}<span class="brand-sub">Desktop</span></div><div class="status-inline"><span class="dot" aria-hidden="true"></span><span>{status_text}</span></div></header><main class="hero"><div class="icon-box" aria-hidden="true">{icon_svg}</div><h1>{safe_title}</h1><p class="lead">{safe_detail}</p><div class="meta"><div class="meta-row"><span class="meta-k">{target_label}</span><span class="meta-v">Chrono Desktop</span></div><div class="meta-row"><span class="meta-k">{channel_label}</span><span class="meta-v">127.0.0.1 PKCE</span></div><div class="meta-row"><span class="meta-k">{state_label}</span><span class="meta-v"><span class="dot" aria-hidden="true"></span>{state_value}</span></div></div><div class="actions"><button type="button" class="btn" id="closeBtn">{close_label}</button></div><p class="hint" id="hint"></p></main><div class="spacer"></div></div><script>(function(){{var hintText={safe_hint_js};var autoClose={auto_close_js};var btn=document.getElementById('closeBtn');var hint=document.getElementById('hint');function tryClose(showHint){{if(showHint&&hint){{hint.textContent=hintText;}}try{{window.close();}}catch(_){{}}}}if(btn){{btn.addEventListener('click',function(){{tryClose(true);}});}}if(autoClose){{setTimeout(function(){{tryClose(false);}},1400);}}}})();</script></body></html>"#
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
fn begin_oauth_loopback(lang: Option<String>) -> Result<OAuthLoopbackSession, String> {
    let resolved_lang = lang
        .as_deref()
        .map(normalize_callback_lang)
        .unwrap_or("")
        .to_string();
    let listener = TcpListener::bind("127.0.0.1:0")
        .map_err(|e| format!("Unable to open OAuth loopback port: {}", e))?;
    listener
        .set_nonblocking(true)
        .map_err(|e| format!("Loopback listener configuration error: {}", e))?;

    let port = listener
        .local_addr()
        .map_err(|e| format!("Unable to read loopback port: {}", e))?
        .port();

    let now_ms = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis())
        .unwrap_or(0);
    let session_id = format!("oauth-{}-{}", port, now_ms);
    let cancelled = Arc::new(AtomicBool::new(false));

    let mut guard = oauth_slot_mutex()
        .lock()
        .map_err(|_| "OAuth loopback state temporarily busy.".to_string())?;
    if let Some(prev) = guard.take() {
        prev.cancelled.store(true, Ordering::SeqCst);
    }
    *guard = Some(ActiveOAuthSlot {
        session_id: session_id.clone(),
        listener,
        cancelled,
        lang: resolved_lang,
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
        .map_err(|_| "OAuth loopback state temporarily busy.".to_string())?;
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
        return Err("Invalid OAuth URL.".to_string());
    }

    let slot = {
        let mut guard = oauth_slot_mutex()
            .lock()
            .map_err(|_| "OAuth loopback state temporarily busy.".to_string())?;
        let active = guard.take().ok_or_else(|| {
            "OAuth loopback session expired or not initialized.".to_string()
        })?;
        if active.session_id != session_id {
            active.cancelled.store(true, Ordering::SeqCst);
            return Err("OAuth loopback session replaced by a new attempt.".to_string());
        }
        active
    };

    let slot_is_it = slot.lang.eq_ignore_ascii_case("it");
    open_url_in_default_browser(&trimmed_url)?;

    let app_handle = app.clone();
    let result = tauri::async_runtime::spawn_blocking(move || -> Result<OAuthLoopbackResult, String> {
        let started = Instant::now();
        let timeout = Duration::from_secs(180);

        loop {
            if slot.cancelled.load(Ordering::SeqCst) {
                return Err(if slot_is_it {
                    "Accesso OAuth annullato.".to_string()
                } else {
                    "OAuth sign-in cancelled.".to_string()
                });
            }
            if started.elapsed() >= timeout {
                return Err(if slot_is_it {
                    "Tempo scaduto in attesa del ritorno dal browser. Riprova ad accedere.".to_string()
                } else {
                    "Timed out waiting for browser redirect. Please try signing in again.".to_string()
                });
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

                    let page_lang = detect_callback_lang(&slot.lang, &req_text);
                    let page_is_it = page_lang == "it";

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
                        let title = if page_is_it {
                            "Accesso completato su Chrono"
                        } else {
                            "Signed in to Chrono"
                        };
                        let detail = if page_is_it {
                            "La sessione è stata trasferita a Chrono Desktop. Torna sull'applicazione o chiudi questa scheda."
                        } else {
                            "Your session has been handed back to Chrono Desktop. Return to the app or close this tab."
                        };
                        let resp = build_oauth_html_response(page_lang, title, detail, false);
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
                            .unwrap_or_else(|| {
                                if page_is_it {
                                    "Autorizzazione negata dal provider.".to_string()
                                } else {
                                    "Authorization denied by provider.".to_string()
                                }
                            });
                        let title = if page_is_it {
                            "Accesso non completato"
                        } else {
                            "Authorization failed"
                        };
                        let resp = build_oauth_html_response(page_lang, title, &detail, true);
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
                        let msg = if page_is_it {
                            "Codice di autorizzazione PKCE mancante. Verifica che Redirect URLs su Supabase includa http://127.0.0.1:**."
                        } else {
                            "Missing PKCE authorization code. Verify Supabase Redirect URLs includes http://127.0.0.1:**."
                        };
                        let title = if page_is_it {
                            "Risposta callback incompleta"
                        } else {
                            "Incomplete callback response"
                        };
                        let resp = build_oauth_html_response(page_lang, title, msg, true);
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
                    return Err(format!("OAuth callback read error: {}", err));
                }
            }
        }
    })
    .await
    .map_err(|e| format!("OAuth callback thread error: {}", e))??;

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

    #[test]
    fn builds_bilingual_oauth_callback_html_without_slop_card() {
        let req_it = "GET /auth/callback?code=abc HTTP/1.1\r\nHost: 127.0.0.1\r\nAccept-Language: it-IT,it;q=0.9,en;q=0.8\r\n\r\n";
        assert_eq!(detect_callback_lang("", req_it), "it");
        assert_eq!(detect_callback_lang("en", req_it), "en");

        let en_html = build_oauth_html_response("en", "Signed in to Chrono", "Session active.", false);
        assert!(en_html.contains("<html lang=\"en\">"));
        assert!(en_html.contains("Close tab"));
        assert!(!en_html.contains("Autenticazione completata"));

        let it_html = build_oauth_html_response("it", "Accesso completato su Chrono", "Sessione attiva.", false);
        assert!(it_html.contains("<html lang=\"it\">"));
        assert!(it_html.contains("Chiudi scheda"));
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
