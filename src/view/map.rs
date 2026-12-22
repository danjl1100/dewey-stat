//! A pruned subtree for the treemap and the folder tree (UI1, UI2).
//!
//! - The request gives a folder, the map's size in pixels, and the status and
//!   cache filters (UI4, UI5). Items whose area would be too small to draw are
//!   grouped by file type under their parent, with count and size.
//! - Filters apply before grouping, so sizes match what is shown.
//! - The browser does the rectangle layout. It has the final size, and can
//!   resize without a request.
//! - Must handle folders with 100k children, and trees 30 levels deep.
