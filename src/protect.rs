//! Protection status from config and index (MP1 to MP6). Pure.
//!
//! The core logic of the project, and where most test cases belong.
//!
//! - Per replication, the most specific include or exclude path decides.
//!   Replications never affect each other.
//! - Rules match whole path components: `/a/b` doesn't cover `/a/bc`.
//! - Config paths go through the index's mount aliases first, so a rule may name any
//!   path that reaches the data.
//! - Caches inside a covered folder are covered only if the replication includes caches (MP3).
//!   That is the only cache setting here. Leaving them out of the scan (SC9) is
//!   in [`crate::scan`], and hiding them on screen (UI5) in [`crate::view::map`].
//!   A skipped cache still gets a status, but adds no bytes.
//! - Output per folder: bytes by status, bytes by replication, and the rule that
//!   decided each replication (to answer "why is this unprotected?").
//! - Also reports config paths missing from the index (MP5). Paths in folders not yet
//!   scanned are pending, not missing.
//! - Recomputed on every config edit and index update, without rescanning (MP4).
