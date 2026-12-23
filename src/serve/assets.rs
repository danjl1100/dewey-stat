//! The built web UI, embedded in the binary by `build.rs`.
//!
//! If the UI wasn't built, debug builds get a placeholder page and release
//! builds fail. Build it with `cargo xtask web`.

include!(concat!(env!("OUT_DIR"), "/assets.rs"));

/// Contents of an embedded file, by path relative to the site root.
#[must_use]
pub fn get(path: &str) -> Option<&'static [u8]> {
    ASSETS
        .iter()
        .find(|(name, _)| *name == path)
        .map(|(_, bytes)| *bytes)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn has_index_page() {
        assert!(get("index.html").is_some_and(|page| !page.is_empty()));
    }
}
