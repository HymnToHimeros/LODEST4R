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
    let lock = needed(&fs::read_to_string("Cargo.lock").unwrap_or_default().replace('\r', ""), "lodest4r-ears");
    let mut sum = 0xcbf2_9ce4_8422_2325u64;
    for text in all.iter().map(|f| fs::read_to_string(f).unwrap_or_default().replace('\r', "")).chain([lock]) {
        for b in text.bytes() { sum = (sum ^ u64::from(b)).wrapping_mul(0x0100_0000_01b3); }
    }
    format!("{sum:016x}")
}

/// What the lock file says about one package and everything it needs, however far down. What only the rest of the program uses says nothing about listening.
fn needed(lock: &str, first: &str) -> String {
    // "name" alone where there is one of that name, otherwise "name version".
    let named = |p: &str| {
        let of = |key: &str| p.lines().find_map(|l| l.strip_prefix(key)?.strip_suffix('"')).unwrap_or_default().to_string();
        (of("name = \""), of("version = \""))
    };
    let all: Vec<&str> = lock.split("\n\n").filter(|p| p.contains("[[package]]")).collect();
    let (mut want, mut got) = (vec![first.to_string()], std::collections::BTreeSet::new());
    while let Some(w) = want.pop() {
        for (i, p) in all.iter().enumerate() {
            let (name, version) = named(p);
            if (w == name || w == format!("{name} {version}")) && got.insert(i) {
                want.extend(p.lines().filter_map(|l| Some(l.trim().strip_prefix('"')?.strip_suffix("\",")?.to_string())));
            }
        }
    }
    assert!(got.len() > 1, "{first} isn't in Cargo.lock");
    got.into_iter().map(|i| all[i]).collect()
}

fn main() {
    println!("cargo:rustc-env=EARS={}", ears());
    tauri_build::build()
}
