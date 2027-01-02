//! Listening to a game. LODEST4R starts itself a second time for it, without a window, when the person asks for it.
//! Only that second one gets administrator rights, through Windows' own prompt. The person can say yes once and for all: then a
//! copy of the program lies where only administrators can change it, and a task of Windows starts it on demand, only to listen.
//! The LODEST4R with the window asks for the permission and for taking it back, but never has any rights itself.
//! It reports over a line on this computer and ends when the line is closed, which happens with LODEST4R too.

use std::{
    io::{BufRead, BufReader, Read, Write},
    net::{TcpListener, TcpStream},
    path::{Path, PathBuf},
    process::Command,
    sync::{Arc, Mutex},
    time::{Duration, Instant},
};

use serde::Serialize;

use crate::permit;

#[derive(Clone, Default, Serialize)]
pub struct Said {
    /// "off", "preparing", "asking", or whatever the helper itself last said.
    state: String,
    text: String,
    /// The whole account as it was last told. Big, so it is only handed on when somebody doesn't have it yet.
    file: Option<Arc<serde_json::Value>>,
    /// Goes up with every new file.
    files: u64,
    /// What changes from moment to moment.
    live: Option<serde_json::Value>,
    /// How the listening itself goes: numbers of packets, nothing of what is in them.
    path: Option<serde_json::Value>,
}

#[derive(Default)]
pub struct Helper {
    said: Said,
    line: Option<TcpStream>,
    /// Goes up with every start and stop, so an old helper can't speak for a new one.
    turn: u64,
}

pub type Shared = Arc<Mutex<Helper>>;

/// This very program.
pub fn program() -> Result<PathBuf, String> {
    std::env::current_exe().map_err(|e| e.to_string())
}

fn known(name: &str) -> Result<(), String> {
    if lodest4r_ears::knows(name) { Ok(()) } else { Err("There is no such listener.".into()) }
}

/// `quietly` means that Windows must not ask anything: a game may be in front.
pub fn start(shared: &Shared, dir: &Path, name: &str, quietly: bool) -> Result<(), String> {
    known(name)?;
    let folder = dir.join("helpers").join(name);
    let permitted = permit::state() == "yes";
    if quietly && !permitted {
        return Err("Windows would have to ask first.".into());
    }
    let turn = {
        let mut h = shared.lock().unwrap();
        if h.said.state != "off" && !h.said.state.is_empty() && h.said.state != "failed" {
            return Err("It is already running.".into());
        }
        h.turn += 1;
        h.said = Said { state: "preparing".into(), ..Default::default() };
        h.turn
    };
    let (shared, name) = (shared.clone(), name.to_string());
    std::thread::spawn(move || {
        let done = run(&shared, turn, &name, &folder, permitted, quietly);
        let mut h = shared.lock().unwrap();
        if h.turn == turn {
            h.line = None;
            if let Err(text) = done {
                h.said = Said { state: "failed".into(), text, ..Default::default() };
            } else if h.said.state != "failed" {
                h.said = Said { state: "failed".into(), text: "The helper stopped by itself.".into(), ..Default::default() };
            }
        }
    });
    Ok(())
}

pub fn stop(shared: &Shared) {
    let mut h = shared.lock().unwrap();
    h.turn += 1;
    if let Some(l) = h.line.take() {
        let _ = l.shutdown(std::net::Shutdown::Both);
    }
    h.said = Said { state: "off".into(), ..Default::default() };
}

/// The same, and says whether one was there at all.
pub fn stop_all(shared: &Shared) -> bool {
    let there = { let h = shared.lock().unwrap(); h.line.is_some() || !matches!(h.said.state.as_str(), "" | "off" | "failed") };
    if there {
        stop(shared);
    }
    there
}

/// How it is going. `known` is the number of the file the asker already has.
pub fn look(shared: &Shared, known: u64) -> Said {
    let mut said = shared.lock().unwrap().said.clone();
    if said.files == known {
        said.file = None;
    }
    said
}

/// What the helper needs to know about the game changes every few weeks at most, so it isn't fetched again each time.
const FRESH: Duration = Duration::from_secs(12 * 3600);

/// Fetches it ahead of time, so that a game that starts doesn't have to wait.
pub fn ready(dir: &Path, name: &str) -> Result<(), String> {
    known(name)?;
    prepare(name, &dir.join("helpers").join(name))
}

/// How the last listening went, and when that was, in milliseconds. It is kept for a report, also after LODEST4R was closed.
pub fn last(dir: &Path, name: &str) -> Result<Option<serde_json::Value>, String> {
    known(name)?;
    let file = dir.join("helpers").join(name).join("last-time.json");
    let at = std::fs::metadata(&file).and_then(|m| m.modified()).ok().and_then(|t| t.duration_since(std::time::UNIX_EPOCH).ok()).map(|d| d.as_millis() as u64);
    let path = std::fs::read(&file).ok().and_then(|b| serde_json::from_slice::<serde_json::Value>(&b).ok());
    Ok(at.zip(path).map(|(at, path)| serde_json::json!({ "at": at, "path": path })))
}

fn prepare(name: &str, folder: &Path) -> Result<(), String> {
    let exe = program()?;
    // One from an older version may lack something.
    let made = |f: &Path| std::fs::metadata(f).and_then(|m| m.modified()).ok();
    let newer = |a: &Path, b: &Path| made(a).zip(made(b)).is_some_and(|(a, b)| a > b);
    let age = made(&folder.join("ready.json")).and_then(|t| t.elapsed().ok());
    if age.is_some_and(|a| a < FRESH) && !newer(&exe, &folder.join("ready.json")) {
        return Ok(());
    }
    let mut first = Command::new(&exe);
    first.args(["hear", "prepare", name]).arg(folder);
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        first.creation_flags(0x0800_0000); // No black window.
    }
    let out = first.output().map_err(|_| "The helper didn't start.".to_string())?;
    if !out.status.success() {
        return Err(format!("It couldn't get ready. {}", String::from_utf8_lossy(&out.stderr).lines().next().unwrap_or_default()));
    }
    Ok(())
}

fn run(shared: &Shared, turn: u64, name: &str, folder: &Path, permitted: bool, quietly: bool) -> Result<(), String> {
    if let Err(e) = prepare(name, folder) {
        // Without internet for a moment, an older list still does.
        if !folder.join("ready.json").exists() { return Err(e); }
    }
    let ready = std::fs::read(folder.join("ready.json")).map_err(|_| "The helper left nothing to work with.".to_string())?;

    let door = TcpListener::bind(("127.0.0.1", 0)).map_err(|e| e.to_string())?;
    door.set_nonblocking(true).map_err(|e| e.to_string())?;
    let port = door.local_addr().map_err(|e| e.to_string())?.port();
    let word = word()?;
    {
        let mut h = shared.lock().unwrap();
        if h.turn != turn {
            return Ok(());
        }
        h.said.state = "asking".into();
    }
    let words = format!("{name} {port} {word}");
    if !permitted || permit::start(&words).is_err() {
        if quietly { return Err("Windows didn't start the helper. Give the permission again on the Connections page.".into()); }
        start_as_admin(&program()?, &format!("hear listen {words}"))?;
    }
    let line = meet(&door, &word)?;
    drop(door);
    {
        let mut h = shared.lock().unwrap();
        if h.turn != turn {
            return Ok(());
        }
        h.line = Some(line.try_clone().map_err(|e| e.to_string())?);
    }
    let mut out = &line;
    out.write_all(&(ready.len() as u64).to_le_bytes()).and_then(|()| out.write_all(&ready)).map_err(|_| "The helper hung up.".to_string())?;

    #[derive(serde::Deserialize)]
    struct Row {
        /// Nothing means that it stays as it was.
        state: Option<String>,
        #[serde(default)]
        text: String,
        file: Option<serde_json::Value>,
        live: Option<serde_json::Value>,
        path: Option<serde_json::Value>,
    }
    for row in BufReader::new(&line).lines() {
        let Ok(row) = row else { break };
        let Ok(r) = serde_json::from_str::<Row>(&row) else { continue };
        let mut h = shared.lock().unwrap();
        if h.turn != turn {
            break;
        }
        let said = &mut h.said;
        if let Some(state) = r.state { (said.state, said.text) = (state, r.text); }
        if let Some(p) = r.path {
            // Kept on this PC, so that a problem can still be looked into after the game was closed.
            let _ = std::fs::write(folder.join("last-time.json"), p.to_string());
            said.path = Some(p);
        }
        if let Some(f) = r.file { (said.file, said.files) = (Some(Arc::new(f)), said.files + 1); }
        said.live = r.live.or(said.live.take());
    }
    Ok(())
}

/// Waits for the helper and checks that it knows the word, so no other program can pose as it.
fn meet(door: &TcpListener, word: &str) -> Result<TcpStream, String> {
    let until = Instant::now() + Duration::from_secs(60);
    while Instant::now() < until {
        let Ok((line, _)) = door.accept() else {
            std::thread::sleep(Duration::from_millis(100));
            continue;
        };
        let good = line.set_nonblocking(false).is_ok() && line.set_read_timeout(Some(Duration::from_secs(5))).is_ok();
        let mut said = vec![0; word.len() + 1];
        if good && (&line).read_exact(&mut said).is_ok() && said[..word.len()] == *word.as_bytes() && line.set_read_timeout(None).is_ok() {
            return Ok(line);
        }
    }
    Err("The helper never answered.".into())
}

/// A word nobody else can guess.
pub fn word() -> Result<String, String> {
    let mut b = [0u8; 24];
    getrandom::fill(&mut b).map_err(|e| e.to_string())?;
    Ok(b.iter().map(|x| format!("{x:02x}")).collect())
}

#[cfg(windows)]
fn start_as_admin(exe: &Path, args: &str) -> Result<(), String> {
    use windows::{
        core::{w, HSTRING},
        Win32::UI::{Shell::ShellExecuteW, WindowsAndMessaging::SW_HIDE},
    };
    let r = unsafe { ShellExecuteW(None, w!("runas"), &HSTRING::from(exe.as_os_str()), &HSTRING::from(args), None, SW_HIDE) };
    if r.0 as usize > 32 { Ok(()) } else { Err("Windows didn't get your yes, so nothing was started.".into()) }
}

#[cfg(not(windows))]
fn start_as_admin(_: &Path, _: &str) -> Result<(), String> {
    Err("This only works on Windows.".into())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn only_lets_in_the_helper_that_knows_the_word() {
        let door = TcpListener::bind(("127.0.0.1", 0)).unwrap();
        door.set_nonblocking(true).unwrap();
        let at = door.local_addr().unwrap();
        std::thread::spawn(move || {
            writeln!(TcpStream::connect(at).unwrap(), "wrong").unwrap();
            let mut right = TcpStream::connect(at).unwrap();
            writeln!(right, "right\nhello").unwrap();
            std::thread::sleep(Duration::from_millis(300));
        });
        let mut rest = String::new();
        BufReader::new(meet(&door, "right").unwrap()).read_line(&mut rest).unwrap();
        assert_eq!(rest, "hello\n");
    }

    #[test]
    fn starts_nothing_with_an_odd_name() {
        for bad in ["", "../x", "a b", "A"] {
            assert!(known(bad).is_err());
        }
    }
}
