#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod front;
mod login;
mod secrets;
mod store;

use std::{str::FromStr, sync::Mutex, time::Duration};

use serde::{Deserialize, Serialize};
use tauri::{
    menu::{Menu, MenuItem},
    tray::TrayIconBuilder,
    AppHandle, Emitter, Manager, State, WebviewUrl, WebviewWindow, WebviewWindowBuilder,
};
use tauri_plugin_global_shortcut::{GlobalShortcutExt, Shortcut, ShortcutState};

const TEST_WINDOW: &str = "test-game";

#[derive(Default)]
struct Shell {
    /// Window titles that count as a game, sent by the app from the enabled pieces.
    titles: Vec<String>,
    hidden_by_person: bool,
    deck_open: bool,
    moving: bool,
    front: Option<String>,
}

#[derive(Clone, Serialize)]
struct OverlayMode {
    /// Title of the game in front, or nothing when the overlay must not draw.
    game: Option<String>,
    deck: bool,
    moving: bool,
}

#[derive(Deserialize)]
struct Hotkeys {
    deck: String,
    overlay: String,
    #[serde(rename = "move")]
    move_cards: String,
}

type Shared<'a> = State<'a, Mutex<Shell>>;

fn from_main(w: &WebviewWindow) -> Result<(), String> {
    if w.label() == "main" { Ok(()) } else { Err("Only the app window can do this.".into()) }
}

fn overlay_mode(s: &Shell) -> OverlayMode {
    let game = if s.hidden_by_person && !s.deck_open { None } else { s.front.clone() };
    OverlayMode { deck: s.deck_open && game.is_some(), moving: s.moving && game.is_some(), game }
}

/// Shows or hides the overlay and decides whether clicks pass through to the game.
fn refresh_overlay(app: &AppHandle) {
    let Some(w) = app.get_webview_window("overlay") else { return };
    let mode = overlay_mode(&app.state::<Mutex<Shell>>().lock().unwrap());
    let _ = w.set_ignore_cursor_events(!(mode.deck || mode.moving));
    let _ = w.emit_to("overlay", "overlay-mode", mode.clone());
    let _ = if mode.game.is_some() { w.show() } else { w.hide() };
}

#[tauri::command]
fn overlay_mode_now(shell: Shared) -> OverlayMode {
    overlay_mode(&shell.lock().unwrap())
}

#[tauri::command]
fn overlay_done(app: AppHandle, shell: Shared) {
    {
        let mut s = shell.lock().unwrap();
        s.deck_open = false;
        s.moving = false;
    }
    refresh_overlay(&app);
}

#[tauri::command]
fn load_state(app: AppHandle) -> Result<store::Loaded, String> {
    store::load(&store::dir(&app)?)
}

#[tauri::command]
fn save_state(app: AppHandle, window: WebviewWindow, text: String, base_rev: u64) -> Result<bool, String> {
    let saved = store::save(&store::dir(&app)?, &text, base_rev)?;
    if saved {
        for label in ["main", "overlay"] {
            if label != window.label() {
                let _ = app.emit_to(label, "state-changed", ());
            }
        }
    }
    Ok(saved)
}

#[tauri::command]
fn set_titles(window: WebviewWindow, shell: Shared, titles: Vec<String>) -> Result<(), String> {
    from_main(&window)?;
    shell.lock().unwrap().titles = titles;
    Ok(())
}

/// Sets all three shortcuts, and says which one another program already uses.
#[tauri::command]
fn set_hotkeys(app: AppHandle, window: WebviewWindow, keys: Hotkeys) -> Result<(), String> {
    from_main(&window)?;
    let g = app.global_shortcut();
    g.unregister_all().map_err(|e| e.to_string())?;
    let mut failed = Vec::new();
    for (text, what) in [(keys.deck, 0u8), (keys.overlay, 1), (keys.move_cards, 2)] {
        let set = Shortcut::from_str(&text).map_err(|e| e.to_string()).and_then(|k| {
            g.on_shortcut(k, move |app, _, e| {
                if e.state != ShortcutState::Pressed {
                    return;
                }
                {
                    let shell = app.state::<Mutex<Shell>>();
                    let mut s = shell.lock().unwrap();
                    if s.front.is_none() {
                        return;
                    }
                    match what {
                        0 => {
                            s.deck_open = !s.deck_open;
                            s.moving = false;
                        }
                        1 => s.hidden_by_person = !s.hidden_by_person,
                        _ => {
                            s.moving = !s.moving;
                            s.deck_open = false;
                            s.hidden_by_person = false;
                        }
                    }
                }
                refresh_overlay(app);
            })
            .map_err(|e| e.to_string())
        });
        if set.is_err() {
            failed.push(text);
        }
    }
    if failed.is_empty() { Ok(()) } else { Err(format!("Couldn't set {}. Another program may be using it.", failed.join(", "))) }
}

/// Opens a plain stand-in window so the overlay can be tried without a real game.
#[tauri::command]
async fn open_test_game(app: AppHandle, window: WebviewWindow, title: String) -> Result<(), String> {
    from_main(&window)?;
    if let Some(w) = app.get_webview_window(TEST_WINDOW) {
        return w.set_focus().map_err(|e| e.to_string());
    }
    WebviewWindowBuilder::new(&app, TEST_WINDOW, WebviewUrl::App("testgame.html".into()))
        .title(title)
        .inner_size(1280.0, 720.0)
        .build()
        .map(|_| ())
        .map_err(|e| e.to_string())
}

// Logins can be made, used and forgotten. There is deliberately no command that gives one back.
#[tauri::command]
async fn login_open(app: AppHandle, window: WebviewWindow, key: String, page: String, hosts: Vec<String>, cookies: Vec<String>) -> Result<(), String> {
    from_main(&window)?;
    let dir = store::dir(&app)?;
    login::sign_in(app, &dir, &key, &page, hosts, cookies).await
}

#[tauri::command]
async fn login_ask(app: AppHandle, window: WebviewWindow, key: String, ask: login::Ask) -> Result<String, String> {
    from_main(&window)?;
    login::ask(&store::dir(&app)?, &key, ask).await
}

#[tauri::command]
fn login_forget(app: AppHandle, window: WebviewWindow, key: String) -> Result<(), String> {
    from_main(&window)?;
    secrets::forget(&store::dir(&app)?, &key)
}

fn show_main(app: &AppHandle) {
    if let Some(w) = app.get_webview_window("main") {
        let _ = w.unminimize();
        let _ = w.show();
        let _ = w.set_focus();
    }
}

/// Looks at which window is in front twice a second. Reads its title and position, nothing else.
fn watch_front(app: AppHandle) {
    let mut last: Option<(String, front::Rect)> = None;
    loop {
        std::thread::sleep(Duration::from_millis(500));
        let titles = app.state::<Mutex<Shell>>().lock().unwrap().titles.clone();
        let now = front::in_front().filter(|(t, _)| titles.contains(t));
        if now == last {
            continue;
        }
        if let (Some((_, r)), Some(w)) = (&now, app.get_webview_window("overlay")) {
            let _ = w.set_position(tauri::PhysicalPosition::new(r.x, r.y));
            let _ = w.set_size(tauri::PhysicalSize::new(r.width, r.height));
        }
        {
            let shell = app.state::<Mutex<Shell>>();
            let mut s = shell.lock().unwrap();
            s.front = now.as_ref().map(|(t, _)| t.clone());
            if s.front.is_none() {
                s.deck_open = false;
                s.moving = false;
            }
        }
        refresh_overlay(&app);
        last = now;
    }
}

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, _, _| show_main(app)))
        .plugin(tauri_plugin_global_shortcut::Builder::new().build())
        .manage(Mutex::new(Shell::default()))
        .invoke_handler(tauri::generate_handler![
            load_state, save_state, set_titles, set_hotkeys, open_test_game, overlay_mode_now, overlay_done,
            login_open, login_ask, login_forget
        ])
        .on_window_event(|w, e| {
            // Closing the app window keeps the overlay and timers going from the tray.
            if let tauri::WindowEvent::CloseRequested { api, .. } = e {
                if w.label() == "main" {
                    api.prevent_close();
                    let _ = w.hide();
                }
            }
        })
        .setup(|app| {
            WebviewWindowBuilder::new(app, "overlay", WebviewUrl::App("overlay.html".into()))
                .title("LODEST4R overlay")
                .transparent(true)
                .decorations(false)
                .shadow(false)
                .resizable(false)
                .always_on_top(true)
                .skip_taskbar(true)
                .focused(false)
                .focusable(false)
                .visible(false)
                .build()?
                .set_ignore_cursor_events(true)?;

            let open = MenuItem::with_id(app, "open", "Open LODEST4R", true, None::<&str>)?;
            let quit = MenuItem::with_id(app, "quit", "Quit", true, None::<&str>)?;
            TrayIconBuilder::new()
                .icon(app.default_window_icon().expect("the app has an icon").clone())
                .tooltip("LODEST4R")
                .menu(&Menu::with_items(app, &[&open, &quit])?)
                .on_menu_event(|app, e| match e.id().as_ref() {
                    "open" => show_main(app),
                    _ => app.exit(0),
                })
                .build(app)?;

            let handle = app.handle().clone();
            std::thread::spawn(move || watch_front(handle));
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("LODEST4R could not start");
}
