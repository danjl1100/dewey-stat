//! Reads an index file, and follows it while a scan appends (SC6).
//!
//! - Remembers the offset after the last whole block and continues from there.
//! - Prefers `<index>.partial` while a scan holds its lock, otherwise `<index>`.
//! - Reopens from the start when the path points to a new file (scan finished,
//!   or compaction).
