//! Saving to one file on this computer. The previous copy is always kept beside it.

use std::{fs, io::Write, path::{Path, PathBuf}, sync::Mutex};

use serde::Serialize;
use tauri::{AppHandle, Manager};

static LOCK: Mutex<()> = Mutex::new(());

#[derive(Serialize)]
pub struct Loaded {
    pub text: Option<String>,
    /// The copy from before the last save, used if the main one is damaged.
    pub previous: Option<String>,
}

pub fn dir(app: &AppHandle) -> Result<PathBuf, String> {
    let d = app.path().app_local_data_dir().map_err(|e| e.to_string())?;
    fs::create_dir_all(&d).map_err(|e| e.to_string())?;
    Ok(d)
}

pub fn load(dir: &Path) -> Result<Loaded, String> {
    let _guard = LOCK.lock().unwrap();
    Ok(Loaded {
        text: fs::read_to_string(dir.join("state.json")).ok(),
        previous: fs::read_to_string(dir.join("state.previous.json")).ok(),
    })
}

fn rev(text: &str) -> Option<u64> {
    serde_json::from_str::<serde_json::Value>(text).ok()?.get("rev")?.as_u64()
}

/// Saves only if nobody else saved since `base_rev`. Returns false when the caller must reload first.
pub fn save(dir: &Path, text: &str, base_rev: u64) -> Result<bool, String> {
    let _guard = LOCK.lock().unwrap();
    rev(text).ok_or("The data to save is damaged, so nothing was written.")?;
    let main = dir.join("state.json");
    if let Some(current) = fs::read_to_string(&main).ok().as_deref().and_then(rev) {
        if current != base_rev {
            return Ok(false);
        }
        fs::copy(&main, dir.join("state.previous.json")).map_err(|e| e.to_string())?;
    }
    let tmp = dir.join("state.new.json");
    let mut f = fs::File::create(&tmp).map_err(|e| e.to_string())?;
    f.write_all(text.as_bytes()).and_then(|_| f.sync_all()).map_err(|e| e.to_string())?;
    drop(f);
    fs::rename(&tmp, &main).map_err(|e| e.to_string())?;
    Ok(true)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn keeps_the_previous_copy_and_refuses_stale_saves() {
        let d = std::env::temp_dir().join(format!("lodest4r-store-{}", std::process::id()));
        fs::create_dir_all(&d).unwrap();
        assert!(save(&d, r#"{"rev":1}"#, 0).unwrap());
        assert!(save(&d, r#"{"rev":2}"#, 1).unwrap());
        assert!(!save(&d, r#"{"rev":2,"other":true}"#, 1).unwrap());
        assert!(save(&d, "not data", 2).is_err());
        let l = load(&d).unwrap();
        assert_eq!(l.text.as_deref(), Some(r#"{"rev":2}"#));
        assert_eq!(l.previous.as_deref(), Some(r#"{"rev":1}"#));
        fs::remove_dir_all(d).unwrap();
    }
}
