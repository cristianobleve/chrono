use crate::config::{connector_data_dir, expand_user_path};
use crate::handlers::{
    apply_settings_patch, clean_subpath, sanitized_settings_json, AppState, HttpReply,
};
use crate::media::unique_stamp;
use crate::supabase::url_encode;
use crate::win::{apply_process_priority, sync_windows_autostart};
use serde_json::{json, Map, Value};
use std::fs;
use std::net::{TcpStream, ToSocketAddrs};
use std::path::Path;
use std::time::{Duration, Instant};

const CONNECTOR_FORMAT_KEYS: &[&str] = &[
    "listenAddr",
    "dashboardUrl",
    "publicMediaBaseUrl",
    "supabaseUrl",
    "supabaseRestPath",
    "supabaseStoragePath",
    "supabaseBucket",
    "supabaseSecretKey",
    "defaultApiKey",
    "autostart",
    "startupPriority",
    "localOfflineMode",
    "enableLocalWebUi",
    "pauseSync",
    "autoFlushEnabled",
    "flushIntervalSecs",
    "offlineQueueEnabled",
    "maxQueueSize",
    "batchFlushMaxSize",
    "coalesceActions",
    "maxRetryAttempts",
    "retryBackoffMs",
    "httpTimeoutSecs",
    "enableCache",
    "cacheTtlSecs",
    "dedupIssuePatches",
    "localAuthRequired",
    "allowedWorkspaces",
    "mediaAlwaysWebp",
    "mediaCoverMaxWidth",
    "mediaCoverMaxHeight",
    "mediaIconMaxSize",
    "mediaMaxUploadMb",
    "mediaSvgSanitize",
    "trayMenuOnLeftClick",
    "trayNotificationsOnError",
    "logToFile",
    "logMaxSizeMb",
    "setupCompleted",
    "dbBackend",
    "dbProvider",
    "localDbHost",
    "localDbPort",
    "localDbName",
    "localDbUser",
    "localDbPassword",
    "localDbUrl",
    "sqlitePath",
    "mediaBackend",
    "mediaProvider",
    "mediaS3Endpoint",
    "mediaS3Region",
    "mediaS3Bucket",
    "mediaS3AccessKeyId",
    "mediaS3SecretAccessKey",
    "mediaS3PublicUrl",
    "localMediaDir",
];

const NON_SECRET_CONNECTOR_KEYS: &[&str] = &[
    "listenAddr",
    "dashboardUrl",
    "publicMediaBaseUrl",
    "supabaseUrl",
    "supabaseRestPath",
    "supabaseStoragePath",
    "supabaseBucket",
    "defaultWorkspaceId",
    "autostart",
    "startupPriority",
    "strictLocalOnly",
    "localOfflineMode",
    "enableLocalWebUi",
    "pauseSync",
    "autoFlushEnabled",
    "flushIntervalSecs",
    "offlineQueueEnabled",
    "maxQueueSize",
    "batchFlushMaxSize",
    "coalesceActions",
    "maxRetryAttempts",
    "retryBackoffMs",
    "httpTimeoutSecs",
    "enableCache",
    "cacheTtlSecs",
    "dedupIssuePatches",
    "localAuthRequired",
    "allowedWorkspaces",
    "mediaAlwaysWebp",
    "mediaCoverMaxWidth",
    "mediaCoverMaxHeight",
    "mediaIconMaxSize",
    "mediaMaxUploadMb",
    "mediaSvgSanitize",
    "trayMenuOnLeftClick",
    "trayNotificationsOnError",
    "logToFile",
    "logMaxSizeMb",
    "setupCompleted",
    "dbBackend",
    "dbProvider",
    "localDbHost",
    "localDbPort",
    "localDbName",
    "localDbUser",
    "localDbUrl",
    "sqlitePath",
    "mediaBackend",
    "mediaProvider",
    "mediaS3Endpoint",
    "mediaS3Region",
    "mediaS3Bucket",
    "mediaS3AccessKeyId",
    "mediaS3PublicUrl",
    "localMediaDir",
];

const CLI_FORMAT_KEYS: &[&str] = &["apiKey", "baseUrl", "connectorUrl", "preferConnector"];
const PROJECT_BINDING_KEYS: &[&str] = &[
    "workspaceId",
    "projectId",
    "projectSlug",
    "repoUrl",
    "identifier",
];

fn detect_import_format(obj: &Map<String, Value>, file_name: &str) -> &'static str {
    if CONNECTOR_FORMAT_KEYS.iter().any(|k| obj.contains_key(*k)) {
        return "connector-config";
    }
    if CLI_FORMAT_KEYS.iter().any(|k| obj.contains_key(*k)) {
        return "chrono-cli-config";
    }
    if PROJECT_BINDING_KEYS.iter().any(|k| obj.contains_key(*k)) {
        return "project-binding";
    }
    if obj.contains_key("defaultWorkspaceId") {
        if file_name.to_ascii_lowercase().contains("connector") {
            return "connector-config";
        }
        return "chrono-cli-config";
    }
    "unknown"
}

fn non_empty_str(val: Option<&Value>) -> Option<String> {
    val.and_then(|v| v.as_str())
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(String::from)
}

fn extract_local_listen_addr(connector_url: &str) -> Option<String> {
    let trimmed = connector_url.trim().trim_end_matches('/');
    let host_port = trimmed
        .strip_prefix("http://")
        .or_else(|| trimmed.strip_prefix("https://"))
        .unwrap_or(trimmed);
    if host_port.is_empty() || host_port.contains('/') || !host_port.contains(':') {
        return None;
    }
    let lower = host_port.to_ascii_lowercase();
    if lower.starts_with("127.0.0.1:")
        || lower.starts_with("localhost:")
        || lower.starts_with("[::1]:")
        || lower.starts_with("0.0.0.0:")
    {
        return Some(host_port.to_string());
    }
    None
}

fn parse_import_content_object(payload: &Value) -> Result<Map<String, Value>, String> {
    match payload.get("content").or_else(|| payload.get("rawJson")) {
        Some(Value::Object(map)) => Ok(map.clone()),
        Some(Value::String(raw)) => {
            let cleaned = raw.trim_start_matches('\u{feff}').trim();
            if cleaned.is_empty() {
                return Err("Imported file content is empty".to_string());
            }
            let parsed: Value = serde_json::from_str(cleaned)
                .map_err(|e| format!("Failed parsing imported JSON content: {}", e))?;
            parsed
                .as_object()
                .cloned()
                .ok_or_else(|| "Imported JSON content must be a JSON object".to_string())
        }
        None | Some(Value::Null) => {
            let Some(root) = payload.as_object() else {
                return Err("Missing config content".to_string());
            };
            let mut stripped = Map::new();
            for (k, v) in root {
                if !matches!(
                    k.as_str(),
                    "fileName" | "filename" | "content" | "rawJson" | "overrides" | "apply"
                ) {
                    stripped.insert(k.clone(), v.clone());
                }
            }
            if stripped.is_empty() {
                Err("Missing config content".to_string())
            } else {
                Ok(stripped)
            }
        }
        Some(_) => Err("Unsupported content field: expected a JSON object or JSON string".to_string()),
    }
}

struct ProbeOutcome {
    reachable: bool,
    latency_ms: u64,
    status_code: Option<u16>,
    message: String,
}

fn probe_supabase_rest(
    supabase_url: &str,
    rest_path: &str,
    secret_key: &str,
    timeout_secs: u64,
) -> ProbeOutcome {
    let clean_url = supabase_url.trim().trim_end_matches('/');
    if clean_url.is_empty() {
        return ProbeOutcome {
            reachable: false,
            latency_ms: 0,
            status_code: None,
            message: "Supabase URL is required (e.g. https://xxxx.supabase.co).".to_string(),
        };
    }
    if !clean_url.starts_with("https://") && !clean_url.starts_with("http://") {
        return ProbeOutcome {
            reachable: false,
            latency_ms: 0,
            status_code: None,
            message: "Supabase URL must start with http:// or https://.".to_string(),
        };
    }
    let clean_key = secret_key.trim();
    if clean_key.is_empty() {
        return ProbeOutcome {
            reachable: false,
            latency_ms: 0,
            status_code: None,
            message: "Supabase Secret Key is required.".to_string(),
        };
    }

    let clean_rest = clean_subpath(rest_path, "/rest/v1");
    let target_url = format!("{}{}/workspaces?select=id&limit=1", clean_url, clean_rest);
    let agent = ureq::AgentBuilder::new()
        .timeout_connect(Duration::from_secs(timeout_secs.clamp(2, 4)))
        .timeout_read(Duration::from_secs(timeout_secs.clamp(2, 4)))
        .build();

    let started = Instant::now();
    let res = agent
        .get(&target_url)
        .set("apikey", clean_key)
        .set("Authorization", &format!("Bearer {}", clean_key))
        .call();
    let latency_ms = started.elapsed().as_millis() as u64;

    match res {
        Ok(resp) => {
            let status = resp.status();
            ProbeOutcome {
                reachable: true,
                latency_ms,
                status_code: Some(status),
                message: format!("Supabase REST reachable (HTTP {} in {} ms).", status, latency_ms),
            }
        }
        Err(ureq::Error::Status(code, resp)) => {
            let hint = match code {
                401 => "Authentication failed (HTTP 401): verify that the Supabase Secret Key is valid and complete.".to_string(),
                403 => "Access forbidden (HTTP 403): ensure you provided the service_role / secret key rather than the anon key.".to_string(),
                404 => format!("Endpoint not found (HTTP 404): verify Supabase URL, REST path ({}), and that the workspaces table exists.", clean_rest),
                _ => {
                    let body = resp.into_string().unwrap_or_default();
                    let snippet: String = body.trim().chars().take(120).collect();
                    if snippet.is_empty() {
                        format!("Supabase returned HTTP {}.", code)
                    } else {
                        format!("Supabase returned HTTP {}: {}", code, snippet)
                    }
                }
            };
            ProbeOutcome {
                reachable: false,
                latency_ms,
                status_code: Some(code),
                message: hint,
            }
        }
        Err(e) => ProbeOutcome {
            reachable: false,
            latency_ms,
            status_code: None,
            message: format!("Network error reaching Supabase: {}", e),
        },
    }
}

fn parse_db_url_host_port(db_url: &str) -> Option<(String, u16)> {
    let trimmed = db_url.trim();
    let after_scheme = trimmed.split_once("://")?.1;
    let authority = after_scheme.split('/').next().unwrap_or(after_scheme);
    let host_port = authority
        .rsplit_once('@')
        .map(|(_, hp)| hp)
        .unwrap_or(authority)
        .trim();
    if host_port.is_empty() {
        return None;
    }
    if let Some(rest) = host_port.strip_prefix('[') {
        let (host, tail) = rest.split_once(']')?;
        let port = tail
            .strip_prefix(':')
            .and_then(|p| p.parse::<u16>().ok())
            .unwrap_or(5432);
        return Some((host.to_string(), port.max(1)));
    }
    if let Some((host, port_str)) = host_port.rsplit_once(':') {
        if let Ok(port) = port_str.parse::<u16>() {
            if !host.is_empty() {
                return Some((host.to_string(), port.max(1)));
            }
        }
    }
    Some((host_port.to_string(), 5432))
}

fn format_socket_addr(host: &str, port: u16) -> String {
    let clean = host.trim();
    if clean.contains(':') && !clean.starts_with('[') {
        format!("[{}]:{}", clean, port)
    } else {
        format!("{}:{}", clean, port)
    }
}

fn probe_parent_dir_writable(dir: &Path) -> Result<(), String> {
    fs::create_dir_all(dir).map_err(|e| format!("Failed creating directory '{}': {}", dir.display(), e))?;
    let probe_file = dir.join(format!(".chrono_probe_{}_{}", std::process::id(), unique_stamp()));
    fs::write(&probe_file, b"ok")
        .map_err(|e| format!("Directory '{}' is not writable: {}", dir.display(), e))?;
    let _ = fs::remove_file(&probe_file);
    Ok(())
}

fn count_media_files_recursive(dir: &Path) -> u64 {
    let Ok(entries) = fs::read_dir(dir) else {
        return 0;
    };
    let mut total = 0u64;
    for entry in entries.flatten() {
        let name = entry.file_name().to_string_lossy().to_string();
        if name.starts_with(".chrono_probe") {
            continue;
        }
        let Ok(ft) = entry.file_type() else {
            continue;
        };
        if ft.is_dir() {
            total = total.saturating_add(count_media_files_recursive(&entry.path()));
        } else if ft.is_file() {
            total = total.saturating_add(1);
        }
    }
    total
}

pub fn handle_setup_import(state: &AppState, body: &[u8]) -> HttpReply {
    let payload: Value = match serde_json::from_slice::<Value>(body) {
        Ok(v) if v.is_object() => v,
        _ => return HttpReply::err(400, "Invalid JSON payload"),
    };

    let file_name = non_empty_str(payload.get("fileName").or_else(|| payload.get("filename")))
        .unwrap_or_else(|| "imported-config.json".to_string());
    let apply = payload["apply"].as_bool().unwrap_or(false);
    let overrides = payload.get("overrides").filter(|v| v.is_object());

    let parsed_obj = match parse_import_content_object(&payload) {
        Ok(obj) => obj,
        Err(err) => {
            return HttpReply::ok(json!({
                "ok": true,
                "valid": false,
                "detectedFormat": "unknown",
                "fileName": file_name,
                "applied": false,
                "warnings": [err],
                "fields": {
                    "supabaseSecretKeyIncluded": false,
                    "defaultApiKeyIncluded": false,
                    "localDbPasswordIncluded": false,
                },
                "previewProbe": Value::Null,
            }));
        }
    };

    let detected_format = detect_import_format(&parsed_obj, &file_name);
    let mut warnings: Vec<String> = Vec::new();
    let mut mapped_patch = Map::new();
    let mut preview_fields = Map::new();

    let mut supabase_secret_included = false;
    let mut default_api_key_included = false;
    let mut local_db_password_included = false;

    match detected_format {
        "connector-config" => {
            for &key in NON_SECRET_CONNECTOR_KEYS {
                if let Some(val) = parsed_obj.get(key) {
                    if !val.is_null() {
                        mapped_patch.insert(key.to_string(), val.clone());
                        preview_fields.insert(key.to_string(), val.clone());
                    }
                }
            }
            if let Some(secret) = non_empty_str(parsed_obj.get("supabaseSecretKey")) {
                supabase_secret_included = true;
                mapped_patch.insert("supabaseSecretKey".into(), json!(secret));
            }
            if let Some(api_key) = non_empty_str(parsed_obj.get("defaultApiKey")) {
                default_api_key_included = true;
                mapped_patch.insert("defaultApiKey".into(), json!(api_key));
            }
            if let Some(db_pass) = non_empty_str(parsed_obj.get("localDbPassword")) {
                local_db_password_included = true;
                mapped_patch.insert("localDbPassword".into(), json!(db_pass));
            }
            if let Some(s3_secret) = non_empty_str(parsed_obj.get("mediaS3SecretAccessKey")) {
                mapped_patch.insert("mediaS3SecretAccessKey".into(), json!(s3_secret));
            }
        }
        "chrono-cli-config" => {
            if let Some(api_key) = non_empty_str(parsed_obj.get("apiKey")) {
                default_api_key_included = true;
                mapped_patch.insert("defaultApiKey".into(), json!(api_key));
            }
            if let Some(ws_id) = non_empty_str(parsed_obj.get("defaultWorkspaceId")) {
                mapped_patch.insert("defaultWorkspaceId".into(), json!(ws_id));
                preview_fields.insert("defaultWorkspaceId".into(), json!(ws_id));
            }
            if let Some(base_url) = non_empty_str(parsed_obj.get("baseUrl")) {
                let clean = base_url.trim_end_matches('/').to_string();
                mapped_patch.insert("dashboardUrl".into(), json!(clean));
                preview_fields.insert("dashboardUrl".into(), json!(clean));
            }
            if let Some(conn_url) = non_empty_str(parsed_obj.get("connectorUrl")) {
                preview_fields.insert("connectorUrl".into(), json!(conn_url));
                if let Some(addr) = extract_local_listen_addr(&conn_url) {
                    mapped_patch.insert("listenAddr".into(), json!(addr));
                    preview_fields.insert("listenAddr".into(), json!(addr));
                } else {
                    warnings.push(
                        "connectorUrl is not a local host:port; kept current listenAddr.".to_string(),
                    );
                }
            }
            if let Some(strict) = parsed_obj.get("strictLocalOnly").and_then(|v| v.as_bool()) {
                mapped_patch.insert("strictLocalOnly".into(), json!(strict));
                preview_fields.insert("strictLocalOnly".into(), json!(strict));
            }
        }
        "project-binding" => {
            if let Some(ws_id) = non_empty_str(parsed_obj.get("workspaceId")) {
                mapped_patch.insert("defaultWorkspaceId".into(), json!(ws_id));
                preview_fields.insert("defaultWorkspaceId".into(), json!(ws_id));
            } else {
                warnings.push("Project binding file is missing workspaceId.".to_string());
            }
            for &extra in &["repoUrl", "projectId", "projectSlug", "identifier"] {
                if let Some(v) = non_empty_str(parsed_obj.get(extra)) {
                    preview_fields.insert(extra.to_string(), json!(v));
                }
            }
        }
        _ => {
            warnings.push(
                "Unrecognized configuration format: expected a valid connector or workspace JSON configuration file."
                    .to_string(),
            );
        }
    }

    preview_fields.insert(
        "supabaseSecretKeyIncluded".into(),
        json!(supabase_secret_included),
    );
    preview_fields.insert("defaultApiKeyIncluded".into(), json!(default_api_key_included));
    preview_fields.insert("localDbPasswordIncluded".into(), json!(local_db_password_included));

    let valid = detected_format != "unknown"
        && (!mapped_patch.is_empty() || !preview_fields.is_empty());

    let live_cfg = state.sb.get_config();
    if detected_format == "connector-config"
        && non_empty_str(mapped_patch.get("supabaseUrl")).is_some()
        && !supabase_secret_included
        && live_cfg.supabase_secret_key.trim().is_empty()
    {
        warnings.push(
            "supabaseSecretKey is not included in the imported file; enter it before testing cloud sync."
                .to_string(),
        );
    }

    let preview_probe = if !apply && supabase_secret_included {
        let probe_url = overrides
            .and_then(|ov| non_empty_str(ov.get("supabaseUrl")))
            .or_else(|| non_empty_str(mapped_patch.get("supabaseUrl")))
            .unwrap_or_else(|| live_cfg.supabase_url.clone());

        if !probe_url.trim().is_empty() {
            let probe_rest = overrides
                .and_then(|ov| non_empty_str(ov.get("supabaseRestPath")))
                .or_else(|| non_empty_str(mapped_patch.get("supabaseRestPath")))
                .unwrap_or_else(|| live_cfg.supabase_rest_path.clone());
            let probe_key = overrides
                .and_then(|ov| non_empty_str(ov.get("supabaseSecretKey")))
                .or_else(|| non_empty_str(mapped_patch.get("supabaseSecretKey")))
                .unwrap_or_default();

            let outcome = probe_supabase_rest(&probe_url, &probe_rest, &probe_key, 3);
            json!({
                "tested": true,
                "ok": outcome.reachable,
                "reachable": outcome.reachable,
                "latencyMs": outcome.latency_ms,
                "statusCode": outcome.status_code,
                "message": outcome.message,
            })
        } else {
            Value::Null
        }
    } else {
        Value::Null
    };

    if !apply || !valid {
        return HttpReply::ok(json!({
            "ok": true,
            "valid": valid,
            "detectedFormat": detected_format,
            "fileName": file_name,
            "applied": false,
            "warnings": warnings,
            "fields": Value::Object(preview_fields),
            "previewProbe": preview_probe,
        }));
    }

    let has_db_backend = mapped_patch.contains_key("dbBackend")
        || mapped_patch.contains_key("dbMode")
        || overrides
            .and_then(|ov| ov.get("dbBackend").or_else(|| ov.get("dbMode")))
            .and_then(|v| v.as_str())
            .map(|s| !s.trim().is_empty())
            .unwrap_or(false);
    let has_local_offline = mapped_patch.contains_key("localOfflineMode")
        || overrides
            .and_then(|ov| ov.get("localOfflineMode"))
            .and_then(|v| v.as_bool())
            .is_some();

    let patch_val = Value::Object(mapped_patch);
    let updated = state.update_setting(|c| {
        apply_settings_patch(c, &patch_val, true);
        if let Some(ov) = overrides {
            apply_settings_patch(c, ov, true);
        }
        if !has_db_backend && has_local_offline && c.local_offline_mode {
            c.db_backend = "offline".to_string();
        }
        c.normalize_backends();
        c.local_offline_mode = c.db_backend == "offline";
        c.setup_completed = Some(true);
    });

    match updated {
        Ok(cfg) => {
            apply_process_priority(&cfg.startup_priority);
            if let Ok(exe) = std::env::current_exe() {
                let _ = sync_windows_autostart(cfg.autostart, &exe);
            }
            state.sb.clear_all_caches();
            if cfg.db_backend == "cloud" && cfg.supabase_configured() && !cfg.is_offline_mode() {
                let _ = state.sb.rest_get_fast("workspaces?select=id&limit=1");
            } else if cfg.is_offline_mode() || cfg.db_backend != "cloud" {
                state.sb.set_last_error(None);
            }
            state
                .sb
                .log("INFO", "Applied imported configuration via Setup Wizard");
            HttpReply::ok(json!({
                "ok": true,
                "valid": true,
                "detectedFormat": detected_format,
                "fileName": file_name,
                "applied": true,
                "warnings": warnings,
                "fields": Value::Object(preview_fields),
                "previewProbe": Value::Null,
                "settings": sanitized_settings_json(&cfg),
            }))
        }
        Err(err) => HttpReply::err(500, err),
    }
}

pub fn handle_setup_probe(state: &AppState, body: &[u8]) -> HttpReply {
    let payload: Value = match serde_json::from_slice::<Value>(body) {
        Ok(v) if v.is_object() => v,
        _ => return HttpReply::err(400, "Invalid JSON probe payload"),
    };
    let target = payload["target"]
        .as_str()
        .unwrap_or("")
        .trim()
        .to_ascii_lowercase();
    let cfg = state.sb.get_config();

    match target.as_str() {
        "cloud" => {
            let raw_fallback = payload
                .get("rawJson")
                .and_then(|v| v.as_str())
                .and_then(|s| serde_json::from_str::<Value>(s.trim_start_matches('\u{feff}').trim()).ok());
            let url = non_empty_str(payload.get("supabaseUrl"))
                .or_else(|| raw_fallback.as_ref().and_then(|v| non_empty_str(v.get("supabaseUrl"))))
                .unwrap_or_else(|| cfg.supabase_url.clone());
            let rest_path = non_empty_str(payload.get("supabaseRestPath"))
                .or_else(|| raw_fallback.as_ref().and_then(|v| non_empty_str(v.get("supabaseRestPath"))))
                .unwrap_or_else(|| cfg.supabase_rest_path.clone());
            let key = non_empty_str(payload.get("supabaseSecretKey"))
                .or_else(|| raw_fallback.as_ref().and_then(|v| non_empty_str(v.get("supabaseSecretKey"))))
                .unwrap_or_else(|| cfg.supabase_secret_key.clone());

            let outcome = probe_supabase_rest(&url, &rest_path, &key, 4);
            HttpReply::ok(json!({
                "ok": true,
                "target": "cloud",
                "reachable": outcome.reachable,
                "latencyMs": outcome.latency_ms,
                "statusCode": outcome.status_code,
                "message": outcome.message,
            }))
        }
        "local_db" => {
            let db_provider = non_empty_str(
                payload
                    .get("dbProvider")
                    .or_else(|| payload.get("provider")),
            )
            .map(|s| s.to_ascii_lowercase())
            .unwrap_or_else(|| cfg.db_provider.clone());
            let local_db_url = non_empty_str(
                payload
                    .get("localDbUrl")
                    .or_else(|| payload.get("httpUrl")),
            )
            .unwrap_or_else(|| cfg.local_db_url.clone());

            if (db_provider == "custom" || db_provider == "custom_http")
                && (local_db_url.starts_with("http://") || local_db_url.starts_with("https://"))
            {
                let agent = ureq::AgentBuilder::new()
                    .timeout_connect(Duration::from_secs(3))
                    .timeout_read(Duration::from_secs(4))
                    .build();
                let started = Instant::now();
                let res = agent.get(&local_db_url).call();
                let latency_ms = started.elapsed().as_millis() as u64;
                return match res {
                    Ok(resp) => {
                        let status = resp.status();
                        HttpReply::ok(json!({
                            "ok": true,
                            "target": "local_db",
                            "reachable": true,
                            "latencyMs": latency_ms,
                            "statusCode": status,
                            "address": local_db_url,
                            "message": format!("Custom DB endpoint reachable (HTTP {} in {} ms).", status, latency_ms),
                        }))
                    }
                    Err(ureq::Error::Status(code, _)) => {
                        let reachable = (200..400).contains(&code);
                        HttpReply::ok(json!({
                            "ok": true,
                            "target": "local_db",
                            "reachable": reachable,
                            "latencyMs": latency_ms,
                            "statusCode": code,
                            "address": local_db_url,
                            "message": format!("Custom DB endpoint returned HTTP {}.", code),
                        }))
                    }
                    Err(e) => HttpReply::ok(json!({
                        "ok": true,
                        "target": "local_db",
                        "reachable": false,
                        "latencyMs": latency_ms,
                        "statusCode": Value::Null,
                        "address": local_db_url,
                        "message": format!("Cannot reach {}: {}", local_db_url, e),
                    })),
                };
            }

            let draft_host =
                non_empty_str(payload.get("localDbHost").or_else(|| payload.get("host")));
            let port_val = payload
                .get("localDbPort")
                .or_else(|| payload.get("port"))
                .unwrap_or(&Value::Null);
            let draft_port = port_val
                .as_u64()
                .or_else(|| port_val.as_str().and_then(|s| s.trim().parse::<u64>().ok()))
                .filter(|&p| p > 0 && p <= 65535)
                .map(|p| p as u16);

            let parsed_from_url = if draft_host.is_none() && !local_db_url.is_empty() {
                parse_db_url_host_port(&local_db_url)
            } else {
                None
            };

            let host = draft_host
                .or_else(|| parsed_from_url.as_ref().map(|(h, _)| h.clone()))
                .unwrap_or_else(|| cfg.local_db_host.clone());
            let port = draft_port
                .or_else(|| parsed_from_url.map(|(_, p)| p))
                .unwrap_or(cfg.local_db_port)
                .max(1);
            let address = format_socket_addr(&host, port);

            let started = Instant::now();
            let addrs = match address.to_socket_addrs() {
                Ok(iter) => iter.collect::<Vec<_>>(),
                Err(e) => {
                    return HttpReply::ok(json!({
                        "ok": true,
                        "target": "local_db",
                        "reachable": false,
                        "latencyMs": started.elapsed().as_millis() as u64,
                        "address": address,
                        "message": format!("Failed resolving '{}': {}", host, e),
                    }));
                }
            };
            if addrs.is_empty() {
                return HttpReply::ok(json!({
                    "ok": true,
                    "target": "local_db",
                    "reachable": false,
                    "latencyMs": started.elapsed().as_millis() as u64,
                    "address": address,
                    "message": format!("No socket address resolved for '{}'.", host),
                }));
            }

            let mut last_err = String::from("Connection failed");
            let mut connected = false;
            for sock in addrs {
                match TcpStream::connect_timeout(&sock, Duration::from_secs(3)) {
                    Ok(_) => {
                        connected = true;
                        break;
                    }
                    Err(e) => last_err = e.to_string(),
                }
            }
            let latency_ms = started.elapsed().as_millis() as u64;
            let message = if connected {
                format!("Database socket reachable at {} ({} ms).", address, latency_ms)
            } else {
                format!("Connection to {} failed: {}", address, last_err)
            };

            HttpReply::ok(json!({
                "ok": true,
                "target": "local_db",
                "reachable": connected,
                "latencyMs": latency_ms,
                "address": address,
                "message": message,
            }))
        }
        "offline_sqlite" => {
            let raw_path = non_empty_str(payload.get("sqlitePath"))
                .unwrap_or_else(|| cfg.sqlite_path.clone());
            let resolved_path = if raw_path.trim().is_empty() {
                connector_data_dir().join("chrono-local.db")
            } else {
                expand_user_path(&raw_path)
            };

            let existing_bytes: Option<u64> = fs::metadata(&resolved_path)
                .ok()
                .filter(|m| m.is_file())
                .map(|m| m.len());

            let (writable, message) = if resolved_path.is_dir() {
                (
                    false,
                    format!(
                        "Path '{}' is an existing directory, specify a database file path.",
                        resolved_path.display()
                    ),
                )
            } else {
                let parent = resolved_path.parent().unwrap_or_else(|| Path::new("."));
                match probe_parent_dir_writable(parent) {
                    Ok(()) => {
                        let note = match existing_bytes {
                            Some(bytes) => format!(
                                "SQLite directory is writable; existing database file found ({} bytes).",
                                bytes
                            ),
                            None => "SQLite directory is writable and ready to create local database."
                                .to_string(),
                        };
                        (true, note)
                    }
                    Err(e) => (false, e),
                }
            };

            HttpReply::ok(json!({
                "ok": true,
                "target": "offline_sqlite",
                "reachable": writable,
                "writable": writable,
                "resolvedPath": resolved_path.to_string_lossy(),
                "existingBytes": existing_bytes,
                "message": message,
            }))
        }
        "remote_media" => {
            let provider = non_empty_str(
                payload
                    .get("mediaProvider")
                    .or_else(|| payload.get("provider")),
            )
            .map(|s| s.to_ascii_lowercase())
            .unwrap_or_else(|| cfg.media_provider.clone());

            if provider == "supabase" || provider == "supabase_storage" {
                let url = non_empty_str(payload.get("supabaseUrl"))
                    .unwrap_or_else(|| cfg.supabase_url.clone())
                    .trim_end_matches('/')
                    .to_string();
                let key = non_empty_str(payload.get("supabaseSecretKey"))
                    .unwrap_or_else(|| cfg.supabase_secret_key.clone());
                let storage_path = clean_subpath(
                    non_empty_str(payload.get("supabaseStoragePath"))
                        .as_deref()
                        .unwrap_or(&cfg.supabase_storage_path),
                    "/storage/v1",
                );
                let bucket = non_empty_str(payload.get("supabaseBucket"))
                    .unwrap_or_else(|| cfg.supabase_bucket.clone());

                if !url.starts_with("http://") && !url.starts_with("https://") {
                    return HttpReply::ok(json!({
                        "ok": true,
                        "target": "remote_media",
                        "reachable": false,
                        "latencyMs": 0,
                        "statusCode": Value::Null,
                        "message": "Supabase URL must start with http:// or https://.",
                    }));
                }
                if key.trim().is_empty() || bucket.trim().is_empty() {
                    return HttpReply::ok(json!({
                        "ok": true,
                        "target": "remote_media",
                        "reachable": false,
                        "latencyMs": 0,
                        "statusCode": Value::Null,
                        "message": "Supabase Secret Key and bucket name are required.",
                    }));
                }

                let target_url = format!("{}{}/bucket/{}", url, storage_path, url_encode(&bucket));
                let agent = ureq::AgentBuilder::new()
                    .timeout_connect(Duration::from_secs(3))
                    .timeout_read(Duration::from_secs(4))
                    .build();
                let started = Instant::now();
                let res = agent
                    .get(&target_url)
                    .set("apikey", &key)
                    .set("Authorization", &format!("Bearer {}", key))
                    .call();
                let latency_ms = started.elapsed().as_millis() as u64;

                return match res {
                    Ok(resp) => {
                        let status = resp.status();
                        HttpReply::ok(json!({
                            "ok": true,
                            "target": "remote_media",
                            "reachable": true,
                            "latencyMs": latency_ms,
                            "statusCode": status,
                            "message": format!("Supabase bucket '{}' is ready (HTTP {} in {} ms).", bucket, status, latency_ms),
                        }))
                    }
                    Err(ureq::Error::Status(code, _)) => {
                        let msg = match code {
                            400 | 404 => format!(
                                "Bucket '{}' not found or inaccessible (HTTP {}): create the bucket or verify its name.",
                                bucket, code
                            ),
                            401 | 403 => format!(
                                "Supabase Storage auth rejected (HTTP {}): verify Supabase Secret Key.",
                                code
                            ),
                            _ => format!("Supabase Storage returned HTTP {}.", code),
                        };
                        HttpReply::ok(json!({
                            "ok": true,
                            "target": "remote_media",
                            "reachable": false,
                            "latencyMs": latency_ms,
                            "statusCode": code,
                            "message": msg,
                        }))
                    }
                    Err(e) => HttpReply::ok(json!({
                        "ok": true,
                        "target": "remote_media",
                        "reachable": false,
                        "latencyMs": latency_ms,
                        "statusCode": Value::Null,
                        "message": format!("Network error probing Supabase Storage: {}", e),
                    })),
                };
            }

            let endpoint = non_empty_str(payload.get("mediaS3Endpoint"))
                .unwrap_or_else(|| cfg.media_s3_endpoint.clone())
                .trim_end_matches('/')
                .to_string();
            if !endpoint.starts_with("http://") && !endpoint.starts_with("https://") {
                return HttpReply::ok(json!({
                    "ok": true,
                    "target": "remote_media",
                    "reachable": false,
                    "latencyMs": 0,
                    "statusCode": Value::Null,
                    "message": "S3/R2 endpoint must start with http:// or https://.",
                }));
            }

            let bucket = non_empty_str(payload.get("mediaS3Bucket"))
                .or_else(|| non_empty_str(payload.get("supabaseBucket")))
                .unwrap_or_else(|| cfg.media_s3_bucket.clone());
            let region = non_empty_str(payload.get("mediaS3Region"))
                .unwrap_or_else(|| cfg.media_s3_region.clone());
            let ak = non_empty_str(payload.get("mediaS3AccessKeyId"))
                .unwrap_or_else(|| cfg.media_s3_access_key_id.clone());
            let sk = non_empty_str(payload.get("mediaS3SecretAccessKey"))
                .unwrap_or_else(|| cfg.media_s3_secret_access_key.clone());

            if !bucket.trim().is_empty() && !ak.trim().is_empty() && !sk.trim().is_empty() {
                let s3_cfg = crate::s3::S3ClientConfig {
                    endpoint: endpoint.clone(),
                    region,
                    bucket: bucket.clone(),
                    access_key_id: ak,
                    secret_access_key: sk,
                    public_url: non_empty_str(payload.get("mediaS3PublicUrl"))
                        .unwrap_or_else(|| cfg.media_s3_public_url.clone()),
                    timeout_secs: cfg.http_timeout_secs,
                };
                let started = Instant::now();
                let res = crate::s3::list_s3_objects(&s3_cfg, "", 1);
                let latency_ms = started.elapsed().as_millis() as u64;
                return match res {
                    Ok(_) => HttpReply::ok(json!({
                        "ok": true,
                        "target": "remote_media",
                        "reachable": true,
                        "latencyMs": latency_ms,
                        "statusCode": 200,
                        "message": format!("S3/R2 bucket '{}' verified via SigV4 in {} ms.", bucket, latency_ms),
                    })),
                    Err(e) => HttpReply::ok(json!({
                        "ok": true,
                        "target": "remote_media",
                        "reachable": false,
                        "latencyMs": latency_ms,
                        "statusCode": Value::Null,
                        "message": format!("S3/R2 verification failed: {}", e),
                    })),
                };
            }

            let agent = ureq::AgentBuilder::new()
                .timeout_connect(Duration::from_secs(3))
                .timeout_read(Duration::from_secs(4))
                .build();
            let started = Instant::now();
            let res = agent.head(&endpoint).call();
            let latency_ms = started.elapsed().as_millis() as u64;

            match res {
                Ok(resp) => {
                    let status = resp.status();
                    HttpReply::ok(json!({
                        "ok": true,
                        "target": "remote_media",
                        "reachable": true,
                        "latencyMs": latency_ms,
                        "statusCode": status,
                        "message": format!("Media endpoint reachable (HTTP {} in {} ms).", status, latency_ms),
                    }))
                }
                Err(ureq::Error::Status(code, _)) => {
                    let reachable = matches!(code, 200..=299 | 400 | 403 | 405);
                    let msg = if reachable {
                        format!(
                            "Media endpoint reachable (HTTP {} in {} ms).",
                            code, latency_ms
                        )
                    } else {
                        format!("Media endpoint responded with HTTP {}.", code)
                    };
                    HttpReply::ok(json!({
                        "ok": true,
                        "target": "remote_media",
                        "reachable": reachable,
                        "latencyMs": latency_ms,
                        "statusCode": code,
                        "message": msg,
                    }))
                }
                Err(e) => HttpReply::ok(json!({
                    "ok": true,
                    "target": "remote_media",
                    "reachable": false,
                    "latencyMs": latency_ms,
                    "statusCode": Value::Null,
                    "message": format!("Cannot reach media endpoint: {}", e),
                })),
            }
        }
        "local_media" => {
            let raw_dir = non_empty_str(payload.get("localMediaDir"))
                .unwrap_or_else(|| cfg.local_media_dir.clone());
            let resolved_dir = if raw_dir.trim().is_empty() {
                connector_data_dir().join("media")
            } else {
                expand_user_path(&raw_dir)
            };

            let (writable, asset_count, message) = if resolved_dir.exists() && !resolved_dir.is_dir() {
                (
                    false,
                    0u64,
                    format!(
                        "Path '{}' exists and is not a directory.",
                        resolved_dir.display()
                    ),
                )
            } else {
                match probe_parent_dir_writable(&resolved_dir) {
                    Ok(()) => {
                        let count = count_media_files_recursive(&resolved_dir);
                        (
                            true,
                            count,
                            format!(
                                "Local media directory is writable ({} existing asset file(s)).",
                                count
                            ),
                        )
                    }
                    Err(e) => (false, 0, e),
                }
            };

            HttpReply::ok(json!({
                "ok": true,
                "target": "local_media",
                "reachable": writable,
                "writable": writable,
                "resolvedPath": resolved_dir.to_string_lossy(),
                "assetCount": asset_count,
                "message": message,
            }))
        }
        _ => HttpReply::err(400, format!("Unsupported probe target '{}'", target)),
    }
}

pub fn handle_setup_complete(state: &AppState, body: &[u8]) -> HttpReply {
    let patch: Value = if body.is_empty() {
        json!({})
    } else {
        match serde_json::from_slice::<Value>(body) {
            Ok(v) if v.is_object() => v,
            _ => return HttpReply::err(400, "Invalid JSON setup payload"),
        }
    };

    let explicit_offline = patch
        .get("localOfflineMode")
        .and_then(|v| v.as_bool())
        .is_some();
    let explicit_db_backend = patch
        .get("dbBackend")
        .or_else(|| patch.get("dbMode"))
        .and_then(|v| v.as_str())
        .map(|s| !s.trim().is_empty())
        .unwrap_or(false);

    let updated = state.update_setting(|c| {
        apply_settings_patch(c, &patch, false);
        c.normalize_backends();
        if !explicit_offline {
            if c.db_backend == "offline" {
                c.local_offline_mode = true;
            } else if c.db_backend == "cloud" || c.db_backend == "local" {
                c.local_offline_mode = false;
            }
        } else if !explicit_db_backend && c.local_offline_mode {
            c.db_backend = "offline".to_string();
        }
        c.setup_completed = Some(true);
    });

    match updated {
        Ok(cfg) => {
            apply_process_priority(&cfg.startup_priority);
            if let Ok(exe) = std::env::current_exe() {
                let _ = sync_windows_autostart(cfg.autostart, &exe);
            }
            state.sb.clear_all_caches();
            if cfg.db_backend == "cloud" && cfg.supabase_configured() && !cfg.is_offline_mode() {
                let _ = state.sb.rest_get_fast("workspaces?select=id&limit=1");
            } else if cfg.is_offline_mode() || cfg.db_backend != "cloud" {
                state.sb.set_last_error(None);
            }
            state.sb.log(
                "INFO",
                &format!(
                    "Completed Setup Wizard (dbBackend={}, mediaBackend={})",
                    cfg.db_backend, cfg.media_backend
                ),
            );
            HttpReply::ok(json!({
                "ok": true,
                "settings": sanitized_settings_json(&cfg),
            }))
        }
        Err(err) => HttpReply::err(500, err),
    }
}
