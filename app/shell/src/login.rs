//! Signing in on a company's own page, and asking its servers with that login.
//! Every login has a browser folder of its own, so signing out or switching accounts elsewhere can't end it.
//! The windows of the app can start both, but never get the login itself.

use std::{collections::{BTreeMap, HashMap}, path::{Path, PathBuf}, time::Duration};

use md5::{Digest, Md5};
use serde::{Deserialize, Serialize};
use tauri::{webview::NewWindowResponse, AppHandle, Manager, Url, WebviewUrl, WebviewWindow, WebviewWindowBuilder};

use crate::secrets;

pub const WINDOW: &str = "sign-in";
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
    /// Parts of the answer that belong to the login, each with the places it may have there. They are locked away and never shown to a window.
    #[serde(default)]
    keep: HashMap<String, Vec<String>>,
    /// Parts of a key that are sent as cookies.
    #[serde(default)]
    cookies: Vec<String>,
    /// What stands at the head of the answer under these names comes along with it.
    #[serde(default)]
    show: Vec<String>,
}

/// What a person's typed login was swapped for, so that a website hands out new logins. It does nothing else, and `renew` is the only way to use it.
const KEY: &str = "-again";
/// A login that is only being tried, before it takes the place of the one before.
const NEXT: &str = "-next";
fn is_key(name: &str) -> bool {
    name.strip_suffix(NEXT).unwrap_or(name).ends_with(KEY)
}
fn read(dir: &Path, key: &str) -> Result<Login, String> {
    serde_json::from_str(&secrets::open(dir, key)?).map_err(|_| "The saved login is damaged. Sign in again.".to_string())
}
fn write_down(dir: &Path, key: &str, login: &Login) -> Result<(), String> {
    secrets::save(dir, key, &serde_json::to_string(login).map_err(|e| e.to_string())?)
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
pub fn folder(dir: &Path, key: &str) -> PathBuf {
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
/// An account whose own folder serves other games has a second one, with a number behind its name (see `room` in app/ui/connections.ts).
pub fn sweep(dir: &Path) {
    let Ok(all) = std::fs::read_dir(dir.join("logins")) else { return };
    let (folders, files): (Vec<_>, Vec<_>) = all.flatten().map(|f| f.path()).partition(|f| f.is_dir());
    let name = |f: &Path| f.file_name().unwrap_or_default().to_string_lossy().into_owned();
    // A login that is only being tried is called so (see app/ui/connections.ts for the first).
    let (tried, files): (Vec<_>, Vec<_>) = files.into_iter().partition(|f| name(f).ends_with("-new.bin") || name(f).ends_with("-next.bin"));
    for f in tried {
        let _ = std::fs::remove_file(f);
    }
    let first = |f: &str| -> Option<String> {
        let (account, site) = f.rsplit_once('_')?;
        let (account, n) = account.rsplit_once('-')?;
        n.bytes().all(|b| b.is_ascii_digit()).then(|| format!("{account}_{site}"))
    };
    let used = |f: &str| files.iter().any(|x| name(x).starts_with(f));
    for f in folders.iter().filter(|f| !used(&name(f)) && !first(&name(f)).is_some_and(|x| used(&x))) {
        let _ = std::fs::remove_dir_all(f);
    }
}

pub async fn ask(dir: &Path, key: &str, a: Ask) -> Result<String, String> {
    if is_key(key) {
        return Err("This only brings new logins.".into());
    }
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
        write_down(dir, key, &Login { hosts, open, cookie: with(&start, &found), typed: true })?;
    }
    Ok(answer)
}

/// What is to be made anew with a key.
#[derive(Deserialize)]
pub struct Anew {
    /// The saved logins, each with the cookies it needs.
    slots: Vec<(String, Vec<String>)>,
    /// What each cookie is: a part of the key or of the answer.
    parts: HashMap<String, String>,
    /// A login is the same person's if one of these cookies says the same as that part of the key.
    whose: (Vec<String>, String),
}
#[derive(Serialize)]
pub struct Renewed {
    answer: String,
    /// Those that wait beside the old ones now, to be tried.
    slots: Vec<String>,
}

/// What may stand in a cookie as it is.
fn bare(v: &str) -> bool {
    !v.is_empty() && v.bytes().all(|b| b.is_ascii_graphic() && !matches!(b, b'"' | b',' | b';' | b'\\'))
}
/// The parts of a login by name, as the website wrote them.
fn named(login: &Login) -> BTreeMap<String, String> {
    let as_is = |v: &str| if login.typed { percent_encoding::percent_decode_str(v).decode_utf8_lossy().into_owned() } else { v.to_string() };
    login.cookie.split("; ").filter_map(|p| p.split_once('=')).map(|(n, v)| (n.into(), as_is(v))).collect()
}
/// The new login in the place of an old one, for the same websites. Nothing if the old one is somebody else's, or if a part is missing.
fn made(old: Login, names: &[String], have: &BTreeMap<String, String>, n: &Anew) -> Option<Login> {
    let (mine, me) = (named(&old), have.get(&n.whose.1)?);
    if old.typed || !n.whose.0.iter().any(|c| mine.get(c) == Some(me)) {
        return None;
    }
    let all: Option<Vec<String>> = names.iter().map(|c| have.get(n.parts.get(c)?).filter(|v| bare(v)).map(|v| format!("{c}={v}"))).collect();
    Some(Login { cookie: all.filter(|a| !a.is_empty())?.join("; "), ..old })
}

/// Only what stands at the very top of an answer, because anything further down could be part of a login.
fn top(answer: &str) -> String {
    match serde_json::from_str(answer) {
        Ok(serde_json::Value::Object(all)) => serde_json::Value::Object(all.into_iter().filter(|(_, v)| !v.is_object() && !v.is_array()).collect()).to_string(),
        _ => String::new(),
    }
}

/// Asks for a new login with the key, and puts it beside each old one under `NEXT`. The old ones stay until `settle` says that the new ones work.
pub async fn renew(dir: &Path, key: &str, a: Ask, n: Anew) -> Result<Renewed, String> {
    let browser = key.strip_suffix(NEXT).unwrap_or(key).strip_suffix(KEY).ok_or("That brings no new logins.")?;
    let _changing = CHANGING.lock().await;
    let login = read(dir, key)?;
    let url = allowed(&a.url, &login.hosts)?;
    let mut a = fill(a, "cookie", &login.cookie);
    let (keep, mut have) = (std::mem::take(&mut a.keep), named(&login));
    let sent: Vec<String> = a.cookies.iter().filter_map(|c| have.get(c).filter(|v| bare(v)).map(|v| format!("{c}={v}"))).collect();
    let (answer, found) = take_out(send(url, a, (!sent.is_empty()).then(|| sent.join("; "))).await?, &keep);
    let mut slots = Vec::new();
    if !found.is_empty() && found.len() == keep.len() {
        have.extend(found);
        for (slot, names) in &n.slots {
            let old = (belongs(browser, slot) && !is_key(slot)).then(|| read(dir, slot).ok()).flatten();
            if let Some(new) = old.and_then(|old| made(old, names, &have, &n)) {
                write_down(dir, &format!("{slot}{NEXT}"), &new)?;
                slots.push(slot.clone());
            }
        }
    }
    Ok(Renewed { answer: top(&answer), slots })
}

/// Puts a login beside the one that is there, to be tried first. It comes from the account.
pub fn beside(dir: &Path, slot: &str, text: &str) -> Result<(), String> {
    serde_json::from_str::<Login>(text).map_err(|_| "That login can't be read.".to_string())?;
    secrets::save(dir, &format!("{slot}{NEXT}"), text)
}
/// The one that was tried takes its place, or is thrown away. Where there was one before and it is gone, it was switched off meanwhile, so only with `first` it may be the first.
pub async fn settle(dir: &Path, slot: &str, good: bool, first: bool) -> Result<bool, String> {
    let _changing = CHANGING.lock().await;
    let next = format!("{slot}{NEXT}");
    let goes = good && (first || secrets::open(dir, slot).is_ok());
    if goes {
        secrets::save(dir, slot, &secrets::open(dir, &next)?)?;
    }
    secrets::forget(dir, &next)?;
    Ok(goes)
}

/// The cookies of a login by name. Only for one that the person leaves on the server on purpose, and never for anything that was made from a password.
pub fn cookies_of(dir: &Path, slot: &str) -> Result<BTreeMap<String, String>, String> {
    let login = read(dir, slot)?;
    if login.typed || is_key(slot) { Err("This login stays on this computer.".into()) } else { Ok(named(&login)) }
}

/// A login with some of its parts replaced or added.
fn with(login: &str, new: &HashMap<String, String>) -> String {
    let mut parts: BTreeMap<String, String> = login.split("; ").filter_map(|p| p.split_once('=')).map(|(n, v)| (n.into(), v.into())).collect();
    for (name, value) in new {
        parts.insert(name.clone(), percent_encoding::utf8_percent_encode(value, percent_encoding::NON_ALPHANUMERIC).to_string());
    }
    parts.iter().map(|(n, v)| format!("{n}={v}")).collect::<Vec<_>>().join("; ")
}

/// A place in an answer: names with "/" between them, and "[name=value]" for the thing in a list where that is so.
fn place<'a>(all: &'a mut serde_json::Value, path: &str) -> Option<&'a mut serde_json::Value> {
    path.split('/').try_fold(all, |at, step| match step.strip_prefix('[').and_then(|s| s.strip_suffix(']')?.split_once('=')) {
        Some((name, value)) => at.as_array_mut()?.iter_mut().find(|x| x.get(name).is_some_and(|v| v.as_str().map_or_else(|| v.to_string() == value, |s| s == value))),
        None => at.get_mut(step),
    })
}
/// Takes the parts that belong to the login out of an answer.
fn take_out(answer: String, keep: &HashMap<String, Vec<String>>) -> (String, HashMap<String, String>) {
    let mut found = HashMap::new();
    let Ok(mut all @ serde_json::Value::Object(_)) = serde_json::from_str(&answer) else { return (answer, found) };
    for (name, places) in keep {
        for at in places {
            let Some(there) = place(&mut all, at) else { continue };
            let value = match &*there {
                serde_json::Value::String(s) if !s.is_empty() => s.clone(),
                serde_json::Value::Number(n) => n.to_string(),
                _ => continue,
            };
            found.entry(name.clone()).or_insert(value);
            *there = "kept".into();
        }
    }
    (all.to_string(), found)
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
    // What a website puts into the browser's own store is part of a login, so that is never shown.
    let head: serde_json::Map<String, serde_json::Value> = a.show.iter().filter(|n| !n.eq_ignore_ascii_case("set-cookie")).filter_map(|n| Some((n.clone(), answer.headers().get(n.as_str())?.to_str().ok()?.into()))).collect();
    let mut bytes = Vec::new();
    while let Some(part) = answer.chunk().await.map_err(|_| "The answer broke off.".to_string())? {
        bytes.extend_from_slice(&part);
        if bytes.len() > LARGEST_ANSWER {
            return Err("The answer was far too long.".into());
        }
    }
    let text = String::from_utf8(bytes).map_err(|_| "The answer was unreadable.".to_string())?;
    Ok(if head.is_empty() { text } else { with_head(text, head) })
}
fn with_head(text: String, head: serde_json::Map<String, serde_json::Value>) -> String {
    let Ok(serde_json::Value::Object(mut all)) = serde_json::from_str(&text) else { return text };
    all.insert("head".into(), head.into());
    serde_json::Value::Object(all).to_string()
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
    fn finds_parts_of_a_login_deep_in_an_answer() {
        let keep = |all: &[(&str, &str)]| all.iter().map(|(n, p)| (n.to_string(), vec![p.to_string()])).collect::<HashMap<_, _>>();
        let answer = r#"{"retcode":0,"data":{"token":{"token":"v2_secret.==","type":1},"user":{"aid":"77","mid":"abc_hy"},"tokens":[{"token_type":2,"token":"L"},{"token_type":4,"token":"C"}]}}"#;
        let (shown, found) = take_out(answer.into(), &keep(&[("k", "data/token/token"), ("aid", "data/user/aid"), ("l", "data/tokens/[token_type=2]/token"), ("c", "data/tokens/[token_type=4]/token"), ("none", "data/tokens/[token_type=9]/token"), ("lost", "data/nothing/here")]));
        assert_eq!(found, HashMap::from([("k", "v2_secret.=="), ("aid", "77"), ("l", "L"), ("c", "C")].map(|(a, b)| (a.to_string(), b.to_string()))));
        for gone in ["v2_secret", "\"77\"", "\"L\"", "\"C\""] {
            assert!(!shown.contains(gone), "{shown}");
        }
        assert!(shown.contains("abc_hy"));
        // Whatever is left below the top could still be part of a login.
        assert_eq!(top(&shown), r#"{"retcode":0}"#);
        assert_eq!(top("<html>"), "");
    }

    #[test]
    fn a_new_login_is_only_for_the_same_person_and_the_same_websites() {
        let login = |cookie: &str| Login { hosts: vec!["api.example.com".into()], open: vec![], cookie: cookie.into(), typed: false };
        let text = |s: &[&str]| s.iter().map(|x| x.to_string()).collect::<Vec<_>>();
        let n = Anew {
            slots: vec![], whose: (text(&["uid_v2", "uid"]), "aid".into()),
            parts: HashMap::from([("token_v2", "fresh"), ("uid_v2", "aid"), ("code_v2", "code")].map(|(a, b)| (a.to_string(), b.to_string()))),
        };
        let have = BTreeMap::from([("aid", "77"), ("fresh", "v2_x.=="), ("bad", "a;b")].map(|(a, b)| (a.to_string(), b.to_string())));
        let wanted = text(&["token_v2", "uid_v2"]);
        let new = made(login("token_v2=old; uid_v2=77"), &wanted, &have, &n).unwrap();
        assert_eq!((new.cookie.as_str(), new.hosts), ("token_v2=v2_x.==; uid_v2=77", text(&["api.example.com"])));
        // An older login of the same person is brought up to date.
        assert!(made(login("token=old; uid=77"), &wanted, &have, &n).is_some());
        assert!(made(login("token_v2=old; uid_v2=78"), &wanted, &have, &n).is_none());
        // A part that isn't there, and one that would break out of its cookie.
        assert!(made(login("uid=77"), &text(&["token_v2", "code_v2"]), &have, &n).is_none());
        let broken = Anew { parts: HashMap::from([("token_v2".to_string(), "bad".to_string())]), slots: vec![], whose: n.whose.clone() };
        assert!(made(login("uid=77"), &text(&["token_v2"]), &have, &broken).is_none());
        assert!(made(Login { typed: true, ..login("uid=77") }, &wanted, &have, &n).is_none());
        assert!(made(login("uid=77"), &[], &have, &n).is_none());
    }

    #[test]
    fn a_key_only_brings_new_logins() {
        for key in ["a_site-again", "a_site-again-next"] {
            assert!(is_key(key));
        }
        for not in ["a_site", "a_site-next", "a_site-again-codes", "again"] {
            assert!(!is_key(not), "{not}");
        }
        let shown = with_head(r#"{"retcode":-1}"#.into(), serde_json::Map::from_iter([("x".to_string(), "1".into())]));
        assert_eq!(shown, r#"{"head":{"x":"1"},"retcode":-1}"#);
        assert_eq!(with_head("plain".into(), serde_json::Map::new()), "plain");
    }

    #[test]
    fn sweeps_only_folders_without_a_login() {
        let d = std::env::temp_dir().join(format!("lodest4r-sweep-{}", std::process::id()));
        for f in ["keep", "more", "gone", "one-main_site", "one-main-2_site", "two-main-2_site"] {
            std::fs::create_dir_all(folder(&d, f)).unwrap();
        }
        std::fs::write(d.join("logins").join("keep.bin"), "x").unwrap();
        std::fs::write(d.join("logins").join("more-account.bin"), "x").unwrap();
        std::fs::write(d.join("logins").join("one-main_site-account.bin"), "x").unwrap();
        std::fs::write(d.join("logins").join("gone-new.bin"), "x").unwrap();
        std::fs::write(d.join("logins").join("keep-next.bin"), "x").unwrap();
        sweep(&d);
        assert!(folder(&d, "keep").exists() && folder(&d, "more").exists() && !folder(&d, "gone").exists());
        // The second folder of an account goes with its login, like the first.
        assert!(folder(&d, "one-main_site").exists() && folder(&d, "one-main-2_site").exists() && !folder(&d, "two-main-2_site").exists());
        assert!(d.join("logins").join("keep.bin").exists() && !d.join("logins").join("gone-new.bin").exists() && !d.join("logins").join("keep-next.bin").exists());
        std::fs::remove_dir_all(d).unwrap();
    }
}
