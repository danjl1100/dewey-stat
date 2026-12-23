//! Index file format: an append-only log of records.
//!
//! A header (magic bytes, format version), then blocks. Each block has a length,
//! a checksum and a compressed run of records. A block that is cut off or fails
//! its checksum at the end of the file hasn't been fully written: readers stop before it.
//!
//! Records:
//! - **Host**: hostname, scan start and scan options (roots, excludes, skipped caches). Always first.
//! - **Filesystem**: device or dataset, mountpoint, aliases, dataset totals.
//! - **Folder**: id, flags (cache, not scanned, unreadable), direct subfolders (id, name) and
//!   direct files (name, logical size, on-disk size, inode if hardlinked).
//!   Written once the folder has been listed, after its parent's record. A
//!   subfolder without a record of its own is still pending (UI6). A skipped cache (SC9) has a record with no contents.
//! - **Rescan start / end**: the folder records between them replace everything
//!   below one folder. Readers apply them at the end record, so an interrupted
//!   rescan changes nothing.
//! - **Scan end**: the scan finished. Without it, the index is partial.
//!
//! Rules:
//! - A parent's id is always lower than its children's, also after a rescan
//!   (ids are never reused). Totals roll up in one reverse pass.
//! - Names are stored once, under their parent, as raw bytes: they may not be UTF-8.
//! - Integers are varints. Expect about name length + 8 bytes per file before
//!   compression, and half that after.
//! - Any change to the encoding bumps the version. Old versions are rejected
//!   with a hint to scan again, since an index can always be rebuilt (G6).
