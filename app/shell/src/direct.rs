//! Starting a game without clicking through its own launcher, for the games that quit unless their launcher started them.
//!
//! Some games check that the thing which started them is the makers' own signed launcher program. This starts that real signed
//! program, held still so it does nothing, and starts the game with it set as the game's parent, so the game's own check is
//! satisfied by the makers' own file on this computer. Nothing is loaded into the game, no game file is touched, and the makers'
//! anti-cheat runs exactly as it always does. The person turns this on per game and is told it can risk the account.
//!
//! What counts as the real launcher (which signatures, which window to wait for) is game data, kept in the connections file, never
//! named here. Only a launcher genuinely signed by one of the named makers is ever used as the parent: anything else is refused.

/// Why a direct start didn't happen.
pub enum Fail {
    /// The game asked Windows for administrator rights; it has to be started again with Windows' yes.
    NeedsAdmin,
    /// Anything else, already in plain words.
    Else(String),
}

#[cfg(windows)]
pub use real::bridged;

#[cfg(not(windows))]
pub fn bridged(_bridge: &std::path::Path, _game: &std::path::Path, _args: &str, _makers: &[String], _window: &[String], _signed: &dyn Fn(&std::path::Path) -> Option<String>) -> Result<(), Fail> {
    Err(Fail::Else("This only works on Windows.".into()))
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
        core::{HSTRING, PCWSTR, PWSTR},
        Win32::{
            Foundation::{CloseHandle, HANDLE},
            System::Threading::{
                CreateProcessW, DeleteProcThreadAttributeList, InitializeProcThreadAttributeList, TerminateProcess, UpdateProcThreadAttribute, CREATE_NO_WINDOW,
                CREATE_SUSPENDED, EXTENDED_STARTUPINFO_PRESENT, LPPROC_THREAD_ATTRIBUTE_LIST, PROCESS_INFORMATION, STARTUPINFOEXW,
            },
            UI::WindowsAndMessaging::{FindWindowW, IsWindowVisible},
        },
    };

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
}
