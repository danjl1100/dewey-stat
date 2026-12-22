//! Dataset totals from `zfs list`, which needs no root (SC1, G5).
//!
//! Reads `referenced`, `logicalreferenced`, `usedbysnapshots` and `written`.
//! They are ready in under a second, so the view has totals before the walk does.
//! Without the `zfs` command, there are no dataset totals and that isn't an error.
//!
//! Per-snapshot `used` is not read: it omits space shared between snapshots, so
//! it doesn't show what snapshots hold.
