#![cfg_attr(target_os = "windows", windows_subsystem = "windows")]

mod assets;
mod engine;
mod ui;
mod win_ops;

use assets::{load_window_icon, serve_custom_protocol};
use engine::{
    build_initial_boot_state, launch_selected_components, run_install, run_silent_cli,
    run_uninstall, CliOptions, InstallConfig, InstallMode, ProgressEvent, UninstallConfig,
};
use serde::Deserialize;
use std::env;
use std::path::{Path, PathBuf};
use std::thread;
use tao::{
    dpi::LogicalSize,
    event::{Event, WindowEvent},
    event_loop::{ControlFlow, EventLoopBuilder},
    window::WindowBuilder,
};
use wry::{http::Request, WebContext, WebViewBuilder};

#[cfg(target_os = "windows")]
use tao::platform::windows::WindowExtWindows;

#[derive(Debug)]
enum UserEvent {
    Ready,
    DragWindow,
    Minimize,
    CloseWindow,
    FolderPicked(Option<String>, u64),
    SpaceChecked(u64),
    Progress(ProgressEvent),
    SelfCleanupArmed(PathBuf, PathBuf),
}

#[derive(Deserialize)]
#[serde(tag = "type", rename_all = "snake_case")]
enum IpcCommand {
    Ready,
    DragWindow,
    Minimize,
    Close,
    PickFolder {
        #[serde(rename = "currentPath")]
        current_path: String,
    },
    CheckSpace {
        path: String,
    },
    StartInstall {
        config: InstallConfig,
    },
    StartUninstall {
        config: UninstallConfig,
    },
    FinishLaunch {
        #[serde(rename = "installDir")]
        install_dir: String,
        mode: InstallMode,
        #[serde(rename = "launchDashboard")]
        launch_dashboard: bool,
        #[serde(rename = "launchConnector")]
        launch_connector: bool,
    },
    FinishUninstallClose,
}

fn center_window_on_primary(window: &tao::window::Window) {
    if let Some(monitor) = window.primary_monitor().or_else(|| window.current_monitor()) {
        let mon_pos = monitor.position();
        let mon_size = monitor.size();
        let win_size = window.outer_size();
        let x = mon_pos.x + ((mon_size.width as i32 - win_size.width as i32) / 2);
        let y = mon_pos.y + ((mon_size.height as i32 - win_size.height as i32) / 2);
        window.set_outer_position(tao::dpi::PhysicalPosition::new(x, y));
    }
}

fn main() {
    let raw_args: Vec<String> = env::args().skip(1).collect();
    let cli = CliOptions::parse(&raw_args);

    if cli.silent || cli.help {
        win_ops::attach_parent_console_if_silent();
        let code = run_silent_cli(&cli);
        std::process::exit(code);
    }

    let operation = cli.operation;
    let event_loop = EventLoopBuilder::<UserEvent>::with_user_event().build();
    let icon = load_window_icon();

    let mut wb = WindowBuilder::new()
        .with_title("Chrono 3.0.0 Setup")
        .with_inner_size(LogicalSize::new(780.0, 560.0))
        .with_resizable(false)
        .with_decorations(false)
        .with_visible(false);

    if let Some(ic) = icon {
        wb = wb.with_window_icon(Some(ic));
    }

    let window = wb.build(&event_loop).expect("Failed building installer window");

    #[cfg(target_os = "windows")]
    {
        window.set_undecorated_shadow(true);
        win_ops::style_frameless_window(window.hwnd());
    }
    center_window_on_primary(&window);

    let proxy = event_loop.create_proxy();
    let ipc_proxy = proxy.clone();

    let mut web_context = WebContext::new(Some(env::temp_dir().join("chrono-installer-wv2")));
    let webview = WebViewBuilder::new_with_web_context(&mut web_context)
        .with_background_color((9, 10, 13, 255))
        .with_devtools(cfg!(debug_assertions))
        .with_custom_protocol("chrono".into(), |_id, req| serve_custom_protocol(req))
        .with_url("chrono://localhost/")
        .with_ipc_handler(move |req: Request<String>| {
            let Ok(cmd) = serde_json::from_str::<IpcCommand>(req.body()) else {
                return;
            };
            match cmd {
                IpcCommand::Ready => {
                    let _ = ipc_proxy.send_event(UserEvent::Ready);
                }
                IpcCommand::DragWindow => {
                    let _ = ipc_proxy.send_event(UserEvent::DragWindow);
                }
                IpcCommand::Minimize => {
                    let _ = ipc_proxy.send_event(UserEvent::Minimize);
                }
                IpcCommand::Close => {
                    let _ = ipc_proxy.send_event(UserEvent::CloseWindow);
                }
                IpcCommand::PickFolder { current_path } => {
                    let p = ipc_proxy.clone();
                    thread::spawn(move || {
                        let picked = win_ops::pick_folder_dialog(&current_path);
                        let space = picked
                            .as_deref()
                            .map(|dir| win_ops::free_disk_space_bytes(Path::new(dir)))
                            .unwrap_or_else(|| win_ops::free_disk_space_bytes(Path::new(&current_path)));
                        let _ = p.send_event(UserEvent::FolderPicked(picked, space));
                    });
                }
                IpcCommand::CheckSpace { path } => {
                    let p = ipc_proxy.clone();
                    thread::spawn(move || {
                        let space = win_ops::free_disk_space_bytes(Path::new(&path));
                        let _ = p.send_event(UserEvent::SpaceChecked(space));
                    });
                }
                IpcCommand::StartInstall { config } => {
                    let p = ipc_proxy.clone();
                    thread::spawn(move || {
                        let res = run_install(&config, |ev| {
                            let _ = p.send_event(UserEvent::Progress(ev));
                        });
                        if let Err(err) = res {
                            let _ = p.send_event(UserEvent::Progress(ProgressEvent {
                                kind: "install".to_string(),
                                step_index: 4,
                                total_steps: 5,
                                percent: 0,
                                title: "Installazione interrotta".to_string(),
                                detail: err.clone(),
                                done: false,
                                error: Some(err),
                                installed_files: Vec::new(),
                                needs_self_cleanup: false,
                            }));
                        }
                    });
                }
                IpcCommand::StartUninstall { config } => {
                    let p = ipc_proxy.clone();
                    thread::spawn(move || {
                        match run_uninstall(&config, |ev| {
                            let _ = p.send_event(UserEvent::Progress(ev));
                        }) {
                            Ok(Some((dir, exe))) => {
                                let _ = p.send_event(UserEvent::SelfCleanupArmed(dir, exe));
                            }
                            Ok(None) => {}
                            Err(err) => {
                                let _ = p.send_event(UserEvent::Progress(ProgressEvent {
                                    kind: "uninstall".to_string(),
                                    step_index: 1,
                                    total_steps: 4,
                                    percent: 0,
                                    title: "Disinstallazione interrotta".to_string(),
                                    detail: err.clone(),
                                    done: false,
                                    error: Some(err),
                                    installed_files: Vec::new(),
                                    needs_self_cleanup: false,
                                }));
                            }
                        }
                    });
                }
                IpcCommand::FinishLaunch {
                    install_dir,
                    mode,
                    launch_dashboard,
                    launch_connector,
                } => {
                    let _ = launch_selected_components(
                        Path::new(&install_dir),
                        mode,
                        launch_dashboard,
                        launch_connector,
                    );
                    let _ = ipc_proxy.send_event(UserEvent::CloseWindow);
                }
                IpcCommand::FinishUninstallClose => {
                    let _ = ipc_proxy.send_event(UserEvent::CloseWindow);
                }
            }
        })
        .build(&window)
        .expect("Failed creating WebView2 installer surface");

    let mut webview = Some(webview);
    let mut pending_self_cleanup: Option<(PathBuf, PathBuf)> = None;

    event_loop.run(move |event, _, control_flow| {
        *control_flow = ControlFlow::Wait;

        match event {
            Event::WindowEvent {
                event: WindowEvent::CloseRequested,
                ..
            }
            | Event::UserEvent(UserEvent::CloseWindow) => {
                if let Some((dir, exe)) = pending_self_cleanup.take() {
                    win_ops::schedule_self_cleanup(&dir, &exe);
                }
                let _ = webview.take();
                *control_flow = ControlFlow::Exit;
            }
            Event::UserEvent(UserEvent::Ready) => {
                let boot = build_initial_boot_state(operation);
                if let Ok(json) = serde_json::to_string(&boot) {
                    if let Some(ref wv) = webview {
                        let _ = wv.evaluate_script(&format!("window.__chronoInit({});", json));
                    }
                }
                window.set_visible(true);
                window.set_focus();
            }
            Event::UserEvent(UserEvent::DragWindow) => {
                let _ = window.drag_window();
            }
            Event::UserEvent(UserEvent::Minimize) => {
                window.set_minimized(true);
            }
            Event::UserEvent(UserEvent::FolderPicked(picked, free_bytes)) => {
                if let (Some(ref wv), Ok(json_path)) =
                    (&webview, serde_json::to_string(&picked))
                {
                    let _ = wv.evaluate_script(&format!(
                        "window.__chronoFolderPicked({}, {});",
                        json_path, free_bytes
                    ));
                }
            }
            Event::UserEvent(UserEvent::SpaceChecked(free_bytes)) => {
                if let Some(ref wv) = webview {
                    let _ = wv.evaluate_script(&format!(
                        "window.__chronoSpaceChecked({});",
                        free_bytes
                    ));
                }
            }
            Event::UserEvent(UserEvent::Progress(ev)) => {
                if let (Some(ref wv), Ok(json)) = (&webview, serde_json::to_string(&ev)) {
                    let _ = wv.evaluate_script(&format!("window.__chronoProgress({});", json));
                }
            }
            Event::UserEvent(UserEvent::SelfCleanupArmed(dir, exe)) => {
                pending_self_cleanup = Some((dir, exe));
            }
            _ => {}
        }
    });
}
