//! Pictures of the person's own, such as a layout to build after. They stay on this PC.

use std::{fs, path::Path};

use image::{imageops::FilterType, ImageFormat};

use crate::kept;

const LARGEST: usize = 40_000_000;
const LONGEST: u32 = 2600;
const FOLDER: &str = "own-pictures";

/// Keeps a picture, made smaller if it is big, and gives the name it is kept under.
pub fn keep(dir: &Path, bytes: &[u8]) -> Result<String, String> {
    if bytes.len() > LARGEST {
        return Err("That picture is far too big.".into());
    }
    let p = image::load_from_memory(bytes).map_err(|_| "That isn't a picture this program can read.")?;
    let p = if p.width().max(p.height()) > LONGEST { p.resize(LONGEST, LONGEST, FilterType::CatmullRom) } else { p };
    let mut png = std::io::Cursor::new(Vec::new());
    p.write_to(&mut png, ImageFormat::Png).map_err(|e| e.to_string())?;
    // A name of its own each time, so taking one away never takes it from another blueprint.
    let mut chance = [0u8; 10];
    getrandom::fill(&mut chance).map_err(|e| e.to_string())?;
    let name = format!("{}.png", chance.iter().map(|b| format!("{b:02x}")).collect::<String>());
    let folder = dir.join(FOLDER);
    fs::create_dir_all(&folder).map_err(|e| e.to_string())?;
    fs::write(folder.join(&name), png.into_inner()).map_err(|e| format!("The picture couldn't be kept. {e}"))?;
    Ok(name)
}

pub fn read(dir: &Path, name: &str) -> Result<Vec<u8>, String> {
    kept::check(name)?;
    fs::read(dir.join(FOLDER).join(name)).map_err(|_| "That picture is gone.".into())
}

pub fn forget(dir: &Path, name: &str) -> Result<(), String> {
    kept::check(name)?;
    match fs::remove_file(dir.join(FOLDER).join(name)) {
        Err(e) if e.kind() != std::io::ErrorKind::NotFound => Err(e.to_string()),
        _ => Ok(()),
    }
}

/// A finished picture in the person's own Pictures folder. It never writes over one that is there.
pub fn hand_out(folder: &Path, wanted: &str, png: &[u8]) -> Result<String, String> {
    check(png)?;
    write_new(folder, wanted, "png", png)
}

/// Writes something under this name, or with a number behind it if the name is taken.
pub fn write_new(folder: &Path, wanted: &str, kind: &str, bytes: &[u8]) -> Result<String, String> {
    let plain: String = wanted.chars().map(|c| if c.is_control() || r#"\/:*?"<>|"#.contains(c) { ' ' } else { c }).take(80).collect();
    let plain = match plain.trim_matches(|c: char| c == '.' || c == ' ') {
        "" if kind == "png" => "Picture",
        "" => "LODEST4R",
        x => x,
    };
    fs::create_dir_all(folder).map_err(|e| format!("The folder for it couldn't be made. {e}"))?;
    for n in 1..1000 {
        let name = if n == 1 { format!("{plain}.{kind}") } else { format!("{plain} {n}.{kind}") };
        match fs::OpenOptions::new().write(true).create_new(true).open(folder.join(&name)) {
            Ok(mut f) => return std::io::Write::write_all(&mut f, bytes).map(|()| name).map_err(|e| format!("It couldn't be saved. {e}")),
            Err(e) if e.kind() == std::io::ErrorKind::AlreadyExists => {}
            Err(e) => return Err(format!("It couldn't be saved. {e}")),
        }
    }
    Err("There are too many files of that name already.".into())
}

fn check(png: &[u8]) -> Result<(), String> {
    if png.len() > LARGEST || image::guess_format(png).ok() != Some(ImageFormat::Png) {
        return Err("That isn't a picture this program can save.".into());
    }
    Ok(())
}

/// Puts a picture on the desktop. A copy stays with LODEST4R, because Windows goes on reading it.
pub fn wallpaper(dir: &Path, png: &[u8]) -> Result<(), String> {
    check(png)?;
    let file = dir.join("wallpaper.png");
    fs::create_dir_all(dir).and_then(|()| fs::write(&file, png)).map_err(|e| format!("The picture couldn't be saved. {e}"))?;
    on_desktop(&file)
}

#[cfg(windows)]
fn on_desktop(file: &Path) -> Result<(), String> {
    use windows::{
        core::HSTRING,
        Win32::UI::WindowsAndMessaging::{SystemParametersInfoW, SPIF_SENDCHANGE, SPIF_UPDATEINIFILE, SPI_SETDESKWALLPAPER},
    };
    let path = HSTRING::from(file.as_os_str());
    unsafe { SystemParametersInfoW(SPI_SETDESKWALLPAPER, 0, Some(path.as_ptr() as *mut _), SPIF_UPDATEINIFILE | SPIF_SENDCHANGE) }.map_err(|e| format!("Windows didn't take the picture. {}", e.message()))
}

#[cfg(not(windows))]
fn on_desktop(_: &Path) -> Result<(), String> {
    Err("This only works on Windows.".into())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn hands_out_without_writing_over() {
        let d = std::env::temp_dir().join(format!("lodest4r-out-{}", std::process::id()));
        let mut png = std::io::Cursor::new(Vec::new());
        image::DynamicImage::new_rgba8(4, 4).write_to(&mut png, ImageFormat::Png).unwrap();
        assert_eq!(hand_out(&d, "My sky", png.get_ref()).unwrap(), "My sky.png");
        assert_eq!(hand_out(&d, "My sky", png.get_ref()).unwrap(), "My sky 2.png");
        assert_eq!(write_new(&d, "Backup", "json", b"{}").unwrap(), "Backup.json");
        // Nothing in a name leads out of the folder.
        assert_eq!(hand_out(&d, r"..\..\a/b: c", png.get_ref()).unwrap(), "a b  c.png");
        assert_eq!(hand_out(&d, " .. ", png.get_ref()).unwrap(), "Picture.png");
        assert!(hand_out(&d, "x", b"no picture").is_err() && wallpaper(&d, b"no picture").is_err());
        fs::remove_dir_all(d).unwrap();
    }

    #[test]
    fn keeps_shows_and_forgets() {
        let d = std::env::temp_dir().join(format!("lodest4r-own-{}", std::process::id()));
        let mut png = std::io::Cursor::new(Vec::new());
        image::DynamicImage::new_rgba8(3200, 800).write_to(&mut png, ImageFormat::Png).unwrap();
        let (a, b) = (keep(&d, png.get_ref()).unwrap(), keep(&d, png.get_ref()).unwrap());
        assert_ne!(a, b);
        let p = image::load_from_memory(&read(&d, &a).unwrap()).unwrap();
        assert_eq!((p.width(), p.height()), (2600, 650));
        forget(&d, &a).unwrap();
        forget(&d, &a).unwrap();
        assert!(read(&d, &a).is_err() && read(&d, &b).is_ok());
        assert!(keep(&d, b"no picture").is_err());
        for bad in ["../state.json", "a/b.png", ""] {
            assert!(read(&d, bad).is_err() && forget(&d, bad).is_err(), "{bad}");
        }
        fs::remove_dir_all(d).unwrap();
    }
}
