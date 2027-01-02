//! LODEST4R brings itself up to date, once the person presses the button for it.
//! It looks in one place on the LODEST4R server. Nothing goes along with that question, not even which version is asking.
//! What is fetched is only used if it carries our seal and was sealed for exactly the version that was announced; the key to check
//! it with is part of the program (`plugins.updater.pubkey` in tauri.conf.json). Until then nothing that is installed is touched.
//! Nothing is looked for, fetched or installed while a game is open.

use std::{path::Path, sync::Mutex, time::{Duration, SystemTime, UNIX_EPOCH}};

use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Emitter, Manager, State, WebviewWindow};
use tauri_plugin_updater::{Update, UpdaterExt};

use crate::{front, helper, store, Shell};

const PLACE: &str = "https://hydvptmlrpbrufzwyxss.supabase.co/storage/v1/object/public/updates";
/// Left behind just before the installer takes over, so that the next start knows what happened.
const NOTE: &str = "updating.json";

#[derive(Default)]
pub struct Updating {
    found: Option<Update>,
    /// What was fetched and checked already, in case a game came in between.
    ready: Option<(String, Vec<u8>)>,
    going: bool,
    /// How the update before this start went.
    was: Option<Was>,
}
type Shared<'a> = State<'a, Mutex<Updating>>;

#[derive(Serialize)]
pub struct Found {
    version: String,
    notes: String,
}

#[derive(Clone, Debug, PartialEq, Serialize)]
pub struct Was {
    from: String,
    worked: bool,
}

#[derive(Serialize, Deserialize)]
struct Note {
    from: String,
}

/// The build on GitHub tries each update in a corner of its own first. The seal is checked there as well.
fn place(trial: Option<&str>) -> String {
    match trial.filter(|t| !t.is_empty() && t.len() <= 20 && t.bytes().all(|b| b.is_ascii_digit())) {
        Some(t) => format!("{PLACE}/trial/{t}/latest.json"),
        None => format!("{PLACE}/live/latest.json"),
    }
}

/// How the last update went, told once. Nothing if this is a start like any other.
fn look_back(dir: &Path, now: &str) -> Option<Was> {
    let file = dir.join(NOTE);
    let text = std::fs::read(&file).ok()?;
    let _ = std::fs::remove_file(&file);
    let Note { from } = serde_json::from_slice(&text).ok()?;
    Some(Was { worked: from != now, from })
}

/// At the start. True right after an update: then the person wants to see the window, however LODEST4R was started before.
pub fn begin(app: &AppHandle, dir: &Path) -> bool {
    let was = look_back(dir, &app.package_info().version.to_string());
    let just = was.is_some();
    app.state::<Mutex<Updating>>().lock().unwrap().was = was;
    // The installers of earlier updates. The one that has just run may still be closing.
    std::thread::spawn(|| {
        std::thread::sleep(Duration::from_secs(30));
        for f in std::fs::read_dir(std::env::temp_dir()).into_iter().flatten().flatten() {
            if leftover(&f.file_name().to_string_lossy()) {
                let _ = std::fs::remove_dir_all(f.path());
            }
        }
    });
    just
}

fn leftover(name: &str) -> bool {
    name.to_ascii_lowercase().strip_prefix("lodest4r-").is_some_and(|rest| rest.starts_with(|c: char| c.is_ascii_digit()) && rest.contains("-updater-"))
}

/// A game that is open right now, by its title.
fn playing(app: &AppHandle) -> Option<String> {
    let titles = app.state::<Mutex<Shell>>().lock().unwrap().titles.clone();
    titles.into_iter().find(|t| front::is_open(t))
}
fn not_now(app: &AppHandle) -> Result<(), String> {
    match playing(app) {
        Some(game) => Err(format!("{game} is open. LODEST4R updates once it is closed.")),
        None => Ok(()),
    }
}

/// Is there a newer version? With a game open nobody is asked.
#[tauri::command]
pub async fn update_look(app: AppHandle, window: WebviewWindow, updating: Shared<'_>) -> Result<Option<Found>, String> {
    crate::from_main(&window)?;
    not_now(&app)?;
    // The minute only keeps an old answer from being handed out again.
    let minute = SystemTime::now().duration_since(UNIX_EPOCH).map_or(0, |d| d.as_secs() / 60);
    let from = format!("{}?at={minute}", place(std::env::var("LODEST4R_TRIAL").ok().as_deref()));
    let found = app
        .updater_builder()
        .endpoints(vec![from.parse().map_err(|_| "There is nowhere to look.")?])
        .and_then(|b| b.timeout(Duration::from_secs(20)).configure_client(|c| c.read_timeout(Duration::from_secs(30))).build())
        .map_err(|e| e.to_string())?
        .check()
        .await
        .map_err(|_| "The LODEST4R server didn't answer.")?;
    let mut u = updating.lock().unwrap();
    if !u.going {
        u.found = found.clone();
    }
    Ok(found.map(|f| Found { version: f.version, notes: f.body.unwrap_or_default() }))
}

/// Fetches the newer version, checks it and hands over to its installer, which starts LODEST4R again. Only when the person presses the button for it.
#[tauri::command]
pub async fn update_go(app: AppHandle, window: WebviewWindow, updating: Shared<'_>) -> Result<(), String> {
    crate::from_main(&window)?;
    not_now(&app)?;
    let (found, ready) = {
        let mut u = updating.lock().unwrap();
        if u.going {
            return Err("It is being fetched already.".into());
        }
        let found = u.found.clone().ok_or("There is no newer version.")?;
        u.going = true;
        (found, u.ready.take())
    };
    let done = go(&app, &updating, found, ready).await;
    updating.lock().unwrap().going = false;
    done
}

async fn go(app: &AppHandle, updating: &Mutex<Updating>, mut found: Update, ready: Option<(String, Vec<u8>)>) -> Result<(), String> {
    let bytes = match ready.filter(|(v, _)| *v == found.version) {
        Some((_, b)) => b,
        None => {
            found.timeout = Some(Duration::from_secs(20 * 60));
            let (mut had, mut told) = (0u64, 0);
            let got = found
                .download(|n, all| {
                    had += n as u64;
                    let share = all.filter(|a| *a > 0).map_or(0, |a| (had * 100 / a).min(100));
                    if share > told {
                        told = share;
                        let _ = app.emit_to("main", "update-share", share);
                    }
                }, || {})
                .await;
            got.map_err(|e| trouble(&e))?
        }
    };
    // It may have taken a while. What was fetched is kept for the next press.
    if let Err(e) = not_now(app) {
        updating.lock().unwrap().ready = Some((found.version, bytes));
        return Err(e);
    }
    // Listening may run as a second LODEST4R, which would stand in the installer's way.
    if helper::stop_all(&app.state::<helper::Shared>()) {
        tokio::time::sleep(Duration::from_secs(2)).await;
    }
    let note = store::dir(app)?.join(NOTE);
    let text = serde_json::to_vec(&Note { from: found.current_version.clone() }).map_err(|e| e.to_string())?;
    std::fs::write(&note, text).map_err(|e| format!("Nothing was changed, because nothing can be written on this PC. {e}"))?;
    // If this works, LODEST4R ends here. If it doesn't, parts of it are put away already, so it starts anew and says so.
    if found.install(&bytes).is_err() {
        app.restart();
    }
    Ok(())
}

fn trouble(e: &tauri_plugin_updater::Error) -> String {
    use tauri_plugin_updater::Error::*;
    match e {
        Reqwest(_) | Network(_) => "It couldn't be fetched to the end. Your LODEST4R stays as it is. Try again in a moment.".into(),
        _ => "What was fetched isn't a genuine LODEST4R, so it was thrown away. Yours stays as it is.".into(),
    }
}

/// How the last update went. Told once.
#[tauri::command]
pub fn update_was(window: WebviewWindow, updating: Shared) -> Result<Option<Was>, String> {
    crate::from_main(&window)?;
    Ok(updating.lock().unwrap().was.take())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn only_a_number_leads_to_the_trial() {
        assert!(place(None).ends_with("/updates/live/latest.json"));
        assert!(place(Some("123")).ends_with("/updates/trial/123/latest.json"));
        for bad in ["", "../live", "1/2", "abc", "123456789012345678901"] {
            assert_eq!(place(Some(bad)), place(None));
        }
    }

    #[test]
    fn tells_once_how_the_update_went() {
        let d = std::env::temp_dir().join(format!("lodest4r-note-{}", std::process::id()));
        std::fs::create_dir_all(&d).unwrap();
        let note = |from: &str| std::fs::write(d.join(NOTE), serde_json::to_vec(&Note { from: from.into() }).unwrap()).unwrap();
        assert_eq!(look_back(&d, "1.0.2"), None);
        note("1.0.1");
        assert_eq!(look_back(&d, "1.0.2"), Some(Was { from: "1.0.1".into(), worked: true }));
        assert_eq!(look_back(&d, "1.0.2"), None);
        note("1.0.2");
        assert_eq!(look_back(&d, "1.0.2"), Some(Was { from: "1.0.2".into(), worked: false }));
        std::fs::write(d.join(NOTE), "half").unwrap();
        assert_eq!(look_back(&d, "1.0.2"), None);
        std::fs::remove_dir_all(d).unwrap();
    }

    #[test]
    fn throws_away_nothing_but_its_own_installers() {
        assert!(leftover("LODEST4R-1.0.2-updater-Ab12"));
        for other in ["lodest4r-note-12", "LODEST4R-1.0.2", "other-1.0.2-updater-x", "LODEST4R backup"] {
            assert!(!leftover(other));
        }
    }

    /// The key in the program and the one on the server have to belong together, or nobody could ever update.
    #[test]
    fn the_key_is_there() {
        let conf: serde_json::Value = serde_json::from_str(include_str!("../tauri.conf.json")).unwrap();
        let u = &conf["plugins"]["updater"];
        assert!(u["pubkey"].as_str().is_some_and(|k| k.len() > 100));
        assert_eq!(u["requireSignedVersion"], true);
    }
}
