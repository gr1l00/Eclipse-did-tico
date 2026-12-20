mod updater;

use std::sync::Mutex;

use tauri::{
    menu::{Menu, MenuBuilder, MenuItemBuilder, SubmenuBuilder},
    window::Color,
    AppHandle, Manager, WebviewUrl, WebviewWindowBuilder,
};
use tauri_plugin_opener::OpenerExt;
use url::Url;

const MAIN_WINDOW_LABEL: &str = "main";
const APP_TITLE: &str = "Prisma — Simulações de Ciências e Matemática";
const DEFAULT_WINDOW_WIDTH: f64 = 1280.0;
const DEFAULT_WINDOW_HEIGHT: f64 = 760.0;
const MIN_WINDOW_WIDTH: f64 = 640.0;
const MIN_WINDOW_HEIGHT: f64 = 480.0;
const COMPACT_MONITOR_MAX_WIDTH: f64 = 1366.0;
const COMPACT_MONITOR_MAX_HEIGHT: f64 = 768.0;
const MIN_ZOOM: f64 = 0.5;
const MAX_ZOOM: f64 = 2.0;
const ZOOM_STEP: f64 = 0.1;

#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub struct LaunchOptions {
    pub safe_mode: bool,
    pub software_mode: bool,
}

fn env_flag_enabled(name: &str) -> bool {
    std::env::var(name)
        .ok()
        .map(|v| matches!(v.trim().to_ascii_lowercase().as_str(), "1" | "true" | "yes"))
        .unwrap_or(false)
}

fn parse_launch_options_from<I, S>(args: I, env_safe: bool, env_software: bool) -> LaunchOptions
where
    I: IntoIterator<Item = S>,
    S: AsRef<str>,
{
    let mut cli_safe = false;
    let mut cli_software = false;
    for arg in args {
        match arg.as_ref() {
            "--safe-mode" => cli_safe = true,
            "--software" => cli_software = true,
            _ => {}
        }
    }
    let software_mode = cli_software || env_software;
    let safe_mode = cli_safe || software_mode || env_safe;
    LaunchOptions {
        safe_mode,
        software_mode,
    }
}

/// Aplica flags de modo seguro/software antes da inicialização do GTK/Tauri.
pub fn apply_early_env_overrides() -> LaunchOptions {
    let opts = parse_launch_options_from(
        std::env::args().skip(1),
        env_flag_enabled("PRISMA_SAFE_MODE"),
        env_flag_enabled("PRISMA_SOFTWARE_GL"),
    );

    #[cfg(target_os = "linux")]
    {
        if opts.safe_mode && std::env::var_os("WEBKIT_DISABLE_DMABUF_RENDERER").is_none() {
            std::env::set_var("WEBKIT_DISABLE_DMABUF_RENDERER", "1");
        }
        if opts.software_mode && std::env::var_os("LIBGL_ALWAYS_SOFTWARE").is_none() {
            std::env::set_var("LIBGL_ALWAYS_SOFTWARE", "1");
        }
    }

    opts
}

fn compute_initial_window_layout(work_w: f64, work_h: f64) -> (f64, f64, bool) {
    let width = (work_w * 0.92)
        .min(DEFAULT_WINDOW_WIDTH)
        .max(MIN_WINDOW_WIDTH.min(work_w));
    let height = (work_h * 0.92)
        .min(DEFAULT_WINDOW_HEIGHT)
        .max(MIN_WINDOW_HEIGHT.min(work_h));
    let should_maximize =
        work_w <= COMPACT_MONITOR_MAX_WIDTH || work_h <= COMPACT_MONITOR_MAX_HEIGHT;
    (width.round(), height.round(), should_maximize)
}

fn layout_for_monitor(monitor: &tauri::Monitor) -> (f64, f64, bool) {
    let scale = monitor.scale_factor();
    let scale = if scale.is_finite() && scale > 0.0 {
        scale
    } else {
        1.0
    };
    let work = monitor.work_area().size;
    let work_w = f64::from(work.width) / scale;
    let work_h = f64::from(work.height) / scale;
    compute_initial_window_layout(work_w, work_h)
}

struct ZoomState(Mutex<f64>);

impl ZoomState {
    fn new() -> Self {
        Self(Mutex::new(1.0))
    }

    fn update(&self, f: impl FnOnce(f64) -> f64) -> f64 {
        let mut guard = self.0.lock().unwrap_or_else(|e| e.into_inner());
        let next = f(*guard).clamp(MIN_ZOOM, MAX_ZOOM);
        let rounded = (next * 100.0).round() / 100.0;
        *guard = rounded;
        rounded
    }
}

fn is_internal_url(url: &Url) -> bool {
    match url.scheme() {
        "tauri" | "about" | "data" | "blob" => true,
        "http" | "https" => {
            if url.host_str() == Some("tauri.localhost") {
                return true;
            }
            if cfg!(debug_assertions) {
                return matches!(url.host_str(), Some("localhost") | Some("127.0.0.1"));
            }
            false
        }
        _ => false,
    }
}

fn build_menu(app: &AppHandle) -> tauri::Result<Menu<tauri::Wry>> {
    let home = MenuItemBuilder::with_id("nav_home", "Início (Catálogo)")
        .accelerator("CmdOrCtrl+Shift+H")
        .build(app)?;
    let (back_accel, forward_accel) = if cfg!(target_os = "macos") {
        ("Cmd+[", "Cmd+]")
    } else {
        ("Alt+Left", "Alt+Right")
    };
    let back = MenuItemBuilder::with_id("nav_back", "Voltar")
        .accelerator(back_accel)
        .build(app)?;
    let forward = MenuItemBuilder::with_id("nav_forward", "Avançar")
        .accelerator(forward_accel)
        .build(app)?;
    let reload = MenuItemBuilder::with_id("nav_reload", "Recarregar")
        .accelerator("CmdOrCtrl+R")
        .build(app)?;

    let nav_builder = SubmenuBuilder::new(app, "Navegação")
        .item(&home)
        .item(&back)
        .item(&forward)
        .separator()
        .item(&reload);

    #[cfg(not(target_os = "macos"))]
    let nav_builder = {
        let check_updates =
            MenuItemBuilder::with_id("check_updates", "Verificar atualizações…").build(app)?;
        let quit = MenuItemBuilder::with_id("app_quit", "Sair")
            .accelerator("CmdOrCtrl+Q")
            .build(app)?;
        nav_builder
            .item(&check_updates)
            .separator()
            .item(&quit)
    };

    let nav_submenu = nav_builder.build()?;

    let fullscreen_accel = if cfg!(target_os = "macos") {
        "Ctrl+Cmd+F"
    } else {
        "F11"
    };
    let fullscreen = MenuItemBuilder::with_id("view_fullscreen", "Tela cheia")
        .accelerator(fullscreen_accel)
        .build(app)?;
    let light_mode = MenuItemBuilder::with_id("view_light_mode", "Modo leve").build(app)?;
    let zoom_reset = MenuItemBuilder::with_id("view_zoom_reset", "Zoom padrão")
        .accelerator("CmdOrCtrl+0")
        .build(app)?;
    let zoom_in = MenuItemBuilder::with_id("view_zoom_in", "Aumentar zoom")
        .accelerator("CmdOrCtrl+Equal")
        .build(app)?;
    let zoom_out = MenuItemBuilder::with_id("view_zoom_out", "Diminuir zoom")
        .accelerator("CmdOrCtrl+Minus")
        .build(app)?;

    let view_submenu = SubmenuBuilder::new(app, "Visualização")
        .item(&fullscreen)
        .item(&light_mode)
        .separator()
        .item(&zoom_reset)
        .item(&zoom_in)
        .item(&zoom_out)
        .build()?;

    let menu_builder = MenuBuilder::new(app);

    #[cfg(target_os = "macos")]
    let menu_builder = {
        use tauri::menu::{AboutMetadata, PredefinedMenuItem};

        let about = PredefinedMenuItem::about(
            app,
            Some("Sobre o Prisma"),
            Some(AboutMetadata {
                name: Some("Prisma".into()),
                version: Some(app.package_info().version.to_string()),
                copyright: Some("MIT License".into()),
                ..Default::default()
            }),
        )?;
        let check_updates =
            MenuItemBuilder::with_id("check_updates", "Verificar atualizações…").build(app)?;
        let hide = PredefinedMenuItem::hide(app, Some("Ocultar Prisma"))?;
        let hide_others = PredefinedMenuItem::hide_others(app, Some("Ocultar outros"))?;
        let show_all = PredefinedMenuItem::show_all(app, Some("Mostrar tudo"))?;
        let quit = PredefinedMenuItem::quit(app, Some("Sair do Prisma"))?;

        let app_submenu = SubmenuBuilder::new(app, "Prisma")
            .item(&about)
            .item(&check_updates)
            .separator()
            .item(&hide)
            .item(&hide_others)
            .item(&show_all)
            .separator()
            .item(&quit)
            .build()?;

        menu_builder.item(&app_submenu)
    };

    menu_builder
        .item(&nav_submenu)
        .item(&view_submenu)
        .build()
}

fn handle_menu_event(app: &AppHandle, id: &str) {
    match id {
        "check_updates" => {
            updater::check_from_menu(app.clone());
            return;
        }
        "app_quit" => {
            app.exit(0);
            return;
        }
        _ => {}
    }

    let Some(win) = app.get_webview_window(MAIN_WINDOW_LABEL) else {
        return;
    };

    match id {
        "nav_home" => {
            let _ = win.eval("window.location.assign('/index.html');");
        }
        "nav_back" => {
            let _ = win.eval("window.history.back();");
        }
        "nav_forward" => {
            let _ = win.eval("window.history.forward();");
        }
        "nav_reload" => {
            let _ = win.eval("window.location.reload();");
        }
        "view_fullscreen" => {
            if let Ok(is_fs) = win.is_fullscreen() {
                let _ = win.set_fullscreen(!is_fs);
            }
        }
        "view_light_mode" => {
            let _ = win.eval("window.dispatchEvent(new CustomEvent('prisma:toggle-perf'));");
        }
        "view_zoom_reset" => {
            let level = app.state::<ZoomState>().update(|_| 1.0);
            let _ = win.set_zoom(level);
        }
        "view_zoom_in" => {
            let level = app.state::<ZoomState>().update(|cur| cur + ZOOM_STEP);
            let _ = win.set_zoom(level);
        }
        "view_zoom_out" => {
            let level = app.state::<ZoomState>().update(|cur| cur - ZOOM_STEP);
            let _ = win.set_zoom(level);
        }
        _ => {}
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let launch_opts = apply_early_env_overrides();
    #[cfg(not(target_os = "windows"))]
    let _ = launch_opts;

    let mut builder = tauri::Builder::default();

    #[cfg(desktop)]
    {
        builder = builder.plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            if let Some(win) = app.get_webview_window(MAIN_WINDOW_LABEL) {
                let _ = win.unminimize();
                let _ = win.show();
                let _ = win.set_focus();
            }
        }));
    }

    builder
        .plugin(
            tauri_plugin_opener::Builder::new()
                .open_js_links_on_click(false)
                .build(),
        )
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .manage(ZoomState::new())
        .manage(updater::UpdaterManager::new())
        .setup(move |app| {
            let handle = app.handle().clone();
            updater::init(&handle);

            let initial_layout = app
                .primary_monitor()
                .ok()
                .flatten()
                .map(|monitor| layout_for_monitor(&monitor));
            let (init_w, init_h, should_maximize) =
                initial_layout.unwrap_or((DEFAULT_WINDOW_WIDTH, DEFAULT_WINDOW_HEIGHT, false));

            let nav_handle = handle.clone();
            let win_builder = WebviewWindowBuilder::new(
                app,
                MAIN_WINDOW_LABEL,
                WebviewUrl::App("index.html".into()),
            )
            .title(APP_TITLE)
            .inner_size(init_w, init_h)
            .min_inner_size(MIN_WINDOW_WIDTH, MIN_WINDOW_HEIGHT)
            .center()
            .background_color(Color(255, 255, 255, 255))
            .zoom_hotkeys_enabled(false)
            .on_navigation(move |url| {
                if is_internal_url(url) {
                    return true;
                }
                if matches!(url.scheme(), "http" | "https") {
                    let _ = nav_handle.opener().open_url(url.as_str(), None::<&str>);
                }
                false
            });

            #[cfg(target_os = "windows")]
            let win_builder = if launch_opts.software_mode {
                win_builder.additional_browser_args(
                    "--disable-features=msWebOOUI,msPdfOOUI,msSmartScreenProtection --enable-unsafe-swiftshader",
                )
            } else {
                win_builder
            };

            let window = win_builder.build()?;

            if initial_layout.is_none() {
                if let Some(monitor) = window
                    .current_monitor()
                    .ok()
                    .flatten()
                    .or_else(|| window.primary_monitor().ok().flatten())
                {
                    let (w, h, maximize) = layout_for_monitor(&monitor);
                    let _ = window.set_size(tauri::LogicalSize::new(w, h));
                    let _ = window.center();
                    if maximize {
                        let _ = window.maximize();
                    }
                }
            } else if should_maximize {
                let _ = window.maximize();
            }

            let menu = build_menu(&handle)?;
            app.set_menu(menu)?;

            app.on_menu_event(|app_handle, event| {
                handle_menu_event(app_handle, event.id().as_ref());
            });

            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            updater::updater_get_state,
            updater::updater_check,
            updater::updater_download,
            updater::updater_install,
            updater::updater_open_releases,
        ])
        .run(tauri::generate_context!())
        .expect("erro ao executar o aplicativo Prisma");
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_safe_and_software_launch_options() {
        assert_eq!(
            parse_launch_options_from::<[&str; 0], _>([], false, false),
            LaunchOptions {
                safe_mode: false,
                software_mode: false,
            }
        );
        assert_eq!(
            parse_launch_options_from(["--safe-mode"], false, false),
            LaunchOptions {
                safe_mode: true,
                software_mode: false,
            }
        );
        assert_eq!(
            parse_launch_options_from(["--software"], false, false),
            LaunchOptions {
                safe_mode: true,
                software_mode: true,
            }
        );
        assert_eq!(
            parse_launch_options_from::<[&str; 0], _>([], true, false),
            LaunchOptions {
                safe_mode: true,
                software_mode: false,
            }
        );
        assert_eq!(
            parse_launch_options_from::<[&str; 0], _>([], false, true),
            LaunchOptions {
                safe_mode: true,
                software_mode: true,
            }
        );
    }

    #[test]
    fn computes_window_layout_for_desktop_and_compact_monitors() {
        assert_eq!(
            compute_initial_window_layout(1920.0, 1040.0),
            (1280.0, 760.0, false)
        );
        assert_eq!(
            compute_initial_window_layout(1366.0, 728.0),
            (1257.0, 670.0, true)
        );
        assert_eq!(
            compute_initial_window_layout(1280.0, 680.0),
            (1178.0, 626.0, true)
        );
    }
}
