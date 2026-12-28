//! The address on this computer where approved apps can read what they were granted. Nothing can be changed through it.
//! It can't be reached from the network, and it turns websites away.

use std::{
    collections::HashMap,
    io::{BufRead, BufReader, Read, Write},
    net::{TcpListener, TcpStream},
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
    running: Option<Arc<AtomicBool>>,
}

impl Link {
    pub fn set(&mut self, on: bool, views: HashMap<String, String>) -> Result<(), String> {
        *self.views.lock().unwrap() = if on { views } else { HashMap::new() };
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
        let views = self.views.clone();
        std::thread::spawn(move || {
            while running.load(Ordering::Relaxed) {
                match door.accept() {
                    Ok((line, _)) => {
                        let _ = serve(line, &views);
                    }
                    Err(_) => std::thread::sleep(Duration::from_millis(150)),
                }
            }
        });
        Ok(())
    }
}

fn serve(line: TcpStream, views: &Mutex<HashMap<String, String>>) -> std::io::Result<()> {
    line.set_nonblocking(false)?;
    line.set_read_timeout(Some(Duration::from_secs(2)))?;
    line.set_write_timeout(Some(Duration::from_secs(2)))?;
    let mut head = Vec::new();
    for row in BufReader::new((&line).take(8192)).lines() {
        let row = row?;
        if row.is_empty() {
            break;
        }
        head.push(row);
    }
    let (status, body) = answer(&head, &views.lock().unwrap());
    write!(&line, "HTTP/1.1 {status}\r\ncontent-type: application/json; charset=utf-8\r\ncontent-length: {}\r\ncache-control: no-store\r\nconnection: close\r\n\r\n{body}", body.len())
}

fn answer(head: &[String], views: &HashMap<String, String>) -> (&'static str, String) {
    let no = |status, text: &str| (status, serde_json::json!({ "error": text }).to_string());
    let find = |name: &str| head.iter().skip(1).filter_map(|h| h.split_once(':')).find(|(n, _)| n.trim().eq_ignore_ascii_case(name)).map(|(_, v)| v.trim());
    // A website open in a browser always says where it comes from, or asks for a host of its own.
    let here = [format!("127.0.0.1:{PORT}"), format!("localhost:{PORT}")];
    if find("origin").is_some() || !find("host").is_some_and(|h| here.iter().any(|x| x == h)) {
        return no("403 Forbidden", "Websites can't connect.");
    }
    match head.first().map(|h| h.split(' ').take(2).collect::<Vec<_>>()).as_deref() {
        Some(["GET", "/v1"]) => {}
        Some(["GET", _]) => return no("404 Not Found", "Ask for /v1."),
        _ => return no("405 Method Not Allowed", "Only reading is possible."),
    }
    let key = find("authorization").and_then(|a| a.strip_prefix("Bearer ")).unwrap_or_default();
    let print: String = Sha256::digest(key.as_bytes()).iter().map(|b| format!("{b:02x}")).collect();
    match views.get(&print) {
        Some(v) => ("200 OK", v.clone()),
        None => no("401 Unauthorized", "This key isn't approved in LODEST4R."),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn answers_only_approved_apps_on_this_computer() {
        // The fingerprint of "key".
        let views = HashMap::from([("2c70e12b7a0646f92279f427c7b38e7334d8e5389cff167a1dc30e73f826b683".to_string(), "{}".to_string())]);
        let ask = |rows: &[&str]| answer(&rows.iter().map(|r| r.to_string()).collect::<Vec<_>>(), &views).0[..3].to_string();
        let host = "Host: 127.0.0.1:47114";
        assert_eq!(ask(&["GET /v1 HTTP/1.1", host, "Authorization: Bearer key"]), "200");
        assert_eq!(ask(&["GET /v1 HTTP/1.1", host, "Authorization: Bearer wrong"]), "401");
        assert_eq!(ask(&["GET /v1 HTTP/1.1", host]), "401");
        assert_eq!(ask(&["GET /v1 HTTP/1.1", host, "Authorization: Bearer key", "Origin: https://example.com"]), "403");
        assert_eq!(ask(&["GET /v1 HTTP/1.1", "Host: example.com", "Authorization: Bearer key"]), "403");
        assert_eq!(ask(&["POST /v1 HTTP/1.1", host, "Authorization: Bearer key"]), "405");
        assert_eq!(ask(&["GET / HTTP/1.1", host, "Authorization: Bearer key"]), "404");
        assert_eq!(ask(&[]), "403");
    }
}
