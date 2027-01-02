//! The see-through window that lies over the game.
//! Windows likes to give every window a title bar and a place in the taskbar. This takes both away for good.

use std::sync::atomic::{AtomicBool, Ordering::Relaxed};

use tauri::{AppHandle, Manager, WebviewWindow};

use crate::front::Rect;

pub const LABEL: &str = "overlay";

/// Puts the overlay over `at`, or takes it off the screen. `clicks` decides whether it catches the mouse.
pub fn place(app: &AppHandle, at: Option<Rect>, clicks: bool) {
    HELD.store(clicks, Relaxed);
    let Some(w) = app.get_webview_window(LABEL) else { return };
    // Window changes belong on the thread that owns the window.
    let _ = app.run_on_main_thread(move || imp::place(&w, at, clicks));
}

pub fn prepare(w: &WebviewWindow) {
    imp::prepare(w);
}

/// Whether the overlay has the mouse right now.
static HELD: AtomicBool = AtomicBool::new(false);

/// Only changes who gets the mouse. Much lighter than placing the window again.
pub fn hold(app: &AppHandle, on: bool) {
    HELD.store(on, Relaxed);
    let Some(w) = app.get_webview_window(LABEL) else { return };
    let _ = app.run_on_main_thread(move || imp::hold(&w, on));
}

/// Where the mouse is on the screen.
pub fn mouse() -> Option<(i32, i32)> {
    imp::mouse()
}

/// Whether the main mouse button is down, and not on something of ours. Reads the mouse, never the game.
pub fn pulling() -> bool {
    !HELD.load(Relaxed) && imp::button()
}

/// Leaves the overlay out of every picture of the screen. The person still sees it.
pub fn unseen(app: &AppHandle, on: bool) {
    for w in [LABEL, crate::guide::LABEL].iter().filter_map(|l| app.get_webview_window(l)) {
        let _ = app.run_on_main_thread(move || imp::unseen(&w, on));
    }
}

/// Lets the person type into the overlay, or gives the keyboard back. Only after a press on a field in it.
pub fn typing(app: &AppHandle, on: bool) {
    let Some(w) = app.get_webview_window(LABEL) else { return };
    let _ = app.run_on_main_thread(move || imp::typing(&w, on));
}

/// The window with the website keeps the same rules as the overlay: no frame, not in the taskbar, and only active when the person presses it while looking something up.
pub fn prepare_guide(w: &WebviewWindow) {
    imp::prepare(w);
}

/// Puts it above the overlay. Unless it is `free`, clicks go through it to the game and it is `solid` percent solid.
pub fn place_guide(w: &WebviewWindow, at: Option<Rect>, free: bool, solid: u8) {
    imp::place_guide(w, at, free, solid);
}

#[cfg(windows)]
mod imp {
    use tauri::{Manager, WebviewWindow};
    use std::sync::atomic::{AtomicBool, AtomicIsize, Ordering::Relaxed};

    use windows::Win32::{
        Foundation::{COLORREF, HWND, LPARAM, LRESULT, POINT, WPARAM},
        UI::{
            Shell::{DefSubclassProc, SetWindowSubclass},
            WindowsAndMessaging::*,
        },
    };

    use crate::front::Rect;

    /// Undocumented messages with which Windows draws a title bar by itself.
    const DRAW_CAPTION: u32 = 0xAE;
    const DRAW_FRAME: u32 = 0xAF;

    /// The person types into the overlay right now.
    static TYPES: AtomicBool = AtomicBool::new(false);
    /// The small window may take the keyboard when it is pressed, because something is being looked up.
    static FREE: AtomicBool = AtomicBool::new(false);
    const OVERLAY: usize = 1;
    const GUIDE: usize = 2;

    /// The small window over the game, once there is one.
    static SMALL: AtomicIsize = AtomicIsize::new(0);

    fn may_type(who: usize) -> bool {
        (who == OVERLAY && TYPES.load(Relaxed)) || (who == GUIDE && FREE.load(Relaxed))
    }

    /// Once ours are gone for a moment, Windows gives the keyboard back to the window behind them, which is the game.
    /// Both go, because Windows would first pick the other one.
    unsafe fn step_aside(w: &WebviewWindow) {
        let ours: Vec<HWND> = [super::LABEL, crate::guide::LABEL].iter().filter_map(|l| w.app_handle().get_webview_window(l)?.hwnd().ok()).filter(|h| IsWindowVisible(*h).as_bool()).collect();
        if !ours.contains(&GetForegroundWindow()) {
            return;
        }
        for h in &ours {
            let _ = ShowWindow(*h, SW_HIDE);
        }
        for h in &ours {
            let _ = SetWindowPos(*h, Some(HWND_TOPMOST), 0, 0, 0, 0, SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE | SWP_SHOWWINDOW);
        }
    }

    unsafe extern "system" fn rules(w: HWND, m: u32, wp: WPARAM, lp: LPARAM, _: usize, who: usize) -> LRESULT {
        match m {
            // Whoever changes the window's style, these never come back.
            WM_STYLECHANGING => {
                let r = DefSubclassProc(w, m, wp, lp);
                let s = &mut *(lp.0 as *mut STYLESTRUCT);
                if wp.0 as i32 == GWL_STYLE.0 {
                    s.styleNew &= !(WS_CAPTION | WS_SYSMENU | WS_THICKFRAME | WS_MINIMIZEBOX | WS_MAXIMIZEBOX).0;
                    s.styleNew |= WS_POPUP.0;
                } else {
                    s.styleNew &= !(WS_EX_APPWINDOW | WS_EX_WINDOWEDGE).0;
                    s.styleNew |= (WS_EX_TOOLWINDOW | WS_EX_NOACTIVATE).0;
                    if may_type(who) {
                        s.styleNew &= !WS_EX_NOACTIVATE.0;
                    }
                }
                r
            }
            // The layer over the game covers the whole screen. Pressed, it would come to lie above the small window and catch every press meant for that.
            WM_WINDOWPOSCHANGING if who == OVERLAY => {
                let p = &mut *(lp.0 as *mut WINDOWPOS);
                let small = HWND(SMALL.load(Relaxed) as *mut _);
                if !small.is_invalid() && IsWindowVisible(small).as_bool() {
                    p.hwndInsertAfter = small;
                }
                DefSubclassProc(w, m, wp, lp)
            }
            WM_NCCALCSIZE if wp.0 != 0 => LRESULT(0),
            WM_NCACTIVATE => LRESULT(1),
            WM_NCPAINT | DRAW_CAPTION | DRAW_FRAME => LRESULT(0),
            // The website's own window belongs to another program, so this one has to come forward by itself when it is pressed.
            WM_MOUSEACTIVATE if who == GUIDE && may_type(who) => {
                let _ = SetForegroundWindow(w);
                LRESULT(MA_ACTIVATE as isize)
            }
            WM_PARENTNOTIFY if who == GUIDE && may_type(who) && (wp.0 & 0xffff) as u32 == WM_LBUTTONDOWN => {
                let _ = SetForegroundWindow(w);
                DefSubclassProc(w, m, wp, lp)
            }
            WM_MOUSEACTIVATE if !may_type(who) => LRESULT(MA_NOACTIVATE as isize),
            _ => DefSubclassProc(w, m, wp, lp),
        }
    }

    pub fn prepare(w: &WebviewWindow) {
        let Ok(h) = w.hwnd() else { return };
        if w.label() == crate::guide::LABEL {
            SMALL.store(h.0 as isize, Relaxed);
        }
        // SAFETY: called on the window's own thread, and `rules` lives as long as the program.
        unsafe {
            let _ = SetWindowSubclass(h, Some(rules), 1, if w.label() == super::LABEL { OVERLAY } else { GUIDE });
            SetWindowLongPtrW(h, GWL_STYLE, GetWindowLongPtrW(h, GWL_STYLE));
            SetWindowLongPtrW(h, GWL_EXSTYLE, GetWindowLongPtrW(h, GWL_EXSTYLE));
            let _ = SetWindowPos(h, None, 0, 0, 0, 0, SWP_NOMOVE | SWP_NOSIZE | SWP_NOZORDER | SWP_NOACTIVATE | SWP_FRAMECHANGED);
        }
    }

    pub fn unseen(w: &WebviewWindow, on: bool) {
        let Ok(h) = w.hwnd() else { return };
        // SAFETY: a plain call on our own window, on its own thread.
        let _ = unsafe { SetWindowDisplayAffinity(h, if on { WDA_EXCLUDEFROMCAPTURE } else { WDA_NONE }) };
    }

    unsafe fn catch(h: HWND, on: bool) {
        let through = (WS_EX_TRANSPARENT | WS_EX_LAYERED).0 as isize;
        let ex = GetWindowLongPtrW(h, GWL_EXSTYLE);
        let new = if on { ex & !through } else { ex | through };
        if new != ex {
            SetWindowLongPtrW(h, GWL_EXSTYLE, new);
        }
    }

    pub fn typing(w: &WebviewWindow, on: bool) {
        let Ok(h) = w.hwnd() else { return };
        if TYPES.swap(on, Relaxed) == on {
            return;
        }
        // SAFETY: plain calls on our own window, on its own thread.
        unsafe {
            // The rules above decide what comes of it.
            SetWindowLongPtrW(h, GWL_EXSTYLE, GetWindowLongPtrW(h, GWL_EXSTYLE) & !(if on { WS_EX_NOACTIVATE.0 as isize } else { 0 }));
            if on {
                let _ = SetForegroundWindow(h);
            } else {
                step_aside(w);
            }
        }
    }

    pub fn place_guide(w: &WebviewWindow, at: Option<Rect>, free: bool, solid: u8) {
        let Ok(h) = w.hwnd() else { return };
        // SAFETY: plain calls on our own window, on its own thread.
        unsafe {
            let Some(r) = at else {
                let _ = ShowWindow(h, SW_HIDE);
                return;
            };
            if FREE.swap(free, Relaxed) != free {
                SetWindowLongPtrW(h, GWL_EXSTYLE, GetWindowLongPtrW(h, GWL_EXSTYLE) & !(if free { WS_EX_NOACTIVATE.0 as isize } else { 0 }));
                if !free {
                    step_aside(w);
                }
            }
            catch(h, free);
            if !free {
                let _ = SetLayeredWindowAttributes(h, COLORREF(0), (u32::from(solid) * 255 / 100) as u8, LWA_ALPHA);
            }
            let _ = SetWindowPos(h, Some(HWND_TOPMOST), r.x, r.y, r.width as i32, r.height as i32, SWP_NOACTIVATE | SWP_SHOWWINDOW | SWP_FRAMECHANGED);
        }
    }

    pub fn hold(w: &WebviewWindow, on: bool) {
        let Ok(h) = w.hwnd() else { return };
        // SAFETY: a plain call on our own window, on its own thread.
        unsafe { catch(h, on) };
    }

    pub fn mouse() -> Option<(i32, i32)> {
        let mut p = POINT::default();
        // SAFETY: fills in `p` and nothing else.
        unsafe { GetCursorPos(&mut p) }.ok().map(|()| (p.x, p.y))
    }

    pub fn button() -> bool {
        use windows::Win32::UI::{Input::KeyboardAndMouse::{GetAsyncKeyState, VK_LBUTTON, VK_RBUTTON}, WindowsAndMessaging::{GetSystemMetrics, SM_SWAPBUTTON}};
        // SAFETY: only reads whether a button is down.
        unsafe { GetAsyncKeyState(i32::from(if GetSystemMetrics(SM_SWAPBUTTON) != 0 { VK_RBUTTON } else { VK_LBUTTON }.0)) < 0 }
    }

    pub fn place(w: &WebviewWindow, at: Option<Rect>, clicks: bool) {
        let Ok(h) = w.hwnd() else { return };
        // SAFETY: plain window calls on our own window, on its own thread.
        unsafe {
            let Some(r) = at else {
                let _ = ShowWindow(h, SW_HIDE);
                return;
            };
            catch(h, clicks);
            // Shown without being made active, so the game keeps the keyboard.
            let _ = SetWindowPos(
                h, Some(HWND_TOPMOST), r.x, r.y, r.width as i32, r.height as i32,
                SWP_NOACTIVATE | SWP_SHOWWINDOW | SWP_FRAMECHANGED,
            );
        }
    }
}

#[cfg(not(windows))]
mod imp {
    use tauri::WebviewWindow;

    use crate::front::Rect;

    pub fn prepare(_: &WebviewWindow) {}
    pub fn unseen(_: &WebviewWindow, _: bool) {}
    pub fn typing(_: &WebviewWindow, _: bool) {}
    pub fn place_guide(_: &WebviewWindow, _: Option<Rect>, _: bool, _: u8) {}
    pub fn hold(_: &WebviewWindow, _: bool) {}
    pub fn mouse() -> Option<(i32, i32)> {
        None
    }
    pub fn button() -> bool {
        false
    }
    pub fn place(_: &WebviewWindow, _: Option<Rect>, _: bool) {}
}
