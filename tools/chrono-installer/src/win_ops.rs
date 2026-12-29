use serde::{Deserialize, Serialize};
use std::env;
use std::fs;
use std::path::{Path, PathBuf};

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ExistingInstall {
    pub version: String,
    pub install_location: String,
    pub mode: String,
    pub desktop_shortcut: bool,
    pub start_menu_shortcut: bool,
    pub autostart_dashboard: bool,
    pub autostart_connector: bool,
    pub offline_default: bool,
}

pub fn default_install_dir() -> PathBuf {
    if let Ok(local) = env::var("LOCALAPPDATA") {
        if !local.trim().is_empty() {
            return PathBuf::from(local).join("Programs").join("Chrono");
        }
    }
    let home = env::var("USERPROFILE")
        .or_else(|_| env::var("HOME"))
        .unwrap_or_else(|_| ".".to_string());
    PathBuf::from(home)
        .join("AppData")
        .join("Local")
        .join("Programs")
        .join("Chrono")
}

pub fn connector_data_dir() -> PathBuf {
    if let Ok(appdata) = env::var("APPDATA") {
        if !appdata.trim().is_empty() {
            return PathBuf::from(appdata).join("ChronoConnector");
        }
    }
    let home = env::var("USERPROFILE")
        .or_else(|_| env::var("HOME"))
        .unwrap_or_else(|_| ".".to_string());
    PathBuf::from(home)
        .join("AppData")
        .join("Roaming")
        .join("ChronoConnector")
}

pub fn app_roaming_data_dir() -> PathBuf {
    if let Ok(appdata) = env::var("APPDATA") {
        if !appdata.trim().is_empty() {
            return PathBuf::from(appdata).join("com.cristianobleve.chrono");
        }
    }
    let home = env::var("USERPROFILE").unwrap_or_else(|_| ".".to_string());
    PathBuf::from(home)
        .join("AppData")
        .join("Roaming")
        .join("com.cristianobleve.chrono")
}

pub fn app_local_data_dir() -> PathBuf {
    if let Ok(local) = env::var("LOCALAPPDATA") {
        if !local.trim().is_empty() {
            return PathBuf::from(local).join("com.cristianobleve.chrono");
        }
    }
    let home = env::var("USERPROFILE").unwrap_or_else(|_| ".".to_string());
    PathBuf::from(home)
        .join("AppData")
        .join("Local")
        .join("com.cristianobleve.chrono")
}

#[cfg(target_os = "windows")]
mod platform {
    use super::ExistingInstall;
    use std::ffi::OsStr;
    use std::fs;
    use std::io::{Read, Write};
    use std::net::{SocketAddr, TcpStream};
    use std::os::windows::ffi::{OsStrExt, OsStringExt};
    use std::os::windows::process::CommandExt;
    use std::path::{Path, PathBuf};
    use std::process::{Command, Stdio};
    use std::thread;
    use std::time::Duration;
    use windows_sys::core::{GUID, HRESULT};
    use windows_sys::Win32::Foundation::{CloseHandle, MAX_PATH};
    use windows_sys::Win32::Graphics::Dwm::{
        DwmSetWindowAttribute, DWMWCP_ROUND, DWMWA_BORDER_COLOR, DWMWA_USE_IMMERSIVE_DARK_MODE,
        DWMWA_WINDOW_CORNER_PREFERENCE,
    };
    use windows_sys::Win32::Storage::FileSystem::GetDiskFreeSpaceExW;
    use windows_sys::Win32::System::Com::{
        CoCreateInstance, CoInitializeEx, CoUninitialize, CLSCTX_INPROC_SERVER,
        COINIT_APARTMENTTHREADED,
    };
    use windows_sys::Win32::System::Console::{AttachConsole, ATTACH_PARENT_PROCESS};
    use windows_sys::Win32::System::Diagnostics::ToolHelp::{
        CreateToolhelp32Snapshot, Process32FirstW, Process32NextW, PROCESSENTRY32W,
        TH32CS_SNAPPROCESS,
    };
    use windows_sys::Win32::System::Threading::{
        OpenProcess, TerminateProcess, WaitForSingleObject, CREATE_NEW_PROCESS_GROUP,
        CREATE_NO_WINDOW, DETACHED_PROCESS, PROCESS_SYNCHRONIZE, PROCESS_TERMINATE,
    };
    use windows_sys::Win32::UI::Shell::{SHGetFolderPathW, CSIDL_DESKTOPDIRECTORY, CSIDL_PROGRAMS};
    use winreg::enums::{HKEY_CURRENT_USER, HKEY_LOCAL_MACHINE};
    use winreg::RegKey;

    const UNINSTALL_SUBKEY: &str =
        "Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\com.cristianobleve.chrono";
    const LEGACY_UNINSTALL_SUBKEY: &str =
        "Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\Chrono";
    const RUN_SUBKEY: &str = "Software\\Microsoft\\Windows\\CurrentVersion\\Run";
    const RUN_DASHBOARD_NAME: &str = "Chrono";
    const RUN_CONNECTOR_NAME: &str = "ChronoConnector";
    const RUN_LEGACY_TAURI_NAME: &str = "com.cristianobleve.chrono";

    fn to_wide_null(s: &str) -> Vec<u16> {
        OsStr::new(s).encode_wide().chain(std::iter::once(0)).collect()
    }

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

    fn encode_ps_utf16(script: &str) -> String {
        let mut bytes = Vec::with_capacity(script.len() * 2);
        for unit in script.encode_utf16() {
            bytes.extend_from_slice(&unit.to_le_bytes());
        }
        base64_encode(&bytes)
    }

    fn ps_escape(value: &str) -> String {
        value.replace('\'', "''")
    }

    pub fn attach_parent_console_if_silent() {
        unsafe {
            let _ = AttachConsole(ATTACH_PARENT_PROCESS);
        }
    }

    pub fn style_frameless_window(hwnd: isize) {
        if hwnd == 0 {
            return;
        }
        unsafe {
            let hwnd_handle = hwnd as windows_sys::Win32::Foundation::HWND;
            let dark: i32 = 1;
            let _ = DwmSetWindowAttribute(
                hwnd_handle,
                DWMWA_USE_IMMERSIVE_DARK_MODE as u32,
                &dark as *const i32 as *const core::ffi::c_void,
                std::mem::size_of::<i32>() as u32,
            );
            let corner = DWMWCP_ROUND;
            let _ = DwmSetWindowAttribute(
                hwnd_handle,
                DWMWA_WINDOW_CORNER_PREFERENCE as u32,
                &corner as *const i32 as *const core::ffi::c_void,
                std::mem::size_of::<i32>() as u32,
            );
            // COLORREF BGR for #262932 -> R=0x26, G=0x29, B=0x32 -> 0x00322926
            let border_color: u32 = 0x00322926;
            let _ = DwmSetWindowAttribute(
                hwnd_handle,
                DWMWA_BORDER_COLOR as u32,
                &border_color as *const u32 as *const core::ffi::c_void,
                std::mem::size_of::<u32>() as u32,
            );
        }
    }

    pub fn detect_os_label() -> String {
        let hklm = RegKey::predef(HKEY_LOCAL_MACHINE);
        if let Ok(key) = hklm.open_subkey("SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion") {
            let raw_name: String = key.get_value("ProductName").unwrap_or_else(|_| "Windows".into());
            let disp_ver: String = key.get_value("DisplayVersion").unwrap_or_default();
            let build_str: String = key.get_value("CurrentBuildNumber").unwrap_or_default();
            let build_num: u32 = build_str.trim().parse().unwrap_or(0);
            let os_family = if build_num >= 22000 {
                "Windows 11"
            } else if raw_name.contains("Windows 10") || build_num >= 10240 {
                "Windows 10"
            } else {
                raw_name.as_str()
            };
            let ver_part = if disp_ver.trim().is_empty() {
                String::new()
            } else {
                format!(" {}", disp_ver.trim())
            };
            let build_part = if build_num > 0 {
                format!(" (Build {})", build_num)
            } else {
                String::new()
            };
            return format!("{}{}{} x64", os_family, ver_part, build_part);
        }
        "Windows x64".to_string()
    }

    pub fn free_disk_space_bytes(target: &Path) -> u64 {
        let mut probe = target.to_path_buf();
        while !probe.exists() {
            if let Some(parent) = probe.parent() {
                probe = parent.to_path_buf();
            } else {
                break;
            }
        }
        let check_path = if probe.exists() {
            probe
        } else {
            PathBuf::from("C:\\")
        };
        let wide = to_wide_null(&check_path.to_string_lossy());
        let mut avail: u64 = 0;
        let mut total: u64 = 0;
        let mut free: u64 = 0;
        let ok = unsafe {
            GetDiskFreeSpaceExW(wide.as_ptr(), &mut avail, &mut total, &mut free)
        };
        if ok != 0 {
            avail
        } else {
            0
        }
    }

    fn known_folder_path(csidl: u32) -> Option<PathBuf> {
        let mut buf = [0u16; MAX_PATH as usize];
        let hr = unsafe { SHGetFolderPathW(std::ptr::null_mut(), csidl as i32, std::ptr::null_mut(), 0, buf.as_mut_ptr()) };
        if hr == 0 {
            let len = buf.iter().position(|&c| c == 0).unwrap_or(buf.len());
            if len > 0 {
                let os = std::ffi::OsString::from_wide(&buf[..len]);
                return Some(PathBuf::from(os));
            }
        }
        None
    }

    pub fn desktop_dir() -> Option<PathBuf> {
        known_folder_path(CSIDL_DESKTOPDIRECTORY).or_else(|| {
            std::env::var("USERPROFILE")
                .ok()
                .map(|p| PathBuf::from(p).join("Desktop"))
        })
    }

    pub fn start_menu_programs_dir() -> Option<PathBuf> {
        known_folder_path(CSIDL_PROGRAMS).or_else(|| {
            std::env::var("APPDATA")
                .ok()
                .map(|p| PathBuf::from(p).join("Microsoft\\Windows\\Start Menu\\Programs"))
        })
    }

    pub fn chrono_start_menu_dir() -> Option<PathBuf> {
        start_menu_programs_dir().map(|d| d.join("Chrono"))
    }

    pub fn pick_folder_dialog(initial_dir: &str) -> Option<String> {
        let init_existing = {
            let mut p = PathBuf::from(initial_dir.trim());
            while !p.as_os_str().is_empty() && !p.exists() {
                if let Some(parent) = p.parent() {
                    p = parent.to_path_buf();
                } else {
                    break;
                }
            }
            if p.exists() {
                p.to_string_lossy().to_string()
            } else {
                String::new()
            }
        };

        let script = format!(
            "[Console]::OutputEncoding = [System.Text.Encoding]::UTF8\n\
             Add-Type -AssemblyName System.Windows.Forms\n\
             $dlg = New-Object System.Windows.Forms.FolderBrowserDialog\n\
             $dlg.Description = 'Select Chrono installation folder'\n\
             $dlg.ShowNewFolderButton = $true\n\
             if ('{}' -ne '') {{ $dlg.SelectedPath = '{}' }}\n\
             $owner = New-Object System.Windows.Forms.Form -Property @{{ TopMost = $true }}\n\
             $res = $dlg.ShowDialog($owner)\n\
             $owner.Dispose()\n\
             if ($res -eq [System.Windows.Forms.DialogResult]::OK) {{ [Console]::Write($dlg.SelectedPath) }}\n",
            ps_escape(&init_existing),
            ps_escape(&init_existing)
        );

        let encoded = encode_ps_utf16(&script);
        let output = Command::new("powershell.exe")
            .args([
                "-NoProfile",
                "-NonInteractive",
                "-WindowStyle",
                "Hidden",
                "-STA",
                "-EncodedCommand",
                &encoded,
            ])
            .creation_flags(CREATE_NO_WINDOW)
            .output()
            .ok()?;

        if !output.status.success() {
            return None;
        }
        let chosen = String::from_utf8_lossy(&output.stdout).trim().to_string();
        if chosen.is_empty() {
            None
        } else {
            let p = PathBuf::from(&chosen);
            let final_path = if p
                .file_name()
                .and_then(|n| n.to_str())
                .map(|n| n.eq_ignore_ascii_case("Chrono"))
                .unwrap_or(false)
            {
                p
            } else {
                p.join("Chrono")
            };
            Some(final_path.to_string_lossy().to_string())
        }
    }

    #[repr(C)]
    struct ShellLinkWVtbl {
        query_interface:
            unsafe extern "system" fn(*mut ShellLinkW, *const GUID, *mut *mut core::ffi::c_void) -> HRESULT,
        add_ref: unsafe extern "system" fn(*mut ShellLinkW) -> u32,
        release: unsafe extern "system" fn(*mut ShellLinkW) -> u32,
        _get_path: usize,
        _get_id_list: usize,
        _set_id_list: usize,
        _get_description: usize,
        set_description: unsafe extern "system" fn(*mut ShellLinkW, *const u16) -> HRESULT,
        _get_working_directory: usize,
        set_working_directory: unsafe extern "system" fn(*mut ShellLinkW, *const u16) -> HRESULT,
        _get_arguments: usize,
        set_arguments: unsafe extern "system" fn(*mut ShellLinkW, *const u16) -> HRESULT,
        _get_hotkey: usize,
        _set_hotkey: usize,
        _get_show_cmd: usize,
        _set_show_cmd: usize,
        _get_icon_location: usize,
        set_icon_location: unsafe extern "system" fn(*mut ShellLinkW, *const u16, i32) -> HRESULT,
        _set_relative_path: usize,
        _resolve: usize,
        set_path: unsafe extern "system" fn(*mut ShellLinkW, *const u16) -> HRESULT,
    }

    #[repr(C)]
    struct ShellLinkW {
        vtbl: *const ShellLinkWVtbl,
    }

    #[repr(C)]
    struct PersistFileVtbl {
        _query_interface: usize,
        _add_ref: usize,
        release: unsafe extern "system" fn(*mut PersistFile) -> u32,
        _get_class_id: usize,
        _is_dirty: usize,
        _load: usize,
        save: unsafe extern "system" fn(*mut PersistFile, *const u16, i32) -> HRESULT,
    }

    #[repr(C)]
    struct PersistFile {
        vtbl: *const PersistFileVtbl,
    }

    const CLSID_SHELL_LINK: GUID = GUID {
        data1: 0x00021401,
        data2: 0x0000,
        data3: 0x0000,
        data4: [0xC0, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x46],
    };
    const IID_ISHELL_LINK_W: GUID = GUID {
        data1: 0x000214F9,
        data2: 0x0000,
        data3: 0x0000,
        data4: [0xC0, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x46],
    };
    const IID_IPERSIST_FILE: GUID = GUID {
        data1: 0x0000010B,
        data2: 0x0000,
        data3: 0x0000,
        data4: [0xC0, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x46],
    };

    pub fn create_shortcut(
        lnk_path: &Path,
        target_exe: &Path,
        args: &str,
        working_dir: &Path,
        description: &str,
        icon_path: &Path,
    ) -> Result<(), String> {
        if let Some(parent) = lnk_path.parent() {
            fs::create_dir_all(parent)
                .map_err(|e| format!("Failed creating shortcuts folder: {}", e))?;
        }

        unsafe {
            let co_hr = CoInitializeEx(std::ptr::null(), COINIT_APARTMENTTHREADED as u32);
            let should_uninit = co_hr == 0 || co_hr == 1;
            const RPC_E_CHANGED_MODE: HRESULT = 0x80010106u32 as i32;
            if co_hr < 0 && co_hr != RPC_E_CHANGED_MODE {
                return Err(format!("CoInitializeEx failed (HRESULT 0x{:08X})", co_hr as u32));
            }

            let mut link_ptr: *mut core::ffi::c_void = std::ptr::null_mut();
            let hr = CoCreateInstance(
                &CLSID_SHELL_LINK,
                std::ptr::null_mut(),
                CLSCTX_INPROC_SERVER,
                &IID_ISHELL_LINK_W,
                &mut link_ptr,
            );
            if hr < 0 || link_ptr.is_null() {
                if should_uninit {
                    CoUninitialize();
                }
                return Err(format!("CoCreateInstance(ShellLink) failed (HRESULT 0x{:08X})", hr as u32));
            }

            let link = link_ptr as *mut ShellLinkW;
            let mut op_hr: HRESULT = 0;

            let target_w = to_wide_null(&target_exe.to_string_lossy());
            op_hr |= ((*(*link).vtbl).set_path)(link, target_w.as_ptr());

            if !args.is_empty() {
                let args_w = to_wide_null(args);
                op_hr |= ((*(*link).vtbl).set_arguments)(link, args_w.as_ptr());
            }

            let work_w = to_wide_null(&working_dir.to_string_lossy());
            op_hr |= ((*(*link).vtbl).set_working_directory)(link, work_w.as_ptr());

            if !description.is_empty() {
                let desc_w = to_wide_null(description);
                op_hr |= ((*(*link).vtbl).set_description)(link, desc_w.as_ptr());
            }

            let icon_w = to_wide_null(&icon_path.to_string_lossy());
            op_hr |= ((*(*link).vtbl).set_icon_location)(link, icon_w.as_ptr(), 0);

            let mut pf_ptr: *mut core::ffi::c_void = std::ptr::null_mut();
            let qi_hr = ((*(*link).vtbl).query_interface)(link, &IID_IPERSIST_FILE, &mut pf_ptr);
            let save_hr = if op_hr >= 0 && qi_hr >= 0 && !pf_ptr.is_null() {
                let pf = pf_ptr as *mut PersistFile;
                let lnk_w = to_wide_null(&lnk_path.to_string_lossy());
                let res = ((*(*pf).vtbl).save)(pf, lnk_w.as_ptr(), 1);
                ((*(*pf).vtbl).release)(pf);
                res
            } else if qi_hr < 0 {
                qi_hr
            } else {
                op_hr
            };

            ((*(*link).vtbl).release)(link);
            if should_uninit {
                CoUninitialize();
            }

            if save_hr < 0 {
                return Err(format!(
                    "Failed saving shortcut for {} (HRESULT 0x{:08X})",
                    lnk_path.display(),
                    save_hr as u32
                ));
            }
        }

        Ok(())
    }

    fn try_graceful_connector_shutdown() {
        let cfg_path = super::connector_data_dir().join("chrono-connector.json");
        let cfg_json = fs::read_to_string(&cfg_path)
            .ok()
            .and_then(|s| serde_json::from_str::<serde_json::Value>(&s).ok());
        let addr_str = cfg_json
            .as_ref()
            .and_then(|v| v.get("listenAddr").and_then(|x| x.as_str()))
            .filter(|s| !s.trim().is_empty())
            .unwrap_or("127.0.0.1:4789")
            .to_string();
        let api_key = cfg_json
            .as_ref()
            .and_then(|v| v.get("defaultApiKey").and_then(|x| x.as_str()))
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .map(str::to_string);

        let addr: SocketAddr = match addr_str.parse() {
            Ok(a) => a,
            Err(_) => return,
        };
        if let Ok(mut stream) = TcpStream::connect_timeout(&addr, Duration::from_millis(250)) {
            let _ = stream.set_read_timeout(Some(Duration::from_millis(800)));
            let _ = stream.set_write_timeout(Some(Duration::from_millis(400)));
            let auth_hdr = api_key
                .map(|k| format!("x-api-key: {}\r\n", k))
                .unwrap_or_default();
            let req = format!(
                "POST /connector/shutdown HTTP/1.1\r\nHost: {}\r\n{}Content-Type: application/json\r\nContent-Length: 2\r\nConnection: close\r\n\r\n{{}}",
                addr_str, auth_hdr
            );
            let _ = stream.write_all(req.as_bytes());
            let mut buf = [0u8; 256];
            let _ = stream.read(&mut buf);
            thread::sleep(Duration::from_millis(450));
        }
    }

    pub fn stop_chrono_processes() -> Result<usize, String> {
        try_graceful_connector_shutdown();
        let current_pid = std::process::id();
        let mut terminated = 0usize;

        unsafe {
            let snapshot = CreateToolhelp32Snapshot(TH32CS_SNAPPROCESS, 0);
            if snapshot.is_null() || snapshot as isize == -1 {
                return Ok(0);
            }

            let mut entry: PROCESSENTRY32W = std::mem::zeroed();
            entry.dwSize = std::mem::size_of::<PROCESSENTRY32W>() as u32;

            if Process32FirstW(snapshot, &mut entry) != 0 {
                loop {
                    if entry.th32ProcessID != current_pid && entry.th32ProcessID != 0 {
                        let len = entry
                            .szExeFile
                            .iter()
                            .position(|&c| c == 0)
                            .unwrap_or(entry.szExeFile.len());
                        let name = String::from_utf16_lossy(&entry.szExeFile[..len]);
                        if name.eq_ignore_ascii_case("chrono_desktop.exe")
                            || name.eq_ignore_ascii_case("chrono-connector.exe")
                        {
                            let handle = OpenProcess(
                                PROCESS_TERMINATE | PROCESS_SYNCHRONIZE,
                                0,
                                entry.th32ProcessID,
                            );
                            if !handle.is_null() {
                                if TerminateProcess(handle, 0) != 0 {
                                    let _ = WaitForSingleObject(handle, 3000);
                                    terminated += 1;
                                }
                                let _ = CloseHandle(handle);
                            }
                        }
                    }
                    if Process32NextW(snapshot, &mut entry) == 0 {
                        break;
                    }
                }
            }
            let _ = CloseHandle(snapshot);
        }

        if terminated > 0 {
            thread::sleep(Duration::from_millis(250));
        }
        Ok(terminated)
    }

    fn is_legacy_chrono_uninstall_key(key: &RegKey) -> bool {
        let name: String = key.get_value("DisplayName").unwrap_or_default();
        let publisher: String = key.get_value("Publisher").unwrap_or_default();
        name.eq_ignore_ascii_case("Chrono")
            && (publisher.is_empty() || publisher.to_ascii_lowercase().contains("cristiano bleve"))
    }

    pub fn read_existing_install() -> Option<ExistingInstall> {
        let hkcu = RegKey::predef(HKEY_CURRENT_USER);
        let key = hkcu.open_subkey(UNINSTALL_SUBKEY).ok().or_else(|| {
            let legacy = hkcu.open_subkey(LEGACY_UNINSTALL_SUBKEY).ok()?;
            if is_legacy_chrono_uninstall_key(&legacy) {
                Some(legacy)
            } else {
                None
            }
        })?;
        let raw_location: String = key.get_value("InstallLocation").ok()?;
        let install_location = raw_location.trim().trim_matches('"').trim().to_string();
        if install_location.is_empty() {
            return None;
        }
        let version: String = key
            .get_value("DisplayVersion")
            .unwrap_or_else(|_| "2.1.0".to_string());
        let mode: String = key
            .get_value("ChronoInstallMode")
            .unwrap_or_else(|_| {
                let conn = Path::new(&install_location).join("chrono-connector.exe");
                if conn.is_file() {
                    "full".to_string()
                } else {
                    "dashboard_only".to_string()
                }
            });

        let run_key = hkcu.open_subkey(RUN_SUBKEY).ok();
        let has_dash_run = run_key
            .as_ref()
            .and_then(|rk| rk.get_value::<String, _>(RUN_DASHBOARD_NAME).ok())
            .is_some();
        let has_conn_run = run_key
            .as_ref()
            .and_then(|rk| rk.get_value::<String, _>(RUN_CONNECTOR_NAME).ok())
            .is_some();

        let desktop_shortcut = key
            .get_value::<u32, _>("ChronoDesktopShortcut")
            .map(|v| v != 0)
            .unwrap_or_else(|_| {
                desktop_dir()
                    .map(|d| d.join("Chrono.lnk").is_file())
                    .unwrap_or(true)
            });
        let start_menu_shortcut = key
            .get_value::<u32, _>("ChronoStartMenuShortcut")
            .map(|v| v != 0)
            .unwrap_or_else(|_| {
                chrono_start_menu_dir()
                    .map(|d| d.join("Chrono.lnk").is_file())
                    .unwrap_or(true)
            });
        let autostart_dashboard = key
            .get_value::<u32, _>("ChronoAutostartDashboard")
            .map(|v| v != 0)
            .unwrap_or(has_dash_run);
        let autostart_connector = key
            .get_value::<u32, _>("ChronoAutostartConnector")
            .map(|v| v != 0)
            .unwrap_or(has_conn_run || mode == "full");
        let offline_default = key
            .get_value::<u32, _>("ChronoOfflineDefault")
            .map(|v| v != 0)
            .unwrap_or(false);

        Some(ExistingInstall {
            version,
            install_location,
            mode,
            desktop_shortcut,
            start_menu_shortcut,
            autostart_dashboard,
            autostart_connector,
            offline_default,
        })
    }

    pub fn write_uninstall_registry(
        install_dir: &Path,
        version: &str,
        mode: &str,
        estimated_size_kb: u32,
        has_desktop: bool,
        desktop_shortcut: bool,
        start_menu_shortcut: bool,
        autostart_dashboard: bool,
        autostart_connector: bool,
        offline_default: bool,
    ) -> Result<(), String> {
        let hkcu = RegKey::predef(HKEY_CURRENT_USER);
        let (key, _) = hkcu
            .create_subkey(UNINSTALL_SUBKEY)
            .map_err(|e| format!("Failed opening Uninstall registry key: {}", e))?;

        let dir_str = install_dir.to_string_lossy().to_string();
        let desktop_exe = install_dir.join("chrono_desktop.exe");
        let connector_exe = install_dir.join("chrono-connector.exe");
        let display_icon_exe = if has_desktop || !connector_exe.is_file() {
            &desktop_exe
        } else {
            &connector_exe
        };
        let uninstall_exe = install_dir.join("uninstall.exe");

        key.set_value("DisplayName", &"Chrono")
            .map_err(|e| format!("Failed writing registry value: {}", e))?;
        key.set_value("DisplayVersion", &version)
            .map_err(|e| format!("Failed writing registry value: {}", e))?;
        key.set_value("Publisher", &"Chrono")
            .map_err(|e| format!("Failed writing registry value: {}", e))?;
        key.set_value("InstallLocation", &dir_str)
            .map_err(|e| format!("Failed writing registry value: {}", e))?;
        key.set_value("DisplayIcon", &format!("{},0", display_icon_exe.display()))
            .map_err(|e| format!("Failed writing registry value: {}", e))?;
        key.set_value(
            "UninstallString",
            &format!("\"{}\" --uninstall", uninstall_exe.display()),
        )
        .map_err(|e| format!("Failed writing registry value: {}", e))?;
        key.set_value(
            "QuietUninstallString",
            &format!("\"{}\" --uninstall --silent", uninstall_exe.display()),
        )
        .map_err(|e| format!("Failed writing registry value: {}", e))?;
        key.set_value(
            "ModifyPath",
            &format!("\"{}\" --modify", uninstall_exe.display()),
        )
        .map_err(|e| format!("Failed writing registry value: {}", e))?;
        key.set_value("NoModify", &0u32)
            .map_err(|e| format!("Failed writing registry value: {}", e))?;
        key.set_value("NoRepair", &1u32)
            .map_err(|e| format!("Failed writing registry value: {}", e))?;
        key.set_value("EstimatedSize", &estimated_size_kb)
            .map_err(|e| format!("Failed writing registry value: {}", e))?;
        key.set_value("ChronoInstallMode", &mode)
            .map_err(|e| format!("Failed writing registry value: {}", e))?;
        key.set_value("ChronoDesktopShortcut", &(desktop_shortcut as u32))
            .map_err(|e| format!("Failed writing registry value: {}", e))?;
        key.set_value("ChronoStartMenuShortcut", &(start_menu_shortcut as u32))
            .map_err(|e| format!("Failed writing registry value: {}", e))?;
        key.set_value("ChronoAutostartDashboard", &(autostart_dashboard as u32))
            .map_err(|e| format!("Failed writing registry value: {}", e))?;
        key.set_value("ChronoAutostartConnector", &(autostart_connector as u32))
            .map_err(|e| format!("Failed writing registry value: {}", e))?;
        key.set_value("ChronoOfflineDefault", &(offline_default as u32))
            .map_err(|e| format!("Failed writing registry value: {}", e))?;

        if let Ok(legacy) = hkcu.open_subkey(LEGACY_UNINSTALL_SUBKEY) {
            if is_legacy_chrono_uninstall_key(&legacy) {
                drop(legacy);
                let _ = hkcu.delete_subkey_all(LEGACY_UNINSTALL_SUBKEY);
            }
        }

        Ok(())
    }

    pub fn sync_autostart_registry(
        install_dir: &Path,
        has_desktop: bool,
        has_connector: bool,
        autostart_dashboard: bool,
        autostart_connector: bool,
    ) -> Result<(), String> {
        let hkcu = RegKey::predef(HKEY_CURRENT_USER);
        let (key, _) = hkcu
            .create_subkey(RUN_SUBKEY)
            .map_err(|e| format!("Failed opening Run registry key: {}", e))?;

        let dash_exe = install_dir.join("chrono_desktop.exe");
        if has_desktop && autostart_dashboard {
            let cmd = format!("\"{}\" --minimized", dash_exe.display());
            key.set_value(RUN_DASHBOARD_NAME, &cmd)
                .map_err(|e| format!("Failed writing Dashboard autostart: {}", e))?;
        } else {
            let _ = delete_value_if_present(&key, RUN_DASHBOARD_NAME);
        }

        let conn_exe = install_dir.join("chrono-connector.exe");
        if has_connector && autostart_connector {
            let cmd = format!("\"{}\"", conn_exe.display());
            key.set_value(RUN_CONNECTOR_NAME, &cmd)
                .map_err(|e| format!("Failed writing Connector autostart: {}", e))?;
        } else {
            let _ = delete_value_if_present(&key, RUN_CONNECTOR_NAME);
        }

        Ok(())
    }

    fn delete_value_if_present(key: &RegKey, name: &str) -> Result<(), String> {
        match key.delete_value(name) {
            Ok(_) => Ok(()),
            Err(e) if e.kind() == std::io::ErrorKind::NotFound => Ok(()),
            Err(e) => Err(format!("Failed removing registry value {}: {}", name, e)),
        }
    }

    pub fn remove_chrono_registry() -> Result<(), String> {
        let hkcu = RegKey::predef(HKEY_CURRENT_USER);
        if let Ok(run_key) = hkcu.open_subkey_with_flags(RUN_SUBKEY, winreg::enums::KEY_SET_VALUE)
        {
            delete_value_if_present(&run_key, RUN_DASHBOARD_NAME)?;
            delete_value_if_present(&run_key, RUN_CONNECTOR_NAME)?;
            delete_value_if_present(&run_key, RUN_LEGACY_TAURI_NAME)?;
        }
        match hkcu.delete_subkey_all(UNINSTALL_SUBKEY) {
            Ok(_) => {}
            Err(e) if e.kind() == std::io::ErrorKind::NotFound => {}
            Err(e) => return Err(format!("Failed removing Uninstall key: {}", e)),
        }
        if let Ok(legacy) = hkcu.open_subkey(LEGACY_UNINSTALL_SUBKEY) {
            if is_legacy_chrono_uninstall_key(&legacy) {
                drop(legacy);
                let _ = hkcu.delete_subkey_all(LEGACY_UNINSTALL_SUBKEY);
            }
        }
        Ok(())
    }

    pub fn launch_detached(exe: &Path, args: &[&str]) -> Result<(), String> {
        let mut cmd = Command::new(exe);
        cmd.args(args)
            .stdin(Stdio::null())
            .stdout(Stdio::null())
            .stderr(Stdio::null())
            .creation_flags(CREATE_NEW_PROCESS_GROUP | DETACHED_PROCESS);
        if let Some(parent) = exe.parent() {
            cmd.current_dir(parent);
        }
        cmd.spawn()
            .map(|_| ())
            .map_err(|e| format!("Failed launching {}: {}", exe.display(), e))
    }

    pub fn schedule_self_cleanup(install_dir: &Path, self_exe: &Path) {
        let dir_escaped = install_dir.to_string_lossy().replace('"', "");
        let exe_escaped = self_exe.to_string_lossy().replace('"', "");
        let cmd_str = format!(
            "ping -n 2 127.0.0.1 >nul & del /f /q \"{exe}\" >nul 2>&1 & ping -n 2 127.0.0.1 >nul & del /f /q \"{exe}\" >nul 2>&1 & rmdir /s /q \"{dir}\" >nul 2>&1",
            exe = exe_escaped,
            dir = dir_escaped
        );
        let _ = Command::new("cmd.exe")
            .raw_arg(format!("/C {}", cmd_str))
            .current_dir(std::env::temp_dir())
            .stdin(Stdio::null())
            .stdout(Stdio::null())
            .stderr(Stdio::null())
            .creation_flags(CREATE_NO_WINDOW | DETACHED_PROCESS | CREATE_NEW_PROCESS_GROUP)
            .spawn();
    }
}

#[cfg(not(target_os = "windows"))]
mod platform {
    use super::ExistingInstall;
    use std::path::{Path, PathBuf};

    pub fn attach_parent_console_if_silent() {}
    pub fn style_frameless_window(_hwnd: isize) {}
    pub fn detect_os_label() -> String {
        "Windows x64".to_string()
    }
    pub fn free_disk_space_bytes(_target: &Path) -> u64 {
        0
    }
    pub fn desktop_dir() -> Option<PathBuf> {
        None
    }
    pub fn start_menu_programs_dir() -> Option<PathBuf> {
        None
    }
    pub fn chrono_start_menu_dir() -> Option<PathBuf> {
        None
    }
    pub fn pick_folder_dialog(_initial_dir: &str) -> Option<String> {
        None
    }
    pub fn create_shortcut(
        _lnk_path: &Path,
        _target_exe: &Path,
        _args: &str,
        _working_dir: &Path,
        _description: &str,
        _icon_path: &Path,
    ) -> Result<(), String> {
        Ok(())
    }
    pub fn stop_chrono_processes() -> Result<usize, String> {
        Ok(0)
    }
    pub fn read_existing_install() -> Option<ExistingInstall> {
        None
    }
    pub fn write_uninstall_registry(
        _install_dir: &Path,
        _version: &str,
        _mode: &str,
        _estimated_size_kb: u32,
        _has_desktop: bool,
        _desktop_shortcut: bool,
        _start_menu_shortcut: bool,
        _autostart_dashboard: bool,
        _autostart_connector: bool,
        _offline_default: bool,
    ) -> Result<(), String> {
        Ok(())
    }
    pub fn sync_autostart_registry(
        _install_dir: &Path,
        _has_desktop: bool,
        _has_connector: bool,
        _autostart_dashboard: bool,
        _autostart_connector: bool,
    ) -> Result<(), String> {
        Ok(())
    }
    pub fn remove_chrono_registry() -> Result<(), String> {
        Ok(())
    }
    pub fn launch_detached(_exe: &Path, _args: &[&str]) -> Result<(), String> {
        Ok(())
    }
    pub fn schedule_self_cleanup(_install_dir: &Path, _self_exe: &Path) {}
}

pub use platform::{
    attach_parent_console_if_silent, chrono_start_menu_dir, create_shortcut, desktop_dir,
    detect_os_label, free_disk_space_bytes, launch_detached, pick_folder_dialog,
    read_existing_install, remove_chrono_registry, schedule_self_cleanup,
    stop_chrono_processes, style_frameless_window, sync_autostart_registry,
    write_uninstall_registry,
};

pub fn remove_dir_contents_except(dir: &Path, keep_file: Option<&Path>) -> Result<(), String> {
    if !dir.exists() {
        return Ok(());
    }
    let keep_canon = keep_file.and_then(|p| fs::canonicalize(p).ok());
    let entries = fs::read_dir(dir).map_err(|e| format!("Failed reading {}: {}", dir.display(), e))?;
    for entry in entries.flatten() {
        let path = entry.path();
        if let Some(ref keep) = keep_canon {
            if let Ok(cand) = fs::canonicalize(&path) {
                if &cand == keep {
                    continue;
                }
            }
        }
        if path.is_dir() {
            let _ = fs::remove_dir_all(&path);
        } else {
            let _ = fs::remove_file(&path);
        }
    }
    Ok(())
}
