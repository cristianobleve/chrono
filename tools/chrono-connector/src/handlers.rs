use crate::assets::lookup_static_asset;
use crate::config::{
    normalize_db_backend, normalize_db_provider, normalize_media_backend,
    normalize_media_provider, normalize_priority, ConnectorConfig,
};
use crate::db_admin::{
    handle_db_backup, handle_db_overview, handle_db_row_delete, handle_db_row_detail,
    handle_db_row_patch, handle_db_rows_get, handle_storage_delete, handle_storage_list,
    handle_storage_upload, infer_media_mime, resolve_local_media_segments,
};
use crate::logger::read_tail_lines;
use crate::media::{
    decode_base64_data_url, optimize_media_bytes_with_format, parse_multipart_form_data,
    sanitize_filename_stem, unique_stamp, MediaKind, MediaOptimizeOptions,
};
use crate::queue::{ActivityQueue, QueuedActivityEvent};
use crate::setup::{handle_setup_complete, handle_setup_import, handle_setup_probe};
use crate::supabase::{
    derive_external_ref, normalize_repo_url, now_iso_utc, slugify_name, url_encode, AuthContext,
    SupabaseClient,
};
use crate::webui::render_web_ui_html;
use crate::win::{apply_process_priority, sync_windows_autostart};
use serde_json::{json, Value};
use std::collections::{HashMap, HashSet};
use std::fs;
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use std::sync::{Arc, Mutex};
use std::time::Instant;

pub struct AppState {
    pub sb: SupabaseClient,
    pub queue: ActivityQueue,
    pub started_at: Instant,
    pub requests_served: AtomicU64,
    pub running: AtomicBool,
    pub update_state: Mutex<crate::updater::ConnectorUpdateStatus>,
}

impl AppState {
    pub fn reload_settings(&self) -> Result<ConnectorConfig, String> {
        let next = ConnectorConfig::load()?;
        apply_process_priority(&next.startup_priority);
        if let Ok(exe) = std::env::current_exe() {
            let _ = sync_windows_autostart(next.autostart, &exe);
        }
        self.sb.set_config(next.clone());
        self.sb.clear_all_caches();
        Ok(next)
    }

    pub fn update_setting(&self, mutate: impl FnOnce(&mut ConnectorConfig)) -> Result<ConnectorConfig, String> {
        let mut next = self.sb.get_config();
        mutate(&mut next);
        next.save()?;
        self.sb.set_config(next.clone());
        Ok(next)
    }
}

pub struct HttpReply {
    pub status: u16,
    pub content_type: &'static str,
    pub body: Value,
    pub raw_body: Option<String>,
    pub raw_bytes: Option<&'static [u8]>,
    pub owned_bytes: Option<Vec<u8>>,
    pub cache_control: Option<&'static str>,
    pub location: Option<&'static str>,
}

impl HttpReply {
    pub fn ok(body: Value) -> Self {
        Self {
            status: 200,
            content_type: "application/json",
            body,
            raw_body: None,
            raw_bytes: None,
            owned_bytes: None,
            cache_control: Some("no-store"),
            location: None,
        }
    }
    pub fn html(html: &'static str) -> Self {
        Self {
            status: 200,
            content_type: "text/html; charset=utf-8",
            body: Value::Null,
            raw_body: Some(html.to_string()),
            raw_bytes: None,
            owned_bytes: None,
            cache_control: Some("no-store"),
            location: None,
        }
    }
    pub fn bytes(content_type: &'static str, data: &'static [u8], cache_control: &'static str) -> Self {
        Self {
            status: 200,
            content_type,
            body: Value::Null,
            raw_body: None,
            raw_bytes: Some(data),
            owned_bytes: None,
            cache_control: Some(cache_control),
            location: None,
        }
    }
    pub fn owned_bytes(content_type: &'static str, data: Vec<u8>, cache_control: &'static str) -> Self {
        Self {
            status: 200,
            content_type,
            body: Value::Null,
            raw_body: None,
            raw_bytes: None,
            owned_bytes: Some(data),
            cache_control: Some(cache_control),
            location: None,
        }
    }
    pub fn redirect(location: &'static str) -> Self {
        Self {
            status: 302,
            content_type: "text/plain; charset=utf-8",
            body: Value::Null,
            raw_body: Some(String::new()),
            raw_bytes: None,
            owned_bytes: None,
            cache_control: Some("no-store"),
            location: Some(location),
        }
    }
    pub fn created(body: Value) -> Self {
        Self {
            status: 201,
            content_type: "application/json",
            body,
            raw_body: None,
            raw_bytes: None,
            owned_bytes: None,
            cache_control: Some("no-store"),
            location: None,
        }
    }
    pub fn accepted(body: Value) -> Self {
        Self {
            status: 202,
            content_type: "application/json",
            body,
            raw_body: None,
            raw_bytes: None,
            owned_bytes: None,
            cache_control: Some("no-store"),
            location: None,
        }
    }
    pub fn err(status: u16, message: impl Into<String>) -> Self {
        Self {
            status,
            content_type: "application/json",
            body: json!({ "error": message.into() }),
            raw_body: None,
            raw_bytes: None,
            owned_bytes: None,
            cache_control: Some("no-store"),
            location: None,
        }
    }
}

pub fn clean_subpath(raw: &str, fallback: &str) -> String {
    let trimmed = raw.trim().trim_end_matches('/');
    if trimmed.is_empty() {
        fallback.to_string()
    } else if trimmed.starts_with('/') {
        trimmed.to_string()
    } else {
        format!("/{}", trimmed)
    }
}

pub fn sanitized_settings_json(cfg: &ConnectorConfig) -> Value {
    let mut m = serde_json::Map::new();
    m.insert("listenAddr".into(), json!(cfg.listen_addr));
    m.insert("dashboardUrl".into(), json!(cfg.dashboard_url));
    m.insert("publicMediaBaseUrl".into(), json!(cfg.public_media_base_url));
    m.insert("supabaseUrl".into(), json!(cfg.supabase_url));
    m.insert("supabaseRestPath".into(), json!(cfg.supabase_rest_path));
    m.insert("supabaseStoragePath".into(), json!(cfg.supabase_storage_path));
    m.insert("supabaseBucket".into(), json!(cfg.supabase_bucket));
    m.insert("supabaseSecretKeySet".into(), json!(!cfg.supabase_secret_key.trim().is_empty()));
    m.insert("defaultWorkspaceId".into(), json!(cfg.default_workspace_id));
    m.insert(
        "defaultApiKeySet".into(),
        json!(cfg.default_api_key.as_ref().map(|s| !s.trim().is_empty()).unwrap_or(false)),
    );
    m.insert("autostart".into(), json!(cfg.autostart));
    m.insert("startupPriority".into(), json!(cfg.startup_priority));
    m.insert("strictLocalOnly".into(), json!(cfg.strict_local_only));
    m.insert("localOfflineMode".into(), json!(cfg.local_offline_mode));
    m.insert("supabaseConfigured".into(), json!(cfg.supabase_configured()));
    m.insert("offlineMode".into(), json!(cfg.is_offline_mode()));
    m.insert("enableLocalWebUi".into(), json!(cfg.enable_local_web_ui));
    m.insert("pauseSync".into(), json!(cfg.pause_sync));
    m.insert("autoFlushEnabled".into(), json!(cfg.auto_flush_enabled));
    m.insert("flushIntervalSecs".into(), json!(cfg.flush_interval_secs));
    m.insert("offlineQueueEnabled".into(), json!(cfg.offline_queue_enabled));
    m.insert("maxQueueSize".into(), json!(cfg.max_queue_size));
    m.insert("batchFlushMaxSize".into(), json!(cfg.batch_flush_max_size));
    m.insert("coalesceActions".into(), json!(cfg.coalesce_actions));
    m.insert("maxRetryAttempts".into(), json!(cfg.max_retry_attempts));
    m.insert("retryBackoffMs".into(), json!(cfg.retry_backoff_ms));
    m.insert("httpTimeoutSecs".into(), json!(cfg.http_timeout_secs));
    m.insert("enableCache".into(), json!(cfg.enable_cache));
    m.insert("cacheTtlSecs".into(), json!(cfg.cache_ttl_secs));
    m.insert("dedupIssuePatches".into(), json!(cfg.dedup_issue_patches));
    m.insert("localAuthRequired".into(), json!(cfg.local_auth_required));
    m.insert("allowedWorkspaces".into(), json!(cfg.allowed_workspaces));
    m.insert("mediaAlwaysWebp".into(), json!(cfg.media_always_webp));
    m.insert("mediaCoverMaxWidth".into(), json!(cfg.media_cover_max_width));
    m.insert("mediaCoverMaxHeight".into(), json!(cfg.media_cover_max_height));
    m.insert("mediaIconMaxSize".into(), json!(cfg.media_icon_max_size));
    m.insert("mediaMaxUploadMb".into(), json!(cfg.media_max_upload_mb));
    m.insert("mediaSvgSanitize".into(), json!(cfg.media_svg_sanitize));
    m.insert("trayMenuOnLeftClick".into(), json!(cfg.tray_menu_on_left_click));
    m.insert("trayNotificationsOnError".into(), json!(cfg.tray_notifications_on_error));
    m.insert("logToFile".into(), json!(cfg.log_to_file));
    m.insert("logMaxSizeMb".into(), json!(cfg.log_max_size_mb));
    m.insert("setupCompleted".into(), json!(cfg.is_setup_completed()));
    m.insert("dbBackend".into(), json!(cfg.db_backend));
    m.insert("dbProvider".into(), json!(cfg.db_provider));
    m.insert("localDbHost".into(), json!(cfg.local_db_host));
    m.insert("localDbPort".into(), json!(cfg.local_db_port));
    m.insert("localDbName".into(), json!(cfg.local_db_name));
    m.insert("localDbUser".into(), json!(cfg.local_db_user));
    m.insert(
        "localDbPasswordSet".into(),
        json!(!cfg.local_db_password.trim().is_empty()),
    );
    m.insert("localDbUrl".into(), json!(cfg.local_db_url));
    m.insert("sqlitePath".into(), json!(cfg.sqlite_path));
    m.insert("mediaBackend".into(), json!(cfg.media_backend));
    m.insert("mediaProvider".into(), json!(cfg.media_provider));
    m.insert("mediaS3Endpoint".into(), json!(cfg.media_s3_endpoint));
    m.insert("mediaS3Region".into(), json!(cfg.media_s3_region));
    m.insert("mediaS3Bucket".into(), json!(cfg.media_s3_bucket));
    m.insert("mediaS3PublicUrl".into(), json!(cfg.media_s3_public_url));
    m.insert("mediaS3AccessKeyId".into(), json!(cfg.media_s3_access_key_id));
    m.insert(
        "mediaS3SecretAccessKeySet".into(),
        json!(!cfg.media_s3_secret_access_key.trim().is_empty()),
    );
    m.insert("localMediaDir".into(), json!(cfg.local_media_dir));
    m.insert("forwardNodeEvents".into(), json!(cfg.forward_node_events));
    m.insert("autoCheckUpdates".into(), json!(cfg.auto_check_updates));
    m.insert("updateManifestUrl".into(), json!(cfg.update_manifest_url));
    m.insert("connectorVersion".into(), json!(crate::updater::CONNECTOR_VERSION));
    m.insert("configFilePath".into(), json!(cfg.config_file_path.to_string_lossy()));
    m.insert("logFilePath".into(), json!(cfg.log_file_path.to_string_lossy()));
    m.insert("queueFilePath".into(), json!(cfg.queue_file_path.to_string_lossy()));
    Value::Object(m)
}

pub fn apply_settings_patch(
    c: &mut ConnectorConfig,
    patch: &Value,
    ignore_empty_strings: bool,
) -> bool {
    let mut cache_needs_clear = false;

    if let Some(s) = patch["listenAddr"].as_str().map(str::trim).filter(|v| !v.is_empty()) {
        c.listen_addr = s.to_string();
    }
    if let Some(s) = patch["dashboardUrl"]
        .as_str()
        .map(|v| v.trim().trim_end_matches('/'))
        .filter(|v| !v.is_empty())
    {
        c.dashboard_url = s.to_string();
    }
    if let Some(s) = patch["publicMediaBaseUrl"]
        .as_str()
        .map(|v| v.trim().trim_end_matches('/'))
        .filter(|v| !v.is_empty())
    {
        c.public_media_base_url = s.to_string();
    }
    if let Some(s) = patch["supabaseUrl"]
        .as_str()
        .map(|v| v.trim().trim_end_matches('/'))
    {
        if !ignore_empty_strings || !s.is_empty() {
            c.supabase_url = s.to_string();
            cache_needs_clear = true;
        }
    }
    if let Some(s) = patch["supabaseSecretKey"]
        .as_str()
        .map(str::trim)
        .filter(|v| !v.is_empty())
    {
        c.supabase_secret_key = s.to_string();
        cache_needs_clear = true;
    } else if patch["clearSupabaseSecretKey"].as_bool() == Some(true) {
        c.supabase_secret_key.clear();
        cache_needs_clear = true;
    }
    if let Some(s) = patch["supabaseRestPath"].as_str() {
        if !ignore_empty_strings || !s.trim().is_empty() {
            c.supabase_rest_path = clean_subpath(s, "/rest/v1");
            cache_needs_clear = true;
        }
    }
    if let Some(s) = patch["supabaseStoragePath"].as_str() {
        if !ignore_empty_strings || !s.trim().is_empty() {
            c.supabase_storage_path = clean_subpath(s, "/storage/v1");
        }
    }
    if let Some(s) = patch["supabaseBucket"]
        .as_str()
        .map(str::trim)
        .filter(|v| !v.is_empty())
    {
        c.supabase_bucket = s.to_string();
    }
    if let Some(v) = patch.get("defaultWorkspaceId") {
        let next = v
            .as_str()
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .map(String::from);
        if !ignore_empty_strings || next.is_some() {
            c.default_workspace_id = next;
            cache_needs_clear = true;
        }
    }
    if let Some(s) = patch["defaultApiKey"]
        .as_str()
        .map(str::trim)
        .filter(|v| !v.is_empty())
    {
        c.default_api_key = Some(s.to_string());
        cache_needs_clear = true;
    } else if patch["clearDefaultApiKey"].as_bool() == Some(true) {
        c.default_api_key = None;
        cache_needs_clear = true;
    }
    if let Some(b) = patch["autostart"].as_bool() {
        c.autostart = b;
    }
    if let Some(s) = patch["startupPriority"].as_str() {
        if !ignore_empty_strings || !s.trim().is_empty() {
            c.startup_priority = normalize_priority(Some(s));
        }
    }
    if let Some(b) = patch["strictLocalOnly"].as_bool() {
        c.strict_local_only = b;
    }
    if let Some(b) = patch["localOfflineMode"].as_bool() {
        c.local_offline_mode = b;
    }
    if let Some(b) = patch["enableLocalWebUi"].as_bool() {
        c.enable_local_web_ui = b;
    }
    if let Some(b) = patch["pauseSync"].as_bool() {
        c.pause_sync = b;
    }
    if let Some(b) = patch["autoFlushEnabled"].as_bool() {
        c.auto_flush_enabled = b;
    }
    if let Some(n) = patch["flushIntervalSecs"].as_u64() {
        c.flush_interval_secs = n.clamp(2, 3600);
    }
    if let Some(b) = patch["offlineQueueEnabled"].as_bool() {
        c.offline_queue_enabled = b;
    }
    if let Some(n) = patch["maxQueueSize"].as_u64() {
        c.max_queue_size = (n as usize).clamp(10, 10000);
    }
    if let Some(n) = patch["batchFlushMaxSize"].as_u64() {
        c.batch_flush_max_size = (n as usize).clamp(1, 200);
    }
    if let Some(arr) = patch["coalesceActions"].as_array() {
        c.coalesce_actions = arr
            .iter()
            .filter_map(|v| v.as_str())
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .map(String::from)
            .collect();
    }
    if let Some(n) = patch["maxRetryAttempts"].as_u64() {
        c.max_retry_attempts = (n as u32).clamp(0, 10);
    }
    if let Some(n) = patch["retryBackoffMs"].as_u64() {
        c.retry_backoff_ms = n.clamp(200, 30000);
    }
    if let Some(n) = patch["httpTimeoutSecs"].as_u64() {
        c.http_timeout_secs = n.clamp(3, 120);
    }
    if let Some(b) = patch["enableCache"].as_bool() {
        if !b {
            cache_needs_clear = true;
        }
        c.enable_cache = b;
    }
    if let Some(n) = patch["cacheTtlSecs"].as_u64() {
        c.cache_ttl_secs = n.clamp(2, 3600);
    }
    if let Some(b) = patch["dedupIssuePatches"].as_bool() {
        c.dedup_issue_patches = b;
    }
    if let Some(b) = patch["localAuthRequired"].as_bool() {
        c.local_auth_required = b;
        cache_needs_clear = true;
    }
    if let Some(arr) = patch["allowedWorkspaces"].as_array() {
        c.allowed_workspaces = arr
            .iter()
            .filter_map(|v| v.as_str())
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .map(String::from)
            .collect();
        cache_needs_clear = true;
    }
    if let Some(b) = patch["mediaAlwaysWebp"].as_bool() {
        c.media_always_webp = b;
    }
    if let Some(n) = patch["mediaCoverMaxWidth"].as_u64() {
        c.media_cover_max_width = (n as u32).clamp(640, 4096);
    }
    if let Some(n) = patch["mediaCoverMaxHeight"].as_u64() {
        c.media_cover_max_height = (n as u32).clamp(320, 4096);
    }
    if let Some(n) = patch["mediaIconMaxSize"].as_u64() {
        c.media_icon_max_size = (n as u32).clamp(64, 2048);
    }
    if let Some(n) = patch["mediaMaxUploadMb"].as_u64() {
        c.media_max_upload_mb = n.clamp(1, 50);
    }
    if let Some(b) = patch["mediaSvgSanitize"].as_bool() {
        c.media_svg_sanitize = b;
    }
    if let Some(b) = patch["trayMenuOnLeftClick"].as_bool() {
        c.tray_menu_on_left_click = b;
    }
    if let Some(b) = patch["trayNotificationsOnError"].as_bool() {
        c.tray_notifications_on_error = b;
    }
    if let Some(b) = patch["logToFile"].as_bool() {
        c.log_to_file = b;
    }
    if let Some(n) = patch["logMaxSizeMb"].as_u64() {
        c.log_max_size_mb = n.clamp(1, 50);
    }
    if let Some(b) = patch["setupCompleted"].as_bool() {
        c.setup_completed = Some(b);
    }
    if let Some(ldb) = patch.get("localDb").and_then(|v| v.as_object()) {
        if let Some(s) = ldb
            .get("provider")
            .and_then(|v| v.as_str())
            .filter(|s| !s.trim().is_empty())
        {
            c.db_provider = normalize_db_provider(s);
        }
        if let Some(s) = ldb
            .get("host")
            .and_then(|v| v.as_str())
            .map(str::trim)
            .filter(|s| !s.is_empty())
        {
            c.local_db_host = s.to_string();
        }
        if let Some(n) = ldb.get("port").and_then(|v| v.as_u64()) {
            c.local_db_port = (n.clamp(1, 65535)) as u16;
        }
        if let Some(s) = ldb
            .get("database")
            .and_then(|v| v.as_str())
            .map(str::trim)
            .filter(|s| !s.is_empty())
        {
            c.local_db_name = s.to_string();
        }
        if let Some(s) = ldb
            .get("username")
            .and_then(|v| v.as_str())
            .map(str::trim)
            .filter(|s| !s.is_empty())
        {
            c.local_db_user = s.to_string();
        }
        if let Some(s) = ldb
            .get("password")
            .and_then(|v| v.as_str())
            .map(str::trim)
            .filter(|s| !s.is_empty())
        {
            c.local_db_password = s.to_string();
        }
        if let Some(s) = ldb.get("httpUrl").and_then(|v| v.as_str()).map(str::trim) {
            if !ignore_empty_strings || !s.is_empty() {
                c.local_db_url = s.to_string();
            }
        }
    }
    if let Some(s) = patch["dbBackend"]
        .as_str()
        .or_else(|| patch["dbMode"].as_str())
    {
        if !ignore_empty_strings || !s.trim().is_empty() {
            c.db_backend = normalize_db_backend(s);
        }
    }
    if let Some(s) = patch["dbProvider"].as_str() {
        if !ignore_empty_strings || !s.trim().is_empty() {
            c.db_provider = normalize_db_provider(s);
        }
    }
    if let Some(s) = patch["localDbHost"]
        .as_str()
        .map(str::trim)
        .filter(|v| !v.is_empty())
    {
        c.local_db_host = s.to_string();
    }
    if let Some(n) = patch["localDbPort"]
        .as_u64()
        .or_else(|| {
            patch["localDbPort"]
                .as_str()
                .and_then(|s| s.trim().parse::<u64>().ok())
        })
    {
        c.local_db_port = (n.clamp(1, 65535)) as u16;
    }
    if let Some(s) = patch["localDbName"]
        .as_str()
        .map(str::trim)
        .filter(|v| !v.is_empty())
    {
        c.local_db_name = s.to_string();
    }
    if let Some(s) = patch["localDbUser"]
        .as_str()
        .map(str::trim)
        .filter(|v| !v.is_empty())
    {
        c.local_db_user = s.to_string();
    }
    if let Some(s) = patch["localDbPassword"]
        .as_str()
        .map(str::trim)
        .filter(|v| !v.is_empty())
    {
        c.local_db_password = s.to_string();
    } else if patch["clearLocalDbPassword"].as_bool() == Some(true) {
        c.local_db_password.clear();
    }
    if let Some(s) = patch["localDbUrl"].as_str().map(str::trim) {
        if !ignore_empty_strings || !s.is_empty() {
            c.local_db_url = s.to_string();
        }
    }
    if let Some(s) = patch["sqlitePath"].as_str().map(str::trim) {
        if !ignore_empty_strings || !s.is_empty() {
            c.sqlite_path = s.to_string();
        }
    }
    if let Some(s) = patch["mediaBackend"]
        .as_str()
        .or_else(|| patch["mediaMode"].as_str())
    {
        if !ignore_empty_strings || !s.trim().is_empty() {
            c.media_backend = normalize_media_backend(s);
        }
    }
    if let Some(s) = patch["mediaProvider"].as_str() {
        if !ignore_empty_strings || !s.trim().is_empty() {
            c.media_provider = normalize_media_provider(s);
        }
    }
    if let Some(s) = patch["mediaS3Endpoint"]
        .as_str()
        .map(|v| v.trim().trim_end_matches('/'))
    {
        if !ignore_empty_strings || !s.is_empty() {
            c.media_s3_endpoint = s.to_string();
        }
    }
    if let Some(s) = patch["mediaS3Region"]
        .as_str()
        .map(str::trim)
        .filter(|v| !v.is_empty())
    {
        c.media_s3_region = s.to_string();
    }
    if let Some(s) = patch["mediaS3Bucket"].as_str().map(str::trim) {
        if !ignore_empty_strings || !s.is_empty() {
            c.media_s3_bucket = s.to_string();
        }
    }
    if let Some(s) = patch["mediaS3PublicUrl"]
        .as_str()
        .map(|v| v.trim().trim_end_matches('/'))
    {
        if !ignore_empty_strings || !s.is_empty() {
            c.media_s3_public_url = s.to_string();
        }
    }
    if let Some(s) = patch["mediaS3AccessKeyId"].as_str().map(str::trim) {
        if !ignore_empty_strings || !s.is_empty() {
            c.media_s3_access_key_id = s.to_string();
        }
    }
    if let Some(s) = patch["mediaS3SecretAccessKey"]
        .as_str()
        .map(str::trim)
        .filter(|v| !v.is_empty())
    {
        c.media_s3_secret_access_key = s.to_string();
    } else if patch["clearMediaS3SecretAccessKey"].as_bool() == Some(true) {
        c.media_s3_secret_access_key.clear();
    }
    if let Some(s) = patch["localMediaDir"].as_str().map(str::trim) {
        if !ignore_empty_strings || !s.is_empty() {
            c.local_media_dir = s.to_string();
        }
    }
    if let Some(b) = patch["forwardNodeEvents"].as_bool() {
        c.forward_node_events = b;
    }
    if let Some(b) = patch["autoCheckUpdates"].as_bool() {
        c.auto_check_updates = b;
    }
    if let Some(s) = patch["updateManifestUrl"]
        .as_str()
        .map(str::trim)
        .filter(|v| !v.is_empty())
    {
        c.update_manifest_url = s.to_string();
    }

    cache_needs_clear
}

fn pg_quote(raw: &str) -> String {
    let escaped = raw.replace('\\', "\\\\").replace('"', "\\\"");
    format!("\"{}\"", escaped)
}

fn percent_decode(raw: &str) -> String {
    let bytes = raw.as_bytes();
    let mut out = Vec::with_capacity(bytes.len());
    let mut i = 0;
    while i < bytes.len() {
        if bytes[i] == b'%' && i + 2 < bytes.len() {
            if let Ok(hex_str) = std::str::from_utf8(&bytes[i + 1..i + 3]) {
                if let Ok(val) = u8::from_str_radix(hex_str, 16) {
                    out.push(val);
                    i += 3;
                    continue;
                }
            }
        }
        if bytes[i] == b'+' {
            out.push(b' ');
        } else {
            out.push(bytes[i]);
        }
        i += 1;
    }
    String::from_utf8_lossy(&out).to_string()
}

fn parse_url_parts(raw_url: &str) -> (String, HashMap<String, String>) {
    let (path_raw, qs_raw) = raw_url.split_once('?').unwrap_or((raw_url, ""));
    let path = path_raw.trim_end_matches('/');
    let clean_path = if path.is_empty() { "/" } else { path }.to_string();
    let mut query = HashMap::new();
    for pair in qs_raw.split('&') {
        if pair.is_empty() {
            continue;
        }
        let (k, v) = pair.split_once('=').unwrap_or((pair, ""));
        query.insert(percent_decode(k), percent_decode(v));
    }
    (clean_path, query)
}

fn match_project_visuals(name: &str, summary: Option<&str>) -> (&'static str, &'static str, &'static str, &'static str) {
    let haystack = format!("{} {}", name, summary.unwrap_or("")).to_ascii_lowercase();
    let rules: &[(&[&str], &str, &str, &str)] = &[
        (&["ai", "neural", "llm", "gemini", "claude", "gpt", "agent", "ml", "rag"], "sparkles", "#15171d", "#ffffff"),
        (&["api", "backend", "server", "worker", "gateway", "proxy", "cron", "sync"], "server", "#121419", "#e4e4e7"),
        (&["db", "database", "sql", "postgres", "supabase", "prisma", "sqlite", "redis"], "database", "#121419", "#34d399"),
        (&["cdn", "cloud", "storage", "r2", "s3", "deploy", "vercel", "docker", "infra"], "cloud", "#0f172a", "#38bdf8"),
        (&["cli", "terminal", "shell", "script", "bash", "pwsh", "cmd", "devtool"], "browserterminal", "#111113", "#f4f4f5"),
        (&["auth", "security", "guard", "vault", "shield", "key", "encrypt", "oauth"], "security", "#1e1215", "#f87171"),
        (&["ui", "design", "figma", "theme", "css", "tailwind", "component", "studio"], "palette", "#18181b", "#fafafa"),
        (&["mobile", "android", "ios", "app", "tauri", "desktop", "flutter"], "cpu", "#15171d", "#a1a1aa"),
        (&["web", "site", "landing", "portfolio", "seo", "next", "astro", "docs", "blog"], "globe", "#121419", "#e4e4e7"),
        (&["video", "audio", "media", "image", "photo", "pdf", "render"], "layers", "#18181b", "#d4d4d8"),
        (&["analytics", "metrics", "finance", "billing", "stripe", "chart", "dashboard"], "chartbar", "#0f172a", "#e2e8f0"),
    ];
    let gradients = [
        "linear-gradient(135deg, #09090b 0%, #18181b 50%, #27272a 100%)",
        "linear-gradient(135deg, #0a0a0f 0%, #111827 55%, #1e293b 100%)",
        "linear-gradient(135deg, #09090b 0%, #171717 55%, #262626 100%)",
        "linear-gradient(135deg, #070b12 0%, #0f172a 60%, #1e293b 100%)",
    ];
    let mut hash: u32 = 0;
    for b in haystack.bytes() {
        hash = hash.wrapping_mul(31).wrapping_add(b as u32);
    }
    let gradient = gradients[(hash as usize) % gradients.len()];

    let words: HashSet<&str> = haystack
        .split(|c: char| !c.is_ascii_alphanumeric())
        .filter(|w| !w.is_empty())
        .collect();

    for (keywords, icon, bg, color) in rules {
        if keywords.iter().any(|k| words.contains(*k)) {
            return (icon, bg, color, gradient);
        }
    }
    ("code", "#15171d", "#ffffff", gradient)
}

pub fn flush_queue_now(state: &AppState, force: bool) -> Result<usize, String> {
    let cfg = state.sb.get_config();
    if cfg.is_offline_mode() {
        return Ok(0);
    }
    if !force && cfg.pause_sync {
        return Ok(0);
    }
    let batch_limit = cfg.batch_flush_max_size.clamp(1, 200);
    let persist = cfg.offline_queue_enabled;
    let max_q = cfg.max_queue_size;
    let mut total = 0usize;

    loop {
        let items = state.queue.take_batch(batch_limit, persist);
        if items.is_empty() {
            break;
        }
        match state.sb.flush_activity_batch(&items) {
            Ok(n) => {
                state.queue.mark_flushed(n);
                total += n;
            }
            Err(err) => {
                state.queue.restore_front(items, max_q, persist);
                return Err(err);
            }
        }
        if !force {
            break;
        }
    }
    Ok(total)
}

fn enqueue_activity(
    state: &AppState,
    auth: &AuthContext,
    action: &str,
    details: Option<String>,
    project_id: Option<String>,
    issue_id: Option<String>,
    entity_type: Option<&str>,
    entity_id: Option<String>,
    source: &str,
    metadata: Value,
) -> usize {
    let cfg = state.sb.get_config();
    state.queue.push_coalesced(
        QueuedActivityEvent {
            workspace_id: auth.workspace_id.clone(),
            project_id,
            issue_id,
            user_id: auth.account_id.clone(),
            entity_type: entity_type.map(String::from),
            entity_id,
            action: action.to_string(),
            details,
            source: source.to_string(),
            metadata,
            count: 1,
        },
        &cfg.coalesce_actions,
        cfg.max_queue_size,
        cfg.offline_queue_enabled,
    )
}

fn find_project_in_workspace(sb: &SupabaseClient, workspace_id: &str, reference: &str) -> Result<Option<Value>, String> {
    let clean = reference.trim();
    if clean.is_empty() {
        return Ok(None);
    }
    if let Some(cached) = sb.get_cached_project_ref(workspace_id, clean) {
        return Ok(Some(cached));
    }
    let q = pg_quote(clean);
    let or_expr = format!("(id.eq.{0},slug.eq.{0},identifier.eq.{0},external_ref.eq.{0})", q);
    let rows = sb.rest_get(&format!(
        "projects?workspace_id=eq.{}&or={}&select=*&limit=1",
        url_encode(workspace_id),
        url_encode(&or_expr)
    ))?;
    let found = rows
        .as_array()
        .and_then(|arr| arr.first())
        .cloned()
        .map(|row| sb.normalize_project_row(row));
    if let Some(ref proj) = found {
        sb.put_cached_project_ref(workspace_id, clean, proj.clone());
        if let Some(pid) = proj["id"].as_str() {
            sb.put_cached_project_ref(workspace_id, pid, proj.clone());
        }
        if let Some(slug) = proj["slug"].as_str() {
            sb.put_cached_project_ref(workspace_id, slug, proj.clone());
        }
        if let Some(ext) = proj["externalRef"].as_str() {
            sb.put_cached_project_ref(workspace_id, ext, proj.clone());
        }
    }
    Ok(found)
}

fn find_issue_in_workspace(sb: &SupabaseClient, workspace_id: &str, reference: &str) -> Result<Option<Value>, String> {
    let clean = reference.trim();
    if clean.is_empty() {
        return Ok(None);
    }
    let q = pg_quote(clean);
    let or_expr = format!("(id.eq.{0},identifier.eq.{0},external_ref.eq.{0})", q);
    let rows = sb.rest_get(&format!(
        "issues?workspace_id=eq.{}&or={}&select=*&limit=1",
        url_encode(workspace_id),
        url_encode(&or_expr)
    ))?;
    let found = rows.as_array().and_then(|arr| arr.first()).cloned();
    if let Some(ref issue) = found {
        sb.cache_issue(issue);
    }
    Ok(found)
}

fn resolve_workspace_project_match(
    sb: &SupabaseClient,
    workspace_id: &str,
    project_id: Option<&str>,
    external_ref: Option<&str>,
    repo_url: Option<&str>,
    slug: Option<&str>,
    name: Option<&str>,
) -> Result<Option<Value>, String> {
    if let Some(pid) = project_id {
        if let Some(found) = find_project_in_workspace(sb, workspace_id, pid)? {
            return Ok(Some(found));
        }
    }
    if let Some(ext) = external_ref {
        let rows = sb.rest_get(&format!(
            "projects?workspace_id=eq.{}&external_ref=eq.{}&select=*&limit=1",
            url_encode(workspace_id),
            url_encode(ext.trim())
        ))?;
        if let Some(found) = rows.as_array().and_then(|a| a.first()).cloned() {
            return Ok(Some(sb.normalize_project_row(found)));
        }
    }
    if let Some(norm_repo) = normalize_repo_url(repo_url) {
        let rows = sb.rest_get(&format!(
            "projects?workspace_id=eq.{}&repo_url=eq.{}&select=*&limit=1",
            url_encode(workspace_id),
            url_encode(&norm_repo)
        ))?;
        if let Some(found) = rows.as_array().and_then(|a| a.first()).cloned() {
            return Ok(Some(sb.normalize_project_row(found)));
        }
    }
    if let Some(sl) = slug {
        let rows = sb.rest_get(&format!(
            "projects?workspace_id=eq.{}&slug=eq.{}&select=*&limit=1",
            url_encode(workspace_id),
            url_encode(sl.trim())
        ))?;
        if let Some(found) = rows.as_array().and_then(|a| a.first()).cloned() {
            return Ok(Some(sb.normalize_project_row(found)));
        }
    }
    if let Some(n) = name {
        let rows = sb.rest_get(&format!(
            "projects?workspace_id=eq.{}&name=ilike.{}&select=*&limit=1",
            url_encode(workspace_id),
            url_encode(n.trim())
        ))?;
        if let Some(found) = rows.as_array().and_then(|a| a.first()).cloned() {
            return Ok(Some(sb.normalize_project_row(found)));
        }
    }
    Ok(None)
}

fn get_default_team_id(sb: &SupabaseClient, workspace_id: &str) -> String {
    if let Ok(rows) = sb.rest_get(&format!(
        "teams?workspace_id=eq.{}&select=id&order=created_at.asc&limit=1",
        url_encode(workspace_id)
    )) {
        if let Some(id) = rows.as_array().and_then(|a| a.first()).and_then(|t| t["id"].as_str()) {
            return id.to_string();
        }
    }
    format!("team-{}", workspace_id)
}

fn next_numeric_identifier(sb: &SupabaseClient, table: &str, workspace_id: &str, prefix: &str) -> String {
    let mut max_num: u64 = 0;
    if let Ok(rows) = sb.rest_get(&format!(
        "{}?workspace_id=eq.{}&select=identifier",
        table,
        url_encode(workspace_id)
    )) {
        let upper_prefix = format!("{}-", prefix.to_ascii_uppercase());
        if let Some(arr) = rows.as_array() {
            for row in arr {
                if let Some(id_str) = row["identifier"].as_str() {
                    let up = id_str.to_ascii_uppercase();
                    if let Some(num_part) = up.strip_prefix(&upper_prefix) {
                        if let Ok(n) = num_part.parse::<u64>() {
                            if n > max_num {
                                max_num = n;
                            }
                        }
                    }
                }
            }
        }
    }
    format!("{}-{}", prefix, max_num + 1)
}

fn ensure_unique_slug(sb: &SupabaseClient, workspace_id: &str, desired: &str) -> String {
    let base = slugify_name(desired, "project");
    if let Ok(rows) = sb.rest_get(&format!(
        "projects?workspace_id=eq.{}&slug=eq.{}&select=id&limit=1",
        url_encode(workspace_id),
        url_encode(&base)
    )) {
        if rows.as_array().map(|a| a.is_empty()).unwrap_or(true) {
            return base;
        }
    }
    format!("{}-{}", base, unique_stamp().split('-').last().unwrap_or("x"))
}

fn upsert_project_links(
    sb: &SupabaseClient,
    project_id: &str,
    links: &[Value],
    replace_all: bool,
) -> Result<(), String> {
    if replace_all {
        sb.rest_delete(&format!("project_links?project_id=eq.{}", url_encode(project_id)))?;
    }
    let existing = sb.rest_get(&format!(
        "project_links?project_id=eq.{}&select=id,url,title,category",
        url_encode(project_id)
    ))?;
    let mut by_url: HashMap<String, Value> = HashMap::new();
    if let Some(arr) = existing.as_array() {
        for item in arr {
            if let Some(u) = item["url"].as_str() {
                by_url.insert(u.trim_end_matches('/').to_ascii_lowercase(), item.clone());
            }
        }
    }

    let mut inserts = Vec::new();
    for item in links {
        let clean_url = item["url"].as_str().unwrap_or("").trim();
        if clean_url.is_empty() {
            continue;
        }
        let key = clean_url.trim_end_matches('/').to_ascii_lowercase();
        let title = item["title"].as_str().unwrap_or("Link");
        let category = item["category"]
            .as_str()
            .unwrap_or(if clean_url.contains("github.com") { "github" } else { "web" });

        if let Some(prev) = by_url.get(&key) {
            if prev["title"].as_str() != Some(title) || prev["category"].as_str() != Some(category) {
                if let Some(lid) = prev["id"].as_str() {
                    let _ = sb.rest_patch(
                        &format!("project_links?id=eq.{}", url_encode(lid)),
                        &json!({ "title": title, "category": category }),
                    );
                }
            }
            continue;
        }

        let row = json!({
            "id": item["id"].as_str().map(String::from).unwrap_or_else(|| format!("link-{}", unique_stamp())),
            "project_id": project_id,
            "title": title,
            "url": clean_url,
            "category": category,
        });
        by_url.insert(key, row.clone());
        inserts.push(row);
    }

    if !inserts.is_empty() {
        sb.rest_post("project_links", &Value::Array(inserts), Some("return=minimal"))?;
    }
    Ok(())
}

fn upsert_milestones_batch(
    sb: &SupabaseClient,
    project_id: &str,
    milestones: &[Value],
) -> Result<Vec<Value>, String> {
    if milestones.is_empty() {
        return Ok(Vec::new());
    }
    let existing = sb.rest_get(&format!(
        "project_milestones?project_id=eq.{}&select=*&order=sort_order.asc",
        url_encode(project_id)
    ))?;
    let mut by_id = HashMap::new();
    let mut by_name = HashMap::new();
    let mut existing_len = 0usize;
    if let Some(arr) = existing.as_array() {
        existing_len = arr.len();
        for row in arr {
            if let Some(id) = row["id"].as_str() {
                by_id.insert(id.to_string(), row.clone());
            }
            if let Some(name) = row["name"].as_str() {
                by_name.insert(name.trim().to_ascii_lowercase(), row.clone());
            }
        }
    }

    let now = now_iso_utc();
    let mut saved = Vec::new();
    for (idx, item) in milestones.iter().enumerate() {
        let name = item["name"].as_str().unwrap_or("").trim();
        if name.is_empty() {
            continue;
        }
        let matched = item["id"]
            .as_str()
            .and_then(|id| by_id.get(id))
            .or_else(|| by_name.get(&name.to_ascii_lowercase()));

        if let Some(m) = matched {
            let mut updates = serde_json::Map::new();
            updates.insert("name".into(), json!(name));
            updates.insert("updated_at".into(), json!(now));
            if item.get("targetDate").is_some() {
                updates.insert("target_date".into(), item["targetDate"].clone());
            }
            if let Some(c) = item.get("completed").and_then(|v| v.as_bool()) {
                updates.insert("completed".into(), json!(c));
            }
            if let Some(so) = item.get("sortOrder").and_then(|v| v.as_i64()) {
                updates.insert("sort_order".into(), json!(so));
            }
            let mid = m["id"].as_str().unwrap_or("");
            let res = sb.rest_patch(
                &format!("project_milestones?id=eq.{}", url_encode(mid)),
                &Value::Object(updates),
            )?;
            if let Some(row) = res.as_array().and_then(|a| a.first()).cloned() {
                saved.push(row);
            }
        } else {
            let row = json!({
                "id": item["id"].as_str().map(String::from).unwrap_or_else(|| format!("ms-{}-{}", unique_stamp(), idx)),
                "project_id": project_id,
                "name": name,
                "target_date": item.get("targetDate").cloned().unwrap_or(Value::Null),
                "completed": item.get("completed").and_then(|v| v.as_bool()).unwrap_or(false),
                "sort_order": item.get("sortOrder").and_then(|v| v.as_i64()).unwrap_or((existing_len + idx + 1) as i64),
                "created_at": now,
                "updated_at": now,
            });
            let res = sb.rest_post("project_milestones", &row, Some("return=representation"))?;
            if let Some(created) = res.as_array().and_then(|a| a.first()).cloned() {
                by_name.insert(name.to_ascii_lowercase(), created.clone());
                saved.push(created);
            }
        }
    }
    Ok(saved)
}

fn upsert_issues_batch(
    sb: &SupabaseClient,
    auth: &AuthContext,
    default_project_id: Option<&str>,
    issues_input: &[Value],
) -> Result<Vec<Value>, String> {
    if issues_input.is_empty() {
        return Ok(Vec::new());
    }
    let team_id = get_default_team_id(sb, &auth.workspace_id);

    let mut ms_by_name: HashMap<String, String> = HashMap::new();
    if let Some(pid) = default_project_id {
        if let Ok(rows) = sb.rest_get(&format!(
            "project_milestones?project_id=eq.{}&select=id,name",
            url_encode(pid)
        )) {
            if let Some(arr) = rows.as_array() {
                for r in arr {
                    if let (Some(id), Some(name)) = (r["id"].as_str(), r["name"].as_str()) {
                        ms_by_name.insert(name.trim().to_ascii_lowercase(), id.to_string());
                    }
                }
            }
        }
    }

    let existing_rows = sb.rest_get(&format!(
        "issues?workspace_id=eq.{}&select=id,identifier,external_ref,status",
        url_encode(&auth.workspace_id)
    ))?;
    let mut by_id: HashMap<String, Value> = HashMap::new();
    let mut by_ident: HashMap<String, Value> = HashMap::new();
    let mut by_ext: HashMap<String, Value> = HashMap::new();
    let mut max_num: u64 = 0;

    if let Some(arr) = existing_rows.as_array() {
        for r in arr {
            if let Some(id) = r["id"].as_str() {
                by_id.insert(id.to_string(), r.clone());
            }
            if let Some(ident) = r["identifier"].as_str() {
                by_ident.insert(ident.to_ascii_uppercase(), r.clone());
                if let Some(num_str) = ident.to_ascii_uppercase().strip_prefix("CHR-") {
                    if let Ok(n) = num_str.parse::<u64>() {
                        if n > max_num {
                            max_num = n;
                        }
                    }
                }
            }
            if let Some(ext) = r["external_ref"].as_str() {
                by_ext.insert(ext.to_string(), r.clone());
            }
        }
    }

    let now = now_iso_utc();
    let mut results = Vec::new();
    let mut pending_parents: Vec<(String, String)> = Vec::new();

    for (idx, item) in issues_input.iter().enumerate() {
        let title = item["title"].as_str().unwrap_or("").trim();
        if title.is_empty() {
            continue;
        }
        let ext_ref = item["externalRef"]
            .as_str()
            .map(|s| s.trim().to_string())
            .filter(|s| !s.is_empty());

        let matched = item["id"]
            .as_str()
            .and_then(|id| by_id.get(id))
            .or_else(|| {
                item["identifier"]
                    .as_str()
                    .and_then(|i| by_ident.get(&i.to_ascii_uppercase()))
            })
            .or_else(|| ext_ref.as_ref().and_then(|e| by_ext.get(e)))
            .cloned();

        let resolved_ms_id: Option<Value> = if item.get("milestoneId").is_some() {
            Some(item["milestoneId"].clone())
        } else if let Some(mname) = item["milestoneName"].as_str() {
            Some(
                ms_by_name
                    .get(&mname.trim().to_ascii_lowercase())
                    .map(|id| json!(id))
                    .unwrap_or(Value::Null),
            )
        } else {
            None
        };

        let resolved_parent_id: Option<Value> = if item.get("parentIssueId").is_some() {
            Some(item["parentIssueId"].clone())
        } else if let Some(pext) = item["parentExternalRef"].as_str() {
            Some(
                by_ext
                    .get(pext.trim())
                    .and_then(|r| r["id"].as_str())
                    .map(|id| json!(id))
                    .unwrap_or(Value::Null),
            )
        } else {
            None
        };

        if let Some(m) = matched {
            let mid = m["id"].as_str().unwrap_or("");
            let mut updates = serde_json::Map::new();
            updates.insert("updated_at".into(), json!(now));
            updates.insert("title".into(), json!(title));
            if item.get("description").is_some() {
                updates.insert("description".into(), item["description"].clone());
            }
            if let Some(st) = item["status"].as_str() {
                updates.insert("status".into(), json!(st));
                if st == "done" && m["status"].as_str() != Some("done") {
                    updates.insert("completed_at".into(), json!(now));
                } else if st != "done" {
                    updates.insert("completed_at".into(), Value::Null);
                }
            }
            if let Some(pr) = item["priority"].as_str() {
                updates.insert("priority".into(), json!(pr));
            }
            if item.get("assigneeId").is_some() {
                updates.insert("assignee_id".into(), item["assigneeId"].clone());
            }
            if let Some(ms_v) = resolved_ms_id {
                updates.insert("milestone_id".into(), ms_v);
            }
            if let Some(p_v) = resolved_parent_id.clone() {
                updates.insert("parent_issue_id".into(), p_v);
            }
            if item.get("estimate").is_some() {
                updates.insert("estimate".into(), item["estimate"].clone());
            }
            if item.get("dueDate").is_some() {
                updates.insert("due_date".into(), item["dueDate"].clone());
            }
            if item.get("labels").is_some() {
                updates.insert("labels".into(), item["labels"].clone());
            }
            if item.get("tags").is_some() {
                updates.insert("tags".into(), item["tags"].clone());
            }
            if item.get("quadrant").is_some() {
                updates.insert("eisenhower_quadrant".into(), item["quadrant"].clone());
            }
            if item.get("prUrl").is_some() {
                updates.insert("pr_url".into(), item["prUrl"].clone());
            }
            if let Some(blocked) = item.get("blockedByIds").and_then(|v| v.as_array()) {
                let filtered: Vec<Value> = blocked
                    .iter()
                    .filter(|v| v.as_str().map(|s| s != mid).unwrap_or(false))
                    .cloned()
                    .collect();
                updates.insert("blocked_by_ids".into(), Value::Array(filtered));
            }
            if let Some(pid) = default_project_id {
                updates.insert("project_id".into(), json!(pid));
            }
            if let Some(ext) = &ext_ref {
                if m["external_ref"].is_null() {
                    updates.insert("external_ref".into(), json!(ext));
                }
            }

            let res = sb.rest_patch(
                &format!("issues?id=eq.{}", url_encode(mid)),
                &Value::Object(updates),
            )?;
            if let Some(row) = res.as_array().and_then(|a| a.first()).cloned() {
                if let Some(pext) = item["parentExternalRef"].as_str() {
                    if row["parent_issue_id"].is_null() {
                        pending_parents.push((mid.to_string(), pext.trim().to_string()));
                    }
                }
                results.push(row);
            }
        } else {
            max_num += 1;
            let id = item["id"]
                .as_str()
                .map(String::from)
                .unwrap_or_else(|| format!("issue-{}-{}", unique_stamp(), idx));
            let identifier = item["identifier"]
                .as_str()
                .map(String::from)
                .unwrap_or_else(|| format!("CHR-{}", max_num));
            let status = item["status"].as_str().unwrap_or("todo");

            let new_row = json!({
                "id": id,
                "identifier": identifier,
                "internal_id": format!("iss_{}", id),
                "workspace_id": auth.workspace_id,
                "team_id": team_id,
                "project_id": default_project_id,
                "milestone_id": resolved_ms_id.unwrap_or(Value::Null),
                "parent_issue_id": resolved_parent_id.unwrap_or(Value::Null),
                "assignee_id": item["assigneeId"].as_str().unwrap_or(&auth.account_id),
                "creator_id": auth.account_id,
                "title": title,
                "description": item.get("description").cloned().unwrap_or(Value::Null),
                "status": status,
                "priority": item["priority"].as_str().unwrap_or("medium"),
                "estimate": item.get("estimate").cloned().unwrap_or(Value::Null),
                "due_date": item.get("dueDate").cloned().unwrap_or(Value::Null),
                "labels": item.get("labels").cloned().unwrap_or_else(|| json!([])),
                "tags": item.get("tags").cloned().unwrap_or_else(|| json!([])),
                "eisenhower_quadrant": item.get("quadrant").cloned().unwrap_or(Value::Null),
                "blocked_by_ids": item.get("blockedByIds").cloned().unwrap_or_else(|| json!([])),
                "attachments": item.get("attachments").cloned().unwrap_or_else(|| json!([])),
                "pr_url": item.get("prUrl").cloned().unwrap_or(Value::Null),
                "external_ref": ext_ref,
                "completed_at": if status == "done" { json!(now) } else { Value::Null },
                "created_at": now,
                "updated_at": now,
            });

            let res = sb.rest_post("issues", &new_row, Some("return=representation"))?;
            if let Some(created) = res.as_array().and_then(|a| a.first()).cloned() {
                if let Some(cid) = created["id"].as_str() {
                    by_id.insert(cid.to_string(), created.clone());
                }
                if let Some(cident) = created["identifier"].as_str() {
                    by_ident.insert(cident.to_ascii_uppercase(), created.clone());
                }
                if let Some(cext) = created["external_ref"].as_str() {
                    by_ext.insert(cext.to_string(), created.clone());
                }
                if let Some(pext) = item["parentExternalRef"].as_str() {
                    if created["parent_issue_id"].is_null() {
                        if let Some(cid) = created["id"].as_str() {
                            pending_parents.push((cid.to_string(), pext.trim().to_string()));
                        }
                    }
                }
                results.push(created);
            }
        }
    }

    for (issue_id, parent_ext) in pending_parents {
        if let Some(parent) = by_ext.get(&parent_ext) {
            if let Some(pid) = parent["id"].as_str() {
                if pid != issue_id {
                    let _ = sb.rest_patch(
                        &format!("issues?id=eq.{}", url_encode(&issue_id)),
                        &json!({ "parent_issue_id": pid, "updated_at": now }),
                    );
                }
            }
        }
    }

    Ok(results)
}

fn upsert_project_record(
    sb: &SupabaseClient,
    auth: &AuthContext,
    input: &Value,
) -> Result<(bool, Value), String> {
    let name = input["name"].as_str().unwrap_or("").trim();
    let repo_url = normalize_repo_url(input["repoUrl"].as_str());
    let ext_ref = input["externalRef"]
        .as_str()
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty())
        .or_else(|| derive_external_ref(repo_url.as_deref(), None, Some(name)));

    let existing = resolve_workspace_project_match(
        sb,
        &auth.workspace_id,
        input["id"].as_str(),
        ext_ref.as_deref(),
        repo_url.as_deref(),
        input["slug"].as_str(),
        None,
    )?;

    let now = now_iso_utc();
    if let Some(ex) = existing {
        let ex_id = ex["id"].as_str().unwrap_or("").to_string();
        let mut updates = serde_json::Map::new();
        updates.insert("updated_at".into(), json!(now));
        if !name.is_empty() {
            updates.insert("name".into(), json!(name));
        }
        if let Some(s) = input.get("summary") {
            if !s.is_null() {
                updates.insert("summary".into(), s.clone());
            }
        }
        if let Some(d) = input.get("description") {
            if !d.is_null() {
                updates.insert("description".into(), d.clone());
            }
        }
        if let Some(st) = input["status"].as_str() {
            updates.insert("status".into(), json!(st));
        }
        if let Some(pr) = input["priority"].as_str() {
            updates.insert("priority".into(), json!(pr));
        }
        if let Some(sd) = input.get("startDate") {
            updates.insert("start_date".into(), sd.clone());
        }
        if let Some(td) = input.get("targetDate") {
            updates.insert("target_date".into(), td.clone());
        }
        if let Some(cu) = input["coverUrl"].as_str() {
            if let Some(norm) = sb.normalize_media_url(Some(cu)) {
                updates.insert("cover_url".into(), json!(norm));
                updates.insert("cover_gradient".into(), Value::Null);
            }
        }
        if let Some(ext) = &ext_ref {
            if ex["external_ref"].is_null() {
                updates.insert("external_ref".into(), json!(ext));
            }
        }
        if let Some(rp) = &repo_url {
            if ex["repo_url"].is_null() {
                updates.insert("repo_url".into(), json!(rp));
            }
        }

        let res = sb.rest_patch(
            &format!("projects?id=eq.{}", url_encode(&ex_id)),
            &Value::Object(updates),
        )?;
        let updated = res
            .as_array()
            .and_then(|a| a.first())
            .cloned()
            .map(|r| sb.normalize_project_row(r))
            .unwrap_or(ex);

        if let Some(rp) = &repo_url {
            let mut links = input["links"].as_array().cloned().unwrap_or_default();
            links.push(json!({
                "title": "Repository",
                "url": rp,
                "category": if rp.contains("github.com") { "github" } else { "web" }
            }));
            let _ = upsert_project_links(sb, &ex_id, &links, false);
        } else if let Some(links) = input["links"].as_array() {
            let _ = upsert_project_links(sb, &ex_id, links, false);
        }

        return Ok((false, updated));
    }

    let final_name = if name.is_empty() { "Untitled Project" } else { name };
    let team_id = get_default_team_id(sb, &auth.workspace_id);
    let identifier = next_numeric_identifier(sb, "projects", &auth.workspace_id, "PRJ");
    let unique_slug = ensure_unique_slug(
        sb,
        &auth.workspace_id,
        input["slug"].as_str().unwrap_or(final_name),
    );
    let (v_icon, v_bg, v_color, v_grad) = match_project_visuals(final_name, input["summary"].as_str());
    let id = input["id"]
        .as_str()
        .map(String::from)
        .unwrap_or_else(|| format!("proj-{}", unique_stamp()));

    let norm_cover = input["coverUrl"]
        .as_str()
        .and_then(|u| sb.normalize_media_url(Some(u)));

    let new_row = json!({
        "id": id,
        "identifier": identifier,
        "internal_id": format!("prj_{}", id),
        "workspace_id": auth.workspace_id,
        "team_id": team_id,
        "folder_id": input.get("folderId").cloned().unwrap_or(Value::Null),
        "name": final_name,
        "slug": unique_slug,
        "summary": input.get("summary").cloned().unwrap_or(Value::Null),
        "description": input.get("description").cloned().unwrap_or(Value::Null),
        "status": input["status"].as_str().unwrap_or("In Progress"),
        "priority": input["priority"].as_str().unwrap_or("medium"),
        "lead_id": input["leadId"].as_str().unwrap_or(&auth.account_id),
        "start_date": input["startDate"].as_str().unwrap_or(&now),
        "target_date": input.get("targetDate").cloned().unwrap_or(Value::Null),
        "icon": input["icon"].as_str().and_then(|u| sb.normalize_media_url(Some(u))).unwrap_or_else(|| v_icon.to_string()),
        "icon_bg": input["iconBg"].as_str().unwrap_or(v_bg),
        "icon_color": input["iconColor"].as_str().unwrap_or(v_color),
        "icon_shape": "squircle",
        "cover_url": norm_cover,
        "cover_gradient": if norm_cover.is_some() { Value::Null } else { json!(input["coverGradient"].as_str().unwrap_or(v_grad)) },
        "category": input.get("category").cloned().unwrap_or(Value::Null),
        "external_ref": ext_ref,
        "repo_url": repo_url,
        "created_at": now,
        "updated_at": now,
    });

    let res = sb.rest_post("projects", &new_row, Some("return=representation"))?;
    let created = res
        .as_array()
        .and_then(|a| a.first())
        .cloned()
        .map(|r| sb.normalize_project_row(r))
        .ok_or_else(|| "Failed creating project in Supabase".to_string())?;

    let mut init_links = input["links"].as_array().cloned().unwrap_or_default();
    if let Some(rp) = &repo_url {
        init_links.push(json!({
            "title": "Repository",
            "url": rp,
            "category": if rp.contains("github.com") { "github" } else { "web" }
        }));
    }
    if !init_links.is_empty() {
        let _ = upsert_project_links(sb, created["id"].as_str().unwrap_or(&id), &init_links, false);
    }

    Ok((true, created))
}

fn build_project_snapshot(
    sb: &SupabaseClient,
    workspace_id: &str,
    project_ref: &str,
    compact: bool,
) -> Result<Option<Value>, String> {
    let proj = match find_project_in_workspace(sb, workspace_id, project_ref)? {
        Some(p) => p,
        None => return Ok(None),
    };
    let pid = proj["id"].as_str().unwrap_or("").to_string();

    if compact {
        if let Some(cached) = sb.get_cached_snapshot(workspace_id, &pid) {
            return Ok(Some(cached));
        }
    }

    let milestones = sb.rest_get(&format!(
        "project_milestones?project_id=eq.{}&select=id,name,target_date,completed,sort_order&order=sort_order.asc",
        url_encode(&pid)
    ))?;
    let links = sb.rest_get(&format!(
        "project_links?project_id=eq.{}&select=id,title,url,category",
        url_encode(&pid)
    ))?;
    let issues_sel = if compact {
        "id,identifier,title,status,priority,milestone_id,parent_issue_id,external_ref,updated_at"
    } else {
        "*"
    };
    let issues_limit = if compact { 40 } else { 200 };
    let issues = sb.rest_get(&format!(
        "issues?project_id=eq.{}&select={}&order=created_at.desc&limit={}",
        url_encode(&pid),
        issues_sel,
        issues_limit
    ))?;
    let updates = sb.rest_get(&format!(
        "project_updates?project_id=eq.{}&select=id,status,body,source,metadata,author_id,created_at&order=created_at.desc&limit={}",
        url_encode(&pid),
        if compact { 5 } else { 25 }
    ))?;
    let activities = sb.rest_get(&format!(
        "activity_logs?project_id=eq.{}&select=id,action,details,source,issue_id,created_at&order=created_at.desc&limit={}",
        url_encode(&pid),
        if compact { 10 } else { 30 }
    ))?;

    let ms_arr = milestones.as_array().cloned().unwrap_or_default();
    let iss_arr = issues.as_array().cloned().unwrap_or_default();
    let done_issues = iss_arr.iter().filter(|i| i["status"].as_str() == Some("done")).count();
    let open_issues = iss_arr
        .iter()
        .filter(|i| {
            let st = i["status"].as_str().unwrap_or("");
            st != "done" && st != "canceled"
        })
        .count();
    let done_ms = ms_arr
        .iter()
        .filter(|m| m["completed"].as_bool().unwrap_or(false))
        .count();
    let total_items = iss_arr.len() + ms_arr.len();
    let overall_pct = if total_items > 0 {
        (((done_issues + done_ms) as f64 / total_items as f64) * 100.0).round() as u64
    } else {
        0
    };

    let snapshot = json!({
        "project": proj,
        "milestones": ms_arr,
        "links": links,
        "issues": iss_arr,
        "updates": updates,
        "activities": activities,
        "metrics": {
            "totalIssues": iss_arr.len(),
            "openIssues": open_issues,
            "doneIssues": done_issues,
            "totalMilestones": ms_arr.len(),
            "completedMilestones": done_ms,
            "overallPct": overall_pct,
        }
    });

    if compact {
        sb.put_cached_snapshot(workspace_id, &pid, snapshot.clone());
    }
    Ok(Some(snapshot))
}

fn create_project_update_record(
    sb: &SupabaseClient,
    auth: &AuthContext,
    project_id: &str,
    body_text: &str,
    status_raw: Option<&str>,
    source: &str,
    metadata: &Value,
) -> Result<Value, String> {
    let status = match status_raw.unwrap_or("on_track") {
        "at_risk" => "at_risk",
        "off_track" => "off_track",
        _ => "on_track",
    };
    let row = json!({
        "id": format!("upd-{}", unique_stamp()),
        "workspace_id": auth.workspace_id,
        "project_id": project_id,
        "author_id": auth.account_id,
        "status": status,
        "body": body_text.trim(),
        "source": source,
        "metadata": metadata,
        "created_at": now_iso_utc(),
    });
    let res = sb.rest_post("project_updates", &row, Some("return=representation"))?;
    Ok(res.as_array().and_then(|a| a.first()).cloned().unwrap_or(row))
}

pub fn handle_request(
    state: &Arc<AppState>,
    method: &str,
    raw_url: &str,
    content_type: &str,
    bearer_token: Option<&str>,
    requested_ws: Option<&str>,
    body: &[u8],
) -> HttpReply {
    state.requests_served.fetch_add(1, Ordering::Relaxed);
    let (path, query) = parse_url_parts(raw_url);
    let segments: Vec<&str> = path
        .split('/')
        .filter(|s| !s.is_empty())
        .collect();

    if method == "GET" || method == "HEAD" {
        if let Some(asset) = lookup_static_asset(&path) {
            let payload = if method == "HEAD" { &[][..] } else { asset.bytes };
            return HttpReply::bytes(asset.content_type, payload, asset.cache_control);
        }
        if path == "/" {
            let cfg = state.sb.get_config();
            if cfg.enable_local_web_ui {
                return HttpReply::redirect("/ui");
            }
        }
    }

    if method == "GET"
        && (path == "/ui"
            || path == "/connector/ui"
            || path == "/setup"
            || path == "/connector/setup")
    {
        let cfg = state.sb.get_config();
        if !cfg.enable_local_web_ui {
            return HttpReply::err(404, "Local Web UI is disabled in connector settings");
        }
        return HttpReply::html(render_web_ui_html());
    }

    if (method == "GET" || method == "HEAD") && path.starts_with("/media/") {
        let cfg = state.sb.get_config();
        let raw_rest = &path["/media/".len()..];
        let mut decoded_segments = Vec::new();
        for seg in raw_rest.split('/') {
            if seg.is_empty() {
                continue;
            }
            let dec = percent_decode(seg);
            let trimmed = dec.trim();
            if trimmed.is_empty()
                || trimmed == "."
                || trimmed == ".."
                || trimmed.contains('/')
                || trimmed.contains('\\')
                || trimmed.contains(':')
                || trimmed.contains('\0')
            {
                return HttpReply::err(400, "Invalid media path");
            }
            decoded_segments.push(trimmed.to_string());
        }
        if decoded_segments.is_empty() {
            return HttpReply::err(404, "Media asset not found");
        }
        let (base_dir, target_path, _) =
            match resolve_local_media_segments(&cfg.local_media_dir, &decoded_segments, false) {
                Ok(res) => res,
                Err(e) => return HttpReply::err(400, e),
            };
        if base_dir.exists() && target_path.exists() {
            let Ok(canon_base) = fs::canonicalize(&base_dir) else {
                return HttpReply::err(404, "Media base directory not found");
            };
            let Ok(canon_target) = fs::canonicalize(&target_path) else {
                return HttpReply::err(404, "Media asset not found");
            };
            if !canon_target.starts_with(&canon_base) {
                return HttpReply::err(403, "Forbidden media path");
            }
            if !canon_target.is_file() {
                return HttpReply::err(404, "Media asset not found");
            }
            let mime = infer_media_mime(&canon_target);
            if method == "HEAD" {
                return HttpReply::owned_bytes(mime, Vec::new(), "public, max-age=3600");
            }
            return match fs::read(&canon_target) {
                Ok(bytes) => HttpReply::owned_bytes(mime, bytes, "public, max-age=3600"),
                Err(e) => HttpReply::err(500, format!("Failed reading media file: {}", e)),
            };
        }
        if cfg.media_backend == "remote" && (cfg.media_provider == "r2" || cfg.media_provider == "s3") {
            if let Some(s3_cfg) = cfg.build_s3_config() {
                let joined_key = decoded_segments.join("/");
                return match crate::s3::get_s3_object(&s3_cfg, &joined_key, method == "HEAD") {
                    Ok(Some(obj)) => {
                        let mime = infer_media_mime(std::path::Path::new(&joined_key));
                        HttpReply::owned_bytes(mime, obj.bytes, "public, max-age=3600")
                    }
                    Ok(None) => HttpReply::err(404, "Media asset not found"),
                    Err(e) => HttpReply::err(502, e),
                };
            }
        }
        return HttpReply::err(404, "Media asset not found");
    }

    if method == "GET" && (path == "/health" || path == "/connector/health") {
        let cfg = state.sb.get_config();
        let offline = cfg.is_offline_mode();
        return HttpReply::ok(json!({
            "ok": true,
            "mode": if offline { "offline" } else { "rust-connector" },
            "engine": "rust-connector",
            "offlineMode": offline,
            "localOfflineMode": cfg.local_offline_mode,
            "supabaseConfigured": cfg.supabase_configured(),
            "pauseSync": cfg.pause_sync,
            "uptimeSecs": state.started_at.elapsed().as_secs(),
            "queuePending": state.queue.pending_len(),
            "totalQueued": state.queue.total_queued.load(Ordering::Relaxed),
            "totalCoalesced": state.queue.total_coalesced.load(Ordering::Relaxed),
            "totalFlushed": state.queue.total_flushed.load(Ordering::Relaxed),
            "totalDropped": state.queue.total_dropped.load(Ordering::Relaxed),
            "cacheHits": state.sb.cache_hits.load(Ordering::Relaxed),
            "dedupSkips": state.sb.dedup_skips.load(Ordering::Relaxed),
            "totalRetries": state.sb.total_retries.load(Ordering::Relaxed),
            "supabaseRequests": state.sb.supabase_requests.load(Ordering::Relaxed),
            "requestsServed": state.requests_served.load(Ordering::Relaxed),
        }));
    }

    if method == "GET" && path == "/connector/stats" {
        let cfg = state.sb.get_config();
        let offline = cfg.is_offline_mode();
        let url_set = !cfg.supabase_url.trim().is_empty();
        let key_set = !cfg.supabase_secret_key.trim().is_empty();
        let partial_err = if !cfg.local_offline_mode
            && cfg.db_backend == "cloud"
            && !cfg.supabase_configured()
            && (url_set || key_set)
        {
            Some("Incomplete Supabase setup: provide both Supabase URL and Secret Key".to_string())
        } else {
            None
        };
        let last_err = if cfg.local_offline_mode || cfg.db_backend != "cloud" || (!url_set && !key_set) {
            None
        } else {
            state.sb.get_last_error().or(partial_err)
        };
        let mut stats = serde_json::Map::new();
        stats.insert("ok".into(), json!(true));
        stats.insert(
            "mode".into(),
            json!(if offline { "offline" } else { "rust-connector" }),
        );
        stats.insert("engine".into(), json!("rust-connector"));
        stats.insert("offlineMode".into(), json!(offline));
        stats.insert("localOfflineMode".into(), json!(cfg.local_offline_mode));
        stats.insert("supabaseConfigured".into(), json!(cfg.supabase_configured()));
        stats.insert("supabaseUrlSet".into(), json!(url_set));
        stats.insert("supabaseSecretKeySet".into(), json!(key_set));
        stats.insert("defaultWorkspaceId".into(), json!(cfg.default_workspace_id));
        stats.insert("pid".into(), json!(std::process::id()));
        stats.insert("listenAddr".into(), json!(cfg.listen_addr));
        stats.insert("dashboardUrl".into(), json!(cfg.dashboard_url));
        stats.insert("pauseSync".into(), json!(cfg.pause_sync));
        stats.insert("autostart".into(), json!(cfg.autostart));
        stats.insert("startupPriority".into(), json!(cfg.startup_priority));
        stats.insert("autoFlushEnabled".into(), json!(cfg.auto_flush_enabled));
        stats.insert("offlineQueueEnabled".into(), json!(cfg.offline_queue_enabled));
        stats.insert("enableCache".into(), json!(cfg.enable_cache));
        stats.insert("strictLocalOnly".into(), json!(cfg.strict_local_only));
        stats.insert("enableLocalWebUi".into(), json!(cfg.enable_local_web_ui));
        stats.insert("setupCompleted".into(), json!(cfg.is_setup_completed()));
        stats.insert("dbBackend".into(), json!(cfg.db_backend));
        stats.insert("dbProvider".into(), json!(cfg.db_provider));
        stats.insert("localDbHost".into(), json!(cfg.local_db_host));
        stats.insert("localDbPort".into(), json!(cfg.local_db_port));
        stats.insert("localDbName".into(), json!(cfg.local_db_name));
        stats.insert("localDbUser".into(), json!(cfg.local_db_user));
        stats.insert(
            "localDbPasswordSet".into(),
            json!(!cfg.local_db_password.trim().is_empty()),
        );
        stats.insert("localDbUrl".into(), json!(cfg.local_db_url));
        stats.insert("sqlitePath".into(), json!(cfg.sqlite_path));
        stats.insert("mediaBackend".into(), json!(cfg.media_backend));
        stats.insert("mediaProvider".into(), json!(cfg.media_provider));
        stats.insert("mediaS3Endpoint".into(), json!(cfg.media_s3_endpoint));
        stats.insert("mediaS3Region".into(), json!(cfg.media_s3_region));
        stats.insert("mediaS3Bucket".into(), json!(cfg.media_s3_bucket));
        stats.insert("mediaS3PublicUrl".into(), json!(cfg.media_s3_public_url));
        stats.insert("mediaS3Configured".into(), json!(cfg.s3_configured()));
        stats.insert("localMediaDir".into(), json!(cfg.local_media_dir));
        stats.insert("forwardNodeEvents".into(), json!(cfg.forward_node_events));
        stats.insert("autoCheckUpdates".into(), json!(cfg.auto_check_updates));
        stats.insert("connectorVersion".into(), json!(crate::updater::CONNECTOR_VERSION));
        let upd_snap = state
            .update_state
            .lock()
            .unwrap_or_else(|e| e.into_inner())
            .clone();
        stats.insert("updateStatus".into(), json!(upd_snap));
        stats.insert("lastError".into(), json!(last_err));
        stats.insert("uptimeSecs".into(), json!(state.started_at.elapsed().as_secs()));
        stats.insert("queuePending".into(), json!(state.queue.pending_len()));
        stats.insert(
            "totalQueued".into(),
            json!(state.queue.total_queued.load(Ordering::Relaxed)),
        );
        stats.insert(
            "totalCoalesced".into(),
            json!(state.queue.total_coalesced.load(Ordering::Relaxed)),
        );
        stats.insert(
            "totalFlushed".into(),
            json!(state.queue.total_flushed.load(Ordering::Relaxed)),
        );
        stats.insert(
            "totalDropped".into(),
            json!(state.queue.total_dropped.load(Ordering::Relaxed)),
        );
        stats.insert(
            "cacheHits".into(),
            json!(state.sb.cache_hits.load(Ordering::Relaxed)),
        );
        stats.insert(
            "dedupSkips".into(),
            json!(state.sb.dedup_skips.load(Ordering::Relaxed)),
        );
        stats.insert(
            "totalRetries".into(),
            json!(state.sb.total_retries.load(Ordering::Relaxed)),
        );
        stats.insert(
            "supabaseRequests".into(),
            json!(state.sb.supabase_requests.load(Ordering::Relaxed)),
        );
        stats.insert(
            "requestsServed".into(),
            json!(state.requests_served.load(Ordering::Relaxed)),
        );
        return HttpReply::ok(Value::Object(stats));
    }

    if method == "GET" && path == "/connector/settings" {
        let cfg = state.sb.get_config();
        return HttpReply::ok(sanitized_settings_json(&cfg));
    }

    if method == "POST" && path == "/connector/settings" {
        let patch: Value = match serde_json::from_slice::<Value>(body) {
            Ok(v) if v.is_object() => v,
            _ => return HttpReply::err(400, "Invalid JSON settings payload"),
        };

        let explicit_db_backend = patch
            .get("dbBackend")
            .or_else(|| patch.get("dbMode"))
            .and_then(|v| v.as_str())
            .map(|s| !s.trim().is_empty())
            .unwrap_or(false);
        let explicit_local_offline = patch
            .get("localOfflineMode")
            .and_then(|v| v.as_bool())
            .is_some();

        let mut cache_needs_clear = false;
        let updated = state.update_setting(|c| {
            cache_needs_clear = apply_settings_patch(c, &patch, false);
            c.normalize_backends();
            if explicit_db_backend && !explicit_local_offline {
                c.local_offline_mode = c.db_backend == "offline";
            } else if explicit_local_offline && !explicit_db_backend {
                if c.local_offline_mode {
                    c.db_backend = "offline".to_string();
                } else if c.db_backend == "offline" {
                    c.db_backend = "cloud".to_string();
                }
            }
        });

        return match updated {
            Ok(cfg) => {
                apply_process_priority(&cfg.startup_priority);
                if let Ok(exe) = std::env::current_exe() {
                    let _ = sync_windows_autostart(cfg.autostart, &exe);
                }
                if cache_needs_clear {
                    state.sb.clear_all_caches();
                }
                let url_empty = cfg.supabase_url.trim().is_empty();
                let key_empty = cfg.supabase_secret_key.trim().is_empty();
                if cfg.local_offline_mode || cfg.db_backend != "cloud" || (url_empty && key_empty) {
                    state.sb.set_last_error(None);
                } else {
                    let _ = state.sb.rest_get_fast("workspaces?select=id&limit=1");
                }
                state.sb.log("INFO", "Updated connector settings via HTTP");
                HttpReply::ok(sanitized_settings_json(&cfg))
            }
            Err(err) => HttpReply::err(500, err),
        };
    }

    if method == "POST" && path == "/connector/setup/import" {
        let query_apply = query
            .get("apply")
            .map(|v| v == "1" || v.eq_ignore_ascii_case("true"))
            .unwrap_or(false);
        if query_apply {
            if let Ok(mut v) = serde_json::from_slice::<Value>(body) {
                if let Some(obj) = v.as_object_mut() {
                    obj.insert("apply".into(), json!(true));
                    if let Ok(patched) = serde_json::to_vec(&v) {
                        return handle_setup_import(state, &patched);
                    }
                }
            }
        }
        return handle_setup_import(state, body);
    }

    if method == "POST" && path == "/connector/setup/probe" {
        return handle_setup_probe(state, body);
    }

    if method == "POST" && path == "/connector/setup/complete" {
        return handle_setup_complete(state, body);
    }

    if method == "GET" && path == "/connector/logs" {
        let cfg = state.sb.get_config();
        let limit = query
            .get("limit")
            .and_then(|s| s.parse::<usize>().ok())
            .unwrap_or(150)
            .clamp(10, 1000);
        let lines = read_tail_lines(&cfg.log_file_path, limit);
        return HttpReply::ok(json!({
            "success": true,
            "logFilePath": cfg.log_file_path.to_string_lossy(),
            "logToFile": cfg.log_to_file,
            "lines": lines,
        }));
    }

    if method == "GET" && path == "/connector/queue" {
        let limit = query
            .get("limit")
            .and_then(|s| s.parse::<usize>().ok())
            .unwrap_or(50)
            .clamp(1, 500);
        return HttpReply::ok(json!({
            "success": true,
            "pending": state.queue.pending_len(),
            "items": state.queue.snapshot(limit),
        }));
    }

    if method == "POST" && path == "/connector/queue/clear" {
        let cfg = state.sb.get_config();
        let cleared = state.queue.clear(cfg.offline_queue_enabled);
        state.sb.log("WARN", &format!("Cleared {} queued activity event(s)", cleared));
        return HttpReply::ok(json!({ "success": true, "cleared": cleared }));
    }

    if method == "POST" && path == "/connector/cache/clear" {
        state.sb.clear_all_caches();
        state.sb.log("INFO", "Cleared all in-memory connector caches");
        return HttpReply::ok(json!({ "success": true }));
    }

    if method == "POST" && path == "/connector/reload" {
        return match state.reload_settings() {
            Ok(cfg) => {
                let url_empty = cfg.supabase_url.trim().is_empty();
                let key_empty = cfg.supabase_secret_key.trim().is_empty();
                if cfg.local_offline_mode || (url_empty && key_empty) {
                    state.sb.set_last_error(None);
                } else {
                    let _ = state.sb.rest_get_fast("workspaces?select=id&limit=1");
                }
                state.sb.log("INFO", "Reloaded connector configuration from disk");
                let mut obj = sanitized_settings_json(&cfg);
                if let Some(m) = obj.as_object_mut() {
                    m.insert("success".into(), json!(true));
                }
                HttpReply::ok(obj)
            }
            Err(err) => HttpReply::err(500, err),
        };
    }

    if method == "POST" && path == "/connector/flush" {
        let cfg = state.sb.get_config();
        if cfg.is_offline_mode() {
            return HttpReply::ok(json!({
                "success": true,
                "flushed": 0,
                "offlineMode": true,
                "queuePending": state.queue.pending_len(),
                "message": "Local offline mode is active: events remain queued on disk."
            }));
        }
        return match flush_queue_now(state, true) {
            Ok(flushed) => HttpReply::ok(json!({ "success": true, "flushed": flushed })),
            Err(err) => HttpReply::err(502, err),
        };
    }

    if method == "GET" && path == "/connector/db/overview" {
        return handle_db_overview(state, &query);
    }

    if method == "GET" && path == "/connector/db/rows" {
        return handle_db_rows_get(state, &query);
    }

    if method == "GET" && path == "/connector/db/row" {
        return handle_db_row_detail(state, &query);
    }

    if method == "PATCH" && path == "/connector/db/rows" {
        return handle_db_row_patch(state, body);
    }

    if method == "DELETE" && path == "/connector/db/rows" {
        return handle_db_row_delete(state, &query);
    }

    if method == "GET" && path == "/connector/db/backup" {
        return handle_db_backup(state, &query);
    }

    if method == "GET" && path == "/connector/storage/list" {
        return handle_storage_list(state, &query);
    }

    if method == "DELETE" && path == "/connector/storage/object" {
        return handle_storage_delete(state, &query);
    }

    if method == "POST" && path == "/connector/storage/upload" {
        return handle_storage_upload(state, content_type, body);
    }

    if method == "GET" && path == "/connector/update" {
        let upd = state
            .update_state
            .lock()
            .unwrap_or_else(|e| e.into_inner())
            .clone();
        return HttpReply::ok(json!({ "success": true, "update": upd }));
    }

    if method == "POST" && path == "/connector/update/check" {
        let req_body: Value = serde_json::from_slice(body).unwrap_or_else(|_| json!({}));
        let override_url = req_body["manifestUrl"].as_str();
        let cfg = state.sb.get_config();
        let res = crate::updater::check_connector_update(&cfg, override_url);
        {
            let mut guard = state.update_state.lock().unwrap_or_else(|e| e.into_inner());
            *guard = res.clone();
        }
        return HttpReply::ok(json!({ "success": true, "update": res }));
    }

    if method == "POST" && path == "/connector/update/apply" {
        let req_body: Value = serde_json::from_slice(body).unwrap_or_else(|_| json!({}));
        let override_url = req_body["manifestUrl"].as_str();
        let force = req_body["force"].as_bool().unwrap_or(false);
        return match crate::updater::apply_connector_update(state, override_url, force) {
            Ok(upd) => HttpReply::ok(json!({
                "success": true,
                "applied": upd.updating,
                "update": upd,
            })),
            Err(err) => HttpReply::err(502, err),
        };
    }

    if method == "POST" && path == "/connector/shutdown" {
        let cfg = state.sb.get_config();
        let flushed = if cfg.pause_sync || cfg.is_offline_mode() {
            0
        } else {
            flush_queue_now(state, true).unwrap_or(0)
        };
        state.sb.log("INFO", "Connector shutdown requested via HTTP");
        let shutdown_state = Arc::clone(state);
        std::thread::spawn(move || {
            std::thread::sleep(std::time::Duration::from_millis(80));
            shutdown_state.running.store(false, Ordering::SeqCst);
            crate::win::post_quit_message();
        });
        return HttpReply::ok(json!({ "success": true, "flushed": flushed, "stopping": true }));
    }

    if method == "GET" && path == "/api/v1/health" && state.sb.is_offline_mode() {
        let cfg = state.sb.get_config();
        return HttpReply::ok(json!({
            "ok": true,
            "connector": "rust-connector",
            "mode": "offline",
            "offlineMode": true,
            "supabaseConfigured": cfg.supabase_configured(),
            "queuePending": state.queue.pending_len(),
        }));
    }

    let auth = match state.sb.authenticate_request(bearer_token, requested_ws) {
        Ok(ctx) => ctx,
        Err(msg) => return HttpReply::err(401, msg),
    };

    if method == "GET" && path == "/api/v1/health" {
        let ws = state
            .sb
            .rest_get(&format!(
                "workspaces?id=eq.{}&select=id,name,slug,plan&limit=1",
                url_encode(&auth.workspace_id)
            ))
            .ok()
            .and_then(|v| v.as_array().and_then(|a| a.first()).cloned())
            .unwrap_or(Value::Null);
        let acc = state
            .sb
            .rest_get(&format!(
                "accounts?id=eq.{}&select=id,name,username,email&limit=1",
                url_encode(&auth.account_id)
            ))
            .ok()
            .and_then(|v| v.as_array().and_then(|a| a.first()).cloned())
            .unwrap_or(Value::Null);
        return HttpReply::ok(json!({
            "ok": true,
            "connector": "rust-connector",
            "authType": auth.auth_type,
            "scopes": auth.scopes,
            "workspace": ws,
            "account": acc,
            "queuePending": state.queue.pending_len(),
        }));
    }

    if method == "POST" && path == "/api/v1/media" {
        return handle_media_upload(state, &auth, content_type, body);
    }

    let json_body: Value = if body.is_empty() {
        json!({})
    } else {
        match serde_json::from_slice(body) {
            Ok(v) => v,
            Err(_) => json!({}),
        }
    };

    // Route matching under /api/v1/...
    match (method, segments.as_slice()) {
        ("POST", ["api", "v1", "projects", "resolve"]) => {
            let repo_url = normalize_repo_url(json_body["repoUrl"].as_str());
            let local_path = json_body["localPath"].as_str().map(str::trim);
            let raw_name = json_body["name"].as_str().unwrap_or("").trim();
            let ext_ref = json_body["externalRef"]
                .as_str()
                .map(|s| s.trim().to_string())
                .filter(|s| !s.is_empty())
                .or_else(|| derive_external_ref(repo_url.as_deref(), local_path, Some(raw_name)));

            match resolve_workspace_project_match(
                &state.sb,
                &auth.workspace_id,
                json_body["projectId"].as_str(),
                ext_ref.as_deref(),
                repo_url.as_deref(),
                json_body["slug"].as_str(),
                if raw_name.is_empty() { None } else { Some(raw_name) },
            ) {
                Ok(Some(existing)) => {
                    let ex_id = existing["id"].as_str().unwrap_or("");
                    if (ext_ref.is_some() && existing["external_ref"].is_null())
                        || (repo_url.is_some() && existing["repo_url"].is_null())
                    {
                        let _ = upsert_project_record(
                            &state.sb,
                            &auth,
                            &json!({
                                "id": ex_id,
                                "name": existing["name"],
                                "externalRef": existing["external_ref"].as_str().or(ext_ref.as_deref()),
                                "repoUrl": existing["repo_url"].as_str().or(repo_url.as_deref()),
                            }),
                        );
                        state.sb.invalidate_workspace_snapshots(&auth.workspace_id);
                    }
                    match build_project_snapshot(&state.sb, &auth.workspace_id, ex_id, true) {
                        Ok(Some(mut snap)) => {
                            if let Some(obj) = snap.as_object_mut() {
                                obj.insert("success".into(), json!(true));
                                obj.insert("created".into(), json!(false));
                            }
                            HttpReply::ok(snap)
                        }
                        Ok(None) => HttpReply::err(404, "Project not found"),
                        Err(e) => HttpReply::err(500, e),
                    }
                }
                Ok(None) => {
                    if json_body["createIfMissing"].as_bool() == Some(false) {
                        return HttpReply::ok(json!({
                            "success": true,
                            "created": false,
                            "project": null
                        }));
                    }
                    let fallback_name = if !raw_name.is_empty() {
                        raw_name.to_string()
                    } else if let Some(lp) = local_path {
                        lp.trim_end_matches(['/', '\\'])
                            .rsplit(['/', '\\'])
                            .next()
                            .unwrap_or("Untitled Project")
                            .to_string()
                    } else {
                        "Untitled Project".to_string()
                    };

                    let mut create_input = json_body.clone();
                    if let Some(obj) = create_input.as_object_mut() {
                        obj.insert("name".into(), json!(fallback_name));
                        if let Some(e) = &ext_ref {
                            obj.insert("externalRef".into(), json!(e));
                        }
                        if let Some(r) = &repo_url {
                            obj.insert("repoUrl".into(), json!(r));
                        }
                    }

                    match upsert_project_record(&state.sb, &auth, &create_input) {
                        Ok((_, proj)) => {
                            let pid = proj["id"].as_str().unwrap_or("").to_string();
                            if let Some(ms) = json_body["milestones"].as_array() {
                                let _ = upsert_milestones_batch(&state.sb, &pid, ms);
                            }
                            if let Some(iss) = json_body["issues"].as_array() {
                                let _ = upsert_issues_batch(&state.sb, &auth, Some(&pid), iss);
                            }
                            enqueue_activity(
                                state,
                                &auth,
                                "project.auto_registered",
                                Some(format!("Auto-created project {} from local Rust connector", proj["name"].as_str().unwrap_or(""))),
                                Some(pid.clone()),
                                None,
                                Some("project"),
                                Some(pid.clone()),
                                "agent",
                                json!({ "externalRef": ext_ref, "repoUrl": repo_url }),
                            );
                            let _ = flush_queue_now(state, false);
                            state.sb.invalidate_workspace_snapshots(&auth.workspace_id);

                            match build_project_snapshot(&state.sb, &auth.workspace_id, &pid, true) {
                                Ok(Some(mut snap)) => {
                                    if let Some(obj) = snap.as_object_mut() {
                                        obj.insert("success".into(), json!(true));
                                        obj.insert("created".into(), json!(true));
                                    }
                                    HttpReply::created(snap)
                                }
                                Ok(None) => HttpReply::err(500, "Failed loading created project"),
                                Err(e) => HttpReply::err(500, e),
                            }
                        }
                        Err(e) => HttpReply::err(500, e),
                    }
                }
                Err(e) => HttpReply::err(500, e),
            }
        }

        ("GET", ["api", "v1", "projects"]) => {
            match state.sb.rest_get(&format!(
                "projects?workspace_id=eq.{}&select=*&order=created_at.desc",
                url_encode(&auth.workspace_id)
            )) {
                Ok(Value::Array(arr)) => {
                    let norm: Vec<Value> = arr
                        .into_iter()
                        .map(|r| state.sb.normalize_project_row(r))
                        .collect();
                    HttpReply::ok(json!({ "success": true, "projects": norm }))
                }
                Ok(other) => HttpReply::ok(json!({ "success": true, "projects": other })),
                Err(e) => HttpReply::err(500, e),
            }
        }

        ("GET", ["api", "v1", "projects", project_ref]) => {
            let decoded = percent_decode(project_ref);
            let compact = query.get("compact").map(|v| v == "1" || v == "true").unwrap_or(false);
            match build_project_snapshot(&state.sb, &auth.workspace_id, &decoded, compact) {
                Ok(Some(snap)) => HttpReply::ok(snap),
                Ok(None) => HttpReply::err(404, "Project not found"),
                Err(e) => HttpReply::err(500, e),
            }
        }

        ("POST", ["api", "v1", "projects", project_ref, "sync"]) => {
            let decoded = percent_decode(project_ref);
            let proj = match find_project_in_workspace(&state.sb, &auth.workspace_id, &decoded) {
                Ok(Some(p)) => {
                    if let Some(p_obj) = json_body.get("project").filter(|v| v.is_object()) {
                        let mut merged = p_obj.clone();
                        if let Some(m) = merged.as_object_mut() {
                            m.insert("id".into(), p["id"].clone());
                            if !m.contains_key("name") {
                                m.insert("name".into(), p["name"].clone());
                            }
                        }
                        match upsert_project_record(&state.sb, &auth, &merged) {
                            Ok((_, up)) => up,
                            Err(e) => return HttpReply::err(500, e),
                        }
                    } else {
                        p
                    }
                }
                Ok(None) => {
                    let Some(p_obj) = json_body.get("project").filter(|v| v.is_object()) else {
                        return HttpReply::err(404, "Project not found");
                    };
                    let mut created_in = p_obj.clone();
                    if let Some(m) = created_in.as_object_mut() {
                        if !m.contains_key("externalRef") {
                            m.insert("externalRef".into(), json!(decoded));
                        }
                    }
                    match upsert_project_record(&state.sb, &auth, &created_in) {
                        Ok((_, cr)) => cr,
                        Err(e) => return HttpReply::err(500, e),
                    }
                }
                Err(e) => return HttpReply::err(500, e),
            };

            let pid = proj["id"].as_str().unwrap_or("").to_string();
            let synced_ms = if let Some(ms) = json_body["milestones"].as_array() {
                match upsert_milestones_batch(&state.sb, &pid, ms) {
                    Ok(v) => v,
                    Err(e) => return HttpReply::err(500, e),
                }
            } else {
                Vec::new()
            };

            if let Some(links) = json_body["links"].as_array() {
                let replace_links = json_body["replaceLinks"].as_bool().unwrap_or(false);
                if let Err(e) = upsert_project_links(&state.sb, &pid, links, replace_links) {
                    return HttpReply::err(500, e);
                }
            }

            let synced_issues = if let Some(iss) = json_body["issues"].as_array() {
                match upsert_issues_batch(&state.sb, &auth, Some(&pid), iss) {
                    Ok(v) => v,
                    Err(e) => return HttpReply::err(500, e),
                }
            } else {
                Vec::new()
            };

            let mut update_id = Value::Null;
            if let Some(upd_body) = json_body["update"]["body"].as_str() {
                if !upd_body.trim().is_empty() {
                    let src = json_body["update"]["source"].as_str().unwrap_or("agent");
                    let meta = json_body["update"].get("metadata").cloned().unwrap_or_else(|| json!({}));
                    match create_project_update_record(
                        &state.sb,
                        &auth,
                        &pid,
                        upd_body,
                        json_body["update"]["status"].as_str(),
                        src,
                        &meta,
                    ) {
                        Ok(u) => update_id = u["id"].clone(),
                        Err(e) => return HttpReply::err(500, e),
                    }
                }
            }

            let details = json_body["activityDetails"]
                .as_str()
                .map(String::from)
                .unwrap_or_else(|| format!("Synced {} milestones and {} issues", synced_ms.len(), synced_issues.len()));

            enqueue_activity(
                state,
                &auth,
                "project.synced",
                Some(details),
                Some(pid.clone()),
                None,
                Some("project"),
                Some(pid.clone()),
                json_body["source"].as_str().unwrap_or("agent"),
                json!({
                    "milestonesCount": synced_ms.len(),
                    "issuesCount": synced_issues.len(),
                    "hasUpdate": !update_id.is_null(),
                }),
            );
            let _ = flush_queue_now(state, false);
            state.sb.invalidate_workspace_snapshots(&auth.workspace_id);

            match build_project_snapshot(&state.sb, &auth.workspace_id, &pid, true) {
                Ok(Some(mut snap)) => {
                    if let Some(obj) = snap.as_object_mut() {
                        obj.insert("success".into(), json!(true));
                        obj.insert(
                            "synced".into(),
                            json!({
                                "milestones": synced_ms.len(),
                                "issues": synced_issues.len(),
                                "updateId": update_id
                            }),
                        );
                    }
                    HttpReply::ok(snap)
                }
                Ok(None) => HttpReply::err(404, "Project not found after sync"),
                Err(e) => HttpReply::err(500, e),
            }
        }

        ("POST", ["api", "v1", "projects", project_ref, "updates"]) => {
            let decoded = percent_decode(project_ref);
            let activity_only = json_body["activityOnly"].as_bool().unwrap_or(false);
            let update_body = json_body["body"].as_str().unwrap_or("").trim().to_string();

            if update_body.is_empty() && !activity_only {
                return HttpReply::err(400, "Update body is required");
            }

            let action = json_body["action"].as_str().unwrap_or("project.update_posted");
            let source = json_body["source"].as_str().unwrap_or("agent");
            let metadata = json_body.get("metadata").cloned().unwrap_or_else(|| json!({}));
            let details = json_body["details"]
                .as_str()
                .map(String::from)
                .unwrap_or_else(|| {
                    if update_body.is_empty() {
                        "Session activity recorded".to_string()
                    } else {
                        update_body.chars().take(240).collect()
                    }
                });

            if state.sb.is_offline_mode() {
                let pending = enqueue_activity(
                    state,
                    &auth,
                    action,
                    Some(details),
                    Some(decoded),
                    None,
                    Some("project"),
                    None,
                    source,
                    metadata,
                );
                return HttpReply::accepted(json!({
                    "success": true,
                    "queued": true,
                    "offline": true,
                    "queuePending": pending,
                }));
            }

            let pid = match find_project_in_workspace(&state.sb, &auth.workspace_id, &decoded) {
                Ok(Some(p)) => p["id"].as_str().unwrap_or("").to_string(),
                Ok(None) => return HttpReply::err(404, "Project not found"),
                Err(e) => return HttpReply::err(500, e),
            };

            if activity_only {
                let pending = enqueue_activity(
                    state,
                    &auth,
                    action,
                    Some(details),
                    Some(pid),
                    None,
                    Some("project"),
                    None,
                    source,
                    metadata,
                );
                return HttpReply::accepted(json!({
                    "success": true,
                    "queued": true,
                    "queuePending": pending,
                }));
            }

            let created = match create_project_update_record(
                &state.sb,
                &auth,
                &pid,
                &update_body,
                json_body["status"].as_str(),
                source,
                &metadata,
            ) {
                Ok(u) => u,
                Err(e) => return HttpReply::err(500, e),
            };
            enqueue_activity(
                state,
                &auth,
                action,
                Some(details),
                Some(pid.clone()),
                None,
                Some("project"),
                Some(pid.clone()),
                source,
                metadata.clone(),
            );
            state.sb.forward_node_event(
                &auth,
                "project.update_posted",
                Some(&pid),
                None,
                json!({ "project": { "id": pid }, "update": created, "status": json_body["status"] }),
            );
            let _ = flush_queue_now(state, false);
            state.sb.invalidate_workspace_snapshots(&auth.workspace_id);
            HttpReply::created(json!({ "success": true, "update": created }))
        }

        ("GET", ["api", "v1", "issues"]) => {
            let mut qs = format!("issues?workspace_id=eq.{}&select=*&order=created_at.desc", url_encode(&auth.workspace_id));
            let limit = query
                .get("limit")
                .and_then(|s| s.parse::<usize>().ok())
                .unwrap_or(50)
                .clamp(1, 200);
            qs.push_str(&format!("&limit={}", limit));

            if let Some(pref) = query.get("projectId").filter(|s| !s.trim().is_empty()) {
                match find_project_in_workspace(&state.sb, &auth.workspace_id, pref) {
                    Ok(Some(p)) => {
                        qs.push_str(&format!("&project_id=eq.{}", url_encode(p["id"].as_str().unwrap_or(""))));
                    }
                    Ok(None) => return HttpReply::err(404, "Project not found"),
                    Err(e) => return HttpReply::err(500, e),
                }
            }
            if let Some(st) = query.get("status").filter(|s| !s.trim().is_empty()) {
                qs.push_str(&format!("&status=eq.{}", url_encode(st)));
            }
            if let Some(pr) = query.get("priority").filter(|s| !s.trim().is_empty()) {
                qs.push_str(&format!("&priority=eq.{}", url_encode(pr)));
            }
            if let Some(ext) = query.get("externalRef").filter(|s| !s.trim().is_empty()) {
                qs.push_str(&format!("&external_ref=eq.{}", url_encode(ext)));
            }
            if let Some(search) = query.get("search").filter(|s| !s.trim().is_empty()) {
                qs.push_str(&format!("&title=ilike.{}", url_encode(&format!("%{}%", search))));
            }

            match state.sb.rest_get(&qs) {
                Ok(Value::Array(arr)) => HttpReply::ok(json!({
                    "workspaceId": auth.workspace_id,
                    "count": arr.len(),
                    "issues": arr,
                })),
                Ok(other) => HttpReply::ok(json!({ "workspaceId": auth.workspace_id, "issues": other })),
                Err(e) => HttpReply::err(500, e),
            }
        }

        ("POST", ["api", "v1", "issues"]) => {
            let project_id = if let Some(pref) = json_body["projectId"].as_str().filter(|s| !s.trim().is_empty()) {
                match find_project_in_workspace(&state.sb, &auth.workspace_id, pref) {
                    Ok(Some(p)) => Some(p["id"].as_str().unwrap_or("").to_string()),
                    Ok(None) => return HttpReply::err(404, format!("Project '{}' not found", pref)),
                    Err(e) => return HttpReply::err(500, e),
                }
            } else {
                None
            };

            let items: Vec<Value> = if let Some(arr) = json_body["issues"].as_array() {
                arr.clone()
            } else if json_body["title"].as_str().is_some() {
                vec![json_body.clone()]
            } else {
                Vec::new()
            };

            if items.is_empty() {
                return HttpReply::err(400, "Provide issue title or issues array");
            }

            match upsert_issues_batch(&state.sb, &auth, project_id.as_deref(), &items) {
                Ok(saved) => {
                    for item in &saved {
                        state.sb.cache_issue(item);
                    }
                    state.sb.invalidate_workspace_snapshots(&auth.workspace_id);
                    let single_id = if saved.len() == 1 {
                        saved[0]["id"].as_str().map(String::from)
                    } else {
                        None
                    };
                    let details = if saved.len() > 1 {
                        format!("Upserted {} issues", saved.len())
                    } else if let Some(first) = saved.first() {
                        format!(
                            "Upserted {}: {}",
                            first["identifier"].as_str().unwrap_or("CHR"),
                            first["title"].as_str().unwrap_or("")
                        )
                    } else {
                        "Upserted issue".to_string()
                    };
                    enqueue_activity(
                        state,
                        &auth,
                        if saved.len() > 1 { "issues.batch_upserted" } else { "issue.upserted" },
                        Some(details),
                        project_id.clone(),
                        single_id.clone(),
                        Some("issue"),
                        single_id.clone(),
                        "agent",
                        json!({}),
                    );
                    let node_ev = if saved.len() == 1
                        && saved[0]["status"].as_str() == Some("done")
                    {
                        "issue.completed"
                    } else {
                        "issue.created"
                    };
                    state.sb.forward_node_event(
                        &auth,
                        node_ev,
                        project_id.as_deref(),
                        single_id.as_deref(),
                        json!({
                            "count": saved.len(),
                            "issue": saved.first().cloned().unwrap_or(Value::Null),
                            "issues": saved,
                        }),
                    );
                    HttpReply::created(json!({
                        "success": true,
                        "issue": if saved.len() == 1 { saved[0].clone() } else { Value::Null },
                        "issues": saved,
                    }))
                }
                Err(e) => HttpReply::err(500, e),
            }
        }

        ("GET", ["api", "v1", "issues", issue_ref]) => {
            let decoded = percent_decode(issue_ref);
            let issue = match find_issue_in_workspace(&state.sb, &auth.workspace_id, &decoded) {
                Ok(Some(i)) => i,
                Ok(None) => return HttpReply::err(404, "Issue not found"),
                Err(e) => return HttpReply::err(500, e),
            };
            let iid = issue["id"].as_str().unwrap_or("");
            let subtasks = state
                .sb
                .rest_get(&format!(
                    "issues?workspace_id=eq.{}&parent_issue_id=eq.{}&select=id,identifier,title,status,priority,external_ref",
                    url_encode(&auth.workspace_id),
                    url_encode(iid)
                ))
                .unwrap_or_else(|_| json!([]));
            let comments = state
                .sb
                .rest_get(&format!(
                    "issue_comments?workspace_id=eq.{}&issue_id=eq.{}&select=*&order=created_at.asc",
                    url_encode(&auth.workspace_id),
                    url_encode(iid)
                ))
                .unwrap_or_else(|_| json!([]));
            HttpReply::ok(json!({
                "success": true,
                "issue": issue,
                "subtasks": subtasks,
                "comments": comments,
            }))
        }

        ("PATCH", ["api", "v1", "issues", issue_ref]) => {
            let decoded = percent_decode(issue_ref);
            let existing = match find_issue_in_workspace(&state.sb, &auth.workspace_id, &decoded) {
                Ok(Some(i)) => i,
                Ok(None) => return HttpReply::err(404, "Issue not found"),
                Err(e) => return HttpReply::err(500, e),
            };
            let iid = existing["id"].as_str().unwrap_or("").to_string();
            let now = now_iso_utc();
            let mut updates = serde_json::Map::new();
            updates.insert("updated_at".into(), json!(now));

            if let Some(t) = json_body["title"].as_str() {
                updates.insert("title".into(), json!(t.trim()));
            }
            if json_body.get("description").is_some() {
                updates.insert("description".into(), json_body["description"].clone());
            }
            if let Some(st) = json_body["status"].as_str() {
                updates.insert("status".into(), json!(st));
                updates.insert(
                    "completed_at".into(),
                    if st == "done" { json!(now) } else { Value::Null },
                );
            }
            if let Some(pr) = json_body["priority"].as_str() {
                updates.insert("priority".into(), json!(pr));
            }
            if json_body.get("assigneeId").is_some() {
                updates.insert("assignee_id".into(), json_body["assigneeId"].clone());
            }
            if json_body.get("milestoneId").is_some() {
                updates.insert("milestone_id".into(), json_body["milestoneId"].clone());
            }
            if json_body.get("parentIssueId").is_some() {
                updates.insert("parent_issue_id".into(), json_body["parentIssueId"].clone());
            }
            if json_body.get("estimate").is_some() {
                updates.insert("estimate".into(), json_body["estimate"].clone());
            }
            if json_body.get("dueDate").is_some() {
                updates.insert("due_date".into(), json_body["dueDate"].clone());
            }
            if json_body.get("labels").is_some() {
                updates.insert("labels".into(), json_body["labels"].clone());
            }
            if json_body.get("tags").is_some() {
                updates.insert("tags".into(), json_body["tags"].clone());
            }
            if json_body.get("quadrant").is_some() {
                updates.insert("eisenhower_quadrant".into(), json_body["quadrant"].clone());
            }
            if json_body.get("externalRef").is_some() {
                updates.insert("external_ref".into(), json_body["externalRef"].clone());
            }
            if json_body.get("prUrl").is_some() {
                let pr_val = json_body["prUrl"]
                    .as_str()
                    .map(str::trim)
                    .filter(|s| !s.is_empty())
                    .map(|s| json!(s))
                    .unwrap_or(Value::Null);
                updates.insert("pr_url".into(), pr_val);
            }
            if let Some(blocked) = json_body.get("blockedByIds").and_then(|v| v.as_array()) {
                let filtered: Vec<Value> = blocked
                    .iter()
                    .filter(|v| v.as_str().map(|s| !s.trim().is_empty() && s != iid).unwrap_or(false))
                    .cloned()
                    .collect();
                updates.insert("blocked_by_ids".into(), Value::Array(filtered));
            }
            if json_body.get("attachments").is_some() {
                updates.insert("attachments".into(), json_body["attachments"].clone());
            }
            if let Some(pref_val) = json_body.get("projectId") {
                if pref_val.is_null() {
                    updates.insert("project_id".into(), Value::Null);
                } else if let Some(pref) = pref_val.as_str() {
                    match find_project_in_workspace(&state.sb, &auth.workspace_id, pref) {
                        Ok(Some(p)) => {
                            updates.insert("project_id".into(), p["id"].clone());
                        }
                        Ok(None) => return HttpReply::err(404, "Target project not found"),
                        Err(e) => return HttpReply::err(500, e),
                    }
                }
            }

            if let Some(unchanged) = state.sb.check_issue_patch_noop(&iid, &updates) {
                return HttpReply::ok(json!({
                    "success": true,
                    "deduplicated": true,
                    "issue": unchanged,
                }));
            }

            match state.sb.rest_patch(
                &format!(
                    "issues?id=eq.{}&workspace_id=eq.{}",
                    url_encode(&iid),
                    url_encode(&auth.workspace_id)
                ),
                &Value::Object(updates),
            ) {
                Ok(res) => {
                    let updated = res.as_array().and_then(|a| a.first()).cloned().unwrap_or(existing);
                    state.sb.cache_issue(&updated);
                    state.sb.invalidate_workspace_snapshots(&auth.workspace_id);
                    enqueue_activity(
                        state,
                        &auth,
                        json_body["status"]
                            .as_str()
                            .map(|s| format!("issue.status_{}", s))
                            .as_deref()
                            .unwrap_or("issue.updated"),
                        Some(format!(
                            "{}: {}",
                            updated["identifier"].as_str().unwrap_or("CHR"),
                            updated["title"].as_str().unwrap_or("")
                        )),
                        updated["project_id"].as_str().map(String::from),
                        Some(iid.clone()),
                        Some("issue"),
                        Some(iid.clone()),
                        "agent",
                        json!({}),
                    );
                    let node_ev = if updated["status"].as_str() == Some("done") {
                        "issue.completed"
                    } else {
                        "issue.updated"
                    };
                    state.sb.forward_node_event(
                        &auth,
                        node_ev,
                        updated["project_id"].as_str(),
                        Some(&iid),
                        json!({ "issue": updated }),
                    );
                    HttpReply::ok(json!({ "success": true, "issue": updated }))
                }
                Err(e) => HttpReply::err(500, e),
            }
        }

        ("DELETE", ["api", "v1", "issues", issue_ref]) => {
            let decoded = percent_decode(issue_ref);
            let issue = match find_issue_in_workspace(&state.sb, &auth.workspace_id, &decoded) {
                Ok(Some(i)) => i,
                Ok(None) => return HttpReply::err(404, "Issue not found"),
                Err(e) => return HttpReply::err(500, e),
            };
            let iid = issue["id"].as_str().unwrap_or("").to_string();
            let pid = issue["project_id"].as_str().map(String::from);
            let ident = issue["identifier"].as_str().unwrap_or(&decoded).to_string();
            let title = issue["title"].as_str().unwrap_or("").to_string();

            match state.sb.rest_delete(&format!(
                "issues?id=eq.{}&workspace_id=eq.{}",
                url_encode(&iid),
                url_encode(&auth.workspace_id)
            )) {
                Ok(_) => {
                    state.sb.invalidate_workspace_snapshots(&auth.workspace_id);
                    enqueue_activity(
                        state,
                        &auth,
                        "issue.deleted",
                        Some(format!("Deleted {}: {}", ident, title)),
                        pid.clone(),
                        Some(iid.clone()),
                        Some("issue"),
                        Some(iid.clone()),
                        "agent",
                        json!({ "identifier": ident }),
                    );
                    state.sb.forward_node_event(
                        &auth,
                        "issue.deleted",
                        pid.as_deref(),
                        Some(&iid),
                        json!({ "issueId": iid, "identifier": ident }),
                    );
                    HttpReply::ok(json!({
                        "success": true,
                        "deletedId": iid,
                        "identifier": ident,
                    }))
                }
                Err(e) => HttpReply::err(500, e),
            }
        }

        ("GET", ["api", "v1", "issues", issue_ref, "comments"]) => {
            let decoded = percent_decode(issue_ref);
            let issue = match find_issue_in_workspace(&state.sb, &auth.workspace_id, &decoded) {
                Ok(Some(i)) => i,
                Ok(None) => return HttpReply::err(404, "Issue not found"),
                Err(e) => return HttpReply::err(500, e),
            };
            let iid = issue["id"].as_str().unwrap_or("");
            match state.sb.rest_get(&format!(
                "issue_comments?workspace_id=eq.{}&issue_id=eq.{}&select=*&order=created_at.asc",
                url_encode(&auth.workspace_id),
                url_encode(iid)
            )) {
                Ok(comments) => HttpReply::ok(json!({ "success": true, "issueId": iid, "comments": comments })),
                Err(e) => HttpReply::err(500, e),
            }
        }

        ("POST", ["api", "v1", "issues", issue_ref, "comments"]) => {
            let decoded = percent_decode(issue_ref);
            let issue = match find_issue_in_workspace(&state.sb, &auth.workspace_id, &decoded) {
                Ok(Some(i)) => i,
                Ok(None) => return HttpReply::err(404, "Issue not found"),
                Err(e) => return HttpReply::err(500, e),
            };
            let iid = issue["id"].as_str().unwrap_or("").to_string();
            let comment_body = json_body["body"].as_str().unwrap_or("").trim().to_string();
            let attachments = json_body["attachments"].as_array().cloned().unwrap_or_default();
            if comment_body.is_empty() && attachments.is_empty() {
                return HttpReply::err(400, "Comment body or attachment is required");
            }
            let author_name = state
                .sb
                .rest_get(&format!(
                    "accounts?id=eq.{}&select=name&limit=1",
                    url_encode(&auth.account_id)
                ))
                .ok()
                .and_then(|v| v.as_array().and_then(|a| a.first()).and_then(|r| r["name"].as_str().map(String::from)))
                .unwrap_or_else(|| "Collaboratore".to_string());

            let now = now_iso_utc();
            let new_row = json!({
                "id": format!("cmt-{}", unique_stamp()),
                "workspace_id": auth.workspace_id,
                "issue_id": iid,
                "author_id": auth.account_id,
                "author_name": author_name,
                "body": comment_body,
                "attachments": attachments,
                "source": json_body["source"].as_str().unwrap_or("agent"),
                "created_at": now,
                "updated_at": now,
            });
            match state.sb.rest_post("issue_comments", &new_row, Some("return=representation")) {
                Ok(res) => {
                    let created = res.as_array().and_then(|a| a.first()).cloned().unwrap_or(new_row);
                    enqueue_activity(
                        state,
                        &auth,
                        "issue.comment_added",
                        Some(format!(
                            "{}: {}",
                            issue["identifier"].as_str().unwrap_or("CHR"),
                            comment_body.chars().take(120).collect::<String>()
                        )),
                        issue["project_id"].as_str().map(String::from),
                        Some(iid.clone()),
                        Some("issue"),
                        Some(iid),
                        "agent",
                        json!({}),
                    );
                    HttpReply::created(json!({ "success": true, "comment": created }))
                }
                Err(e) => HttpReply::err(500, e),
            }
        }

        ("DELETE", ["api", "v1", "issues", issue_ref, "comments"]) => {
            let decoded = percent_decode(issue_ref);
            let issue = match find_issue_in_workspace(&state.sb, &auth.workspace_id, &decoded) {
                Ok(Some(i)) => i,
                Ok(None) => return HttpReply::err(404, "Issue not found"),
                Err(e) => return HttpReply::err(500, e),
            };
            let comment_id = query
                .get("commentId")
                .cloned()
                .or_else(|| json_body["commentId"].as_str().map(String::from))
                .unwrap_or_default();
            if comment_id.trim().is_empty() {
                return HttpReply::err(400, "commentId required");
            }
            match state.sb.rest_delete(&format!(
                "issue_comments?id=eq.{}&issue_id=eq.{}&workspace_id=eq.{}",
                url_encode(comment_id.trim()),
                url_encode(issue["id"].as_str().unwrap_or("")),
                url_encode(&auth.workspace_id)
            )) {
                Ok(_) => HttpReply::ok(json!({ "success": true })),
                Err(e) => HttpReply::err(500, e),
            }
        }

        ("GET", ["api", "v1", "milestones"]) => {
            let Some(pref) = query.get("projectId").filter(|s| !s.trim().is_empty()) else {
                return HttpReply::err(400, "projectId query param is required");
            };
            let project = match find_project_in_workspace(&state.sb, &auth.workspace_id, pref) {
                Ok(Some(p)) => p,
                Ok(None) => return HttpReply::err(404, "Project not found"),
                Err(e) => return HttpReply::err(500, e),
            };
            let pid = project["id"].as_str().unwrap_or("");
            match state.sb.rest_get(&format!(
                "project_milestones?project_id=eq.{}&select=*&order=sort_order.asc",
                url_encode(pid)
            )) {
                Ok(ms) => HttpReply::ok(json!({ "success": true, "projectId": pid, "milestones": ms })),
                Err(e) => HttpReply::err(500, e),
            }
        }

        ("POST", ["api", "v1", "milestones"]) => {
            let pref = json_body["projectId"].as_str().unwrap_or("").trim();
            if pref.is_empty() {
                return HttpReply::err(400, "projectId is required");
            }
            let project = match find_project_in_workspace(&state.sb, &auth.workspace_id, pref) {
                Ok(Some(p)) => p,
                Ok(None) => return HttpReply::err(404, "Project not found"),
                Err(e) => return HttpReply::err(500, e),
            };
            let pid = project["id"].as_str().unwrap_or("").to_string();
            let items: Vec<Value> = if let Some(arr) = json_body["milestones"].as_array() {
                arr.clone()
            } else if json_body["name"].as_str().is_some() {
                vec![json_body.clone()]
            } else {
                Vec::new()
            };
            if items.is_empty() {
                return HttpReply::err(400, "Provide milestone name or milestones array");
            }
            match upsert_milestones_batch(&state.sb, &pid, &items) {
                Ok(saved) => {
                    state.sb.invalidate_workspace_snapshots(&auth.workspace_id);
                    enqueue_activity(
                        state,
                        &auth,
                        "milestone.upserted",
                        Some(format!(
                            "Upserted {} milestone(s) on {}",
                            saved.len(),
                            project["name"].as_str().unwrap_or("project")
                        )),
                        Some(pid),
                        None,
                        Some("milestone"),
                        saved.first().and_then(|m| m["id"].as_str()).map(String::from),
                        "agent",
                        json!({}),
                    );
                    HttpReply::created(json!({
                        "success": true,
                        "milestone": if saved.len() == 1 { saved[0].clone() } else { Value::Null },
                        "milestones": saved,
                    }))
                }
                Err(e) => HttpReply::err(500, e),
            }
        }

        ("PATCH", ["api", "v1", "milestones"]) => {
            let ms_id = json_body["id"]
                .as_str()
                .map(str::trim)
                .filter(|s| !s.is_empty())
                .map(String::from);
            let pref = json_body["projectId"].as_str().unwrap_or("").trim();
            let raw_name = json_body["name"]
                .as_str()
                .or_else(|| json_body["milestoneName"].as_str())
                .map(str::trim)
                .filter(|s| !s.is_empty());

            let target_ms = if let Some(ref id) = ms_id {
                state
                    .sb
                    .rest_get(&format!(
                        "project_milestones?id=eq.{}&select=*&limit=1",
                        url_encode(id)
                    ))
                    .ok()
                    .and_then(|v| v.as_array().and_then(|a| a.first()).cloned())
            } else if !pref.is_empty() {
                let project = match find_project_in_workspace(&state.sb, &auth.workspace_id, pref) {
                    Ok(Some(p)) => p,
                    Ok(None) => return HttpReply::err(404, "Project not found"),
                    Err(e) => return HttpReply::err(500, e),
                };
                let pid = project["id"].as_str().unwrap_or("");
                let list = state
                    .sb
                    .rest_get(&format!(
                        "project_milestones?project_id=eq.{}&select=*",
                        url_encode(pid)
                    ))
                    .unwrap_or_else(|_| json!([]));
                list.as_array().and_then(|arr| {
                    raw_name.and_then(|nm| {
                        arr.iter()
                            .find(|m| {
                                m["name"]
                                    .as_str()
                                    .map(|s| s.eq_ignore_ascii_case(nm))
                                    .unwrap_or(false)
                            })
                            .cloned()
                    })
                })
            } else {
                None
            };

            let Some(existing_ms) = target_ms else {
                return HttpReply::err(404, "Milestone not found");
            };
            let target_id = existing_ms["id"].as_str().unwrap_or("").to_string();
            let target_pid = existing_ms["project_id"].as_str().unwrap_or("").to_string();

            let mut updates = serde_json::Map::new();
            updates.insert("updated_at".into(), json!(now_iso_utc()));
            if let Some(next_name) = json_body["newName"]
                .as_str()
                .or_else(|| if ms_id.is_some() { json_body["name"].as_str() } else { None })
                .map(str::trim)
                .filter(|s| !s.is_empty())
            {
                updates.insert("name".into(), json!(next_name));
            }
            if json_body.get("targetDate").is_some() {
                updates.insert("target_date".into(), json_body["targetDate"].clone());
            }
            if let Some(c) = json_body["completed"].as_bool() {
                updates.insert("completed".into(), json!(c));
            }
            if let Some(so) = json_body["sortOrder"].as_i64() {
                updates.insert("sort_order".into(), json!(so));
            }

            match state.sb.rest_patch(
                &format!("project_milestones?id=eq.{}", url_encode(&target_id)),
                &Value::Object(updates),
            ) {
                Ok(res) => {
                    let updated = res
                        .as_array()
                        .and_then(|a| a.first())
                        .cloned()
                        .unwrap_or(existing_ms);
                    state.sb.invalidate_workspace_snapshots(&auth.workspace_id);
                    enqueue_activity(
                        state,
                        &auth,
                        "milestone.updated",
                        Some(format!(
                            "Updated milestone {}",
                            updated["name"].as_str().unwrap_or(&target_id)
                        )),
                        Some(target_pid.clone()),
                        None,
                        Some("milestone"),
                        Some(target_id.clone()),
                        "agent",
                        json!({}),
                    );
                    let ms_ev = if updated["completed"].as_bool() == Some(true) {
                        "milestone.completed"
                    } else {
                        "milestone.updated"
                    };
                    state.sb.forward_node_event(
                        &auth,
                        ms_ev,
                        Some(&target_pid),
                        None,
                        json!({ "milestone": updated }),
                    );
                    HttpReply::ok(json!({ "success": true, "milestone": updated }))
                }
                Err(e) => HttpReply::err(500, e),
            }
        }

        _ => HttpReply::err(404, format!("Unsupported route {} {}", method, path)),
    }
}

fn handle_media_upload(
    state: &Arc<AppState>,
    auth: &AuthContext,
    content_type: &str,
    body: &[u8],
) -> HttpReply {
    let kind: MediaKind;
    let project_ref: Option<String>;
    let attach_as: Option<String>;
    let format_override: Option<String>;
    let mut filename = "asset".to_string();
    let mime_type: Option<String>;
    let raw_bytes: Vec<u8>;

    if content_type.to_ascii_lowercase().contains("multipart/form-data") {
        let parsed = match parse_multipart_form_data(content_type, body) {
            Ok(p) => p,
            Err(e) => return HttpReply::err(400, e),
        };
        let Some(bytes) = parsed.file_bytes else {
            return HttpReply::err(400, "Missing file in multipart form-data");
        };
        raw_bytes = bytes;
        if let Some(f) = parsed.filename {
            filename = f;
        }
        mime_type = parsed.mime_type;
        kind = MediaKind::parse(parsed.fields.get("kind").map(String::as_str));
        project_ref = parsed.fields.get("projectId").cloned().filter(|s| !s.trim().is_empty());
        attach_as = parsed.fields.get("attachAs").cloned().filter(|s| !s.trim().is_empty());
        format_override = parsed.fields.get("format").cloned().filter(|s| !s.trim().is_empty());
    } else {
        let json_body: Value = match serde_json::from_slice(body) {
            Ok(v) => v,
            Err(_) => return HttpReply::err(400, "Invalid JSON or multipart payload"),
        };
        kind = MediaKind::parse(json_body["kind"].as_str());
        project_ref = json_body["projectId"]
            .as_str()
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .map(String::from);
        attach_as = json_body["attachAs"]
            .as_str()
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .map(String::from);
        format_override = json_body["format"]
            .as_str()
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .map(String::from);
        if let Some(f) = json_body["filename"].as_str() {
            if !f.trim().is_empty() {
                filename = f.trim().to_string();
            }
        }
        if let Some(svg) = json_body["svg"].as_str().filter(|s| !s.trim().is_empty()) {
            raw_bytes = svg.as_bytes().to_vec();
            mime_type = Some("image/svg+xml".to_string());
        } else if let Some(data_url) = json_body["dataUrl"].as_str().filter(|s| !s.trim().is_empty()) {
            match decode_base64_data_url(data_url) {
                Ok((bytes, mime)) => {
                    raw_bytes = bytes;
                    mime_type = mime;
                }
                Err(e) => return HttpReply::err(400, e),
            }
        } else if let Some(remote_url) = json_body["url"].as_str().filter(|s| !s.trim().is_empty()) {
            match state.sb.fetch_remote_bytes(remote_url) {
                Ok((bytes, mime)) => {
                    raw_bytes = bytes;
                    mime_type = mime;
                }
                Err(e) => return HttpReply::err(400, e),
            }
        } else {
            return HttpReply::err(400, "Provide file, dataUrl, svg, or url");
        }
    }

    let cfg = state.sb.get_config();
    let offline = state.sb.is_offline_mode();
    let resolved_project = if offline {
        None
    } else if let Some(pref) = &project_ref {
        match find_project_in_workspace(&state.sb, &auth.workspace_id, pref) {
            Ok(Some(p)) => Some(p),
            Ok(None) => return HttpReply::err(404, format!("Project '{}' not found", pref)),
            Err(e) => return HttpReply::err(500, e),
        }
    } else {
        None
    };

    let max_bytes = (cfg.media_max_upload_mb.max(1) as usize) * 1024 * 1024;
    if raw_bytes.len() > max_bytes {
        return HttpReply::err(
            413,
            format!(
                "Payload exceeds configured {} MB upload limit",
                cfg.media_max_upload_mb.max(1)
            ),
        );
    }

    let opts = MediaOptimizeOptions {
        cover_max_width: cfg.media_cover_max_width,
        cover_max_height: cfg.media_cover_max_height,
        icon_max_size: cfg.media_icon_max_size,
        max_upload_mb: cfg.media_max_upload_mb,
        always_webp: cfg.media_always_webp,
        svg_sanitize: cfg.media_svg_sanitize,
    };

    let optimized = match optimize_media_bytes_with_format(
        &raw_bytes,
        mime_type.as_deref(),
        kind,
        &opts,
        format_override.as_deref(),
    ) {
        Ok(opt) => opt,
        Err(e) => return HttpReply::err(422, e),
    };

    let ws_segment: String = auth
        .workspace_id
        .chars()
        .map(|c| if c.is_ascii_alphanumeric() || c == '_' || c == '-' { c } else { '_' })
        .take(64)
        .collect();
    let stem = if let Some(ref p) = resolved_project {
        format!("{}-{}", p["slug"].as_str().unwrap_or("project"), kind.as_str())
    } else {
        sanitize_filename_stem(&filename)
    };
    let final_filename = format!("{}-{}.{}", stem, unique_stamp(), optimized.extension);
    let storage_path = format!("{}/{}/{}", ws_segment, kind.as_str(), final_filename);

    let public_url: String;
    let active_backend: &str;

    if cfg.media_backend == "local" {
        let segments = vec![ws_segment.clone(), kind.as_str().to_string(), final_filename.clone()];
        let (base_dir, dest_path, _) =
            match resolve_local_media_segments(&cfg.local_media_dir, &segments, false) {
                Ok(res) => res,
                Err(e) => return HttpReply::err(400, e),
            };
        if let Err(e) = fs::create_dir_all(&base_dir) {
            return HttpReply::err(500, format!("Failed creating local media dir: {}", e));
        }
        if let Some(parent) = dest_path.parent() {
            if let Err(e) = fs::create_dir_all(parent) {
                return HttpReply::err(500, format!("Failed creating media folder: {}", e));
            }
            if let (Ok(cb), Ok(cp)) = (fs::canonicalize(&base_dir), fs::canonicalize(parent)) {
                if !cp.starts_with(&cb) {
                    return HttpReply::err(403, "Media path escapes local media directory");
                }
            }
        }
        if let Err(e) = fs::write(&dest_path, &optimized.bytes) {
            return HttpReply::err(500, format!("Failed writing local media file: {}", e));
        }
        public_url = state.sb.build_media_url(&storage_path);
        active_backend = "local";
    } else if offline {
        return HttpReply::err(409, "Local offline mode active: switch Media storage to Local or enable Cloud");
    } else if cfg.media_provider == "r2" || cfg.media_provider == "s3" {
        let Some(s3_cfg) = cfg.build_s3_config() else {
            return HttpReply::err(
                400,
                "S3/R2 endpoint, bucket, accessKeyId, and secretAccessKey must all be configured",
            );
        };
        if let Err(e) = crate::s3::put_s3_object(
            &s3_cfg,
            &storage_path,
            &optimized.content_type,
            &optimized.bytes,
        ) {
            return HttpReply::err(502, e);
        }
        public_url = state.sb.build_media_url(&storage_path);
        active_backend = "s3";
    } else {
        if let Err(e) = state
            .sb
            .upload_storage_object(&storage_path, &optimized.content_type, &optimized.bytes)
        {
            return HttpReply::err(502, e);
        }
        public_url = state.sb.build_media_url(&storage_path);
        active_backend = "supabase";
    }

    let target_field = attach_as.as_deref().or(match kind {
        MediaKind::Cover => Some("cover"),
        MediaKind::Icon => Some("icon"),
        _ => None,
    });

    let mut updated_project = Value::Null;
    if !offline {
        if let (Some(proj), Some(field)) = (resolved_project, target_field) {
            let pid = proj["id"].as_str().unwrap_or("");
            let mut updates = serde_json::Map::new();
            updates.insert("updated_at".into(), json!(now_iso_utc()));
            if field == "cover" {
                updates.insert("cover_url".into(), json!(public_url));
                updates.insert("cover_gradient".into(), Value::Null);
            } else if field == "icon" {
                updates.insert("icon".into(), json!(public_url));
            }

            if let Ok(res) = state.sb.rest_patch(
                &format!(
                    "projects?id=eq.{}&workspace_id=eq.{}",
                    url_encode(pid),
                    url_encode(&auth.workspace_id)
                ),
                &Value::Object(updates),
            ) {
                if let Some(row) = res.as_array().and_then(|a| a.first()).cloned() {
                    updated_project = state.sb.normalize_project_row(row);
                }
                enqueue_activity(
                    state,
                    &auth,
                    if field == "cover" {
                        "project.cover_updated"
                    } else {
                        "project.icon_updated"
                    },
                    Some(format!(
                        "Updated {} ({} bytes, -{}%)",
                        field, optimized.optimized_size, optimized.savings_pct
                    )),
                    Some(pid.to_string()),
                    None,
                    Some("project"),
                    Some(pid.to_string()),
                    "agent",
                    json!({}),
                );
                let _ = flush_queue_now(state, false);
                state.sb.invalidate_workspace_snapshots(&auth.workspace_id);
            }
        }
    }

    HttpReply::ok(json!({
        "success": true,
        "backend": active_backend,
        "media": {
            "url": public_url,
            "path": storage_path,
            "filename": final_filename,
            "mimeType": optimized.content_type,
            "size": optimized.optimized_size,
            "originalSize": optimized.original_size,
            "width": optimized.width,
            "height": optimized.height,
            "savingsPct": optimized.savings_pct,
        },
        "project": updated_project,
    }))
}
