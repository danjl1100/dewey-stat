//! The index in memory: folders with totals rolled up. Pure.
//!
//! - Built by applying records in file order, and extended as more arrive.
//! - Per folder: sizes and file count, overall and per extension (SC4), cache
//!   size (SC3), unreadable count (G5), and whether everything below is
//!   complete (UI6). Totals of an incomplete folder are lower bounds.
//! - Skipped caches (SC9) have unknown size, not zero. Folders above count them,
//!   so the view can say that a total leaves some out. They are complete, not pending.
//! - Rolls up everything after each batch of records. That takes milliseconds
//!   for a million folders. Past a few million, only changed ancestors should be updated.
//! - A hardlinked file counts at the first path that has its inode.
//! - Compact layout, all in memory: names in one buffer, folders and files in
//!   flat arrays. The target is under 80 bytes per entry, for 50M entries.
