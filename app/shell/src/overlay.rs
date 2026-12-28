//! The see-through window that lies over the game.
//! Windows likes to give every window a title bar and a place in the taskbar. This takes both away for good.

use tauri::{AppHandle, Manager, WebviewWindow};

use crate::front::Rect;

pub const LABEL: &str = "overlay";

/// Puts the overlay over `at`, or takes it off the screen. `clicks` decides whether it catches the mouse.
pub fn place(app: &AppHandle, at: Option<Rect>, clicks: bool) {
    let Some(w) = app.get_webview_window(LABEL) else { return };
    // Window changes belong on the thread that owns the window.
    let _ = app.run_on_main_thread(move || imp::place(&w, at, clicks));
}

pub fn prepare(w: &WebviewWindow) {
    imp::prepare(w);
}

/// Leaves the overlay out of every picture of the screen. The person still sees it.
pub fn unseen(app: &AppHandle, on: bool) {
    let Some(w) = app.get_webview_window(LABEL) else { return };
    let _ = app.run_on_main_thread(move || imp::unseen(&w, on));
}

#[cfg(windows)]
mod imp {
    use tauri::WebviewWindow;
    use windows::Win32::{
        Foundation::{HWND, LPARAM, LRESULT, WPARAM},
        UI::{
            Shell::{DefSubclassProc, SetWindowSubclass},
            WindowsAndMessaging::*,
        },
    };

    use crate::front::Rect;

    /// Undocumented messages with which Windows draws a title bar by itself.
    const DRAW_CAPTION: u32 = 0xAE;
    const DRAW_FRAME: u32 = 0xAF;

    unsafe extern "system" fn rules(w: HWND, m: u32, wp: WPARAM, lp: LPARAM, _: usize, _: usize) -> LRESULT {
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
                }
                r
            }
            WM_NCCALCSIZE if wp.0 != 0 => LRESULT(0),
            WM_NCACTIVATE => LRESULT(1),
            WM_NCPAINT | DRAW_CAPTION | DRAW_FRAME => LRESULT(0),
            WM_MOUSEACTIVATE => LRESULT(MA_NOACTIVATE as isize),
            _ => DefSubclassProc(w, m, wp, lp),
        }
    }

    pub fn prepare(w: &WebviewWindow) {
        let Ok(h) = w.hwnd() else { return };
        // SAFETY: called on the window's own thread, and `rules` lives as long as the program.
        unsafe {
            let _ = SetWindowSubclass(h, Some(rules), 1, 0);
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

    pub fn place(w: &WebviewWindow, at: Option<Rect>, clicks: bool) {
        let Ok(h) = w.hwnd() else { return };
        // SAFETY: plain window calls on our own window, on its own thread.
        unsafe {
            let Some(r) = at else {
                let _ = ShowWindow(h, SW_HIDE);
                return;
            };
            let through = (WS_EX_TRANSPARENT | WS_EX_LAYERED).0 as isize;
            let ex = GetWindowLongPtrW(h, GWL_EXSTYLE);
            SetWindowLongPtrW(h, GWL_EXSTYLE, if clicks { ex & !through } else { ex | through });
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
    pub fn place(_: &WebviewWindow, _: Option<Rect>, _: bool) {}
}
