//! Whether Windows starts LODEST4R when the person signs in. It is one line in the person's own part of Windows' list,
//! so it needs no special rights, and Windows shows it under Startup apps, where it can be switched off as well.

/// The word that tells a start by Windows from one by the person: then only the tray shows.
pub const QUIETLY: &str = "--tray";

pub fn quietly() -> bool {
    std::env::args().any(|a| a == QUIETLY)
}

#[cfg(windows)]
mod list {
    use windows::{
        core::{w, HSTRING, PCWSTR},
        Win32::{
            Foundation::{ERROR_FILE_NOT_FOUND, ERROR_SUCCESS},
            System::Registry::{RegDeleteKeyValueW, RegGetValueW, RegSetKeyValueW, HKEY_CURRENT_USER, REG_SZ, RRF_RT_REG_SZ},
        },
    };

    const LIST: PCWSTR = w!(r"Software\Microsoft\Windows\CurrentVersion\Run");
    const NAME: PCWSTR = w!("LODEST4R");

    pub fn is_on() -> bool {
        // SAFETY: it only asks whether the line is there and wants nothing written anywhere.
        unsafe { RegGetValueW(HKEY_CURRENT_USER, LIST, NAME, RRF_RT_REG_SZ, None, None, None) == ERROR_SUCCESS }
    }

    pub fn set(on: bool) -> Result<(), String> {
        let done = if on {
            let exe = std::env::current_exe().map_err(|e| e.to_string())?;
            let line = HSTRING::from(format!("\"{}\" {}", exe.display(), super::QUIETLY));
            // SAFETY: the text lives until the call is over, and its size counts the zero at its end.
            unsafe { RegSetKeyValueW(HKEY_CURRENT_USER, LIST, NAME, REG_SZ.0, Some(line.as_ptr().cast()), (line.len() as u32 + 1) * 2) }
        } else {
            // SAFETY: a plain call with fixed names.
            unsafe { RegDeleteKeyValueW(HKEY_CURRENT_USER, LIST, NAME) }
        };
        if done == ERROR_SUCCESS || (!on && done == ERROR_FILE_NOT_FOUND) { Ok(()) } else { Err(format!("Windows didn't take that. {}", done.to_hresult().message())) }
    }
}
#[cfg(windows)]
pub use list::{is_on, set};

#[cfg(not(windows))]
pub fn is_on() -> bool {
    false
}
#[cfg(not(windows))]
pub fn set(_: bool) -> Result<(), String> {
    Err("This only works on Windows.".into())
}
