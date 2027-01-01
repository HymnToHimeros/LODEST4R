//! Signing in on a company's own page, and asking its servers with that login.
//! Every login has a browser folder of its own, so signing out or switching accounts elsewhere can't end it.
//! The windows of the app can start both, but never get the login itself.

use std::{collections::{BTreeMap, HashMap}, path::{Path, PathBuf}, time::Duration};

use md5::{Digest, Md5};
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
    /// It came from a form in the app instead of a website, so its parts are no cookies and are only sent where a question names them.
    #[serde(default)]
    typed: bool,
}

/// One question at a time where answers change the saved login, or two of them would undo each other.
static CHANGING: tokio::sync::Mutex<()> = tokio::sync::Mutex::const_new(());

/// Some websites want a question sealed: a sum over all its fields, with a few letters of it trading places.
#[derive(Deserialize)]
struct Seal {
    field: String,
    end: String,
    swap: Vec<(usize, usize)>,
}

#[derive(Deserialize, Default)]
pub struct Ask {
    method: String,
    url: String,
    headers: HashMap<String, String>,
    body: Option<String>,
    /// Sent as a filled-in form instead of a body.
    #[serde(default)]
    form: Option<BTreeMap<String, String>>,
    #[serde(default)]
    seal: Option<Seal>,
    /// Parts of the answer that belong to the login, each with the names it may have there. They are locked away and never shown to a window.
    #[serde(default)]
    keep: HashMap<String, Vec<String>>,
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

/// Whether a login may come out of this browser. One sign-in can serve several accounts of the person's, but only on the website it was made for.
/// Both names say which that is after their last underscore: "account_website" for the browser, "account_website-part" for a login.
fn belongs(browser: &str, key: &str) -> bool {
    let (Some((_, site)), Some((_, part))) = (browser.rsplit_once('_'), key.rsplit_once('_')) else { return false };
    !site.is_empty() && part.strip_prefix(site).is_some_and(|rest| rest.is_empty() || rest.starts_with('-'))
}

/// Checks whether the person is signed in by now, and saves the login if it is a new one.
pub async fn look(app: &AppHandle, dir: &Path, (browser, key): (&str, &str), page: &str, (hosts, open): (Vec<String>, Vec<String>), sets: Vec<Vec<String>>) -> Result<Look, String> {
    if !belongs(browser, key) {
        return Err("That login doesn't belong to this window.".into());
    }
    let url = Url::parse(page).map_err(|_| "The sign-in page has a wrong address.".to_string())?;
    let Some(w) = app.get_webview_window(WINDOW) else { return Ok(Look::Closed) };
    let Some(have) = cookies(&w, url).await else {
        return Ok(if app.get_webview_window(WINDOW).is_some() { Look::Waiting } else { Look::Closed });
    };
    let Some(cookie) = pick(&have, &sets) else { return Ok(Look::Waiting) };
    let text = serde_json::to_string(&Login { hosts, open, cookie, typed: false }).map_err(|e| e.to_string())?;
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

/// Erases what a sign-in that was cut short left behind, and then browser folders that no saved login belongs to any more. A login's name starts with its folder's name.
pub fn sweep(dir: &Path) {
    let Ok(all) = std::fs::read_dir(dir.join("logins")) else { return };
    let (folders, files): (Vec<_>, Vec<_>) = all.flatten().map(|f| f.path()).partition(|f| f.is_dir());
    let name = |f: &Path| f.file_name().unwrap_or_default().to_string_lossy().into_owned();
    // A login that is only being tried is called so (see app/ui/connections.ts).
    let (tried, files): (Vec<_>, Vec<_>) = files.into_iter().partition(|f| name(f).ends_with("-new.bin"));
    for f in tried {
        let _ = std::fs::remove_file(f);
    }
    for f in folders.iter().filter(|f| !files.iter().any(|x| name(x).starts_with(&name(f)))) {
        let _ = std::fs::remove_dir_all(f);
    }
}

pub async fn ask(dir: &Path, key: &str, a: Ask) -> Result<String, String> {
    let changing = if a.keep.is_empty() { None } else { Some(CHANGING.lock().await) };
    let saved = secrets::open(dir, key)?;
    let mut login: Login = serde_json::from_str(&saved).map_err(|_| "The saved login is damaged. Sign in again.".to_string())?;
    let with_login = allowed(&a.url, &login.hosts);
    let theirs = with_login.is_ok();
    let url = with_login.or_else(|_| allowed(&a.url, &login.open))?;
    // Only a website that may have the login gets it, wherever in the question it is wanted.
    let mut a = if theirs { fill(a, "cookie", &login.cookie) } else { a };
    let keep = std::mem::take(&mut a.keep);
    let answer = send(url, a, (theirs && !login.typed).then(|| login.cookie.clone())).await?;
    if !theirs || changing.is_none() {
        return Ok(answer);
    }
    let (answer, found) = take_out(answer, &keep);
    if !found.is_empty() {
        // Switched off in the meantime, or signed in anew: then this one no longer counts.
        if secrets::open(dir, key).ok().as_ref() != Some(&saved) {
            return Err("The login changed in the meantime. Try again.".into());
        }
        login.cookie = with(&login.cookie, &found);
        secrets::save(dir, key, &serde_json::to_string(&login).map_err(|e| e.to_string())?)?;
    }
    Ok(answer)
}

/// Signs in with what the person typed into the app. What they typed goes into this one question and is then forgotten.
/// Only what the website gives back for it is locked away, together with `start`.
pub async fn sign_in(dir: &Path, key: &str, (hosts, open): (Vec<String>, Vec<String>), start: HashMap<String, String>, typed: HashMap<String, String>, a: Ask) -> Result<String, String> {
    secrets::check(key)?;
    let _changing = CHANGING.lock().await;
    let url = allowed(&a.url, &hosts)?;
    let start = with("", &start);
    let mut a = fill(fill(a, "cookie", &start), "typed", &with("", &typed));
    let keep = std::mem::take(&mut a.keep);
    let (answer, found) = take_out(send(url, a, None).await?, &keep);
    if !keep.is_empty() && found.len() == keep.len() {
        let login = Login { hosts, open, cookie: with(&start, &found), typed: true };
        secrets::save(dir, key, &serde_json::to_string(&login).map_err(|e| e.to_string())?)?;
    }
    Ok(answer)
}

/// Whether this is a login at all, before one from the account takes the place of another.
pub fn check(text: &str) -> Result<(), String> {
    serde_json::from_str::<Login>(text).map(|_| ()).map_err(|_| "That login can't be read.".into())
}
/// The parts of a login by name. Only for the account, and only for a login the person leaves on the server on purpose.
pub fn parts(text: &str) -> Result<BTreeMap<String, String>, String> {
    let login: Login = serde_json::from_str(text).map_err(|_| "The saved login is damaged. Sign in again.".to_string())?;
    Ok(login.cookie.split("; ").filter_map(|p| p.split_once('=')).map(|(n, v)| (n.into(), v.into())).collect())
}

/// A login with some of its parts replaced or added.
fn with(login: &str, new: &HashMap<String, String>) -> String {
    let mut parts: BTreeMap<String, String> = login.split("; ").filter_map(|p| p.split_once('=')).map(|(n, v)| (n.into(), v.into())).collect();
    for (name, value) in new {
        parts.insert(name.clone(), percent_encoding::utf8_percent_encode(value, percent_encoding::NON_ALPHANUMERIC).to_string());
    }
    parts.iter().map(|(n, v)| format!("{n}={v}")).collect::<Vec<_>>().join("; ")
}

/// Takes the parts that belong to the login out of an answer.
fn take_out(answer: String, keep: &HashMap<String, Vec<String>>) -> (String, HashMap<String, String>) {
    let mut found = HashMap::new();
    let Ok(serde_json::Value::Object(mut all)) = serde_json::from_str(&answer) else { return (answer, found) };
    for (name, places) in keep {
        for place in places {
            let value = match all.get(place) {
                Some(serde_json::Value::String(s)) if !s.is_empty() => s.clone(),
                Some(serde_json::Value::Number(n)) => n.to_string(),
                _ => continue,
            };
            found.entry(name.clone()).or_insert(value);
            all.insert(place.clone(), "kept".into());
        }
    }
    (serde_json::Value::Object(all).to_string(), found)
}

/// Puts parts of the login where a website wants them: {{cookie:NAME}} in a header, a form or a body.
fn fill(mut a: Ask, kind: &str, login: &str) -> Ask {
    for part in login.split("; ") {
        let Some((name, value)) = part.split_once('=') else { continue };
        let mark = format!("{{{{{kind}:{name}}}}}");
        let plain = percent_encoding::percent_decode_str(value).decode_utf8_lossy().into_owned();
        // A body is JSON, so signs that mean something there are written the safe way.
        let quoted = serde_json::to_string(&plain).unwrap_or_default();
        if let Some(body) = a.body.as_mut() {
            *body = body.replace(&mark, quoted.trim_start_matches('"').trim_end_matches('"'));
        }
        for v in a.headers.values_mut().chain(a.form.iter_mut().flat_map(|f| f.values_mut())) {
            *v = v.replace(&mark, &plain);
        }
    }
    a
}

/// The form as it is sent, with its seal if it needs one.
fn write(mut form: BTreeMap<String, String>, seal: Option<Seal>) -> Result<String, String> {
    if let Some(s) = seal {
        let text: String = form.iter().map(|(k, v)| format!("{k}={v}&")).collect();
        let mut sum: Vec<char> = Md5::digest(format!("{text}{}", s.end).as_bytes()).iter().flat_map(|b| format!("{b:02x}").chars().collect::<Vec<_>>()).collect();
        for (i, j) in s.swap {
            if i.max(j) >= sum.len() {
                return Err("The seal is described wrongly.".into());
            }
            sum.swap(i, j);
        }
        form.insert(s.field, sum.into_iter().collect());
    }
    let mut u = Url::parse("https://form/").map_err(|_| "The form couldn't be written.".to_string())?;
    u.query_pairs_mut().extend_pairs(&form);
    Ok(u.query().unwrap_or_default().to_string())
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
    if let Some(form) = a.form {
        r = r.header("content-type", "application/x-www-form-urlencoded").body(write(form, a.seal)?);
    } else if let Some(body) = a.body {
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
    fn one_sign_in_serves_other_accounts_but_only_on_its_own_website() {
        for fine in ["first-main_site", "first-main_site-codes", "second-k3x_site", "second-k3x_site-record"] {
            assert!(belongs("first-main_site", fine), "{fine}");
        }
        for not in ["first-main_other", "first-main_sites", "second-k3x_other-site", "first-main", "site", "first-main_", ""] {
            assert!(!belongs("first-main_site", not), "{not}");
        }
        assert!(!belongs("first-main", "first-main_site") && !belongs("first-main_", "first-main_site"));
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
        let a = Ask { method: "POST".into(), url: String::new(), headers: HashMap::from([("x".into(), "{{cookie:t}}".into())]), body: Some(r#"{"token":"{{cookie:t}}","other":"{{cookie:u}}"}"#.into()), ..Default::default() };
        let a = fill(a, "cookie", "s=1; t=a%2Bb%22c=");
        assert_eq!(a.headers["x"], "a+b\"c=");
        assert_eq!(a.body.unwrap(), r#"{"token":"a+b\"c=","other":"{{cookie:u}}"}"#);
    }

    #[test]
    fn seals_a_form_after_filling_it_in() {
        let form = BTreeMap::from([("b".to_string(), "{{typed:word}}".to_string()), ("a".to_string(), "1".to_string())]);
        let a = fill(Ask { form: Some(form), ..Default::default() }, "typed", &with("", &HashMap::from([("word".to_string(), "x &=;y".to_string())])));
        // The sum of "a=1&b=x &=;y&end" is worked out here by another program.
        let sent = write(a.form.unwrap(), Some(Seal { field: "sign".into(), end: "end".into(), swap: vec![(1, 13), (5, 17), (7, 23)] })).unwrap();
        assert_eq!(sent, "a=1&b=x+%26%3D%3By&sign=480a1328737974f087c51a82874363b2");
        assert!(write(BTreeMap::new(), Some(Seal { field: "s".into(), end: String::new(), swap: vec![(0, 32)] })).is_err());
    }

    #[test]
    fn keeps_a_new_login_to_itself() {
        let keep = HashMap::from([("AUTO".to_string(), vec!["autoToken".to_string(), "auto_token".to_string()]), ("CODE".to_string(), vec!["code".to_string()])]);
        let (shown, found) = take_out(r#"{"auto_token":"s; e=c","code":"","codes":0}"#.into(), &keep);
        assert!(!shown.contains("s; e=c") && shown.contains("codes"));
        assert_eq!(found, HashMap::from([("AUTO".to_string(), "s; e=c".to_string())]));
        let login = with("AUTO=old; DEVICE=1", &found);
        let a = fill(Ask { body: Some("{{cookie:AUTO}} {{cookie:DEVICE}}".into()), ..Default::default() }, "cookie", &login);
        assert_eq!(a.body.unwrap(), "s; e=c 1");
    }

    #[test]
    fn sweeps_only_folders_without_a_login() {
        let d = std::env::temp_dir().join(format!("lodest4r-sweep-{}", std::process::id()));
        for f in ["keep", "more", "gone"] {
            std::fs::create_dir_all(folder(&d, f)).unwrap();
        }
        std::fs::write(d.join("logins").join("keep.bin"), "x").unwrap();
        std::fs::write(d.join("logins").join("more-account.bin"), "x").unwrap();
        std::fs::write(d.join("logins").join("gone-new.bin"), "x").unwrap();
        sweep(&d);
        assert!(folder(&d, "keep").exists() && folder(&d, "more").exists() && !folder(&d, "gone").exists());
        assert!(d.join("logins").join("keep.bin").exists() && !d.join("logins").join("gone-new.bin").exists());
        std::fs::remove_dir_all(d).unwrap();
    }
}
