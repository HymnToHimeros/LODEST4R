//! Reads the piece of gear that lies open on the screen, after the person presses the key for it and until they press it again.
//! It gives the words with their places to the overlay, which finds the piece among them. No picture leaves this file.

use std::{sync::atomic::Ordering::Relaxed, time::{Duration, Instant}};

use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Emitter, Manager};

use super::{find::Gray, front, screen, turn, unseen, Looking};
use crate::{front::Rect, overlay};

/// A box inside the game's window, in dots.
#[derive(Deserialize, Clone, Copy, PartialEq)]
pub struct Spot { x: i32, y: i32, width: u32, height: u32 }

#[derive(Serialize, Clone)]
struct Glanced { words: Vec<screen::Word>, /** All of the window was read, and not only where the piece was. */ all: bool, width: u32, height: u32 }

/// Without a piece on the screen for this long, it stops by itself.
const PATIENCE: Duration = Duration::from_secs(30);

/// The overlay found the piece here, or nowhere.
#[tauri::command]
pub fn look_piece(window: tauri::WebviewWindow, looking: tauri::State<'_, Looking>, at: Option<Spot>) {
    if window.label() == overlay::LABEL {
        *looking.piece.lock().unwrap() = at;
    }
}

/// The part of `r` that `s` stands for, kept inside it.
fn inside(r: Rect, s: Spot) -> Option<Rect> {
    let (x, y) = (s.x.clamp(0, r.width as i32), s.y.clamp(0, r.height as i32));
    let (width, height) = (s.width.min(r.width - x as u32), s.height.min(r.height - y as u32));
    (width > 60 && height > 60).then_some(Rect { x: r.x + x, y: r.y + y, width, height })
}

/// The largest difference anywhere between two small pictures. Other numbers on the same background change only a little of it.
fn differs(a: &Gray, b: &Gray) -> bool {
    (a.w, a.h) != (b.w, b.h) || a.px.iter().zip(&b.px).any(|(a, b)| (a - b).abs() > 7.0)
}

fn small(p: &screen::Picture) -> Gray {
    p.gray().sized((p.w / 10).max(1), (p.h / 10).max(1))
}

pub fn is_on(app: &AppHandle) -> bool {
    app.state::<Looking>().glance.load(Relaxed) % 2 == 1
}

/// Starts or ends it. `gave_up` is called if it ends by itself.
pub fn set(app: &AppHandle, on: bool, gave_up: fn(&AppHandle)) {
    if is_on(app) == on {
        return;
    }
    let me = turn(&app.state::<Looking>().glance, on);
    unseen(app);
    *app.state::<Looking>().piece.lock().unwrap() = None;
    if !on {
        return;
    }
    let app = app.clone();
    std::thread::spawn(move || {
        screen::step_back();
        // Our own card must be out of the picture before the first one is taken.
        std::thread::sleep(Duration::from_millis(60));
        let mut read: Option<(Gray, Instant)> = None;
        let mut before: Option<Gray> = None;
        let mut had = Instant::now();
        while app.state::<Looking>().glance.load(Relaxed) == me {
            let at = *app.state::<Looking>().piece.lock().unwrap();
            if at.is_some() {
                had = Instant::now();
            } else if had.elapsed() > PATIENCE {
                return gave_up(&app);
            }
            let Some(r) = front(&app) else { std::thread::sleep(Duration::from_millis(300)); continue };
            let part = at.and_then(|s| inside(r, s));
            let took = screen::take(part.unwrap_or(r));
            if let Some(p) = took {
                let now = small(&p);
                let since = read.as_ref().map(|(_, t)| t.elapsed());
                let changed = read.as_ref().is_none_or(|(g, _)| differs(g, &now));
                let settled = before.as_ref().is_some_and(|b| !differs(b, &now));
                // Some backgrounds never stand still. Those are read about once a second.
                if changed && (since.is_none() || settled || since > Some(Duration::from_millis(if part.is_some() { 1000 } else { 1600 }))) {
                    // Tried on real screens: half as large again as on a screen of 1080 dots loses the fewest lines, twice as large already loses some.
                    let by = (1620.0 / r.height as f32).clamp(1.0, 2.5);
                    let words = if by > 1.1 { screen::placed(&p.larger(by)) } else { screen::placed(&p) };
                    let words = match words {
                        Ok(w) => w,
                        Err(e) => {
                            let _ = app.emit_to(overlay::LABEL, "glance-trouble", e);
                            return gave_up(&app);
                        }
                    };
                    let (by, dx, dy) = (if by > 1.1 { by.recip() } else { 1.0 }, part.map_or(0, |q| q.x - r.x) as f32, part.map_or(0, |q| q.y - r.y) as f32);
                    let words = words.into_iter().map(|w| screen::Word { x: w.x * by + dx, y: w.y * by + dy, w: w.w * by, h: w.h * by, ..w }).collect();
                    if app.state::<Looking>().glance.load(Relaxed) != me {
                        return;
                    }
                    let _ = app.emit_to(overlay::LABEL, "glance", Glanced { words, all: part.is_none(), width: r.width, height: r.height });
                    read = Some((now.clone(), Instant::now()));
                }
                before = Some(now);
            }
            std::thread::sleep(Duration::from_millis(if part.is_some() { 160 } else { 350 }));
        }
    });
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_part_never_reaches_out_of_the_window() {
        let r = Rect { x: 100, y: 50, width: 1920, height: 1080 };
        let q = inside(r, Spot { x: 1500, y: -40, width: 900, height: 700 }).unwrap();
        assert_eq!((q.x, q.y, q.width, q.height), (1600, 50, 420, 700));
        assert!(inside(r, Spot { x: 1900, y: 0, width: 500, height: 500 }).is_none());
        assert!(inside(r, Spot { x: 5000, y: 5000, width: 500, height: 500 }).is_none());
    }

    #[test]
    fn one_changed_number_is_noticed() {
        let a = Gray { w: 10, h: 10, px: vec![90.0; 100] };
        let mut b = a.clone();
        assert!(!differs(&a, &b));
        b.px[37] = 110.0;
        assert!(differs(&a, &b));
    }
}
