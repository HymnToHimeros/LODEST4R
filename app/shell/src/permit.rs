//! The permission for LODEST4R to start a second time with administrator rights, only to listen, without Windows asking each time.
//! That second one itself puts it in place and takes it away, with rights the person gives it for that moment.
//! Here it is only asked for, looked at and used.

/// Which listeners are built in. The permission is for exactly these.
pub const EARS: &str = env!("EARS");

#[cfg(windows)]
mod real {
    use std::{ffi::OsString, mem::size_of, os::windows::ffi::OsStringExt, path::PathBuf};

    use windows::{
        core::{w, BSTR, HSTRING, PCWSTR, PWSTR},
        Win32::{
            Foundation::{CloseHandle, WAIT_OBJECT_0},
            Security::Authentication::Identity::{GetUserNameExW, NameSamCompatible},
            System::{
                Com::{CoCreateInstance, CoInitializeEx, CoTaskMemFree, CoUninitialize, CLSCTX_INPROC_SERVER, COINIT_MULTITHREADED},
                TaskScheduler::{ITaskService, TaskScheduler},
                Threading::{GetExitCodeProcess, WaitForSingleObject},
                Variant::VARIANT,
            },
            UI::{
                Shell::{FOLDERID_ProgramFiles, SHGetKnownFolderPath, ShellExecuteExW, KF_FLAG_DEFAULT, SEE_MASK_NOASYNC, SEE_MASK_NOCLOSEPROCESS, SHELLEXECUTEINFOW},
                WindowsAndMessaging::SW_HIDE,
            },
        },
    };

    /// The folder only administrators can change.
    pub fn place(name: &str) -> Option<PathBuf> {
        // SAFETY: Windows hands out a finished text and takes it back.
        unsafe {
            let p = SHGetKnownFolderPath(&FOLDERID_ProgramFiles, KF_FLAG_DEFAULT, None).ok()?;
            let path = PathBuf::from(OsString::from_wide(p.as_wide()));
            CoTaskMemFree(Some(p.0 as _));
            Some(path.join(name))
        }
    }

    pub fn me() -> Result<String, String> {
        let mut b = [0u16; 512];
        let mut n = b.len() as u32;
        // SAFETY: it writes no more than fits.
        if unsafe { GetUserNameExW(NameSamCompatible, Some(PWSTR(b.as_mut_ptr())), &mut n) } {
            Ok(String::from_utf16_lossy(&b[..n as usize]))
        } else {
            Err("Windows doesn't say who is signed in.".into())
        }
    }

    /// Starts Windows' task with these words. Rights come from the task, not from here.
    pub fn run(place: &str, task: &str, words: &str) -> Result<(), String> {
        let (place, task, words) = (format!("\\{place}"), task.to_string(), words.to_string());
        // On a thread of its own, because this way of talking to Windows is set up for each thread.
        std::thread::spawn(move || unsafe {
            // SAFETY: plain calls to the task list, set up and closed on this thread only.
            CoInitializeEx(None, COINIT_MULTITHREADED).ok()?;
            let done = (|| {
                let all: ITaskService = CoCreateInstance(&TaskScheduler, None, CLSCTX_INPROC_SERVER)?;
                let none = VARIANT::default();
                all.Connect(&none, &none, &none, &none)?;
                all.GetFolder(&BSTR::from(place))?.GetTask(&BSTR::from(task))?.Run(&VARIANT::from(BSTR::from(words)))?;
                windows::core::Result::Ok(())
            })();
            CoUninitialize();
            done
        }).join().map_err(|_| "Windows' task list didn't answer.".to_string())?.map_err(|e| e.message())
    }

    /// Runs the helper with administrator rights after Windows asked the person, and waits for how it ended.
    pub fn as_admin(exe: &std::path::Path, args: &str) -> Result<u32, String> {
        let (exe, args) = (HSTRING::from(exe.as_os_str()), HSTRING::from(args));
        let mut i = SHELLEXECUTEINFOW {
            cbSize: size_of::<SHELLEXECUTEINFOW>() as u32, fMask: SEE_MASK_NOCLOSEPROCESS | SEE_MASK_NOASYNC,
            lpVerb: w!("runas"), lpFile: PCWSTR(exe.as_ptr()), lpParameters: PCWSTR(args.as_ptr()), nShow: SW_HIDE.0, ..Default::default()
        };
        // SAFETY: the texts live until the call is over, and the process handle is closed once.
        unsafe {
            ShellExecuteExW(&mut i).map_err(|_| "Windows didn't get your yes, so nothing was changed.".to_string())?;
            let ended = WaitForSingleObject(i.hProcess, 60_000) == WAIT_OBJECT_0;
            let mut code = 1;
            let known = GetExitCodeProcess(i.hProcess, &mut code).is_ok();
            let _ = CloseHandle(i.hProcess);
            if ended && known { Ok(code) } else { Err("It took too long.".into()) }
        }
    }
}

/// "yes", "no", or "old" when LODEST4R brought newer listeners than the ones the permission is for.
#[cfg(windows)]
pub fn state() -> &'static str {
    let Some(place) = real::place(lodest4r_ears::PLACE).filter(|p| p.exists()) else { return "no" };
    let right = std::fs::read_to_string(place.join("version.txt")).is_ok_and(|v| v == EARS) && place.join(lodest4r_ears::COPY).exists();
    if right { "yes" } else { "old" }
}

#[cfg(windows)]
pub use real::{as_admin, me, place, run};

#[cfg(windows)]
pub fn start(words: &str) -> Result<(), String> {
    real::run(lodest4r_ears::PLACE, lodest4r_ears::TASK, words)
}

#[cfg(windows)]
pub fn allow() -> Result<(), String> {
    const SOMEBODY_ELSE: u32 = lodest4r_ears::SOMEBODY_ELSE as u32;
    match real::as_admin(&super::helper::program()?, &format!("hear allow \"{}\"", real::me()?))? {
        0 => Ok(()),
        SOMEBODY_ELSE => Err("Your Windows account isn't an administrator, so Windows has to ask each time. Press Listen before you start the game.".into()),
        _ => Err("The permission couldn't be put in place. Press Listen before you start the game, and try this again later.".into()),
    }
}

#[cfg(windows)]
pub fn forget() -> Result<(), String> {
    if state() == "no" { return Ok(()) }
    match real::as_admin(&super::helper::program()?, "hear forget")? {
        0 => Ok(()),
        _ => Err("The permission couldn't be taken away. Try again in a moment.".into()),
    }
}

#[cfg(not(windows))]
mod elsewhere {
    pub fn state() -> &'static str { "no" }
    pub fn start(_: &str) -> Result<(), String> { Err("This only works on Windows.".into()) }
    pub fn allow() -> Result<(), String> { Err("This only works on Windows.".into()) }
    pub fn forget() -> Result<(), String> { Ok(()) }
}
#[cfg(not(windows))]
pub use elsewhere::*;
