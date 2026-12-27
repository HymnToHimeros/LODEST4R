//! Logins, encrypted with the Windows account's own protection.
//! Another Windows user, or a copy of the file on another computer, can't open them.

use std::{fs, path::{Path, PathBuf}};

fn file(dir: &Path, key: &str) -> Result<PathBuf, String> {
    let ok = !key.is_empty() && key.len() <= 120 && key.chars().all(|c| c.is_ascii_alphanumeric() || c == '-' || c == '_');
    if ok { Ok(dir.join("logins").join(format!("{key}.bin"))) } else { Err("That login has an invalid name.".into()) }
}

/// Refuses names that could point outside the folder.
pub fn check(key: &str) -> Result<(), String> {
    file(Path::new(""), key).map(|_| ())
}

pub fn save(dir: &Path, key: &str, value: &str) -> Result<(), String> {
    let f = file(dir, key)?;
    let locked = protect(value.as_bytes())?;
    fs::create_dir_all(dir.join("logins")).map_err(|e| e.to_string())?;
    fs::write(f, locked).map_err(|e| e.to_string())
}

/// Only for sending a login to its own website. No window can call this.
pub fn open(dir: &Path, key: &str) -> Result<String, String> {
    let locked = fs::read(file(dir, key)?).map_err(|_| "There is no saved login. Sign in again.".to_string())?;
    String::from_utf8(unprotect(&locked)?).map_err(|_| "The saved login is damaged. Sign in again.".into())
}

#[cfg(all(windows, test))]
pub fn exists(dir: &Path, key: &str) -> bool {
    file(dir, key).is_ok_and(|f| f.exists())
}

pub fn forget(dir: &Path, key: &str) -> Result<(), String> {
    match fs::remove_file(file(dir, key)?) {
        Err(e) if e.kind() != std::io::ErrorKind::NotFound => Err(e.to_string()),
        _ => Ok(()),
    }
}

#[cfg(windows)]
fn protect(plain: &[u8]) -> Result<Vec<u8>, String> {
    use windows::{core::PCWSTR, Win32::Security::Cryptography::*};
    let input = blob(plain);
    let mut out = CRYPT_INTEGER_BLOB::default();
    // SAFETY: `input` outlives the call and Windows fills `out`, which `take` copies and frees.
    unsafe {
        CryptProtectData(&input, PCWSTR::null(), None, None, None, CRYPTPROTECT_UI_FORBIDDEN, &mut out)
            .map_err(|e| e.message())?;
        Ok(take(out))
    }
}

#[cfg(windows)]
fn unprotect(locked: &[u8]) -> Result<Vec<u8>, String> {
    use windows::Win32::Security::Cryptography::*;
    let input = blob(locked);
    let mut out = CRYPT_INTEGER_BLOB::default();
    // SAFETY: as in `protect`.
    unsafe {
        CryptUnprotectData(&input, None, None, None, None, CRYPTPROTECT_UI_FORBIDDEN, &mut out)
            .map_err(|e| e.message())?;
        Ok(take(out))
    }
}

#[cfg(windows)]
fn blob(b: &[u8]) -> windows::Win32::Security::Cryptography::CRYPT_INTEGER_BLOB {
    windows::Win32::Security::Cryptography::CRYPT_INTEGER_BLOB { cbData: b.len() as u32, pbData: b.as_ptr() as *mut u8 }
}

#[cfg(windows)]
unsafe fn take(out: windows::Win32::Security::Cryptography::CRYPT_INTEGER_BLOB) -> Vec<u8> {
    use windows::Win32::Foundation::{LocalFree, HLOCAL};
    let v = std::slice::from_raw_parts(out.pbData, out.cbData as usize).to_vec();
    LocalFree(Some(HLOCAL(out.pbData.cast())));
    v
}

#[cfg(not(windows))]
fn protect(_: &[u8]) -> Result<Vec<u8>, String> {
    Err("Logins can only be stored on Windows.".into())
}

#[cfg(not(windows))]
fn unprotect(_: &[u8]) -> Result<Vec<u8>, String> {
    Err("Logins can only be opened on Windows.".into())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn refuses_names_that_could_leave_the_folder() {
        for bad in ["", "../x", "a/b", "a\\b", "c:x"] {
            assert!(file(Path::new("."), bad).is_err());
        }
    }

    #[cfg(windows)]
    #[test]
    fn locks_opens_and_forgets() {
        let d = std::env::temp_dir().join(format!("lodest4r-secrets-{}", std::process::id()));
        save(&d, "a_b", "very secret").unwrap();
        let raw = fs::read(file(&d, "a_b").unwrap()).unwrap();
        assert!(!raw.windows(6).any(|w| w == b"secret"));
        assert_eq!(open(&d, "a_b").unwrap(), "very secret");
        forget(&d, "a_b").unwrap();
        assert!(!exists(&d, "a_b"));
        fs::remove_dir_all(d).unwrap();
    }
}
