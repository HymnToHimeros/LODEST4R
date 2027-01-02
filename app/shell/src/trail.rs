//! Finds the link to the pull history that a game leaves on this PC when the person opens the history in it.
//! It only reads files the game wrote, and only gives back links to that history. It never touches the running game.
//! Where each game keeps it is written in `connections/trails.json`, which is built into the program, so no page can name a file.

use std::{
    fs,
    path::{Path, PathBuf},
    time::SystemTime,
};

/// The game names its own folder near the top of its log.
const HEAD: u64 = 1 << 20;
/// A browser cache of this kind ends at about 64 MB. A log rarely gets that long.
const MOST: u64 = 80 << 20;
/// Old links pile up. The newest few are enough.
const LINKS: usize = 12;
/// How much of a log is looked through while the game runs. A link that was just written stands at its end.
const LATELY: u64 = 8 << 20;

/// Where one game leaves its link.
#[derive(Default, serde::Deserialize)]
#[serde(rename_all = "camelCase", default)]
struct Trail {
    name: String,
    /// How the link begins, and what else has to be in it.
    start: String,
    must: Vec<String>,
    /// Kept in the browser cache inside this folder of the game. The game's logs, below LocalLow, name the folder.
    data: Option<String>,
    logs: Vec<String>,
    /// Where the launcher notes down the place of the game, and under what.
    launcher: String,
    product: String,
    /// Kept in a log of its own: below LocalLow, or inside the game if there are places the game can be in.
    files: Vec<String>,
    folders: Vec<String>,
    installed: String,
    /// The one who reads it takes the last link in the text.
    oldest_first: bool,
}

const TRAILS: &str = include_str!("../../../connections/trails.json");
fn trail(game: &str) -> Option<Trail> {
    serde_json::from_str::<std::collections::HashMap<String, Trail>>(TRAILS).ok()?.remove(game)
}

const OPEN_IT: &str = "Open the pull history in the game once, wait until the list is there, then try again.";

/// The links, newest first, one on each line. `quick` only looks where a new one would be, because that is done again and again while the game runs.
pub fn find(game: &str, quick: bool) -> Result<String, String> {
    let home = std::env::var_os("USERPROFILE").map(PathBuf::from).ok_or("Windows didn't say where your files are.")?.join("AppData").join("LocalLow");
    let game = trail(game).ok_or("LODEST4R doesn't know how this game keeps its history.")?;
    let links = match &game.data {
        Some(data) => in_cache(&game, data, &home, quick)?,
        None => in_logs(&game, places(&game, &home), if quick { LATELY } else { MOST })?,
    };
    Ok(links.join("\n"))
}

fn in_cache(game: &Trail, data: &str, home: &Path, quick: bool) -> Result<Vec<String>, String> {
    let mut folders: Vec<PathBuf> = newest_first(game.logs.iter().map(|n| home.join(n)).collect())
        .iter()
        .filter_map(|log| folder_in(&String::from_utf8_lossy(&read(log, HEAD).ok()?), data))
        .collect();
    folders.extend(launcher(&game.launcher, &game.product).into_iter().map(|p| p.join(data)));
    folders.retain(|f| f.is_dir());
    if folders.is_empty() {
        return Err(format!("LODEST4R couldn't find where the game is installed. {OPEN_IT}"));
    }
    let mut caches = newest_first(folders.iter().flat_map(|f| caches(&f.join("webCaches"))).collect());
    if quick { caches.truncate(1); }
    if caches.is_empty() {
        return Err(format!("The game was found, but its history was never opened on this PC. {OPEN_IT}"));
    }
    let mut trouble = None;
    let mut found = Vec::new();
    for cache in caches {
        match read(&cache, MOST) {
            Ok(bytes) => {
                for link in links(&bytes, &game.start).into_iter().filter(|l| game.must.iter().all(|m| l.contains(m.as_str()))) {
                    if !found.contains(&link) {
                        found.push(link);
                    }
                }
            }
            Err(e) => trouble = Some(e),
        }
        if found.len() >= LINKS {
            break;
        }
    }
    found.truncate(LINKS);
    match (found.is_empty(), trouble) {
        (true, Some(e)) => Err(format!("The game's file with the link couldn't be read. Close the game and try again. {e}")),
        (true, None) => Err(format!("The game was found, but it holds no link to your history. {OPEN_IT}")),
        _ => Ok(found),
    }
}

fn in_logs(game: &Trail, places: Vec<PathBuf>, most: u64) -> Result<Vec<String>, String> {
    let Trail { name, start, .. } = game;
    let logs = newest_first(places);
    if logs.is_empty() {
        return Err(format!("LODEST4R couldn't find the file {name} writes its link into. {OPEN_IT}"));
    }
    for log in logs {
        let mut bytes = read_end(&log, most).map_err(|e| format!("The file {name} writes its link into couldn't be read. {e}"))?;
        let mut found = links(&bytes, start);
        if found.is_empty() {
            // Some games write it so that it can't be read as it is. Whether a byte is odd says how it was changed.
            bytes.iter_mut().for_each(|b| *b ^= if *b % 2 == 1 { 0xa5 } else { 0xef });
            found = links(&bytes, start);
        }
        if !found.is_empty() {
            found.truncate(LINKS);
            if game.oldest_first {
                found.reverse();
            }
            return Ok(found);
        }
    }
    Err(format!("{name} was found, but it wrote down no link to your history. {OPEN_IT}"))
}

/// `webCaches/<version>/Cache/Cache_Data/data_2`. Older versions of the games had no folder for the version.
fn caches(web: &Path) -> Vec<PathBuf> {
    let end = Path::new("Cache").join("Cache_Data").join("data_2");
    let versions = fs::read_dir(web).into_iter().flatten().flatten().map(|e| e.path().join(&end));
    versions.chain([web.join(&end)]).collect()
}

/// Only those that are there.
fn newest_first(files: Vec<PathBuf>) -> Vec<PathBuf> {
    let mut all: Vec<(SystemTime, PathBuf)> = files.into_iter().filter_map(|p| fs::metadata(&p).ok().filter(|m| m.is_file()).map(|m| (m.modified().unwrap_or(SystemTime::UNIX_EPOCH), p))).collect();
    all.sort_by(|a, b| b.0.cmp(&a.0));
    all.dedup_by(|a, b| a.1 == b.1);
    all.into_iter().map(|(_, p)| p).collect()
}

/// Opened so that the game can go on writing to it.
fn read(file: &Path, most: u64) -> std::io::Result<Vec<u8>> {
    let mut bytes = Vec::new();
    std::io::Read::read_to_end(&mut std::io::Read::take(fs::File::open(file)?, most), &mut bytes)?;
    Ok(bytes)
}

/// The newest lines of a log stand at its end.
fn read_end(file: &Path, most: u64) -> std::io::Result<Vec<u8>> {
    use std::io::{Read, Seek, SeekFrom};
    let mut f = fs::File::open(file)?;
    let size = f.metadata()?.len();
    f.seek(SeekFrom::Start(size.saturating_sub(most)))?;
    let mut bytes = Vec::new();
    f.take(most).read_to_end(&mut bytes)?;
    Ok(bytes)
}

/// The last folder of that name a log speaks of, with everything before it back to the drive.
fn folder_in(log: &str, name: &str) -> Option<PathBuf> {
    log.lines().rev().find_map(|line| {
        let before = &line[..line.rfind(name)?];
        let drive = before.rfind(":/").max(before.rfind(":\\"))?.checked_sub(1)?;
        before.as_bytes()[drive].is_ascii_alphabetic().then(|| PathBuf::from(format!("{}{name}", &before[drive..]).replace('/', std::path::MAIN_SEPARATOR_STR)))
    })
}

/// Every address in the bytes that begins like this, the last one first, each only once.
fn links(bytes: &[u8], start: &str) -> Vec<String> {
    let mut found: Vec<String> = Vec::new();
    let mut end = bytes.len();
    while let Some(at) = bytes[..end].windows(start.len()).rposition(|w| w == start.as_bytes()) {
        let link: String = bytes[at..end].iter().take_while(|b| b.is_ascii_graphic() && !b"\"'<>\\".contains(b)).map(|b| *b as char).collect();
        if !found.contains(&link) {
            found.push(link);
        }
        end = at;
    }
    found
}

/// Where a log can be: at its one place, or wherever Windows noted the game down and the usual places on each drive.
fn places(game: &Trail, home: &Path) -> Vec<PathBuf> {
    let mut folders = vec![];
    if game.folders.is_empty() {
        folders.push(home.to_path_buf());
    } else {
        folders.extend(installed(&game.installed));
        for drive in ('A'..='Z').map(|c| PathBuf::from(format!("{c}:\\"))).filter(|d| d.is_dir()) {
            folders.extend(game.folders.iter().map(|f| drive.join(f)));
        }
    }
    folders.iter().flat_map(|f| game.files.iter().map(move |x| f.join(x))).collect()
}

/// What Windows' own list of settings says about where programs are. Shared with `start.rs`.
#[cfg(windows)]
pub mod notes {
    use std::path::PathBuf;

    use windows::{
        core::{HSTRING, PWSTR},
        Win32::{
            Foundation::ERROR_SUCCESS,
            System::Registry::{RegCloseKey, RegEnumKeyExW, RegGetValueW, RegOpenKeyExW, HKEY, HKEY_CURRENT_USER, HKEY_LOCAL_MACHINE, KEY_READ, RRF_RT_REG_SZ},
        },
    };

    fn text(root: HKEY, key: &str, name: &str) -> Option<String> {
        let mut letters = [0u16; 1024];
        let mut size = size_of_val(&letters) as u32;
        let done = unsafe { RegGetValueW(root, &HSTRING::from(key), &HSTRING::from(name), RRF_RT_REG_SZ, None, Some(letters.as_mut_ptr().cast()), Some(&mut size)) };
        (done == ERROR_SUCCESS).then(|| String::from_utf16_lossy(&letters[..(size as usize / 2).saturating_sub(1)])).filter(|t| !t.is_empty())
    }

    fn below(root: HKEY, key: &str) -> Vec<String> {
        let mut open = HKEY::default();
        if unsafe { RegOpenKeyExW(root, &HSTRING::from(key), None, KEY_READ, &mut open) } != ERROR_SUCCESS {
            return vec![];
        }
        let mut names = Vec::new();
        for n in 0..4096 {
            let mut letters = [0u16; 256];
            let mut size = letters.len() as u32;
            if unsafe { RegEnumKeyExW(open, n, Some(PWSTR(letters.as_mut_ptr())), &mut size, None, None, None, None) } != ERROR_SUCCESS {
                break;
            }
            names.push(String::from_utf16_lossy(&letters[..size as usize]));
        }
        let _ = unsafe { RegCloseKey(open) };
        names
    }

    /// Where the launcher put the game. It keeps a list for each of its own versions.
    pub fn launcher(all: &str, product: &str) -> Vec<PathBuf> {
        below(HKEY_CURRENT_USER, all).iter().filter_map(|v| text(HKEY_CURRENT_USER, &format!(r"{all}\{v}\{product}"), "GameInstallPath")).map(PathBuf::from).collect()
    }

    const LISTS: [(HKEY, &str); 3] = [(HKEY_LOCAL_MACHINE, r"SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall"), (HKEY_LOCAL_MACHINE, r"SOFTWARE\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall"), (HKEY_CURRENT_USER, r"SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall")];

    fn folder(root: HKEY, key: &str) -> Option<PathBuf> {
        text(root, key, "InstallPath").or_else(|| text(root, key, "InstallLocation")).map(PathBuf::from).or_else(|| {
            // Some only name their icon, which lies beside the program. A number may follow it.
            let icon = text(root, key, "DisplayIcon")?;
            PathBuf::from(icon.rsplit_once(',').map_or(icon.as_str(), |(file, _)| file).trim_matches('"')).parent().map(PathBuf::from)
        })
    }

    /// The folder of the program with exactly this entry in Windows' list of what can be uninstalled.
    pub fn entry(name: &str) -> Vec<PathBuf> {
        LISTS.iter().filter_map(|(root, list)| folder(*root, &format!(r"{list}\{name}"))).collect()
    }

    /// Where programs whose name holds this word are, by the same list.
    pub fn installed(word: &str) -> Vec<PathBuf> {
        LISTS
            .iter()
            .flat_map(|(root, list)| below(*root, list).into_iter().map(move |name| (*root, format!(r"{list}\{name}"))))
            .filter(|(root, key)| text(*root, key, "DisplayName").is_some_and(|t| t.to_lowercase().contains(word)))
            .filter_map(|(root, key)| folder(root, &key))
            .collect()
    }
}
#[cfg(not(windows))]
pub mod notes {
    use std::path::PathBuf;
    pub fn launcher(_: &str, _: &str) -> Vec<PathBuf> {
        vec![]
    }
    pub fn entry(_: &str) -> Vec<PathBuf> {
        vec![]
    }
    pub fn installed(_: &str) -> Vec<PathBuf> {
        vec![]
    }
}
use notes::{installed, launcher};

#[cfg(test)]
mod tests {
    use super::*;

    fn made_up() -> Trail {
        Trail { name: "Game".into(), start: "https://".into(), must: vec!["key=".into(), "game=mine".into()], logs: vec!["Maker/Game/Player.log".into()], data: Some("Game_Data".into()), ..Default::default() }
    }

    #[test]
    fn every_trail_can_be_read() {
        let all: std::collections::HashMap<String, Trail> = serde_json::from_str(TRAILS).unwrap();
        assert!(!all.is_empty());
        for t in all.values() {
            assert!(!t.name.is_empty() && t.start.starts_with("https://"));
            assert!(if t.data.is_some() { !t.logs.is_empty() && !t.must.is_empty() } else { !t.files.is_empty() });
        }
        assert!(trail("nothing").is_none());
    }

    #[test]
    fn finds_the_folder_in_a_log() {
        let log = "Initialize engine\r\n[Subsystems] Discovering at path D:/Games: mine/The Game/Game_Data/UnitySubsystems\r\nsomething else\r\n";
        assert_eq!(folder_in(log, "Game_Data").unwrap().to_string_lossy().replace('\\', "/"), "D:/Games: mine/The Game/Game_Data");
        for bad in ["Game_Data", "ü:/Game_Data", ":/Game_Data"] {
            assert!(folder_in(bad, "Game_Data").is_none());
        }
    }

    #[test]
    fn reads_the_newest_link_of_the_newest_cache() {
        let home = std::env::temp_dir().join(format!("lodest4r-trail-{}", std::process::id()));
        let data = home.join("game").join("Game_Data");
        let link = |key: &str, game: &str| format!("https://example.com/log.html?v=1&key={key}&game={game}#/log");
        let put = |file: PathBuf, text: String| {
            fs::create_dir_all(file.parent().unwrap()).unwrap();
            fs::write(file, text).unwrap();
        };
        let look = || in_cache(&made_up(), "Game_Data", &home, false);
        assert!(look().unwrap_err().contains("where the game is installed"));
        put(home.join("Maker/Game/Player.log"), format!("Loading player data from {}/data.unity3d", data.display()));
        // On Windows the temporary folder has a drive. Elsewhere there is none, so the folder isn't found.
        if cfg!(windows) {
            fs::create_dir_all(&data).unwrap();
            assert!(look().unwrap_err().contains("never opened"));
            put(data.join("webCaches/2.1.0.0/Cache/Cache_Data/data_2"), format!("\0\u{1}1/0/{}\0\0{}\0{}\0", link("old", "mine"), link("new", "mine"), link("other", "yours")));
            assert_eq!(look().unwrap(), [link("new", "mine"), link("old", "mine")]);
            // While the game runs only the newest cache is looked at, though the game holds it open.
            let held = fs::OpenOptions::new().write(true).open(data.join("webCaches/2.1.0.0/Cache/Cache_Data/data_2")).unwrap();
            put(data.join("webCaches/2.0.0.0/Cache/Cache_Data/data_2"), link("older", "mine"));
            fs::OpenOptions::new().write(true).open(data.join("webCaches/2.0.0.0/Cache/Cache_Data/data_2")).unwrap().set_modified(SystemTime::UNIX_EPOCH).unwrap();
            assert_eq!(in_cache(&made_up(), "Game_Data", &home, true).unwrap().len(), 2);
            assert_eq!(look().unwrap().len(), 3);
            drop(held);
        }
        let _ = fs::remove_dir_all(&home);
    }

    #[test]
    fn reads_a_log_that_was_changed() {
        let start = "https://example.com/history.html";
        let plain = format!("line {start}#/record?player_id=1\nline {start}#/record?player_id=2 \"end\"");
        let hidden: Vec<u8> = plain.bytes().map(|b| b ^ if (b ^ 0xa5) % 2 == 1 { 0xa5 } else { 0xef }).collect();
        let file = std::env::temp_dir().join(format!("lodest4r-log-{}", std::process::id()));
        let game = |oldest_first| Trail { name: "Game".into(), start: start.into(), oldest_first, ..Default::default() };
        let (one, two) = (format!("{start}#/record?player_id=1"), format!("{start}#/record?player_id=2"));
        for bytes in [plain.clone().into_bytes(), hidden] {
            fs::write(&file, bytes).unwrap();
            assert_eq!(in_logs(&game(true), vec![file.clone()], MOST).unwrap(), [one.clone(), two.clone()]);
            assert_eq!(in_logs(&game(false), vec![file.clone()], MOST).unwrap(), [two.clone(), one.clone()]);
        }
        fs::write(&file, "nothing").unwrap();
        assert!(in_logs(&game(false), vec![file.clone()], MOST).unwrap_err().contains("no link"));
        let _ = fs::remove_file(&file);
        assert!(in_logs(&game(false), vec![file], MOST).unwrap_err().contains("couldn't find"));
    }
}
