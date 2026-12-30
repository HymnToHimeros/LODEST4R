//! The address on this computer where approved apps read what they were granted, and where an app the person allowed can
//! ask LODEST4R to start one of the games the person has set up. An app can start only those games, never name a program of
//! its own, and change nothing else. It can't be reached from the network, and it turns websites away.

use std::{
    collections::HashMap,
    io::{BufRead, BufReader, Read, Write},
    net::{TcpListener, TcpStream},
    path::PathBuf,
    sync::{
        atomic::{AtomicBool, Ordering},
        Arc, Mutex,
    },
    time::Duration,
};

use sha2::{Digest, Sha256};

pub const PORT: u16 = 47114;

#[derive(Default)]
pub struct Link {
    /// What each app may read, by the fingerprint of its key.
    views: Arc<Mutex<HashMap<String, String>>>,
    /// The games each app may start, by the fingerprint of its key.
    starts: Arc<Mutex<HashMap<String, Vec<String>>>>,
    /// Where the person's things are kept, so a start can be carried out.
    dir: Arc<Mutex<PathBuf>>,
    running: Option<Arc<AtomicBool>>,
}

impl Link {
    pub fn set(&mut self, on: bool, dir: PathBuf, views: HashMap<String, String>, starts: HashMap<String, Vec<String>>) -> Result<(), String> {
        *self.dir.lock().unwrap() = dir;
        *self.views.lock().unwrap() = if on { views } else { HashMap::new() };
        *self.starts.lock().unwrap() = if on { starts } else { HashMap::new() };
        if !on {
            if let Some(r) = self.running.take() {
                r.store(false, Ordering::Relaxed);
            }
            return Ok(());
        }
        if self.running.is_some() {
            return Ok(());
        }
        let door = TcpListener::bind(("127.0.0.1", PORT)).map_err(|_| "Other apps can't connect right now, because another program uses the same address.".to_string())?;
        door.set_nonblocking(true).map_err(|e| e.to_string())?;
        let running = Arc::new(AtomicBool::new(true));
        self.running = Some(running.clone());
        let (views, starts, dir) = (self.views.clone(), self.starts.clone(), self.dir.clone());
        std::thread::spawn(move || {
            while running.load(Ordering::Relaxed) {
                match door.accept() {
                    Ok((line, _)) => {
                        let _ = serve(line, &views, &starts, &dir);
                    }
                    Err(_) => std::thread::sleep(Duration::from_millis(150)),
                }
            }
        });
        Ok(())
    }
}

/// What a request asks for, worked out from its head alone, so the deciding can be tried without starting anything.
#[derive(Debug, PartialEq)]
enum Reply {
    /// An answer to send as it is.
    Done(&'static str, String),
    /// An approved app asked to start this game. Carried out, then answered.
    Start(String),
}

fn serve(line: TcpStream, views: &Mutex<HashMap<String, String>>, starts: &Mutex<HashMap<String, Vec<String>>>, dir: &Mutex<PathBuf>) -> std::io::Result<()> {
    line.set_nonblocking(false)?;
    line.set_read_timeout(Some(Duration::from_secs(2)))?;
    line.set_write_timeout(Some(Duration::from_secs(2)))?;
    let mut reader = BufReader::new((&line).take(8192));
    let mut head = Vec::new();
    loop {
        let mut row = String::new();
        if reader.read_line(&mut row)? == 0 {
            break;
        }
        let row = row.trim_end().to_string();
        if row.is_empty() {
            break;
        }
        head.push(row);
    }
    // Only a start carries a body, and it is small.
    let length = head.iter().skip(1).filter_map(|h| h.split_once(':')).find(|(n, _)| n.trim().eq_ignore_ascii_case("content-length")).and_then(|(_, v)| v.trim().parse::<usize>().ok()).unwrap_or(0).min(512);
    let mut body = vec![0u8; length];
    reader.read_exact(&mut body).ok();
    let body = String::from_utf8_lossy(&body).into_owned();

    let (status, out) = match answer(&head, &body, &views.lock().unwrap(), &starts.lock().unwrap()) {
        Reply::Done(status, body) => (status, body),
        Reply::Start(id) => {
            let dir = dir.lock().unwrap().clone();
            match crate::start::start(&dir, &id, false) {
                Ok(by) => ("200 OK", serde_json::json!({ "started": by }).to_string()),
                Err(text) => ("409 Conflict", serde_json::json!({ "error": text }).to_string()),
            }
        }
    };
    write!(&line, "HTTP/1.1 {status}\r\ncontent-type: application/json; charset=utf-8\r\ncontent-length: {}\r\ncache-control: no-store\r\nconnection: close\r\n\r\n{out}", out.len())
}

/// The fingerprint of an app's key, as the grants are stored.
fn print_of(key: &str) -> String {
    Sha256::digest(key.as_bytes()).iter().map(|b| format!("{b:02x}")).collect()
}

fn answer(head: &[String], body: &str, views: &HashMap<String, String>, starts: &HashMap<String, Vec<String>>) -> Reply {
    let no = |status, text: &str| Reply::Done(status, serde_json::json!({ "error": text }).to_string());
    let find = |name: &str| head.iter().skip(1).filter_map(|h| h.split_once(':')).find(|(n, _)| n.trim().eq_ignore_ascii_case(name)).map(|(_, v)| v.trim());
    // A website open in a browser always says where it comes from, or asks for a host of its own.
    let here = [format!("127.0.0.1:{PORT}"), format!("localhost:{PORT}")];
    if find("origin").is_some() || !find("host").is_some_and(|h| here.iter().any(|x| x == h)) {
        return no("403 Forbidden", "Websites can't connect.");
    }
    let key = find("authorization").and_then(|a| a.strip_prefix("Bearer ")).unwrap_or_default();
    let print = print_of(key);
    match head.first().map(|h| h.split(' ').take(2).collect::<Vec<_>>()).as_deref() {
        Some(["GET", "/v1"]) => match views.get(&print) {
            Some(v) => Reply::Done("200 OK", v.clone()),
            None => no("401 Unauthorized", "This key isn't approved in LODEST4R."),
        },
        Some(["POST", "/v1/start"]) => {
            let Some(allowed) = starts.get(&print) else {
                return no("401 Unauthorized", "This key may not start games.");
            };
            let game = serde_json::from_str::<serde_json::Value>(body).ok().and_then(|v| v.get("game")?.as_str().map(str::to_string)).unwrap_or_default();
            if game.is_empty() {
                return no("400 Bad Request", "Say which game to start.");
            }
            if !allowed.iter().any(|g| g == &game) {
                return no("403 Forbidden", "This key may not start that game.");
            }
            Reply::Start(game)
        }
        // The read address takes no writes; only starting has its own write address.
        Some([_, "/v1"]) => no("405 Method Not Allowed", "The numbers can only be read."),
        Some(["GET", _]) => no("404 Not Found", "Ask for /v1."),
        Some(["POST", _]) => no("404 Not Found", "Ask for /v1/start."),
        _ => no("405 Method Not Allowed", "Only reading and starting a game are possible."),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn done(head: &[&str], body: &str, views: &HashMap<String, String>, starts: &HashMap<String, Vec<String>>) -> (String, String) {
        match answer(&head.iter().map(|r| r.to_string()).collect::<Vec<_>>(), body, views, starts) {
            Reply::Done(s, b) => (s[..3].to_string(), b),
            Reply::Start(id) => ("run".to_string(), id),
        }
    }

    #[test]
    fn answers_only_approved_apps_on_this_computer() {
        // The fingerprint of "key".
        let views = HashMap::from([("2c70e12b7a0646f92279f427c7b38e7334d8e5389cff167a1dc30e73f826b683".to_string(), "{}".to_string())]);
        let starts = HashMap::new();
        let ask = |rows: &[&str]| done(rows, "", &views, &starts).0;
        let host = "Host: 127.0.0.1:47114";
        assert_eq!(ask(&["GET /v1 HTTP/1.1", host, "Authorization: Bearer key"]), "200");
        assert_eq!(ask(&["GET /v1 HTTP/1.1", host, "Authorization: Bearer wrong"]), "401");
        assert_eq!(ask(&["GET /v1 HTTP/1.1", host]), "401");
        assert_eq!(ask(&["GET /v1 HTTP/1.1", host, "Authorization: Bearer key", "Origin: https://example.com"]), "403");
        assert_eq!(ask(&["GET /v1 HTTP/1.1", "Host: example.com", "Authorization: Bearer key"]), "403");
        assert_eq!(ask(&["POST /v1 HTTP/1.1", host, "Authorization: Bearer key"]), "405");
        assert_eq!(ask(&["GET / HTTP/1.1", host, "Authorization: Bearer key"]), "404");
        assert_eq!(ask(&["POST /v1/other HTTP/1.1", host, "Authorization: Bearer key"]), "404");
        assert_eq!(ask(&[]), "403");
    }

    #[test]
    fn starts_only_a_game_the_app_may_start() {
        let print = print_of("key");
        let views = HashMap::new();
        let starts = HashMap::from([(print, vec!["alpha".to_string()])]);
        let host = "Host: 127.0.0.1:47114";
        let start = |rows: &[&str], body: &str| done(rows, body, &views, &starts);
        // An approved app, an allowed game: carried out.
        assert_eq!(start(&["POST /v1/start HTTP/1.1", host, "Authorization: Bearer key"], r#"{"game":"alpha"}"#), ("run".to_string(), "alpha".to_string()));
        // A game the app wasn't allowed.
        assert_eq!(start(&["POST /v1/start HTTP/1.1", host, "Authorization: Bearer key"], r#"{"game":"beta"}"#).0, "403");
        // No game named.
        assert_eq!(start(&["POST /v1/start HTTP/1.1", host, "Authorization: Bearer key"], "{}").0, "400");
        // A key without the right to start anything.
        assert_eq!(start(&["POST /v1/start HTTP/1.1", host, "Authorization: Bearer other"], r#"{"game":"alpha"}"#).0, "401");
        // A website is turned away before anything else.
        assert_eq!(start(&["POST /v1/start HTTP/1.1", host, "Authorization: Bearer key", "Origin: https://x.com"], r#"{"game":"alpha"}"#).0, "403");
    }
}
