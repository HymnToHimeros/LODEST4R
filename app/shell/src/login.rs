//! Signing in on a company's own page, and asking its servers with that login.
//! Every login has a browser folder of its own, so signing out or switching accounts elsewhere can't end it.
//! The windows of the app can start both, but never get the login itself.

use std::{collections::HashMap, path::{Path, PathBuf}, time::Duration};

use serde::{Deserialize, Serialize};
use tauri::{webview::NewWindowResponse, AppHandle, Manager, Url, WebviewUrl, WebviewWindow, WebviewWindowBuilder};

use crate::secrets;

const WINDOW: &str = "sign-in";
const LARGEST_ANSWER: usize = 16_000_000;

/// The list of websites is locked away together with the login, so it can't be widened later.
#[derive(Serialize, Deserialize)]
struct Login {
    hosts: Vec<String>,
    /// Websites that may be asked too, but never get the login.
    #[serde(default)]
    open: Vec<String>,
    cookie: String,
}

#[derive(Deserialize)]
pub struct Ask {
    method: String,
    url: String,
    headers: HashMap<String, String>,
    body: Option<String>,
}

fn allowed(url: &str, hosts: &[String]) -> Result<Url, String> {
    let u = Url::parse(url).map_err(|_| "That isn't a web address.".to_string())?;
    let plain = u.scheme() == "https" && u.port().is_none() && u.username().is_empty() && u.password().is_none();
    if plain && u.host_str().is_some_and(|h| hosts.iter().any(|x| x == h)) {
        Ok(u)
    } else {
        Err("This login may not be sent there.".into())
    }
}

/// Finds the first set of cookies that is complete, and keeps nothing but the cookies named in the sets.
fn pick(have: &[(String, String)], sets: &[Vec<String>]) -> Option<String> {
    let value = |name: &String| have.iter().find(|(n, v)| n == name && !v.is_empty());
    sets.iter().find(|s| !s.is_empty() && s.iter().all(|n| value(n).is_some()))?;
    let mut names: Vec<&String> = sets.iter().flatten().collect();
    names.sort();
    names.dedup();
    Some(names.into_iter().filter_map(value).map(|(n, v)| format!("{n}={v}")).collect::<Vec<_>>().join("; "))
}

/// The browser folder of one login. The name was checked by `secrets`.
fn folder(dir: &Path, key: &str) -> PathBuf {
    dir.join("logins").join(key)
}

#[derive(Serialize, PartialEq, Debug)]
#[serde(rename_all = "lowercase")]
pub enum Look {
    /// The window is gone.
    Closed,
    /// Nobody is signed in yet.
    Waiting,
    /// Signed in, with the login that was already saved.
    Same,
    /// Signed in, and a new login was saved just now.
    New,
}

/// Opens the company's page in the login's own browser. Signing in, settings and human checks all happen there.
pub fn open(app: &AppHandle, dir: &Path, key: &str, page: &str) -> Result<(), String> {
    secrets::check(key)?;
    let url = Url::parse(page).ok().filter(|u| u.scheme() == "https").ok_or("The sign-in page has a wrong address.")?;
    if let Some(w) = app.get_webview_window(WINDOW) {
        let _ = w.set_focus();
        return Err("A sign-in window is already open. Close it first.".into());
    }
    let w = WebviewWindowBuilder::new(app, WINDOW, WebviewUrl::External(url.clone()))
        .title(format!("LODEST4R sign-in: {}", url.host_str().unwrap_or_default()))
        .inner_size(1060.0, 800.0)
        .center()
        .data_directory(folder(dir, key))
        // "Sign in with Google" and the like open a second window. Without this they do nothing at all.
        .on_new_window(|_, _| NewWindowResponse::Allow)
        .build()
        .map_err(|e| format!("The sign-in window couldn't open. {e}"))?;
    let _ = w.set_focus();
    Ok(())
}

/// Asks the window's browser for the cookies it would send to `url`.
/// The ready-made call for this holds up every window of the program while that browser is busy, so this one only leaves a note.
#[cfg(windows)]
async fn cookies(w: &WebviewWindow, url: Url) -> Option<Vec<(String, String)>> {
    use webview2_com::{take_pwstr, GetCookiesCompletedHandler, Microsoft::Web::WebView2::Win32::ICoreWebView2_2};
    use windows::core::{Interface, HSTRING, PWSTR};

    let (tx, mut rx) = tokio::sync::mpsc::unbounded_channel();
    w.with_webview(move |page| {
        // SAFETY: runs on the browser's own thread, and every object is used only while Windows holds it for us.
        let _ = unsafe {
            (|| -> windows::core::Result<()> {
                let manager = page.controller().CoreWebView2()?.cast::<ICoreWebView2_2>()?.CookieManager()?;
                let done = GetCookiesCompletedHandler::create(Box::new(move |result, list| {
                    result?;
                    let mut found = Vec::new();
                    if let Some(list) = list {
                        let mut count = 0;
                        list.Count(&mut count)?;
                        for i in 0..count {
                            let c = list.GetValueAtIndex(i)?;
                            let (mut name, mut value) = (PWSTR::null(), PWSTR::null());
                            c.Name(&mut name)?;
                            c.Value(&mut value)?;
                            found.push((take_pwstr(name), take_pwstr(value)));
                        }
                    }
                    let _ = tx.send(found);
                    Ok(())
                }));
                manager.GetCookies(&HSTRING::from(url.as_str()), &done)
            })()
        };
    })
    .ok()?;
    tokio::time::timeout(Duration::from_secs(5), rx.recv()).await.ok()?
}

#[cfg(not(windows))]
async fn cookies(w: &WebviewWindow, url: Url) -> Option<Vec<(String, String)>> {
    Some(w.cookies_for_url(url).ok()?.iter().map(|c| (c.name().to_string(), c.value().to_string())).collect())
}

/// Checks whether the person is signed in by now, and saves the login if it is a new one.
pub async fn look(app: &AppHandle, dir: &Path, (browser, key): (&str, &str), page: &str, (hosts, open): (Vec<String>, Vec<String>), sets: Vec<Vec<String>>) -> Result<Look, String> {
    if !key.starts_with(browser) {
        return Err("That login doesn't belong to this window.".into());
    }
    let url = Url::parse(page).map_err(|_| "The sign-in page has a wrong address.".to_string())?;
    let Some(w) = app.get_webview_window(WINDOW) else { return Ok(Look::Closed) };
    let Some(have) = cookies(&w, url).await else {
        return Ok(if app.get_webview_window(WINDOW).is_some() { Look::Waiting } else { Look::Closed });
    };
    let Some(cookie) = pick(&have, &sets) else { return Ok(Look::Waiting) };
    let text = serde_json::to_string(&Login { hosts, open, cookie }).map_err(|e| e.to_string())?;
    if secrets::open(dir, key).is_ok_and(|old| old == text) {
        return Ok(Look::Same);
    }
    secrets::save(dir, key, &text)?;
    Ok(Look::New)
}

pub fn close(app: &AppHandle) {
    if let Some(w) = app.get_webview_window(WINDOW) {
        let _ = w.destroy();
    }
}

pub async fn forget(app: &AppHandle, dir: &Path, key: &str) -> Result<(), String> {
    secrets::check(key)?;
    close(app);
    let f = folder(dir, key);
    // The browser needs a moment to let go of its files.
    for _ in 0..20 {
        if !f.exists() || std::fs::remove_dir_all(&f).is_ok() {
            return Ok(());
        }
        tokio::time::sleep(Duration::from_millis(300)).await;
    }
    Err("Some of its files are still in use. They are erased the next time LODEST4R starts.".into())
}

/// Erases browser folders that no saved login belongs to any more. A login's name starts with its folder's name.
pub fn sweep(dir: &Path) {
    let Ok(all) = std::fs::read_dir(dir.join("logins")) else { return };
    let (folders, files): (Vec<_>, Vec<_>) = all.flatten().map(|f| f.path()).partition(|f| f.is_dir());
    let name = |f: &Path| f.file_name().unwrap_or_default().to_string_lossy().into_owned();
    for f in folders.iter().filter(|f| !files.iter().any(|x| name(x).starts_with(&name(f)))) {
        let _ = std::fs::remove_dir_all(f);
    }
}

pub async fn ask(dir: &Path, key: &str, a: Ask) -> Result<String, String> {
    let login: Login = serde_json::from_str(&secrets::open(dir, key)?).map_err(|_| "The saved login is damaged. Sign in again.".to_string())?;
    let with_login = allowed(&a.url, &login.hosts);
    let cookie = with_login.is_ok().then_some(login.cookie);
    let url = with_login.or_else(|_| allowed(&a.url, &login.open))?;
    // Only a website that may have the login gets it, wherever in the question it is wanted.
    let a = match &cookie { Some(c) => fill(a, c), None => a };
    send(url, a, cookie).await
}

/// Puts parts of the login where a website wants them: {{cookie:NAME}} in a header or in a body.
fn fill(mut a: Ask, cookie: &str) -> Ask {
    for part in cookie.split("; ") {
        let Some((name, value)) = part.split_once('=') else { continue };
        let mark = format!("{{{{cookie:{name}}}}}");
        let plain = percent_encoding::percent_decode_str(value).decode_utf8_lossy().into_owned();
        // A body is JSON, so signs that mean something there are written the safe way.
        let quoted = serde_json::to_string(&plain).unwrap_or_default();
        if let Some(body) = a.body.as_mut() {
            *body = body.replace(&mark, quoted.trim_start_matches('"').trim_end_matches('"'));
        }
        for v in a.headers.values_mut() {
            *v = v.replace(&mark, &plain);
        }
    }
    a
}

/// Asks a website without any login.
pub async fn ask_open(hosts: &[String], a: Ask) -> Result<String, String> {
    send(allowed(&a.url, hosts)?, a, None).await
}

async fn send(url: Url, a: Ask, cookie: Option<String>) -> Result<String, String> {
    let client = reqwest::Client::builder()
        .user_agent(concat!("LODEST4R/", env!("CARGO_PKG_VERSION")))
        // Following a redirect could carry the login to another website.
        .redirect(reqwest::redirect::Policy::none())
        .timeout(Duration::from_secs(40))
        .build()
        .map_err(|_| "The connection couldn't be started.".to_string())?;
    let mut r = match a.method.as_str() {
        "GET" => client.get(url),
        "POST" => client.post(url),
        _ => return Err("That kind of request isn't allowed.".into()),
    };
    for (name, value) in a.headers.iter().filter(|(n, _)| !n.eq_ignore_ascii_case("cookie") && !n.eq_ignore_ascii_case("host")) {
        r = r.header(name, value);
    }
    if let Some(body) = a.body {
        r = r.body(body);
    }
    // The errors are written here by hand, so an address or a login can never end up in one.
    if let Some(cookie) = cookie {
        r = r.header("cookie", cookie);
    }
    let mut answer = r.send().await.map_err(|e| {
        if e.is_timeout() { "It took too long to answer." } else { "It couldn't be reached. Are you online?" }.to_string()
    })?;
    if !answer.status().is_success() {
        return Err(format!("It answered with error {}.", answer.status().as_u16()));
    }
    let mut bytes = Vec::new();
    while let Some(part) = answer.chunk().await.map_err(|_| "The answer broke off.".to_string())? {
        bytes.extend_from_slice(&part);
        if bytes.len() > LARGEST_ANSWER {
            return Err("The answer was far too long.".into());
        }
    }
    String::from_utf8(bytes).map_err(|_| "The answer was unreadable.".into())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn sends_a_login_only_to_its_own_websites() {
        let hosts = vec!["api.example.com".to_string()];
        assert!(allowed("https://api.example.com/x?y=1", &hosts).is_ok());
        for bad in [
            "http://api.example.com/x",
            "https://example.com/x",
            "https://api.example.com.evil.net/x",
            "https://api.example.com@evil.net/x",
            "https://me:you@api.example.com/x",
            "https://api.example.com:8443/x",
            "https://evil.net/api.example.com",
            "file:///c:/x",
            "nonsense",
        ] {
            assert!(allowed(bad, &hosts).is_err(), "{bad}");
        }
    }

    #[test]
    fn keeps_only_the_cookies_it_needs() {
        let c = |n: &str, v: &str| (n.to_string(), v.to_string());
        let want = vec![vec!["a".to_string(), "b".to_string()], vec!["old".to_string()]];
        assert_eq!(pick(&[c("x", "9"), c("b", "2"), c("a", "1")], &want), Some("a=1; b=2".into()));
        assert_eq!(pick(&[c("x", "9"), c("old", "3"), c("a", "1")], &want), Some("a=1; old=3".into()));
        assert_eq!(pick(&[c("a", "1")], &want), None);
        assert_eq!(pick(&[c("a", "1"), c("b", "")], &want), None);
        assert_eq!(pick(&[c("a", "1")], &[vec![]]), None);
    }

    #[test]
    fn fills_the_login_in_where_it_is_wanted() {
        let a = Ask { method: "POST".into(), url: String::new(), headers: HashMap::from([("x".into(), "{{cookie:t}}".into())]), body: Some(r#"{"token":"{{cookie:t}}","other":"{{cookie:u}}"}"#.into()) };
        let a = fill(a, "s=1; t=a%2Bb%22c=");
        assert_eq!(a.headers["x"], "a+b\"c=");
        assert_eq!(a.body.unwrap(), r#"{"token":"a+b\"c=","other":"{{cookie:u}}"}"#);
    }

    #[test]
    fn sweeps_only_folders_without_a_login() {
        let d = std::env::temp_dir().join(format!("lodest4r-sweep-{}", std::process::id()));
        for f in ["keep", "more", "gone"] {
            std::fs::create_dir_all(folder(&d, f)).unwrap();
        }
        std::fs::write(d.join("logins").join("keep.bin"), "x").unwrap();
        std::fs::write(d.join("logins").join("more-account.bin"), "x").unwrap();
        sweep(&d);
        assert!(folder(&d, "keep").exists() && folder(&d, "more").exists() && !folder(&d, "gone").exists());
        std::fs::remove_dir_all(d).unwrap();
    }
}
