//! The account in LODEST4R, from this PC's side. The window does the sums and locks everything that leaves, and this file carries it.
//! It also keeps what has to stay secret, locked by Windows, and the key that opens game logins. No window can read that key back.

use std::{collections::BTreeMap, fs, path::{Path, PathBuf}, time::Duration};

use aes_gcm::{aead::{Aead, KeyInit, Payload}, Aes256Gcm, Nonce};
use base64::{engine::general_purpose::STANDARD as B64, Engine};
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};

use crate::{login, secrets};

/// The only server this file ever talks to.
const SERVER: &str = "https://hydvptmlrpbrufzwyxss.supabase.co";
const LARGEST_ANSWER: usize = 24_000_000;

#[derive(Serialize)]
pub struct Said {
    status: u16,
    text: String,
}

/// Signing in, the account itself and the doors for papers. Nothing else there is anybody's business.
fn address(path: &str) -> Result<tauri::Url, String> {
    let known = ["/auth/v1/token?", "/auth/v1/logout?", "/functions/v1/account", "/rest/v1/rpc/"].iter().any(|p| path.starts_with(p));
    let plain = path.bytes().all(|b| b.is_ascii_graphic()) && !path.contains("..") && !path.contains("//") && !path.contains(['\\', '#', '%']);
    if known && plain { tauri::Url::parse(&format!("{SERVER}{path}")).map_err(|e| e.to_string()) } else { Err("The account isn't asked like that.".into()) }
}

pub async fn ask(path: &str, body: String, headers: &BTreeMap<String, String>) -> Result<Said, String> {
    let client = reqwest::Client::builder()
        .user_agent("LODEST4R (Windows)")
        .redirect(reqwest::redirect::Policy::none())
        .timeout(Duration::from_secs(40))
        .build()
        .map_err(|_| "The connection couldn't be started.".to_string())?;
    let mut r = client.post(address(path)?).header("content-type", "application/json").body(body);
    for name in ["apikey", "authorization"] {
        if let Some(v) = headers.get(name) {
            r = r.header(name, v);
        }
    }
    let mut answer = r.send().await.map_err(|_| "The LODEST4R server can't be reached.".to_string())?;
    let status = answer.status().as_u16();
    let mut bytes = Vec::new();
    while let Some(part) = answer.chunk().await.map_err(|_| "The answer broke off.".to_string())? {
        bytes.extend_from_slice(&part);
        if bytes.len() > LARGEST_ANSWER {
            return Err("The answer was far too long.".into());
        }
    }
    Ok(Said { status, text: String::from_utf8(bytes).map_err(|_| "The answer was unreadable.".to_string())? })
}

// ------------------------------------------------------------------ what stays on this PC

/// A folder of its own, so that nothing asking for a game login can ever reach it.
fn home(dir: &Path) -> PathBuf {
    dir.join("account")
}
const WHO: &str = "who";
const KEY: &str = "logins";

fn put(dir: &Path, name: &str, text: Option<&str>) -> Result<(), String> {
    match text {
        Some(t) => secrets::save(&home(dir), name, t),
        None => secrets::forget(&home(dir), name),
    }
}
/// Who is signed in. Without it, the key for the game logins goes too.
pub fn keep(dir: &Path, text: Option<&str>) -> Result<(), String> {
    if text.is_none() {
        put(dir, KEY, None)?;
    }
    put(dir, WHO, text)
}
pub fn kept(dir: &Path) -> Option<String> {
    secrets::open(&home(dir), WHO).ok()
}

#[derive(Serialize, Deserialize)]
struct Note {
    of: String,
    text: String,
}
fn note_file(dir: &Path, of: &str) -> PathBuf {
    home(dir).join("notes").join(format!("{}.json", Sha256::digest(of.as_bytes())[..16].iter().map(|b| format!("{b:02x}")).collect::<String>()))
}
/// What this PC and the account agreed on last. It says the same as the saved file beside it, so it is no more secret than that.
pub fn note(dir: &Path, of: String, text: Option<String>) -> Result<(), String> {
    let f = note_file(dir, &of);
    let Some(text) = text else {
        return match fs::remove_file(f) {
            Err(e) if e.kind() != std::io::ErrorKind::NotFound => Err(e.to_string()),
            _ => Ok(()),
        };
    };
    let err = |e: std::io::Error| e.to_string();
    fs::create_dir_all(home(dir).join("notes")).map_err(err)?;
    let fresh = f.with_extension("new");
    fs::write(&fresh, serde_json::to_string(&Note { of, text }).map_err(|e| e.to_string())?).map_err(err)?;
    fs::rename(fresh, f).map_err(err)
}
pub fn notes(dir: &Path) -> BTreeMap<String, String> {
    let Ok(all) = fs::read_dir(home(dir).join("notes")) else { return BTreeMap::new() };
    all.flatten()
        .filter(|f| f.path().extension().is_some_and(|e| e == "json"))
        .filter_map(|f| serde_json::from_str::<Note>(&fs::read_to_string(f.path()).ok()?).ok())
        .map(|n| (n.of, n.text))
        .collect()
}

// ------------------------------------------------------------------ game logins in the account

/// Takes the key. There is no way to ask for it again.
pub fn key(dir: &Path, text: &str) -> Result<(), String> {
    bytes_of(text)?;
    put(dir, KEY, Some(text))
}
fn bytes_of(text: &str) -> Result<[u8; 32], String> {
    B64.decode(text).ok().and_then(|b| b.try_into().ok()).ok_or_else(|| "That key can't be read.".to_string())
}
fn my_key(dir: &Path) -> Result<[u8; 32], String> {
    bytes_of(&secrets::open(&home(dir), KEY).map_err(|_| "Sign in with your password once more, so that game logins can be kept in the account.".to_string())?)
}

#[derive(Serialize)]
pub struct Shut {
    /// The login, locked. Only this account's own PCs can open it.
    text: String,
    /// Changes whenever the login does, and says nothing about it.
    mark: String,
}
fn aad(slot: &str) -> Vec<u8> {
    format!("lodest4r/1/login/{slot}").into_bytes()
}
fn mark_of(key: &[u8; 32], login: &str) -> String {
    // The key goes in twice, so that the sum can't be carried on by somebody who only has the mark.
    let inner = Sha256::new().chain_update(b"mark").chain_update(key).chain_update(login.as_bytes()).finalize();
    B64.encode(&Sha256::new().chain_update(key).chain_update(inner).finalize()[..12])
}
fn shut_with(key: &[u8; 32], slot: &str, login: &str) -> Result<String, String> {
    let mut all = vec![0u8; 12];
    getrandom::fill(&mut all).map_err(|_| "Windows gave no random numbers.".to_string())?;
    let shut = Aes256Gcm::new(key.into()).encrypt(Nonce::from_slice(&all), Payload { msg: login.as_bytes(), aad: &aad(slot) }).map_err(|_| "That login couldn't be locked.".to_string())?;
    all.extend(shut);
    Ok(B64.encode(all))
}
fn open_with(key: &[u8; 32], slot: &str, text: &str) -> Result<String, String> {
    let wrong = || "That login in the account can't be opened on this PC.".to_string();
    let all = B64.decode(text).map_err(|_| wrong())?;
    if all.len() < 28 {
        return Err(wrong());
    }
    let plain = Aes256Gcm::new(key.into()).decrypt(Nonce::from_slice(&all[..12]), Payload { msg: &all[12..], aad: &aad(slot) }).map_err(|_| wrong())?;
    String::from_utf8(plain).map_err(|_| wrong())
}

/// A saved game login, locked for the account. Nothing if there is none.
pub fn shut(dir: &Path, slot: &str) -> Result<Option<Shut>, String> {
    secrets::check(slot)?;
    let key = my_key(dir)?;
    let Ok(login) = secrets::open(dir, slot) else { return Ok(None) };
    Ok(Some(Shut { text: shut_with(&key, slot, &login)?, mark: mark_of(&key, &login) }))
}
/// Puts a game login from the account beside the one on this PC, to be tried. `login::settle` decides about it.
pub fn open(dir: &Path, slot: &str, text: &str) -> Result<String, String> {
    secrets::check(slot)?;
    let key = my_key(dir)?;
    let login = open_with(&key, slot, text)?;
    login::beside(dir, slot, &login)?;
    Ok(mark_of(&key, &login))
}

/// Leaves a copy of a game login on the server, for the one thing the person switched on. It goes straight from here, and no window sees it.
pub async fn give(dir: &Path, slot: &str, site: &str, headers: &BTreeMap<String, String>) -> Result<Said, String> {
    secrets::check(slot)?;
    let cookies = login::cookies_of(dir, slot)?;
    let body = serde_json::json!({ "slot": slot, "site": site, "cookies": cookies, "what": ["check-in"] });
    ask("/rest/v1/rpc/login_give", body.to_string(), headers).await
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn talks_to_nobody_but_our_own_server() {
        for good in ["/auth/v1/token?grant_type=password", "/functions/v1/account", "/rest/v1/rpc/papers_get"] {
            assert_eq!(address(good).unwrap().host_str(), Some("hydvptmlrpbrufzwyxss.supabase.co"));
        }
        for bad in ["", "/", "/auth/v1/admin/users", "/rest/v1/papers", "@evil.net/rest/v1/rpc/x", "/rest/v1/rpc/../../x", "/rest/v1/rpc//x", "/rest/v1/rpc/x#y", "/rest/v1/rpc/%2e%2e", "https://evil.net/rest/v1/rpc/x"] {
            assert!(address(bad).is_err(), "{bad}");
        }
    }

    #[test]
    fn opens_a_game_login_only_with_the_same_key_and_in_its_own_place() {
        let (key, other) = ([7u8; 32], [8u8; 32]);
        let text = shut_with(&key, "a_b", "very secret").unwrap();
        assert!(!String::from_utf8_lossy(&B64.decode(&text).unwrap()).contains("secret"));
        assert_ne!(text, shut_with(&key, "a_b", "very secret").unwrap());
        assert_eq!(open_with(&key, "a_b", &text).unwrap(), "very secret");
        assert!(open_with(&other, "a_b", &text).is_err());
        assert!(open_with(&key, "a_c", &text).is_err());
        assert!(open_with(&key, "a_b", "AAAA").is_err());
        assert_eq!(mark_of(&key, "x"), mark_of(&key, "x"));
        assert_ne!(mark_of(&key, "x"), mark_of(&key, "y"));
        assert_ne!(mark_of(&key, "x"), mark_of(&other, "x"));
    }

    #[test]
    fn keeps_notes_by_their_names() {
        let d = std::env::temp_dir().join(format!("lodest4r-notes-{}", std::process::id()));
        note(&d, "now:a/b".into(), Some("one".into())).unwrap();
        note(&d, "now:a/b".into(), Some("two".into())).unwrap();
        note(&d, "self".into(), Some("three".into())).unwrap();
        assert_eq!(notes(&d), BTreeMap::from([("now:a/b".to_string(), "two".to_string()), ("self".to_string(), "three".to_string())]));
        note(&d, "self".into(), None).unwrap();
        note(&d, "never".into(), None).unwrap();
        assert_eq!(notes(&d).len(), 1);
        fs::remove_dir_all(d).unwrap();
    }

    #[cfg(windows)]
    #[test]
    fn keeps_the_account_locked_and_forgets_it_whole() {
        let d = std::env::temp_dir().join(format!("lodest4r-account-{}", std::process::id()));
        keep(&d, Some("who and the key")).unwrap();
        key(&d, &B64.encode([7u8; 32])).unwrap();
        assert_eq!(kept(&d).unwrap(), "who and the key");
        // Nothing that asks for a game login finds it.
        assert!(secrets::open(&d, WHO).is_err());
        assert!(shut(&d, "a_b").unwrap().is_none());
        let login = r#"{"hosts":["a.test"],"open":[],"cookie":"x=1; y=2"}"#;
        secrets::save(&d, "a_b", login).unwrap();
        let s = shut(&d, "a_b").unwrap().unwrap();
        secrets::forget(&d, "a_b").unwrap();
        assert_eq!(open(&d, "a_b", &s.text).unwrap(), s.mark);
        // It waits beside its place until it was tried.
        assert!(secrets::open(&d, "a_b").is_err());
        assert_eq!(secrets::open(&d, "a_b-next").unwrap(), login);
        keep(&d, None).unwrap();
        assert!(kept(&d).is_none() && shut(&d, "a_b").is_err());
        fs::remove_dir_all(d).unwrap();
    }
}
