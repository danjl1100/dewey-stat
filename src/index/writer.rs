//! Appends to an index file.
//!
//! - One writer at a time, held by an advisory lock on the file. Readers take
//!   no lock, but can test it to tell a running scan from an interrupted one.
//! - A full scan writes `<index>.partial` and renames it over `<index>` when it
//!   finishes, so an interrupted scan never destroys a good index.
//! - A rescan appends to `<index>`. Replaced records stay in the file until they
//!   outweigh the live ones. Then the writer compacts it into a new file and
//!   renames that over the old one.
