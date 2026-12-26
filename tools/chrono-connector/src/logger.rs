use crate::supabase::now_iso_utc;
use std::fs::{self, OpenOptions};
use std::io::Write;
use std::path::Path;
use std::sync::Mutex;

static LOG_LOCK: Mutex<()> = Mutex::new(());

pub fn append_log(log_path: &Path, enabled: bool, max_size_mb: u64, level: &str, message: &str) {
    if !enabled {
        return;
    }
    let _guard = LOG_LOCK.lock().unwrap_or_else(|e| e.into_inner());
    if let Some(parent) = log_path.parent() {
        let _ = fs::create_dir_all(parent);
    }

    let max_bytes = max_size_mb.max(1) * 1024 * 1024;
    if let Ok(meta) = fs::metadata(log_path) {
        if meta.len() >= max_bytes {
            let mut backup = log_path.to_path_buf();
            backup.set_extension("log.bak");
            let _ = fs::rename(log_path, backup);
        }
    }

    if let Ok(mut file) = OpenOptions::new().create(true).append(true).open(log_path) {
        let clean_msg = message.replace(['\r', '\n'], " ");
        let _ = writeln!(file, "[{}] [{}] {}", now_iso_utc(), level, clean_msg);
    }
}

pub fn read_tail_lines(log_path: &Path, max_lines: usize) -> Vec<String> {
    let _guard = LOG_LOCK.lock().unwrap_or_else(|e| e.into_inner());
    let Ok(content) = fs::read_to_string(log_path) else {
        return Vec::new();
    };
    let lines: Vec<String> = content.lines().map(String::from).collect();
    if lines.len() <= max_lines {
        lines
    } else {
        lines[lines.len() - max_lines..].to_vec()
    }
}
