use crate::config::ConnectorConfig;
use crate::logger::append_log;
use crate::queue::QueuedActivityEvent;
use serde::Serialize;
use serde_json::{json, Value};
use sha2::{Digest, Sha256};
use std::collections::HashMap;
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::{Mutex, RwLock};
use std::thread;
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AuthContext {
    pub auth_type: String,
    pub account_id: String,
    pub workspace_id: String,
    pub email: String,
    pub scopes: Vec<String>,
}

struct CachedAuth {
    ctx: AuthContext,
    expires_at: Instant,
}

struct CachedValue {
    payload: Value,
    expires_at: Instant,
}

pub struct SupabaseClient {
    config: RwLock<ConnectorConfig>,
    http: RwLock<(u64, ureq::Agent)>,
    auth_cache: Mutex<HashMap<String, CachedAuth>>,
    snapshot_cache: Mutex<HashMap<String, CachedValue>>,
    project_ref_cache: Mutex<HashMap<String, CachedValue>>,
    issue_cache: Mutex<HashMap<String, Value>>,
    last_error: Mutex<Option<String>>,
    pub cache_hits: AtomicU64,
    pub supabase_requests: AtomicU64,
    pub total_retries: AtomicU64,
    pub dedup_skips: AtomicU64,
}

pub fn now_iso_utc() -> String {
    let secs = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_secs() as i64)
        .unwrap_or(0);
    unix_secs_to_iso8601(secs)
}

fn unix_secs_to_iso8601(secs: i64) -> String {
    let days = secs.div_euclid(86_400);
    let rem = secs.rem_euclid(86_400);
    let hour = rem / 3_600;
    let minute = (rem % 3_600) / 60;
    let second = rem % 60;

    let z = days + 719_468;
    let era = if z >= 0 { z } else { z - 146_096 } / 146_097;
    let doe = (z - era * 146_097) as u64;
    let yoe = (doe - doe / 1_460 + doe / 36_524 - doe / 146_096) / 365;
    let y = (yoe as i64) + era * 400;
    let doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
    let mp = (5 * doy + 2) / 153;
    let d = doy - (153 * mp + 2) / 5 + 1;
    let m = if mp < 10 { mp + 3 } else { mp - 9 };
    let year = y + if m <= 2 { 1 } else { 0 };

    format!(
        "{:04}-{:02}-{:02}T{:02}:{:02}:{:02}.000Z",
        year, m, d, hour, minute, second
    )
}

pub fn url_encode(raw: &str) -> String {
    let mut out = String::with_capacity(raw.len());
    for b in raw.bytes() {
        match b {
            b'A'..=b'Z' | b'a'..=b'z' | b'0'..=b'9' | b'-' | b'_' | b'.' | b'~' => {
                out.push(b as char);
            }
            _ => {
                out.push('%');
                out.push_str(&format!("{:02X}", b));
            }
        }
    }
    out
}

pub fn slugify_name(input: &str, fallback_prefix: &str) -> String {
    let mut base = String::new();
    let mut last_dash = false;
    for ch in input.to_ascii_lowercase().chars() {
        if ch.is_ascii_alphanumeric() {
            base.push(ch);
            last_dash = false;
        } else if !last_dash && !base.is_empty() {
            base.push('-');
            last_dash = true;
        }
        if base.len() >= 60 {
            break;
        }
    }
    let trimmed = base.trim_matches('-').to_string();
    if trimmed.is_empty() {
        let stamp = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .map(|d| d.as_millis())
            .unwrap_or(0);
        format!("{}-{}", fallback_prefix, stamp)
    } else {
        trimmed
    }
}

pub fn normalize_repo_url(raw: Option<&str>) -> Option<String> {
    let mut cleaned = raw?.trim().to_string();
    if cleaned.is_empty() {
        return None;
    }
    if let Some(rest) = cleaned.strip_prefix("git@") {
        if let Some((host, path)) = rest.split_once(':') {
            cleaned = format!("https://{}/{}", host, path);
        }
    }
    while cleaned.ends_with('/') {
        cleaned.pop();
    }
    if cleaned.to_ascii_lowercase().ends_with(".git") {
        let new_len = cleaned.len() - 4;
        cleaned.truncate(new_len);
    }
    Some(cleaned)
}

pub fn derive_external_ref(
    repo_url: Option<&str>,
    local_path: Option<&str>,
    fallback_name: Option<&str>,
) -> Option<String> {
    if let Some(norm) = normalize_repo_url(repo_url) {
        if let Some(without_scheme) = norm
            .strip_prefix("https://")
            .or_else(|| norm.strip_prefix("http://"))
        {
            if let Some((host, path)) = without_scheme.split_once('/') {
                let clean_path = path.trim_matches('/').to_ascii_lowercase();
                if !clean_path.is_empty() {
                    return Some(format!("repo:{}/{}", host.to_ascii_lowercase(), clean_path));
                }
            }
        }
    }
    if let Some(lp) = local_path {
        let folder = lp
            .trim()
            .trim_end_matches(['/', '\\'])
            .rsplit(['/', '\\'])
            .next()
            .unwrap_or("");
        if !folder.is_empty() {
            return Some(format!("local:{}", slugify_name(folder, "workspace")));
        }
    }
    if let Some(name) = fallback_name {
        let trimmed = name.trim();
        if !trimmed.is_empty() {
            return Some(format!("local:{}", slugify_name(trimmed, "project")));
        }
    }
    None
}

fn build_http_agent(timeout_secs: u64) -> ureq::Agent {
    ureq::AgentBuilder::new()
        .timeout_connect(Duration::from_secs(6))
        .timeout_read(Duration::from_secs(timeout_secs.max(3)))
        .timeout_write(Duration::from_secs(timeout_secs.max(3)))
        .build()
}

impl SupabaseClient {
    pub fn new(config: ConnectorConfig) -> Self {
        let timeout_secs = config.http_timeout_secs.max(3);
        let agent = build_http_agent(timeout_secs);
        Self {
            config: RwLock::new(config),
            http: RwLock::new((timeout_secs, agent)),
            auth_cache: Mutex::new(HashMap::new()),
            snapshot_cache: Mutex::new(HashMap::new()),
            project_ref_cache: Mutex::new(HashMap::new()),
            issue_cache: Mutex::new(HashMap::new()),
            last_error: Mutex::new(None),
            cache_hits: AtomicU64::new(0),
            supabase_requests: AtomicU64::new(0),
            total_retries: AtomicU64::new(0),
            dedup_skips: AtomicU64::new(0),
        }
    }

    pub fn get_config(&self) -> ConnectorConfig {
        self.config
            .read()
            .unwrap_or_else(|e| e.into_inner())
            .clone()
    }

    pub fn is_supabase_configured(&self) -> bool {
        self.get_config().supabase_configured()
    }

    pub fn is_offline_mode(&self) -> bool {
        self.get_config().is_offline_mode()
    }

    pub fn set_config(&self, next: ConnectorConfig) {
        let new_timeout = next.http_timeout_secs.max(3);
        {
            let mut guard = self.config.write().unwrap_or_else(|e| e.into_inner());
            *guard = next;
        }
        let current_timeout = self
            .http
            .read()
            .unwrap_or_else(|e| e.into_inner())
            .0;
        if current_timeout != new_timeout {
            let mut http_guard = self.http.write().unwrap_or_else(|e| e.into_inner());
            *http_guard = (new_timeout, build_http_agent(new_timeout));
        }
    }

    fn http_agent(&self) -> ureq::Agent {
        self.http
            .read()
            .unwrap_or_else(|e| e.into_inner())
            .1
            .clone()
    }

    pub fn log(&self, level: &str, msg: &str) {
        let cfg = self.get_config();
        append_log(&cfg.log_file_path, cfg.log_to_file, cfg.log_max_size_mb, level, msg);
    }

    pub fn set_last_error(&self, err: Option<String>) {
        if let Some(ref e) = err {
            self.log("ERROR", e);
        }
        let mut guard = self.last_error.lock().unwrap_or_else(|e| e.into_inner());
        *guard = err;
    }

    pub fn get_last_error(&self) -> Option<String> {
        self.last_error
            .lock()
            .unwrap_or_else(|e| e.into_inner())
            .clone()
    }

    pub fn clear_all_caches(&self) {
        self.snapshot_cache
            .lock()
            .unwrap_or_else(|e| e.into_inner())
            .clear();
        self.project_ref_cache
            .lock()
            .unwrap_or_else(|e| e.into_inner())
            .clear();
        self.auth_cache
            .lock()
            .unwrap_or_else(|e| e.into_inner())
            .clear();
        self.issue_cache
            .lock()
            .unwrap_or_else(|e| e.into_inner())
            .clear();
    }

    fn build_proxy_media_prefix(cfg: &ConnectorConfig) -> String {
        let raw_base = if !cfg.public_media_base_url.trim().is_empty() {
            cfg.public_media_base_url.trim().trim_end_matches('/').to_string()
        } else if !cfg.dashboard_url.trim().is_empty() {
            cfg.dashboard_url.trim().trim_end_matches('/').to_string()
        } else {
            format!("http://{}", cfg.listen_addr)
        };
        if raw_base.ends_with("/media") {
            raw_base
        } else {
            format!("{}/media", raw_base)
        }
    }

    fn extract_unsigned_r2_key(url_str: &str) -> Option<&str> {
        let lower = url_str.to_ascii_lowercase();
        if lower.contains("x-amz-signature=") {
            return None;
        }
        let rest = url_str
            .strip_prefix("https://")
            .or_else(|| url_str.strip_prefix("http://"))?;
        let slash_after_host = rest.find('/')?;
        let host = &rest[..slash_after_host];
        if !host.to_ascii_lowercase().ends_with(".r2.cloudflarestorage.com") {
            return None;
        }
        let after_host = rest[slash_after_host + 1..].trim_start_matches('/');
        let slash_after_bucket = after_host.find('/')?;
        let key_with_query = &after_host[slash_after_bucket + 1..];
        let key = key_with_query.split(['?', '#']).next()?.trim_start_matches('/');
        if key.is_empty() {
            None
        } else {
            Some(key)
        }
    }

    pub fn normalize_media_url(&self, raw: Option<&str>) -> Option<String> {
        let trimmed = raw?.trim();
        if trimmed.is_empty() {
            return None;
        }
        let cfg = self.get_config();
        let bucket_marker = format!("/storage/v1/object/public/{}/", cfg.supabase_bucket);
        if let Some(idx) = trimmed.find(&bucket_marker) {
            let tail = trimmed[idx + bucket_marker.len()..].trim_start_matches('/');
            return Some(format!("{}/{}", Self::build_proxy_media_prefix(&cfg), tail));
        }
        if let Some(r2_key) = Self::extract_unsigned_r2_key(trimmed) {
            return Some(self.build_media_url(r2_key));
        }
        if let Some(tail) = trimmed.strip_prefix("/media/") {
            return Some(self.build_media_url(tail));
        }
        Some(trimmed.to_string())
    }

    pub fn normalize_project_row(&self, mut row: Value) -> Value {
        if let Some(obj) = row.as_object_mut() {
            for field in ["cover_url", "icon", "icon_bg"] {
                if let Some(val) = obj.get(field).and_then(|v| v.as_str()) {
                    if let Some(norm) = self.normalize_media_url(Some(val)) {
                        obj.insert(field.to_string(), json!(norm));
                    }
                }
            }
        }
        row
    }

    pub fn build_media_url(&self, storage_path: &str) -> String {
        let cfg = self.get_config();
        let clean_path = storage_path.trim_start_matches('/');
        if cfg.media_backend == "local" {
            return format!("http://{}/media/{}", cfg.listen_addr, clean_path);
        }
        if cfg.media_provider == "r2" || cfg.media_provider == "s3" {
            if let Some(s3) = cfg.build_s3_config() {
                if crate::s3::has_custom_public_url(&s3) {
                    return crate::s3::build_s3_public_url(&s3, clean_path);
                }
            }
        }
        format!("{}/{}", Self::build_proxy_media_prefix(&cfg), clean_path)
    }

    pub fn forward_node_event(
        &self,
        auth: &AuthContext,
        event_type: &str,
        project_id: Option<&str>,
        issue_id: Option<&str>,
        payload: Value,
    ) {
        let cfg = self.get_config();
        if !cfg.forward_node_events || cfg.strict_local_only || cfg.is_offline_mode() {
            return;
        }
        let dash = cfg.dashboard_url.trim().trim_end_matches('/').to_string();
        if dash.is_empty() {
            return;
        }
        let Some(api_key) = cfg
            .default_api_key
            .as_deref()
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .map(String::from)
        else {
            return;
        };

        let body = json!({
            "eventType": event_type,
            "workspaceId": auth.workspace_id,
            "projectId": project_id,
            "issueId": issue_id,
            "source": "chrono-connector",
            "payload": payload,
        });
        let url = format!("{}/api/v1/events", dash);
        let agent = self.http_agent();
        thread::spawn(move || {
            let _ = agent
                .post(&url)
                .set("Authorization", &format!("Bearer {}", api_key))
                .set("Content-Type", "application/json")
                .send_json(body);
        });
    }

    fn execute_with_retry<T, F>(&self, op_label: &str, mut call_fn: F) -> Result<T, String>
    where
        F: FnMut(&ConnectorConfig, &ureq::Agent) -> Result<T, (bool, String)>,
    {
        let cfg = self.get_config();
        if cfg.is_offline_mode() {
            return Err("Local offline mode active: no remote Supabase connection configured or enabled".to_string());
        }
        let agent = self.http_agent();
        let max_retries = cfg.max_retry_attempts;
        let base_backoff = cfg.retry_backoff_ms.max(200);

        let mut attempt = 0u32;
        loop {
            self.supabase_requests.fetch_add(1, Ordering::Relaxed);
            match call_fn(&cfg, &agent) {
                Ok(val) => {
                    self.set_last_error(None);
                    return Ok(val);
                }
                Err((retryable, msg)) => {
                    if retryable && attempt < max_retries {
                        self.total_retries.fetch_add(1, Ordering::Relaxed);
                        let shift = attempt.min(5);
                        let delay_ms = (base_backoff.saturating_mul(1u64 << shift)).min(15000);
                        self.log(
                            "WARN",
                            &format!(
                                "{} transient failure (attempt {}/{}), retrying in {}ms: {}",
                                op_label,
                                attempt + 1,
                                max_retries,
                                delay_ms,
                                msg
                            ),
                        );
                        attempt += 1;
                        thread::sleep(Duration::from_millis(delay_ms));
                        continue;
                    }
                    self.set_last_error(Some(format!("{}: {}", op_label, msg)));
                    return Err(msg);
                }
            }
        }
    }

    pub fn rest_get(&self, path_and_query: &str) -> Result<Value, String> {
        let suffix = path_and_query.trim_start_matches('/').to_string();
        self.execute_with_retry("REST GET", |cfg, agent| {
            let url = format!("{}{}/{}", cfg.supabase_url, cfg.supabase_rest_path, suffix);
            match agent
                .get(&url)
                .set("apikey", &cfg.supabase_secret_key)
                .set("Authorization", &format!("Bearer {}", cfg.supabase_secret_key))
                .call()
            {
                Ok(r) => r
                    .into_json::<Value>()
                    .map_err(|e| (false, format!("Invalid JSON response: {}", e))),
                Err(ureq::Error::Status(code, r)) => {
                    let retryable = code == 429 || code >= 500;
                    let txt = r.into_string().unwrap_or_default();
                    Err((retryable, format!("Supabase REST GET HTTP {}: {}", code, txt)))
                }
                Err(e) => Err((true, format!("Supabase REST GET transport error: {}", e))),
            }
        })
    }

    pub fn rest_get_fast(&self, path_and_query: &str) -> Result<Value, String> {
        let cfg = self.get_config();
        let url_empty = cfg.supabase_url.trim().is_empty();
        let key_empty = cfg.supabase_secret_key.trim().is_empty();
        if cfg.local_offline_mode || (url_empty && key_empty) {
            self.set_last_error(None);
            return Err("Offline mode is active".to_string());
        }
        if !cfg.supabase_configured() {
            let msg = "Incomplete Supabase setup: provide both Supabase URL and Secret Key".to_string();
            self.set_last_error(Some(msg.clone()));
            return Err(msg);
        }
        let clean_url = cfg.supabase_url.trim();
        if !clean_url.starts_with("https://") && !clean_url.starts_with("http://") {
            let msg = "Invalid Supabase URL: must start with http:// or https://".to_string();
            self.set_last_error(Some(msg.clone()));
            return Err(msg);
        }
        let suffix = path_and_query.trim_start_matches('/');
        let url = format!("{}{}/{}", clean_url, cfg.supabase_rest_path, suffix);
        let fast_agent = ureq::AgentBuilder::new()
            .timeout_connect(Duration::from_secs(4))
            .timeout_read(Duration::from_secs(4))
            .build();
        self.supabase_requests.fetch_add(1, Ordering::Relaxed);
        match fast_agent
            .get(&url)
            .set("apikey", &cfg.supabase_secret_key)
            .set("Authorization", &format!("Bearer {}", cfg.supabase_secret_key))
            .call()
        {
            Ok(r) => match r.into_json::<Value>() {
                Ok(val) => {
                    self.set_last_error(None);
                    Ok(val)
                }
                Err(e) => {
                    let msg = format!("Invalid Supabase JSON response: {}", e);
                    self.set_last_error(Some(msg.clone()));
                    Err(msg)
                }
            },
            Err(ureq::Error::Status(code, r)) => {
                let txt = r.into_string().unwrap_or_default();
                let short = if txt.len() > 140 {
                    format!("{}...", &txt[..140])
                } else {
                    txt
                };
                let msg = format!("Supabase HTTP {}: {}", code, short);
                self.set_last_error(Some(msg.clone()));
                Err(msg)
            }
            Err(e) => {
                let msg = format!("Supabase unreachable: {}", e);
                self.set_last_error(Some(msg.clone()));
                Err(msg)
            }
        }
    }

    pub fn rest_get_with_count(&self, path_and_query: &str) -> Result<(Value, Option<u64>), String> {
        let suffix = path_and_query.trim_start_matches('/').to_string();
        self.execute_with_retry("REST GET COUNT", |cfg, agent| {
            let url = format!("{}{}/{}", cfg.supabase_url, cfg.supabase_rest_path, suffix);
            match agent
                .get(&url)
                .set("apikey", &cfg.supabase_secret_key)
                .set("Authorization", &format!("Bearer {}", cfg.supabase_secret_key))
                .set("Prefer", "count=exact")
                .call()
            {
                Ok(r) => {
                    let total = r
                        .header("content-range")
                        .and_then(|cr| cr.rsplit('/').next())
                        .and_then(|num| num.trim().parse::<u64>().ok());
                    let data = r
                        .into_json::<Value>()
                        .map_err(|e| (false, format!("Invalid JSON response: {}", e)))?;
                    Ok((data, total))
                }
                Err(ureq::Error::Status(code, r)) => {
                    let retryable = code == 429 || code >= 500;
                    let txt = r.into_string().unwrap_or_default();
                    Err((retryable, format!("Supabase REST GET HTTP {}: {}", code, txt)))
                }
                Err(e) => Err((true, format!("Supabase REST GET transport error: {}", e))),
            }
        })
    }

    pub fn rest_post(
        &self,
        path_and_query: &str,
        body: &Value,
        prefer: Option<&str>,
    ) -> Result<Value, String> {
        let suffix = path_and_query.trim_start_matches('/').to_string();
        let pref = prefer.unwrap_or("return=representation").to_string();
        self.execute_with_retry("REST POST", |cfg, agent| {
            let url = format!("{}{}/{}", cfg.supabase_url, cfg.supabase_rest_path, suffix);
            match agent
                .post(&url)
                .set("apikey", &cfg.supabase_secret_key)
                .set("Authorization", &format!("Bearer {}", cfg.supabase_secret_key))
                .set("Content-Type", "application/json")
                .set("Prefer", &pref)
                .send_json(body)
            {
                Ok(r) => {
                    let text = r.into_string().unwrap_or_default();
                    if text.trim().is_empty() {
                        Ok(json!([]))
                    } else {
                        serde_json::from_str(&text)
                            .map_err(|e| (false, format!("Invalid JSON response: {}", e)))
                    }
                }
                Err(ureq::Error::Status(code, r)) => {
                    let retryable = code == 429 || code >= 500;
                    let txt = r.into_string().unwrap_or_default();
                    Err((retryable, format!("Supabase REST POST HTTP {}: {}", code, txt)))
                }
                Err(e) => Err((true, format!("Supabase REST POST transport error: {}", e))),
            }
        })
    }

    pub fn rest_patch(&self, path_and_query: &str, body: &Value) -> Result<Value, String> {
        let suffix = path_and_query.trim_start_matches('/').to_string();
        self.execute_with_retry("REST PATCH", |cfg, agent| {
            let url = format!("{}{}/{}", cfg.supabase_url, cfg.supabase_rest_path, suffix);
            match agent
                .request("PATCH", &url)
                .set("apikey", &cfg.supabase_secret_key)
                .set("Authorization", &format!("Bearer {}", cfg.supabase_secret_key))
                .set("Content-Type", "application/json")
                .set("Prefer", "return=representation")
                .send_json(body)
            {
                Ok(r) => {
                    let text = r.into_string().unwrap_or_default();
                    if text.trim().is_empty() {
                        Ok(json!([]))
                    } else {
                        serde_json::from_str(&text)
                            .map_err(|e| (false, format!("Invalid JSON response: {}", e)))
                    }
                }
                Err(ureq::Error::Status(code, r)) => {
                    let retryable = code == 429 || code >= 500;
                    let txt = r.into_string().unwrap_or_default();
                    Err((retryable, format!("Supabase REST PATCH HTTP {}: {}", code, txt)))
                }
                Err(e) => Err((true, format!("Supabase REST PATCH transport error: {}", e))),
            }
        })
    }

    pub fn rest_delete(&self, path_and_query: &str) -> Result<(), String> {
        let suffix = path_and_query.trim_start_matches('/').to_string();
        self.execute_with_retry("REST DELETE", |cfg, agent| {
            let url = format!("{}{}/{}", cfg.supabase_url, cfg.supabase_rest_path, suffix);
            match agent
                .delete(&url)
                .set("apikey", &cfg.supabase_secret_key)
                .set("Authorization", &format!("Bearer {}", cfg.supabase_secret_key))
                .call()
            {
                Ok(_) => Ok(()),
                Err(ureq::Error::Status(code, r)) => {
                    let retryable = code == 429 || code >= 500;
                    let txt = r.into_string().unwrap_or_default();
                    Err((retryable, format!("Supabase REST DELETE HTTP {}: {}", code, txt)))
                }
                Err(e) => Err((true, format!("Supabase REST DELETE transport error: {}", e))),
            }
        })
    }

    pub fn upload_storage_object(
        &self,
        storage_path: &str,
        content_type: &str,
        bytes: &[u8],
    ) -> Result<(), String> {
        let clean_path = storage_path.trim_start_matches('/').to_string();
        self.execute_with_retry("Storage Upload", |cfg, agent| {
            let url = format!(
                "{}{}/object/{}/{}",
                cfg.supabase_url, cfg.supabase_storage_path, cfg.supabase_bucket, clean_path
            );
            match agent
                .post(&url)
                .set("apikey", &cfg.supabase_secret_key)
                .set("Authorization", &format!("Bearer {}", cfg.supabase_secret_key))
                .set("Content-Type", content_type)
                .set("Cache-Control", "max-age=31536000")
                .set("x-upsert", "true")
                .send_bytes(bytes)
            {
                Ok(_) => Ok(()),
                Err(ureq::Error::Status(code, r)) => {
                    let retryable = code == 429 || code >= 500;
                    let txt = r.into_string().unwrap_or_default();
                    Err((retryable, format!("Supabase Storage HTTP {}: {}", code, txt)))
                }
                Err(e) => Err((true, format!("Supabase Storage transport error: {}", e))),
            }
        })
    }

    pub fn storage_bucket_info(&self) -> Result<Value, String> {
        self.execute_with_retry("Storage Bucket Info", |cfg, agent| {
            let url = format!(
                "{}{}/bucket/{}",
                cfg.supabase_url, cfg.supabase_storage_path, url_encode(&cfg.supabase_bucket)
            );
            match agent
                .get(&url)
                .set("apikey", &cfg.supabase_secret_key)
                .set("Authorization", &format!("Bearer {}", cfg.supabase_secret_key))
                .call()
            {
                Ok(r) => r
                    .into_json::<Value>()
                    .map_err(|e| (false, format!("Invalid JSON response: {}", e))),
                Err(ureq::Error::Status(code, r)) => {
                    let retryable = code == 429 || code >= 500;
                    let txt = r.into_string().unwrap_or_default();
                    Err((retryable, format!("Supabase Storage Bucket HTTP {}: {}", code, txt)))
                }
                Err(e) => Err((true, format!("Supabase Storage transport error: {}", e))),
            }
        })
    }

    pub fn storage_list_objects(&self, prefix: &str, limit: usize, offset: usize) -> Result<Value, String> {
        let clean_prefix = prefix.trim().trim_start_matches('/').to_string();
        let body = json!({
            "prefix": clean_prefix,
            "limit": limit.clamp(1, 200),
            "offset": offset,
            "sortBy": { "column": "updated_at", "order": "desc" }
        });
        self.execute_with_retry("Storage List", |cfg, agent| {
            let url = format!(
                "{}{}/object/list/{}",
                cfg.supabase_url, cfg.supabase_storage_path, url_encode(&cfg.supabase_bucket)
            );
            match agent
                .post(&url)
                .set("apikey", &cfg.supabase_secret_key)
                .set("Authorization", &format!("Bearer {}", cfg.supabase_secret_key))
                .set("Content-Type", "application/json")
                .send_json(&body)
            {
                Ok(r) => r
                    .into_json::<Value>()
                    .map_err(|e| (false, format!("Invalid JSON response: {}", e))),
                Err(ureq::Error::Status(code, r)) => {
                    let retryable = code == 429 || code >= 500;
                    let txt = r.into_string().unwrap_or_default();
                    Err((retryable, format!("Supabase Storage List HTTP {}: {}", code, txt)))
                }
                Err(e) => Err((true, format!("Supabase Storage transport error: {}", e))),
            }
        })
    }

    pub fn storage_delete_object(&self, object_path: &str) -> Result<(), String> {
        let clean = object_path.trim().trim_start_matches('/').to_string();
        if clean.is_empty() {
            return Err("Storage object path is required".to_string());
        }
        let body = json!({ "prefixes": [clean] });
        self.execute_with_retry("Storage Delete", |cfg, agent| {
            let url = format!(
                "{}{}/object/{}",
                cfg.supabase_url, cfg.supabase_storage_path, url_encode(&cfg.supabase_bucket)
            );
            match agent
                .request("DELETE", &url)
                .set("apikey", &cfg.supabase_secret_key)
                .set("Authorization", &format!("Bearer {}", cfg.supabase_secret_key))
                .set("Content-Type", "application/json")
                .send_json(&body)
            {
                Ok(_) => Ok(()),
                Err(ureq::Error::Status(code, r)) => {
                    let retryable = code == 429 || code >= 500;
                    let txt = r.into_string().unwrap_or_default();
                    Err((retryable, format!("Supabase Storage Delete HTTP {}: {}", code, txt)))
                }
                Err(e) => Err((true, format!("Supabase Storage transport error: {}", e))),
            }
        })
    }

    pub fn fetch_remote_bytes(&self, url: &str) -> Result<(Vec<u8>, Option<String>), String> {
        let lower = url.to_ascii_lowercase();
        if lower.contains("localhost") || lower.contains("127.0.0.1") || lower.contains("169.254.") {
            return Err("Remote image host is not allowed".to_string());
        }
        let cfg = self.get_config();
        let max_bytes = (cfg.media_max_upload_mb.max(1) as u64) * 1024 * 1024 + 1;
        let resp = self
            .http_agent()
            .get(url)
            .set("Accept", "image/*")
            .call()
            .map_err(|e| format!("Failed to fetch remote image: {}", e))?;
        let mime = resp
            .header("content-type")
            .map(|s| s.split(';').next().unwrap_or(s).trim().to_string());
        let mut bytes = Vec::new();
        use std::io::Read;
        resp.into_reader()
            .take(max_bytes)
            .read_to_end(&mut bytes)
            .map_err(|e| format!("Failed reading remote image bytes: {}", e))?;
        Ok((bytes, mime))
    }

    pub fn authenticate_request(
        &self,
        bearer_token: Option<&str>,
        requested_ws: Option<&str>,
    ) -> Result<AuthContext, String> {
        let cfg = self.get_config();
        let raw_token = if let Some(tok) = bearer_token.map(str::trim).filter(|s| !s.is_empty()) {
            Some(tok.to_string())
        } else if !cfg.local_auth_required {
            cfg.default_api_key.clone()
        } else {
            return Err("Authentication required (localAuthRequired=true)".to_string());
        };

        if cfg.is_offline_mode() {
            let ws_id = requested_ws
                .map(str::trim)
                .filter(|s| !s.is_empty())
                .map(String::from)
                .or(cfg.default_workspace_id.clone())
                .unwrap_or_else(|| "ws-local".to_string());
            if !cfg.allowed_workspaces.is_empty() && !cfg.allowed_workspaces.contains(&ws_id) {
                return Err(format!("Workspace '{}' is not in allowedWorkspaces", ws_id));
            }
            return Ok(AuthContext {
                auth_type: "local_offline".to_string(),
                account_id: "acc-local".to_string(),
                workspace_id: ws_id,
                email: "offline@chrono.connector".to_string(),
                scopes: vec!["read".into(), "write".into(), "upload".into()],
            });
        }

        if raw_token.is_none() && !cfg.local_auth_required {
            let ws_id = requested_ws
                .map(str::trim)
                .filter(|s| !s.is_empty())
                .map(String::from)
                .or(cfg.default_workspace_id.clone())
                .ok_or_else(|| "defaultWorkspaceId missing in connector config".to_string())?;

            if !cfg.allowed_workspaces.is_empty() && !cfg.allowed_workspaces.contains(&ws_id) {
                return Err(format!("Workspace '{}' is not in allowedWorkspaces", ws_id));
            }

            let cache_key = format!("local_trusted:{}", ws_id);
            {
                let guard = self.auth_cache.lock().unwrap_or_else(|e| e.into_inner());
                if let Some(entry) = guard.get(&cache_key) {
                    if Instant::now() < entry.expires_at {
                        self.cache_hits.fetch_add(1, Ordering::Relaxed);
                        return Ok(entry.ctx.clone());
                    }
                }
            }

            let members = self.rest_get(&format!(
                "workspace_members?workspace_id=eq.{}&select=account_id&order=joined_at.asc&limit=1",
                url_encode(&ws_id)
            ))?;
            let account_id = members
                .as_array()
                .and_then(|a| a.first())
                .and_then(|m| m["account_id"].as_str())
                .ok_or_else(|| "No member found for local workspace".to_string())?
                .to_string();

            let ctx = AuthContext {
                auth_type: "local_trusted".to_string(),
                account_id,
                workspace_id: ws_id,
                email: "local@chrono.connector".to_string(),
                scopes: vec!["read".into(), "write".into(), "upload".into()],
            };

            self.auth_cache.lock().unwrap_or_else(|e| e.into_inner()).insert(
                cache_key,
                CachedAuth {
                    ctx: ctx.clone(),
                    expires_at: Instant::now() + Duration::from_secs(300),
                },
            );
            return Ok(ctx);
        }

        let token = raw_token.ok_or_else(|| "Authentication required".to_string())?;
        let cache_key = format!(
            "{}:{}",
            token,
            requested_ws.unwrap_or(cfg.default_workspace_id.as_deref().unwrap_or(""))
        );

        {
            let guard = self.auth_cache.lock().unwrap_or_else(|e| e.into_inner());
            if let Some(entry) = guard.get(&cache_key) {
                if Instant::now() < entry.expires_at {
                    self.cache_hits.fetch_add(1, Ordering::Relaxed);
                    let ctx = &entry.ctx;
                    if !cfg.allowed_workspaces.is_empty()
                        && !cfg.allowed_workspaces.contains(&ctx.workspace_id)
                    {
                        return Err(format!(
                            "Workspace '{}' is not in allowedWorkspaces",
                            ctx.workspace_id
                        ));
                    }
                    return Ok(ctx.clone());
                }
            }
        }

        if token.starts_with("chr_") {
            let mut hasher = Sha256::new();
            hasher.update(token.as_bytes());
            let hash_hex: String = hasher.finalize().iter().map(|b| format!("{:02x}", b)).collect();

            let rows = self.rest_get(&format!(
                "api_keys?key_hash=eq.{}&select=id,workspace_id,account_id,scopes,revoked_at,expires_at&limit=1",
                hash_hex
            ))?;
            let key_row = rows
                .as_array()
                .and_then(|arr| arr.first())
                .ok_or_else(|| "Invalid Chrono API key".to_string())?;

            if !key_row.get("revoked_at").map(|v| v.is_null()).unwrap_or(true) {
                return Err("API key revoked".to_string());
            }

            let ws_id = key_row["workspace_id"]
                .as_str()
                .ok_or_else(|| "API key missing workspace".to_string())?
                .to_string();
            if let Some(req_ws) = requested_ws {
                if !req_ws.is_empty() && req_ws != ws_id {
                    return Err("Workspace mismatch for API key".to_string());
                }
            }
            if !cfg.allowed_workspaces.is_empty() && !cfg.allowed_workspaces.contains(&ws_id) {
                return Err(format!("Workspace '{}' is not in allowedWorkspaces", ws_id));
            }
            let account_id = key_row["account_id"]
                .as_str()
                .ok_or_else(|| "API key missing account".to_string())?
                .to_string();

            let acc_rows = self.rest_get(&format!(
                "accounts?id=eq.{}&select=id,email&limit=1",
                url_encode(&account_id)
            ))?;
            let email = acc_rows
                .as_array()
                .and_then(|arr| arr.first())
                .and_then(|a| a.get("email"))
                .and_then(|e| e.as_str())
                .unwrap_or("agent@chrono.local")
                .to_string();

            let scopes = key_row["scopes"]
                .as_array()
                .map(|arr| arr.iter().filter_map(|v| v.as_str().map(String::from)).collect::<Vec<_>>())
                .filter(|v| !v.is_empty())
                .unwrap_or_else(|| vec!["read".into(), "write".into(), "upload".into()]);

            let ctx = AuthContext {
                auth_type: "api_key".to_string(),
                account_id,
                workspace_id: ws_id,
                email,
                scopes,
            };

            self.auth_cache.lock().unwrap_or_else(|e| e.into_inner()).insert(
                cache_key,
                CachedAuth {
                    ctx: ctx.clone(),
                    expires_at: Instant::now() + Duration::from_secs(300),
                },
            );
            return Ok(ctx);
        }

        Err("Unsupported authentication token".to_string())
    }

    pub fn get_cached_project_ref(&self, workspace_id: &str, ref_key: &str) -> Option<Value> {
        let cfg = self.get_config();
        if !cfg.enable_cache {
            return None;
        }
        let key = format!("{}:{}", workspace_id, ref_key.trim().to_ascii_lowercase());
        let guard = self.project_ref_cache.lock().unwrap_or_else(|e| e.into_inner());
        let entry = guard.get(&key)?;
        if Instant::now() < entry.expires_at {
            self.cache_hits.fetch_add(1, Ordering::Relaxed);
            return Some(entry.payload.clone());
        }
        None
    }

    pub fn put_cached_project_ref(&self, workspace_id: &str, ref_key: &str, row: Value) {
        let cfg = self.get_config();
        if !cfg.enable_cache {
            return;
        }
        let key = format!("{}:{}", workspace_id, ref_key.trim().to_ascii_lowercase());
        self.project_ref_cache
            .lock()
            .unwrap_or_else(|e| e.into_inner())
            .insert(
                key,
                CachedValue {
                    payload: row,
                    expires_at: Instant::now() + Duration::from_secs(cfg.cache_ttl_secs),
                },
            );
    }

    pub fn get_cached_snapshot(&self, workspace_id: &str, project_id: &str) -> Option<Value> {
        let cfg = self.get_config();
        if !cfg.enable_cache {
            return None;
        }
        let key = format!("{}:{}", workspace_id, project_id);
        let guard = self.snapshot_cache.lock().unwrap_or_else(|e| e.into_inner());
        let entry = guard.get(&key)?;
        if Instant::now() < entry.expires_at {
            self.cache_hits.fetch_add(1, Ordering::Relaxed);
            return Some(entry.payload.clone());
        }
        None
    }

    pub fn put_cached_snapshot(&self, workspace_id: &str, project_id: &str, payload: Value) {
        let cfg = self.get_config();
        if !cfg.enable_cache {
            return;
        }
        let key = format!("{}:{}", workspace_id, project_id);
        self.snapshot_cache
            .lock()
            .unwrap_or_else(|e| e.into_inner())
            .insert(
                key,
                CachedValue {
                    payload,
                    expires_at: Instant::now() + Duration::from_secs(cfg.cache_ttl_secs),
                },
            );
    }

    pub fn invalidate_workspace_snapshots(&self, workspace_id: &str) {
        let prefix = format!("{}:", workspace_id);
        self.snapshot_cache
            .lock()
            .unwrap_or_else(|e| e.into_inner())
            .retain(|k, _| !k.starts_with(&prefix));
        self.project_ref_cache
            .lock()
            .unwrap_or_else(|e| e.into_inner())
            .retain(|k, _| !k.starts_with(&prefix));
    }

    pub fn cache_issue(&self, issue: &Value) {
        if let Some(id) = issue["id"].as_str() {
            self.issue_cache
                .lock()
                .unwrap_or_else(|e| e.into_inner())
                .insert(id.to_string(), issue.clone());
        }
    }

    pub fn check_issue_patch_noop(
        &self,
        issue_id: &str,
        updates: &serde_json::Map<String, Value>,
    ) -> Option<Value> {
        let cfg = self.get_config();
        if !cfg.dedup_issue_patches {
            return None;
        }
        let guard = self.issue_cache.lock().unwrap_or_else(|e| e.into_inner());
        let cached = guard.get(issue_id)?;
        let mut checked_any = false;
        for (k, new_val) in updates {
            if k == "updated_at" || k == "completed_at" {
                continue;
            }
            checked_any = true;
            match cached.get(k) {
                Some(old_val) if old_val == new_val => {}
                _ => return None,
            }
        }
        if checked_any {
            self.dedup_skips.fetch_add(1, Ordering::Relaxed);
            Some(cached.clone())
        } else {
            None
        }
    }

    pub fn flush_activity_batch(&self, items: &[QueuedActivityEvent]) -> Result<usize, String> {
        if items.is_empty() {
            return Ok(0);
        }
        let rows: Vec<Value> = items
            .iter()
            .map(|ev| {
                json!({
                    "workspace_id": ev.workspace_id,
                    "project_id": ev.project_id,
                    "issue_id": ev.issue_id,
                    "user_id": ev.user_id,
                    "entity_type": ev.entity_type,
                    "entity_id": ev.entity_id,
                    "action": ev.action,
                    "details": ev.details,
                    "source": ev.source,
                    "metadata": ev.metadata,
                })
            })
            .collect();

        self.rest_post("activity_logs", &Value::Array(rows), Some("return=minimal"))?;
        self.log(
            "INFO",
            &format!("Flushed {} activity event(s) to Supabase", items.len()),
        );
        Ok(items.len())
    }
}
