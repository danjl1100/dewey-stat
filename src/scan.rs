//! Reads storage and writes an index (SC1 to SC7).
//!
//! 1. [`mounts`] turns the configured roots into filesystems to walk.
//! 2. [`zfs`] fetches dataset totals, written to the index before the walk starts.
//! 3. [`walk`] lists folders on many threads and sends each finished one to a
//!    single writer thread, which appends to the index about once a second (SC6).
//!
//! A rescan (SC7) runs the same steps on one folder of an existing index. It
//! refuses an index from another host. `serve` calls it in-process.
//!
//! Opens files only to check a `CACHEDIR.TAG` signature. Errors on single
//! folders are counted in the index and never stop the scan (G5).

pub mod mounts;
pub mod walk;
pub mod zfs;
