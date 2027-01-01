//! A small window over the game with an ordinary website in it: the video or the page about something the person looked up.
//! It has a browser folder of its own, so no website in it ever sees a login of LODEST4R, and it can't call anything of ours.

use std::sync::{atomic::{AtomicBool, AtomicU64, Ordering::Relaxed}, Mutex};
use std::time::Duration;

use serde::{Deserialize, Serialize};
use tauri::{webview::NewWindowResponse, AppHandle, Emitter, Manager, State, Url, WebviewUrl, WebviewWindow, WebviewWindowBuilder};

use crate::{front::Rect, overlay, refresh_overlay, store, Shell};

pub const LABEL: &str = "guide";

/// Where it stands, as shares of the game's window.
#[derive(Deserialize, Clone, Copy, PartialEq, Debug)]
pub struct Place { x: f64, y: f64, width: f64, height: f64 }

#[derive(Default)]
pub struct Guide {
    at: Mutex<Option<Place>>,
    /// How solid it is while the game has the mouse, in percent.
    solid: Mutex<u8>,
    /// Goes up with every page that is opened, which ends the looking at the one before.
    turn: AtomicU64,
    /// There is a video on the page, so while the game is played only as much room is taken as it fills.
    video: AtomicBool,
}

/// What the page says about itself. All of it comes from a website, so it is only ever shown as text.
#[derive(Serialize, Deserialize, Clone, Default, PartialEq)]
struct Now {
    #[serde(default)] title: String,
    #[serde(default)] url: String,
    /// Seconds into the video, and how long it is. Nothing for a page without one.
    #[serde(default)] at: Option<f64>,
    #[serde(default)] long: Option<f64>,
    #[serde(default)] plays: bool,
}

/// Lets the shortcuts reach the page's own video, and shows the video alone while the game is played.
const HELP: &str = include_str!("guide.js");

fn address(url: &str) -> Result<Url, String> {
    Url::parse(url).ok().filter(|u| u.scheme() == "https" && u.username().is_empty() && u.password().is_none() && u.host_str().is_some_and(|h| h.contains('.') && !h.ends_with(".localhost"))).ok_or("Only ordinary websites can be opened.".into())
}

fn sound(p: Place) -> bool {
    [p.x, p.y, p.width, p.height].iter().all(|n| n.is_finite()) && p.width > 0.05 && p.height > 0.05 && p.width <= 1.0 && p.height <= 1.0
}

/// The dots on the screen it takes up, kept inside the game's window.
fn dots(r: Rect, p: Place, video: bool) -> Rect {
    let (w, h) = (f64::from(r.width), f64::from(r.height));
    let width = (p.width * w).round();
    let height = if video { (p.height * h).min(width * 9.0 / 16.0) } else { p.height * h }.round();
    Rect { x: r.x + (p.x * w).clamp(0.0, w - width) as i32, y: r.y + (p.y * h).clamp(0.0, h - height) as i32, width: width as u32, height: height as u32 }
}

pub fn is_open(app: &AppHandle) -> bool {
    app.get_webview_window(LABEL).is_some()
}

/// Puts it over the game, or away. `free` means that the mouse belongs to it and not to the game.
pub fn place(app: &AppHandle, over: Option<Rect>, free: bool) {
    let Some(w) = app.get_webview_window(LABEL) else { return };
    let g = app.state::<Guide>();
    let at = *g.at.lock().unwrap();
    let solid = if free { 100 } else { *g.solid.lock().unwrap() };
    let at = over.zip(at).map(|(r, p)| dots(r, p, !free && g.video.load(Relaxed)));
    let _ = w.eval(format!("window.__guide?.alone({})", !free));
    if at.is_none() {
        let _ = w.eval("window.__guide?.pause()");
    }
    let _ = app.run_on_main_thread(move || overlay::place_guide(&w, at, free, solid));
}

/// Shows a website. `from` is the second to begin a video at.
#[tauri::command]
pub async fn guide_open(app: AppHandle, guide: State<'_, Guide>, url: String, from: Option<f64>, at: Place, solid: u8) -> Result<(), String> {
    let url = address(&url)?;
    if !sound(at) {
        return Err("The window can't stand there.".into());
    }
    *guide.at.lock().unwrap() = Some(at);
    *guide.solid.lock().unwrap() = solid.clamp(20, 100);
    let me = guide.turn.fetch_add(1, Relaxed) + 1;
    let w = match app.get_webview_window(LABEL) {
        Some(w) => {
            w.navigate(url).map_err(|e| e.to_string())?;
            w
        }
        None => {
            let handle = app.clone();
            let w = WebviewWindowBuilder::new(&app, LABEL, WebviewUrl::External(url))
                .title("LODEST4R guide")
                .decorations(false).shadow(false).resizable(false).always_on_top(true).skip_taskbar(true).focused(false).visible(false)
                .data_directory(store::dir(&app)?.join("guide"))
                .initialization_script(HELP)
                // Only the web, never a file or another program.
                .on_navigation(|u| u.scheme() == "https" || u.as_str() == "about:blank")
                .on_download(|_, _| false)
                // What would open a second window opens in this one.
                .on_new_window(move |u, _| {
                    if let (Ok(u), Some(w)) = (address(u.as_str()), handle.get_webview_window(LABEL)) {
                        let _ = w.navigate(u);
                    }
                    NewWindowResponse::Deny
                })
                .build()
                .map_err(|e| format!("The window couldn't open. {e}"))?;
            let ready = w.clone();
            let _ = app.run_on_main_thread(move || overlay::prepare_guide(&ready));
            w
        }
    };
    refresh_overlay(&app);
    std::thread::spawn(move || watch(&app, &w, me, from.filter(|s| s.is_finite() && *s > 1.0)));
    Ok(())
}

/// Asks the page about its video now and then, for as long as it is open.
fn watch(app: &AppHandle, w: &WebviewWindow, me: u64, mut from: Option<f64>) {
    let mut last = Now::default();
    let mut misses = 0;
    loop {
        std::thread::sleep(Duration::from_millis(1000));
        if app.state::<Guide>().turn.load(Relaxed) != me || !is_open(app) {
            return;
        }
        let (tx, rx) = std::sync::mpsc::channel();
        if w.eval_with_callback("JSON.stringify(window.__guide?.now() ?? null)", move |said| { let _ = tx.send(said); }).is_err() {
            return;
        }
        let Some(now) = rx.recv_timeout(Duration::from_secs(4)).ok().and_then(|s| told(&s)) else {
            misses += 1;
            if misses > 60 { return }
            continue;
        };
        misses = 0;
        if let Some(s) = from.filter(|_| now.long.is_some_and(|l| l > 1.0)) {
            from = None;
            let _ = w.eval(format!("window.__guide?.begin({s})"));
        }
        let video = now.long.is_some();
        if app.state::<Guide>().video.swap(video, Relaxed) != video {
            refresh_overlay(app);
        }
        if now != last {
            let _ = app.emit_to(overlay::LABEL, "guide-now", now.clone());
            last = now;
        }
    }
}

/// The answer comes as text within text. Nothing in it is trusted further than being shown.
fn told(said: &str) -> Option<Now> {
    let inner: String = serde_json::from_str(said).ok()?;
    let mut n: Option<Now> = serde_json::from_str(&inner).ok()?;
    if let Some(n) = &mut n {
        n.title = n.title.chars().take(200).collect();
        if n.url.len() > 2000 || address(&n.url).is_err() {
            n.url.clear();
        }
    }
    n
}

#[tauri::command]
pub fn guide_place(app: AppHandle, guide: State<Guide>, at: Place, solid: u8) {
    if sound(at) {
        *guide.at.lock().unwrap() = Some(at);
        *guide.solid.lock().unwrap() = solid.clamp(20, 100);
        refresh_overlay(&app);
    }
}

/// What a button or a shortcut asks of the page.
pub fn tell(app: &AppHandle, what: &str) {
    let Some(w) = app.get_webview_window(LABEL) else { return };
    let _ = match what {
        "play" => w.eval("window.__guide?.toggle()"),
        "back" => w.eval("window.__guide?.step(-1)"),
        "on" => w.eval("window.__guide?.step(1)"),
        "before" => w.eval("history.back()"),
        _ => Ok(()),
    };
}

#[tauri::command]
pub fn guide_do(app: AppHandle, what: String) {
    tell(&app, &what);
}

#[tauri::command]
pub fn guide_close(app: AppHandle, guide: State<Guide>) {
    guide.turn.fetch_add(1, Relaxed);
    if let Some(w) = app.get_webview_window(LABEL) {
        let _ = w.destroy();
    }
    let _ = app.emit_to(overlay::LABEL, "guide-now", serde_json::Value::Null);
}

/// Forgets every website that was open there: cookies, sign-ins, answers to questions.
#[tauri::command]
pub async fn guide_forget(app: AppHandle, guide: State<'_, Guide>) -> Result<(), String> {
    guide_close(app.clone(), guide);
    let dir = store::dir(&app)?.join("guide");
    // The browser needs a moment to let go of its files.
    for _ in 0..20 {
        if !dir.exists() || std::fs::remove_dir_all(&dir).is_ok() {
            return Ok(());
        }
        tokio::time::sleep(Duration::from_millis(300)).await;
    }
    Err("Some of its files are still in use. Close LODEST4R, start it again and try once more.".into())
}

/// The person wants to type into our window over the game. It only happens when they press a field there.
#[tauri::command]
pub fn overlay_type(app: AppHandle, on: bool) {
    let shell = app.state::<Mutex<Shell>>();
    if on && !shell.lock().unwrap().find_open {
        return;
    }
    overlay::typing(&app, on);
    // The small window comes back above the overlay.
    refresh_overlay(&app);
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn stays_inside_the_game() {
        let r = Rect { x: 100, y: 50, width: 1920, height: 1080 };
        assert_eq!(dots(r, Place { x: 0.9, y: 0.9, width: 0.25, height: 0.25 }, false), Rect { x: 100 + 1440, y: 50 + 810, width: 480, height: 270 });
        assert_eq!(dots(r, Place { x: 0.0, y: 0.0, width: 0.5, height: 0.9 }, true).height, 540);
        assert!(!sound(Place { x: 0.0, y: 0.0, width: 0.0, height: 0.5 }) && !sound(Place { x: f64::NAN, y: 0.0, width: 0.5, height: 0.5 }));
    }

    #[test]
    fn opens_the_web_and_nothing_else() {
        assert!(address("https://example.com/watch?v=1&t=5s").is_ok());
        for bad in ["http://example.com", "file:///C:/x", "https://ipc.localhost/", "https://tauri.localhost/", "https://localhost/", "javascript:alert(1)", "https://a:b@example.com"] {
            assert!(address(bad).is_err(), "{bad}");
        }
    }

    #[test]
    fn takes_only_text_and_numbers_from_a_page() {
        let n = told(r#""{\"title\":\"A\",\"url\":\"https://example.com/a\",\"at\":3.5,\"long\":60,\"plays\":true}""#).unwrap();
        assert_eq!((n.title.as_str(), n.url.as_str(), n.at, n.plays), ("A", "https://example.com/a", Some(3.5), true));
        assert!(told("null").is_none() && told(r#""null""#).is_none() && told(r#""{\"at\":\"x\"}""#).is_none());
        assert_eq!(told(r#""{\"url\":\"javascript:1\"}""#).unwrap().url, "");
    }
}
