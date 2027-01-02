//! Which window is in front: its title and its place on screen. And whether a game's window is there at all.
//! This is the only thing LODEST4R ever learns about a running game's window.

#[derive(Clone, Copy, PartialEq, Debug)]
pub struct Rect {
    pub x: i32,
    pub y: i32,
    pub width: u32,
    pub height: u32,
}

#[cfg(windows)]
pub fn in_front() -> Option<(String, Rect)> {
    use windows::Win32::{
        Foundation::{POINT, RECT},
        UI::WindowsAndMessaging::{GetClientRect, GetForegroundWindow, GetWindowTextW, IsIconic},
    };
    // SAFETY: these calls only read public window facts and accept a window that has just closed.
    unsafe {
        let w = GetForegroundWindow();
        if w.is_invalid() || IsIconic(w).as_bool() {
            return None;
        }
        let mut buf = [0u16; 256];
        let n = GetWindowTextW(w, &mut buf);
        if n <= 0 {
            return None;
        }
        let mut r = RECT::default();
        GetClientRect(w, &mut r).ok()?;
        let mut p = POINT::default();
        client_to_screen(w, &mut p)?;
        let (width, height) = (r.right - r.left, r.bottom - r.top);
        if width <= 0 || height <= 0 {
            return None;
        }
        Some((
            String::from_utf16_lossy(&buf[..n as usize]),
            Rect { x: p.x, y: p.y, width: width as u32, height: height as u32 },
        ))
    }
}

#[cfg(windows)]
unsafe fn client_to_screen(
    w: windows::Win32::Foundation::HWND,
    p: &mut windows::Win32::Foundation::POINT,
) -> Option<()> {
    windows::Win32::Graphics::Gdi::ClientToScreen(w, p).as_bool().then_some(())
}

/// Is there a window with this title, in front or not?
#[cfg(windows)]
pub fn is_open(title: &str) -> bool {
    use windows::{core::HSTRING, Win32::UI::WindowsAndMessaging::FindWindowW};
    // SAFETY: it only looks through the titles of the windows on this desktop.
    unsafe { FindWindowW(None, &HSTRING::from(title)).is_ok_and(|w| !w.is_invalid()) }
}

#[cfg(not(windows))]
pub fn is_open(_: &str) -> bool {
    false
}

#[cfg(not(windows))]
pub fn in_front() -> Option<(String, Rect)> {
    None
}
