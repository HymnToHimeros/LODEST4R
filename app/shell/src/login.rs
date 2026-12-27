//! Signing in on a company's own page, and asking its servers with that login.
//! The windows of the app can start both, but never get the login itself.

use std::{collections::HashMap, path::Path, time::Duration};

use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Manager, Url, WebviewUrl, WebviewWindowBuilder};

use crate::secrets;

const WINDOW: &str = "sign-in";
const LARGEST_ANSWER: usize = 2_000_000;

/// The list of websites is locked away together with the login, so it can't be widened later.
#[derive(Serialize, Deserialize)]
struct Login {
    hosts: Vec<String>,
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

/// Keeps only the cookies that were asked for, and only once all of them are there.
fn pick(have: &[(String, String)], want: &[String]) -> Option<String> {
    want.iter()
        .map(|w| have.iter().find(|(n, v)| n == w && !v.is_empty()).map(|(n, v)| format!("{n}={v}")))
        .collect::<Option<Vec<_>>>()
        .filter(|c| !c.is_empty())
        .map(|c| c.join("; "))
}

/// Opens the sign-in page in a window that remembers nothing, and waits until the person is signed in or closes it.
pub async fn sign_in(app: AppHandle, dir: &Path, key: &str, page: &str, hosts: Vec<String>, cookies: Vec<String>) -> Result<(), String> {
    let url = Url::parse(page).ok().filter(|u| u.scheme() == "https").ok_or("The sign-in page has a wrong address.")?;
    if app.get_webview_window(WINDOW).is_some() {
        return Err("A sign-in window is already open.".into());
    }
    WebviewWindowBuilder::new(&app, WINDOW, WebviewUrl::External(url.clone()))
        .title(format!("Sign in: {}", url.host_str().unwrap_or_default()))
        .inner_size(1000.0, 760.0)
        .incognito(true)
        .build()
        .map_err(|e| e.to_string())?;
    loop {
        tokio::time::sleep(Duration::from_secs(1)).await;
        let Some(w) = app.get_webview_window(WINDOW) else {
            return Err("The sign-in window was closed before you were signed in.".into());
        };
        let from = url.clone();
        // Reading cookies on the window's own thread would freeze it on Windows.
        let found = tauri::async_runtime::spawn_blocking(move || w.cookies_for_url(from)).await;
        let Ok(Ok(found)) = found else { continue };
        let have: Vec<_> = found.iter().map(|c| (c.name().to_string(), c.value().to_string())).collect();
        if let Some(cookie) = pick(&have, &cookies) {
            let text = serde_json::to_string(&Login { hosts, cookie }).map_err(|e| e.to_string())?;
            let saved = secrets::save(dir, key, &text);
            if let Some(w) = app.get_webview_window(WINDOW) {
                let _ = w.destroy();
            }
            return saved;
        }
    }
}

pub async fn ask(dir: &Path, key: &str, a: Ask) -> Result<String, String> {
    let login: Login = serde_json::from_str(&secrets::open(dir, key)?).map_err(|_| "The saved login is damaged. Turn this off and on again to sign in.".to_string())?;
    let url = allowed(&a.url, &login.hosts)?;
    let client = reqwest::Client::builder()
        .user_agent(concat!("LODEST4R/", env!("CARGO_PKG_VERSION")))
        // Following a redirect could carry the login to another website.
        .redirect(reqwest::redirect::Policy::none())
        .timeout(Duration::from_secs(20))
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
    let mut answer = r.header("cookie", login.cookie).send().await.map_err(|e| {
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
        let want = vec!["a".to_string(), "b".to_string()];
        assert_eq!(pick(&[c("x", "9"), c("b", "2"), c("a", "1")], &want), Some("a=1; b=2".into()));
        assert_eq!(pick(&[c("a", "1")], &want), None);
        assert_eq!(pick(&[c("a", "1"), c("b", "")], &want), None);
        assert_eq!(pick(&[c("a", "1")], &[]), None);
    }
}
