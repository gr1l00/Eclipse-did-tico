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
const MIN_ZOOM: f64 = 0.5;
const MAX_ZOOM: f64 = 2.0;
const ZOOM_STEP: f64 = 0.1;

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
        .accelerator("CmdOrCtrl+H")
        .build(app)?;
    let back = MenuItemBuilder::with_id("nav_back", "Voltar")
        .accelerator("Alt+Left")
        .build(app)?;
    let forward = MenuItemBuilder::with_id("nav_forward", "Avançar")
        .accelerator("Alt+Right")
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
        .setup(|app| {
            let handle = app.handle().clone();
            updater::init(&handle);

            let nav_handle = handle.clone();
            let _window = WebviewWindowBuilder::new(
                app,
                MAIN_WINDOW_LABEL,
                WebviewUrl::App("index.html".into()),
            )
            .title(APP_TITLE)
            .inner_size(1360.0, 860.0)
            .min_inner_size(960.0, 640.0)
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
            })
            .build()?;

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
