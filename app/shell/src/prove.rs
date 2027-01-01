//! Shows the check with which a website finds out whether somebody is human. Only the person answers it, never LODEST4R.
//! GeeTest's script wants an ordinary web page around it, so this program hands one out on a line that never leaves this PC. The page can't call anything of ours.

use std::{
    io::{BufRead, BufReader, Read, Write},
    net::{TcpListener, TcpStream},
    path::Path,
    sync::{atomic::{AtomicBool, Ordering::Relaxed}, Arc},
    time::Duration,
};

use serde::{Deserialize, Serialize};
use tauri::{webview::NewWindowResponse, AppHandle, Manager, WebviewUrl, WebviewWindowBuilder};
use tokio::sync::mpsc::{unbounded_channel, UnboundedSender};

use crate::login;

const PAGE: &str = include_str!("prove.html");
const SCRIPT: &str = include_str!("prove.js");
/// The makers of the check, and nobody else.
const MAKERS: &str = "https://*.geetest.com https://*.geevisit.com https://*.gsensebot.com https://*.captchami.com";

#[derive(Deserialize, Serialize)]
pub struct Puzzle {
    /// GeeTest's third or fourth kind.
    kind: u8,
    options: serde_json::Value,
}

struct Room {
    /// Number and door, as the browser has to ask for them.
    host: String,
    /// The first part of every address, which nobody else knows.
    way: String,
    puzzle: String,
}

/// What to answer, worked out from the head of a question: its status, its kind, the page, and what the check said.
fn answer(room: &Room, head: &[String]) -> (&'static str, &'static str, String, Option<String>) {
    let no = |status| (status, "text/plain", String::new(), None);
    let host = head.iter().skip(1).filter_map(|h| h.split_once(':')).find(|(n, _)| n.trim().eq_ignore_ascii_case("host")).map(|(_, v)| v.trim());
    let Some(path) = head.first().and_then(|h| h.strip_prefix("GET /")).and_then(|h| h.split(' ').next()) else { return no("400 Bad Request") };
    // A name instead of the number is how a website in a browser would try to pass for this PC.
    let Some(path) = path.strip_prefix(&room.way).and_then(|p| p.strip_prefix('/')).filter(|_| host == Some(&room.host)) else { return no("404 Not Found") };
    match path.split_once('?') {
        None if path.is_empty() => ("200 OK", "text/html; charset=utf-8", PAGE.into(), None),
        None if path == "prove.js" => ("200 OK", "text/javascript; charset=utf-8", SCRIPT.into(), None),
        None if path == "puzzle" => ("200 OK", "application/json", room.puzzle.clone(), None),
        // Without anything to show, the page stays as it is.
        Some(("done", said)) => match percent_encoding::percent_decode_str(said).decode_utf8() {
            Ok(said) if serde_json::from_str::<serde_json::Map<String, serde_json::Value>>(&said).is_ok() => ("204 No Content", "text/plain", String::new(), Some(said.into_owned())),
            _ => no("400 Bad Request"),
        },
        _ => no("404 Not Found"),
    }
}

fn serve(line: &TcpStream, room: &Room, tell: &UnboundedSender<String>) -> std::io::Result<()> {
    line.set_nonblocking(false)?;
    line.set_read_timeout(Some(Duration::from_secs(5)))?;
    line.set_write_timeout(Some(Duration::from_secs(5)))?;
    let head: Vec<String> = BufReader::new(line.take(32_768)).lines().map_while(|l| l.ok().filter(|l| !l.is_empty())).collect();
    let (status, kind, body, said) = answer(room, &head);
    let mut line = line;
    write!(
        line,
        "HTTP/1.1 {status}\r\ncontent-type: {kind}\r\ncontent-length: {}\r\ncache-control: no-store\r\nx-content-type-options: nosniff\r\nreferrer-policy: no-referrer\r\ncontent-security-policy: default-src 'none'; connect-src 'self' {MAKERS}; script-src 'self' {MAKERS}; style-src 'unsafe-inline' {MAKERS}; img-src data: blob: {MAKERS}; font-src data: {MAKERS}; media-src {MAKERS}; base-uri 'none'; form-action 'none'; frame-ancestors 'none'\r\nconnection: close\r\n\r\n{body}",
        body.len()
    )?;
    line.flush()?;
    if let Some(said) = said {
        let _ = tell.send(said);
    }
    Ok(())
}

/// Opens the door for as long as `over` is false.
fn open(door: TcpListener, room: Room, tell: UnboundedSender<String>, over: Arc<AtomicBool>) -> std::io::Result<()> {
    door.set_nonblocking(true)?;
    let room = Arc::new(room);
    std::thread::spawn(move || {
        while !over.load(Relaxed) {
            let Ok((line, _)) = door.accept() else {
                std::thread::sleep(Duration::from_millis(40));
                continue;
            };
            let (room, tell) = (room.clone(), tell.clone());
            std::thread::spawn(move || serve(&line, &room, &tell));
        }
    });
    Ok(())
}

/// Shows the check in the login's own browser, and waits until the person is through. Gives back what the check said.
pub async fn prove(app: &AppHandle, dir: &Path, browser: &str, puzzle: Puzzle) -> Result<String, String> {
    let fail = |e: std::io::Error| format!("The check couldn't be shown. {e}");
    let mut dust = [0u8; 16];
    getrandom::fill(&mut dust).map_err(|_| "Windows gave no random numbers.".to_string())?;
    let way: String = dust.iter().map(|b| format!("{b:02x}")).collect();
    let door = TcpListener::bind("127.0.0.1:0").map_err(fail)?;
    let host = door.local_addr().map_err(fail)?.to_string();
    let home = format!("http://{host}/{way}/");
    let (tell, mut hear) = unbounded_channel();
    let over = Arc::new(AtomicBool::new(false));
    open(door, Room { host, way, puzzle: serde_json::to_string(&puzzle).map_err(|e| e.to_string())? }, tell, over.clone()).map_err(fail)?;
    let shown = show(app, dir, browser, &home).await;
    let said = match shown {
        Err(e) => Err(e),
        Ok(()) => loop {
            match tokio::time::timeout(Duration::from_millis(400), hear.recv()).await {
                Ok(Some(said)) => break Ok(said),
                Ok(None) => break Err("The check broke off.".into()),
                Err(_) if app.get_webview_window(login::WINDOW).is_none() => break Err("The check was closed before it was done.".into()),
                Err(_) => {}
            }
        },
    };
    over.store(true, Relaxed);
    if said.is_ok() {
        login::close(app);
    }
    said
}

async fn show(app: &AppHandle, dir: &Path, browser: &str, home: &str) -> Result<(), String> {
    crate::secrets::check(browser)?;
    if let Some(w) = app.get_webview_window(login::WINDOW) {
        let _ = w.set_focus();
        return Err("A sign-in window is already open. Close it first.".into());
    }
    let here = home.to_string();
    let w = WebviewWindowBuilder::new(app, login::WINDOW, WebviewUrl::External(home.parse().map_err(|_| "The check has a wrong address.".to_string())?))
        .title("LODEST4R sign-in: are you human?")
        .inner_size(520.0, 620.0)
        .center()
        .data_directory(login::folder(dir, browser))
        .on_navigation(move |u| u.as_str().starts_with(&here) || u.as_str() == "about:blank")
        .on_download(|_, _| false)
        .on_new_window(|_, _| NewWindowResponse::Deny)
        .build()
        .map_err(|e| format!("The check couldn't be shown. {e}"))?;
    let _ = w.set_focus();
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn room() -> Room {
        Room { host: "127.0.0.1:5000".into(), way: "abc".into(), puzzle: "{}".into() }
    }
    fn ask(first: &str, host: &str) -> (&'static str, Option<String>) {
        let (status, _, _, said) = answer(&room(), &[format!("{first} HTTP/1.1"), format!("Host: {host}")]);
        (status, said)
    }

    #[test]
    fn answers_only_its_own_page() {
        let here = "127.0.0.1:5000";
        for fine in ["GET /abc/", "GET /abc/prove.js", "GET /abc/puzzle"] {
            assert_eq!(ask(fine, here).0, "200 OK", "{fine}");
        }
        for not in ["GET /", "GET /abd/", "GET /abc", "GET /abc/other", "GET /abc/puzzle?x"] {
            assert_eq!(ask(not, here).0, "404 Not Found", "{not}");
        }
        assert_eq!(ask("POST /abc/", here).0, "400 Bad Request");
        // A website that gave its own name this PC's number.
        assert_eq!(ask("GET /abc/", "evil.example:5000").0, "404 Not Found");
        assert_eq!(ask("GET /abc/done?%7B%22a%22%3A%22b%3D%22%7D", here), ("204 No Content", Some(r#"{"a":"b="}"#.into())));
        assert_eq!(ask("GET /abc/done?nonsense", here), ("400 Bad Request", None));
        assert_eq!(ask("GET /abd/done?%7B%7D", here).1, None);
    }

    #[test]
    fn hands_out_the_page_and_hears_the_answer() {
        let door = TcpListener::bind("127.0.0.1:0").unwrap();
        let host = door.local_addr().unwrap().to_string();
        let (tell, mut hear) = unbounded_channel();
        let over = Arc::new(AtomicBool::new(false));
        open(door, Room { host: host.clone(), way: "w".into(), puzzle: r#"{"kind":4}"#.into() }, tell, over.clone()).unwrap();
        let get = |path: &str| {
            let mut line = TcpStream::connect(&host).unwrap();
            write!(line, "GET /w/{path} HTTP/1.1\r\nHost: {host}\r\n\r\n").unwrap();
            let mut all = String::new();
            line.read_to_string(&mut all).unwrap();
            all
        };
        let page = get("");
        assert!(page.starts_with("HTTP/1.1 200 OK") && page.contains("Are you human?") && page.contains("default-src 'none'"));
        assert!(get("puzzle").ends_with(r#"{"kind":4}"#));
        assert!(get("done?%7B%22lot%22%3A%221%22%7D").starts_with("HTTP/1.1 204"));
        assert_eq!(hear.blocking_recv().unwrap(), r#"{"lot":"1"}"#);
        over.store(true, Relaxed);
    }
}
