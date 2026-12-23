//! Parallel metadata walk of one filesystem (SC2 to SC5, SC9).
//!
//! - Threads share a work queue of folders. The default is 16, because cold
//!   walks of hard disk pools are limited by I/O and gain several times from
//!   more threads, and SSDs do no worse.
//! - One `lstat` per entry gives logical and on-disk size. Symlinks are never followed.
//! - When skipping caches, looks for `CACHEDIR.TAG` in a folder's listing before
//!   any `lstat` in it.
//! - Doesn't cross into another filesystem. [`super::mounts`] lists those separately.
//! - Files with several hardlinks keep their inode number. They are counted
//!   once in [`crate::index::tree`], not here, so a rescan can't lose the only
//!   counted link.
