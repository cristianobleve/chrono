use crate::assets::{
    load_payload_manifest, BinaryAssetInfo, INSTALLER_VERSION, PAYLOAD_CONNECTOR_GZ,
    PAYLOAD_DESKTOP_GZ,
};
use crate::win_ops::{
    app_local_data_dir, app_roaming_data_dir, chrono_start_menu_dir, connector_data_dir,
    create_shortcut, default_install_dir, desktop_dir, detect_os_label, free_disk_space_bytes,
    launch_detached, read_existing_install, remove_chrono_registry, remove_dir_contents_except,
    schedule_self_cleanup, stop_chrono_processes, sync_autostart_registry,
    write_uninstall_registry, ExistingInstall,
};
use flate2::read::GzDecoder;
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::fs::{self, File};
use std::io::{BufReader, BufWriter, Read, Write};
use std::path::{Path, PathBuf};

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum InstallMode {
    Full,
    DashboardOnly,
    ConnectorOnly,
}

impl InstallMode {
    pub fn as_str(self) -> &'static str {
        match self {
            InstallMode::Full => "full",
            InstallMode::DashboardOnly => "dashboard_only",
            InstallMode::ConnectorOnly => "connector_only",
        }
    }

    pub fn includes_desktop(self) -> bool {
        self != InstallMode::ConnectorOnly
    }

    pub fn includes_connector(self) -> bool {
        self != InstallMode::DashboardOnly
    }

    pub fn from_str(raw: &str) -> Option<Self> {
        match raw.trim().to_ascii_lowercase().as_str() {
            "full" | "complete" => Some(InstallMode::Full),
            "dashboard" | "dashboard_only" | "desktop" | "desktop_only" => {
                Some(InstallMode::DashboardOnly)
            }
            "connector" | "connector_only" => Some(InstallMode::ConnectorOnly),
            _ => None,
        }
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum OperationKind {
    Install,
    Modify,
    Uninstall,
}

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct InstallConfig {
    pub mode: InstallMode,
    pub install_dir: String,
    pub desktop_shortcut: bool,
    pub start_menu_shortcut: bool,
    pub autostart_dashboard: bool,
    pub autostart_connector: bool,
    pub offline_default: bool,
    pub launch_dashboard: bool,
    pub launch_connector: bool,
}

impl Default for InstallConfig {
    fn default() -> Self {
        Self {
            mode: InstallMode::Full,
            install_dir: default_install_dir().to_string_lossy().to_string(),
            desktop_shortcut: true,
            start_menu_shortcut: true,
            autostart_dashboard: false,
            autostart_connector: true,
            offline_default: false,
            launch_dashboard: true,
            launch_connector: true,
        }
    }
}

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UninstallConfig {
    pub purge_data: bool,
}

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct InitialBootState {
    pub version: String,
    pub operation: OperationKind,
    pub os_label: String,
    pub default_install_dir: String,
    pub free_space_bytes: u64,
    pub has_payload: bool,
    pub desktop_size_raw: u64,
    pub desktop_size_compressed: u64,
    pub connector_size_raw: u64,
    pub connector_size_compressed: u64,
    pub existing: Option<ExistingInstall>,
}

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct InstalledFileSummary {
    pub file_name: String,
    pub size_bytes: u64,
    pub sha256: String,
}

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ProgressEvent {
    pub kind: String,
    pub step_index: usize,
    pub total_steps: usize,
    pub percent: u8,
    pub title: String,
    pub detail: String,
    pub done: bool,
    pub error: Option<String>,
    pub installed_files: Vec<InstalledFileSummary>,
    pub needs_self_cleanup: bool,
}

#[derive(Clone, Debug)]
pub struct CliOptions {
    pub silent: bool,
    pub help: bool,
    pub operation: OperationKind,
    pub mode: Option<InstallMode>,
    pub install_dir: Option<String>,
    pub desktop_shortcut: Option<bool>,
    pub start_menu_shortcut: Option<bool>,
    pub autostart_dashboard: Option<bool>,
    pub autostart_connector: Option<bool>,
    pub offline_default: Option<bool>,
    pub launch_after: Option<bool>,
    pub purge_data: bool,
}

fn parse_bool_flag(raw: &str) -> Option<bool> {
    match raw.trim().to_ascii_lowercase().as_str() {
        "1" | "true" | "yes" | "on" => Some(true),
        "0" | "false" | "no" | "off" => Some(false),
        _ => None,
    }
}

impl CliOptions {
    pub fn parse(args: &[String]) -> Self {
        let mut opts = Self {
            silent: false,
            help: false,
            operation: OperationKind::Install,
            mode: None,
            install_dir: None,
            desktop_shortcut: None,
            start_menu_shortcut: None,
            autostart_dashboard: None,
            autostart_connector: None,
            offline_default: None,
            launch_after: None,
            purge_data: false,
        };

        let mut i = 0;
        while i < args.len() {
            let arg = args[i].trim();
            let lower = arg.to_ascii_lowercase();

            if arg == "/S"
                || lower == "/s"
                || lower == "-s"
                || lower == "--silent"
                || lower == "/silent"
                || lower == "--quiet"
                || lower == "/quiet"
                || lower == "-q"
            {
                opts.silent = true;
            } else if lower == "--help" || lower == "-h" || arg == "/?" {
                opts.help = true;
            } else if lower == "--uninstall" || lower == "/uninstall" {
                opts.operation = OperationKind::Uninstall;
            } else if lower == "--modify" || lower == "/modify" {
                opts.operation = OperationKind::Modify;
            } else if let Some(val) = lower.strip_prefix("--mode=") {
                opts.mode = InstallMode::from_str(val);
            } else if lower == "--mode" && i + 1 < args.len() {
                i += 1;
                opts.mode = InstallMode::from_str(&args[i]);
            } else if let Some(val) = arg
                .strip_prefix("--dir=")
                .or_else(|| arg.strip_prefix("--DIR="))
            {
                let cleaned = val.trim().trim_matches('"').to_string();
                if !cleaned.is_empty() {
                    opts.install_dir = Some(cleaned);
                }
            } else if lower == "--dir" && i + 1 < args.len() {
                i += 1;
                let cleaned = args[i].trim().trim_matches('"').to_string();
                if !cleaned.is_empty() {
                    opts.install_dir = Some(cleaned);
                }
            } else if let Some(val) = lower.strip_prefix("--desktop-shortcut=") {
                opts.desktop_shortcut = parse_bool_flag(val);
            } else if let Some(val) = lower.strip_prefix("--start-menu=") {
                opts.start_menu_shortcut = parse_bool_flag(val);
            } else if let Some(val) = lower.strip_prefix("--autostart-dashboard=") {
                opts.autostart_dashboard = parse_bool_flag(val);
            } else if let Some(val) = lower.strip_prefix("--autostart-connector=") {
                opts.autostart_connector = parse_bool_flag(val);
            } else if let Some(val) = lower.strip_prefix("--offline-default=") {
                opts.offline_default = parse_bool_flag(val);
            } else if let Some(val) = lower.strip_prefix("--launch=") {
                opts.launch_after = parse_bool_flag(val);
            } else if let Some(val) = lower.strip_prefix("--purge-data=") {
                opts.purge_data = parse_bool_flag(val).unwrap_or(false);
            } else if lower == "--purge-data" {
                opts.purge_data = true;
            }
            i += 1;
        }

        opts
    }

    pub fn to_install_config(&self, existing: Option<&ExistingInstall>) -> InstallConfig {
        let mut cfg = InstallConfig::default();
        if let Some(ex) = existing {
            if let Some(m) = InstallMode::from_str(&ex.mode) {
                cfg.mode = m;
            }
            if !ex.install_location.trim().is_empty() {
                cfg.install_dir = ex.install_location.clone();
            }
            cfg.desktop_shortcut = ex.desktop_shortcut;
            cfg.start_menu_shortcut = ex.start_menu_shortcut;
            cfg.autostart_dashboard = ex.autostart_dashboard;
            cfg.autostart_connector = ex.autostart_connector;
            cfg.offline_default = ex.offline_default;
        }
        if let Some(m) = self.mode {
            cfg.mode = m;
        }
        if let Some(ref d) = self.install_dir {
            cfg.install_dir = d.clone();
        }
        if let Some(v) = self.desktop_shortcut {
            cfg.desktop_shortcut = v;
        }
        if let Some(v) = self.start_menu_shortcut {
            cfg.start_menu_shortcut = v;
        }
        if let Some(v) = self.autostart_dashboard {
            cfg.autostart_dashboard = v;
        }
        if let Some(v) = self.autostart_connector {
            cfg.autostart_connector = v;
        }
        if let Some(v) = self.offline_default {
            cfg.offline_default = v;
        }
        if !cfg.mode.includes_connector() {
            cfg.autostart_connector = false;
            cfg.launch_connector = false;
        }
        if !cfg.mode.includes_desktop() {
            cfg.autostart_dashboard = false;
            cfg.launch_dashboard = false;
        }
        let default_launch = !self.silent;
        let launch = self.launch_after.unwrap_or(default_launch);
        cfg.launch_dashboard = launch && cfg.mode.includes_desktop();
        cfg.launch_connector = launch && cfg.mode.includes_connector();
        cfg
    }
}

pub fn build_initial_boot_state(operation: OperationKind) -> InitialBootState {
    let manifest = load_payload_manifest();
    let existing = read_existing_install();
    let default_dir = existing
        .as_ref()
        .map(|e| e.install_location.clone())
        .filter(|s| !s.trim().is_empty())
        .unwrap_or_else(|| default_install_dir().to_string_lossy().to_string());
    let free_space_bytes = free_disk_space_bytes(Path::new(&default_dir));

    InitialBootState {
        version: if manifest.version.trim().is_empty() {
            INSTALLER_VERSION.to_string()
        } else {
            manifest.version
        },
        operation,
        os_label: detect_os_label(),
        default_install_dir: default_dir,
        free_space_bytes,
        has_payload: manifest.has_payload && !PAYLOAD_DESKTOP_GZ.is_empty(),
        desktop_size_raw: manifest
            .desktop
            .as_ref()
            .map(|d| d.raw_bytes)
            .unwrap_or(18_600_000),
        desktop_size_compressed: manifest
            .desktop
            .as_ref()
            .map(|d| d.compressed_bytes)
            .unwrap_or(6_400_000),
        connector_size_raw: manifest
            .connector
            .as_ref()
            .map(|c| c.raw_bytes)
            .unwrap_or(2_800_000),
        connector_size_compressed: manifest
            .connector
            .as_ref()
            .map(|c| c.compressed_bytes)
            .unwrap_or(1_150_000),
        existing,
    }
}

fn hex_lower(bytes: &[u8]) -> String {
    let mut s = String::with_capacity(bytes.len() * 2);
    for b in bytes {
        use std::fmt::Write;
        let _ = write!(&mut s, "{:02x}", b);
    }
    s
}

pub fn sha256_file_hex(path: &Path) -> Result<(u64, String), String> {
    let file = File::open(path)
        .map_err(|e| format!("Failed reading {} for SHA-256 verification: {}", path.display(), e))?;
    let mut reader = BufReader::new(file);
    let mut hasher = Sha256::new();
    let mut buf = [0u8; 65536];
    let mut total = 0u64;
    loop {
        let n = reader
            .read(&mut buf)
            .map_err(|e| format!("Read error in {}: {}", path.display(), e))?;
        if n == 0 {
            break;
        }
        hasher.update(&buf[..n]);
        total += n as u64;
    }
    let digest = hasher.finalize();
    Ok((total, hex_lower(&digest)))
}

pub fn decompress_gzip_to_file(gz_bytes: &[u8], dest: &Path) -> Result<(u64, String), String> {
    if gz_bytes.is_empty() {
        return Err(format!(
            "Missing compressed payload for {}",
            dest.display()
        ));
    }
    if let Some(parent) = dest.parent() {
        fs::create_dir_all(parent)
            .map_err(|e| format!("Failed creating {}: {}", parent.display(), e))?;
    }

    let tmp_name = format!(
        "{}.tmp",
        dest.file_name()
            .and_then(|n| n.to_str())
            .unwrap_or("binary")
    );
    let tmp_path = dest.with_file_name(tmp_name);

    {
        let mut decoder = GzDecoder::new(gz_bytes);
        let out_file = File::create(&tmp_path)
            .map_err(|e| format!("Failed writing {}: {}", tmp_path.display(), e))?;
        let mut writer = BufWriter::new(out_file);
        let mut buf = [0u8; 65536];
        loop {
            let n = decoder
                .read(&mut buf)
                .map_err(|e| format!("Decompression failed for {}: {}", dest.display(), e))?;
            if n == 0 {
                break;
            }
            writer
                .write_all(&buf[..n])
                .map_err(|e| format!("Write failed for {}: {}", dest.display(), e))?;
        }
        writer
            .flush()
            .map_err(|e| format!("Flush failed for {}: {}", dest.display(), e))?;
    }

    if dest.exists() {
        let _ = fs::remove_file(dest);
    }
    fs::rename(&tmp_path, dest)
        .map_err(|e| format!("Failed finalizing {}: {}", dest.display(), e))?;

    sha256_file_hex(dest)
}

fn verify_extracted_asset(
    path: &Path,
    expected: Option<&BinaryAssetInfo>,
) -> Result<InstalledFileSummary, String> {
    let file_name = path
        .file_name()
        .and_then(|n| n.to_str())
        .unwrap_or("binary.exe")
        .to_string();
    let (actual_size, actual_hash) = sha256_file_hex(path)?;
    if let Some(meta) = expected {
        if meta.raw_bytes > 0 && actual_size != meta.raw_bytes {
            return Err(format!(
                "Size mismatch for {}: expected {} bytes, got {}",
                file_name, meta.raw_bytes, actual_size
            ));
        }
        if !meta.sha256.trim().is_empty() && !actual_hash.eq_ignore_ascii_case(meta.sha256.trim())
        {
            return Err(format!(
                "SHA-256 verification failed for {}: expected {}, computed {}",
                file_name, meta.sha256, actual_hash
            ));
        }
    }
    Ok(InstalledFileSummary {
        file_name,
        size_bytes: actual_size,
        sha256: actual_hash,
    })
}

fn write_desktop_bootstrap_config(
    install_dir: &Path,
    mode: InstallMode,
    offline_default: bool,
) -> Result<(), String> {
    let roaming = app_roaming_data_dir();
    fs::create_dir_all(&roaming)
        .map_err(|e| format!("Failed creating {}: {}", roaming.display(), e))?;

    let bootstrap_path = roaming.join("chrono-bootstrap.json");
    let payload = serde_json::json!({
        "version": INSTALLER_VERSION,
        "installMode": mode.as_str(),
        "defaultConnectionMode": if offline_default { "local" } else { "cloud" },
        "connectorUrl": serde_json::Value::Null,
        "installLocation": install_dir.to_string_lossy().to_string()
    });

    let serialized = serde_json::to_string_pretty(&payload)
        .map_err(|e| format!("Failed serializing bootstrap config: {}", e))?;
    fs::write(&bootstrap_path, format!("{}\n", serialized))
        .map_err(|e| format!("Failed writing {}: {}", bootstrap_path.display(), e))
}

fn write_install_manifest(
    install_dir: &Path,
    cfg: &InstallConfig,
    files: &[InstalledFileSummary],
) -> Result<(), String> {
    let manifest_path = install_dir.join("install-manifest.json");
    let body = serde_json::json!({
        "version": INSTALLER_VERSION,
        "mode": cfg.mode.as_str(),
        "installDir": install_dir.to_string_lossy().to_string(),
        "desktopShortcut": cfg.desktop_shortcut,
        "startMenuShortcut": cfg.start_menu_shortcut,
        "autostartDashboard": cfg.mode.includes_desktop() && cfg.autostart_dashboard,
        "autostartConnector": cfg.mode.includes_connector() && cfg.autostart_connector,
        "files": files
    });
    let text = serde_json::to_string_pretty(&body)
        .map_err(|e| format!("Failed serializing install-manifest: {}", e))?;
    fs::write(&manifest_path, format!("{}\n", text))
        .map_err(|e| format!("Failed writing {}: {}", manifest_path.display(), e))
}

fn copy_self_as_uninstaller(install_dir: &Path) -> Result<(), String> {
    let dest = install_dir.join("uninstall.exe");
    let current = std::env::current_exe()
        .map_err(|e| format!("Unable to locate installer executable: {}", e))?;
    if let (Ok(a), Ok(b)) = (fs::canonicalize(&current), fs::canonicalize(&dest)) {
        if a == b {
            return Ok(());
        }
    }
    let tmp = install_dir.join("uninstall.exe.tmp");
    fs::copy(&current, &tmp)
        .map_err(|e| format!("Failed copying {}: {}", dest.display(), e))?;
    if dest.exists() {
        let _ = fs::remove_file(&dest);
    }
    fs::rename(&tmp, &dest)
        .map_err(|e| format!("Failed finalizing {}: {}", dest.display(), e))?;
    Ok(())
}

fn emit_progress<F: FnMut(ProgressEvent)>(
    emit: &mut F,
    kind: &str,
    step_index: usize,
    total_steps: usize,
    percent: u8,
    title: &str,
    detail: &str,
) {
    emit(ProgressEvent {
        kind: kind.to_string(),
        step_index,
        total_steps,
        percent,
        title: title.to_string(),
        detail: detail.to_string(),
        done: false,
        error: None,
        installed_files: Vec::new(),
        needs_self_cleanup: false,
    });
}

pub fn run_install<F: FnMut(ProgressEvent)>(
    cfg: &InstallConfig,
    mut emit: F,
) -> Result<Vec<InstalledFileSummary>, String> {
    let manifest = load_payload_manifest();
    if !manifest.has_payload {
        return Err(
            "This installer binary does not embed the compressed release payload. Build the complete bundle first."
                .to_string(),
        );
    }

    let install_dir = PathBuf::from(cfg.install_dir.trim());
    if install_dir.as_os_str().is_empty() {
        return Err("Specify a valid installation directory.".to_string());
    }

    let has_desktop = cfg.mode.includes_desktop();
    let has_connector = cfg.mode.includes_connector();

    if has_desktop && PAYLOAD_DESKTOP_GZ.is_empty() {
        return Err("Missing compressed payload for chrono_desktop.exe.".to_string());
    }
    if has_connector && PAYLOAD_CONNECTOR_GZ.is_empty() {
        return Err("Missing compressed payload for chrono-connector.exe.".to_string());
    }

    let required_bytes = if has_desktop {
        manifest
            .desktop
            .as_ref()
            .map(|d| d.raw_bytes)
            .unwrap_or(20_000_000)
    } else {
        0
    } + if has_connector {
        manifest
            .connector
            .as_ref()
            .map(|c| c.raw_bytes)
            .unwrap_or(4_000_000)
    } else {
        0
    } + 12_000_000;

    let free_bytes = free_disk_space_bytes(&install_dir);
    if free_bytes > 0 && free_bytes < required_bytes {
        return Err(format!(
            "Insufficient free disk space in {}. {} MB available, {} MB required.",
            install_dir.display(),
            free_bytes / (1024 * 1024),
            required_bytes / (1024 * 1024)
        ));
    }

    // Step 1: Stop active processes cleanly
    emit_progress(
        &mut emit,
        "install",
        1,
        5,
        10,
        "Stopping active processes",
        "Shutting down running Chrono Desktop and Chrono Connector instances...",
    );
    let stopped = stop_chrono_processes()?;
    let step1_msg = if stopped > 0 {
        format!("Closed {} running process(es).", stopped)
    } else {
        "No active processes running.".to_string()
    };
    emit_progress(
        &mut emit,
        "install",
        1,
        5,
        18,
        "Stopping active processes",
        &step1_msg,
    );

    // Step 2: Extract selected binaries
    emit_progress(
        &mut emit,
        "install",
        2,
        5,
        28,
        "Extracting components",
        &format!("Extracting selected binaries into {}...", install_dir.display()),
    );
    fs::create_dir_all(&install_dir).map_err(|e| {
        format!(
            "Failed creating directory {}: {}",
            install_dir.display(),
            e
        )
    })?;

    let desktop_dest = install_dir.join("chrono_desktop.exe");
    if has_desktop {
        decompress_gzip_to_file(PAYLOAD_DESKTOP_GZ, &desktop_dest)?;
    } else if desktop_dest.exists() {
        let _ = fs::remove_file(&desktop_dest);
    }

    let connector_dest = install_dir.join("chrono-connector.exe");
    if has_connector {
        emit_progress(
            &mut emit,
            "install",
            2,
            5,
            45,
            "Extracting components",
            "Extracting standalone chrono-connector.exe...",
        );
        decompress_gzip_to_file(PAYLOAD_CONNECTOR_GZ, &connector_dest)?;
    } else if connector_dest.exists() {
        let _ = fs::remove_file(&connector_dest);
    }

    copy_self_as_uninstaller(&install_dir)?;
    emit_progress(
        &mut emit,
        "install",
        2,
        5,
        56,
        "Extracting components",
        "Extraction complete and uninstaller staged.",
    );

    // Step 3: Verify SHA-256 integrity
    emit_progress(
        &mut emit,
        "install",
        3,
        5,
        64,
        "Verifying integrity",
        "Computing SHA-256 checksums for extracted binaries...",
    );
    let mut verified_files = Vec::new();
    if has_desktop {
        let desktop_summary = verify_extracted_asset(&desktop_dest, manifest.desktop.as_ref())?;
        verified_files.push(desktop_summary);
    }
    if has_connector {
        emit_progress(
            &mut emit,
            "install",
            3,
            5,
            72,
            "Verifying integrity",
            "Computing SHA-256 checksum for chrono-connector.exe...",
        );
        let connector_summary =
            verify_extracted_asset(&connector_dest, manifest.connector.as_ref())?;
        verified_files.push(connector_summary);
    }

    // Step 4: Write install manifest without pre-seeding Connector setup
    emit_progress(
        &mut emit,
        "install",
        4,
        5,
        82,
        "Writing install manifest",
        "Recording installation metadata while preserving component independence...",
    );
    if has_desktop {
        write_desktop_bootstrap_config(&install_dir, cfg.mode, cfg.offline_default)?;
    }
    write_install_manifest(&install_dir, cfg, &verified_files)?;

    // Step 5: Windows registry and shortcuts
    emit_progress(
        &mut emit,
        "install",
        5,
        5,
        92,
        "Registering Windows integration",
        "Updating registry entries, startup items, and shortcuts...",
    );

    let total_bytes: u64 = verified_files.iter().map(|f| f.size_bytes).sum();
    let estimated_kb = ((total_bytes / 1024).max(1024)) as u32;

    write_uninstall_registry(
        &install_dir,
        &manifest.version,
        cfg.mode.as_str(),
        estimated_kb,
        has_desktop,
        cfg.desktop_shortcut,
        cfg.start_menu_shortcut,
        has_desktop && cfg.autostart_dashboard,
        has_connector && cfg.autostart_connector,
        cfg.offline_default,
    )?;

    sync_autostart_registry(
        &install_dir,
        has_desktop,
        has_connector,
        cfg.autostart_dashboard,
        cfg.autostart_connector,
    )?;

    if let Some(desktop) = desktop_dir() {
        let desktop_app_lnk = desktop.join("Chrono.lnk");
        let desktop_conn_lnk = desktop.join("Chrono Connector.lnk");
        if cfg.desktop_shortcut {
            if has_desktop {
                create_shortcut(
                    &desktop_app_lnk,
                    &desktop_dest,
                    "",
                    &install_dir,
                    "Chrono Desktop",
                    &desktop_dest,
                )?;
                if desktop_conn_lnk.exists() {
                    let _ = fs::remove_file(&desktop_conn_lnk);
                }
            } else if has_connector {
                create_shortcut(
                    &desktop_conn_lnk,
                    &connector_dest,
                    "",
                    &install_dir,
                    "Chrono Connector",
                    &connector_dest,
                )?;
                if desktop_app_lnk.exists() {
                    let _ = fs::remove_file(&desktop_app_lnk);
                }
            }
        } else {
            if desktop_app_lnk.exists() {
                let _ = fs::remove_file(&desktop_app_lnk);
            }
            if desktop_conn_lnk.exists() {
                let _ = fs::remove_file(&desktop_conn_lnk);
            }
        }
    }

    if let Some(sm_dir) = chrono_start_menu_dir() {
        let dash_lnk = sm_dir.join("Chrono.lnk");
        let conn_lnk = sm_dir.join("Chrono Connector.lnk");
        let uninst_lnk = sm_dir.join("Uninstall Chrono.lnk");
        let old_uninst_lnk = sm_dir.join("Disinstalla Chrono.lnk");
        if old_uninst_lnk.exists() {
            let _ = fs::remove_file(&old_uninst_lnk);
        }
        if cfg.start_menu_shortcut {
            fs::create_dir_all(&sm_dir)
                .map_err(|e| format!("Failed creating Start Menu folder: {}", e))?;
            if has_desktop {
                create_shortcut(
                    &dash_lnk,
                    &desktop_dest,
                    "",
                    &install_dir,
                    "Chrono Desktop",
                    &desktop_dest,
                )?;
            } else if dash_lnk.exists() {
                let _ = fs::remove_file(&dash_lnk);
            }
            if has_connector {
                create_shortcut(
                    &conn_lnk,
                    &connector_dest,
                    "",
                    &install_dir,
                    "Chrono Connector",
                    &connector_dest,
                )?;
            } else if conn_lnk.exists() {
                let _ = fs::remove_file(&conn_lnk);
            }
            let uninstall_exe = install_dir.join("uninstall.exe");
            create_shortcut(
                &uninst_lnk,
                &uninstall_exe,
                "--uninstall",
                &install_dir,
                "Uninstall Chrono",
                &uninstall_exe,
            )?;
        } else if sm_dir.exists() {
            let _ = fs::remove_dir_all(&sm_dir);
        }
    }

    emit(ProgressEvent {
        kind: "install".to_string(),
        step_index: 5,
        total_steps: 5,
        percent: 100,
        title: "Installation complete".to_string(),
        detail: "Selected components extracted, SHA-256 verified, and registered.".to_string(),
        done: true,
        error: None,
        installed_files: verified_files.clone(),
        needs_self_cleanup: false,
    });

    Ok(verified_files)
}

pub fn launch_selected_components(install_dir: &Path, mode: InstallMode, dashboard: bool, connector: bool) -> Result<(), String> {
    if mode.includes_connector() && connector {
        let conn_exe = install_dir.join("chrono-connector.exe");
        if conn_exe.is_file() {
            launch_detached(&conn_exe, &[])?;
        }
    }
    if mode.includes_desktop() && dashboard {
        let dash_exe = install_dir.join("chrono_desktop.exe");
        if dash_exe.is_file() {
            launch_detached(&dash_exe, &[])?;
        }
    }
    Ok(())
}

pub fn run_uninstall<F: FnMut(ProgressEvent)>(
    cfg: &UninstallConfig,
    mut emit: F,
) -> Result<Option<(PathBuf, PathBuf)>, String> {
    let existing = read_existing_install();
    let current_exe = std::env::current_exe().ok();
    let install_dir = existing
        .as_ref()
        .map(|e| PathBuf::from(&e.install_location))
        .or_else(|| {
            current_exe
                .as_ref()
                .and_then(|p| p.parent().map(Path::to_path_buf))
        })
        .unwrap_or_else(default_install_dir);

    let _ = std::env::set_current_dir(std::env::temp_dir());

    emit_progress(
        &mut emit,
        "uninstall",
        1,
        4,
        15,
        "Stopping active processes",
        "Closing Chrono Desktop and Chrono Connector...",
    );
    stop_chrono_processes()?;

    emit_progress(
        &mut emit,
        "uninstall",
        2,
        4,
        40,
        "Removing shortcuts",
        "Cleaning up Desktop and Start Menu shortcuts...",
    );
    if let Some(desktop) = desktop_dir() {
        for name in ["Chrono.lnk", "Chrono Connector.lnk"] {
            let lnk = desktop.join(name);
            if lnk.exists() {
                let _ = fs::remove_file(&lnk);
            }
        }
    }
    if let Some(sm_dir) = chrono_start_menu_dir() {
        if sm_dir.exists() {
            let _ = fs::remove_dir_all(&sm_dir);
        }
    }

    emit_progress(
        &mut emit,
        "uninstall",
        3,
        4,
        68,
        "Cleaning Windows registry",
        "Removing autostart and uninstall registry entries...",
    );
    remove_chrono_registry()?;

    emit_progress(
        &mut emit,
        "uninstall",
        4,
        4,
        88,
        "Removing application files",
        &format!("Removing binaries from {}...", install_dir.display()),
    );

    let mut self_cleanup: Option<(PathBuf, PathBuf)> = None;
    let running_inside_install_dir = current_exe
        .as_ref()
        .and_then(|exe| {
            let canon_dir = fs::canonicalize(&install_dir).ok()?;
            let canon_parent = exe.parent().and_then(|p| fs::canonicalize(p).ok())?;
            if canon_dir == canon_parent {
                Some((install_dir.clone(), exe.clone()))
            } else {
                None
            }
        });

    if let Some((dir, exe)) = running_inside_install_dir {
        remove_dir_contents_except(&dir, Some(&exe))?;
        self_cleanup = Some((dir, exe));
    } else if install_dir.exists() {
        let _ = fs::remove_dir_all(&install_dir);
    }

    if cfg.purge_data {
        let roaming = app_roaming_data_dir();
        if roaming.exists() {
            let _ = fs::remove_dir_all(&roaming);
        }
        let local = app_local_data_dir();
        if local.exists() {
            let _ = fs::remove_dir_all(&local);
        }
        let conn_data = connector_data_dir();
        if conn_data.exists() {
            let _ = fs::remove_dir_all(&conn_data);
        }
    }

    emit(ProgressEvent {
        kind: "uninstall".to_string(),
        step_index: 4,
        total_steps: 4,
        percent: 100,
        title: "Uninstall complete".to_string(),
        detail: "Chrono has been removed from this system.".to_string(),
        done: true,
        error: None,
        installed_files: Vec::new(),
        needs_self_cleanup: self_cleanup.is_some(),
    });

    Ok(self_cleanup)
}

fn safe_stdout_line(msg: &str) {
    let mut out = std::io::stdout();
    let _ = writeln!(out, "{}", msg);
    let _ = out.flush();
}

fn safe_stderr_line(msg: &str) {
    let mut err = std::io::stderr();
    let _ = writeln!(err, "{}", msg);
    let _ = err.flush();
}

pub fn run_silent_cli(opts: &CliOptions) -> i32 {
    if opts.help {
        safe_stdout_line(&format!(
            "Chrono Installer v{}\n\
             Usage:\n  \
             Chrono_3.0.0_x64-setup.exe [/S] [--mode=full|dashboard|connector] [--dir=PATH]\n    \
             [--desktop-shortcut=0|1] [--start-menu=0|1] [--autostart-dashboard=0|1]\n    \
             [--autostart-connector=0|1] [--launch=0|1]\n  \
             uninstall.exe --uninstall [/S] [--purge-data=0|1]\n",
            INSTALLER_VERSION
        ));
        return 0;
    }

    if opts.operation == OperationKind::Uninstall {
        let cfg = UninstallConfig {
            purge_data: opts.purge_data,
        };
        match run_uninstall(&cfg, |ev| {
            safe_stdout_line(&format!("[{}%] {} - {}", ev.percent, ev.title, ev.detail));
        }) {
            Ok(Some((dir, exe))) => {
                schedule_self_cleanup(&dir, &exe);
                0
            }
            Ok(None) => 0,
            Err(err) => {
                safe_stderr_line(&format!("Uninstall error: {}", err));
                1
            }
        }
    } else {
        let existing = read_existing_install();
        let cfg = opts.to_install_config(existing.as_ref());
        match run_install(&cfg, |ev| {
            safe_stdout_line(&format!("[{}%] {} - {}", ev.percent, ev.title, ev.detail));
        }) {
            Ok(_) => {
                if let Err(err) = launch_selected_components(
                    Path::new(&cfg.install_dir),
                    cfg.mode,
                    cfg.launch_dashboard,
                    cfg.launch_connector,
                ) {
                    safe_stderr_line(&format!("Post-install launch warning: {}", err));
                }
                0
            }
            Err(err) => {
                safe_stderr_line(&format!("Install error: {}", err));
                1
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_silent_flags() {
        let args = vec![
            "/S".to_string(),
            "--mode=dashboard".to_string(),
            "--dir=D:\\Apps\\Chrono".to_string(),
            "--desktop-shortcut=0".to_string(),
            "--start-menu=1".to_string(),
            "--autostart-dashboard=1".to_string(),
            "--autostart-connector=1".to_string(),
            "--offline-default=1".to_string(),
            "--launch=0".to_string(),
        ];
        let opts = CliOptions::parse(&args);
        assert!(opts.silent);
        assert_eq!(opts.operation, OperationKind::Install);
        let cfg = opts.to_install_config(None);
        assert_eq!(cfg.mode, InstallMode::DashboardOnly);
        assert_eq!(cfg.install_dir, "D:\\Apps\\Chrono");
        assert!(!cfg.desktop_shortcut);
        assert!(cfg.start_menu_shortcut);
        assert!(cfg.autostart_dashboard);
        assert!(!cfg.autostart_connector);
        assert!(!cfg.launch_dashboard);
        assert!(!cfg.launch_connector);
    }

    #[test]
    fn parses_winget_combined_switches() {
        let args = vec![
            "/S".to_string(),
            "--dir=\"E:\\Programmi\\Chrono App\"".to_string(),
            "--mode=full".to_string(),
        ];
        let opts = CliOptions::parse(&args);
        assert!(opts.silent);
        assert_eq!(opts.operation, OperationKind::Install);
        assert_eq!(opts.mode, Some(InstallMode::Full));
        let cfg = opts.to_install_config(None);
        assert_eq!(cfg.mode, InstallMode::Full);
        assert_eq!(cfg.install_dir, "E:\\Programmi\\Chrono App");
        assert!(!cfg.launch_dashboard);
        assert!(!cfg.launch_connector);

        let quiet_opts = CliOptions::parse(&["/quiet".to_string(), "--mode=dashboard_only".to_string()]);
        assert!(quiet_opts.silent);
        assert_eq!(quiet_opts.mode, Some(InstallMode::DashboardOnly));

        let conn_opts = CliOptions::parse(&["/S".to_string(), "--mode=connector_only".to_string()]);
        assert_eq!(conn_opts.mode, Some(InstallMode::ConnectorOnly));
        let conn_cfg = conn_opts.to_install_config(None);
        assert!(!conn_cfg.mode.includes_desktop());
        assert!(conn_cfg.mode.includes_connector());
        assert!(!conn_cfg.autostart_dashboard);
    }

    #[test]
    fn parses_uninstall_flags() {
        let args = vec![
            "--uninstall".to_string(),
            "--silent".to_string(),
            "--purge-data=1".to_string(),
        ];
        let opts = CliOptions::parse(&args);
        assert!(opts.silent);
        assert_eq!(opts.operation, OperationKind::Uninstall);
        assert!(opts.purge_data);
    }

    #[test]
    fn decompresses_and_verifies_sha256() {
        use flate2::write::GzEncoder;
        use flate2::Compression;

        let raw = b"chrono-installer-payload-test-v3.0.0";
        let mut encoder = GzEncoder::new(Vec::new(), Compression::best());
        encoder.write_all(raw).unwrap();
        let gz = encoder.finish().unwrap();

        let tmp_dir = std::env::temp_dir().join(format!("chrono_inst_test_{}", std::process::id()));
        fs::create_dir_all(&tmp_dir).unwrap();
        let dest = tmp_dir.join("test_bin.exe");

        let (size, hash) = decompress_gzip_to_file(&gz, &dest).unwrap();
        assert_eq!(size, raw.len() as u64);

        let mut hasher = Sha256::new();
        hasher.update(raw);
        let expected_hash = hex_lower(&hasher.finalize());
        assert_eq!(hash, expected_hash);

        let summary = verify_extracted_asset(
            &dest,
            Some(&BinaryAssetInfo {
                file_name: "test_bin.exe".to_string(),
                raw_bytes: raw.len() as u64,
                compressed_bytes: gz.len() as u64,
                sha256: expected_hash,
            }),
        )
        .unwrap();
        assert_eq!(summary.file_name, "test_bin.exe");

        let _ = fs::remove_dir_all(&tmp_dir);
    }
}
