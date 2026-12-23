//! JSON API. Thin: parses requests and calls [`crate::view`].
//!
//! - `map` and `details`: see [`crate::view`]. Responses carry the snapshot's revision.
//! - `events`: server-sent events with the new revision and scan progress. The
//!   browser then asks again for what it shows.
//! - `rescan`: starts a rescan of one folder (SC7). Refused if the index came
//!   from another host.
//!
//! `web/src/api.ts` mirrors these types by hand. Change both together.
