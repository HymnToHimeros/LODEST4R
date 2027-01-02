//! A picture of one part of the screen, and the words in it. The picture stays in memory for a moment and is never saved.

use super::find::Gray;
use crate::front::Rect;

pub struct Picture {
    pub w: usize,
    pub h: usize,
    /// Blue, green, red and an unused fourth value for every dot.
    pub px: Vec<u8>,
}

/// A word and where it stands, in dots. `n` is the line it belongs to.
#[derive(serde::Serialize, Clone)]
pub struct Word {
    pub t: String,
    pub x: f32,
    pub y: f32,
    pub w: f32,
    pub h: f32,
    pub n: usize,
}

impl Picture {
    /// Larger, with soft steps between the dots. Small lettering is read much better that way.
    pub fn larger(&self, by: f32) -> Self {
        let (w, h) = ((self.w as f32 * by).round() as usize, (self.h as f32 * by).round() as usize);
        // For each new dot: the two old ones it lies between, and how much of the second it takes, out of 256.
        let steps = |n: usize, most: usize| -> Vec<(usize, usize, u32)> {
            (0..n).map(|i| {
                let at = ((i as f32 + 0.5) / by - 0.5).clamp(0.0, (most - 1) as f32);
                let first = at as usize;
                (first, (first + 1).min(most - 1), ((at - first as f32) * 256.0) as u32)
            }).collect()
        };
        let (across, down) = (steps(w, self.w), steps(h, self.h));
        let mut px = vec![255u8; w * h * 4];
        for (row, &(a, b, v)) in px.chunks_exact_mut(w * 4).zip(&down) {
            for (dot, &(c, d, u)) in row.chunks_exact_mut(4).zip(&across) {
                for k in 0..3 {
                    let at = |x: usize, y: usize| u32::from(self.px[(y * self.w + x) * 4 + k]);
                    let (top, low) = (at(c, a) * (256 - u) + at(d, a) * u, at(c, b) * (256 - u) + at(d, b) * u);
                    dot[k] = ((top * (256 - v) + low * v) >> 16) as u8;
                }
            }
        }
        Self { w, h, px }
    }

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

/// The text reader that comes with Windows, set to English if it can.
#[cfg(windows)]
fn recognize(p: &Picture) -> Result<windows::Media::Ocr::OcrResult, String> {
    use windows::{
        core::HSTRING,
        Globalization::Language,
        Graphics::Imaging::{BitmapPixelFormat, SoftwareBitmap},
        Media::Ocr::OcrEngine,
        Security::Cryptography::CryptographicBuffer,
    };
    let read = || {
        let english = Language::CreateLanguage(&HSTRING::from("en-US")).and_then(|l| OcrEngine::TryCreateFromLanguage(&l));
        let engine = english.or_else(|_| OcrEngine::TryCreateFromUserProfileLanguages())?;
        let bytes = CryptographicBuffer::CreateFromByteArray(&p.px)?;
        let picture = SoftwareBitmap::CreateCopyFromBuffer(&bytes, BitmapPixelFormat::Bgra8, p.w as i32, p.h as i32)?;
        engine.RecognizeAsync(&picture)?.join()
    };
    read().map_err(|e: windows::core::Error| format!("Windows can't read text from the screen here. Its English text reader may be missing. ({})", e.code()))
}

#[cfg(windows)]
pub fn words(p: &Picture) -> Result<String, String> {
    recognize(p)?.Text().map(|t| t.to_string()).map_err(|e| e.to_string())
}

/// Every word with its place in the picture.
#[cfg(windows)]
pub fn placed(p: &Picture) -> Result<Vec<Word>, String> {
    let all = recognize(p)?;
    let read = || -> windows::core::Result<Vec<Word>> {
        let mut out = Vec::new();
        for (n, line) in all.Lines()?.into_iter().enumerate() {
            for word in line.Words()? {
                let b = word.BoundingRect()?;
                out.push(Word { t: word.Text()?.to_string(), x: b.X, y: b.Y, w: b.Width, h: b.Height, n });
            }
        }
        Ok(out)
    };
    read().map_err(|e| e.to_string())
}

/// Every word of a picture that is part of a game's window this many dots high, with its place in the picture.
/// Tried on real screens: half as large again as on a screen of 1080 dots loses the fewest lines, twice as large already loses some.
pub fn read(p: &Picture, high: u32) -> Result<Vec<Word>, String> {
    sized(p, (1620.0 / high as f32).clamp(1.0, 2.5))
}

/// The same once more at another size. Where both say the same, it hardly ever is a mistake.
pub fn read_again(p: &Picture, high: u32) -> Result<Vec<Word>, String> {
    sized(p, (2300.0 / high as f32).clamp(1.3, 3.3))
}

/// A size between the two, for a picture where the first one found nothing.
pub fn read_between(p: &Picture, high: u32) -> Result<Vec<Word>, String> {
    sized(p, (1950.0 / high as f32).clamp(1.2, 2.9))
}

fn sized(p: &Picture, by: f32) -> Result<Vec<Word>, String> {
    if by <= 1.1 {
        return placed(p);
    }
    let back = by.recip();
    Ok(placed(&p.larger(by))?.into_iter().map(|w| Word { x: w.x * back, y: w.y * back, w: w.w * back, h: w.h * back, ..w }).collect())
}

/// Whether the mouse pointer is there. Games hide it while one plays and show it in their menus.
#[cfg(windows)]
pub fn pointer() -> bool {
    use windows::Win32::UI::WindowsAndMessaging::{GetCursorInfo, CURSORINFO, CURSOR_SHOWING};
    let mut i = CURSORINFO { cbSize: size_of::<CURSORINFO>() as u32, ..Default::default() };
    // SAFETY: it only fills in the one thing it is given.
    unsafe { GetCursorInfo(&mut i).is_ok() && i.flags == CURSOR_SHOWING }
}

#[cfg(not(windows))]
pub fn pointer() -> bool {
    false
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

#[cfg(not(windows))]
pub fn placed(_: &Picture) -> Result<Vec<Word>, String> {
    Err("Reading text from the screen only works on Windows.".into())
}

#[cfg(test)]
mod tests {
    use super::Picture;

    #[test]
    fn a_larger_one_keeps_its_edges_and_softens_between() {
        let p = Picture { w: 2, h: 1, px: vec![0, 0, 0, 0, 100, 200, 40, 0] };
        let d = p.larger(2.0);
        assert_eq!((d.w, d.h, d.px.len()), (4, 2, 32));
        assert_eq!([&d.px[0..3], &d.px[4..7], &d.px[8..11], &d.px[12..15]], [&[0, 0, 0], &[25, 50, 10], &[75, 150, 30], &[100, 200, 40]]);
        assert_eq!(d.px[..16], d.px[16..]);
        let half = Picture { w: 101, h: 7, px: vec![9; 101 * 7 * 4] }.larger(1.5);
        assert_eq!((half.w, half.h, half.px.len()), (152, 11, 152 * 11 * 4));
    }
}
