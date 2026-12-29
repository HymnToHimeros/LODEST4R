use std::{fs, path::{Path, PathBuf}};

/// Which listeners these are, as a sum over all that goes into them. The permission to listen is for one such version, so
/// Windows only has to be asked again when something about listening really changed.
fn ears() -> String {
    fn files(dir: &Path, out: &mut Vec<PathBuf>) {
        for f in fs::read_dir(dir).into_iter().flatten().flatten().map(|f| f.path()) {
            if f.is_dir() { files(&f, out) } else { out.push(f) }
        }
    }
    let mut all = vec![];
    for dir in ["ears/src", "traffic/shared/src", "traffic/pktmon/src", "traffic/listener/src", "star-rail/listener/src", "zod/listener/src"] {
        println!("cargo:rerun-if-changed=../../connections/{dir}");
        files(&Path::new("../../connections").join(dir), &mut all);
    }
    all.sort();
    println!("cargo:rerun-if-changed=Cargo.lock");
    println!("cargo:rerun-if-changed=tauri.conf.json");
    // The version of the program itself goes up each time and says nothing about listening.
    let lock = fs::read_to_string("Cargo.lock").unwrap_or_default().replace('\r', "");
    let lock: String = lock.split("\n\n").filter(|p| !p.contains("name = \"lodest4r\"\n")).collect();
    let mut sum = 0xcbf2_9ce4_8422_2325u64;
    for text in all.iter().map(|f| fs::read_to_string(f).unwrap_or_default().replace('\r', "")).chain([lock]) {
        for b in text.bytes() { sum = (sum ^ u64::from(b)).wrapping_mul(0x0100_0000_01b3); }
    }
    format!("{sum:016x}")
}

fn main() {
    println!("cargo:rustc-env=EARS={}", ears());
    tauri_build::build()
}
