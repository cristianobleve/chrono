use crate::config::normalize_priority;
use crate::handlers::{flush_queue_now, AppState};
use crate::win::{
    apply_process_priority, open_target_shell, post_quit_message, run_tray_message_loop,
    sync_windows_autostart,
};
use muda::{CheckMenuItem, Menu, MenuEvent, MenuItem, PredefinedMenuItem, Submenu};
use std::process::Command;
use std::sync::atomic::Ordering;
use std::sync::Arc;
use tray_icon::{Icon, MouseButton, TrayIconBuilder, TrayIconEvent};

const EMBEDDED_TRAY_PNG: &[u8] = include_bytes!("../assets/64x64.png");

fn build_chrono_tray_icon(with_error_dot: bool) -> Result<Icon, String> {
    let decoded = image::load_from_memory(EMBEDDED_TRAY_PNG)
        .map_err(|e| format!("Failed decoding tray PNG: {}", e))?;
    let mut rgba = decoded.to_rgba8();
    let (w, h) = (rgba.width(), rgba.height());
    let radius = (w.min(h) as f32) * 0.22;

    for y in 0..h {
        for x in 0..w {
            let fx = x as f32 + 0.5;
            let fy = y as f32 + 0.5;
            let fw = w as f32;
            let fh = h as f32;

            let dx = if fx < radius {
                radius - fx
            } else if fx > fw - radius {
                fx - (fw - radius)
            } else {
                0.0
            };
            let dy = if fy < radius {
                radius - fy
            } else if fy > fh - radius {
                fy - (fh - radius)
            } else {
                0.0
            };

            if dx > 0.0 && dy > 0.0 {
                let dist = (dx * dx + dy * dy).sqrt();
                if dist > radius + 0.8 {
                    rgba.get_pixel_mut(x, y).0[3] = 0;
                } else if dist > radius - 0.8 {
                    let coverage = ((radius + 0.8 - dist) / 1.6).clamp(0.0, 1.0);
                    let px = rgba.get_pixel_mut(x, y);
                    px.0[3] = ((px.0[3] as f32) * coverage) as u8;
                }
            }

            if with_error_dot {
                let dot_cx = fw - 12.0;
                let dot_cy = 12.0;
                let dot_r = 9.0;
                let d_dot = ((fx - dot_cx).powi(2) + (fy - dot_cy).powi(2)).sqrt();
                if d_dot <= dot_r {
                    *rgba.get_pixel_mut(x, y) = image::Rgba([239, 68, 68, 255]);
                } else if d_dot <= dot_r + 2.0 {
                    *rgba.get_pixel_mut(x, y) = image::Rgba([10, 10, 14, 255]);
                }
            }
        }
    }

    Icon::from_rgba(rgba.into_raw(), w, h)
        .map_err(|e| format!("Failed creating tray icon handle: {}", e))
}

fn format_tooltip(state: &AppState) -> String {
    let cfg = state.sb.get_config();
    let pending = state.queue.pending_len();
    let hits = state.sb.cache_hits.load(Ordering::Relaxed);
    let synced = state.queue.total_flushed.load(Ordering::Relaxed);
    let err = state.sb.get_last_error();
    let mode_lbl = if !cfg.supabase_configured() {
        "Modalita locale offline (Non configurato)"
    } else if cfg.local_offline_mode {
        "Modalita locale offline"
    } else if err.is_some() && cfg.tray_notifications_on_error {
        "Errore sync"
    } else if cfg.pause_sync {
        "In pausa"
    } else {
        "Attivo"
    };
    format!(
        "Chrono Connector - {} ({})\nCoda: {} | Cache: {} | Flush: {}",
        mode_lbl, cfg.listen_addr, pending, hits, synced
    )
}

fn format_metrics_line(state: &AppState) -> String {
    let pending = state.queue.pending_len();
    let hits = state.sb.cache_hits.load(Ordering::Relaxed);
    let flushed = state.queue.total_flushed.load(Ordering::Relaxed);
    let retries = state.sb.total_retries.load(Ordering::Relaxed);
    format!(
        "Coda: {} | Flush: {} | Cache: {} | Retry: {}",
        pending, flushed, hits, retries
    )
}

fn format_status_line(state: &AppState) -> String {
    let cfg = state.sb.get_config();
    if !cfg.supabase_configured() || cfg.local_offline_mode {
        return format!("Chrono Connector - Modalita locale offline ({})", cfg.listen_addr);
    }
    if let Some(err) = state.sb.get_last_error() {
        if cfg.tray_notifications_on_error {
            let short: String = err.chars().take(42).collect();
            return format!("Errore sync: {}", short);
        }
    }
    if cfg.pause_sync {
        return format!("Chrono Connector - In pausa ({})", cfg.listen_addr);
    }
    format!("Chrono Connector - Attivo ({})", cfg.listen_addr)
}

fn update_strict_local_flag(strict: bool) {
    let chrono_path = crate::config::gemini_config_dir().join("chrono.json");
    if let Ok(raw) = std::fs::read_to_string(&chrono_path) {
        if let Ok(mut json) = serde_json::from_str::<serde_json::Value>(&raw) {
            if let Some(obj) = json.as_object_mut() {
                obj.insert("preferConnector".to_string(), serde_json::json!(true));
                obj.insert("strictLocalOnly".to_string(), serde_json::json!(strict));
                if let Ok(formatted) = serde_json::to_string_pretty(&json) {
                    let _ = std::fs::write(&chrono_path, format!("{}\n", formatted));
                }
            }
        }
    }
}

pub fn run_tray_app(state: Arc<AppState>) -> Result<(), String> {
    let init_cfg = state.sb.get_config();
    let normal_icon = build_chrono_tray_icon(false)?;
    let error_icon = build_chrono_tray_icon(true)?;

    let status_item = MenuItem::new(format_status_line(&state), false, None);
    let metrics_item = MenuItem::new(format_metrics_line(&state), false, None);

    let open_panel_item = MenuItem::new("Apri pannello connettore", true, None);
    let flush_item = MenuItem::new("Sincronizza coda ora (Flush)", true, None);
    let open_web_item = MenuItem::new("Apri Chrono Web", true, None);

    let local_offline_check = CheckMenuItem::new(
        "Modalita locale offline",
        true,
        init_cfg.local_offline_mode,
        None,
    );
    let pause_check = CheckMenuItem::new("Pausa sincronizzazione", true, init_cfg.pause_sync, None);
    let autostart_check = CheckMenuItem::new(
        "Avvio automatico con Windows",
        true,
        init_cfg.autostart,
        None,
    );
    let priority_check = CheckMenuItem::new(
        "Priorita alta all'avvio",
        true,
        init_cfg.startup_priority != "normal",
        None,
    );

    // Submenu Avanzate
    let auto_flush_check = CheckMenuItem::new(
        "Flush automatico coda",
        true,
        init_cfg.auto_flush_enabled,
        None,
    );
    let offline_queue_check = CheckMenuItem::new(
        "Coda offline persistente",
        true,
        init_cfg.offline_queue_enabled,
        None,
    );
    let cache_check = CheckMenuItem::new(
        "Cache snapshot locale",
        true,
        init_cfg.enable_cache,
        None,
    );
    let dedup_check = CheckMenuItem::new(
        "Deduplica patch issue",
        true,
        init_cfg.dedup_issue_patches,
        None,
    );
    let strict_local_check = CheckMenuItem::new(
        "Solo connettore locale (Zero Vercel)",
        true,
        init_cfg.strict_local_only,
        None,
    );
    let webui_check = CheckMenuItem::new(
        "Pannello Web locale (/ui)",
        true,
        init_cfg.enable_local_web_ui,
        None,
    );
    let log_file_check = CheckMenuItem::new(
        "Log rotante su file",
        true,
        init_cfg.log_to_file,
        None,
    );
    let left_click_check = CheckMenuItem::new(
        "Menu anche con clic sinistro",
        true,
        init_cfg.tray_menu_on_left_click,
        None,
    );
    let err_badge_check = CheckMenuItem::new(
        "Indicatore errori su icona",
        true,
        init_cfg.tray_notifications_on_error,
        None,
    );
    let clear_cache_item = MenuItem::new("Svuota cache locale", true, None);
    let clear_queue_item = MenuItem::new("Scarta coda pendente", true, None);

    let advanced_sub = Submenu::with_items(
        "Avanzate",
        true,
        &[
            &auto_flush_check,
            &offline_queue_check,
            &cache_check,
            &dedup_check,
            &strict_local_check,
            &webui_check,
            &log_file_check,
            &left_click_check,
            &err_badge_check,
            &PredefinedMenuItem::separator(),
            &clear_cache_item,
            &clear_queue_item,
        ],
    )
    .map_err(|e| format!("Failed creating submenu: {}", e))?;

    let open_settings_item = MenuItem::new("Apri file impostazioni", true, None);
    let open_log_item = MenuItem::new("Apri file log", true, None);
    let reload_settings_item = MenuItem::new("Ricarica impostazioni", true, None);
    let open_folder_item = MenuItem::new("Apri cartella config", true, None);

    let restart_item = MenuItem::new("Riavvia connettore", true, None);
    let quit_item = MenuItem::new("Esci", true, None);

    let menu = Menu::new();
    let _ = menu.append_items(&[
        &status_item,
        &metrics_item,
        &PredefinedMenuItem::separator(),
        &open_panel_item,
        &flush_item,
        &open_web_item,
        &PredefinedMenuItem::separator(),
        &local_offline_check,
        &pause_check,
        &autostart_check,
        &priority_check,
        &advanced_sub,
        &PredefinedMenuItem::separator(),
        &open_settings_item,
        &open_log_item,
        &reload_settings_item,
        &open_folder_item,
        &PredefinedMenuItem::separator(),
        &restart_item,
        &quit_item,
    ]);

    let tray = TrayIconBuilder::new()
        .with_menu(Box::new(menu))
        .with_tooltip(format_tooltip(&state))
        .with_icon(normal_icon.clone())
        .with_menu_on_left_click(init_cfg.tray_menu_on_left_click)
        .build()
        .map_err(|e| format!("Failed creating system tray icon: {}", e))?;

    let menu_rx = MenuEvent::receiver();
    let tray_rx = TrayIconEvent::receiver();
    let mut last_metrics = String::new();
    let mut last_status = String::new();
    let mut last_left_click = init_cfg.tray_menu_on_left_click;
    let mut last_err_state = false;

    let sync_menu_checks = |cfg: &crate::config::ConnectorConfig| {
        local_offline_check.set_checked(cfg.local_offline_mode);
        pause_check.set_checked(cfg.pause_sync);
        autostart_check.set_checked(cfg.autostart);
        priority_check.set_checked(cfg.startup_priority != "normal");
        auto_flush_check.set_checked(cfg.auto_flush_enabled);
        offline_queue_check.set_checked(cfg.offline_queue_enabled);
        cache_check.set_checked(cfg.enable_cache);
        dedup_check.set_checked(cfg.dedup_issue_patches);
        strict_local_check.set_checked(cfg.strict_local_only);
        webui_check.set_checked(cfg.enable_local_web_ui);
        log_file_check.set_checked(cfg.log_to_file);
        left_click_check.set_checked(cfg.tray_menu_on_left_click);
        err_badge_check.set_checked(cfg.tray_notifications_on_error);
    };

    run_tray_message_loop(|| {
        if !state.running.load(Ordering::Relaxed) {
            return false;
        }

        while let Ok(ev) = tray_rx.try_recv() {
            if let TrayIconEvent::DoubleClick {
                button: MouseButton::Left,
                ..
            } = ev
            {
                let cfg = state.sb.get_config();
                if cfg.enable_local_web_ui {
                    open_target_shell(&format!("http://{}/ui", cfg.listen_addr));
                } else {
                    open_target_shell(&cfg.dashboard_url);
                }
            }
        }

        while let Ok(ev) = menu_rx.try_recv() {
            let id = ev.id();

            if id == open_panel_item.id() {
                let cfg = state.sb.get_config();
                if !cfg.enable_local_web_ui {
                    let _ = state.update_setting(|c| c.enable_local_web_ui = true);
                }
                open_target_shell(&format!("http://{}/ui", cfg.listen_addr));
            } else if id == flush_item.id() {
                let st = Arc::clone(&state);
                std::thread::spawn(move || {
                    let _ = flush_queue_now(&st, true);
                });
            } else if id == open_web_item.id() {
                let dash = state.sb.get_config().dashboard_url;
                open_target_shell(&dash);
            } else if id == clear_cache_item.id() {
                state.sb.clear_all_caches();
            } else if id == clear_queue_item.id() {
                let cfg = state.sb.get_config();
                state.queue.clear(cfg.offline_queue_enabled);
            } else if id == open_settings_item.id() {
                let cfg = state.sb.get_config();
                let _ = cfg.save();
                open_target_shell(&cfg.config_file_path.to_string_lossy());
            } else if id == open_log_item.id() {
                let cfg = state.sb.get_config();
                if !cfg.log_file_path.exists() {
                    state.sb.log("INFO", "Opened connector log file");
                }
                open_target_shell(&cfg.log_file_path.to_string_lossy());
            } else if id == open_folder_item.id() {
                open_target_shell(&crate::config::gemini_config_dir().to_string_lossy());
            } else if id == reload_settings_item.id() {
                if let Ok(reloaded) = state.reload_settings() {
                    sync_menu_checks(&reloaded);
                }
            } else if id == local_offline_check.id() {
                let next_val = local_offline_check.is_checked();
                let _ = state.update_setting(|c| c.local_offline_mode = next_val);
                if next_val {
                    state.sb.set_last_error(None);
                } else if state.sb.is_supabase_configured() {
                    let st = Arc::clone(&state);
                    std::thread::spawn(move || {
                        let _ = flush_queue_now(&st, false);
                    });
                }
            } else if id == pause_check.id() {
                let next_val = pause_check.is_checked();
                let _ = state.update_setting(|c| c.pause_sync = next_val);
                if !next_val {
                    let st = Arc::clone(&state);
                    std::thread::spawn(move || {
                        let _ = flush_queue_now(&st, false);
                    });
                }
            } else if id == autostart_check.id() {
                let next_val = autostart_check.is_checked();
                let _ = state.update_setting(|c| c.autostart = next_val);
                if let Ok(exe) = std::env::current_exe() {
                    let _ = sync_windows_autostart(next_val, &exe);
                }
            } else if id == priority_check.id() {
                let next_val = if priority_check.is_checked() {
                    normalize_priority(Some("above_normal"))
                } else {
                    normalize_priority(Some("normal"))
                };
                let _ = state.update_setting(|c| c.startup_priority = next_val.clone());
                apply_process_priority(&next_val);
            } else if id == auto_flush_check.id() {
                let next_val = auto_flush_check.is_checked();
                let _ = state.update_setting(|c| c.auto_flush_enabled = next_val);
            } else if id == offline_queue_check.id() {
                let next_val = offline_queue_check.is_checked();
                let _ = state.update_setting(|c| c.offline_queue_enabled = next_val);
            } else if id == cache_check.id() {
                let next_val = cache_check.is_checked();
                let _ = state.update_setting(|c| c.enable_cache = next_val);
                if !next_val {
                    state.sb.clear_all_caches();
                }
            } else if id == dedup_check.id() {
                let next_val = dedup_check.is_checked();
                let _ = state.update_setting(|c| c.dedup_issue_patches = next_val);
            } else if id == strict_local_check.id() {
                let next_val = strict_local_check.is_checked();
                let _ = state.update_setting(|c| c.strict_local_only = next_val);
                update_strict_local_flag(next_val);
            } else if id == webui_check.id() {
                let next_val = webui_check.is_checked();
                let _ = state.update_setting(|c| c.enable_local_web_ui = next_val);
            } else if id == log_file_check.id() {
                let next_val = log_file_check.is_checked();
                let _ = state.update_setting(|c| c.log_to_file = next_val);
            } else if id == left_click_check.id() {
                let next_val = left_click_check.is_checked();
                let _ = state.update_setting(|c| c.tray_menu_on_left_click = next_val);
                tray.set_show_menu_on_left_click(next_val);
                last_left_click = next_val;
            } else if id == err_badge_check.id() {
                let next_val = err_badge_check.is_checked();
                let _ = state.update_setting(|c| c.tray_notifications_on_error = next_val);
            } else if id == restart_item.id() {
                let _ = flush_queue_now(&state, true);
                if let Ok(exe) = std::env::current_exe() {
                    let _ = Command::new(exe).arg("--replace").spawn();
                }
                state.running.store(false, Ordering::SeqCst);
                post_quit_message();
                return false;
            } else if id == quit_item.id() {
                let _ = flush_queue_now(&state, true);
                state.running.store(false, Ordering::SeqCst);
                post_quit_message();
                return false;
            }
        }

        let live_cfg = state.sb.get_config();
        sync_menu_checks(&live_cfg);
        if live_cfg.tray_menu_on_left_click != last_left_click {
            tray.set_show_menu_on_left_click(live_cfg.tray_menu_on_left_click);
            last_left_click = live_cfg.tray_menu_on_left_click;
        }

        let has_err = !live_cfg.is_offline_mode()
            && live_cfg.tray_notifications_on_error
            && state.sb.get_last_error().is_some();
        if has_err != last_err_state {
            let _ = tray.set_icon(Some(if has_err {
                error_icon.clone()
            } else {
                normal_icon.clone()
            }));
            last_err_state = has_err;
        }

        let current_metrics = format_metrics_line(&state);
        let current_status = format_status_line(&state);
        if current_metrics != last_metrics || current_status != last_status {
            status_item.set_text(&current_status);
            metrics_item.set_text(&current_metrics);
            let _ = tray.set_tooltip(Some(format_tooltip(&state)));
            last_metrics = current_metrics;
            last_status = current_status;
        }

        true
    });

    drop(tray);
    Ok(())
}
