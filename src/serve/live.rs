//! Current state, kept up to date in the background.
//!
//! - Follows the index file, and watches the config file (MP4).
//! - Each change builds a new immutable snapshot (tree, protection, revision
//!   number) and swaps it in. Requests keep the snapshot they started with, so
//!   they never wait on an update.
//! - A config that doesn't parse keeps the last good one, and reports the error.
//! - Runs rescans through [`crate::scan`], one at a time. The results come back
//!   through the index file, like those of any other scan.
