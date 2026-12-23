//! # Requirements
//!
//! What the project must do, by ID. Each requirement traces to user stories, listed at the end.
//!
//! **Slice**: `1` = first slice, `L` = later work. Each `L` item gives one line of reasoning. The first slice is the review loop: scan, see where space goes, see what is protected, change things, rescan.
//!
//! ## Shape
//!
//! The **scanner** walks storage and writes an **index**. A local **web UI** reads an index, whether it was copied from another host or is still being written. Admin inputs are **TOML** files the admin keeps in git. Scanner and web UI are subcommands of one binary (`scan`, `serve`).
//!
//! ## General
//!
//! | ID | Requirement | Stories | Slice |
//! |---|---|---|---|
//! | G1 | Read-only: never modifies, moves or deletes scanned data. | R4, R5 | 1 |
//! | G2 | Doesn't run backups, mirrors, or the admin's verification snippets. | M2, V2 | 1 |
//! | G3 | One admin. No per-user views, no value scoring. | M3, R4 | 1 |
//! | G4 | No built-in list of backup tools. Replications are described in the admin's own words. | M2 | 1 |
//! | G5 | Runs as a normal user. Reports the count of folders it couldn't read, rather than failing. Where a dataset total is known (SC1), also estimates the bytes not scanned or unreadable: `referenced` minus walked on-disk size. This includes excluded folders (SC2) and skipped caches (SC9). | R1 | 1 |
//! | G6 | Admin inputs are plain-text TOML. The tool manages only the index and caches it can rebuild. | M2, V2 | 1 |
//! | G7 | No network calls except serving the local UI and reading sources the admin configures. | A1 | 1 |
//!
//! ## Scan
//!
//! | ID | Requirement | Stories | Slice |
//! |---|---|---|---|
//! | SC1 | Scans the roots the admin configures. Finds mountpoints and groups results by filesystem (zfs dataset, partition). Data reachable at several paths (bind mounts, a dataset mounted twice) is counted once. On zfs, dataset totals from `zfs list` are available as soon as the scan starts. | R1, R8 | 1 |
//! | SC2 | Paths the admin excludes (e.g. `/nix/store`, unmounted or rebuildable data) are not scanned at all. | R1, R7 | 1 |
//! | SC3 | Detects `CACHEDIR.TAG` folders and records their size, so the view can hide or show them. | R6 | 1 |
//! | SC4 | Records each file (name, sizes). Each folder has total size and file count, overall and per file type (extension). | R1, R3 | 1 |
//! | SC5 | Records logical size and on-disk size, where they are cheap to read. | R1, M3 | 1 |
//! | SC6 | Publishes partial results during a scan, so finished folders can be browsed. | R8 | 1 |
//! | SC7 | Rescans one folder and updates the totals above it, without a full rescan. Works from the CLI, and from the UI on a stored index, but only on the host that was scanned. | R9 | 1 |
//! | SC8 | Detects mass change or deletion between scans or snapshots. | H3 | L: measured as feasible per zfs dataset without root (`written` and `referenced` deltas), but the review loop doesn't need it. |
//! | SC9 | Optionally skips the contents of `CACHEDIR.TAG` folders. They are still listed, with unknown size. Off by default, because finding useful data in caches needs their sizes. | R6, R7 | 1 |
//!
//! ## Index
//!
//! | ID | Requirement | Stories | Slice |
//! |---|---|---|---|
//! | IX1 | Portable: an index from one host can be viewed on another machine, offline. | A1 | 1 |
//! | IX2 | Small enough to copy to a laptop at the scale targets. | A1, R7 | 1 |
//! | IX3 | Privacy: the index holds every path. The tool never sends it anywhere, and the docs say so. | A1 | 1 |
//! | IX4 | Holds everything about the scanned host that the view needs: hostname, filesystems and dataset totals. The TOML config is copied separately. Without it, sizes and types still show, and status is shown as unknown. | A1 | 1 |
//!
//! ## Map
//!
//! | ID | Requirement | Stories | Slice |
//! |---|---|---|---|
//! | MP1 | Each replication in TOML has a name, kind (mirror or backup), freeform description (tool, destination, retention), include paths and exclude paths. | M2 | 1 |
//! | MP2 | Mirror and backup are separate axes. A folder is mirrored if any mirror covers it, and backed up if any backup covers it, giving both, backup only, mirror only or neither. Within one replication, its most specific include or exclude path wins; its rules never affect another replication. Example: a backup of `a/` plus a mirror of `a/b/` makes `a/b/` both, and the rest of `a/` backup only. A folder whose contents differ is mixed, and shows the split by size. | M1 | 1 |
//! | MP3 | Each replication must say whether it includes caches. Cache folders take their status from that setting. | R6 | 1 |
//! | MP4 | Status is computed from config plus index without rescanning. Edits to the config show in the view. | M1 | 1 |
//! | MP5 | Config paths that don't exist in the index are flagged (typos, moved folders). | M1 | 1 |
//! | MP6 | Total size covered by each replication. | M3 | 1 |
//! | MP7 | Compares covered size with a quota or cost the admin enters. | M3 | L: a sum of covered size (MP6) answers the first-slice question. Cost models vary by provider. |
//! | MP8 | The same data under different paths on different hosts maps to one replication. | M1, A1 | L: single-host maps come first. Needs real multi-host configs to design well. |
//! | MP9 | Optional editor for the replication TOML in the UI, for a quick analyze-edit loop. | M2, R4 | L: conflicts with G6 as written, so G6 needs amending first. The live config check (MP4, MP5) covers the first slice. |
//!
//! ## View (web UI)
//!
//! | ID | Requirement | Stories | Slice |
//! |---|---|---|---|
//! | UI1 | Treemap of the current folder, nested down to files: area is size, color is file type, texture is protection status. Items too small to draw are grouped. | R2, R3 | 1 |
//! | UI2 | Move from the top level down to a single folder and back. The current path is always shown. | R2 | 1 |
//! | UI3 | File-type breakdown (size and count) for the current folder. | R3 | 1 |
//! | UI4 | Protection status is shown next to size and type, with four filters that combine: both, backup only, mirror only, neither. | R4, R5 | 1 |
//! | UI5 | Cache folders are hidden by default and can be shown. While hidden, their total size is still shown, and how much of it is unprotected. | R6 | 1 |
//! | UI6 | Shows scan progress and marks folders that are incomplete. | R8 | 1 |
//! | UI7 | Stays responsive at the scale targets, including during a scan. | R7, R8 | 1 |
//! | UI8 | Each size number says whether it is logical or on disk. The first slice displays logical size. | R1, M3 | 1 |
//! | UI9 | Switch between logical size and on-disk overhead, to see what causes overhead. | M3 | L: brainstorm. On the data pools measured, on-disk size was close to logical size. |
//! | UI10 | Served on localhost only by default, because it exposes every path (IX3). Remote use is through an SSH tunnel, and the docs say so. | A1 | 1 |
//!
//! ## Health
//!
//! | ID | Requirement | Stories | Slice |
//! |---|---|---|---|
//! | HL1 | Shows the last-success time per replication, read from a source the admin configures (e.g. a timestamp file, a monitor's API). | H1 | L: already solved by dead-man switch monitors. Add it once the map exists to hang it on. |
//! | HL2 | Shows integrity check results the admin records or points to. | H2 | L: each backup tool already runs its own `check`. Low value before Verify exists. |
//! | HL3 | Warns on mass change or deletion (from SC8). | H3 | L: depends on SC8. |
//!
//! ## Verify
//!
//! | ID | Requirement | Stories | Slice |
//! |---|---|---|---|
//! | VF1 | Each replication's last test date and test interval in TOML. The view shows when the next test is due, and anything overdue. | V1 | L: builds on the map. The config format leaves room for it from the start. |
//! | VF2 | The admin's own verification snippets are kept in TOML and shown ready to copy. Never executed (G2). | V2 | L: same as VF1. |
//! | VF3 | Exports reminders as Obsidian Tasks markdown (recurring tasks with due dates). | V3 | L: needs VF1. |
//! | VF4 | Reads completed tasks back from that markdown and updates the last test dates. | V3 | L: nice to have. Export alone covers V3. |
//!
//! ## Scale targets
//!
//! Approximate, set from measurements of three home servers:
//! - about 20 TB in one pool, about 10M entries (files and folders). Real pools hold about 140k entries per TB, so a full one is about 3M
//! - stretch: 50M entries, which the design must not rule out
//! - first top-level totals within about a minute of starting a scan
//! - an index for that pool small enough to copy to a laptop
//!
//! ## Test plan
//!
//! | Group | Testing |
//! |---|---|
//! | General | Read-only, no network, localhost-only serving, non-root: end-to-end runs as a normal user over synthetic trees with unreadable folders. Check that nothing changed and that the unreadable count is right. |
//! | Scan | Synthetic file trees from a generator (known sizes, types, caches, excludes, nested mountpoints where the test env allows). Totals checked against expected values. Partial publishing and single-folder rescan tested by changing the tree mid-scan. On-disk size checked against recorded `du` and `zfs` output. |
//! | Index | Round trip: scan, copy the index, view it elsewhere (with and without the TOML), same totals. Size against the scale targets on generated large trees. Manual check on real pools. |
//! | Map | Pure tests, no filesystem: config plus index gives status. Covers include and exclude overlaps, nested rules, mirror and backup independence, caches, missing paths. This is the core logic and should have the most cases. |
//! | View | Pure tests from index data to displayed figures (treemap areas, type tables, status). Manual review of the web UI. Responsiveness checked manually on a real large pool. |
//! | Health (later) | Recorded monitor and timestamp inputs, and recorded `zfs` snapshot output for change detection. |
//! | Verify (later) | Pure tests: TOML dates to next due dates. Round-trip tests of the markdown export and import. |
//!
//! ## Stories
//!
//! The admin is the one person who runs the server and is responsible for its data.
//!
//! | ID | The admin wants |
//! |---|---|
//! | M1 | one view of which folders are mirrored, backed up, both, or neither |
//! | M2 | to describe each mirror and backup in their own words |
//! | M3 | a rough cost for each replication |
//! | H1 | to know how long ago each backup last succeeded |
//! | H2 | integrity check results |
//! | H3 | a warning when unusually many files changed or disappeared |
//! | R1 | sizes for every folder across all storage |
//! | R2 | easy movement between the big picture and the details |
//! | R3 | what makes up a folder, by file type |
//! | R4 | to spot valuable files in unprotected folders |
//! | R5 | to spot bulky, low-value files in expensive replication |
//! | R6 | caches handled the way their backups handle them |
//! | R7 | a responsive review on very large storage |
//! | R8 | to browse finished parts while the rest is scanning |
//! | R9 | to rescan just the folder they reorganized |
//! | V1 | to know when each restore was last tested, and when the next test is due |
//! | V2 | their own verification steps kept next to each backup |
//! | V3 | reminders that fit their existing task workflow |
//! | A1 | to scan a server, and review the results offline on another computer |
