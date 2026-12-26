#[cfg(target_os = "windows")]
mod platform {
    use std::ffi::OsStr;
    use std::os::windows::ffi::OsStrExt;
    use std::path::Path;
    use std::ptr;
    use windows_sys::Win32::System::Threading::{
        GetCurrentProcess, SetPriorityClass, ABOVE_NORMAL_PRIORITY_CLASS, HIGH_PRIORITY_CLASS,
        NORMAL_PRIORITY_CLASS,
    };
    use windows_sys::Win32::UI::Shell::ShellExecuteW;
    use windows_sys::Win32::UI::WindowsAndMessaging::{
        DispatchMessageW, GetMessageW, PostQuitMessage, SetTimer, TranslateMessage, MSG,
        SW_SHOWNORMAL,
    };
    use winreg::enums::HKEY_CURRENT_USER;
    use winreg::RegKey;

    const RUN_KEY_PATH: &str = "Software\\Microsoft\\Windows\\CurrentVersion\\Run";
    const RUN_VALUE_NAME: &str = "ChronoConnector";

    fn to_wide_null(s: &str) -> Vec<u16> {
        OsStr::new(s).encode_wide().chain(std::iter::once(0)).collect()
    }

    pub fn apply_process_priority(mode: &str) {
        let class = match mode {
            "high" => HIGH_PRIORITY_CLASS,
            "normal" => NORMAL_PRIORITY_CLASS,
            _ => ABOVE_NORMAL_PRIORITY_CLASS,
        };
        unsafe {
            let proc_handle = GetCurrentProcess();
            SetPriorityClass(proc_handle, class);
        }
    }

    pub fn sync_windows_autostart(enabled: bool, exe_path: &Path) -> Result<(), String> {
        let hkcu = RegKey::predef(HKEY_CURRENT_USER);
        let (key, _) = hkcu
            .create_subkey(RUN_KEY_PATH)
            .map_err(|e| format!("Registry open error: {}", e))?;

        if enabled {
            let cmd = format!("\"{}\"", exe_path.display());
            key.set_value(RUN_VALUE_NAME, &cmd)
                .map_err(|e| format!("Registry write error: {}", e))?;
        } else {
            match key.delete_value(RUN_VALUE_NAME) {
                Ok(_) => {}
                Err(e) if e.kind() == std::io::ErrorKind::NotFound => {}
                Err(e) => return Err(format!("Registry delete error: {}", e)),
            }
        }
        Ok(())
    }

    pub fn open_target_shell(target: &str) {
        let verb = to_wide_null("open");
        let file = to_wide_null(target);
        unsafe {
            ShellExecuteW(
                ptr::null_mut(),
                verb.as_ptr(),
                file.as_ptr(),
                ptr::null(),
                ptr::null(),
                SW_SHOWNORMAL,
            );
        }
    }

    pub fn run_tray_message_loop<F: FnMut() -> bool>(mut on_tick: F) {
        unsafe {
            SetTimer(ptr::null_mut(), 1, 400, None);
            let mut msg: MSG = std::mem::zeroed();
            while GetMessageW(&mut msg, ptr::null_mut(), 0, 0) > 0 {
                TranslateMessage(&msg);
                DispatchMessageW(&msg);
                if !on_tick() {
                    PostQuitMessage(0);
                    break;
                }
            }
        }
    }

    pub fn post_quit_message() {
        unsafe {
            PostQuitMessage(0);
        }
    }
}

#[cfg(not(target_os = "windows"))]
mod platform {
    use std::path::Path;

    pub fn apply_process_priority(_mode: &str) {}

    pub fn sync_windows_autostart(_enabled: bool, _exe_path: &Path) -> Result<(), String> {
        Ok(())
    }

    pub fn open_target_shell(target: &str) {
        let _ = std::process::Command::new("xdg-open").arg(target).spawn();
    }

    pub fn run_tray_message_loop<F: FnMut() -> bool>(mut on_tick: F) {
        while on_tick() {
            std::thread::sleep(std::time::Duration::from_millis(400));
        }
    }

    pub fn post_quit_message() {}
}

pub use platform::{
    apply_process_priority, open_target_shell, post_quit_message, run_tray_message_loop,
    sync_windows_autostart,
};
