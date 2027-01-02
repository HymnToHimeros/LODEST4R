//! Reads the number at the top right of a game's window that says how much stamina is left, for the games the person switched this on for.
//! It looks now and then and only while such a game is in front: every two seconds while the mouse pointer is there, because then a menu is open, and seldom otherwise.
//! Only words with their places leave this file, and only to the app window.

use std::{sync::{atomic::Ordering::Relaxed, Mutex}, time::{Duration, Instant}};

use serde::Serialize;
use tauri::{AppHandle, Emitter, Manager, WebviewWindow};

use super::{find::Gray, glance::differs, screen, turn, Looking};
use crate::{front::Rect, Shell};

const IN_A_MENU: Duration = Duration::from_secs(2);
const WHILE_PLAYING: Duration = Duration::from_secs(12);

/// What stood there. `again` is the same picture read at another size, because a number counts only if both say the same.
/// `foot` is the lowest line of the window, where these games write whose account it is.
#[derive(Serialize, Clone)]
struct Top { title: String, words: Vec<screen::Word>, again: Vec<screen::Word>, foot: Vec<screen::Word>, width: u32, height: u32 }

/// The strip at the top right, and the one along the bottom. The upper one begins right of the app's own bar, which stands in the middle:
/// its words next to the game's number made the text reader miss that number.
fn strips(r: Rect) -> [Rect; 2] {
    let (left, high, low) = (r.width * 3 / 5, r.height * 12 / 100, r.height * 6 / 100);
    [Rect { x: r.x + left as i32, width: r.width - left, height: high, ..r }, Rect { y: r.y + (r.height - low) as i32, height: low, ..r }]
}

/// "143/240", or what the text reader makes of it when it takes the stroke for a letter or a one.
fn like_a_share(t: &str) -> bool {
    t.contains('/') || t.chars().filter(char::is_ascii_digit).count() >= 6
}

/// Small enough to compare at once, and fine enough to show that a digit changed.
fn sketch(p: &screen::Picture) -> Gray {
    p.gray().sized((p.w / 4).max(1), (p.h / 4).max(1))
}

/// Looks for these games from now on, or for none.
#[tauri::command]
pub fn look_top(app: AppHandle, window: WebviewWindow, titles: Vec<String>) -> Result<(), String> {
    if window.label() != "main" {
        return Err("Only the app window can do this.".into());
    }
    let me = turn(&app.state::<Looking>().top, !titles.is_empty());
    if titles.is_empty() {
        return Ok(());
    }
    std::thread::spawn(move || {
        screen::step_back();
        let mut read: Option<Gray> = None;
        let mut looked: Option<Instant> = None;
        // The last picture showed no number. The text reader misses one now and then, and would miss it again in the same picture.
        let mut missed = false;
        while app.state::<Looking>().top.load(Relaxed) == me {
            std::thread::sleep(Duration::from_millis(500));
            let there = { app.state::<Mutex<Shell>>().lock().unwrap().front.clone() };
            let Some((title, r)) = there.filter(|(t, _)| titles.contains(t)) else { (read, looked, missed) = (None, None, false); continue };
            if looked.is_some_and(|t| t.elapsed() < if screen::pointer() { IN_A_MENU } else { WHILE_PLAYING }) {
                continue;
            }
            looked = Some(Instant::now());
            let [top, foot] = strips(r);
            let Some(p) = screen::take(top) else { continue };
            let now = sketch(&p);
            // A picture that stands still is read once, and once more at other sizes if nothing was found.
            let still = read.as_ref().is_some_and(|g| !differs(g, &now));
            if still && !missed {
                continue;
            }
            read = Some(now);
            // Places count from the corner of the game's window, like everywhere else.
            let placed = |words: Vec<screen::Word>, at: Rect| words.into_iter().map(|w| screen::Word { x: w.x + (at.x - r.x) as f32, y: w.y + (at.y - r.y) as f32, ..w }).collect::<Vec<_>>();
            let first = if still { screen::read_again(&p, r.height) } else { screen::read(&p, r.height) };
            let found = first.and_then(|words| {
                if !words.iter().any(|w| like_a_share(&w.t)) {
                    return Ok(None);
                }
                let again = if still { screen::read_between(&p, r.height) } else { screen::read_again(&p, r.height) }?;
                let low = screen::take(foot).map(|p| screen::read(&p, r.height)).transpose()?.unwrap_or_default();
                Ok(Some(Top { title, words: placed(words, top), again: placed(again, top), foot: placed(low, foot), width: r.width, height: r.height }))
            });
            missed = !still && matches!(found, Ok(None));
            match found {
                Ok(None) => {}
                Ok(Some(seen)) => { let _ = app.emit_to("main", "top-words", seen); }
                Err(e) => { let _ = app.emit_to("main", "top-trouble", e); return; }
            }
        }
    });
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn looks_only_at_the_two_edges_of_the_game() {
        let [top, foot] = strips(Rect { x: 100, y: 50, width: 1920, height: 1080 });
        assert_eq!((top.x, top.y, top.width, top.height), (1252, 50, 768, 129));
        assert_eq!((foot.x, foot.y, foot.width, foot.height), (100, 1066, 1920, 64));
    }

    #[test]
    fn a_second_look_is_only_worth_it_where_a_number_stands() {
        assert!(like_a_share("143/240") && like_a_share("1431240"));
        assert!(!like_a_share("Silvernia") && !like_a_share("Lv.45") && !like_a_share("12:45"));
    }
}
