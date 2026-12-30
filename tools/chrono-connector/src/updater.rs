use crate::config::{normalize_user_home_cli_dir, ConnectorConfig};
use crate::handlers::{flush_queue_now, AppState};
use crate::supabase::now_iso_utc;
use crate::win::post_quit_message;
use serde::Serialize;
use serde_json::Value;
use sha2::{Digest, Sha256};
use std::fs;
use std::io::Read;
use std::path::{Path, PathBuf};
use std::process::Command;
use std::sync::atomic::Ordering;
use std::sync::Arc;
use std::thread;
use std::time::Duration;

pub const CONNECTOR_VERSION: &str = env!("CARGO_PKG_VERSION");

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CliUpdateEntry {
    pub name: String,
    pub url: String,
    pub sha256: Option<String>,
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ConnectorUpdateStatus {
    pub current_version: String,
    pub latest_version: Option<String>,
    pub available: bool,
    pub pub_date: Option<String>,
    pub notes: Option<String>,
    pub download_url: Option<String>,
    pub sha256: Option<String>,
    pub manifest_url: String,
    pub checked_at: Option<String>,
    pub last_error: Option<String>,
    pub updating: bool,
    pub cli_entries: Vec<CliUpdateEntry>,
}

impl ConnectorUpdateStatus {
    pub fn initial(manifest_url: String) -> Self {
        Self {
            current_version: CONNECTOR_VERSION.to_string(),
            latest_version: None,
            available: false,
            pub_date: None,
            notes: None,
            download_url: None,
            sha256: None,
            manifest_url,
            checked_at: None,
            last_error: None,
            updating: false,
            cli_entries: Vec::new(),
        }
    }
}

pub fn parse_semver(raw: &str) -> Option<(u64, u64, u64)> {
    let trimmed = raw
        .trim()
        .trim_start_matches('v')
        .trim_start_matches('V');
    if trimmed.is_empty() {
        return None;
    }
    let core = trimmed.split(['-', '+']).next().unwrap_or(trimmed);
    let mut parts = core.split('.');
    let major = parts.next()?.trim().parse::<u64>().ok()?;
    let minor = parts
        .next()
        .map(|s| s.trim().parse::<u64>().ok())
        .unwrap_or(Some(0))?;
    let patch = parts
        .next()
        .map(|s| s.trim().parse::<u64>().ok())
        .unwrap_or(Some(0))?;
    Some((major, minor, patch))
}

pub fn is_newer_version(candidate: &str, current: &str) -> bool {
    match (parse_semver(candidate), parse_semver(current)) {
        (Some(cand), Some(cur)) => cand > cur,
        _ => false,
    }
}

fn sha256_hex(bytes: &[u8]) -> String {
    let mut hasher = Sha256::new();
    hasher.update(bytes);
    hasher
        .finalize()
        .iter()
        .map(|b| format!("{:02x}", b))
        .collect()
}

fn is_allowed_download_url(url: &str) -> bool {
    let lower = url.trim().to_ascii_lowercase();
    lower.starts_with("https://")
        || lower.starts_with("http://127.0.0.1")
        || lower.starts_with("http://localhost")
}

pub fn cleanup_old_binary() {
    let Ok(exe) = std::env::current_exe() else {
        return;
    };
    let old_path = PathBuf::from(format!("{}.old", exe.to_string_lossy()));
    if old_path.exists() {
        let _ = fs::remove_file(old_path);
    }
    let new_path = PathBuf::from(format!("{}.new", exe.to_string_lossy()));
    if new_path.exists() {
        let _ = fs::remove_file(new_path);
    }
}

fn target_platform_key() -> &'static str {
    if cfg!(target_os = "windows") {
        if cfg!(target_arch = "aarch64") {
            "windows-aarch64"
        } else {
            "windows-x86_64"
        }
    } else if cfg!(target_os = "macos") {
        if cfg!(target_arch = "aarch64") {
            "macos-aarch64"
        } else {
            "macos-x86_64"
        }
    } else if cfg!(target_arch = "aarch64") {
        "linux-aarch64"
    } else {
        "linux-x86_64"
    }
}

pub fn parse_manifest_json(val: &Value, manifest_url: &str) -> Result<ConnectorUpdateStatus, String> {
    let version = val["version"]
        .as_str()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .ok_or_else(|| "Update manifest missing version".to_string())?
        .trim_start_matches(['v', 'V'])
        .to_string();

    let platform_key = target_platform_key();
    let plat_obj = val
        .get("platforms")
        .and_then(|p| p.get(platform_key).or_else(|| p.get("windows-x86_64")))
        .unwrap_or(val);

    let download_url = plat_obj["url"]
        .as_str()
        .or_else(|| val["url"].as_str())
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(String::from);

    let sha256 = plat_obj["sha256"]
        .as_str()
        .or_else(|| val["sha256"].as_str())
        .map(|s| s.trim().to_ascii_lowercase())
        .filter(|s| s.len() == 64);

    let mut cli_entries = Vec::new();
    if let Some(cli_map) = val.get("cli").and_then(|v| v.as_object()) {
        for (name, entry) in cli_map {
            if !matches!(name.as_str(), "chrono.mjs" | "chrono-hook.mjs" | "chrono.cmd") {
                continue;
            }
            if let Some(url) = entry["url"].as_str().map(str::trim).filter(|s| !s.is_empty()) {
                cli_entries.push(CliUpdateEntry {
                    name: name.clone(),
                    url: url.to_string(),
                    sha256: entry["sha256"]
                        .as_str()
                        .map(|s| s.trim().to_ascii_lowercase())
                        .filter(|s| s.len() == 64),
                });
            }
        }
    }

    Ok(ConnectorUpdateStatus {
        current_version: CONNECTOR_VERSION.to_string(),
        latest_version: Some(version.clone()),
        available: is_newer_version(&version, CONNECTOR_VERSION),
        pub_date: val["pub_date"]
            .as_str()
            .or_else(|| val["pubDate"].as_str())
            .map(String::from),
        notes: val["notes"].as_str().map(String::from),
        download_url,
        sha256,
        manifest_url: manifest_url.to_string(),
        checked_at: Some(now_iso_utc()),
        last_error: None,
        updating: false,
        cli_entries,
    })
}

pub fn check_connector_update(
    cfg: &ConnectorConfig,
    override_url: Option<&str>,
) -> ConnectorUpdateStatus {
    let manifest_url = override_url
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .unwrap_or_else(|| cfg.update_manifest_url.trim())
        .to_string();

    let mut status = ConnectorUpdateStatus::initial(manifest_url.clone());
    status.checked_at = Some(now_iso_utc());

    if !is_allowed_download_url(&manifest_url) {
        status.last_error = Some("Update manifest URL must start with https://".to_string());
        return status;
    }

    let agent = ureq::AgentBuilder::new()
        .timeout_connect(Duration::from_secs(5))
        .timeout_read(Duration::from_secs(12))
        .build();

    let resp = agent
        .get(&manifest_url)
        .set("Accept", "application/json")
        .set("User-Agent", &format!("chrono-connector/{}", CONNECTOR_VERSION))
        .call();

    match resp {
        Ok(r) => match r.into_json::<Value>() {
            Ok(val) => match parse_manifest_json(&val, &manifest_url) {
                Ok(parsed) => parsed,
                Err(e) => {
                    status.last_error = Some(e);
                    status
                }
            },
            Err(e) => {
                status.last_error = Some(format!("Invalid update manifest JSON: {}", e));
                status
            }
        },
        Err(ureq::Error::Status(code, _)) => {
            status.last_error = Some(format!("Update server responded HTTP {}", code));
            status
        }
        Err(e) => {
            status.last_error = Some(format!("Failed checking for updates: {}", e));
            status
        }
    }
}

fn fetch_bytes_verified(url: &str, expected_sha256: Option<&str>, max_bytes: u64) -> Result<Vec<u8>, String> {
    if !is_allowed_download_url(url) {
        return Err("Download URL must start with https://".to_string());
    }
    let agent = ureq::AgentBuilder::new()
        .timeout_connect(Duration::from_secs(8))
        .timeout_read(Duration::from_secs(60))
        .build();
    let resp = agent
        .get(url)
        .set("User-Agent", &format!("chrono-connector/{}", CONNECTOR_VERSION))
        .call()
        .map_err(|e| format!("Failed downloading update asset: {}", e))?;

    let mut bytes = Vec::new();
    resp.into_reader()
        .take(max_bytes + 1)
        .read_to_end(&mut bytes)
        .map_err(|e| format!("Failed reading update payload: {}", e))?;

    if (bytes.len() as u64) > max_bytes {
        return Err("Update payload exceeded maximum safety size".to_string());
    }

    if let Some(expected) = expected_sha256 {
        let actual = sha256_hex(&bytes);
        if !actual.eq_ignore_ascii_case(expected.trim()) {
            return Err(format!(
                "SHA-256 verification failed (expected {}, got {})",
                expected, actual
            ));
        }
    }

    Ok(bytes)
}

fn resolve_cli_target_dirs(exe_path: &Path) -> Vec<PathBuf> {
    let mut dirs = Vec::new();
    let gemini_cli = normalize_user_home_cli_dir();
    if gemini_cli.exists() {
        dirs.push(gemini_cli);
    }
    if let Some(parent) = exe_path.parent() {
        if parent.join("chrono.mjs").exists() && !dirs.iter().any(|d| d == parent) {
            dirs.push(parent.to_path_buf());
        }
    }
    dirs
}

fn rename_with_retry(from: &Path, to: &Path) -> Result<(), std::io::Error> {
    let mut attempt = 0u64;
    loop {
        match fs::rename(from, to) {
            Ok(()) => return Ok(()),
            Err(e) => {
                attempt += 1;
                if attempt >= 8 {
                    return Err(e);
                }
                thread::sleep(Duration::from_millis(120 * attempt));
            }
        }
    }
}

pub fn apply_connector_update(
    state: &Arc<AppState>,
    manifest_override: Option<&str>,
    force: bool,
) -> Result<ConnectorUpdateStatus, String> {
    let cfg = state.sb.get_config();
    let mut check = check_connector_update(&cfg, manifest_override);
    if let Some(ref err) = check.last_error {
        return Err(err.clone());
    }
    if !force && !check.available {
        return Ok(check);
    }

    let Some(download_url) = check.download_url.clone() else {
        return Err("Update manifest does not contain a binary URL for this platform".to_string());
    };

    let bytes = fetch_bytes_verified(
        &download_url,
        check.sha256.as_deref(),
        45 * 1024 * 1024,
    )?;

    if cfg!(target_os = "windows") && (bytes.len() < 4096 || !bytes.starts_with(b"MZ")) {
        return Err("Downloaded payload is not a valid Windows executable".to_string());
    }

    let current_exe = std::env::current_exe()
        .map_err(|e| format!("Failed resolving current executable path: {}", e))?;

    let new_path = PathBuf::from(format!("{}.new", current_exe.to_string_lossy()));
    let old_path = PathBuf::from(format!("{}.old", current_exe.to_string_lossy()));

    fs::write(&new_path, &bytes)
        .map_err(|e| format!("Failed staging new connector binary: {}", e))?;

    #[cfg(unix)]
    {
        use std::os::unix::fs::PermissionsExt;
        let _ = fs::set_permissions(&new_path, fs::Permissions::from_mode(0o755));
    }

    // Best-effort update of sibling CLI scripts in ~/.gemini/tools/chrono/ or exe dir
    let cli_dirs = resolve_cli_target_dirs(&current_exe);
    for cli in &check.cli_entries {
        if let Ok(cli_bytes) = fetch_bytes_verified(&cli.url, cli.sha256.as_deref(), 2 * 1024 * 1024) {
            for dir in &cli_dirs {
                let target = dir.join(&cli.name);
                let tmp = dir.join(format!("{}.new", cli.name));
                if fs::write(&tmp, &cli_bytes).is_ok() {
                    let _ = fs::rename(&tmp, &target);
                }
            }
        }
    }

    if old_path.exists() {
        let _ = fs::remove_file(&old_path);
    }

    if let Err(e) = rename_with_retry(&current_exe, &old_path) {
        let _ = fs::remove_file(&new_path);
        return Err(format!("Failed moving active executable aside: {}", e));
    }

    if let Err(e) = rename_with_retry(&new_path, &current_exe) {
        let _ = rename_with_retry(&old_path, &current_exe);
        return Err(format!("Failed placing updated executable: {}", e));
    }

    check.updating = true;
    {
        let mut guard = state.update_state.lock().unwrap_or_else(|e| e.into_inner());
        *guard = check.clone();
    }

    let next_ver = check
        .latest_version
        .clone()
        .unwrap_or_else(|| "latest".to_string());
    state.sb.log(
        "INFO",
        &format!(
            "Staged Chrono Connector v{} from {}; restarting daemon",
            next_ver, download_url
        ),
    );

    if !cfg.pause_sync && !cfg.is_offline_mode() {
        let _ = flush_queue_now(state, true);
    }

    let restart_exe = current_exe.clone();
    let restart_args: Vec<String> = std::env::args()
        .skip(1)
        .filter(|a| a != "--replace")
        .collect();
    let restart_state = Arc::clone(state);
    thread::spawn(move || {
        thread::sleep(Duration::from_millis(180));
        let mut cmd = Command::new(&restart_exe);
        for arg in &restart_args {
            cmd.arg(arg);
        }
        cmd.arg("--replace");
        let _ = cmd.spawn();
        restart_state.running.store(false, Ordering::SeqCst);
        post_quit_message();
    });

    Ok(check)
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn semver_comparison_works() {
        assert!(is_newer_version("0.4.1", "0.4.0"));
        assert!(is_newer_version("v1.0.0", "0.9.9"));
        assert!(!is_newer_version("0.4.0", "0.4.0"));
        assert!(!is_newer_version("0.3.9", "0.4.0"));
        assert!(!is_newer_version("", "0.4.0"));
    }

    #[test]
    fn sha256_hex_matches_known_digest() {
        assert_eq!(
            sha256_hex(b"abc"),
            "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"
        );
        assert_eq!(
            sha256_hex(b"chrono"),
            "968d067df7b1124988a5fa4fecc3489dc9516d68b3d344426b82a33622e9ba37"
        );
    }

    #[test]
    fn manifest_parsing_extracts_platform_and_cli() {
        let manifest = json!({
            "version": "v9.9.9",
            "notes": "Test release",
            "pub_date": "2026-12-30T12:00:00Z",
            "platforms": {
                "windows-x86_64": {
                    "url": "https://github.com/cristianobleve/chrono/releases/download/v9.9.9/chrono-connector.exe",
                    "sha256": "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA"
                }
            },
            "cli": {
                "chrono.mjs": {
                    "url": "https://github.com/cristianobleve/chrono/releases/download/v9.9.9/chrono.mjs",
                    "sha256": "BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB"
                }
            }
        });
        let parsed = parse_manifest_json(
            &manifest,
            "https://github.com/cristianobleve/chrono/releases/latest/download/connector-latest.json",
        )
        .expect("manifest");
        assert!(parsed.available);
        assert_eq!(parsed.latest_version.as_deref(), Some("9.9.9"));
        assert_eq!(
            parsed.sha256.as_deref(),
            Some("aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa")
        );
        assert_eq!(parsed.cli_entries.len(), 1);
        assert_eq!(parsed.cli_entries[0].name, "chrono.mjs");
    }
}
