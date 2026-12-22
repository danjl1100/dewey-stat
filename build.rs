//! Embeds the built web UI. See `src/serve/assets.rs`.

use std::fmt::Write as _;
use std::path::{Path, PathBuf};
use std::{env, fs, io};

/// Set by packagers who build the web UI separately.
const DIST_VAR: &str = "DEWEY_STAT_WEB_DIST";

const PLACEHOLDER: &str = "<!doctype html><title>dewey-stat</title>\
    <p>The web UI is not built. Run <code>cargo xtask web</code>, then build again.";

fn main() -> Result<(), Box<dyn std::error::Error>> {
    println!("cargo::rerun-if-env-changed={DIST_VAR}");
    let dist = env::var_os(DIST_VAR).map_or_else(
        || Path::new(&env::var_os("CARGO_MANIFEST_DIR").unwrap_or_default()).join("web/dist"),
        PathBuf::from,
    );
    println!("cargo::rerun-if-changed={}", dist.display());

    let mut entries = String::new();
    if dist.join("index.html").is_file() {
        let mut files = vec![];
        list_files(&dist, &mut files)?;
        files.sort();
        for file in files {
            let name = file.strip_prefix(&dist)?.to_string_lossy().into_owned();
            let file = file.to_str().ok_or("web UI path is not UTF-8")?;
            writeln!(entries, "    ({name:?}, include_bytes!({file:?})),")?;
        }
    } else if env::var("PROFILE")? == "release" {
        return Err(format!(
            "no web UI in {}. Run `cargo xtask web` first (needs node), or set {DIST_VAR}",
            dist.display()
        )
        .into());
    } else {
        writeln!(entries, "    (\"index.html\", {PLACEHOLDER:?}.as_bytes()),")?;
    }

    let out = Path::new(&env::var("OUT_DIR")?).join("assets.rs");
    fs::write(
        out,
        format!("static ASSETS: &[(&str, &[u8])] = &[\n{entries}];\n"),
    )?;
    Ok(())
}

/// Collects all files below `dir`, except hidden ones.
fn list_files(dir: &Path, files: &mut Vec<PathBuf>) -> io::Result<()> {
    for entry in fs::read_dir(dir)? {
        let entry = entry?;
        if entry.file_name().to_string_lossy().starts_with('.') {
            continue;
        }
        if entry.file_type()?.is_dir() {
            list_files(&entry.path(), files)?;
        } else {
            files.push(entry.path());
        }
    }
    Ok(())
}
