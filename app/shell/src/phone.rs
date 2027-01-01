//! LODEST4R on the person's phone, over their own Wi-Fi. Off until they switch it on.
//! The phone opens a page from here, is told how things stand, and may ask for a few things to be done. The app window does
//! them and decides whether they are allowed. Without the key in the code nobody gets more than the empty page.
//! Nothing goes over the internet, and logins never come near this file.

use std::{
    collections::HashMap,
    fs,
    io::{BufRead, BufReader, Read, Write},
    net::{IpAddr, Ipv4Addr, SocketAddr, TcpListener, TcpStream, ToSocketAddrs, UdpSocket},
    path::{Path, PathBuf},
    sync::{
        atomic::{AtomicBool, AtomicU64, AtomicUsize, Ordering},
        mpsc::{sync_channel, SyncSender},
        Arc, Condvar, Mutex,
    },
    time::{Duration, Instant, SystemTime, UNIX_EPOCH},
};

use serde::Serialize;
use sha2::{Digest, Sha256};
use tauri::{AppHandle, Emitter};

use crate::{kept, secrets};

pub const PORT: u16 = 47115;
/// How long a phone waits for news before it asks again.
const PATIENCE: Duration = Duration::from_secs(25);
/// More than two phones with all their pictures ever need at once.
const LINES: usize = 48;
const LONGEST: usize = 1_000_000;
const KEY: &str = "phone";

type Page = (Vec<u8>, String);
/// What the door needs from the rest of the program, so it can be tried without one.
struct Hands {
    page: Box<dyn Fn(&str) -> Option<Page> + Send + Sync>,
    act: Box<dyn Fn(u64, String) + Send + Sync>,
    dir: PathBuf,
    /// Hold back an answer for so long at most.
    patience: Duration,
}

struct Now {
    /// The fingerprint of the key that opens the door.
    key: Option<[u8; 32]>,
    /// Everything a phone may know, as the app window last told it.
    state: Arc<str>,
    /// Goes up with every new state.
    made: u64,
    /// Goes up with anything new at all.
    turn: u64,
    /// The title of the game in front.
    front: Option<String>,
    seen: Option<Instant>,
}

struct Room {
    now: Mutex<Now>,
    news: Condvar,
    asked: Mutex<HashMap<u64, SyncSender<String>>>,
    number: AtomicU64,
    lines: AtomicUsize,
}

pub struct Phone {
    room: Arc<Room>,
    running: Mutex<Option<Arc<AtomicBool>>>,
}

/// What Settings shows.
#[derive(Serialize)]
pub struct Here {
    on: bool,
    /// What the phone has to open, the most likely one first.
    links: Vec<String>,
    /// How many seconds ago a phone last asked for something.
    seen: Option<u64>,
}

impl Default for Phone {
    fn default() -> Self {
        // Numbers from an earlier start must never look newer than those of this one.
        let start = SystemTime::now().duration_since(UNIX_EPOCH).map(|d| d.as_millis() as u64).unwrap_or(1);
        let now = Now { key: None, state: "".into(), made: start, turn: start, front: None, seen: None };
        Self { room: Arc::new(Room { now: Mutex::new(now), news: Condvar::new(), asked: Mutex::default(), number: AtomicU64::new(1), lines: AtomicUsize::new(0) }), running: Mutex::new(None) }
    }
}

impl Phone {
    pub fn set(&self, app: &AppHandle, dir: PathBuf, on: bool) -> Result<Here, String> {
        let mut running = self.running.lock().unwrap();
        if !on {
            if let Some(r) = running.take() {
                r.store(false, Ordering::Relaxed);
            }
            self.room.change(|n| n.key = None);
            return Ok(Here { on: false, links: Vec::new(), seen: None });
        }
        let key = secrets::open(&dir, KEY).or_else(|_| new_key(&dir))?;
        if running.is_none() {
            // Taken from the whole network, because nobody can know beforehand which way the phone comes.
            // Switched off and on again quickly, the old door may need a moment to close.
            let mut door = TcpListener::bind((Ipv4Addr::UNSPECIFIED, PORT));
            for _ in 0..10 {
                if door.is_ok() {
                    break;
                }
                std::thread::sleep(Duration::from_millis(60));
                door = TcpListener::bind((Ipv4Addr::UNSPECIFIED, PORT));
            }
            let door = door.map_err(|_| "Your phone can't connect right now, because another program uses the same address.".to_string())?;
            let (pages, acts) = (app.clone(), app.clone());
            let hands = Hands {
                page: Box::new(move |path| pages.asset_resolver().get(path.into()).map(|a| (a.bytes, a.mime_type))),
                act: Box::new(move |id, text| {
                    let _ = acts.emit_to("main", "phone-asks", serde_json::json!({ "id": id, "text": text }));
                }),
                dir: dir.clone(),
                patience: PATIENCE,
            };
            *running = Some(open(door, self.room.clone(), hands)?);
        }
        self.room.change(|n| n.key = Some(print_of(&key)));
        drop(running);
        self.look(&dir)
    }

    /// The old code stops working at once.
    pub fn renew(&self, dir: &Path) -> Result<Here, String> {
        let key = new_key(dir)?;
        self.room.change(|n| {
            n.key = n.key.map(|_| print_of(&key));
            n.seen = None;
        });
        self.look(dir)
    }

    pub fn look(&self, dir: &Path) -> Result<Here, String> {
        let (on, seen) = {
            let n = self.room.now.lock().unwrap();
            (n.key.is_some(), n.seen.map(|t| t.elapsed().as_secs()))
        };
        let key = if on { secrets::open(dir, KEY)? } else { String::new() };
        let links = if on { addresses().into_iter().map(|a| format!("http://{a}:{PORT}/#{key}")).collect() } else { Vec::new() };
        Ok(Here { on, links, seen })
    }

    pub fn tell(&self, state: String) {
        self.room.change(|n| {
            if *n.state != *state {
                n.state = state.into();
                n.made += 1;
            }
        });
    }

    pub fn front(&self, title: Option<String>) {
        self.room.change(|n| n.front = title.filter(|t| !t.is_empty()));
    }

    /// The app window did what was asked, or says why not.
    pub fn done(&self, id: u64, error: String) {
        if let Some(who) = self.room.asked.lock().unwrap().remove(&id) {
            let _ = who.try_send(error);
        }
    }
}

impl Room {
    fn change(&self, f: impl FnOnce(&mut Now)) {
        let mut n = self.now.lock().unwrap();
        f(&mut n);
        n.turn += 1;
        self.news.notify_all();
    }
}

fn new_key(dir: &Path) -> Result<String, String> {
    let mut chance = [0u8; 16];
    getrandom::fill(&mut chance).map_err(|e| e.to_string())?;
    let key: String = chance.iter().map(|b| format!("{b:02x}")).collect();
    secrets::save(dir, KEY, &key)?;
    Ok(key)
}

fn print_of(key: &str) -> [u8; 32] {
    Sha256::digest(key.as_bytes()).into()
}

/// Only what can be on the same Wi-Fi, or this computer itself.
fn is_home(ip: IpAddr) -> bool {
    match ip {
        IpAddr::V4(a) => a.is_private() || a.is_link_local() || a.is_loopback(),
        IpAddr::V6(a) => a.to_ipv4_mapped().is_some_and(|a| is_home(IpAddr::V4(a))),
    }
}

/// This computer's own addresses at home, the one that leads to the internet first.
fn addresses() -> Vec<Ipv4Addr> {
    let mut all = Vec::new();
    // Nothing is sent by this. Windows only says which way it would go.
    if let Ok(SocketAddr::V4(a)) = UdpSocket::bind((Ipv4Addr::UNSPECIFIED, 0)).and_then(|s| s.connect((Ipv4Addr::new(192, 0, 2, 1), 9)).and_then(|()| s.local_addr())) {
        all.push(*a.ip());
    }
    if let Ok(name) = std::env::var("COMPUTERNAME") {
        for a in (name.as_str(), 0).to_socket_addrs().into_iter().flatten() {
            if let IpAddr::V4(a) = a.ip() {
                all.push(a);
            }
        }
    }
    let mut out: Vec<Ipv4Addr> = Vec::new();
    for a in all {
        if a.is_private() && !out.contains(&a) {
            out.push(a);
        }
    }
    out
}

fn open(door: TcpListener, room: Arc<Room>, hands: Hands) -> Result<Arc<AtomicBool>, String> {
    door.set_nonblocking(true).map_err(|e| e.to_string())?;
    let running = Arc::new(AtomicBool::new(true));
    let (on, hands) = (running.clone(), Arc::new(hands));
    std::thread::spawn(move || {
        while on.load(Ordering::Relaxed) {
            let Ok((line, from)) = door.accept() else {
                std::thread::sleep(Duration::from_millis(40));
                continue;
            };
            if !is_home(from.ip()) || room.lines.load(Ordering::Relaxed) >= LINES {
                continue;
            }
            room.lines.fetch_add(1, Ordering::Relaxed);
            let (room, hands) = (room.clone(), hands.clone());
            std::thread::spawn(move || {
                let _ = serve(&line, &room, &hands);
                room.lines.fetch_sub(1, Ordering::Relaxed);
            });
        }
    });
    Ok(running)
}

/// What somebody at the door wants, worked out from the head of the question alone.
#[derive(Debug, PartialEq)]
enum Want {
    Page(String),
    State { made: u64, turn: u64 },
    Do,
    Picture { url: String, width: u32, height: u32 },
    Kept { name: String, url: String, days: u64, form: bool },
    No(&'static str, &'static str),
}

fn find<'a>(head: &'a [String], name: &str) -> Option<&'a str> {
    head.iter().skip(1).filter_map(|h| h.split_once(':')).find(|(n, _)| n.trim().eq_ignore_ascii_case(name)).map(|(_, v)| v.trim())
}

fn want(head: &[String], key: Option<[u8; 32]>) -> Want {
    let host = find(head, "host").unwrap_or_default();
    // A name instead of a number is how a website in a browser would try to pass for this computer.
    if !host.rsplit_once(':').map_or(host, |(h, _)| h).parse::<IpAddr>().is_ok_and(is_home) {
        return Want::No("403 Forbidden", "Open the address from the code.");
    }
    if find(head, "origin").is_some_and(|o| o != format!("http://{host}")) {
        return Want::No("403 Forbidden", "Websites can't connect.");
    }
    let mut first = head.first().map(|h| h.split(' ')).into_iter().flatten();
    let (Some(how), Some(whole)) = (first.next(), first.next()) else { return Want::No("400 Bad Request", "That can't be read.") };
    let (path, query) = whole.split_once('?').unwrap_or((whole, ""));
    if how == "GET" && path == "/" {
        return Want::Page("phone.html".into());
    }
    if let Some(name) = path.strip_prefix("/assets/").filter(|n| how == "GET" && !n.is_empty() && !n.starts_with('.') && n.chars().all(|c| c.is_ascii_alphanumeric() || matches!(c, '-' | '_' | '.'))) {
        return Want::Page(format!("assets/{name}"));
    }
    if key.is_none() || find(head, "x-key").map(print_of) != key {
        return Want::No("401 Unauthorized", "This code no longer works. Scan the new one.");
    }
    let q: HashMap<&str, String> = query.split('&').filter_map(|p| p.split_once('=')).map(|(k, v)| (k, percent_encoding::percent_decode_str(v).decode_utf8_lossy().into_owned())).collect();
    let text = |k: &str| q.get(k).cloned().unwrap_or_default();
    let number = |k: &str| text(k).parse::<u64>().unwrap_or_default();
    match (how, path) {
        ("GET", "/state") => Want::State { made: number("made"), turn: number("turn") },
        ("POST", "/do") => Want::Do,
        ("GET", "/picture") => Want::Picture { url: text("url"), width: number("width").min(9999) as u32, height: number("height").min(9999) as u32 },
        ("GET", "/kept") => Want::Kept { name: text("name"), url: text("url"), days: number("days"), form: text("form") == "true" },
        _ => Want::No("404 Not Found", "There is nothing here."),
    }
}

/// The phone may only make this PC ask real websites, never something else at home.
fn is_website(url: &str) -> bool {
    tauri::Url::parse(url).is_ok_and(|u| u.scheme() == "https" && u.domain().is_some_and(|d| d.contains('.') && !d.ends_with(".local")))
}

/// The copy on this PC if there is one. What a phone has fetched is kept under a name of its own, so it never takes the place of what the app itself relies on.
async fn fetch(dir: &Path, name: &str, url: &str, days: u64, form: bool) -> Result<Vec<u8>, String> {
    kept::check(name)?;
    let file = dir.join("kept").join(name);
    if kept::young(&file, days) {
        if let Ok(b) = fs::read(&file) {
            return Ok(b);
        }
    }
    kept::get(dir, &format!("phone-{name}"), url, days, form).await
}

fn serve(line: &TcpStream, room: &Room, hands: &Hands) -> std::io::Result<()> {
    line.set_nonblocking(false)?;
    line.set_read_timeout(Some(Duration::from_secs(5)))?;
    line.set_write_timeout(Some(Duration::from_secs(20)))?;
    let mut reader = BufReader::new(line.take(16_384));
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
    let json = "application/json; charset=utf-8";
    let no = |status: &str, text: &str| answer(line, status, json, serde_json::json!({ "error": text }).to_string().as_bytes());
    let key = room.now.lock().unwrap().key;
    let asked = want(&head, key);
    if !matches!(asked, Want::No(..) | Want::Page(_)) {
        room.now.lock().unwrap().seen = Some(Instant::now());
    }
    match asked {
        Want::No(status, text) => no(status, text),
        Want::Page(path) => match (hands.page)(&path) {
            Some((bytes, kind)) => answer(line, "200 OK", &kind, &bytes),
            None => no("404 Not Found", "There is nothing here."),
        },
        Want::State { made, turn } => {
            let end = Instant::now() + hands.patience;
            let mut n = room.now.lock().unwrap();
            while (n.turn == turn || n.state.is_empty()) && n.key == key {
                let left = end.saturating_duration_since(Instant::now());
                if left.is_zero() {
                    break;
                }
                n = room.news.wait_timeout(n, left).unwrap().0;
            }
            if n.key != key {
                drop(n);
                return no("401 Unauthorized", "This code no longer works. Scan the new one.");
            }
            let state = if n.made == made || n.state.is_empty() { "null".into() } else { n.state.clone() };
            let start = serde_json::json!({ "turn": n.turn, "made": n.made, "front": n.front }).to_string();
            drop(n);
            answer(line, "200 OK", json, format!("{},\"state\":{state}}}", &start[..start.len() - 1]).as_bytes())
        }
        Want::Do => {
            let length = find(&head, "content-length").and_then(|v| v.parse::<usize>().ok()).unwrap_or(0);
            if length > LONGEST {
                return no("413 Payload Too Large", "That was too much at once.");
            }
            reader.get_mut().set_limit(length as u64);
            let mut body = vec![0u8; length];
            reader.read_exact(&mut body)?;
            let id = room.number.fetch_add(1, Ordering::Relaxed);
            let (tell, hear) = sync_channel(1);
            room.asked.lock().unwrap().insert(id, tell);
            (hands.act)(id, String::from_utf8_lossy(&body).into_owned());
            let said = hear.recv_timeout(Duration::from_secs(12));
            room.asked.lock().unwrap().remove(&id);
            match said {
                Ok(e) if e.is_empty() => {
                    let made = room.now.lock().unwrap().made;
                    answer(line, "200 OK", json, serde_json::json!({ "made": made }).to_string().as_bytes())
                }
                Ok(e) => no("409 Conflict", &e),
                Err(_) => no("504 Gateway Timeout", "LODEST4R on your PC didn't answer."),
            }
        }
        Want::Picture { url, width, height } => {
            let ours = url.starts_with("own:") || url.starts_with("photo:");
            if !ours && !is_website(&url) {
                return no("400 Bad Request", "That address can't be used.");
            }
            match tauri::async_runtime::block_on(crate::picture_of(hands.dir.clone(), url, width, height)) {
                Ok(b) => answer(line, "200 OK", "application/octet-stream", &b),
                Err(e) => no("502 Bad Gateway", &e),
            }
        }
        Want::Kept { name, url, days, form } => {
            if !is_website(&url) {
                return no("400 Bad Request", "That address can't be used.");
            }
            match tauri::async_runtime::block_on(fetch(&hands.dir, &name, &url, days, form)) {
                Ok(b) => answer(line, "200 OK", "application/octet-stream", &b),
                Err(e) => no("502 Bad Gateway", &e),
            }
        }
    }
}

fn answer(mut line: &TcpStream, status: &str, kind: &str, body: &[u8]) -> std::io::Result<()> {
    let head = format!(
        "HTTP/1.1 {status}\r\ncontent-type: {kind}\r\ncontent-length: {}\r\ncache-control: no-store\r\nx-content-type-options: nosniff\r\nx-frame-options: DENY\r\nreferrer-policy: no-referrer\r\ncontent-security-policy: default-src 'self'; img-src 'self' data: blob:; font-src 'self' data:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'\r\nconnection: close\r\n\r\n",
        body.len()
    );
    line.write_all(head.as_bytes())?;
    line.write_all(body)?;
    line.flush()
}

#[cfg(test)]
mod tests {
    use super::*;

    const HOST: &str = "Host: 192.168.1.20:47115";
    fn head(rows: &[&str]) -> Vec<String> {
        rows.iter().map(|r| r.to_string()).collect()
    }

    #[test]
    fn opens_only_with_the_key_and_only_at_home() {
        let key = Some(print_of("right"));
        let ask = |rows: &[&str]| match want(&head(rows), key) {
            Want::No(s, _) => s[..3].to_string(),
            w => format!("{w:?}"),
        };
        // The empty page is all somebody without the key gets.
        assert_eq!(ask(&["GET / HTTP/1.1", HOST]), "Page(\"phone.html\")");
        assert_eq!(ask(&["GET /assets/phone-Ab_1.js HTTP/1.1", HOST]), "Page(\"assets/phone-Ab_1.js\")");
        for path in ["/assets/../index.html", "/assets/", "/index.html", "/assets/%2e%2e/x"] {
            assert_eq!(ask(&[&format!("GET {path} HTTP/1.1"), HOST]), "401", "{path}");
        }
        assert_eq!(ask(&["GET /state?made=1&turn=2 HTTP/1.1", HOST, "X-Key: right"]), "State { made: 1, turn: 2 }");
        assert_eq!(ask(&["GET /state HTTP/1.1", HOST, "X-Key: wrong"]), "401");
        assert_eq!(ask(&["POST /do HTTP/1.1", HOST]), "401");
        assert_eq!(ask(&["POST /do HTTP/1.1", HOST, "x-key: right", "Origin: http://192.168.1.20:47115"]), "Do");
        // A website, by its own name or by where it comes from.
        assert_eq!(ask(&["GET / HTTP/1.1", "Host: example.com:47115"]), "403");
        assert_eq!(ask(&["GET / HTTP/1.1", "Host: 8.8.8.8:47115"]), "403");
        assert_eq!(ask(&["POST /do HTTP/1.1", HOST, "x-key: right", "Origin: https://example.com"]), "403");
        assert_eq!(ask(&["GET /else HTTP/1.1", HOST, "x-key: right"]), "404");
        assert_eq!(ask(&[]), "403");
        // Switched off, no key is right.
        assert!(matches!(want(&head(&["GET /state HTTP/1.1", HOST, "x-key: right"]), None), Want::No("401 Unauthorized", _)));
        assert_eq!(
            want(&head(&["GET /kept?name=a.json&url=https%3A%2F%2Fa.example%2Fx%3Fy%3D1%26z&days=3&form=true HTTP/1.1", HOST, "x-key: right"]), key),
            Want::Kept { name: "a.json".into(), url: "https://a.example/x?y=1&z".into(), days: 3, form: true }
        );
    }

    #[test]
    fn never_asks_anything_at_home_for_a_phone() {
        assert!(is_website("https://act.example.com/x"));
        for bad in ["http://act.example.com/", "https://192.168.1.1/", "https://router/", "https://nas.local/", "https://[::1]/", "file:///c:/x"] {
            assert!(!is_website(bad), "{bad}");
        }
        assert!(is_home("192.168.1.5".parse().unwrap()) && is_home("::ffff:10.0.0.4".parse().unwrap()));
        assert!(!is_home("8.8.8.8".parse().unwrap()) && !is_home("2001:db8::1".parse().unwrap()));
    }

    #[test]
    fn serves_a_phone() {
        let phone = Arc::new(Phone::default());
        let door = TcpListener::bind(("127.0.0.1", 0)).unwrap();
        let at = door.local_addr().unwrap();
        let echo = phone.clone();
        let dir = std::env::temp_dir().join(format!("lodest4r-phone-{}", std::process::id()));
        kept::keep(&dir.join("kept").join("pins.json"), b"pins");
        let hands = Hands {
            page: Box::new(|p| (p == "phone.html").then(|| (b"<p>".to_vec(), "text/html".into()))),
            act: Box::new(move |id, text| {
                if text == "[good]" {
                    echo.tell("{\"b\":2}".into());
                }
                echo.done(id, if text == "[good]" { String::new() } else { "No.".into() });
            }),
            dir: dir.clone(),
            patience: Duration::from_millis(1500),
        };
        let running = open(door, phone.room.clone(), hands).unwrap();
        phone.room.change(|n| n.key = Some(print_of("k")));
        let ask = move |first: &str, body: &str| {
            let mut line = TcpStream::connect(at).unwrap();
            write!(line, "{first} HTTP/1.1\r\nHost: {at}\r\nx-key: k\r\ncontent-length: {}\r\n\r\n{body}", body.len()).unwrap();
            let mut out = String::new();
            line.read_to_string(&mut out).unwrap();
            let (head, body) = out.split_once("\r\n\r\n").unwrap();
            (head[9..12].to_string(), body.to_string())
        };
        assert_eq!(ask("GET /", ""), ("200".into(), "<p>".into()));
        phone.tell("{\"a\":1}".into());
        let first: serde_json::Value = serde_json::from_str(&ask("GET /state?made=0&turn=0", "").1).unwrap();
        assert_eq!(first["state"]["a"], 1);
        let (made, turn) = (first["made"].as_u64().unwrap(), first["turn"].as_u64().unwrap());
        // It waits for news. A game that comes to the front is news, and the state isn't sent again for it.
        let later = phone.clone();
        let t = std::thread::spawn(move || {
            std::thread::sleep(Duration::from_millis(300));
            later.front(Some("A game".into()));
        });
        let began = Instant::now();
        let next: serde_json::Value = serde_json::from_str(&ask(&format!("GET /state?made={made}&turn={turn}"), "").1).unwrap();
        t.join().unwrap();
        assert!(began.elapsed() >= Duration::from_millis(250));
        assert!(next["front"] == "A game" && next["state"].is_null(), "{next}");
        // Something to do is done by the app window, and the answer says from which state on it shows.
        let (status, body) = ask("POST /do", "[good]");
        assert_eq!((status.as_str(), serde_json::from_str::<serde_json::Value>(&body).unwrap()["made"].as_u64()), ("200", Some(made + 1)));
        assert_eq!(ask("POST /do", "[bad]"), ("409".into(), "{\"error\":\"No.\"}".into()));
        assert_eq!(ask("GET /kept?name=pins.json&url=https%3A%2F%2Fa.example%2F&days=9", ""), ("200".into(), "pins".into()));
        assert_eq!(ask("GET /kept?name=pins.json&url=https%3A%2F%2F10.0.0.1%2F&days=9", "").0, "400");
        // A new key shuts out a phone that is waiting.
        let again = phone.clone();
        let t = std::thread::spawn(move || {
            std::thread::sleep(Duration::from_millis(200));
            again.room.change(|n| n.key = Some(print_of("other")));
        });
        let turn = phone.room.now.lock().unwrap().turn;
        assert_eq!(ask(&format!("GET /state?made=0&turn={turn}"), "").0, "401");
        t.join().unwrap();
        running.store(false, Ordering::Relaxed);
        std::fs::remove_dir_all(dir).unwrap();
    }
}
