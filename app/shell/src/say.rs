//! Reads a line aloud with the voices that come with Windows. Nothing is sent anywhere.
//! And keeps what the characters said, in files of this PC, for whoever wants to look a story up again.

use std::{fs, io::Write, path::{Path, PathBuf}, sync::{mpsc::{channel, Sender}, Mutex}};

use serde::{Deserialize, Serialize};
use tauri::{AppHandle, State};

use crate::store;

#[derive(Serialize, Clone)]
pub struct Voice { id: String, name: String, /** Such as "en-US". */ language: String, /** "woman" or "man", as Windows says. */ kind: &'static str }

#[derive(Deserialize, Clone)]
pub struct How { voice: Option<String>, pitch: f64, speed: f64, volume: f64 }

enum Do { Say(String, How, Sender<Result<u64, String>>), Hush }

/// One thread owns the voice, because it can only say one thing at a time.
#[derive(Default)]
pub struct Mouth(Mutex<Option<Sender<Do>>>);

impl Mouth {
    fn tell(&self, d: Do) {
        let mut m = self.0.lock().unwrap();
        let to = m.get_or_insert_with(|| {
            let (tx, rx) = channel();
            std::thread::spawn(move || imp::run(&rx));
            tx
        });
        let _ = to.send(d);
    }
    pub fn hush(&self) {
        if self.0.lock().unwrap().is_some() {
            self.tell(Do::Hush);
        }
    }
}

/// Says it instead of whatever is being said. Gives how many bytes of sound it became.
#[tauri::command]
pub async fn say(mouth: State<'_, Mouth>, text: String, how: How) -> Result<u64, String> {
    let (tx, rx) = channel();
    let text: String = text.chars().filter(|c| !c.is_control()).take(1500).collect();
    let how = How { pitch: within(how.pitch, 0.5, 1.6), speed: within(how.speed, 0.5, 2.5), volume: within(how.volume, 0.0, 1.0), ..how };
    mouth.tell(Do::Say(text, how, tx));
    tauri::async_runtime::spawn_blocking(move || rx.recv().unwrap_or(Err("The voice stopped working.".into()))).await.map_err(|e| e.to_string())?
}

fn within(n: f64, from: f64, to: f64) -> f64 {
    if n.is_finite() { n.clamp(from, to) } else { 1.0 }
}

#[tauri::command]
pub fn hush(mouth: State<Mouth>) {
    mouth.hush();
}

#[tauri::command]
pub async fn voices() -> Result<Vec<Voice>, String> {
    tauri::async_runtime::spawn_blocking(imp::voices).await.map_err(|e| e.to_string())?
}

#[cfg(windows)]
mod imp {
    use std::sync::mpsc::Receiver;

    use windows::{core::{Result, HSTRING}, Media::{Core::MediaSource, Playback::MediaPlayer, SpeechSynthesis::{SpeechSynthesizer, VoiceGender}}};

    use super::{Do, How, Voice};

    fn all() -> Result<Vec<Voice>> {
        SpeechSynthesizer::AllVoices()?.into_iter().map(|v| Ok(Voice { id: v.Id()?.to_string(), name: v.DisplayName()?.to_string(), language: v.Language()?.to_string(), kind: if v.Gender()? == VoiceGender::Female { "woman" } else { "man" } })).collect()
    }

    pub fn voices() -> std::result::Result<Vec<Voice>, String> {
        all().map_err(|e| format!("Windows didn't tell its voices. {e}"))
    }

    fn speak(mouth: &SpeechSynthesizer, player: &MediaPlayer, text: &str, how: &How) -> Result<u64> {
        if let Some(id) = &how.voice {
            if let Some(v) = SpeechSynthesizer::AllVoices()?.into_iter().find(|v| v.Id().is_ok_and(|i| i == id.as_str())) {
                mouth.SetVoice(&v)?;
            }
        }
        let o = mouth.Options()?;
        o.SetAudioPitch(how.pitch)?;
        o.SetSpeakingRate(how.speed)?;
        let sound = mouth.SynthesizeTextToStreamAsync(&HSTRING::from(text))?.join()?;
        let size = sound.Size()?;
        player.SetVolume(how.volume)?;
        player.SetSource(&MediaSource::CreateFromStream(&sound, &sound.ContentType()?)?)?;
        player.Play()?;
        Ok(size)
    }

    pub fn run(jobs: &Receiver<Do>) {
        let made = || -> Result<(SpeechSynthesizer, MediaPlayer)> {
            let player = MediaPlayer::new()?;
            // Not a song: the media keys and the little player of Windows have nothing to do with it.
            player.CommandManager()?.SetIsEnabled(false)?;
            Ok((SpeechSynthesizer::new()?, player))
        };
        let made = made();
        while let Ok(mut job) = jobs.recv() {
            // Only the newest counts, if several came at once.
            while let Ok(next) = jobs.try_recv() {
                if let Do::Say(_, _, done) = job {
                    let _ = done.send(Ok(0));
                }
                job = next;
            }
            match (&made, job) {
                (Ok((mouth, player)), Do::Say(text, how, done)) => {
                    let _ = player.Pause();
                    let _ = done.send(speak(mouth, player, &text, &how).map_err(|e| format!("Windows couldn't read that aloud. {e}")));
                }
                (Ok((_, player)), Do::Hush) => {
                    let _ = player.Pause();
                }
                (Err(e), Do::Say(_, _, done)) => {
                    let _ = done.send(Err(format!("Windows has no voice to read with. {e}")));
                }
                _ => {}
            }
        }
    }
}

#[cfg(not(windows))]
mod imp {
    use std::sync::mpsc::Receiver;

    use super::{Do, Voice};

    pub fn voices() -> Result<Vec<Voice>, String> {
        Ok(Vec::new())
    }
    pub fn run(jobs: &Receiver<Do>) {
        while let Ok(job) = jobs.recv() {
            if let Do::Say(text, how, done) = job {
                let _ = done.send(if text.is_empty() || how.volume < 0.0 || how.pitch + how.speed < 0.0 || how.voice.is_some() { Ok(0) } else { Err("Voices only work on Windows.".into()) });
            }
        }
    }
}

/// One day of one game, or nothing for a name that could lead elsewhere.
fn file(dir: &Path, game: &str, day: &str) -> Option<PathBuf> {
    let plain = |s: &str| !s.is_empty() && s.len() < 50 && s.chars().all(|c| c.is_ascii_alphanumeric() || c == '-');
    (plain(game) && plain(day)).then(|| dir.join("story").join(game).join(format!("{day}.jsonl")))
}

fn keep(dir: &Path, game: &str, day: &str, line: &serde_json::Value) -> Result<(), String> {
    let f = file(dir, game, day).ok_or("That isn't a day of a game.")?;
    let text = line.to_string();
    if text.len() > 8000 {
        return Err("That line is too long.".into());
    }
    fs::create_dir_all(f.parent().unwrap()).map_err(|e| e.to_string())?;
    let mut f = fs::OpenOptions::new().create(true).append(true).open(f).map_err(|e| e.to_string())?;
    f.write_all(format!("{text}\n").as_bytes()).map_err(|e| e.to_string())
}

#[derive(Serialize)]
pub struct Day { day: String, lines: Vec<serde_json::Value> }

/// Newest day first. A line that was cut off, by a crash for example, is left out.
fn read(dir: &Path, game: &str) -> Vec<Day> {
    let Some(folder) = file(dir, game, "x").and_then(|f| f.parent().map(Path::to_path_buf)) else { return Vec::new() };
    let mut days: Vec<Day> = fs::read_dir(folder).into_iter().flatten().flatten().filter_map(|f| {
        let day = f.file_name().to_str()?.strip_suffix(".jsonl")?.to_string();
        let lines = fs::read_to_string(f.path()).ok()?.lines().filter_map(|l| serde_json::from_str(l).ok()).collect();
        Some(Day { day, lines })
    }).collect();
    days.sort_by(|a, b| b.day.cmp(&a.day));
    days
}

#[tauri::command]
pub async fn story_keep(app: AppHandle, game: String, day: String, line: serde_json::Value) -> Result<(), String> {
    keep(&store::dir(&app)?, &game, &day, &line)
}

#[tauri::command]
pub async fn story_read(app: AppHandle, game: String) -> Result<Vec<Day>, String> {
    Ok(read(&store::dir(&app)?, &game))
}

/// Deletes one day, only when the person presses the button for it.
#[tauri::command]
pub async fn story_drop(app: AppHandle, game: String, day: String) -> Result<(), String> {
    let f = file(&store::dir(&app)?, &game, &day).ok_or("That isn't a day of a game.")?;
    fs::remove_file(f).map_err(|e| e.to_string())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn keeps_every_line_and_never_leaves_its_folder() {
        let dir = std::env::temp_dir().join(format!("lodest4r-story-{}", std::process::id()));
        let _ = fs::remove_dir_all(&dir);
        for n in 0..3 {
            keep(&dir, "a-game", "2026-12-31", &serde_json::json!({ "who": "A", "text": n })).unwrap();
        }
        keep(&dir, "a-game", "2026-12-30", &serde_json::json!({ "text": "older" })).unwrap();
        fs::write(dir.join("story/a-game/2026-12-29.jsonl"), "{\"text\":1}\n{\"te").unwrap();
        let days = read(&dir, "a-game");
        assert_eq!(days.iter().map(|d| (d.day.as_str(), d.lines.len())).collect::<Vec<_>>(), [("2026-12-31", 3), ("2026-12-30", 1), ("2026-12-29", 1)]);
        assert!(file(&dir, "..", "x").is_none() && file(&dir, "a/b", "x").is_none() && file(&dir, "a", "../../x").is_none());
        assert!(read(&dir, "another").is_empty());
        fs::remove_dir_all(&dir).unwrap();
    }
}
