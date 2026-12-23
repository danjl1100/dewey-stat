//! Shows which folders are mirrored and backed up, next to where storage goes.
//!
//! What it must do is in [`requirements`]. Module docs cite those IDs.
//!
//! # Data flow
//!
//! ```text
//! storage --> scan --> index file --> index::tree --> view --> serve --> browser (web/)
//!                                                      ^
//!                          config (TOML) --> protect --'
//! ```
//!
//! - [`scan`] is the only module that reads the scanned storage (G1).
//! - [`index`] is the boundary between scanning and viewing. The file is the
//!   only channel between a `scan` and a `serve` process (IX1, SC6).
//! - [`protect`] and [`view`] are pure: no filesystem, clock or network.
//! - [`serve`] holds the live state and the HTTP API. Nothing else knows about HTTP.
//!
//! # Tests
//!
//! - **Pure** (`protect`, `view`, `config`, `index::tree`): unit tests in the
//!   module, on trees built in memory. Most cases belong here.
//! - **Filesystem** (`tests/scan.rs`): generated trees in a temporary folder.
//!   Output of system tools (`zfs`) is parsed by pure functions, tested on recorded text.
//! - **End to end** (`tests/end_to_end.rs`): runs the binary, from a folder on
//!   disk to API responses.
//! - **Web** (`web/src/**/*.test.ts`): pure TypeScript only, run by node.
//!
//! `cargo xtask checks` runs all of them, plus the linters.

pub mod cli;
pub mod config;
pub mod index;
pub mod protect;
pub mod requirements;
pub mod scan;
pub mod serve;
pub mod view;
