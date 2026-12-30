use serde::{Deserialize, Serialize};
use std::env;
use std::fs;
use std::path::PathBuf;

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ConnectorConfig {
    // Core endpoints & auth
    #[serde(default = "default_listen_addr")]
    pub listen_addr: String,
    #[serde(default = "default_dashboard_url")]
    pub dashboard_url: String,
    #[serde(default = "default_dashboard_url")]
    pub public_media_base_url: String,
    #[serde(default)]
    pub supabase_url: String,
    #[serde(default = "default_rest_path")]
    pub supabase_rest_path: String,
    #[serde(default = "default_storage_path")]
    pub supabase_storage_path: String,
    #[serde(default = "default_bucket")]
    pub supabase_bucket: String,
    #[serde(default)]
    pub supabase_secret_key: String,
    #[serde(default)]
    pub default_workspace_id: Option<String>,
    #[serde(default)]
    pub default_api_key: Option<String>,

    // Startup & system behavior
    #[serde(default = "default_true")]
    pub autostart: bool,
    #[serde(default = "default_priority")]
    pub startup_priority: String,
    #[serde(default = "default_true")]
    pub strict_local_only: bool,
    #[serde(default)]
    pub local_offline_mode: bool,
    #[serde(default = "default_true")]
    pub enable_local_web_ui: bool,

    // Sync, queue & network resilience
    #[serde(default)]
    pub pause_sync: bool,
    #[serde(default = "default_true")]
    pub auto_flush_enabled: bool,
    #[serde(default = "default_flush_secs")]
    pub flush_interval_secs: u64,
    #[serde(default = "default_true")]
    pub offline_queue_enabled: bool,
    #[serde(default = "default_max_queue_size")]
    pub max_queue_size: usize,
    #[serde(default = "default_batch_flush_size")]
    pub batch_flush_max_size: usize,
    #[serde(default = "default_coalesce_actions")]
    pub coalesce_actions: Vec<String>,
    #[serde(default = "default_max_retries")]
    pub max_retry_attempts: u32,
    #[serde(default = "default_retry_backoff_ms")]
    pub retry_backoff_ms: u64,
    #[serde(default = "default_http_timeout_secs")]
    pub http_timeout_secs: u64,

    // Caching & deduplication
    #[serde(default = "default_true")]
    pub enable_cache: bool,
    #[serde(default = "default_cache_ttl_secs")]
    pub cache_ttl_secs: u64,
    #[serde(default = "default_true")]
    pub dedup_issue_patches: bool,

    // Security & access control
    #[serde(default = "default_true")]
    pub local_auth_required: bool,
    #[serde(default)]
    pub allowed_workspaces: Vec<String>,

    // Media compression & bucket pipeline
    #[serde(default = "default_true")]
    pub media_always_webp: bool,
    #[serde(default = "default_cover_max_w")]
    pub media_cover_max_width: u32,
    #[serde(default = "default_cover_max_h")]
    pub media_cover_max_height: u32,
    #[serde(default = "default_icon_max_size")]
    pub media_icon_max_size: u32,
    #[serde(default = "default_media_max_mb")]
    pub media_max_upload_mb: u64,
    #[serde(default = "default_true")]
    pub media_svg_sanitize: bool,

    // Tray UI & rotating logs
    #[serde(default)]
    pub tray_menu_on_left_click: bool,
    #[serde(default = "default_true")]
    pub tray_notifications_on_error: bool,
    #[serde(default = "default_true")]
    pub log_to_file: bool,
    #[serde(default = "default_log_max_mb")]
    pub log_max_size_mb: u64,

    // Setup & multi-backend storage configuration
    #[serde(default)]
    pub setup_completed: Option<bool>,
    #[serde(default = "default_db_backend")]
    pub db_backend: String,
    #[serde(default = "default_db_provider")]
    pub db_provider: String,
    #[serde(default = "default_local_db_host")]
    pub local_db_host: String,
    #[serde(default = "default_local_db_port")]
    pub local_db_port: u16,
    #[serde(default = "default_local_db_name")]
    pub local_db_name: String,
    #[serde(default = "default_local_db_user")]
    pub local_db_user: String,
    #[serde(default)]
    pub local_db_password: String,
    #[serde(default)]
    pub local_db_url: String,
    #[serde(default)]
    pub sqlite_path: String,
    #[serde(default = "default_media_backend")]
    pub media_backend: String,
    #[serde(default = "default_media_provider")]
    pub media_provider: String,
    #[serde(default)]
    pub media_s3_endpoint: String,
    #[serde(default = "default_media_s3_region")]
    pub media_s3_region: String,
    #[serde(default)]
    pub media_s3_bucket: String,
    #[serde(default)]
    pub media_s3_access_key_id: String,
    #[serde(default)]
    pub media_s3_secret_access_key: String,
    #[serde(default)]
    pub media_s3_public_url: String,
    #[serde(default)]
    pub local_media_dir: String,
    #[serde(default)]
    pub forward_node_events: bool,
    #[serde(default = "default_true")]
    pub auto_check_updates: bool,
    #[serde(default = "default_update_manifest_url")]
    pub update_manifest_url: String,

    #[serde(skip)]
    pub queue_file_path: PathBuf,
    #[serde(skip)]
    pub config_file_path: PathBuf,
    #[serde(skip)]
    pub log_file_path: PathBuf,
}

fn default_listen_addr() -> String {
    "127.0.0.1:4789".to_string()
}

fn default_dashboard_url() -> String {
    String::new()
}

fn default_rest_path() -> String {
    "/rest/v1".to_string()
}

fn default_storage_path() -> String {
    "/storage/v1".to_string()
}

fn default_bucket() -> String {
    "chrono-media".to_string()
}

fn default_true() -> bool {
    true
}

fn default_update_manifest_url() -> String {
    "https://github.com/cristianobleve/chrono/releases/latest/download/connector-latest.json"
        .to_string()
}

pub fn normalize_user_home_cli_dir() -> PathBuf {
    user_home_dir().join(".gemini").join("tools").join("chrono")
}

fn default_priority() -> String {
    "above_normal".to_string()
}

fn default_flush_secs() -> u64 {
    12
}

fn default_cache_ttl_secs() -> u64 {
    20
}

fn default_max_queue_size() -> usize {
    500
}

fn default_batch_flush_size() -> usize {
    25
}

fn default_coalesce_actions() -> Vec<String> {
    vec![
        "agent.session_edits".to_string(),
        "hook.post_tool".to_string(),
        "step.progress".to_string(),
    ]
}

fn default_max_retries() -> u32 {
    4
}

fn default_retry_backoff_ms() -> u64 {
    1500
}

fn default_http_timeout_secs() -> u64 {
    20
}

fn default_cover_max_w() -> u32 {
    2560
}

fn default_cover_max_h() -> u32 {
    1440
}

fn default_icon_max_size() -> u32 {
    512
}

fn default_media_max_mb() -> u64 {
    15
}

fn default_log_max_mb() -> u64 {
    2
}

fn default_db_backend() -> String {
    "cloud".to_string()
}

fn default_db_provider() -> String {
    "supabase".to_string()
}

fn default_local_db_host() -> String {
    "127.0.0.1".to_string()
}

fn default_local_db_port() -> u16 {
    5432
}

fn default_local_db_name() -> String {
    "chrono".to_string()
}

fn default_local_db_user() -> String {
    "postgres".to_string()
}

fn default_media_backend() -> String {
    "remote".to_string()
}

fn default_media_provider() -> String {
    "supabase".to_string()
}

fn default_media_s3_region() -> String {
    "auto".to_string()
}

pub fn user_home_dir() -> PathBuf {
    let home = env::var("USERPROFILE")
        .or_else(|_| env::var("HOME"))
        .unwrap_or_else(|_| ".".to_string());
    PathBuf::from(home)
}

pub fn expand_user_path(raw: &str) -> PathBuf {
    let trimmed = raw.trim();
    if trimmed == "~" {
        return user_home_dir();
    }
    if let Some(rest) = trimmed
        .strip_prefix("~/")
        .or_else(|| trimmed.strip_prefix("~\\"))
    {
        let mut pb = user_home_dir();
        for part in rest.split(['/', '\\']).filter(|s| !s.is_empty()) {
            pb.push(part);
        }
        return pb;
    }
    PathBuf::from(trimmed)
}

pub fn connector_data_dir() -> PathBuf {
    let args: Vec<String> = env::args().collect();
    let mut i = 1usize;
    while i < args.len() {
        let arg = args[i].trim();
        if let Some(val) = arg.strip_prefix("--config-dir=") {
            let clean = val.trim().trim_matches('"');
            if !clean.is_empty() {
                return expand_user_path(clean);
            }
        } else if arg == "--config-dir" && i + 1 < args.len() {
            let clean = args[i + 1].trim().trim_matches('"');
            if !clean.is_empty() {
                return expand_user_path(clean);
            }
            i += 1;
        }
        i += 1;
    }

    if let Ok(env_dir) = env::var("CHRONO_CONNECTOR_CONFIG_DIR") {
        let clean = env_dir.trim();
        if !clean.is_empty() {
            return expand_user_path(clean);
        }
    }

    #[cfg(target_os = "windows")]
    {
        let gemini_cfg_dir = user_home_dir().join(".gemini").join("config");
        let gemini_cfg_file = gemini_cfg_dir.join("chrono-connector.json");
        let appdata_dir = if let Ok(appdata) = env::var("APPDATA") {
            let clean = appdata.trim();
            if !clean.is_empty() {
                PathBuf::from(clean).join("ChronoConnector")
            } else {
                user_home_dir()
                    .join("AppData")
                    .join("Roaming")
                    .join("ChronoConnector")
            }
        } else {
            user_home_dir()
                .join("AppData")
                .join("Roaming")
                .join("ChronoConnector")
        };
        let appdata_cfg_file = appdata_dir.join("chrono-connector.json");
        if appdata_cfg_file.exists() {
            return appdata_dir;
        }
        if let Ok(raw) = fs::read_to_string(&gemini_cfg_file) {
            if let Ok(val) = serde_json::from_str::<serde_json::Value>(&raw) {
                let has_creds = val
                    .get("supabaseUrl")
                    .and_then(|v| v.as_str())
                    .map(|s| !s.trim().is_empty())
                    .unwrap_or(false)
                    || val
                        .get("mediaS3Endpoint")
                        .and_then(|v| v.as_str())
                        .map(|s| !s.trim().is_empty())
                        .unwrap_or(false);
                if has_creds {
                    return gemini_cfg_dir;
                }
            }
        }
        return appdata_dir;
    }

    #[cfg(not(target_os = "windows"))]
    {
        if let Ok(xdg) = env::var("XDG_CONFIG_HOME") {
            let clean = xdg.trim();
            if !clean.is_empty() {
                return PathBuf::from(clean).join("chrono-connector");
            }
        }
        user_home_dir().join(".config").join("chrono-connector")
    }
}

fn normalize_subpath(raw: &str, default_val: &str) -> String {
    let cleaned = raw.trim();
    if cleaned.is_empty() {
        return default_val.to_string();
    }
    if cleaned.starts_with('/') {
        cleaned.trim_end_matches('/').to_string()
    } else {
        format!("/{}", cleaned.trim_end_matches('/'))
    }
}

pub fn normalize_priority(raw: Option<&str>) -> String {
    match raw.unwrap_or("above_normal").trim().to_ascii_lowercase().as_str() {
        "high" => "high".to_string(),
        "normal" => "normal".to_string(),
        _ => "above_normal".to_string(),
    }
}

pub fn normalize_db_backend(raw: &str) -> String {
    match raw.trim().to_ascii_lowercase().as_str() {
        "local" => "local".to_string(),
        "offline" => "offline".to_string(),
        _ => "cloud".to_string(),
    }
}

pub fn normalize_db_provider(raw: &str) -> String {
    let clean = raw.trim().to_ascii_lowercase();
    if clean.is_empty() {
        default_db_provider()
    } else {
        clean
    }
}

pub fn normalize_media_backend(raw: &str) -> String {
    match raw.trim().to_ascii_lowercase().as_str() {
        "local" => "local".to_string(),
        _ => "remote".to_string(),
    }
}

pub fn normalize_media_provider(raw: &str) -> String {
    let clean = raw.trim().to_ascii_lowercase();
    if clean.is_empty() {
        default_media_provider()
    } else {
        clean
    }
}

impl Default for ConnectorConfig {
    fn default() -> Self {
        let cfg_dir = connector_data_dir();
        Self {
            listen_addr: default_listen_addr(),
            dashboard_url: default_dashboard_url(),
            public_media_base_url: default_dashboard_url(),
            supabase_url: String::new(),
            supabase_rest_path: default_rest_path(),
            supabase_storage_path: default_storage_path(),
            supabase_bucket: default_bucket(),
            supabase_secret_key: String::new(),
            default_workspace_id: None,
            default_api_key: None,
            autostart: true,
            startup_priority: default_priority(),
            strict_local_only: true,
            local_offline_mode: false,
            enable_local_web_ui: true,
            pause_sync: false,
            auto_flush_enabled: true,
            flush_interval_secs: default_flush_secs(),
            offline_queue_enabled: true,
            max_queue_size: default_max_queue_size(),
            batch_flush_max_size: default_batch_flush_size(),
            coalesce_actions: default_coalesce_actions(),
            max_retry_attempts: default_max_retries(),
            retry_backoff_ms: default_retry_backoff_ms(),
            http_timeout_secs: default_http_timeout_secs(),
            enable_cache: true,
            cache_ttl_secs: default_cache_ttl_secs(),
            dedup_issue_patches: true,
            local_auth_required: true,
            allowed_workspaces: Vec::new(),
            media_always_webp: true,
            media_cover_max_width: default_cover_max_w(),
            media_cover_max_height: default_cover_max_h(),
            media_icon_max_size: default_icon_max_size(),
            media_max_upload_mb: default_media_max_mb(),
            media_svg_sanitize: true,
            tray_menu_on_left_click: false,
            tray_notifications_on_error: true,
            log_to_file: true,
            log_max_size_mb: default_log_max_mb(),
            setup_completed: None,
            db_backend: default_db_backend(),
            db_provider: default_db_provider(),
            local_db_host: default_local_db_host(),
            local_db_port: default_local_db_port(),
            local_db_name: default_local_db_name(),
            local_db_user: default_local_db_user(),
            local_db_password: String::new(),
            local_db_url: String::new(),
            sqlite_path: cfg_dir.join("chrono-local.db").to_string_lossy().to_string(),
            media_backend: default_media_backend(),
            media_provider: default_media_provider(),
            media_s3_endpoint: String::new(),
            media_s3_region: default_media_s3_region(),
            media_s3_bucket: String::new(),
            media_s3_access_key_id: String::new(),
            media_s3_secret_access_key: String::new(),
            media_s3_public_url: String::new(),
            local_media_dir: cfg_dir.join("media").to_string_lossy().to_string(),
            forward_node_events: false,
            auto_check_updates: true,
            update_manifest_url: default_update_manifest_url(),
            queue_file_path: cfg_dir.join("chrono-connector-queue.json"),
            config_file_path: cfg_dir.join("chrono-connector.json"),
            log_file_path: cfg_dir.join("chrono-connector.log"),
        }
    }
}

impl ConnectorConfig {
    pub fn load() -> Result<Self, String> {
        let cfg_dir = connector_data_dir();
        let config_file_path = cfg_dir.join("chrono-connector.json");
        let mut cfg: ConnectorConfig = fs::read_to_string(&config_file_path)
            .ok()
            .and_then(|s| serde_json::from_str(&s).ok())
            .unwrap_or_default();

        if let Ok(v) = env::var("CHRONO_CONNECTOR_ADDR") {
            if !v.trim().is_empty() {
                cfg.listen_addr = v.trim().to_string();
            }
        }
        if let Ok(v) = env::var("CHRONO_DASHBOARD_URL") {
            if !v.trim().is_empty() {
                cfg.dashboard_url = v.trim().to_string();
            }
        }
        if let Ok(v) = env::var("CHRONO_PUBLIC_MEDIA_URL") {
            if !v.trim().is_empty() {
                cfg.public_media_base_url = v.trim().to_string();
            }
        }
        if let Ok(v) = env::var("SUPABASE_URL") {
            if !v.trim().is_empty() {
                cfg.supabase_url = v.trim().to_string();
            }
        }
        if let Ok(v) = env::var("SUPABASE_SECRET_KEY") {
            if !v.trim().is_empty() {
                cfg.supabase_secret_key = v.trim().to_string();
            }
        }
        if let Ok(v) = env::var("CHRONO_WORKSPACE_ID") {
            if !v.trim().is_empty() {
                cfg.default_workspace_id = Some(v.trim().to_string());
            }
        }
        if let Ok(v) = env::var("CHRONO_API_KEY") {
            if !v.trim().is_empty() {
                cfg.default_api_key = Some(v.trim().to_string());
            }
        }
        if let Ok(v) = env::var("CHRONO_MEDIA_S3_ENDPOINT") {
            if !v.trim().is_empty() {
                cfg.media_s3_endpoint = v.trim().to_string();
            }
        }
        if let Ok(v) = env::var("CHRONO_MEDIA_S3_REGION") {
            if !v.trim().is_empty() {
                cfg.media_s3_region = v.trim().to_string();
            }
        }
        if let Ok(v) = env::var("CHRONO_MEDIA_S3_BUCKET") {
            if !v.trim().is_empty() {
                cfg.media_s3_bucket = v.trim().to_string();
            }
        }
        if let Ok(v) = env::var("CHRONO_MEDIA_S3_ACCESS_KEY_ID") {
            if !v.trim().is_empty() {
                cfg.media_s3_access_key_id = v.trim().to_string();
            }
        }
        if let Ok(v) = env::var("CHRONO_MEDIA_S3_SECRET_ACCESS_KEY") {
            if !v.trim().is_empty() {
                cfg.media_s3_secret_access_key = v.trim().to_string();
            }
        }
        if let Ok(v) = env::var("CHRONO_MEDIA_S3_PUBLIC_URL") {
            if !v.trim().is_empty() {
                cfg.media_s3_public_url = v.trim().to_string();
            }
        }
        if let Ok(v) = env::var("CHRONO_CONNECTOR_UPDATE_URL") {
            if !v.trim().is_empty() {
                cfg.update_manifest_url = v.trim().to_string();
            }
        }

        cfg.dashboard_url = cfg.dashboard_url.trim_end_matches('/').to_string();
        if cfg.public_media_base_url.trim().is_empty() {
            cfg.public_media_base_url = cfg.dashboard_url.clone();
        } else {
            cfg.public_media_base_url = cfg.public_media_base_url.trim_end_matches('/').to_string();
        }
        cfg.supabase_url = cfg.supabase_url.trim().trim_end_matches('/').to_string();
        cfg.supabase_secret_key = cfg.supabase_secret_key.trim().to_string();
        cfg.supabase_rest_path = normalize_subpath(&cfg.supabase_rest_path, "/rest/v1");
        cfg.supabase_storage_path = normalize_subpath(&cfg.supabase_storage_path, "/storage/v1");
        if cfg.supabase_bucket.trim().is_empty() {
            cfg.supabase_bucket = default_bucket();
        }
        cfg.startup_priority = normalize_priority(Some(&cfg.startup_priority));
        cfg.flush_interval_secs = cfg.flush_interval_secs.clamp(2, 3600);
        cfg.cache_ttl_secs = cfg.cache_ttl_secs.clamp(2, 3600);
        cfg.max_queue_size = cfg.max_queue_size.clamp(10, 10000);
        cfg.batch_flush_max_size = cfg.batch_flush_max_size.clamp(1, 200);
        cfg.max_retry_attempts = cfg.max_retry_attempts.clamp(0, 10);
        cfg.retry_backoff_ms = cfg.retry_backoff_ms.clamp(200, 30000);
        cfg.http_timeout_secs = cfg.http_timeout_secs.clamp(3, 120);
        cfg.media_cover_max_width = cfg.media_cover_max_width.clamp(640, 4096);
        cfg.media_cover_max_height = cfg.media_cover_max_height.clamp(320, 4096);
        cfg.media_icon_max_size = cfg.media_icon_max_size.clamp(64, 2048);
        cfg.media_max_upload_mb = cfg.media_max_upload_mb.clamp(1, 50);
        cfg.log_max_size_mb = cfg.log_max_size_mb.clamp(1, 50);
        cfg.normalize_backends();
        cfg.queue_file_path = cfg_dir.join("chrono-connector-queue.json");
        cfg.config_file_path = config_file_path;
        cfg.log_file_path = cfg_dir.join("chrono-connector.log");

        Ok(cfg)
    }

    pub fn normalize_backends(&mut self) {
        let cfg_dir = connector_data_dir();
        self.db_backend = normalize_db_backend(&self.db_backend);
        self.db_provider = normalize_db_provider(&self.db_provider);
        self.local_db_host = {
            let h = self.local_db_host.trim();
            if h.is_empty() {
                default_local_db_host()
            } else {
                h.to_string()
            }
        };
        self.local_db_port = self.local_db_port.max(1);
        self.local_db_name = {
            let n = self.local_db_name.trim();
            if n.is_empty() {
                default_local_db_name()
            } else {
                n.to_string()
            }
        };
        self.local_db_user = {
            let u = self.local_db_user.trim();
            if u.is_empty() {
                default_local_db_user()
            } else {
                u.to_string()
            }
        };
        self.local_db_password = self.local_db_password.trim().to_string();
        self.local_db_url = self.local_db_url.trim().to_string();
        self.sqlite_path = {
            let p = self.sqlite_path.trim();
            if p.is_empty() {
                cfg_dir.join("chrono-local.db").to_string_lossy().to_string()
            } else {
                p.to_string()
            }
        };
        self.media_backend = normalize_media_backend(&self.media_backend);
        self.media_provider = normalize_media_provider(&self.media_provider);
        self.media_s3_endpoint = self.media_s3_endpoint.trim().trim_end_matches('/').to_string();
        self.media_s3_region = {
            let r = self.media_s3_region.trim();
            if r.is_empty() {
                default_media_s3_region()
            } else {
                r.to_string()
            }
        };
        self.media_s3_bucket = {
            let b = self.media_s3_bucket.trim();
            if b.is_empty() {
                self.supabase_bucket.clone()
            } else {
                b.to_string()
            }
        };
        self.media_s3_access_key_id = self.media_s3_access_key_id.trim().to_string();
        self.media_s3_secret_access_key = self.media_s3_secret_access_key.trim().to_string();
        self.media_s3_public_url = self.media_s3_public_url.trim().trim_end_matches('/').to_string();
        if self.update_manifest_url.trim().is_empty() {
            self.update_manifest_url = default_update_manifest_url();
        } else {
            self.update_manifest_url = self.update_manifest_url.trim().to_string();
        }
        self.local_media_dir = {
            let d = self.local_media_dir.trim();
            if d.is_empty() {
                cfg_dir.join("media").to_string_lossy().to_string()
            } else {
                d.to_string()
            }
        };
    }

    pub fn s3_configured(&self) -> bool {
        !self.media_s3_endpoint.trim().is_empty()
            && !self.media_s3_bucket.trim().is_empty()
            && !self.media_s3_access_key_id.trim().is_empty()
            && !self.media_s3_secret_access_key.trim().is_empty()
    }

    pub fn build_s3_config(&self) -> Option<crate::s3::S3ClientConfig> {
        if !self.s3_configured() {
            return None;
        }
        Some(crate::s3::S3ClientConfig {
            endpoint: self.media_s3_endpoint.clone(),
            region: self.media_s3_region.clone(),
            bucket: self.media_s3_bucket.clone(),
            access_key_id: self.media_s3_access_key_id.clone(),
            secret_access_key: self.media_s3_secret_access_key.clone(),
            public_url: self.media_s3_public_url.clone(),
            timeout_secs: self.http_timeout_secs,
        })
    }

    pub fn is_setup_completed(&self) -> bool {
        self.setup_completed
            .unwrap_or_else(|| self.supabase_configured() || self.local_offline_mode)
    }

    pub fn supabase_configured(&self) -> bool {
        !self.supabase_url.trim().is_empty() && !self.supabase_secret_key.trim().is_empty()
    }

    pub fn is_offline_mode(&self) -> bool {
        self.local_offline_mode || !self.supabase_configured()
    }

    pub fn save(&self) -> Result<(), String> {
        if let Some(parent) = self.config_file_path.parent() {
            fs::create_dir_all(parent).map_err(|e| format!("Failed creating config dir: {}", e))?;
        }
        let body = serde_json::to_string_pretty(self)
            .map_err(|e| format!("Failed serializing config: {}", e))?;
        fs::write(&self.config_file_path, format!("{}\n", body))
            .map_err(|e| format!("Failed writing {}: {}", self.config_file_path.display(), e))
    }
}
