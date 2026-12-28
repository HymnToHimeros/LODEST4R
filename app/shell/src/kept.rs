//! Things from the web that are kept on this PC, such as a map's pins and pictures.
//! Nothing of the person's goes out with a question: no login, no cookies, no name.

use std::{fs, path::{Path, PathBuf}, sync::OnceLock, time::Duration};

use tauri::Url;
use tokio::sync::Semaphore;

const LARGEST: usize = 60_000_000;

pub fn check(name: &str) -> Result<(), String> {
    let ok = !name.is_empty() && name.len() <= 120 && !name.starts_with('.') && name.chars().all(|c| c.is_ascii_lowercase() || c.is_ascii_digit() || matches!(c, '-' | '.'));
    if ok && !name.contains("..") { Ok(()) } else { Err("That can't be kept under this name.".into()) }
}

pub fn young(file: &Path, days: u64) -> bool {
    fs::metadata(file).and_then(|m| m.modified()).ok().and_then(|t| t.elapsed().ok()).is_some_and(|age| age < Duration::from_secs(days * 86_400))
}

/// Gives the copy on this PC if it is young enough, and asks the website otherwise.
/// An old copy is better than none when the website can't be reached.
pub async fn get(dir: &Path, name: &str, url: &str, days: u64, form: bool) -> Result<Vec<u8>, String> {
    check(name)?;
    let file = dir.join("kept").join(name);
    if young(&file, days) {
        if let Ok(b) = fs::read(&file) {
            return Ok(b);
        }
    }
    match ask(url, form).await {
        Ok(b) => {
            keep(&file, &b);
            Ok(b)
        }
        Err(e) => fs::read(&file).map_err(|_| e),
    }
}

/// Failing to keep a copy is no reason to fail: it is fetched again next time.
pub fn keep(file: &PathBuf, bytes: &[u8]) {
    static COUNT: std::sync::atomic::AtomicU64 = std::sync::atomic::AtomicU64::new(0);
    let n = COUNT.fetch_add(1, std::sync::atomic::Ordering::Relaxed);
    let new = file.with_extension(format!("new{n}"));
    let _ = file.parent().map(fs::create_dir_all);
    if fs::write(&new, bytes).is_err() || fs::rename(&new, file).is_err() {
        let _ = fs::remove_file(&new);
    }
}

/// `form` sends an empty form instead of a plain question, because a few websites only answer that.
pub async fn ask(url: &str, form: bool) -> Result<Vec<u8>, String> {
    let url = Url::parse(url).ok().filter(|u| u.scheme() == "https" && u.port().is_none() && u.username().is_empty()).ok_or("That address can't be used.")?;
    static CLIENT: OnceLock<reqwest::Client> = OnceLock::new();
    // A map asks for many small pictures at once. The website gets them a few at a time.
    static TURNS: Semaphore = Semaphore::const_new(6);
    let client = match CLIENT.get() {
        Some(c) => c,
        None => {
            let c = reqwest::Client::builder()
                .user_agent(concat!("LODEST4R/", env!("CARGO_PKG_VERSION")))
                .redirect(reqwest::redirect::Policy::none())
                .gzip(true)
                .timeout(Duration::from_secs(90))
                .build()
                .map_err(|_| "The connection couldn't be started.".to_string())?;
            CLIENT.get_or_init(|| c)
        }
    };
    let _turn = TURNS.acquire().await.map_err(|e| e.to_string())?;
    let mut answer = (if form { client.post(url).header("content-length", "0") } else { client.get(url) }).send().await.map_err(|e| if e.is_timeout() { "The website took too long to answer." } else { "The website couldn't be reached. Are you online?" }.to_string())?;
    if !answer.status().is_success() {
        return Err(format!("The website answered with error {}.", answer.status().as_u16()));
    }
    let mut bytes = Vec::new();
    while let Some(part) = answer.chunk().await.map_err(|_| "The answer broke off.".to_string())? {
        bytes.extend_from_slice(&part);
        if bytes.len() > LARGEST {
            return Err("The answer was far too long.".into());
        }
    }
    Ok(bytes)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn keeps_only_under_plain_names() {
        assert!(check("pins-2.json").is_ok());
        for bad in ["", "../state.json", "a/b", "a\\b", ".hidden", "a..b", "Upper", "c:x"] {
            assert!(check(bad).is_err(), "{bad}");
        }
    }

    #[tokio::test]
    async fn uses_the_copy_and_never_a_plain_address() {
        let d = std::env::temp_dir().join(format!("lodest4r-kept-{}", std::process::id()));
        assert!(get(&d, "x.json", "http://example.com/", 1, false).await.is_err());
        keep(&d.join("kept").join("x.json"), b"old");
        assert_eq!(get(&d, "x.json", "http://example.com/", 1, false).await.unwrap(), b"old");
        // Too old, but the website can't be asked, so the old copy still helps.
        assert_eq!(get(&d, "x.json", "http://example.com/", 0, false).await.unwrap(), b"old");
        fs::remove_dir_all(d).unwrap();
    }
}
