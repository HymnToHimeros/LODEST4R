//! Starts a game the way the person would: its own program, or the launcher it needs. Windows does the starting, as if somebody had
//! pressed the icon twice. Nothing here opens, reads or watches the game once it runs, and nothing in its folder is ever changed.
//! What there is to start is written in `connections/starts.json`, which is built into the program, or picked by the person in a
//! window of Windows' own. So no page of the app can name a program to run.

use std::{
    collections::HashMap,
    fs,
    path::{Path, PathBuf},
    sync::Mutex,
    time::{SystemTime, UNIX_EPOCH},
};

use serde::{Deserialize, Serialize};

use crate::{kept, trail::notes};

/// How one game is found and started.
#[derive(Default, Deserialize)]
#[serde(default)]
struct Game {
    name: String,
    /// Where its launcher notes down the folder of the game, and under what.
    notes: String,
    product: String,
    /// A word in the name Windows lists it under.
    installed: String,
    /// The game's own program, below its folder. Empty if it only runs when its launcher starts it.
    game: Vec<String>,
    /// Where it usually is, on any drive.
    folders: Vec<String>,
    steam: Option<u32>,
    /// A word in the name a second shop lists it under.
    epic: String,
    maker: Maker,
    /// Folders, below that of the game, the game puts its pictures in.
    photos: Vec<String>,
    have: Option<Place>,
    newest: Option<Newest>,
    /// Its program wants administrator rights, so Windows would ask at every start.
    rights: bool,
    /// It has to be told which quality of its files is there, or it sends the person to its launcher.
    quality: bool,
    /// It quits unless its own launcher started it, so LODEST4R can start it without the launcher only through this.
    direct: Option<Direct>,
}

/// How to start a game that checks its own launcher started it, without clicking through that launcher.
#[derive(Default, Deserialize)]
#[serde(default)]
struct Direct {
    /// The game's own program, below the launcher's folder.
    game: Vec<String>,
    /// The "bridge" way: the makers' signed launcher program that the game expects as its parent.
    bridge: String,
    /// What the game is told besides the start slip, worked out here, never handed over by anything.
    args: String,
    /// The "bridge" way: the names whose signature on the launcher program is accepted as genuine.
    makers: Vec<String>,
    /// The window titles that mean the game is up, so the held launcher or shared memory can be let go.
    window: Vec<String>,
    /// The "token" way: the start slip the game reads from shared memory. Present only for games that use it.
    token: Option<Token>,
}

/// The "token" way's constants, all of them the game's own launcher data from the connections file.
#[derive(Default, Deserialize)]
#[serde(default)]
struct Token {
    /// The launcher's key and starting block (base64), as the launcher stores them.
    key: String,
    iv: String,
    /// The fixed last part of the slip the game checks for.
    tail: String,
    /// The start of the shared-memory name.
    section: String,
    /// Two words the slip always carries.
    env: String,
    sub: String,
    /// How many folders up from the game's program its install folder sits.
    up: usize,
}

/// The launcher the makers of the game give out.
#[derive(Default, Deserialize)]
#[serde(default)]
struct Maker {
    name: String,
    installed: String,
    /// The exact name of its entry in Windows' list.
    key: String,
    file: String,
    /// Tells it which game is meant.
    with: String,
    folders: Vec<String>,
}

/// A file beside the game's program that says which version is installed, and where in it: a path into it, or what the line begins with.
#[derive(Deserialize)]
struct Place {
    file: String,
    at: String,
}

#[derive(Deserialize)]
struct Newest {
    url: String,
    now: String,
    soon: String,
}

const GAMES: &str = include_str!("../../../connections/starts.json");
fn games() -> HashMap<String, Game> {
    serde_json::from_str(GAMES).unwrap_or_default()
}
fn game(id: &str) -> Result<Game, String> {
    games().remove(id).ok_or("LODEST4R doesn't know how this game is started.".into())
}

/// What the app gets to know about it.
#[derive(Clone, Debug, Default, PartialEq, Serialize)]
pub struct Found {
    /// "chosen", "steam", "epic", "game" or "maker". Nothing if it wasn't found.
    by: Option<&'static str>,
    /// What gets started, to show it.
    path: String,
    /// The name of the makers' launcher, if it is there.
    maker: Option<String>,
    /// The version that is installed, where that can be read.
    version: Option<String>,
    photos: bool,
    /// It wants administrator rights: "given" if that yes is there, "once" if Windows still has to ask. Nothing where it doesn't matter.
    rights: Option<&'static str>,
    /// This game can be started without its launcher: Some(true) when the person turned that on, Some(false) when it's off. Nothing where it can't.
    direct: Option<bool>,
}

struct Way {
    by: &'static str,
    what: String,
    with: String,
    folder: Option<PathBuf>,
}

fn chosen_file(dir: &Path) -> PathBuf {
    dir.join("starts.json")
}
fn chosen(dir: &Path) -> HashMap<String, PathBuf> {
    fs::read(chosen_file(dir)).ok().and_then(|b| serde_json::from_slice(&b).ok()).unwrap_or_default()
}
fn choose_for(dir: &Path, id: &str, file: Option<&Path>) -> Result<(), String> {
    let mut all = chosen(dir);
    match file {
        Some(f) => all.insert(id.into(), f.into()),
        None => all.remove(id),
    };
    fs::write(chosen_file(dir), serde_json::to_vec(&all).map_err(|e| e.to_string())?).map_err(|e| format!("Your choice couldn't be saved. {e}"))
}

/// The usual places on every drive. Only looked through if nothing noted the place down.
fn on_drives(folders: &[String]) -> impl Iterator<Item = PathBuf> + '_ {
    ('C'..='Z').map(|c| PathBuf::from(format!("{c}:\\"))).filter(|d| d.is_dir()).flat_map(|d| folders.iter().map(move |f| d.join(f)))
}
fn file_in(folders: impl Iterator<Item = PathBuf>, files: &[String]) -> Option<PathBuf> {
    folders.flat_map(|f| files.iter().map(move |x| f.join(x))).find(|p| p.is_file())
}

/// Something a shop put on this PC, from the shop's own notes.
#[derive(Deserialize)]
#[serde(rename_all = "PascalCase", default)]
#[derive(Default)]
struct Item {
    display_name: String,
    install_location: String,
    app_name: String,
    catalog_namespace: String,
    catalog_item_id: String,
}
fn epic(word: &str, notes: &Path) -> Option<Item> {
    if word.is_empty() {
        return None;
    }
    let plain = |t: &str| !t.is_empty() && t.chars().all(|c| c.is_ascii_alphanumeric() || c == '-' || c == '_');
    fs::read_dir(notes).ok()?.flatten().filter(|f| f.path().extension().is_some_and(|e| e == "item")).find_map(|f| {
        let item: Item = serde_json::from_slice(&fs::read(f.path()).ok()?).ok()?;
        (item.display_name.to_lowercase().contains(word) && plain(&item.app_name) && Path::new(&item.install_location).is_dir()).then_some(item)
    })
}
fn epic_link(i: &Item) -> String {
    let whole = [&i.catalog_namespace, &i.catalog_item_id].iter().all(|t| !t.is_empty() && t.chars().all(|c| c.is_ascii_alphanumeric()));
    let id = if whole { format!("{}%3A{}%3A{}", i.catalog_namespace, i.catalog_item_id, i.app_name) } else { i.app_name.clone() };
    format!("com.epicgames.launcher://apps/{id}?action=launch&silent=true")
}
fn epic_notes() -> PathBuf {
    std::env::var_os("ProgramData").map(PathBuf::from).unwrap_or_default().join("Epic").join("EpicGamesLauncher").join("Data").join("Manifests")
}

fn maker(m: &Maker) -> Option<PathBuf> {
    if m.file.is_empty() {
        return None;
    }
    let files = [m.file.clone()];
    let listed = (!m.key.is_empty()).then(|| notes::entry(&m.key)).into_iter().flatten().chain(notes::installed(&m.installed));
    file_in(listed, &files).or_else(|| file_in(on_drives(&m.folders), &files))
}

/// Left behind when this Windows account can't give the permission. Then Windows asks each time, as it always did.
const NEVER: &str = "starts-ask";

fn own(p: PathBuf) -> Way {
    Way { by: "game", with: String::new(), folder: p.parent().map(Path::to_path_buf), what: p.to_string_lossy().into_owned() }
}

/// Is this really a program of that game, by its name?
pub fn belongs(id: &str, file: &Path) -> bool {
    let Ok(g) = game(id) else { return false };
    let name = |p: &Path| p.file_name().map(|n| n.to_string_lossy().to_lowercase());
    file.is_absolute() && file.is_file() && g.game.iter().any(|x| name(Path::new(x)) == name(file))
}

/// What the game's own program is told when it starts. Worked out from its folder, so nobody can hand anything over.
pub fn options(id: &str, file: &Path) -> Result<String, String> {
    Ok(if game(id)?.quality && belongs(id, file) { format!("-krqlv={}", quality(file)) } else { String::new() })
}
/// Its launcher notes down which of the three it has loaded. "hd" is what it loads unless told otherwise.
fn quality(file: &Path) -> &'static str {
    const ALL: [&str; 3] = ["uhd", "hd", "sd"];
    for folder in file.ancestors().skip(1).take(5) {
        let noted = fs::read(folder.join("launcherDownloadConfig.json")).ok().and_then(|b| serde_json::from_slice::<serde_json::Value>(&b).ok());
        let there: Vec<&str> = noted.iter().filter_map(|n| n.get("bundles")?.as_object()).flat_map(|b| b.keys()).filter_map(|k| ALL.into_iter().find(|q| k.eq_ignore_ascii_case(q))).collect();
        if let [one] = there[..] {
            return one;
        }
        if let Some(q) = ALL.into_iter().find(|q| folder.join("launcherDownloadConfig").join(format!("{q}.json")).is_file()) {
            return q;
        }
    }
    "hd"
}

/// Every game on this PC that wants rights and is started by its own program, the wanted one first. One yes is enough for all of them.
fn with_rights(dir: &Path, first: &str) -> Vec<(String, PathBuf)> {
    let mut all: Vec<_> = games().into_iter().filter(|(_, g)| g.rights).filter_map(|(id, g)| {
        let p = PathBuf::from(way(dir, &id, &g).filter(|w| w.by == "chosen" || w.by == "game")?.what);
        belongs(&id, &p).then_some((id, p))
    }).collect();
    all.sort_by_key(|(id, _)| (id != first, id.clone()));
    all
}

/// The newest makers' signed launcher program under its folders, told apart by the version in each folder's name.
fn bridge_exe(folders: &[String], name: &str) -> Option<PathBuf> {
    on_drives(folders)
        .filter(|d| d.is_dir())
        .flat_map(|d| fs::read_dir(d).into_iter().flatten().flatten().collect::<Vec<_>>())
        .filter_map(|f| {
            let exe = f.path().join(name);
            exe.is_file().then(|| (version_key(&f.path()), exe))
        })
        .max_by(|a, b| a.0.cmp(&b.0))
        .map(|(_, p)| p)
}
/// The numbers in a folder name like "1.7.4", so the newest is told from the oldest.
fn version_key(dir: &Path) -> Vec<u32> {
    dir.file_name().and_then(|n| n.to_str()).map(|n| n.split('.').filter_map(|p| p.parse().ok()).collect()).unwrap_or_default()
}

fn direct_file(dir: &Path) -> PathBuf {
    dir.join("direct.json")
}
fn direct_list(dir: &Path) -> Vec<String> {
    fs::read(direct_file(dir)).ok().and_then(|b| serde_json::from_slice(&b).ok()).unwrap_or_default()
}
/// Has the person turned on starting this game without its launcher?
pub fn direct_on(dir: &Path, id: &str) -> bool {
    direct_list(dir).iter().any(|x| x == id)
}
pub fn set_direct(dir: &Path, id: &str, on: bool) -> Result<(), String> {
    if on && game(id)?.direct.is_none() {
        return Err("This game is always started through its launcher.".into());
    }
    let mut all = direct_list(dir);
    all.retain(|x| x != id);
    if on {
        all.push(id.into());
    }
    fs::write(direct_file(dir), serde_json::to_vec(&all).map_err(|e| e.to_string())?).map_err(|e| format!("Your choice couldn't be saved. {e}"))
}

/// The game's own program: what the person chose for it, else found under the launcher's folders.
fn direct_exe(dir: &Path, id: &str, g: &Game, d: &Direct) -> Option<PathBuf> {
    chosen(dir).remove(id).filter(|p| p.is_file()).or_else(|| file_in(on_drives(&g.maker.folders), &d.game))
}

/// That folder, `up` steps above the game's program.
fn up_dir(exe: &Path, up: usize) -> Option<PathBuf> {
    let mut p = exe;
    for _ in 0..up {
        p = p.parent()?;
    }
    Some(p.to_path_buf())
}

/// A steady id for this computer, made once with Windows' random source and kept beside the other settings.
fn device_id(dir: &Path) -> Result<String, String> {
    let file = dir.join("direct-device.txt");
    if let Some(saved) = fs::read_to_string(&file).ok().map(|s| s.trim().to_string()).filter(|s| s.len() == 32 && s.chars().all(|c| c.is_ascii_hexdigit())) {
        return Ok(saved);
    }
    let fresh = fresh_code()?;
    let _ = fs::write(&file, &fresh);
    Ok(fresh)
}
#[cfg(windows)]
fn fresh_code() -> Result<String, String> {
    crate::direct::code()
}
#[cfg(not(windows))]
fn fresh_code() -> Result<String, String> {
    Err("This only works on Windows.".into())
}

/// Starts a game that checks its own launcher, without that launcher: either through the makers' own signed program held still
/// (the "bridge" way), or by leaving the start slip in shared memory the way the launcher would (the "token" way).
/// `may_ask` lets Windows ask once for the rights the game wants; the already-asked second try passes false.
pub fn direct(dir: &Path, id: &str, may_ask: bool) -> Result<&'static str, String> {
    let g = game(id)?;
    let d = g.direct.as_ref().ok_or_else(|| format!("{} can't be started that way.", g.name))?;
    let exe = direct_exe(dir, id, &g, d).ok_or_else(|| format!("LODEST4R couldn't find {} on this PC. Open Settings, Games and choose its program once.", g.name))?;
    let outcome = if let Some(tk) = &d.token {
        let install = up_dir(&exe, tk.up).ok_or_else(|| format!("LODEST4R couldn't work out where {} is installed.", g.name))?;
        let install = install.to_string_lossy();
        let device = device_id(dir)?;
        let t = crate::direct::Token { key_b64: &tk.key, iv_b64: &tk.iv, tail: &tk.tail, section: &tk.section, env: &tk.env, sub_platform: &tk.sub, install_dir: &install, device: &device };
        crate::direct::token(&exe, &d.args, &t, &d.window)
    } else {
        let bridge = bridge_exe(&g.maker.folders, &d.bridge).ok_or_else(|| format!("LODEST4R couldn't find the {} launcher on this PC.", g.name))?;
        crate::direct::bridged(&bridge, &exe, &d.args, &d.makers, &d.window, &|p| crate::play::signed(p))
    };
    match outcome {
        Ok(()) => Ok("direct"),
        Err(crate::direct::Fail::NeedsAdmin) if may_ask => ask_admin(dir, id).map(|()| "direct"),
        Err(crate::direct::Fail::NeedsAdmin) => Err(format!("{} needs Windows' permission, and it wasn't given.", g.name)),
        Err(crate::direct::Fail::Else(e)) => Err(e),
    }
}
#[cfg(windows)]
fn ask_admin(dir: &Path, id: &str) -> Result<(), String> {
    // The elevated copy starts before the settings are known, so the settings folder rides along as hex.
    let where_ = hex_of(dir.to_string_lossy().as_bytes());
    match crate::permit::as_admin(&crate::helper::program()?, &format!("direct {id} {where_}"))? {
        0 => Ok(()),
        _ => Err("The game didn't start.".into()),
    }
}
#[cfg(not(windows))]
fn ask_admin(_: &Path, _: &str) -> Result<(), String> {
    Err("This only works on Windows.".into())
}

/// Plain hex, for carrying a settings-folder path safely on the command line to the elevated copy.
pub fn hex_of(bytes: &[u8]) -> String {
    bytes.iter().map(|b| format!("{b:02x}")).collect()
}
pub fn from_hex(s: &str) -> Option<Vec<u8>> {
    (s.len() % 2 == 0).then(|| ()).and_then(|()| (0..s.len()).step_by(2).map(|i| u8::from_str_radix(&s[i..i + 2], 16).ok()).collect())
}

/// What the person chose comes first, then the shop it came from, then the game itself, then its launcher.
fn way(dir: &Path, id: &str, g: &Game) -> Option<Way> {
    if let Some(p) = chosen(dir).remove(id).filter(|p| p.is_file()) {
        return Some(Way { by: "chosen", with: String::new(), folder: p.parent().map(Path::to_path_buf), what: p.to_string_lossy().into_owned() });
    }
    // A shop's copy that would open its launcher first is started by its own program instead.
    if g.quality {
        let steam = g.steam.map(|app| notes::entry(&format!("Steam App {app}"))).into_iter().flatten();
        if let Some(p) = file_in(steam.chain(epic(&g.epic, &epic_notes()).map(|i| i.install_location.into())), &g.game[..1]) {
            return Some(own(p));
        }
    }
    if let Some(app) = g.steam {
        if let Some(folder) = notes::entry(&format!("Steam App {app}")).into_iter().find(|f| f.is_dir()) {
            return Some(Way { by: "steam", what: format!("steam://rungameid/{app}"), with: String::new(), folder: Some(folder) });
        }
    }
    if let Some(item) = epic(&g.epic, &epic_notes()) {
        return Some(Way { by: "epic", what: epic_link(&item), with: String::new(), folder: Some(item.install_location.into()) });
    }
    let listed = notes::launcher(&g.notes, &g.product).into_iter().chain((!g.installed.is_empty()).then(|| notes::installed(&g.installed)).into_iter().flatten());
    if let Some(p) = file_in(listed, &g.game).or_else(|| file_in(on_drives(&g.folders), &g.game)) {
        return Some(own(p));
    }
    maker(&g.maker).map(|p| Way { by: "maker", with: g.maker.with.clone(), folder: None, what: p.to_string_lossy().into_owned() })
}

/// The folders the game itself can be in, seen from what was found.
fn inside(way: &Way, g: &Game) -> Vec<PathBuf> {
    let Some(f) = &way.folder else { return vec![] };
    let mut all = vec![f.clone()];
    all.extend(g.game.iter().filter_map(|x| Path::new(x).parent()).filter(|p| !p.as_os_str().is_empty()).map(|p| f.join(p)));
    all
}

fn version_in(text: &str, at: &str) -> Option<String> {
    let found = if at.starts_with('/') { serde_json::from_str::<serde_json::Value>(text).ok()?.pointer(at)?.as_str()?.to_string() } else { text.lines().find_map(|l| l.trim().strip_prefix(at))?.trim().to_string() };
    (!found.is_empty() && found.len() < 24 && found.chars().all(|c| c.is_ascii_digit() || c == '.')).then_some(found)
}
fn version(folders: &[PathBuf], have: &Place) -> Option<String> {
    folders.iter().find_map(|f| {
        let file = f.join(&have.file);
        if fs::metadata(&file).ok()?.len() > 1 << 20 {
            return None;
        }
        version_in(&String::from_utf8_lossy(&fs::read(file).ok()?), &have.at)
    })
}

/// Where each game keeps its pictures, so the disk isn't searched for every single one.
static PHOTOS: Mutex<Option<HashMap<String, Vec<PathBuf>>>> = Mutex::new(None);

pub fn look(dir: &Path, id: &str) -> Result<Found, String> {
    let g = game(id)?;
    let way = way(dir, id, &g);
    let folders = way.as_ref().map(|w| inside(w, &g)).unwrap_or_default();
    let photos: Vec<PathBuf> = folders.iter().flat_map(|f| g.photos.iter().map(move |p| f.join(p))).filter(|p| p.is_dir()).collect();
    let found = Found {
        by: way.as_ref().map(|w| w.by),
        path: way.as_ref().filter(|w| !w.what.contains("://")).map(|w| w.what.clone()).unwrap_or_default(),
        maker: maker(&g.maker).map(|_| g.maker.name.clone()),
        version: g.have.as_ref().and_then(|h| version(&folders, h)),
        photos: !photos.is_empty(),
        rights: way.as_ref().filter(|w| g.rights && !dir.join(NEVER).exists() && belongs(id, Path::new(&w.what))).map(|w| if crate::play::allowed(id, Path::new(&w.what)) { "given" } else { "once" }),
        direct: g.direct.as_ref().map(|_| direct_on(dir, id)),
    };
    PHOTOS.lock().unwrap().get_or_insert_default().insert(id.into(), photos);
    Ok(found)
}

/// `through` opens the makers' launcher instead, for an update.
pub fn start(dir: &Path, id: &str, through: bool) -> Result<&'static str, String> {
    let g = game(id)?;
    // Started without its launcher, if the game can be and the person turned that on. The launcher stays the way for an update.
    if !through && g.direct.is_some() && direct_on(dir, id) {
        return direct(dir, id, true);
    }
    let missing = || format!("LODEST4R couldn't find {} on this PC. Choose the file you start it with.", g.name);
    let way = if through { maker(&g.maker).map(|p| Way { by: "maker", with: g.maker.with.clone(), folder: None, what: p.to_string_lossy().into_owned() }).ok_or(format!("LODEST4R couldn't find {} on this PC.", g.maker.name))? } else { way(dir, id, &g).ok_or_else(missing)? };
    let options = options(id, Path::new(&way.what))?;
    let never = dir.join(NEVER);
    if g.rights && !through && !never.exists() {
        let all = with_rights(dir, id);
        if all.first().is_some_and(|(x, _)| x == id) {
            if crate::play::play(&all).map_err(|e| format!("{} wasn't started. {e}", g.name))? {
                return Ok(way.by);
            }
            let _ = fs::write(never, "");
        }
    }
    let with = if options.is_empty() { &way.with } else { &options };
    let beside = if way.what.contains("://") { None } else { Path::new(&way.what).parent().map(Path::to_path_buf) };
    imp::run(&way.what, with, beside.as_deref()).map(|()| way.by).map_err(|e| format!("{} wasn't started. {e}", g.name))
}

/// Lets the person pick the file in a window of Windows' own. False if they closed it.
pub fn choose(dir: &Path, id: &str, owner: isize) -> Result<bool, String> {
    let g = game(id)?;
    let Some(file) = imp::pick(&format!("What starts {}?", g.name), owner)? else { return Ok(false) };
    if !fits(&file) {
        return Err("That can't be started. Choose the program or its icon.".into());
    }
    choose_for(dir, id, Some(&file)).map(|()| true)
}
/// A program, or an icon that leads to one.
fn fits(file: &Path) -> bool {
    file.is_file() && file.extension().is_some_and(|e| ["exe", "lnk", "url"].iter().any(|x| e.eq_ignore_ascii_case(x)))
}
pub fn unchoose(dir: &Path, id: &str) -> Result<(), String> {
    choose_for(dir, id, None)
}

#[derive(Debug, PartialEq, Serialize)]
pub struct Versions {
    now: String,
    /// The next one, while it can be loaded ahead.
    soon: Option<String>,
}
fn versions(text: &str, n: &Newest) -> Option<Versions> {
    Some(Versions { now: version_in(text, &n.now)?, soon: version_in(text, &n.soon) })
}
/// Which version the makers give out now. They are asked for nothing but that, without a login or anything about the person.
pub async fn newest(id: &str) -> Result<Option<Versions>, String> {
    let Some(n) = game(id)?.newest else { return Ok(None) };
    // Some of them hand out an old answer for weeks unless the question is new.
    let url = format!("{}{}_t={}", n.url, if n.url.contains('?') { '&' } else { '?' }, SystemTime::now().duration_since(UNIX_EPOCH).unwrap_or_default().as_secs());
    let bytes = kept::ask(&url, false).await?;
    versions(&String::from_utf8_lossy(&bytes), &n).map(Some).ok_or("The answer about the newest version couldn't be read.".into())
}

#[derive(Debug, PartialEq, Serialize)]
pub struct Photo {
    name: String,
    at: u64,
}
const MOST: usize = 400;

/// The pictures somebody took in the game since then, oldest first. They are only looked at.
pub fn photos(id: &str, since: u64) -> Vec<Photo> {
    let folders = PHOTOS.lock().unwrap().as_ref().and_then(|p| p.get(id).cloned()).unwrap_or_default();
    photos_in(&folders, since)
}
fn picture(file: &Path) -> bool {
    file.extension().is_some_and(|e| ["png", "jpg", "jpeg"].iter().any(|x| e.eq_ignore_ascii_case(x)))
}
fn photos_in(folders: &[PathBuf], since: u64) -> Vec<Photo> {
    let mut all: Vec<Photo> = folders
        .iter()
        .flat_map(|f| fs::read_dir(f).into_iter().flatten().flatten())
        .filter(|f| picture(&f.path()))
        .filter_map(|f| {
            let at = f.metadata().ok().filter(|m| m.is_file())?.modified().ok()?.duration_since(UNIX_EPOCH).ok()?.as_millis() as u64;
            (at >= since).then(|| Some(Photo { name: f.file_name().into_string().ok()?, at }))?
        })
        .collect();
    all.sort_by_key(|p| p.at);
    all.drain(..all.len().saturating_sub(MOST));
    all
}
/// Read by its bare name, so nothing outside those folders can be asked for.
pub fn photo(id: &str, name: &str) -> Result<Vec<u8>, String> {
    let folders = PHOTOS.lock().unwrap().as_ref().and_then(|p| p.get(id).cloned()).unwrap_or_default();
    photo_in(&folders, name)
}
fn photo_in(folders: &[PathBuf], name: &str) -> Result<Vec<u8>, String> {
    if name.contains(['/', '\\', ':']) || name.contains("..") || !picture(Path::new(name)) {
        return Err("That isn't one of the game's pictures.".into());
    }
    folders.iter().find_map(|f| fs::read(f.join(name)).ok()).ok_or("That picture is gone.".into())
}

#[cfg(windows)]
mod imp {
    use std::path::{Path, PathBuf};

    use windows::{
        core::{w, HSTRING, PCWSTR},
        Win32::{
            Foundation::HWND,
            System::Com::{CoCreateInstance, CoInitializeEx, CoTaskMemFree, CoUninitialize, CLSCTX_INPROC_SERVER, COINIT_APARTMENTTHREADED, COINIT_DISABLE_OLE1DDE},
            UI::{
                Shell::{Common::COMDLG_FILTERSPEC, FileOpenDialog, IFileOpenDialog, ShellExecuteW, FOS_FILEMUSTEXIST, FOS_FORCEFILESYSTEM, FOS_NODEREFERENCELINKS, SIGDN_FILESYSPATH},
                WindowsAndMessaging::SW_SHOWNORMAL,
            },
        },
    };

    /// Both jobs below need this part of Windows, and only for as long as they run. They get a thread of their own, because it can't be shared.
    fn with_windows<T: Send>(job: impl FnOnce() -> T + Send) -> T {
        std::thread::scope(|s| {
            s.spawn(|| {
                let on = unsafe { CoInitializeEx(None, COINIT_APARTMENTTHREADED | COINIT_DISABLE_OLE1DDE) }.is_ok();
                let got = job();
                if on {
                    unsafe { CoUninitialize() };
                }
                got
            })
            .join()
            .expect("the job doesn't panic")
        })
    }

    /// The same as pressing its icon twice. If the game wants more rights, Windows itself asks the person.
    pub fn run(what: &str, with: &str, folder: Option<&Path>) -> Result<(), String> {
        let (what, with, folder) = (HSTRING::from(what), HSTRING::from(with), folder.map(|f| HSTRING::from(f.as_os_str())));
        // SAFETY: every text lives until the call is over.
        let said = with_windows(|| unsafe { ShellExecuteW(None, w!("open"), &what, &with, folder.as_ref().map_or(PCWSTR::null(), |f| PCWSTR(f.as_ptr())), SW_SHOWNORMAL) }.0 as usize);
        match said {
            33.. => Ok(()),
            5 => Err("Windows asked whether it may, and the answer was no.".into()),
            2 | 3 => Err("The file isn't there any more.".into()),
            n => Err(format!("Windows answered with error {n}.")),
        }
    }

    pub fn pick(title: &str, owner: isize) -> Result<Option<PathBuf>, String> {
        let title = HSTRING::from(title);
        with_windows(|| {
            let ask = || -> windows::core::Result<Option<PathBuf>> {
                unsafe {
                    let d: IFileOpenDialog = CoCreateInstance(&FileOpenDialog, None, CLSCTX_INPROC_SERVER)?;
                    d.SetTitle(&title)?;
                    d.SetOptions(d.GetOptions()? | FOS_FORCEFILESYSTEM | FOS_FILEMUSTEXIST | FOS_NODEREFERENCELINKS)?;
                    d.SetFileTypes(&[COMDLG_FILTERSPEC { pszName: w!("Programs and their icons"), pszSpec: w!("*.exe;*.lnk;*.url") }])?;
                    // Closing it without a choice is an answer too.
                    if d.Show(Some(HWND(owner as *mut _))).is_err() {
                        return Ok(None);
                    }
                    let name = d.GetResult()?.GetDisplayName(SIGDN_FILESYSPATH)?;
                    let path = name.to_string().ok().map(PathBuf::from);
                    CoTaskMemFree(Some(name.0.cast()));
                    Ok(path)
                }
            };
            ask().map_err(|e| format!("Windows couldn't show the files. {}", e.message()))
        })
    }
}

#[cfg(not(windows))]
mod imp {
    use std::path::{Path, PathBuf};
    pub fn run(_: &str, _: &str, _: Option<&Path>) -> Result<(), String> {
        Err("This only works on Windows.".into())
    }
    pub fn pick(_: &str, _: isize) -> Result<Option<PathBuf>, String> {
        Err("This only works on Windows.".into())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn folder(name: &str) -> PathBuf {
        let d = std::env::temp_dir().join(format!("lodest4r-start-{name}-{}", std::process::id()));
        let _ = fs::remove_dir_all(&d);
        fs::create_dir_all(&d).unwrap();
        d
    }

    #[test]
    fn every_game_can_be_read() {
        let all: HashMap<String, Game> = serde_json::from_str(GAMES).unwrap();
        assert_eq!(all.len(), 6);
        for (id, g) in &all {
            assert!(!g.name.is_empty() && !g.maker.name.is_empty() && !g.maker.file.is_empty(), "{id}");
            // Every word is looked for in small letters.
            for word in [&g.epic, &g.installed, &g.maker.installed] {
                assert_eq!(**word, word.to_lowercase(), "{id}");
            }
            assert_eq!(g.have.is_some(), g.newest.is_some(), "{id}");
            assert!(!(g.rights || g.quality) || !g.game.is_empty(), "{id}");
            assert!(g.newest.as_ref().is_none_or(|n| n.url.starts_with("https://") && n.now.starts_with('/') && n.soon.starts_with('/')), "{id}");
        }
        assert!(game("nothing").is_err());
    }

    #[test]
    fn what_was_chosen_comes_first_and_can_be_taken_back() {
        let d = folder("chosen");
        let (id, g) = games().into_iter().find(|(_, g)| g.have.as_ref().is_some_and(|h| h.at.ends_with('=')) && !g.photos.is_empty()).unwrap();
        let exe = d.join("Some Game.exe");
        fs::write(&exe, b"").unwrap();
        assert!(fits(&exe) && !fits(&d) && !fits(&d.join("gone.exe")) && !fits(&d.join("starts.json")));
        choose_for(&d, &id, Some(&exe)).unwrap();
        let have = g.have.as_ref().unwrap();
        fs::write(d.join(&have.file), format!("[General]\r\nchannel=1\r\n{}7.3.0\r\n", have.at)).unwrap();
        fs::create_dir_all(d.join(&g.photos[0])).unwrap();
        let found = look(&d, &id).unwrap();
        assert_eq!((found.by, found.version.as_deref(), found.photos), (Some("chosen"), Some("7.3.0"), true));
        assert_eq!(found.path, exe.to_string_lossy());
        // One that was deleted since doesn't stand in the way of what can be found.
        fs::remove_file(&exe).unwrap();
        assert_ne!(look(&d, &id).unwrap().by, Some("chosen"));
        unchoose(&d, &id).unwrap();
        assert!(chosen(&d).is_empty());
        fs::remove_dir_all(d).unwrap();
    }

    #[test]
    fn tells_the_game_which_quality_is_there() {
        let (id, g) = games().into_iter().find(|(_, g)| g.quality).unwrap();
        let d = folder("quality");
        let exe = d.join(&g.game[0]);
        let home = exe.parent().unwrap();
        fs::create_dir_all(home.join("launcherDownloadConfig")).unwrap();
        fs::write(&exe, b"").unwrap();
        assert_eq!(options(&id, &exe).unwrap(), "-krqlv=hd");
        fs::write(home.join("launcherDownloadConfig/common.json"), "{}").unwrap();
        fs::write(home.join("launcherDownloadConfig/sd.json"), "{}").unwrap();
        assert_eq!(options(&id, &exe).unwrap(), "-krqlv=sd");
        fs::write(home.join("launcherDownloadConfig.json"), r#"{"version":"3.8.0","bundles":{"common":{},"UHD":{}}}"#).unwrap();
        assert_eq!(options(&id, &exe).unwrap(), "-krqlv=uhd");
        // Anything else gets no words along.
        let other = home.join("Other.exe");
        fs::write(&other, b"").unwrap();
        assert!(!belongs(&id, &other) && !belongs("nothing", &exe) && !belongs(&id, &home.join("gone.exe")));
        assert_eq!(options(&id, &other).unwrap(), "");
        fs::remove_dir_all(d).unwrap();
    }

    #[test]
    fn reads_versions() {
        assert_eq!(version_in("a=1\ngame_version=4.8.0\n", "game_version=").as_deref(), Some("4.8.0"));
        assert_eq!(version_in(r#"{"version":"3.7.1","reUseVersion":""}"#, "/version").as_deref(), Some("3.7.1"));
        for bad in ["", "{}", r#"{"version":""}"#, r#"{"version":"<b>"}"#, r#"{"version":7}"#] {
            assert_eq!(version_in(bad, "/version"), None, "{bad}");
        }
        let n = Newest { url: String::new(), now: "/data/game_branches/0/main/tag".into(), soon: "/data/game_branches/0/pre_download/tag".into() };
        let answer = |soon: &str| format!(r#"{{"data":{{"game_branches":[{{"main":{{"tag":"7.3.0"}},"pre_download":{soon}}}]}}}}"#);
        assert_eq!(versions(&answer("null"), &n), Some(Versions { now: "7.3.0".into(), soon: None }));
        assert_eq!(versions(&answer(r#"{"tag":"7.4.0"}"#), &n), Some(Versions { now: "7.3.0".into(), soon: Some("7.4.0".into()) }));
        assert_eq!(versions("[]", &n), None);
    }

    #[test]
    fn finds_what_a_shop_noted_down() {
        let d = folder("shop");
        let put = |name: &str, item: serde_json::Value| fs::write(d.join(name), item.to_string()).unwrap();
        put("a.item", serde_json::json!({ "DisplayName": "Another", "InstallLocation": d, "AppName": "other" }));
        put("b.item", serde_json::json!({ "DisplayName": "Some Game", "InstallLocation": d.join("gone"), "AppName": "old" }));
        put("c.item", serde_json::json!({ "DisplayName": "Some Game", "InstallLocation": d, "AppName": "abc123", "CatalogNamespace": "space", "CatalogItemId": "item" }));
        put("d.item", serde_json::json!({ "DisplayName": "Strange", "InstallLocation": d, "AppName": "x&calc" }));
        assert_eq!(epic_link(&epic("some game", &d).unwrap()), "com.epicgames.launcher://apps/space%3Aitem%3Aabc123?action=launch&silent=true");
        assert!(epic("strange", &d).is_none() && epic("", &d).is_none() && epic("nothing", &d).is_none());
        fs::remove_dir_all(d).unwrap();
    }

    #[test]
    fn shows_only_the_games_own_pictures() {
        let d = folder("photos");
        for n in ["one.png", "two.JPG", "notes.txt"] {
            fs::write(d.join(n), n).unwrap();
        }
        let all = photos_in(&[d.clone(), d.join("gone")], 0);
        assert_eq!(all.len(), 2);
        assert!(photos_in(std::slice::from_ref(&d), all[1].at + 60_000).is_empty());
        assert_eq!(photo_in(&[d.join("gone"), d.clone()], "one.png").unwrap(), b"one.png");
        for bad in ["../one.png", "a/one.png", r"a\one.png", "C:one.png", "notes.txt", "gone.png"] {
            assert!(photo_in(std::slice::from_ref(&d), bad).is_err(), "{bad}");
        }
        fs::remove_dir_all(d).unwrap();
    }

    /// Everything Windows notes down about a game, made up and taken away again.
    #[cfg(windows)]
    #[test]
    fn finds_a_game_by_its_launchers_notes() {
        use windows::{
            core::{w, HSTRING},
            Win32::System::Registry::{RegDeleteTreeW, RegSetKeyValueW, HKEY_CURRENT_USER, REG_SZ},
        };
        let d = folder("notes");
        let text: Vec<u16> = d.to_string_lossy().encode_utf16().chain([0]).collect();
        let g = Game { notes: r"Software\LODEST4R-test\HYP".into(), product: "made_up".into(), game: vec!["Game/Made Up.exe".into()], ..Default::default() };
        let key = HSTRING::from(r"Software\LODEST4R-test\HYP\1_0\made_up");
        unsafe { RegSetKeyValueW(HKEY_CURRENT_USER, &key, w!("GameInstallPath"), REG_SZ.0, Some(text.as_ptr().cast()), (text.len() * 2) as u32) }.ok().unwrap();
        assert!(way(&d, "made-up", &g).is_none());
        fs::create_dir(d.join("Game")).unwrap();
        fs::write(d.join("Game").join("Made Up.exe"), b"").unwrap();
        let found = way(&d, "made-up", &g).unwrap();
        assert_eq!((found.by, found.what), ("game", d.join("Game/Made Up.exe").to_string_lossy().into_owned()));
        let _ = unsafe { RegDeleteTreeW(HKEY_CURRENT_USER, w!(r"Software\LODEST4R-test")) };
        fs::remove_dir_all(d).unwrap();
    }

    /// Really asks the makers. Run it by hand: `cargo test newest -- --ignored`.
    #[ignore]
    #[tokio::test]
    async fn asks_for_the_newest_version() {
        for (id, g) in games() {
            assert_eq!(newest(&id).await.unwrap().is_some(), g.newest.is_some(), "{id}");
        }
    }
}
