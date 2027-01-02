//! Pictures from the web, cut to the size they are shown at. Only the small copy is kept, on this PC.
//! The originals are big, and a page full of them would take a lot of memory while a game runs.

use std::{fs, path::Path};

use image::{imageops::FilterType, ImageFormat};
use tokio::sync::Semaphore;

use crate::kept;

const DAYS: u64 = 180;
/// The longest side a whole picture may have.
const LARGEST: u32 = 3000;

fn name(url: &str, w: u32, h: u32) -> String {
    let file: String = url.rsplit('/').next().unwrap_or_default().to_lowercase().chars().filter(|c| c.is_ascii_alphanumeric()).collect();
    // The address as a whole decides, so two websites can't mix up their pictures.
    let sum = url.bytes().fold(0xcbf2_9ce4_8422_2325u64, |n, b| (n ^ u64::from(b)).wrapping_mul(0x0100_0000_01b3));
    format!("picture-{}-{sum:x}-{w}x{h}.png", &file[..file.len().min(60)])
}

/// The whole picture, no side longer than `most`. One that fits is kept just as it came: nothing gets sharper or smaller by writing it anew.
fn whole(bytes: &[u8], most: u32) -> Option<Vec<u8>> {
    let read = image::ImageReader::new(std::io::Cursor::new(bytes)).with_guessed_format().ok()?;
    if matches!(read.format(), Some(ImageFormat::Png | ImageFormat::WebP | ImageFormat::Jpeg)) {
        let (w, h) = read.into_dimensions().ok()?;
        if w.max(h) <= most {
            return Some(bytes.to_vec());
        }
    }
    let p = image::load_from_memory(bytes).ok()?;
    let small = if p.width().max(p.height()) > most { p.resize(most, most, FilterType::CatmullRom) } else { p };
    let mut out = std::io::Cursor::new(Vec::new());
    small.write_to(&mut out, ImageFormat::Png).ok()?;
    Some(out.into_inner())
}

/// Fills the whole size and cuts off what sticks out, evenly on both sides. Never makes a picture bigger.
/// From an upright picture only the lower part goes, because the head is at the top, and a large one is closed in on head and shoulders.
fn cut(bytes: &[u8], w: u32, h: u32) -> Option<Vec<u8>> {
    let mut p = image::load_from_memory(bytes).ok()?;
    let upright = p.height() > p.width();
    if w == h && p.width() >= 300 && f64::from(p.height()) > 1.3 * f64::from(p.width()) {
        let side = p.width() * 4 / 5;
        p = p.crop_imm(p.width() / 10, p.height() / 100, side, side);
    }
    let k = (f64::from(w) / f64::from(p.width())).max(f64::from(h) / f64::from(p.height()));
    let (cw, ch) = ((f64::from(w) / k).round() as u32, (f64::from(h) / k).round() as u32);
    let part = p.crop_imm((p.width().saturating_sub(cw)) / 2, if upright { 0 } else { p.height().saturating_sub(ch) / 2 }, cw.max(1), ch.max(1));
    let small = if k < 1.0 { part.resize_exact(w, h, FilterType::CatmullRom) } else { part };
    let mut out = std::io::Cursor::new(Vec::new());
    small.write_to(&mut out, ImageFormat::Png).ok()?;
    Some(out.into_inner())
}

/// A height of 0 asks for the whole picture, with `w` as its longest side.
pub async fn get(dir: &Path, url: &str, w: u32, h: u32) -> Result<Vec<u8>, String> {
    if !(16..=if h == 0 { LARGEST } else { 2048 }).contains(&w) || !(h == 0 || (16..=2048).contains(&h)) {
        return Err("That size can't be used.".into());
    }
    let name = name(url, w, h);
    kept::check(&name)?;
    let file = dir.join("kept").join(name);
    if kept::young(&file, DAYS) {
        if let Ok(b) = fs::read(&file) {
            return Ok(b);
        }
    }
    // Two at a time, so a page full of new pictures never holds up the PC.
    static TURNS: Semaphore = Semaphore::const_new(2);
    static FETCHES: Semaphore = Semaphore::const_new(4);
    let fetch = FETCHES.acquire().await.map_err(|e| e.to_string())?;
    let bytes = match kept::ask(url, false).await {
        Ok(b) => b,
        Err(e) => return fs::read(&file).map_err(|_| e),
    };
    drop(fetch);
    let _turn = TURNS.acquire().await.map_err(|e| e.to_string())?;
    let small = tauri::async_runtime::spawn_blocking(move || if h == 0 { whole(&bytes, w) } else { cut(&bytes, w, h) }).await.map_err(|e| e.to_string())?.ok_or("That picture is damaged.")?;
    kept::keep(&file, &small);
    Ok(small)
}

/// The same for a picture that lies on this PC. Nothing is kept of it, because it is there anyway.
pub async fn shrink(read: impl FnOnce() -> Result<Vec<u8>, String> + Send + 'static, w: u32, h: u32) -> Result<Vec<u8>, String> {
    if !(16..=LARGEST).contains(&w) || !(h == 0 || (16..=2048).contains(&h)) {
        return Err("That size can't be used.".into());
    }
    // One at a time: these are as large as the whole screen.
    static TURN: Semaphore = Semaphore::const_new(1);
    let _turn = TURN.acquire().await.map_err(|e| e.to_string())?;
    tauri::async_runtime::spawn_blocking(move || {
        let bytes = read()?;
        let p = image::load_from_memory(&bytes).map_err(|_| "That picture is damaged.")?;
        // Only ever smaller, and quick rather than perfect, for a page full of them.
        let (kw, kh) = (f64::from(w) / f64::from(p.width()), if h == 0 { f64::from(w) / f64::from(p.height()) } else { f64::from(h) / f64::from(p.height()) });
        let k = if h == 0 { kw.min(kh) } else { kw.max(kh) }.min(1.0);
        let size = |n: u32| ((f64::from(n) * k).round() as u32).max(1);
        let small = if k < 1.0 { p.thumbnail_exact(size(p.width()), size(p.height())) } else { p };
        let mut out = std::io::Cursor::new(Vec::new());
        small.to_rgb8().write_with_encoder(image::codecs::jpeg::JpegEncoder::new_with_quality(&mut out, 88)).map_err(|e| e.to_string())?;
        Ok(out.into_inner())
    })
    .await
    .map_err(|e| e.to_string())?
}

/// The same picture in the one format that can be put on the desktop.
pub fn png(bytes: &[u8]) -> Option<Vec<u8>> {
    let mut out = std::io::Cursor::new(Vec::new());
    image::load_from_memory(bytes).ok()?.write_to(&mut out, ImageFormat::Png).ok()?;
    Some(out.into_inner())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn cuts_to_size_and_never_blows_up() {
        let mut png = std::io::Cursor::new(Vec::new());
        image::DynamicImage::new_rgba8(200, 100).write_to(&mut png, ImageFormat::Png).unwrap();
        let size = |w, h| { let p = image::load_from_memory(&cut(png.get_ref(), w, h).unwrap()).unwrap(); (p.width(), p.height()) };
        assert_eq!(size(30, 50), (30, 50));
        assert_eq!(size(100, 50), (100, 50));
        assert_eq!(size(400, 400), (100, 100));
        let all = image::load_from_memory(&whole(png.get_ref(), 60).unwrap()).unwrap();
        assert_eq!((all.width(), all.height()), (60, 30));
        assert_eq!(whole(png.get_ref(), 200).unwrap(), *png.get_ref());
        assert!(cut(b"no picture", 30, 30).is_none() && whole(b"no picture", 30).is_none());
    }

    #[tokio::test]
    async fn shrinks_a_photo_whole() {
        let mut jpg = std::io::Cursor::new(Vec::new());
        image::DynamicImage::new_rgb8(400, 200).write_to(&mut jpg, ImageFormat::Jpeg).unwrap();
        let size = |b: Vec<u8>| { let p = image::load_from_memory(&b).unwrap(); (p.width(), p.height()) };
        let ask = |w, h| { let b = jpg.get_ref().clone(); shrink(move || Ok(b), w, h) };
        assert_eq!(size(ask(100, 100).await.unwrap()), (200, 100));
        assert_eq!(size(ask(100, 0).await.unwrap()), (100, 50));
        assert_eq!(size(ask(900, 0).await.unwrap()), (400, 200));
        assert!(ask(1, 0).await.is_err() && shrink(|| Err("gone".into()), 100, 0).await.is_err());
        assert_eq!(size(png(jpg.get_ref()).unwrap()), (400, 200));
    }

    #[test]
    fn an_upright_picture_keeps_its_head() {
        let mut p = image::RgbaImage::new(40, 100);
        p.put_pixel(20, 0, image::Rgba([255, 0, 0, 255]));
        let mut png = std::io::Cursor::new(Vec::new());
        p.write_to(&mut png, ImageFormat::Png).unwrap();
        let q = image::load_from_memory(&cut(png.get_ref(), 40, 40).unwrap()).unwrap().to_rgba8();
        assert_eq!((q.dimensions(), q.get_pixel(20, 0).0), ((40, 40), [255, 0, 0, 255]));
    }

    #[test]
    fn every_picture_has_its_own_name() {
        let a = name("https://a.example/ui/Some_Name.png", 10, 20);
        assert!(kept::check(&a).is_ok(), "{a}");
        assert_ne!(a, name("https://b.example/ui/Some_Name.png", 10, 20));
        assert_ne!(a, name("https://a.example/ui/Some_Name.png", 20, 20));
    }
}
