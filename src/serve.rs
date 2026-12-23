//! Local web server for the UI (UI6, UI7, UI10).
//!
//! - [`live`] holds the current state. [`api`] answers from it. [`assets`] is
//!   the built web UI.
//! - Binds to localhost only by default. The index exposes every path, so
//!   requests with a foreign `Host` are rejected (DNS rebinding), and a rescan
//!   also needs a matching `Origin`.

pub mod api;
pub mod assets;
pub mod live;
