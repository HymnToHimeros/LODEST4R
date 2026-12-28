//! A picture of one part of the screen, and the words in it. The picture stays in memory for a moment and is never saved.

use super::find::Gray;
use crate::front::Rect;

pub struct Picture {
    pub w: usize,
    pub h: usize,
    /// Blue, green, red and an unused fourth value for every dot.
    pub px: Vec<u8>,
}

impl Picture {
    /// Leaves only what is nearly white, as black on white. Names in the game are white on whatever happens to be behind them.
    pub fn only_white(mut self) -> Self {
        const FROM: i32 = 150;
        for p in self.px.chunks_exact_mut(4) {
            let least = i32::from(p[0].min(p[1]).min(p[2]));
            let v = (255 - (least - FROM) * 255 / (255 - FROM)).clamp(0, 255) as u8;
            p[..3].fill(v);
        }
        self
    }

    pub fn gray(&self) -> Gray {
        Gray { w: self.w, h: self.h, px: self.px.chunks_exact(4).map(|p| f32::from(p[0]) * 0.114 + f32::from(p[1]) * 0.587 + f32::from(p[2]) * 0.299).collect() }
    }
}

#[cfg(windows)]
pub fn take(r: Rect) -> Option<Picture> {
    use windows::Win32::Graphics::Gdi::*;
    let (w, h) = (r.width as i32, r.height as i32);
    if w < 8 || h < 8 {
        return None;
    }
    let mut px = vec![0u8; (w * h * 4) as usize];
    // SAFETY: plain drawing calls. Everything that is made here is given back here, and `px` is as big as the picture.
    let ok = unsafe {
        let screen = GetDC(None);
        let dc = CreateCompatibleDC(Some(screen));
        let sheet = CreateCompatibleBitmap(screen, w, h);
        let old = SelectObject(dc, sheet.into());
        let copied = BitBlt(dc, 0, 0, w, h, Some(screen), r.x, r.y, SRCCOPY).is_ok();
        SelectObject(dc, old);
        let mut info = BITMAPINFO {
            bmiHeader: BITMAPINFOHEADER { biSize: size_of::<BITMAPINFOHEADER>() as u32, biWidth: w, biHeight: -h, biPlanes: 1, biBitCount: 32, ..Default::default() },
            ..Default::default()
        };
        let lines = GetDIBits(dc, sheet, 0, h as u32, Some(px.as_mut_ptr().cast()), &mut info, DIB_RGB_COLORS);
        let _ = DeleteObject(sheet.into());
        let _ = DeleteDC(dc);
        ReleaseDC(None, screen);
        copied && lines == h
    };
    ok.then_some(Picture { w: w as usize, h: h as usize, px })
}

/// Lets the game go first whenever both want the processor.
#[cfg(windows)]
pub fn step_back() {
    use windows::Win32::System::Threading::{GetCurrentThread, SetThreadPriority, THREAD_PRIORITY_BELOW_NORMAL};
    // SAFETY: only about our own thread.
    let _ = unsafe { SetThreadPriority(GetCurrentThread(), THREAD_PRIORITY_BELOW_NORMAL) };
}

/// Reads with the text reader that comes with Windows.
#[cfg(windows)]
pub fn words(p: &Picture) -> Result<String, String> {
    use windows::{
        core::HSTRING,
        Globalization::Language,
        Graphics::Imaging::{BitmapPixelFormat, SoftwareBitmap},
        Media::Ocr::OcrEngine,
        Security::Cryptography::CryptographicBuffer,
    };
    let read = || -> windows::core::Result<String> {
        let english = Language::CreateLanguage(&HSTRING::from("en-US")).and_then(|l| OcrEngine::TryCreateFromLanguage(&l));
        let engine = english.or_else(|_| OcrEngine::TryCreateFromUserProfileLanguages())?;
        let bytes = CryptographicBuffer::CreateFromByteArray(&p.px)?;
        let picture = SoftwareBitmap::CreateCopyFromBuffer(&bytes, BitmapPixelFormat::Bgra8, p.w as i32, p.h as i32)?;
        Ok(engine.RecognizeAsync(&picture)?.join()?.Text()?.to_string())
    };
    read().map_err(|e| format!("Windows can't read text from the screen here. Its English text reader may be missing. ({})", e.code()))
}

#[cfg(not(windows))]
pub fn take(_: Rect) -> Option<Picture> {
    None
}

#[cfg(not(windows))]
pub fn step_back() {}

#[cfg(not(windows))]
pub fn words(_: &Picture) -> Result<String, String> {
    Err("Reading text from the screen only works on Windows.".into())
}
