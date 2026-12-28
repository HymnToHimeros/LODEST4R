//! Extras that look at the screen. Everything that does so is in this folder, and nothing here runs until it is switched on.
//! It looks at the picture on the screen, only while a game is in front, and never at the game's program.

mod find;
mod screen;

use std::{
    sync::{atomic::{AtomicU64, Ordering::Relaxed}, Arc, Mutex},
    time::{Duration, Instant},
};

use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Emitter, Manager, State};

use crate::{front::Rect, kept, overlay, store, Shell};
use find::{Gray, Lay, Map};

#[derive(Default)]
pub struct Looking {
    map: Mutex<Option<(String, Arc<Map>)>>,
    /// Goes up whenever an extra is started or stopped, which ends the one before.
    follow: AtomicU64,
    collect: AtomicU64,
}

#[derive(Deserialize)]
pub struct Square { column: usize, row: usize, name: String, url: String }

#[derive(Deserialize)]
pub struct Whole { id: String, squares: Vec<Square>, tile: usize, width: usize, height: usize, unit: f32, x: f32, y: f32 }

/// A box as shares of the screen's width and height.
#[derive(Deserialize, Clone, Copy)]
pub struct Part { left: f32, top: f32, right: f32, bottom: f32 }

#[derive(Serialize, Clone)]
struct Follows { lay: Option<Lay>, /** Looking everywhere, which takes a few seconds. */ lost: bool }

#[derive(Serialize, Clone)]
struct Opened { word: String, x: f32, y: f32 }

/// The small round map in a corner. Everything as a share of the screen's height, because that is how games size it.
#[derive(Deserialize, Clone, Copy)]
pub struct Small { x: f32, y: f32, radius: f32, /** Dots per map unit. */ scale: f32 }

#[derive(Deserialize)]
pub struct Signs {
    /// Words that appear while something can be opened.
    words: Vec<String>,
    /// Any of these appears once it really was opened.
    proof: Vec<String>,
    /// Where the first ones appear.
    part: Part,
    small: Small,
}

fn front(app: &AppHandle) -> Option<Rect> {
    let shell = app.state::<Mutex<Shell>>();
    let s = shell.lock().unwrap();
    s.front.as_ref().filter(|(title, _)| !title.is_empty()).map(|(_, r)| *r)
}

/// Keeps our own pins and cards out of the pictures, so the app never mistakes them for the game.
fn unseen(app: &AppHandle) {
    let l = app.state::<Looking>();
    let on = l.follow.load(Relaxed) % 2 == 1 || l.collect.load(Relaxed) % 2 == 1;
    overlay::unseen(app, on);
}

/// Odd means running. Gives the new number.
fn turn(n: &AtomicU64, on: bool) -> u64 {
    let was = n.load(Relaxed);
    let new = was + if (was % 2 == 1) == on { 2 } else { 1 };
    n.store(new, Relaxed);
    new
}

/// Puts the map picture together from its squares. Fetched once, then kept on the PC.
#[tauri::command]
pub async fn look_map(app: AppHandle, looking: State<'_, Looking>, whole: Whole) -> Result<(), String> {
    if looking.map.lock().unwrap().as_ref().is_some_and(|(id, _)| *id == whole.id) {
        return Ok(());
    }
    if whole.width * whole.height > 60_000_000 || whole.tile == 0 {
        return Err("That map is too big.".into());
    }
    let dir = store::dir(&app)?;
    let mut jobs = tokio::task::JoinSet::new();
    for s in whole.squares {
        let dir = dir.clone();
        jobs.spawn(async move { (s.column, s.row, kept::get(&dir, &s.name, &s.url, 365).await) });
    }
    let mut g = Gray { w: whole.width, h: whole.height, px: vec![0.0; whole.width * whole.height] };
    while let Some(done) = jobs.join_next().await {
        let (column, row, bytes) = done.map_err(|e| e.to_string())?;
        let picture = image::load_from_memory(&bytes?).map_err(|_| "A piece of the map picture is damaged.".to_string())?.to_luma_alpha8();
        for (x, y, p) in picture.enumerate_pixels() {
            let (x, y) = (column * whole.tile + x as usize, row * whole.tile + y as usize);
            if x < g.w && y < g.h {
                g.px[y * g.w + x] = f32::from(p[0]) * f32::from(p[1]) / 255.0;
            }
        }
    }
    let map = tauri::async_runtime::spawn_blocking(move || Map::new(g, whole.unit, whole.x, whole.y)).await.map_err(|e| e.to_string())?;
    *looking.map.lock().unwrap() = Some((whole.id, Arc::new(map)));
    Ok(())
}

fn map_of(app: &AppHandle) -> Option<Arc<Map>> {
    app.state::<Looking>().map.lock().unwrap().as_ref().map(|(_, m)| m.clone())
}

/// Keeps the pins on the game's map while it is dragged and zoomed. Only while the map layer is open.
#[tauri::command]
pub fn look_follow(app: AppHandle, on: bool, was: Option<Lay>, part: Part, smallest: f32, largest: f32) {
    let me = turn(&app.state::<Looking>().follow, on);
    unseen(&app);
    if !on {
        return;
    }
    std::thread::spawn(move || {
        let shows = move |x: f32, y: f32| x > part.left && x < part.right && y > part.top && y < part.bottom;
        let mut last = was;
        let (mut still, mut missed) = (0u32, 0u32);
        let mut wait = Duration::ZERO;
        loop {
            std::thread::sleep(wait);
            if app.state::<Looking>().follow.load(Relaxed) != me {
                return;
            }
            wait = Duration::from_millis(400);
            let (Some(map), Some(r)) = (map_of(&app), front(&app)) else { continue };
            let Some(g) = screen::take(r).map(|p| p.gray()) else { continue };
            let good = |f: &find::Found| f.score > 0.3;
            let found = last.and_then(|l| {
                map.near(&g, &shows, l, &[1.0], 0.5).filter(good).or_else(|| map.near(&g, &shows, l, &[0.8, 0.86, 0.93, 1.07, 1.15, 1.25], 0.4).filter(good))
            });
            if let Some(f) = found {
                let l = last.unwrap_or(f.lay);
                // What the four corners of the screen would move by.
                let moved = [0.0, r.width as f32].iter().flat_map(|x| [0.0, r.height as f32].map(|y| (((x - l.x) / l.s * f.lay.s + f.lay.x - x).abs()).max(((y - l.y) / l.s * f.lay.s + f.lay.y - y).abs()))).fold(0.0, f32::max);
                missed = 0;
                still = if moved < 1.5 { still + 1 } else { 0 };
                if moved >= 1.5 || last == was {
                    last = Some(f.lay);
                    let _ = app.emit_to(overlay::LABEL, "map-follows", Follows { lay: last, lost: false });
                }
                wait = Duration::from_millis(if still > 12 { 200 } else { 25 });
                continue;
            }
            // A closing animation or a menu is no reason to search the whole map at once.
            missed += 1;
            if last.is_some() && missed < 4 {
                wait = Duration::from_millis(120);
                continue;
            }
            let _ = app.emit_to(overlay::LABEL, "map-follows", Follows { lay: None, lost: true });
            let h = r.height as f32;
            if let Some(f) = map.search(&g, &shows, smallest * h, largest * h).filter(find::Found::sure) {
                last = Some(f.lay);
                missed = 0;
                // The person may have moved the map during the search, so this is checked again at once.
                let _ = app.emit_to(overlay::LABEL, "map-follows", Follows { lay: last, lost: false });
                wait = Duration::ZERO;
            } else {
                last = None;
                wait = Duration::from_secs(3);
            }
        }
    });
}

fn plain(s: &str) -> String {
    // A text reader mixes these up in game lettering.
    s.to_lowercase().chars().filter(|c| c.is_alphanumeric()).map(|c| match c { '0' => 'o', '1' | '|' | 'i' => 'l', '5' => 's', c => c }).collect()
}

/// Notices when a chest is opened, and says which kind and where. Reads one small part of the screen until one is near.
#[tauri::command]
pub fn look_collect(app: AppHandle, on: bool, signs: Option<Signs>) {
    let me = turn(&app.state::<Looking>().collect, on);
    unseen(&app);
    let (true, Some(signs)) = (on, signs) else { return };
    std::thread::spawn(move || {
        let words: Vec<(String, String)> = signs.words.iter().map(|w| (plain(w), w.clone())).collect();
        let proof: Vec<String> = signs.proof.iter().map(|w| plain(w)).collect();
        let mut near: Option<(String, Instant)> = None;
        let mut place: Option<(f32, f32)> = None;
        let mut before = None;
        let mut asked = Instant::now();
        loop {
            std::thread::sleep(Duration::from_millis(if near.is_some() { 350 } else { 700 }));
            if app.state::<Looking>().collect.load(Relaxed) != me {
                return;
            }
            let Some(r) = front(&app) else { near = None; continue };
            let read = |p: Part| {
                let part = Rect { x: r.x + (p.left * r.width as f32) as i32, y: r.y + (p.top * r.height as f32) as i32, width: ((p.right - p.left) * r.width as f32) as u32, height: ((p.bottom - p.top) * r.height as f32) as u32 };
                screen::take(part).map(|p| screen::words(&p))
            };
            let seen = match read(signs.part) {
                Some(Ok(t)) => plain(&t),
                Some(Err(e)) => {
                    let _ = app.emit_to(overlay::LABEL, "map-trouble", e);
                    return;
                }
                None => continue,
            };
            if let Some((_, word)) = words.iter().find(|(w, _)| seen.contains(w.as_str())) {
                // Where the person stands is looked up once per chest, while they are next to it. If that fails, now and then again.
                let new = near.as_ref().is_none_or(|(w, _)| w != word);
                if new || (place.is_none() && asked.elapsed() > Duration::from_secs(2)) {
                    place = stand(&app, r, signs.small, before);
                    before = place.or(before);
                    asked = Instant::now();
                }
                near = Some((word.clone(), Instant::now()));
                continue;
            }
            let Some((word, at)) = near.clone() else { continue };
            // Walking away also makes the word go. Only the reward proves that it was opened.
            if read(Part { left: 0.0, top: 0.15, right: 1.0, bottom: 0.9 }).is_some_and(|t| t.is_ok_and(|t| { let t = plain(&t); proof.iter().any(|w| t.contains(w.as_str())) })) {
                if let Some((x, y)) = place {
                    let _ = app.emit_to(overlay::LABEL, "map-opened", Opened { word, x, y });
                }
                near = None;
            } else if at.elapsed() > Duration::from_secs(6) {
                near = None;
            }
        }
    });
}

/// Where the person stands, read from the small map in the corner.
fn stand(app: &AppHandle, r: Rect, small: Small, was: Option<(f32, f32)>) -> Option<(f32, f32)> {
    let map = map_of(app)?;
    let h = r.height as f32;
    let half = small.radius * h;
    let g = screen::take(Rect { x: r.x + (small.x * h - half) as i32, y: r.y + (small.y * h - half) as i32, width: (2.0 * half) as u32, height: (2.0 * half) as u32 })?.gray();
    map.stand(&g, small.scale * h, was)
}
