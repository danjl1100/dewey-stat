//! Finds the filesystems under the configured roots (SC1).
//!
//! Filesystems are identified by device or dataset, never by path. When one is
//! reachable at several paths (bind mounts, a dataset mounted twice), one path
//! is walked and the others are recorded as aliases. A bind mount can expose
//! just a subfolder (`dataset[/subpath]`), so an alias maps path to path.
//!
//! Parsing `/proc/self/mountinfo` is pure. Expect thousands of entries.
