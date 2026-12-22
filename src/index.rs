//! The index: everything known about one scanned host (IX1 to IX4).
//!
//! - [`mod@format`]: bytes on disk. The only module that knows the encoding.
//! - [`writer`] and [`reader`]: append to a file, and follow one as it grows.
//! - [`tree`]: the whole index in memory, with totals. Used by all viewing code.

pub mod format;
pub mod reader;
pub mod tree;
pub mod writer;
