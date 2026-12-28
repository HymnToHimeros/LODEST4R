//! Pictures of the person's own, such as a layout to build after. They stay on this PC.

use std::{fs, path::Path};

use image::{imageops::FilterType, ImageFormat};

use crate::kept;

const LARGEST: usize = 40_000_000;
const LONGEST: u32 = 1600;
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

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn keeps_shows_and_forgets() {
        let d = std::env::temp_dir().join(format!("lodest4r-own-{}", std::process::id()));
        let mut png = std::io::Cursor::new(Vec::new());
        image::DynamicImage::new_rgba8(3200, 800).write_to(&mut png, ImageFormat::Png).unwrap();
        let (a, b) = (keep(&d, png.get_ref()).unwrap(), keep(&d, png.get_ref()).unwrap());
        assert_ne!(a, b);
        let p = image::load_from_memory(&read(&d, &a).unwrap()).unwrap();
        assert_eq!((p.width(), p.height()), (1600, 400));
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
