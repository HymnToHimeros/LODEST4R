//! Extras that look at the screen. Everything that does so is in this folder, and nothing here runs until it is switched on.
//! It looks at the picture on the screen, only while a game is in front, and never at the game's program.

mod drag;
mod find;
pub mod glance;
mod screen;
pub mod story;
pub mod top;

use std::{
    sync::{atomic::{AtomicU64, Ordering::Relaxed}, Arc, Mutex},
    time::{Duration, Instant},
};

use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Emitter, Manager, State};

use crate::{front::Rect, kept, overlay, store, Shell};
use drag::Drag;
use find::{Gray, Lay, Map};

#[derive(Default)]
pub struct Looking {
    map: Mutex<Option<(String, Arc<Map>)>>,
    /// Goes up whenever an extra is started or stopped, which ends the one before.
    follow: AtomicU64,
    collect: AtomicU64,
    glance: AtomicU64,
    story: AtomicU64,
    /// While all of the window is read once.
    once: AtomicU64,
    /// Looks for the stamina at the top. Our own bar may be in that picture: it only ever says what is known already.
    top: AtomicU64,
    /// Where the overlay found the piece of gear.
    piece: Mutex<Option<glance::Spot>>,
}

#[derive(Deserialize)]
pub struct Square { column: usize, row: usize, name: String, url: String }

#[derive(Deserialize)]
pub struct Whole { id: String, squares: Vec<Square>, tile: usize, width: usize, height: usize, unit: f32, x: f32, y: f32 }

/// A box as shares of the screen's width and height.
#[derive(Deserialize, Clone, Copy)]
pub struct Part { left: f32, top: f32, right: f32, bottom: f32 }

#[derive(Serialize, Clone)]
struct Follows { lay: Option<Lay>, /** "on", "looking" or "waiting". */ how: &'static str }

#[derive(Serialize, Clone)]
struct Step { word: String, /** "beside", "left" or "nowhere". */ step: &'static str }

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
    let on = [&l.follow, &l.collect, &l.glance, &l.story, &l.once].iter().any(|n| n.load(Relaxed) % 2 == 1);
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
        jobs.spawn(async move { (s.column, s.row, kept::get(&dir, &s.name, &s.url, 365, false).await) });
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

/// How different two small pictures are, 0 to 255.
fn apart(a: &Gray, b: &Gray) -> f32 {
    a.px.iter().zip(&b.px).map(|(a, b)| (a - b).abs()).sum::<f32>() / a.px.len().max(1) as f32
}

/// The middle of the screen is enough to keep up, and much quicker to look at than all of it.
fn middle(r: Rect, share: f32) -> (Rect, f32, f32) {
    let (width, height) = ((r.width as f32 * share) as u32, (r.height as f32 * share) as u32);
    let (dx, dy) = ((r.width - width) as i32 / 2, (r.height - height) as i32 / 2);
    (Rect { x: r.x + dx, y: r.y + dy, width, height }, dx as f32, dy as f32)
}

/// Small enough to look at all the time.
fn piece_of(r: Rect) -> Rect {
    let (width, height) = (r.width.min(260), r.height.min(180));
    Rect { x: r.x + (r.width - width) as i32 / 2, y: r.y + (r.height - height) as i32 / 2, width, height }
}

/// Between two pictures while the map moves.
const BUSY: Duration = Duration::from_millis(25);

/// Keeps the pins on the game's map while it is dragged and zoomed. Only while the map layer is open.
#[tauri::command]
pub fn look_follow(app: AppHandle, on: bool, was: Option<Lay>, part: Part, smallest: f32, largest: f32) {
    let me = turn(&app.state::<Looking>().follow, on);
    unseen(&app);
    if !on {
        return;
    }
    let drag = Arc::new(Mutex::new(Drag::default()));
    let start = Instant::now();
    let clock = move || start.elapsed().as_secs_f64() * 1000.0;
    // The pins follow the mouse by themselves. This only adds a few numbers, so it can be quick.
    let (app2, drag2) = (app.clone(), drag.clone());
    std::thread::spawn(move || {
        let mut told: Option<Lay> = None;
        while app2.state::<Looking>().follow.load(Relaxed) == me {
            let now = {
                let mut d = drag2.lock().unwrap();
                if let Some(at) = overlay::mouse() {
                    d.pull(clock(), at, overlay::pulling());
                }
                d.now(clock())
            };
            if now != told {
                told = now;
                if now.is_some() {
                    let _ = app2.emit_to(overlay::LABEL, "map-follows", Follows { lay: now, how: "on" });
                }
            }
            std::thread::sleep(Duration::from_millis(if now.is_some() { 8 } else { 60 }));
        }
    });
    std::thread::spawn(move || {
        screen::step_back();
        let shows = move |x: f32, y: f32| x > part.left && x < part.right && y > part.top && y < part.bottom;
        let all = |_: f32, _: f32| true;
        let stopped = || app.state::<Looking>().follow.load(Relaxed) != me;
        let mut said = "";
        let mut tell = |how: &'static str| {
            if how != said {
                said = how;
                // Where it is comes from the mouse's side.
                if how != "on" {
                    let _ = app.emit_to(overlay::LABEL, "map-follows", Follows { lay: None, how });
                }
            }
        };
        let mut last = was;
        let mut size = was.map(|l| l.s);
        // Some places have too little in the small part. Then a larger one is taken until the map is zoomed.
        let mut wide: Option<f32> = None;
        let (mut still, mut missed) = (0u32, 0u32);
        // The middle of the screen when the map was last found there without having moved.
        let mut same: Option<(Gray, Instant)> = None;
        // The last picture in which no map was found, and when that was.
        let mut empty: Option<(Gray, Instant)> = None;
        let mut wait = Duration::ZERO;
        loop {
            // A drag that begins ends the rest.
            let until = Instant::now() + wait;
            while Instant::now() < until && !(last.is_some() && wait > BUSY && overlay::pulling()) {
                std::thread::sleep(until.saturating_duration_since(Instant::now()).min(Duration::from_millis(10)));
            }
            if stopped() {
                return;
            }
            wait = Duration::from_millis(300);
            let (Some(map), Some(r)) = (map_of(&app), front(&app)) else { continue };
            if let Some(l) = last {
                // As long as a small piece in the middle looks the same, the map hasn't moved, and nothing needs comparing.
                let pulling = overlay::pulling();
                let piece = if still > 0 && !pulling { screen::take(piece_of(r)).map(|p| p.gray()) } else { None };
                if let (Some(now), Some((before, at))) = (&piece, &same) {
                    if at.elapsed() < Duration::from_millis(500) && before.px.len() == now.px.len() && apart(before, now) < 1.5 {
                        wait = Duration::from_millis(60);
                        continue;
                    }
                }
                let taken = clock();
                let l = drag.lock().unwrap().now(taken).unwrap_or(l);
                let big = missed > 0 || wide.is_some_and(|s| (s / l.s - 1.0).abs() < 0.1);
                let (part, dx, dy) = middle(r, if big { 0.66 } else { 0.45 });
                let Some(g) = screen::take(part).map(|p| p.gray()) else { continue };
                let here = Lay { x: l.x - dx, y: l.y - dy, ..l };
                let good = |f: &find::Found| f.sure > 1.0;
                // The size stays the same while it is dragged, so then the quick way is enough.
                let found = (if pulling { map.step(&g, &all, here, 0.12).filter(good) } else { None })
                    .or_else(|| map.near(&g, &all, here, &[1.0], 0.12).filter(good))
                    .or_else(|| map.near(&g, &all, here, &[0.88, 0.94, 1.0, 1.06, 1.13], 0.4).filter(good))
                    .or_else(|| map.near(&g, &all, here, &[0.7, 0.78, 1.25, 1.4], 0.3).filter(good));
                if let Some(f) = found {
                    let lay = Lay { x: f.lay.x + dx, y: f.lay.y + dy, ..f.lay };
                    // What the corners of the screen would move by.
                    let moved = [0.0, r.width as f32].iter().flat_map(|x| [0.0, r.height as f32].map(|y| (((x - l.x) / l.s * lay.s + lay.x - x).abs()).max(((y - l.y) / l.s * lay.s + lay.y - y).abs()))).fold(0.0, f32::max);
                    if big {
                        wide = Some(lay.s);
                    }
                    missed = 0;
                    same = piece.map(|p| (p, Instant::now()));
                    still = if moved < 1.5 { still + 1 } else { 0 };
                    if moved >= 1.5 {
                        last = Some(lay);
                        size = Some(lay.s);
                    }
                    drag.lock().unwrap().saw(taken, lay, moved < 1.5, (r.width as f32 / 2.0, r.height as f32 / 2.0));
                    tell("on");
                    // The game needs its power more than the pins do.
                    wait = BUSY;
                    continue;
                }
                // The map fades for a moment when it closes or changes.
                missed += 1;
                if missed < 3 {
                    wait = Duration::from_millis(60);
                    continue;
                }
                last = None;
                drag.lock().unwrap().lost();
                missed = 0;
            }
            // Looking everywhere is a lot of work, so not while the picture moves: then it is the game, or the map is being dragged.
            let glance = || screen::take(r).map(|p| p.gray());
            let Some(first) = glance().map(|g| g.sized(96, 54)) else { continue };
            std::thread::sleep(Duration::from_millis(180));
            let Some(g) = glance() else { continue };
            let now = g.sized(96, 54);
            if apart(&first, &now) > 1.6 {
                tell("waiting");
                continue;
            }
            if empty.as_ref().is_some_and(|(e, at)| apart(e, &now) < 6.0 && at.elapsed() < Duration::from_secs(12)) {
                continue;
            }
            tell("looking");
            let h = r.height as f32;
            match map.search(&g, &shows, smallest * h, largest * h, size, screen::step_back, &stopped).filter(find::Found::is_it) {
                Some(f) => {
                    // The person may have moved the map during the search, so this is checked again at once.
                    last = Some(f.lay);
                    empty = None;
                    wait = Duration::ZERO;
                }
                None => {
                    empty = Some((now, Instant::now()));
                    tell("waiting");
                }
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
        screen::step_back();
        let words: Vec<(String, String)> = signs.words.iter().map(|w| (plain(w), w.clone())).collect();
        let proof: Vec<String> = signs.proof.iter().map(|w| plain(w)).collect();
        let tell = |word: &str, step| { let _ = app.emit_to(overlay::LABEL, "map-step", Step { word: word.into(), step }); };
        let mut near: Option<Near> = None;
        let mut before = None;
        loop {
            std::thread::sleep(Duration::from_millis(if near.is_some() { 300 } else { 600 }));
            if app.state::<Looking>().collect.load(Relaxed) != me {
                return;
            }
            let Some(r) = front(&app) else { near = None; continue };
            let read = |p: Part| {
                let part = Rect { x: r.x + (p.left * r.width as f32) as i32, y: r.y + (p.top * r.height as f32) as i32, width: ((p.right - p.left) * r.width as f32) as u32, height: ((p.bottom - p.top) * r.height as f32) as u32 };
                screen::take(part)
            };
            // Taken before the words are read, or somebody who just walked on would seem to stand still.
            let stood = near.as_ref().and_then(|_| small(r, signs.small));
            let seen = match read(signs.part).map(|p| screen::words(&p.only_white())) {
                Some(Ok(t)) => plain(&t),
                Some(Err(e)) => {
                    let _ = app.emit_to(overlay::LABEL, "map-trouble", e);
                    return;
                }
                None => continue,
            };
            if let Some((_, word)) = words.iter().find(|(w, _)| seen.contains(w.as_str())) {
                let round = stood.or_else(|| small(r, signs.small));
                match &mut near {
                    Some(n) if n.word == *word => {
                        n.at = Instant::now();
                        n.round = round;
                    }
                    _ => {
                        near = Some(Near { word: word.clone(), at: Instant::now(), round, place: None, asked: None });
                        tell(word, "beside");
                    }
                }
                // Where the person stands is looked up once per chest, while they are next to it. If that fails, now and then again.
                let n = near.as_mut().unwrap();
                if n.place.is_none() && n.asked.is_none_or(|a| a.elapsed() > Duration::from_secs(2)) {
                    n.place = n.round.as_ref().and_then(|g| map_of(&app)?.stand(g, signs.small.scale * r.height as f32, before));
                    before = n.place.or(before);
                    n.asked = Some(Instant::now());
                }
                continue;
            }
            let Some(n) = &near else { continue };
            // The name also goes away when the person walks on. Opening takes a moment in which they stand still, and it pays.
            let gone = n.at.elapsed();
            let moved = n.round.as_ref().zip(small(r, signs.small)).and_then(|(a, b)| find::moved(a, &b));
            let limit = (2.5 * signs.small.scale * r.height as f32).max(1.0);
            let paid = || read(Part { left: 0.0, top: 0.15, right: 1.0, bottom: 0.9 }).is_some_and(|p| screen::words(&p).is_ok_and(|t| { let t = plain(&t); proof.iter().any(|w| t.contains(w.as_str())) }));
            let opened = match moved {
                Some((far, alike)) if alike > 0.6 && far <= limit => gone > Duration::from_millis(1100) || paid(),
                Some((_, alike)) if alike > 0.6 => {
                    if paid() { true } else { tell(&n.word, "left"); near = None; continue }
                }
                // No round map to compare with: a menu, or a fade. Then only the reward counts.
                _ => paid(),
            };
            if opened {
                match n.place {
                    Some((x, y)) => { let _ = app.emit_to(overlay::LABEL, "map-opened", Opened { word: n.word.clone(), x, y }); }
                    None => tell(&n.word, "nowhere"),
                }
                near = None;
            } else if gone > Duration::from_secs(5) {
                tell(&n.word, "left");
                near = None;
            }
        }
    });
}

/// A chest the person stands beside.
struct Near {
    word: String,
    /// When its name was last seen, and the small map at that moment.
    at: Instant,
    round: Option<Gray>,
    place: Option<(f32, f32)>,
    asked: Option<Instant>,
}

/// The small round map in the corner.
fn small(r: Rect, s: Small) -> Option<Gray> {
    let h = r.height as f32;
    let half = s.radius * h;
    Some(screen::take(Rect { x: r.x + (s.x * h - half) as i32, y: r.y + (s.y * h - half) as i32, width: (2.0 * half) as u32, height: (2.0 * half) as u32 })?.gray())
}
