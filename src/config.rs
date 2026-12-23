//! The admin's TOML file: what to scan, and how it is replicated (G6, MP1).
//!
//! One file for both. `scan` uses only `[scan]`, `serve` only `[[replication]]`,
//! so a copy of the file works on another machine.
//!
//! Unknown keys are errors, so typos are caught. Checking paths against an
//! index (MP5) is in [`crate::protect`].

use std::path::PathBuf;

/// The whole config file.
#[derive(Clone, Debug, PartialEq, Eq, serde::Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Config {
    /// What to scan.
    pub scan: Scan,
    /// Mirrors and backups.
    #[serde(default)]
    pub replication: Vec<Replication>,
}

impl std::str::FromStr for Config {
    type Err = toml::de::Error;

    fn from_str(text: &str) -> Result<Self, Self::Err> {
        toml::from_str(text)
    }
}

/// What to scan (SC1, SC2, SC9).
#[derive(Clone, Debug, PartialEq, Eq, serde::Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Scan {
    /// Folders to scan, including filesystems mounted below them.
    pub roots: Vec<PathBuf>,
    /// Folders to leave out entirely.
    #[serde(default)]
    pub exclude: Vec<PathBuf>,
    /// Whether this tool scans inside `CACHEDIR.TAG` folders. If not, they are
    /// only listed. For what a backup does, see [`Replication::includes_caches`].
    #[serde(default = "default_scan_caches")]
    pub scan_caches: bool,
}

fn default_scan_caches() -> bool {
    true
}

/// One mirror or backup, in the admin's own words (MP1, G4).
#[derive(Clone, Debug, PartialEq, Eq, serde::Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Replication {
    /// Unique name.
    pub name: String,
    /// Mirror or backup.
    pub kind: Kind,
    /// Freeform: tool, destination, retention.
    #[serde(default)]
    pub description: String,
    /// Folders covered.
    pub include: Vec<PathBuf>,
    /// Folders not covered. The most specific rule wins (MP2).
    #[serde(default)]
    pub exclude: Vec<PathBuf>,
    /// Whether the mirror or backup copies `CACHEDIR.TAG` folders (MP3).
    /// Required, because a wrong default would show caches as protected when
    /// they aren't.
    pub includes_caches: bool,
}

/// The two independent axes of protection (MP2).
#[derive(Clone, Copy, Debug, PartialEq, Eq, serde::Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum Kind {
    /// One-way copy to another device.
    Mirror,
    /// Point-in-time copies kept elsewhere.
    Backup,
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_scan_and_replications() -> Result<(), toml::de::Error> {
        let config: Config = r#"
            [scan]
            roots = ["/tank"]
            scan_caches = false

            [[replication]]
            name = "offsite"
            kind = "backup"
            include = ["/tank/photos"]
            includes_caches = false
            "#
        .parse()?;
        let expected = Config {
            scan: Scan {
                roots: vec!["/tank".into()],
                exclude: vec![],
                scan_caches: false,
            },
            replication: vec![Replication {
                name: "offsite".into(),
                kind: Kind::Backup,
                description: String::new(),
                include: vec!["/tank/photos".into()],
                exclude: vec![],
                includes_caches: false,
            }],
        };
        assert_eq!(config, expected);
        Ok(())
    }

    #[test]
    fn scans_caches_by_default() -> Result<(), toml::de::Error> {
        let config: Config = "scan.roots = []".parse()?;
        assert!(config.scan.scan_caches);
        Ok(())
    }

    #[test]
    fn replication_must_say_whether_it_includes_caches() {
        let result = r#"
            [scan]
            roots = []

            [[replication]]
            name = "offsite"
            kind = "backup"
            include = []
            "#
        .parse::<Config>();
        let message = result.err().map(|e| e.message().to_owned());
        assert_eq!(message.as_deref(), Some("missing field `includes_caches`"));
    }
}
