//! Starting a game that wants administrator rights, without Windows asking each time.
//!
//! The first time somebody presses Start, Windows asks once. With that yes a copy of LODEST4R goes into a folder only administrators can
//! change, next to a list of the games found on this PC, and Windows' own task list gets one task that runs this copy with `play go`.
//! From then on LODEST4R only says which game from that list is meant. The one with the window never has any rights itself.
//!
//! What the copy will start is fixed: the very files that were there at the yes, or newer ones signed by the same maker. Anything else in the
//! game's folder that could run (a program, or a part of one) makes it refuse, and then Windows asks again. Nothing here opens or reads a running game.

use std::{
    collections::BTreeMap,
    fs::{self, File},
    io::Read,
    path::{Path, PathBuf},
    sync::Mutex,
};

use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};

use crate::start;

/// The folder under Program Files and in Windows' task list, the copy in it, and the task.
pub const PLACE: &str = "LODEST4R starting";
const COPY: &str = "lodest4r-starting.exe";
const TASK: &str = "lodest4r-starting";
/// Goes up when this file changes in a way an older copy wouldn't understand. Then Windows asks once more.
const KIND: u32 = 1;

/// One game as it was when the person said yes.
#[derive(Clone, Debug, Default, PartialEq, Serialize, Deserialize)]
struct Known {
    path: PathBuf,
    /// Who signed the game's program, if anybody did.
    maker: Option<String>,
    /// Everything in its folder that can run, with a sum over what is in it.
    files: BTreeMap<String, String>,
}

#[derive(Default, Serialize, Deserialize)]
struct List {
    kind: u32,
    games: BTreeMap<String, Known>,
}

/// How a start went. `word` tells whose start it was.
#[derive(Debug, Serialize, Deserialize)]
struct Answer {
    word: String,
    said: Said,
}
#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "kebab-case")]
enum Said {
    Started,
    /// Something in the game's folder is neither what it was nor signed by its maker.
    Changed,
    Failed,
    /// The yes came from another Windows account, so a task would be of no use to the one who plays.
    SomebodyElse,
}

type Signed<'a> = &'a (dyn Fn(&Path) -> Option<String> + Sync);

/// A word that can't be mistaken for anything else on a command line.
fn plain(word: &str) -> bool {
    !word.is_empty() && word.len() <= 64 && word.bytes().all(|b| b.is_ascii_alphanumeric() || b == b'-')
}

/// Everything below a folder that can run. Links out of it aren't followed.
fn runs(folder: &Path) -> Vec<PathBuf> {
    let (mut found, mut left) = (vec![], vec![folder.to_path_buf()]);
    while let Some(d) = left.pop() {
        for f in fs::read_dir(d).into_iter().flatten().flatten() {
            let Ok(kind) = f.file_type() else { continue };
            let path = f.path();
            if kind.is_dir() {
                left.push(path);
            } else if path.extension().is_some_and(|e| e.eq_ignore_ascii_case("exe") || e.eq_ignore_ascii_case("dll")) {
                found.push(path);
            }
        }
    }
    found.sort();
    found
}

/// Opened so that nobody can change or swap it while it is held.
fn hold(file: &Path) -> std::io::Result<File> {
    let mut o = fs::OpenOptions::new();
    o.read(true);
    #[cfg(windows)]
    std::os::windows::fs::OpenOptionsExt::share_mode(&mut o, 1);
    o.open(file)
}

fn sum(file: &mut File) -> std::io::Result<String> {
    let (mut all, mut some) = (Sha256::new(), vec![0; 1 << 20]);
    loop {
        match file.read(&mut some)? {
            0 => return Ok(all.finalize().iter().map(|b| format!("{b:02x}")).collect()),
            n => all.update(&some[..n]),
        }
    }
}

fn below(folder: &Path, file: &Path) -> String {
    file.strip_prefix(folder).unwrap_or(file).to_string_lossy().replace('\\', "/").to_lowercase()
}

/// The sums of everything that can run in the game's folder, with the files still held. Several at a time, since they are large.
fn sums(folder: &Path) -> std::io::Result<Vec<(PathBuf, String, File)>> {
    let (left, done) = (Mutex::new(runs(folder)), Mutex::new(vec![]));
    let wrong = Mutex::new(None);
    std::thread::scope(|s| {
        for _ in 0..std::thread::available_parallelism().map_or(2, |n| n.get().min(6)) {
            s.spawn(|| loop {
                let Some(path) = left.lock().unwrap().pop() else { break };
                match hold(&path).and_then(|mut f| Ok((sum(&mut f)?, f))) {
                    Ok((sum, f)) => done.lock().unwrap().push((path, sum, f)),
                    Err(e) => *wrong.lock().unwrap() = Some(e),
                }
            });
        }
    });
    match wrong.into_inner().unwrap() {
        Some(e) => Err(e),
        None => Ok(done.into_inner().unwrap()),
    }
}

fn know(path: &Path, signed: Signed) -> std::io::Result<Known> {
    let folder = path.parent().unwrap_or(path);
    let files = sums(folder)?.iter().map(|(p, sum, _)| (below(folder, p), sum.clone())).collect();
    Ok(Known { path: path.into(), maker: signed(path), files })
}

/// Is it still the same game? Gives back the files, held, and what they are now. Nothing if something doesn't belong there.
fn same(known: &Known, signed: Signed) -> std::io::Result<Option<(Vec<File>, Known)>> {
    let folder = known.path.parent().unwrap_or(&known.path);
    let (mut held, mut now) = (vec![], BTreeMap::new());
    for (path, sum, file) in sums(folder)? {
        let name = below(folder, &path);
        let right = known.files.get(&name) == Some(&sum) || known.maker.is_some() && signed(&path) == known.maker;
        if !right {
            return Ok(None);
        }
        now.insert(name, sum);
        held.push(file);
    }
    let there = now.contains_key(&below(folder, &known.path));
    Ok(there.then(|| (held, Known { files: now, ..known.clone() })))
}

/// Starts the game itself. The start options come from the game's own folder and are never handed over.
fn begin(id: &str, path: &Path) -> bool {
    let Ok(with) = start::options(id, path) else { return false };
    let mut c = std::process::Command::new(path);
    c.args(with.split_whitespace());
    if let Some(folder) = path.parent() {
        c.current_dir(folder);
    }
    c.spawn().is_ok()
}

fn read(place: &Path) -> List {
    fs::read(place.join("games.json")).ok().and_then(|b| serde_json::from_slice::<List>(&b).ok()).filter(|l| l.kind == KIND).unwrap_or_default()
}
/// Written beside and then swapped in, so nobody reads half of it.
fn write(file: &Path, what: &impl Serialize) -> std::io::Result<()> {
    let beside = file.with_extension("new");
    fs::write(&beside, serde_json::to_vec(what)?)?;
    fs::rename(beside, file)
}
fn answer(place: &Path, word: &str, said: Said) {
    let _ = write(&place.join("last.json"), &Answer { word: word.into(), said });
}

/// The copy's only job once the permission is there.
fn go(place: &Path, id: &str, word: &str, signed: Signed) -> Said {
    if !plain(id) || !plain(word) {
        return Said::Failed;
    }
    let mut list = read(place);
    let said = match list.games.get(id).map(|k| (k, same(k, signed))) {
        Some((k, Ok(Some((held, now))))) => {
            let ok = begin(id, &k.path);
            drop(held);
            if ok && now != *k {
                list.games.insert(id.into(), now);
                let _ = write(&place.join("games.json"), &list);
            }
            if ok { Said::Started } else { Said::Failed }
        }
        Some((_, Err(_))) => Said::Failed,
        _ => Said::Changed,
    };
    answer(place, word, said);
    said
}

/// The task as Windows wants it written. The words LODEST4R hands over stand where $(Arg0) is, always behind "play go".
#[cfg_attr(not(windows), allow(dead_code))]
fn task(who: &str, program: &str) -> String {
    let plain = |s: &str| s.replace('&', "&amp;").replace('<', "&lt;").replace('>', "&gt;");
    format!(r#"<?xml version="1.0" encoding="UTF-16"?>
<Task version="1.2" xmlns="http://schemas.microsoft.com/windows/2004/02/mit/task">
  <RegistrationInfo><Description>Lets LODEST4R start your games without Windows asking each time. It can start nothing but the games it was allowed for. LODEST4R's Settings take it away again.</Description></RegistrationInfo>
  <Triggers />
  <Principals><Principal id="Player"><UserId>{}</UserId><LogonType>InteractiveToken</LogonType><RunLevel>HighestAvailable</RunLevel></Principal></Principals>
  <Settings>
    <MultipleInstancesPolicy>Parallel</MultipleInstancesPolicy>
    <DisallowStartIfOnBatteries>false</DisallowStartIfOnBatteries>
    <StopIfGoingOnBatteries>false</StopIfGoingOnBatteries>
    <AllowStartOnDemand>true</AllowStartOnDemand>
    <Enabled>true</Enabled>
    <ExecutionTimeLimit>PT0S</ExecutionTimeLimit>
    <Priority>5</Priority>
  </Settings>
  <Actions Context="Player"><Exec><Command>{}</Command><Arguments>play go $(Arg0)</Arguments></Exec></Actions>
</Task>
"#, plain(who), plain(program))
}

#[cfg(windows)]
mod real {
    use std::{os::windows::{ffi::OsStrExt, ffi::OsStringExt, process::CommandExt}, process::Command, time::{Duration, Instant}};

    use windows::{
        core::{w, HSTRING, PCWSTR},
        Win32::{
            Foundation::{CloseHandle, HWND, WAIT_OBJECT_0},
            Security::{
                Cryptography::{CertGetNameStringW, CERT_NAME_SIMPLE_DISPLAY_TYPE},
                WinTrust::{
                    WTHelperGetProvSignerFromChain, WTHelperProvDataFromStateData, WinVerifyTrust, WINTRUST_ACTION_GENERIC_VERIFY_V2, WINTRUST_DATA, WINTRUST_DATA_0, WINTRUST_FILE_INFO,
                    WTD_CACHE_ONLY_URL_RETRIEVAL, WTD_CHOICE_FILE, WTD_REVOKE_NONE, WTD_STATEACTION_CLOSE, WTD_STATEACTION_VERIFY, WTD_UI_NONE,
                },
            },
            System::{SystemInformation::GetSystemDirectoryW, Threading::WaitForSingleObject},
            UI::{Shell::{ShellExecuteExW, SEE_MASK_NOASYNC, SEE_MASK_NOCLOSEPROCESS, SHELLEXECUTEINFOW}, WindowsAndMessaging::SW_HIDE},
        },
    };

    use super::*;
    use crate::{helper::program, permit};

    /// Who signed a file, by Windows' own check. Nobody if the signature is missing, wrong or not trusted.
    pub fn signed(file: &Path) -> Option<String> {
        let name: Vec<u16> = file.as_os_str().encode_wide().chain([0]).collect();
        let mut info = WINTRUST_FILE_INFO { cbStruct: size_of::<WINTRUST_FILE_INFO>() as u32, pcwszFilePath: PCWSTR(name.as_ptr()), ..Default::default() };
        let mut data = WINTRUST_DATA {
            cbStruct: size_of::<WINTRUST_DATA>() as u32, dwUIChoice: WTD_UI_NONE, fdwRevocationChecks: WTD_REVOKE_NONE, dwUnionChoice: WTD_CHOICE_FILE,
            Anonymous: WINTRUST_DATA_0 { pFile: &mut info }, dwStateAction: WTD_STATEACTION_VERIFY, dwProvFlags: WTD_CACHE_ONLY_URL_RETRIEVAL, ..Default::default()
        };
        let mut check = WINTRUST_ACTION_GENERIC_VERIFY_V2;
        // SAFETY: everything handed over lives until the check is closed again, and what Windows hands out is only read before that.
        unsafe {
            let ok = WinVerifyTrust(HWND::default(), &mut check, (&raw mut data).cast()) == 0;
            let who = (|| {
                let state = WTHelperProvDataFromStateData(data.hWVTStateData);
                if !ok || state.is_null() { return None }
                let signer = WTHelperGetProvSignerFromChain(state, 0, false, 0);
                if signer.is_null() || (*signer).csCertChain == 0 || (*signer).pasCertChain.is_null() { return None }
                let mut b = [0u16; 256];
                let n = CertGetNameStringW((*(*signer).pasCertChain).pCert, CERT_NAME_SIMPLE_DISPLAY_TYPE, 0, None, Some(&mut b)) as usize;
                (n > 1).then(|| String::from_utf16_lossy(&b[..n - 1]))
            })();
            data.dwStateAction = WTD_STATEACTION_CLOSE;
            WinVerifyTrust(HWND::default(), &mut check, (&raw mut data).cast());
            who
        }
    }

    fn schtasks() -> Result<Command, String> {
        let mut b = [0u16; 260];
        // SAFETY: it writes no more than fits.
        let n = unsafe { GetSystemDirectoryW(Some(&mut b)) } as usize;
        if n == 0 || n > b.len() {
            return Err("Windows' own folder wasn't found.".into());
        }
        let mut c = Command::new(PathBuf::from(std::ffi::OsString::from_wide(&b[..n])).join("schtasks.exe"));
        c.creation_flags(0x0800_0000); // No black window.
        Ok(c)
    }

    fn place() -> Result<PathBuf, String> {
        permit::place(PLACE).ok_or("Windows doesn't say where programs are kept.".into())
    }

    /// With rights: notes down the games, puts the copy and the task in place and starts the first game.
    pub fn allow(who: &str, word: &str, games: &[(String, PathBuf)]) -> Result<Said, String> {
        let place = place()?;
        let text = |e: std::io::Error| e.to_string();
        if !plain(word) || games.is_empty() || !games.iter().all(|(id, p)| start::belongs(id, p)) {
            return Err("That isn't one of the games.".into());
        }
        fs::create_dir_all(&place).map_err(text)?;
        if !permit::me()?.eq_ignore_ascii_case(who) {
            answer(&place, word, Said::SomebodyElse);
            return Ok(Said::SomebodyElse);
        }
        let list = place.join("games.json");
        // Nothing is allowed until everything is in its place.
        let _ = fs::remove_file(&list);
        let to = place.join(COPY);
        fs::copy(program()?, &to).map_err(text)?;
        let paper = place.join("task.xml");
        let xml: Vec<u8> = std::iter::once(0xfeff).chain(task(who, &to.to_string_lossy()).encode_utf16()).flat_map(u16::to_le_bytes).collect();
        fs::write(&paper, xml).map_err(text)?;
        let done = schtasks()?.args(["/create", "/f", "/tn", &format!("{PLACE}\\{TASK}"), "/xml"]).arg(&paper).output();
        let _ = fs::remove_file(&paper);
        if !done.map_err(text)?.status.success() {
            answer(&place, word, Said::Failed);
            return Err("Windows didn't take the task.".into());
        }
        let mut all = List { kind: KIND, games: BTreeMap::new() };
        let mut said = Said::Failed;
        for (i, (id, path)) in games.iter().enumerate() {
            if let Ok(known) = know(path, &signed) {
                all.games.insert(id.clone(), known);
                write(&list, &all).map_err(text)?;
            }
            // The one that was asked for doesn't wait for the others to be noted down.
            if i == 0 {
                said = go(&place, id, word, &signed);
            }
        }
        Ok(said)
    }

    pub fn forget() -> Result<(), String> {
        let place = place()?;
        let _ = schtasks()?.args(["/delete", "/f", "/tn", &format!("{PLACE}\\{TASK}")]).output();
        for _ in 0..20 {
            if !place.exists() || fs::remove_dir_all(&place).is_ok() { return Ok(()) }
            std::thread::sleep(Duration::from_millis(250));
        }
        Err("The copy couldn't be removed.".into())
    }

    /// What the copy does when Windows starts it.
    pub fn copy_goes(id: &str, word: &str) -> Result<Said, String> {
        Ok(go(&place()?, id, word, &signed))
    }

    pub fn allowed(id: &str, path: &Path) -> bool {
        place().is_ok_and(|p| read(&p).games.get(id).is_some_and(|k| k.path == path))
    }

    fn heard(place: &Path, word: &str) -> Option<Said> {
        serde_json::from_slice::<Answer>(&fs::read(place.join("last.json")).ok()?).ok().filter(|a| a.word == word).map(|a| a.said)
    }

    /// From the program with the window: starts the first game, asking Windows only if it has to. False if this way isn't open to this account.
    pub fn play(games: &[(String, PathBuf)]) -> Result<bool, String> {
        let place = place()?;
        let (id, path) = games.first().ok_or("There is no game to start.")?;
        let word = crate::helper::word()?;
        if allowed(id, path) && permit::run(PLACE, TASK, &format!("{id} {word}")).is_ok() {
            let until = Instant::now() + Duration::from_secs(90);
            while Instant::now() < until {
                match heard(&place, &word) {
                    Some(Said::Started) => return Ok(true),
                    Some(_) => break,
                    None => std::thread::sleep(Duration::from_millis(100)),
                }
            }
            // No word at all: it may still be on its way, and a second one would only be in its way.
            if heard(&place, &word).is_none() { return Err("It didn't answer. If the game doesn't open in a moment, try again.".into()) }
        }
        let word = crate::helper::word()?;
        let mut args = format!("play allow \"{}\" {word}", permit::me()?);
        for (id, path) in games {
            args.push_str(&format!(" {id} \"{}\"", path.display()));
        }
        ask(&args, || heard(&place, &word))
    }

    /// Windows asks the person here, and only here.
    fn ask(args: &str, heard: impl Fn() -> Option<Said>) -> Result<bool, String> {
        let (exe, args) = (HSTRING::from(program()?.as_os_str()), HSTRING::from(args));
        let mut i = SHELLEXECUTEINFOW {
            cbSize: size_of::<SHELLEXECUTEINFOW>() as u32, fMask: SEE_MASK_NOCLOSEPROCESS | SEE_MASK_NOASYNC,
            lpVerb: w!("runas"), lpFile: PCWSTR(exe.as_ptr()), lpParameters: PCWSTR(args.as_ptr()), nShow: SW_HIDE.0, ..Default::default()
        };
        // SAFETY: the texts live until the call is over, and the process handle is closed once.
        unsafe {
            ShellExecuteExW(&mut i).map_err(|_| "Windows asked whether it may, and the answer was no.".to_string())?;
            let until = Instant::now() + Duration::from_secs(300);
            let said = loop {
                let over = WaitForSingleObject(i.hProcess, 100) == WAIT_OBJECT_0;
                let said = heard();
                if said.is_some() || over || Instant::now() > until { break said }
            };
            let _ = CloseHandle(i.hProcess);
            match said {
                Some(Said::Started) => Ok(true),
                Some(Said::SomebodyElse) => Ok(false),
                _ => Err("The permission to start it couldn't be put in place. Try again.".into()),
            }
        }
    }

    /// Takes the permission away again. Windows asks for that, too.
    pub fn take_back() -> Result<(), String> {
        if !place()?.exists() { return Ok(()) }
        match permit::as_admin(&program()?, "play forget")? {
            0 => Ok(()),
            _ => Err("The permission couldn't be taken away. Try again in a moment.".into()),
        }
    }

}

#[cfg(windows)]
pub use real::{allowed, play, signed, take_back};

#[cfg(not(windows))]
mod elsewhere {
    use std::path::PathBuf;
    pub fn allowed(_: &str, _: &std::path::Path) -> bool { false }
    pub fn play(_: &[(String, PathBuf)]) -> Result<bool, String> { Err("This only works on Windows.".into()) }
    pub fn signed(_: &std::path::Path) -> Option<String> { None }
    pub fn take_back() -> Result<(), String> { Ok(()) }
}
#[cfg(not(windows))]
pub use elsewhere::*;

/// What the program does instead of opening its window, when its first word is `play`.
#[cfg(windows)]
pub fn run(args: &[String]) -> i32 {
    let args: Vec<&str> = args.iter().map(String::as_str).collect();
    let done = match args[..] {
        ["go", id, word] => real::copy_goes(id, word).map(|s| s == Said::Started),
        ["allow", who, word, ref games @ ..] if games.len() % 2 == 0 => real::allow(who, word, &games.chunks(2).map(|g| (g[0].to_string(), PathBuf::from(g[1]))).collect::<Vec<_>>()).map(|_| true),
        ["forget"] => real::forget().map(|()| true),
        // Taking the program off this PC: one question for both permissions.
        ["forget", "all"] => real::forget().map(|()| lodest4r_ears::run(&["forget".into()], crate::permit::EARS) == 0),
        _ => Err("LODEST4R starts this by itself.".into()),
    };
    if done == Ok(true) { 0 } else { 1 }
}
#[cfg(not(windows))]
pub fn run(_: &[String]) -> i32 { 1 }

#[cfg(test)]
mod tests {
    use super::*;

    fn game(name: &str) -> (PathBuf, PathBuf) {
        let d = std::env::temp_dir().join(format!("lodest4r-play-{name}-{}", std::process::id()));
        let _ = fs::remove_dir_all(&d);
        fs::create_dir_all(d.join("Data").join("Plugins")).unwrap();
        for f in ["Game.exe", "Engine.dll", "Data/Plugins/Sound.DLL", "Data/story.txt"] {
            fs::write(d.join(f), f).unwrap();
        }
        (d.join("Game.exe"), d)
    }
    /// A file is signed by whoever its text names.
    fn signer(f: &Path) -> Option<String> {
        fs::read_to_string(f).ok()?.strip_prefix("signed by ").map(String::from)
    }
    fn still(k: &Known) -> bool {
        same(k, &signer).unwrap().is_some()
    }

    #[test]
    fn starts_only_the_very_files_that_were_allowed() {
        let (exe, d) = game("same");
        let k = know(&exe, &signer).unwrap();
        assert_eq!(k.files.keys().map(String::as_str).collect::<Vec<_>>(), ["data/plugins/sound.dll", "engine.dll", "game.exe"]);
        assert!(still(&k));
        // What can't run may change as it likes: the game does that all the time.
        fs::write(d.join("Data/story.txt"), "new").unwrap();
        assert!(still(&k));
        for (file, was) in [("Data/Plugins/Sound.DLL", true), ("Game.exe", true), ("version.dll", false), ("Data/other.exe", false)] {
            let before = fs::read(d.join(file)).ok();
            fs::write(d.join(file), "something else").unwrap();
            assert!(!still(&k), "{file}");
            if was { fs::write(d.join(file), before.unwrap()).unwrap() } else { fs::remove_file(d.join(file)).unwrap() }
            assert!(still(&k), "{file}");
        }
        fs::remove_file(&exe).unwrap();
        assert!(!still(&k));
        fs::remove_dir_all(d).unwrap();
    }

    #[test]
    fn an_update_by_the_same_maker_is_fine() {
        let (exe, d) = game("update");
        fs::write(&exe, "signed by Maker").unwrap();
        let k = know(&exe, &signer).unwrap();
        assert_eq!(k.maker.as_deref(), Some("Maker"));
        fs::write(d.join("New.dll"), "signed by Maker").unwrap();
        let (_, now) = same(&k, &signer).unwrap().unwrap();
        assert!(now.files.contains_key("new.dll") && !k.files.contains_key("new.dll"));
        fs::write(d.join("New.dll"), "signed by Somebody").unwrap();
        assert!(!still(&k));
        fs::remove_dir_all(d).unwrap();
    }

    #[test]
    fn starts_nothing_that_isnt_on_the_list() {
        let (exe, d) = game("list");
        for (id, word) in [("", "x"), ("../x", "x"), ("a b", "x"), ("game", ""), ("game", "a&b")] {
            assert_eq!(go(&d, id, word, &signer), Said::Failed, "{id} {word}");
        }
        assert_eq!(go(&d, "game", "abc", &signer), Said::Changed);
        // A list from another version counts for nothing.
        let games = BTreeMap::from([("game".to_string(), know(&exe, &signer).unwrap())]);
        write(&d.join("games.json"), &List { kind: KIND + 1, games }).unwrap();
        assert_eq!(go(&d, "game", "abc", &signer), Said::Changed);
        fs::remove_dir_all(d).unwrap();
    }

    #[test]
    fn the_task_can_only_start_games() {
        let t = task(r"PC\A & B", r"C:\Program Files\x.exe");
        assert!(t.contains(r"<UserId>PC\A &amp; B</UserId>"));
        assert!(t.contains("<Arguments>play go $(Arg0)</Arguments>"));
    }

    #[cfg(windows)]
    #[test]
    fn windows_knows_who_signed_a_file() {
        let (exe, d) = game("signed");
        assert_eq!(real::signed(&exe), None);
        // The browser on every Windows 11 carries its maker's signature inside the file.
        let edge = Path::new(r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe");
        if edge.exists() { assert_eq!(real::signed(edge).as_deref(), Some("Microsoft Corporation")) }
        fs::remove_dir_all(d).unwrap();
    }
}
