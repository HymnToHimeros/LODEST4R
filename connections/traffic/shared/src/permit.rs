//! The permission to start with administrator rights without Windows asking each time.
//!
//! The person gives it once, by saying yes to Windows' own prompt for `allow`. That puts a copy of the program
//! into a folder only administrators can change, and leaves Windows a task that starts this copy when LODEST4R asks for it.
//! Nobody can swap the copy for something else, and the task can only make it listen: the LODEST4R with the window never gets any rights.
//! One permission is for all games. Until version 1.5.1 each game had a listener and a permission of its own, and both calls clear those away.
//! `forget` takes both away again.

use std::fmt;

/// The folder under Program Files, and the one in Windows' task list.
pub const PLACE: &str = "LODEST4R listening";
/// The copy has a name of its own, so that nobody takes it for the program with the window.
pub const COPY: &str = "lodest4r-listening.exe";
pub const TASK: &str = "lodest4r-listening";

/// The account that said yes isn't the one that plays, so a permission would be of no use to it.
#[derive(Debug)]
pub struct SomebodyElse;
pub const SOMEBODY_ELSE: i32 = 3;
impl fmt::Display for SomebodyElse {
    fn fmt(&self, f: &mut fmt::Formatter) -> fmt::Result {
        write!(f, "Your Windows account isn't an administrator, so Windows has to ask each time.")
    }
}
impl std::error::Error for SomebodyElse {}

/// The task as Windows wants it written. The words LODEST4R hands over stand where $(Arg0) is, always behind "hear listen".
#[cfg_attr(not(windows), allow(dead_code))]
fn task(who: &str, program: &str) -> String {
    let plain = |s: &str| s.replace('&', "&amp;").replace('<', "&lt;").replace('>', "&gt;");
    format!(r#"<?xml version="1.0" encoding="UTF-16"?>
<Task version="1.2" xmlns="http://schemas.microsoft.com/windows/2004/02/mit/task">
  <RegistrationInfo><Description>Lets LODEST4R listen to a game's network traffic without asking each time. Starts nothing by itself. Switching listening off in LODEST4R removes it.</Description></RegistrationInfo>
  <Triggers />
  <Principals><Principal id="Player"><UserId>{}</UserId><LogonType>InteractiveToken</LogonType><RunLevel>HighestAvailable</RunLevel></Principal></Principals>
  <Settings>
    <MultipleInstancesPolicy>Parallel</MultipleInstancesPolicy>
    <DisallowStartIfOnBatteries>false</DisallowStartIfOnBatteries>
    <StopIfGoingOnBatteries>false</StopIfGoingOnBatteries>
    <AllowStartOnDemand>true</AllowStartOnDemand>
    <Enabled>true</Enabled>
    <ExecutionTimeLimit>PT0S</ExecutionTimeLimit>
    <Priority>6</Priority>
  </Settings>
  <Actions Context="Player"><Exec><Command>{}</Command><Arguments>hear listen $(Arg0)</Arguments></Exec></Actions>
</Task>
"#, plain(who), plain(program))
}

#[cfg(windows)]
mod real {
    use std::{ffi::OsString, os::windows::{ffi::OsStringExt, process::CommandExt}, path::{Path, PathBuf}, process::Command};

    use anyhow::{Context, Result, bail};
    use windows::{
        Win32::{
            Security::Authentication::Identity::{GetUserNameExW, NameSamCompatible},
            System::{Com::CoTaskMemFree, SystemInformation::GetSystemDirectoryW},
            UI::Shell::{FOLDERID_ProgramFiles, KF_FLAG_DEFAULT, SHGetKnownFolderPath},
        },
        core::PWSTR,
    };

    use super::*;

    /// Asked from Windows itself: what the surroundings say could have been changed by any program.
    fn folder() -> Result<PathBuf> {
        // SAFETY: Windows hands out a finished text and takes it back.
        unsafe {
            let p = SHGetKnownFolderPath(&FOLDERID_ProgramFiles, KF_FLAG_DEFAULT, None)?;
            let path = PathBuf::from(OsString::from_wide(p.as_wide()));
            CoTaskMemFree(Some(p.0 as _));
            Ok(path.join(PLACE))
        }
    }

    fn schtasks() -> Result<Command> {
        let mut b = [0u16; 260];
        // SAFETY: it writes no more than fits.
        let n = unsafe { GetSystemDirectoryW(Some(&mut b)) } as usize;
        if n == 0 || n > b.len() {
            bail!("Windows' own folder wasn't found");
        }
        let mut c = Command::new(PathBuf::from(OsString::from_wide(&b[..n])).join("schtasks.exe"));
        c.creation_flags(0x0800_0000); // No black window.
        Ok(c)
    }

    fn me() -> Result<String> {
        let mut b = [0u16; 512];
        let mut n = b.len() as u32;
        // SAFETY: it writes no more than fits.
        if !unsafe { GetUserNameExW(NameSamCompatible, Some(PWSTR(b.as_mut_ptr())), &mut n) } {
            bail!("Windows doesn't say who is signed in");
        }
        Ok(String::from_utf16_lossy(&b[..n as usize]))
    }

    fn drop_task(name: &str) -> Result<()> {
        // One that isn't there is as good as gone.
        let _ = schtasks()?.args(["/delete", "/f", "/tn", &format!("{PLACE}\\{name}")]).output();
        Ok(())
    }

    fn erase(file: &Path) -> bool {
        // One that just stopped may still be on its way out.
        for _ in 0..20 {
            if !file.exists() || std::fs::remove_file(file).is_ok() { return true }
            std::thread::sleep(std::time::Duration::from_millis(250));
        }
        false
    }

    /// The listeners of older versions, one for each game.
    fn clear_old(dir: &Path) -> Result<bool> {
        let mut gone = true;
        for f in std::fs::read_dir(dir).into_iter().flatten().flatten() {
            let name = f.file_name().to_string_lossy().into_owned();
            let Some(task) = name.strip_suffix(".exe").filter(|t| t.starts_with("lodest4r-") && *t != TASK) else { continue };
            drop_task(task)?;
            gone &= erase(&f.path());
        }
        Ok(gone)
    }

    pub fn allow(who: &str, version: &str) -> Result<()> {
        if !me()?.eq_ignore_ascii_case(who) {
            return Err(SomebodyElse.into());
        }
        let dir = folder()?;
        std::fs::create_dir_all(&dir)?;
        clear_old(&dir)?;
        let (to, says) = (dir.join(COPY), dir.join("version.txt"));
        // Says nothing until everything is in its place.
        let _ = std::fs::remove_file(&says);
        std::fs::copy(std::env::current_exe()?, &to).context("The program couldn't be put in its place. If it is listening right now, stop it first")?;
        let paper = dir.join("task.xml");
        let text: Vec<u8> = std::iter::once(0xfeff).chain(task(who, &to.to_string_lossy()).encode_utf16()).flat_map(u16::to_le_bytes).collect();
        std::fs::write(&paper, text)?;
        let done = schtasks()?.args(["/create", "/f", "/tn", &format!("{PLACE}\\{TASK}"), "/xml"]).arg(&paper).output();
        let _ = std::fs::remove_file(&paper);
        let done = done?;
        if !done.status.success() {
            bail!("Windows didn't take the task. {}", String::from_utf8_lossy(&done.stderr).trim());
        }
        std::fs::write(says, version)?;
        Ok(())
    }

    pub fn forget() -> Result<()> {
        let dir = folder()?;
        drop_task(TASK)?;
        let _ = std::fs::remove_file(dir.join("version.txt"));
        let gone = clear_old(&dir)? & erase(&dir.join(COPY));
        let _ = std::fs::remove_dir(&dir);
        if !gone { bail!("The program couldn't be removed") }
        Ok(())
    }
}
#[cfg(windows)]
pub use real::{allow, forget};

#[cfg(not(windows))]
pub fn allow(_: &str, _: &str) -> anyhow::Result<()> { Err(SomebodyElse.into()) }
#[cfg(not(windows))]
pub fn forget() -> anyhow::Result<()> { Ok(()) }

#[test]
fn the_task_can_only_listen() {
    let t = task(r"PC\A & B", r"C:\Program Files\x.exe");
    assert!(t.contains(r"<UserId>PC\A &amp; B</UserId>"));
    assert!(t.contains("<Arguments>hear listen $(Arg0)</Arguments>"));
}
