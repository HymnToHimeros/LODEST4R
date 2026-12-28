//! Two small things Windows does for the person: putting a text on the clipboard, and opening a website in their own browser.
//! The overlay never has the keyboard, so its web page isn't allowed to copy by itself.

use tauri::Url;

const LONGEST: usize = 4000;

pub fn copy(text: &str) -> Result<(), String> {
    if text.is_empty() || text.len() > LONGEST || text.contains('\0') {
        return Err("That can't be copied.".into());
    }
    imp::copy(text)
}

fn plain(url: &str) -> Result<Url, String> {
    Url::parse(url).ok().filter(|u| u.scheme() == "https" && u.port().is_none() && u.username().is_empty() && u.password().is_none() && u.host_str().is_some_and(|h| h.contains('.'))).ok_or("Only ordinary websites can be opened.".into())
}

pub fn open(url: &str) -> Result<(), String> {
    imp::open(plain(url)?.as_str())
}

#[cfg(windows)]
mod imp {
    use windows::{
        core::{w, HSTRING},
        Win32::{
            Foundation::{GlobalFree, HANDLE},
            System::{
                DataExchange::{CloseClipboard, EmptyClipboard, OpenClipboard, SetClipboardData},
                Memory::{GlobalAlloc, GlobalLock, GlobalUnlock, GMEM_MOVEABLE},
            },
            UI::{Shell::ShellExecuteW, WindowsAndMessaging::SW_SHOWNORMAL},
        },
    };

    const UNICODE_TEXT: u32 = 13;

    pub fn copy(text: &str) -> Result<(), String> {
        let wide: Vec<u16> = text.encode_utf16().chain([0]).collect();
        let said = |_| "Windows didn't let it be copied. Try again.".to_string();
        // SAFETY: the memory is as long as the text, and belongs to Windows once SetClipboardData took it.
        unsafe {
            let place = GlobalAlloc(GMEM_MOVEABLE, wide.len() * 2).map_err(said)?;
            let to = GlobalLock(place).cast::<u16>();
            if to.is_null() {
                let _ = GlobalFree(Some(place));
                return Err("There is no room to copy it.".into());
            }
            std::ptr::copy_nonoverlapping(wide.as_ptr(), to, wide.len());
            let _ = GlobalUnlock(place);
            // Another program may be holding the clipboard for a moment.
            if !(0..10).any(|_| OpenClipboard(None).is_ok() || { std::thread::sleep(std::time::Duration::from_millis(20)); false }) {
                let _ = GlobalFree(Some(place));
                return Err("Another program is using the clipboard. Try again.".into());
            }
            let done = EmptyClipboard().and_then(|()| SetClipboardData(UNICODE_TEXT, Some(HANDLE(place.0))));
            let _ = CloseClipboard();
            if done.is_err() {
                let _ = GlobalFree(Some(place));
            }
            done.map(|_| ()).map_err(said)
        }
    }

    pub fn open(url: &str) -> Result<(), String> {
        // SAFETY: both texts live until the call is over.
        let r = unsafe { ShellExecuteW(None, w!("open"), &HSTRING::from(url), None, None, SW_SHOWNORMAL) };
        if r.0 as usize > 32 { Ok(()) } else { Err("Windows couldn't open your browser.".into()) }
    }
}

#[cfg(not(windows))]
mod imp {
    pub fn copy(_: &str) -> Result<(), String> {
        Err("This only works on Windows.".into())
    }
    pub fn open(_: &str) -> Result<(), String> {
        Err("This only works on Windows.".into())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn opens_only_ordinary_websites() {
        assert!(plain("https://example.com/a?b=c").is_ok());
        for bad in ["http://example.com", "file:///C:/x.exe", "https://me@example.com", "https://localhost/", "calc.exe", "https://example.com:8443/", ""] {
            assert!(plain(bad).is_err(), "{bad}");
        }
    }

    /// The only thing here that can be tried for real without opening a window.
    #[cfg(windows)]
    #[test]
    fn copies() {
        copy("EFO01 test").unwrap();
        assert!(copy("").is_err());
    }
}
