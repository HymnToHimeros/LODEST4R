//! Starting a game without clicking through its own launcher, for the games that quit unless their launcher started them.
//!
//! Two ways, both set in the connections file, nothing game-specific named here:
//!
//! - "bridge": the game checks that the thing which started it is the makers' own signed launcher program. This starts that real
//!   signed program, held still so it does nothing, and starts the game with it set as the game's parent, so the game's own check
//!   is satisfied by the makers' own file on this computer. Only a launcher genuinely signed by one of the named makers is used.
//! - "token": the game reads a short slip the launcher normally leaves in shared memory and quits without it. This builds the same
//!   slip with Windows' own cryptography, puts it in shared memory the same way, and starts the game pointed at it.
//!
//! Either way nothing is loaded into the game, no game file is touched, and the makers' anti-cheat runs exactly as it always does.
//! The person turns this on per game and is told it can risk the account.

/// Why a direct start didn't happen.
pub enum Fail {
    /// The game asked Windows for administrator rights; it has to be started again with Windows' yes.
    NeedsAdmin,
    /// Anything else, already in plain words.
    Else(String),
}

/// Everything the "token" way needs, all of it game data from the connections file.
pub struct Token<'a> {
    /// The key and starting block the game's launcher uses, as the launcher stores them (base64).
    pub key_b64: &'a str,
    pub iv_b64: &'a str,
    /// The last of the slip's five parts, which the game compares against a fixed word.
    pub tail: &'a str,
    /// The start of the shared-memory name; a fresh random tail is added each time.
    pub section: &'a str,
    /// Two words the slip carries, which the launcher fills the same for everyone.
    pub env: &'a str,
    pub sub_platform: &'a str,
    /// The game's own folder, worked out from where its program sits.
    pub install_dir: &'a str,
    /// A steady id for this computer, made once and kept.
    pub device: &'a str,
}

#[cfg(windows)]
pub use real::{bridged, token};

#[cfg(not(windows))]
pub fn bridged(_bridge: &std::path::Path, _game: &std::path::Path, _args: &str, _makers: &[String], _window: &[String], _signed: &dyn Fn(&std::path::Path) -> Option<String>) -> Result<(), Fail> {
    Err(Fail::Else("This only works on Windows.".into()))
}

#[cfg(not(windows))]
pub fn token(_game: &std::path::Path, _args: &str, _t: &Token, _window: &[String]) -> Result<(), Fail> {
    Err(Fail::Else("This only works on Windows.".into()))
}

/// A fresh 32-character lowercase code, used where the launcher would put a random one.
#[cfg(windows)]
pub fn code() -> Result<String, String> {
    real::random_hex()
}

/// Does this launcher really carry one of the named makers' signatures?
pub fn genuine(signer: Option<&str>, makers: &[String]) -> bool {
    signer.is_some_and(|name| {
        let name = name.to_lowercase();
        makers.iter().any(|m| name.contains(&m.to_lowercase()))
    })
}

#[cfg(windows)]
mod real {
    use std::{mem::size_of, os::windows::ffi::OsStrExt, path::Path, thread, time::Duration};

    use windows::{
        core::{h, HSTRING, PCWSTR, PWSTR},
        Security::Cryptography::{
            Core::{CryptographicEngine, SymmetricKeyAlgorithmProvider},
            CryptographicBuffer,
        },
        Win32::{
            Foundation::{CloseHandle, GetLastError, ERROR_ALREADY_EXISTS, HANDLE, INVALID_HANDLE_VALUE},
            System::{
                Memory::{CreateFileMappingW, MapViewOfFile, UnmapViewOfFile, FILE_MAP_ALL_ACCESS, MEMORY_MAPPED_VIEW_ADDRESS, PAGE_READWRITE},
                Threading::{
                    CreateProcessW, DeleteProcThreadAttributeList, InitializeProcThreadAttributeList, TerminateProcess, UpdateProcThreadAttribute, CREATE_NO_WINDOW,
                    CREATE_SUSPENDED, EXTENDED_STARTUPINFO_PRESENT, LPPROC_THREAD_ATTRIBUTE_LIST, PROCESS_INFORMATION, STARTUPINFOEXW,
                },
            },
            UI::WindowsAndMessaging::{FindWindowW, IsWindowVisible},
        },
    };

    const SECTION_SIZE: u32 = 0x800;

    /// Windows' own number for "make this the parent of the new process".
    const PARENT: usize = 0x0002_0000;

    fn wide(s: &str) -> Vec<u16> {
        std::ffi::OsStr::new(s).encode_wide().chain([0]).collect()
    }

    /// Starts the makers' launcher held still (it runs none of its own code), then starts the game with that launcher set as its
    /// parent, so the game's check for the makers' launcher passes. `signed` says who signed a file, by Windows' own check.
    /// `makers` are the names whose signature is accepted; `window` are the titles that mean the game is up.
    pub fn bridged(bridge: &Path, game: &Path, args: &str, makers: &[String], window: &[String], signed: &dyn Fn(&Path) -> Option<String>) -> Result<(), super::Fail> {
        use super::Fail;
        if !super::genuine(signed(bridge).as_deref(), makers) {
            return Err(Fail::Else("The launcher file beside the game isn't the makers' signed one, so LODEST4R won't use it to start the game.".into()));
        }
        unsafe {
            // 1. The makers' own launcher, started but held still: it exists only so the game sees it as its parent.
            let held = start_still(bridge).map_err(Fail::Else)?;

            // 2. The game, with that held launcher set as its parent.
            let started = with_parent(game, args, held.hProcess);
            let _ = CloseHandle(held.hThread);

            // 3. Wait until the game's window is up (or a while), then let the held launcher go and close everything.
            if started.is_ok() {
                for _ in 0..60 {
                    thread::sleep(Duration::from_millis(1000));
                    if window_up(window) {
                        break;
                    }
                }
                thread::sleep(Duration::from_millis(1500));
            }
            let _ = TerminateProcess(held.hProcess, 0);
            let _ = CloseHandle(held.hProcess);

            match started {
                Ok(game_info) => {
                    let _ = CloseHandle(game_info.hThread);
                    let _ = CloseHandle(game_info.hProcess);
                    Ok(())
                }
                Err(e) => Err(e),
            }
        }
    }

    /// Starts a program suspended and without a window, so it runs nothing of its own.
    unsafe fn start_still(exe: &Path) -> Result<PROCESS_INFORMATION, String> {
        let mut info = PROCESS_INFORMATION::default();
        let mut start = STARTUPINFOEXW::default();
        start.StartupInfo.cb = size_of::<STARTUPINFOEXW>() as u32;
        let app = wide(&exe.to_string_lossy());
        let dir = exe.parent().map(|p| HSTRING::from(p.as_os_str())).unwrap_or_default();
        CreateProcessW(
            PCWSTR(app.as_ptr()),
            None,
            None,
            None,
            false,
            CREATE_SUSPENDED | CREATE_NO_WINDOW,
            None,
            PCWSTR(dir.as_ptr()),
            &start.StartupInfo,
            &mut info,
        )
        .map_err(|e| format!("The launcher couldn't be prepared. {e}"))?;
        Ok(info)
    }

    /// Windows' code for "this program needs administrator rights", as an HRESULT.
    const ELEVATION_REQUIRED: i32 = 0x8007_02E4u32 as i32;

    /// Starts the game with `parent` set as its parent process.
    unsafe fn with_parent(exe: &Path, args: &str, parent: HANDLE) -> Result<PROCESS_INFORMATION, super::Fail> {
        use super::Fail;
        // Room for one attribute: the parent process.
        let mut size = 0usize;
        let _ = InitializeProcThreadAttributeList(None, 1, None, &mut size);
        let mut buffer = vec![0u8; size];
        let list = LPPROC_THREAD_ATTRIBUTE_LIST(buffer.as_mut_ptr().cast());
        InitializeProcThreadAttributeList(Some(list), 1, None, &mut size).map_err(|e| Fail::Else(e.to_string()))?;

        let keep = parent;
        let dir = exe.parent().map(|p| HSTRING::from(p.as_os_str())).unwrap_or_default();
        let out = (|| {
            UpdateProcThreadAttribute(list, 0, PARENT, Some((&raw const keep).cast()), size_of::<HANDLE>(), None, None).map_err(|e| Fail::Else(e.to_string()))?;

            let mut start = STARTUPINFOEXW::default();
            start.StartupInfo.cb = size_of::<STARTUPINFOEXW>() as u32;
            start.lpAttributeList = list;

            let mut info = PROCESS_INFORMATION::default();
            let mut line = wide(&format!("\"{}\" {args}", exe.to_string_lossy()));
            CreateProcessW(
                PCWSTR::null(),
                Some(PWSTR(line.as_mut_ptr())),
                None,
                None,
                false,
                EXTENDED_STARTUPINFO_PRESENT,
                None,
                PCWSTR(dir.as_ptr()),
                &start.StartupInfo,
                &mut info,
            )
            .map_err(|e| if e.code().0 == ELEVATION_REQUIRED { Fail::NeedsAdmin } else { Fail::Else(e.to_string()) })?;
            Ok(info)
        })();
        DeleteProcThreadAttributeList(list);
        out
    }

    /// Is a visible window of the game there yet? Only the window is looked at, never the game itself.
    fn window_up(titles: &[String]) -> bool {
        unsafe {
            for title in titles {
                let t = HSTRING::from(title.as_str());
                if let Ok(h) = FindWindowW(PCWSTR::null(), PCWSTR(t.as_ptr())) {
                    if IsWindowVisible(h).as_bool() {
                        return true;
                    }
                }
            }
            false
        }
    }

    // ------------------------------------------------------------ the "token" way

    /// Builds the slip the launcher would leave for the game, puts it in shared memory, and starts the game pointed at it.
    /// The game reads the slip once at boot, so the shared memory is held until the game's window is up, then let go.
    pub fn token(game: &Path, args: &str, t: &super::Token, window: &[String]) -> Result<(), super::Fail> {
        use super::Fail;
        let fail = |e: String| Fail::Else(e);
        // The slip: five parts, a time and three random ones, and last the fixed word the game checks for.
        let ticket = format!("{}|{}|{}|{}|{}", now(), random_hex().map_err(fail)?, random_hex().map_err(fail)?, random_hex().map_err(fail)?, t.tail);
        let click = random_hex().map_err(fail)?;
        // The game reads these fields by name, so their order doesn't matter; the launcher sends exactly these.
        let slip = serde_json::json!({
            "InstallDir": t.install_dir,
            "Ticket": ticket,
            "env": t.env,
            "account": "",
            "SubPlatform": t.sub_platform,
            "TrackId": "",
            "DeviceUDID": t.device,
            "IpcPipeName": "",
            "ClickId": click,
            "heEpicEnv": "",
        })
        .to_string();
        let payload = encrypt_b64(t.key_b64, t.iv_b64, slip.as_bytes()).map_err(fail)?;
        if payload.len() > SECTION_SIZE as usize {
            return Err(Fail::Else("The game's start slip came out too big.".into()));
        }
        unsafe {
            let (map, view, name) = share(t.section, payload.as_bytes()).map_err(Fail::Else)?;
            // The name of the shared memory is itself locked the same way and handed to the game as its one argument.
            let key_arg = encrypt_b64(t.key_b64, t.iv_b64, name.as_bytes()).map_err(Fail::Else)?;
            let line = if args.is_empty() { format!("-Key={key_arg}") } else { format!("{args} -Key={key_arg}") };
            let started = start_plain(game, &line);
            if started.is_ok() {
                for _ in 0..60 {
                    thread::sleep(Duration::from_millis(1000));
                    if window_up(window) {
                        break;
                    }
                }
                thread::sleep(Duration::from_millis(1500));
            }
            let _ = UnmapViewOfFile(view);
            let _ = CloseHandle(map);
            match started {
                Ok(info) => {
                    let _ = CloseHandle(info.hThread);
                    let _ = CloseHandle(info.hProcess);
                    Ok(())
                }
                Err(e) => Err(e),
            }
        }
    }

    /// Seconds since 1970, as the slip's first part.
    fn now() -> u64 {
        std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map(|d| d.as_secs()).unwrap_or_default()
    }

    /// 16 random bytes as 32 lowercase hex characters, from Windows' own random source.
    pub fn random_hex() -> Result<String, String> {
        let buf = CryptographicBuffer::GenerateRandom(16).map_err(|e| e.to_string())?;
        Ok(CryptographicBuffer::EncodeToHexString(&buf).map_err(|e| e.to_string())?.to_string().to_lowercase())
    }

    /// AES, the launcher's way (192-bit key, block chaining, standard padding), then base64. All through Windows' own cryptography.
    fn encrypt_b64(key_b64: &str, iv_b64: &str, data: &[u8]) -> Result<String, String> {
        let key = CryptographicBuffer::DecodeFromBase64String(&HSTRING::from(key_b64)).map_err(|e| e.to_string())?;
        let iv = CryptographicBuffer::DecodeFromBase64String(&HSTRING::from(iv_b64)).map_err(|e| e.to_string())?;
        let data = CryptographicBuffer::CreateFromByteArray(data).map_err(|e| e.to_string())?;
        let alg = SymmetricKeyAlgorithmProvider::OpenAlgorithm(h!("AES_CBC_PKCS7")).map_err(|e| e.to_string())?;
        let sym = alg.CreateSymmetricKey(&key).map_err(|e| e.to_string())?;
        let out = CryptographicEngine::Encrypt(&sym, &data, &iv).map_err(|e| e.to_string())?;
        Ok(CryptographicBuffer::EncodeToBase64String(&out).map_err(|e| e.to_string())?.to_string())
    }

    /// Makes a fresh, uniquely named shared-memory slot, writes the slip into it, and leaves the rest blank.
    unsafe fn share(prefix: &str, payload: &[u8]) -> Result<(HANDLE, MEMORY_MAPPED_VIEW_ADDRESS, String), String> {
        for _ in 0..16 {
            let name = format!("{prefix}{}", random_hex()?);
            let wide: Vec<u16> = std::ffi::OsStr::new(&name).encode_wide().chain([0]).collect();
            let map = CreateFileMappingW(INVALID_HANDLE_VALUE, None, PAGE_READWRITE, 0, SECTION_SIZE, PCWSTR(wide.as_ptr())).map_err(|e| e.to_string())?;
            // A name already in use (another copy, another game): try a different one.
            if GetLastError() == ERROR_ALREADY_EXISTS {
                let _ = CloseHandle(map);
                continue;
            }
            let view = MapViewOfFile(map, FILE_MAP_ALL_ACCESS, 0, 0, SECTION_SIZE as usize);
            if view.Value.is_null() {
                let _ = CloseHandle(map);
                return Err("Windows wouldn't open the shared memory for the game.".into());
            }
            std::ptr::write_bytes(view.Value.cast::<u8>(), 0, SECTION_SIZE as usize);
            std::ptr::copy_nonoverlapping(payload.as_ptr(), view.Value.cast::<u8>(), payload.len());
            return Ok((map, view, name));
        }
        Err("Couldn't make a free shared-memory slot for the game.".into())
    }

    /// Starts the game plainly, with its line and from its own folder. No parent trick; the slip does the work.
    unsafe fn start_plain(exe: &Path, args: &str) -> Result<PROCESS_INFORMATION, super::Fail> {
        use super::Fail;
        let dir = exe.parent().map(|p| HSTRING::from(p.as_os_str())).unwrap_or_default();
        let mut start = STARTUPINFOEXW::default();
        start.StartupInfo.cb = size_of::<STARTUPINFOEXW>() as u32;
        let mut info = PROCESS_INFORMATION::default();
        let mut line = wide(&format!("\"{}\" {args}", exe.to_string_lossy()));
        CreateProcessW(
            PCWSTR::null(),
            Some(PWSTR(line.as_mut_ptr())),
            None,
            None,
            false,
            CREATE_NO_WINDOW,
            None,
            PCWSTR(dir.as_ptr()),
            &start.StartupInfo,
            &mut info,
        )
        .map_err(|e| if e.code().0 == ELEVATION_REQUIRED { Fail::NeedsAdmin } else { Fail::Else(e.to_string()) })?;
        Ok(info)
    }
}
