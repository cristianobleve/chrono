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
    "https://chrono.cristianobleve.com".to_string()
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

#[derive(Deserialize, Default)]
#[serde(rename_all = "camelCase")]
struct GlobalChronoFile {
    api_key: Option<String>,
    default_workspace_id: Option<String>,
}

pub fn gemini_config_dir() -> PathBuf {
    let home = env::var("USERPROFILE")
        .or_else(|_| env::var("HOME"))
        .unwrap_or_else(|_| ".".to_string());
    PathBuf::from(home).join(".gemini").join("config")
}

fn load_env_value_from_file(path: &PathBuf, key: &str) -> Option<String> {
    let content = fs::read_to_string(path).ok()?;
    for line in content.lines() {
        let trimmed = line.trim();
        if trimmed.is_empty() || trimmed.starts_with('#') {
            continue;
        }
        if let Some((k, v)) = trimmed.split_once('=') {
            if k.trim() == key {
                let cleaned = v.trim().trim_matches('"').trim_matches('\'').trim();
                if !cleaned.is_empty() {
                    return Some(cleaned.to_string());
                }
            }
        }
    }
    None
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

impl Default for ConnectorConfig {
    fn default() -> Self {
        let cfg_dir = gemini_config_dir();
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
            queue_file_path: cfg_dir.join("chrono-connector-queue.json"),
            config_file_path: cfg_dir.join("chrono-connector.json"),
            log_file_path: cfg_dir.join("chrono-connector.log"),
        }
    }
}

impl ConnectorConfig {
    pub fn load() -> Result<Self, String> {
        let cfg_dir = gemini_config_dir();
        let config_file_path = cfg_dir.join("chrono-connector.json");
        let mut cfg: ConnectorConfig = fs::read_to_string(&config_file_path)
            .ok()
            .and_then(|s| serde_json::from_str(&s).ok())
            .unwrap_or_default();

        let chrono_cfg: GlobalChronoFile = fs::read_to_string(cfg_dir.join("chrono.json"))
            .ok()
            .and_then(|s| serde_json::from_str(&s).ok())
            .unwrap_or_default();
        let fallback_env = PathBuf::from("E:/Progetti/linear-clone/.env.local");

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
        if let Ok(v) = env::var("SUPABASE_URL").or_else(|_| env::var("NEXT_PUBLIC_SUPABASE_URL")) {
            if !v.trim().is_empty() {
                cfg.supabase_url = v.trim().to_string();
            }
        } else if cfg.supabase_url.trim().is_empty() && fallback_env.exists() {
            cfg.supabase_url = load_env_value_from_file(&fallback_env, "SUPABASE_URL")
                .or_else(|| load_env_value_from_file(&fallback_env, "NEXT_PUBLIC_SUPABASE_URL"))
                .unwrap_or_default();
        }
        if let Ok(v) = env::var("SUPABASE_SECRET_KEY") {
            if !v.trim().is_empty() {
                cfg.supabase_secret_key = v.trim().to_string();
            }
        } else if cfg.supabase_secret_key.trim().is_empty() && fallback_env.exists() {
            cfg.supabase_secret_key =
                load_env_value_from_file(&fallback_env, "SUPABASE_SECRET_KEY").unwrap_or_default();
        }
        if let Ok(v) = env::var("CHRONO_WORKSPACE_ID") {
            if !v.trim().is_empty() {
                cfg.default_workspace_id = Some(v.trim().to_string());
            }
        } else if cfg.default_workspace_id.is_none() {
            cfg.default_workspace_id = chrono_cfg.default_workspace_id;
        }
        if let Ok(v) = env::var("CHRONO_API_KEY") {
            if !v.trim().is_empty() {
                cfg.default_api_key = Some(v.trim().to_string());
            }
        } else if cfg.default_api_key.is_none() {
            cfg.default_api_key = chrono_cfg.api_key;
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
        cfg.queue_file_path = cfg_dir.join("chrono-connector-queue.json");
        cfg.config_file_path = config_file_path;
        cfg.log_file_path = cfg_dir.join("chrono-connector.log");

        Ok(cfg)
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
