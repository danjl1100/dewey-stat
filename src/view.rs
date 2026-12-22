//! What the browser shows, computed from the tree and protection status (UI1 to UI8). Pure.
//!
//! The browser never gets the whole index. Each response is sized by what fits
//! on screen, not by the size of the index (UI7).

pub mod details;
pub mod map;
