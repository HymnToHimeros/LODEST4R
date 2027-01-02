#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod account;
mod along;
mod direct;
mod front;
mod guide;
mod hand;
mod helper;
mod kept;
mod link;
mod login;
mod look;
mod overlay;
mod own;
mod permit;
mod phone;
mod picture;
mod play;
mod prove;
mod remind;
mod say;
mod secrets;
mod start;
mod store;
mod trail;
mod update;

use std::{collections::HashMap, str::FromStr, sync::Mutex, time::Duration};

use serde::{Deserialize, Serialize};
use tauri::{
    menu::{Menu, MenuItem, PredefinedMenuItem},
    tray::TrayIconBuilder,
    AppHandle, Emitter, Manager, State, WebviewUrl, WebviewWindow, WebviewWindowBuilder,
};
use tauri_plugin_global_shortcut::{GlobalShortcutExt, Shortcut, ShortcutState};

#[derive(Default)]
struct Shell {
    /// Window titles that count as a game, sent by the app from the enabled pieces.
    titles: Vec<String>,
    hidden_by_person: bool,
    deck_open: bool,
    moving: bool,
    map_open: bool,
    /// The blueprints and the guide are open beside the game.
    desk_open: bool,
    /// The worth of the piece of gear on the screen is being shown.
    look_on: bool,
    /// Something is being looked up. The mouse is ours meanwhile.
    find_open: bool,
    /// The story is read aloud.
    voice_on: bool,
    /// The mouse is on a pin or a button of the map layer, or on the open desk. Everywhere else it belongs to the game.
    map_holds: bool,
    /// Show the overlay on the empty desktop too, when no game is in front.
    on_desktop: bool,
    /// What the overlay lies over: a game's title, or no title for the desktop.
    front: Option<(String, front::Rect)>,
    seen: Seen,
    /// The shortcuts, or none while Settings waits for new ones.
    keys: Option<Hotkeys>,
    /// The games whose windows are there, in front or not.
    open: Vec<String>,
}

/// When each game's window was last in front, in milliseconds, and since when that is known. Forgotten with every start.
#[derive(Clone, Default, Serialize)]
struct Seen {
    since: u64,
    titles: HashMap<String, u64>,
}

#[derive(Clone, Serialize)]
struct OverlayMode {
    /// Title of the game in front, empty for the desktop, or nothing when the overlay must not draw.
    game: Option<String>,
    deck: bool,
    moving: bool,
    map: bool,
    desk: bool,
    look: bool,
    find: bool,
    voice: bool,
    /// The person hid the bar and the cards, and only something else keeps the overlay there.
    bare: bool,
}

#[derive(Clone, Deserialize)]
struct Hotkeys {
    deck: String,
    overlay: String,
    #[serde(rename = "move")]
    move_cards: String,
    map: String,
    desk: String,
    look: String,
    find: String,
    play: String,
    back: String,
    voice: String,
}

type Shared<'a> = State<'a, Mutex<Shell>>;

fn from_main(w: &WebviewWindow) -> Result<(), String> {
    if w.label() == "main" { Ok(()) } else { Err("Only the app window can do this.".into()) }
}

fn overlay_mode(s: &Shell) -> OverlayMode {
    let views = s.deck_open || s.map_open || s.desk_open || s.look_on || s.find_open;
    let game = if s.hidden_by_person && !views && !s.voice_on { None } else { s.front.as_ref().map(|(t, _)| t.clone()) };
    let (there, over_game) = (game.is_some(), game.as_ref().is_some_and(|t| !t.is_empty()));
    OverlayMode {
        deck: s.deck_open && there, moving: s.moving && there, map: s.map_open && there, desk: s.desk_open && there, look: s.look_on && over_game,
        find: s.find_open && there, voice: s.voice_on && over_game, bare: s.hidden_by_person && !views, game,
    }
}

/// Shows or hides the overlay and decides whether clicks pass through to the game.
fn refresh_overlay(app: &AppHandle) {
    let (mode, at, map_holds) = {
        let shell = app.state::<Mutex<Shell>>();
        let s = shell.lock().unwrap();
        (overlay_mode(&s), s.front.as_ref().map(|(_, r)| *r), s.map_holds)
    };
    overlay::place(app, at.filter(|_| mode.game.is_some()), mode.deck || mode.moving || mode.find || ((mode.map || mode.desk) && map_holds));
    // After the overlay, so that it stands above it. The big views need the room for themselves.
    guide::place(app, at.filter(|_| mode.game.is_some() && !mode.bare && !mode.deck && !mode.map), mode.find);
    if !mode.find {
        overlay::typing(app, false);
    }
    if !mode.voice {
        app.state::<say::Mouth>().hush();
    }
    let look = mode.look;
    let _ = app.emit_to(overlay::LABEL, "overlay-mode", mode);
    look::glance::set(app, look, |app| {
        app.state::<Mutex<Shell>>().lock().unwrap().look_on = false;
        refresh_overlay(app);
    });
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
        s.map_open = false;
        s.desk_open = false;
        s.look_on = false;
        s.find_open = false;
        s.map_holds = false;
    }
    refresh_overlay(&app);
}

/// A picture from the web, cut to the size it is shown at.
#[tauri::command]
async fn picture(app: AppHandle, url: String, width: u32, height: u32) -> Result<tauri::ipc::Response, String> {
    picture_of(store::dir(&app)?, url, width, height).await.map(tauri::ipc::Response::new)
}

async fn picture_of(dir: std::path::PathBuf, url: String, width: u32, height: u32) -> Result<Vec<u8>, String> {
    if let Some((game, name)) = url.strip_prefix("photo:").and_then(|p| p.split_once('/')) {
        let (game, name) = (game.to_string(), name.to_string());
        return picture::shrink(move || start::photo(&game, &name), width, height).await;
    }
    match url.strip_prefix("own:") {
        Some(name) => own::read(&dir, name),
        None => picture::get(&dir, &url, width, height).await,
    }
}

/// Keeps a picture the person chose, and gives the name to ask for it by.
#[tauri::command]
async fn own_picture(app: AppHandle, window: WebviewWindow, request: tauri::ipc::Request<'_>) -> Result<String, String> {
    from_main(&window)?;
    let tauri::ipc::InvokeBody::Raw(bytes) = request.body() else { return Err("That isn't a picture.".into()) };
    let (dir, bytes) = (store::dir(&app)?, bytes.clone());
    tauri::async_runtime::spawn_blocking(move || own::keep(&dir, &bytes)).await.map_err(|e| e.to_string())?
}

#[tauri::command]
fn own_picture_drop(app: AppHandle, window: WebviewWindow, name: String) -> Result<(), String> {
    from_main(&window)?;
    own::forget(&store::dir(&app)?, &name)
}

/// Saves a finished picture in Pictures\LODEST4R and says where. The name comes along in a header, written so that any letter fits.
#[tauri::command]
async fn save_image(app: AppHandle, window: WebviewWindow, request: tauri::ipc::Request<'_>) -> Result<String, String> {
    from_main(&window)?;
    let tauri::ipc::InvokeBody::Raw(bytes) = request.body() else { return Err("That isn't a picture.".into()) };
    let name = request.headers().get("name").and_then(|v| v.to_str().ok()).unwrap_or_default();
    let name = percent_encoding::percent_decode_str(name).decode_utf8_lossy().into_owned();
    let folder = app.path().picture_dir().map_err(|e| e.to_string())?.join("LODEST4R");
    let bytes = bytes.clone();
    tauri::async_runtime::spawn_blocking(move || own::hand_out(&folder, &name, &bytes)).await.map_err(|e| e.to_string())?.map(|n| format!(r"Pictures\LODEST4R\{n}"))
}

/// Puts a backup into Documents\LODEST4R and says where. It never writes over one that is there.
#[tauri::command]
async fn save_backup(app: AppHandle, window: WebviewWindow, text: String, name: String) -> Result<String, String> {
    from_main(&window)?;
    let folder = app.path().document_dir().map_err(|e| e.to_string())?.join("LODEST4R");
    tauri::async_runtime::spawn_blocking(move || own::write_new(&folder, &name, "json", text.as_bytes())).await.map_err(|e| e.to_string())?.map(|n| format!(r"Documents\LODEST4R\{n}"))
}

/// How large everything in the app window is. The overlay has a size of its own.
#[tauri::command]
fn zoom(window: WebviewWindow, share: f64) -> Result<(), String> {
    from_main(&window)?;
    window.set_zoom(if share.is_finite() { share.clamp(0.8, 1.4) } else { 1.0 }).map_err(|e| e.to_string())
}

#[tauri::command]
fn starts_along(window: WebviewWindow) -> Result<bool, String> {
    from_main(&window)?;
    Ok(along::is_on())
}

#[tauri::command]
fn start_along(window: WebviewWindow, on: bool) -> Result<(), String> {
    from_main(&window)?;
    along::set(on)
}

/// Only when the person presses the button for it.
#[tauri::command]
async fn wallpaper(app: AppHandle, window: WebviewWindow, request: tauri::ipc::Request<'_>) -> Result<(), String> {
    from_main(&window)?;
    let tauri::ipc::InvokeBody::Raw(bytes) = request.body() else { return Err("That isn't a picture.".into()) };
    let (dir, bytes) = (store::dir(&app)?, bytes.clone());
    tauri::async_runtime::spawn_blocking(move || own::wallpaper(&dir, &bytes)).await.map_err(|e| e.to_string())?
}

/// Only ever puts something on the clipboard. Nothing in LODEST4R reads it.
#[tauri::command]
async fn copy_text(text: String) -> Result<(), String> {
    hand::copy(&text)
}

#[tauri::command]
fn open_page(window: WebviewWindow, url: String) -> Result<(), String> {
    from_main(&window)?;
    hand::open(&url)
}

/// Takes the mouse from the game while it is on something of ours, or gives it back.
#[tauri::command]
fn overlay_hold(app: AppHandle, shell: Shared, on: bool) {
    let mode = {
        let mut s = shell.lock().unwrap();
        s.map_holds = on;
        overlay_mode(&s)
    };
    overlay::hold(&app, mode.deck || mode.moving || mode.find || ((mode.map || mode.desk) && on));
}

/// While the map layer or the desk is open, tells it where the mouse is, because it doesn't notice by itself while the game has the mouse.
fn watch_mouse(app: AppHandle) {
    let mut last = (i32::MIN, 0);
    loop {
        let over = {
            let shell = app.state::<Mutex<Shell>>();
            let s = shell.lock().unwrap();
            s.front.as_ref().filter(|_| s.map_open || s.desk_open).map(|(_, r)| *r)
        };
        let Some(r) = over else {
            last.0 = i32::MIN;
            std::thread::sleep(Duration::from_millis(150));
            continue;
        };
        if let Some(at) = overlay::mouse().filter(|at| *at != last) {
            last = at;
            let _ = app.emit_to(overlay::LABEL, "map-mouse", serde_json::json!({ "x": at.0 - r.x, "y": at.1 - r.y }));
        }
        std::thread::sleep(Duration::from_millis(15));
    }
}

#[tauri::command]
async fn kept(app: AppHandle, name: String, url: String, days: u64, form: Option<bool>) -> Result<tauri::ipc::Response, String> {
    kept::get(&store::dir(&app)?, &name, &url, days, form.unwrap_or(false)).await.map(tauri::ipc::Response::new)
}

/// The links to the pull history that a game left on this PC. Only for a game whose history the person switched on.
#[tauri::command]
async fn find_history(window: WebviewWindow, game: String, quick: Option<bool>) -> Result<String, String> {
    from_main(&window)?;
    tauri::async_runtime::spawn_blocking(move || trail::find(&game, quick.unwrap_or(false))).await.map_err(|e| e.to_string())?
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
fn set_titles(window: WebviewWindow, shell: Shared, titles: Vec<String>, on_desktop: bool) -> Result<(), String> {
    from_main(&window)?;
    let mut s = shell.lock().unwrap();
    s.titles = titles;
    s.on_desktop = on_desktop;
    Ok(())
}

#[tauri::command]
fn games_seen(window: WebviewWindow, shell: Shared) -> Result<Seen, String> {
    from_main(&window)?;
    Ok(shell.lock().unwrap().seen.clone())
}

/// Keeps all shortcuts and tries them once, to say which one another program already uses. With nothing they are let go, so that Settings can hear those keys.
#[tauri::command]
fn set_hotkeys(app: AppHandle, window: WebviewWindow, keys: Option<Hotkeys>) -> Result<(), String> {
    from_main(&window)?;
    let idle = {
        let shell = app.state::<Mutex<Shell>>();
        let mut s = shell.lock().unwrap();
        s.keys = keys;
        s.front.is_none()
    };
    let failed = hold_keys(&app, true);
    if idle {
        hold_keys(&app, false);
    }
    if failed.is_empty() { Ok(()) } else { Err(format!("Couldn't set {}. Another program may be using it.", failed.join(", "))) }
}

/// Takes the shortcuts from Windows, or gives them back. They are only held while the overlay has something to lie over, so every other program keeps its keys.
/// Only on the main thread. Gives the ones that another program has.
fn hold_keys(app: &AppHandle, on: bool) -> Vec<String> {
    let g = app.global_shortcut();
    let _ = g.unregister_all();
    let keys = app.state::<Mutex<Shell>>().lock().unwrap().keys.clone();
    let Some(keys) = keys.filter(|_| on) else { return Vec::new() };
    let mut failed = Vec::new();
    for (text, what) in [(keys.deck, 0u8), (keys.overlay, 1), (keys.move_cards, 2), (keys.map, 3), (keys.desk, 4), (keys.look, 5), (keys.find, 6), (keys.play, 7), (keys.back, 8), (keys.voice, 9)] {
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
                    if what == 7 || what == 8 {
                        drop(s);
                        return guide::tell(app, if what == 7 { "play" } else { "back" });
                    }
                    if !matches!(what, 1 | 5 | 9) {
                        s.look_on = false;
                    }
                    if !matches!(what, 1 | 6 | 9) {
                        s.find_open = false;
                    }
                    match what {
                        0 => {
                            s.deck_open = !s.deck_open;
                            s.moving = false;
                            s.map_open = false;
                            s.desk_open = false;
                        }
                        1 => s.hidden_by_person = !s.hidden_by_person,
                        3 => {
                            s.map_open = !s.map_open;
                            s.map_holds = false;
                            s.moving = false;
                            s.deck_open = false;
                            s.desk_open = false;
                        }
                        4 => {
                            s.desk_open = !s.desk_open;
                            s.map_holds = false;
                            s.moving = false;
                            s.deck_open = false;
                            s.map_open = false;
                        }
                        5 => {
                            s.look_on = !s.look_on;
                            s.moving = false;
                            s.map_open = false;
                            s.deck_open = false;
                        }
                        6 => {
                            s.find_open = !s.find_open;
                            s.moving = false;
                            s.map_open = false;
                            s.desk_open = false;
                            s.deck_open = false;
                        }
                        9 => s.voice_on = !s.voice_on,
                        _ => {
                            s.moving = !s.moving;
                            s.map_open = false;
                            s.desk_open = false;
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
    failed
}

// Logins can be made, used and forgotten. There is deliberately no command that gives one back.
#[tauri::command]
async fn login_open(app: AppHandle, window: WebviewWindow, browser: String, page: String) -> Result<(), String> {
    from_main(&window)?;
    let dir = store::dir(&app)?;
    login::open(&app, &dir, &browser, &page)
}

#[allow(clippy::too_many_arguments)]
#[tauri::command]
async fn login_look(
    app: AppHandle, window: WebviewWindow, browser: String, key: String, page: String, hosts: Vec<String>, open: Vec<String>, cookies: Vec<Vec<String>>,
) -> Result<login::Look, String> {
    from_main(&window)?;
    let dir = store::dir(&app)?;
    login::look(&app, &dir, (&browser, &key), &page, (hosts, open), cookies).await
}

#[tauri::command]
async fn login_close(app: AppHandle, window: WebviewWindow) -> Result<(), String> {
    from_main(&window)?;
    login::close(&app);
    Ok(())
}

#[tauri::command]
async fn login_ask(app: AppHandle, window: WebviewWindow, key: String, ask: login::Ask) -> Result<String, String> {
    from_main(&window)?;
    login::ask(&store::dir(&app)?, &key, ask).await
}

/// Signs in with what the person typed into a form of the app.
#[allow(clippy::too_many_arguments)]
#[tauri::command]
async fn login_typed(
    app: AppHandle, window: WebviewWindow, key: String, hosts: Vec<String>, open: Vec<String>, start: std::collections::HashMap<String, String>, typed: std::collections::HashMap<String, String>, ask: login::Ask,
) -> Result<String, String> {
    from_main(&window)?;
    login::sign_in(&store::dir(&app)?, &key, (hosts, open), start, typed, ask).await
}

/// Asks a website for a new login with the key the person's own was swapped for. The new ones wait beside the old ones until they were tried.
#[tauri::command]
async fn login_renew(app: AppHandle, window: WebviewWindow, key: String, ask: login::Ask, anew: login::Anew) -> Result<login::Renewed, String> {
    from_main(&window)?;
    login::renew(&store::dir(&app)?, &key, ask, anew).await
}

#[tauri::command]
async fn login_settle(app: AppHandle, window: WebviewWindow, slot: String, good: bool, first: bool) -> Result<bool, String> {
    from_main(&window)?;
    login::settle(&store::dir(&app)?, &slot, good, first).await
}

/// Shows the person the check with which a website finds out whether they are human.
#[tauri::command]
async fn login_prove(app: AppHandle, window: WebviewWindow, browser: String, puzzle: prove::Puzzle) -> Result<String, String> {
    from_main(&window)?;
    prove::prove(&app, &store::dir(&app)?, &browser, puzzle).await
}

#[tauri::command]
fn login_forget(app: AppHandle, window: WebviewWindow, key: String) -> Result<(), String> {
    from_main(&window)?;
    secrets::forget(&store::dir(&app)?, &key)
}

#[tauri::command]
async fn browser_forget(app: AppHandle, window: WebviewWindow, browser: String) -> Result<(), String> {
    from_main(&window)?;
    login::forget(&app, &store::dir(&app)?, &browser).await
}

/// One question to the LODEST4R server about the account. What goes there is locked already.
#[tauri::command]
async fn account_ask(window: WebviewWindow, path: String, body: String, headers: std::collections::BTreeMap<String, String>) -> Result<account::Said, String> {
    from_main(&window)?;
    account::ask(&path, body, &headers).await
}

/// Who is signed in to the account on this PC. With nothing, it is forgotten.
#[tauri::command]
fn account_keep(app: AppHandle, window: WebviewWindow, text: Option<String>) -> Result<(), String> {
    from_main(&window)?;
    account::keep(&store::dir(&app)?, text.as_deref())
}

#[tauri::command]
fn account_kept(app: AppHandle, window: WebviewWindow) -> Result<Option<String>, String> {
    from_main(&window)?;
    Ok(account::kept(&store::dir(&app)?))
}

#[tauri::command]
fn account_note(app: AppHandle, window: WebviewWindow, of: String, text: Option<String>) -> Result<(), String> {
    from_main(&window)?;
    account::note(&store::dir(&app)?, of, text)
}

#[tauri::command]
fn account_notes(app: AppHandle, window: WebviewWindow) -> Result<std::collections::BTreeMap<String, String>, String> {
    from_main(&window)?;
    Ok(account::notes(&store::dir(&app)?))
}

/// Takes the key for the game logins in the account. It can't be asked for again.
#[tauri::command]
fn account_key(app: AppHandle, window: WebviewWindow, key: String) -> Result<(), String> {
    from_main(&window)?;
    account::key(&store::dir(&app)?, &key)
}

/// A saved game login, locked for the account.
#[tauri::command]
fn account_shut(app: AppHandle, window: WebviewWindow, slot: String) -> Result<Option<account::Shut>, String> {
    from_main(&window)?;
    account::shut(&store::dir(&app)?, &slot)
}

/// Brings a game login from the account onto this PC.
#[tauri::command]
fn account_open(app: AppHandle, window: WebviewWindow, slot: String, text: String) -> Result<String, String> {
    from_main(&window)?;
    account::open(&store::dir(&app)?, &slot, &text)
}

/// Leaves a copy of a game login on the server. Only when the person switched that on.
#[tauri::command]
async fn account_give(app: AppHandle, window: WebviewWindow, slot: String, site: String, headers: std::collections::BTreeMap<String, String>) -> Result<account::Said, String> {
    from_main(&window)?;
    account::give(&store::dir(&app)?, &slot, &site, &headers).await
}

/// Asks a website that needs no login. No saved login is ever read for this.
#[tauri::command]
async fn open_ask(window: WebviewWindow, hosts: Vec<String>, ask: login::Ask) -> Result<String, String> {
    from_main(&window)?;
    login::ask_open(&hosts, ask).await
}

#[tauri::command]
async fn helper_start(app: AppHandle, window: WebviewWindow, helper: State<'_, helper::Shared>, name: String, quietly: bool) -> Result<(), String> {
    from_main(&window)?;
    helper::start(&helper, &store::dir(&app)?, &name, quietly)
}

#[tauri::command]
fn helper_look(window: WebviewWindow, helper: State<helper::Shared>, known: u64) -> Result<helper::Said, String> {
    from_main(&window)?;
    Ok(helper::look(&helper, known))
}

/// Waits for something that may take a while, such as the person's answer to Windows, without holding anything else up.
async fn aside<T: Send + 'static>(job: impl FnOnce() -> Result<T, String> + Send + 'static) -> Result<T, String> {
    tauri::async_runtime::spawn_blocking(job).await.map_err(|e| e.to_string())?
}

/// Fetches ahead of time what the helper needs to know about its game.
#[tauri::command]
async fn helper_ready(app: AppHandle, window: WebviewWindow, name: String) -> Result<(), String> {
    from_main(&window)?;
    let dir = store::dir(&app)?;
    aside(move || helper::ready(&dir, &name)).await
}

/// How the last listening to a game went.
#[tauri::command]
fn helper_last(app: AppHandle, window: WebviewWindow, name: String) -> Result<Option<serde_json::Value>, String> {
    from_main(&window)?;
    helper::last(&store::dir(&app)?, &name)
}

/// May the helper start without Windows asking? "yes", "no", or "old" after an update.
#[tauri::command]
async fn helper_permitted(window: WebviewWindow) -> Result<&'static str, String> {
    from_main(&window)?;
    aside(move || Ok(permit::state())).await
}

#[tauri::command]
async fn helper_permit(window: WebviewWindow, on: bool) -> Result<(), String> {
    from_main(&window)?;
    aside(move || if on { permit::allow() } else { permit::forget() }).await
}

/// The titles of the games whose windows are there right now.
#[tauri::command]
fn games_open(window: WebviewWindow, shell: Shared) -> Result<Vec<String>, String> {
    from_main(&window)?;
    Ok(shell.lock().unwrap().open.clone())
}

/// Where a game is on this PC, which version it is, and what would start it.
#[tauri::command]
async fn game_look(app: AppHandle, window: WebviewWindow, game: String) -> Result<start::Found, String> {
    from_main(&window)?;
    let dir = store::dir(&app)?;
    aside(move || start::look(&dir, &game)).await
}

/// Only when the person presses the button for it.
#[tauri::command]
async fn game_start(app: AppHandle, window: WebviewWindow, game: String, through: bool) -> Result<&'static str, String> {
    from_main(&window)?;
    let dir = store::dir(&app)?;
    aside(move || start::start(&dir, &game, through)).await
}

/// Takes back the permission to start games without Windows asking.
#[tauri::command]
async fn games_disallow(window: WebviewWindow) -> Result<(), String> {
    from_main(&window)?;
    aside(play::take_back).await
}

/// Turns on or off starting a game without its launcher. Off by default; only works for a game that checks its own launcher.
#[tauri::command]
async fn game_direct(app: AppHandle, window: WebviewWindow, game: String, on: bool) -> Result<(), String> {
    from_main(&window)?;
    let dir = store::dir(&app)?;
    aside(move || start::set_direct(&dir, &game, on)).await
}

/// The person picks the file in a window of Windows. The app itself can never name one.
#[tauri::command]
async fn game_choose(app: AppHandle, window: WebviewWindow, game: String) -> Result<bool, String> {
    from_main(&window)?;
    let dir = store::dir(&app)?;
    #[cfg(windows)]
    let owner = window.hwnd().map(|h| h.0 as isize).unwrap_or_default();
    #[cfg(not(windows))]
    let owner = 0;
    aside(move || start::choose(&dir, &game, owner)).await
}

#[tauri::command]
fn game_unchoose(app: AppHandle, window: WebviewWindow, game: String) -> Result<(), String> {
    from_main(&window)?;
    start::unchoose(&store::dir(&app)?, &game)
}

#[tauri::command]
async fn game_newest(window: WebviewWindow, game: String) -> Result<Option<start::Versions>, String> {
    from_main(&window)?;
    start::newest(&game).await
}

/// Names and times of the pictures the person took in a game. They are shown, never changed.
#[tauri::command]
async fn game_photos(window: WebviewWindow, game: String, since: u64) -> Result<Vec<start::Photo>, String> {
    from_main(&window)?;
    aside(move || Ok(start::photos(&game, since))).await
}

/// Puts one of them on the desktop.
#[tauri::command]
async fn photo_wallpaper(app: AppHandle, window: WebviewWindow, game: String, name: String) -> Result<(), String> {
    from_main(&window)?;
    let dir = store::dir(&app)?;
    aside(move || own::wallpaper(&dir, &picture::png(&start::photo(&game, &name)?).ok_or("That picture is damaged.")?)).await
}

/// The games that can be started from the tray, each by its name.
#[tauri::command]
fn set_tray(app: AppHandle, window: WebviewWindow, games: Vec<(String, String)>) -> Result<(), String> {
    from_main(&window)?;
    let menu = tray_menu(&app, &games).map_err(|e| e.to_string())?;
    app.tray_by_id(TRAY).ok_or("There is no tray icon.")?.set_menu(Some(menu)).map_err(|e| e.to_string())
}

const TRAY: &str = "tray";
/// Before a game's id in the tray's menu, so no game can take the place of another entry.
const START: &str = "start ";
fn tray_menu(app: &AppHandle, games: &[(String, String)]) -> tauri::Result<Menu<tauri::Wry>> {
    let menu = Menu::new(app)?;
    for (id, name) in games.iter().take(12) {
        menu.append(&MenuItem::with_id(app, format!("{START}{id}"), format!("Start {}", name.replace('&', "&&")), true, None::<&str>)?)?;
    }
    if !games.is_empty() {
        menu.append(&PredefinedMenuItem::separator(app)?)?;
    }
    menu.append(&MenuItem::with_id(app, "open", "Open LODEST4R", true, None::<&str>)?)?;
    menu.append(&MenuItem::with_id(app, "quit", "Quit", true, None::<&str>)?)?;
    Ok(menu)
}

#[tauri::command]
fn helper_stop(window: WebviewWindow, helper: State<helper::Shared>) -> Result<(), String> {
    from_main(&window)?;
    helper::stop(&helper);
    Ok(())
}

#[tauri::command]
fn link_set(app: AppHandle, window: WebviewWindow, link: State<Mutex<link::Link>>, on: bool, views: HashMap<String, String>, starts: HashMap<String, Vec<String>>) -> Result<(), String> {
    from_main(&window)?;
    let dir = store::dir(&app)?;
    link.lock().unwrap().set(on, dir, views, starts)
}

/// Opens or shuts the door for the person's phone, and says what the phone has to open.
#[tauri::command]
async fn phone_set(app: AppHandle, window: WebviewWindow, phone: State<'_, phone::Phone>, on: bool) -> Result<phone::Here, String> {
    from_main(&window)?;
    phone.set(&app, store::dir(&app)?, on)
}

/// A new code. Phones with the old one are shut out.
#[tauri::command]
async fn phone_renew(app: AppHandle, window: WebviewWindow, phone: State<'_, phone::Phone>) -> Result<phone::Here, String> {
    from_main(&window)?;
    phone.renew(&store::dir(&app)?)
}

#[tauri::command]
async fn phone_look(app: AppHandle, window: WebviewWindow, phone: State<'_, phone::Phone>) -> Result<phone::Here, String> {
    from_main(&window)?;
    phone.look(&store::dir(&app)?)
}

/// How things stand, for the phone.
#[tauri::command]
fn phone_tell(window: WebviewWindow, phone: State<phone::Phone>, text: String) -> Result<(), String> {
    from_main(&window)?;
    phone.tell(text);
    Ok(())
}

/// What a phone asked for was done, or `error` says why not.
#[tauri::command]
fn phone_done(window: WebviewWindow, phone: State<phone::Phone>, id: u64, error: String) -> Result<(), String> {
    from_main(&window)?;
    phone.done(id, error);
    Ok(())
}

fn show_main(app: &AppHandle) {
    if let Some(w) = app.get_webview_window("main") {
        let _ = w.unminimize();
        let _ = w.show();
        let _ = w.set_focus();
    }
}

/// Looks at which window is in front twice a second, and every second look whether a game's window came or went. Reads titles and position, nothing else.
fn watch_front(app: AppHandle) {
    let mut last = None;
    let mut turn = 0u32;
    loop {
        std::thread::sleep(Duration::from_millis(500));
        turn = turn.wrapping_add(1);
        let (titles, on_desktop) = {
            let shell = app.state::<Mutex<Shell>>();
            let s = shell.lock().unwrap();
            (s.titles.clone(), s.on_desktop)
        };
        if turn % 2 == 0 {
            let open: Vec<String> = titles.iter().filter(|t| front::is_open(t)).cloned().collect();
            let changed = {
                let shell = app.state::<Mutex<Shell>>();
                let mut s = shell.lock().unwrap();
                std::mem::replace(&mut s.open, open.clone()) != open
            };
            if changed {
                // The last game was closed, so whatever was open beside it goes too.
                if open.is_empty() && !on_desktop {
                    app.state::<Mutex<Shell>>().lock().unwrap().voice_on = false;
                    guide::guide_close(app.clone(), app.state());
                }
                let _ = app.emit_to("main", "games-open", open);
            }
        }
        let ahead = front::in_front();
        // While the person types into our own window over the game, the game still counts as the one in front.
        if last.is_some() && ahead.as_ref().is_some_and(|(t, _)| t == "LODEST4R overlay" || t == "LODEST4R guide") {
            continue;
        }
        let now = ahead.filter(|(t, _)| titles.contains(t)).or_else(|| if on_desktop { desktop(&app) } else { None });
        {
            let shell = app.state::<Mutex<Shell>>();
            let mut s = shell.lock().unwrap();
            let clock = std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map(|d| d.as_millis() as u64).unwrap_or_default();
            if s.seen.since == 0 {
                s.seen.since = clock;
            }
            if let Some((title, _)) = now.as_ref().filter(|(t, _)| !t.is_empty()) {
                s.seen.titles.insert(title.clone(), clock);
            }
        }
        if now == last {
            continue;
        }
        {
            let shell = app.state::<Mutex<Shell>>();
            let mut s = shell.lock().unwrap();
            s.front = now.clone();
            if s.front.is_none() {
                s.deck_open = false;
                s.moving = false;
                s.find_open = false;
                // The map and the desk stay open, so they are still there after a look at another window.
                s.map_holds = false;
            }
        }
        if now.is_some() != last.is_some() {
            let handle = app.clone();
            let _ = app.run_on_main_thread(move || {
                // What counts is what is in front by the time this runs.
                let on = handle.state::<Mutex<Shell>>().lock().unwrap().front.is_some();
                hold_keys(&handle, on);
            });
        }
        refresh_overlay(&app);
        app.state::<phone::Phone>().front(now.as_ref().map(|(t, _)| t.clone()));
        let _ = app.emit_to("main", "game-in-front", now.as_ref().map(|(t, _)| t.clone()));
        last = now;
    }
}

/// The main screen without the taskbar.
fn desktop(app: &AppHandle) -> Option<(String, front::Rect)> {
    let m = app.primary_monitor().ok()??;
    let a = m.work_area();
    Some((String::new(), front::Rect { x: a.position.x, y: a.position.y, width: a.size.width, height: a.size.height }))
}

fn main() {
    // Started by itself to listen: no window, no tray, and gone as soon as listening ends.
    let args: Vec<String> = std::env::args().skip(1).collect();
    if args.first().is_some_and(|a| a == "hear") {
        std::process::exit(lodest4r_ears::run(&args[1..], permit::EARS));
    }
    if args.first().is_some_and(|a| a == "play") {
        std::process::exit(play::run(&args[1..]));
    }
    // Started again with Windows' yes, only to start one game that needs those rights, without its launcher.
    // The settings folder rode along as hex, since this elevated copy starts before it would otherwise be known.
    if let ["direct", id, where_] = args.iter().map(String::as_str).collect::<Vec<_>>()[..] {
        let dir = start::from_hex(where_).map(|b| std::path::PathBuf::from(String::from_utf8_lossy(&b).into_owned()));
        std::process::exit(match dir {
            Some(dir) if start::direct(&dir, id, false).is_ok() => 0,
            _ => 1,
        });
    }
    tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, _, _| show_main(app)))
        .plugin(tauri_plugin_global_shortcut::Builder::new().build())
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .manage(Mutex::new(Shell::default()))
        .manage(look::Looking::default())
        .manage(helper::Shared::default())
        .manage(Mutex::new(link::Link::default()))
        .manage(phone::Phone::default())
        .manage(guide::Guide::default())
        .manage(say::Mouth::default())
        .manage(Mutex::new(update::Updating::default()))
        .invoke_handler(tauri::generate_handler![
            load_state, save_state, set_titles, set_hotkeys, games_seen, overlay_mode_now, overlay_done, overlay_hold, kept, picture, own_picture, own_picture_drop, save_image, save_backup, zoom, starts_along, start_along, wallpaper, copy_text, open_page, find_history,
            look::look_map, look::look_follow, look::look_collect, look::glance::look_piece, look::story::look_story, look::story::look_words, look::top::look_top,
            guide::guide_open, guide::guide_place, guide::guide_do, guide::guide_close, guide::guide_forget, guide::overlay_type, say::say, say::hush, say::voices, say::story_keep, say::story_read, say::story_drop,
            login_open, login_look, login_close, login_ask, login_typed, login_renew, login_settle, login_prove, login_forget, browser_forget,
            remind::remind, open_ask, helper_start, helper_look, helper_stop, helper_ready, helper_last, helper_permitted, helper_permit, games_open, link_set, phone_set, phone_renew, phone_look, phone_tell, phone_done,
            account_ask, account_keep, account_kept, account_note, account_notes, account_key, account_shut, account_open, account_give,
            game_look, game_start, games_disallow, game_direct, game_choose, game_unchoose, game_newest, game_photos, photo_wallpaper, set_tray,
            update::update_look, update::update_go, update::update_was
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
            // Started by Windows, it waits in the tray. The window is made hidden, so it never flashes up.
            let updated = update::begin(app.handle(), &store::dir(app.handle())?);
            if updated || !along::quietly() {
                if let Some(w) = app.get_webview_window("main") {
                    w.show()?;
                }
            }
            login::sweep(&store::dir(app.handle())?);
            let over = WebviewWindowBuilder::new(app, overlay::LABEL, WebviewUrl::App("overlay.html".into()))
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
                .build()?;
            overlay::prepare(&over);

            TrayIconBuilder::with_id(TRAY)
                .icon(app.default_window_icon().expect("the app has an icon").clone())
                .tooltip("LODEST4R")
                .menu(&tray_menu(app.handle(), &[])?)
                .on_menu_event(|app, e| match e.id().as_ref() {
                    "open" => show_main(app),
                    "quit" => app.exit(0),
                    id => {
                        // The app knows whether it has to listen first, so it does the starting.
                        if let Some(game) = id.strip_prefix(START) {
                            let _ = app.emit_to("main", "tray-start", game);
                        }
                    }
                })
                .build(app)?;

            let handle = app.handle().clone();
            let mouse = handle.clone();
            std::thread::spawn(move || watch_front(handle));
            std::thread::spawn(move || watch_mouse(mouse));
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("LODEST4R could not start");
}
