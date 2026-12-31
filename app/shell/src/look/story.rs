//! Reads what the characters say, while the person has the voices switched on, and all of the window once when something is looked up.
//! Only words with their places leave this file, and only to the overlay.

use std::{sync::atomic::Ordering::Relaxed, time::{Duration, Instant}};

use tauri::{AppHandle, Emitter, Manager, State, WebviewWindow};

use super::{find::Gray, front, glance::{differs, small, Glanced}, screen, turn, unseen, Looking, Part};
use crate::{front::Rect, overlay};

/// Where the text stands, in dots.
fn cut(r: Rect, p: Part) -> Option<Rect> {
    let share = |n: f32| if n.is_finite() { n.clamp(0.0, 1.0) } else { 0.0 };
    let (l, t) = ((share(p.left) * r.width as f32).round() as u32, (share(p.top) * r.height as f32).round() as u32);
    let (right, bottom) = ((share(p.right) * r.width as f32).round() as u32, (share(p.bottom) * r.height as f32).round() as u32);
    (right > l + 60 && bottom > t + 30).then(|| Rect { x: r.x + l as i32, y: r.y + t as i32, width: right - l, height: bottom - t })
}

/// Starts reading the part where the characters' words stand, or stops with nothing.
#[tauri::command]
pub fn look_story(app: AppHandle, window: WebviewWindow, part: Option<Part>) {
    if window.label() != overlay::LABEL {
        return;
    }
    let me = turn(&app.state::<Looking>().story, part.is_some());
    unseen(&app);
    let Some(part) = part else { return };
    std::thread::spawn(move || {
        screen::step_back();
        std::thread::sleep(Duration::from_millis(60));
        let on = || app.state::<Looking>().story.load(Relaxed) == me;
        let mut read: Option<Gray> = None;
        // The same picture is read twice, because one reading alone may have caught half a line.
        let mut times = 0;
        let mut spoke: Option<Instant> = None;
        while on() {
            let quick = spoke.is_some_and(|t| t.elapsed() < Duration::from_secs(6));
            if let Some((r, q)) = front(&app).and_then(|r| Some((r, cut(r, part)?))) {
                if let Some(p) = screen::take(q) {
                    let now = small(&p);
                    if read.as_ref().is_none_or(|g| differs(g, &now)) {
                        times = 0;
                    }
                    if times < 2 {
                        let words = match screen::read(&p, r.height) {
                            Ok(w) => w,
                            Err(e) => {
                                let _ = app.emit_to(overlay::LABEL, "story-trouble", e);
                                return;
                            }
                        };
                        times += 1;
                        read = Some(now);
                        if words.len() > 1 {
                            spoke = Some(Instant::now());
                        }
                        let (dx, dy) = ((q.x - r.x) as f32, (q.y - r.y) as f32);
                        let words = words.into_iter().map(|w| screen::Word { x: w.x + dx, y: w.y + dy, ..w }).collect();
                        if on() {
                            let _ = app.emit_to(overlay::LABEL, "story-words", Glanced { words, all: false, width: r.width, height: r.height });
                        }
                    }
                }
            }
            std::thread::sleep(Duration::from_millis(if quick { 300 } else { 900 }));
        }
    });
}

/// Every word on the screen, once, because the person pressed the key to look something up.
#[tauri::command]
pub async fn look_words(app: AppHandle, window: WebviewWindow, looking: State<'_, Looking>) -> Result<Glanced, String> {
    if window.label() != overlay::LABEL {
        return Err("Only the overlay reads the screen.".into());
    }
    let Some(r) = front(&app) else { return Ok(Glanced { words: Vec::new(), all: true, width: 0, height: 0 }) };
    turn(&looking.once, true);
    unseen(&app);
    let took = tauri::async_runtime::spawn_blocking(move || {
        // Our own windows must be out of the picture first.
        std::thread::sleep(Duration::from_millis(80));
        screen::take(r)
    }).await;
    turn(&looking.once, false);
    unseen(&app);
    let p = took.ok().flatten().ok_or("The screen couldn't be read. Type what you are looking for instead.")?;
    let words = tauri::async_runtime::spawn_blocking(move || screen::read(&p, r.height)).await.map_err(|e| e.to_string())??;
    Ok(Glanced { words, all: true, width: r.width, height: r.height })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn reads_only_inside_the_game() {
        let r = Rect { x: 100, y: 50, width: 1920, height: 1080 };
        assert_eq!(cut(r, Part { left: 0.1, top: 0.5, right: 0.9, bottom: 1.0 }), Some(Rect { x: 292, y: 590, width: 1536, height: 540 }));
        assert_eq!(cut(r, Part { left: -3.0, top: 0.0, right: 9.0, bottom: f32::INFINITY }), None);
        assert_eq!(cut(r, Part { left: 0.5, top: 0.5, right: 0.4, bottom: 0.9 }), None);
    }
}
