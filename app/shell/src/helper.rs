//! Small programs that LODEST4R may start beside itself when the person asks for it.
//! One that needs administrator rights gets them through Windows' own prompt, and only for itself.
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

#[derive(Clone, Default, Serialize)]
pub struct Said {
    /// "off", "preparing", "asking", or whatever the helper itself last said.
    state: String,
    text: String,
    /// What it found so far, exactly as it said it.
    data: Option<serde_json::Value>,
}

#[derive(Default)]
pub struct Helper {
    said: Said,
    line: Option<TcpStream>,
    /// Goes up with every start and stop, so an old helper can't speak for a new one.
    turn: u64,
}

pub type Shared = Arc<Mutex<Helper>>;

fn program(name: &str) -> Result<PathBuf, String> {
    if name.is_empty() || !name.bytes().all(|b| b.is_ascii_lowercase()) {
        return Err("That helper has a wrong name.".into());
    }
    let file = std::env::current_exe().map_err(|e| e.to_string())?.with_file_name(format!("lodest4r-{name}{}", std::env::consts::EXE_SUFFIX));
    if file.exists() { Ok(file) } else { Err("Its helper program is missing. Installing LODEST4R again brings it back.".into()) }
}

pub fn start(shared: &Shared, dir: &Path, name: &str) -> Result<(), String> {
    let exe = program(name)?;
    let folder = dir.join("helpers").join(name);
    let turn = {
        let mut h = shared.lock().unwrap();
        if h.said.state != "off" && !h.said.state.is_empty() && h.said.state != "failed" {
            return Err("It is already running.".into());
        }
        h.turn += 1;
        h.said = Said { state: "preparing".into(), ..Default::default() };
        h.turn
    };
    let shared = shared.clone();
    std::thread::spawn(move || {
        let done = run(&shared, turn, &exe, &folder);
        let mut h = shared.lock().unwrap();
        if h.turn == turn {
            h.line = None;
            if let Err(text) = done {
                h.said = Said { state: "failed".into(), text, data: None };
            } else if h.said.state != "done" && h.said.state != "failed" {
                h.said = Said { state: "failed".into(), text: "The helper stopped by itself.".into(), data: None };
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

pub fn look(shared: &Shared) -> Said {
    shared.lock().unwrap().said.clone()
}

fn run(shared: &Shared, turn: u64, exe: &Path, folder: &Path) -> Result<(), String> {
    let mut first = Command::new(exe);
    first.arg("prepare").arg(folder);
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        first.creation_flags(0x0800_0000); // No black window.
    }
    let out = first.output().map_err(|_| "The helper didn't start.".to_string())?;
    if !out.status.success() {
        return Err(format!("It couldn't get ready. {}", String::from_utf8_lossy(&out.stderr).lines().next().unwrap_or_default()));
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
    start_as_admin(exe, &format!("listen {port} {word}"))?;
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
        state: String,
        #[serde(default)]
        text: String,
        data: Option<serde_json::Value>,
    }
    for row in BufReader::new(&line).lines() {
        let Ok(row) = row else { break };
        let Ok(r) = serde_json::from_str::<Row>(&row) else { continue };
        let mut h = shared.lock().unwrap();
        if h.turn != turn {
            break;
        }
        let data = r.data.or(h.said.data.take());
        h.said = Said { state: r.state, text: r.text, data };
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
fn word() -> Result<String, String> {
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
            assert!(program(bad).is_err());
        }
    }
}
