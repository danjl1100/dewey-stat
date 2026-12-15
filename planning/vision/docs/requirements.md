# Requirements

Each requirement traces to stories in [[vision/01-user-stories/user-stories]]. Reasoning and survey are in [[vision/02-top-requirements/plan]] and [[vision/02-top-requirements/prior-art]].

**Slice**: `1` = first slice, `L` = later work. Each `L` item gives one line of reasoning. The first slice is the review loop: scan, see where space goes, see what is protected, change things, rescan.

## Shape

The **scanner** walks storage and writes an **index**. A local **web UI** reads an index, whether it was copied from another host or is still being written. Admin inputs are **TOML** files the admin keeps in git.

## General

| ID | Requirement | Stories | Slice |
|---|---|---|---|
| G1 | Read-only: never modifies, moves or deletes scanned data. | R4, R5 | 1 |
| G2 | Doesn't run backups, mirrors, or the admin's verification snippets. | M2, V2 | 1 |
| G3 | One admin. No per-user views, no value scoring. | M3, R4 | 1 |
| G4 | No built-in list of backup tools. Replications are described in the admin's own words. | M2 | 1 |
| G5 | Runs as a normal user. Reports the count of folders it couldn't read, rather than failing. | R1 | 1 |
| G6 | Admin inputs are plain-text TOML. The tool manages only the index and caches it can rebuild. | M2, V2 | 1 |
| G7 | No network calls except serving the local UI and reading sources the admin configures. | A1 | 1 |

## Scan

| ID | Requirement | Stories | Slice |
|---|---|---|---|
| SC1 | Scans the roots the admin configures. Finds mountpoints and groups results by filesystem (zfs dataset, partition). | R1 | 1 |
| SC2 | Paths the admin excludes (e.g. `/nix/store`, unmounted or rebuildable data) are not scanned at all. | R1, R7 | 1 |
| SC3 | Detects `CACHEDIR.TAG` folders and records their size, so the view can hide or show them. | R6 | 1 |
| SC4 | Each folder records total size and file count, overall and per file type (extension). | R1, R3 | 1 |
| SC5 | Records logical size and on-disk size, where they are cheap to read. | R1, M3 | 1 |
| SC6 | Publishes partial results during a scan, so finished folders can be browsed. | R8 | 1 |
| SC7 | Rescans one folder and updates the totals above it, without a full rescan. | R9 | 1 |
| SC8 | Detects mass change or deletion between scans or snapshots. | H3 | L: snapshot diffs are tool-specific. Wait for 05's change-detection numbers. |

## Index

| ID | Requirement | Stories | Slice |
|---|---|---|---|
| IX1 | Portable: an index from one host can be viewed on another machine, offline. | A1 | 1 |
| IX2 | Small enough to copy to a laptop at the scale targets. | A1, R7 | 1 |
| IX3 | Privacy: the index holds every path. The tool never sends it anywhere, and the docs say so. | A1 | 1 |

## Map

| ID | Requirement | Stories | Slice |
|---|---|---|---|
| MP1 | Each replication in TOML has a name, kind (mirror or backup), freeform description (tool, destination, retention), include paths and exclude paths. | M2 | 1 |
| MP2 | Each folder's status is mirrored, backed up, both, neither, or mixed (its children differ). The most specific path rule wins. | M1 | 1 |
| MP3 | Each replication says whether it skips caches. Cache folders take their status from that setting. | R6 | 1 |
| MP4 | Status is computed from config plus index without rescanning. Edits to the config show in the view. | M1 | 1 |
| MP5 | Config paths that don't exist in the index are flagged (typos, moved folders). | M1 | 1 |
| MP6 | Total size covered by each replication. | M3 | 1 |
| MP7 | Compares covered size with a quota or cost the admin enters. | M3 | L: a sum of covered size (MP6) answers the first-slice question. Cost models vary by provider. |
| MP8 | The same data under different paths on different hosts maps to one replication. | M1, A1 | L: single-host maps come first. Needs real multi-host configs to design well. |

## View (web UI)

| ID | Requirement | Stories | Slice |
|---|---|---|---|
| UI1 | Treemap of the current folder: area is size, color is file type. | R2, R3 | 1 |
| UI2 | Move from the top level down to a single folder and back. The current path is always shown. | R2 | 1 |
| UI3 | File-type breakdown (size and count) for the current folder. | R3 | 1 |
| UI4 | Protection status is shown next to size and type, with a filter for protected or unprotected only. | R4, R5 | 1 |
| UI5 | Cache folders are hidden by default and can be shown. | R6 | 1 |
| UI6 | Shows scan progress and marks folders that are incomplete. | R8 | 1 |
| UI7 | Stays responsive at the scale targets, including during a scan. | R7, R8 | 1 |
| UI8 | Each size number says whether it is logical or on disk. The first slice displays one kind, picked from 05's results. | R1, M3 | 1 |
| UI9 | Switch between logical size and on-disk overhead, to see what causes overhead. | M3 | L: brainstorm. Needs 05's size data to show it's worth it. |

## Health

| ID | Requirement | Stories | Slice |
|---|---|---|---|
| HL1 | Shows the last-success time per replication, read from a source the admin configures (e.g. a timestamp file, a monitor's API). | H1 | L: already solved by dead-man switch monitors. Add it once the map exists to hang it on. |
| HL2 | Shows integrity check results the admin records or points to. | H2 | L: each backup tool already runs its own `check`. Low value before Verify exists. |
| HL3 | Warns on mass change or deletion (from SC8). | H3 | L: depends on SC8. |

## Verify

| ID | Requirement | Stories | Slice |
|---|---|---|---|
| VF1 | Each replication's last test date and test interval in TOML. The view shows when the next test is due, and anything overdue. | V1 | L: builds on the map. The config format leaves room for it from the start. |
| VF2 | The admin's own verification snippets are kept in TOML and shown ready to copy. Never executed (G2). | V2 | L: same as VF1. |
| VF3 | Exports reminders as Obsidian Tasks markdown (recurring tasks with due dates). | V3 | L: needs VF1. |
| VF4 | Reads completed tasks back from that markdown and updates the last test dates. | V3 | L: nice to have. Export alone covers V3. |

## Scale targets

Approximate, for [[vision/05-scan-spike/plan]] to test:
- about 20 TB in one pool, about 50M files
- first top-level totals within about a minute of starting a scan
- an index for that pool small enough to copy to a laptop

After [[vision/05-scan-spike/results]]: 20 TB is jeremy's real pool size, but real pools hold about 140k entries per TB, so a full pool is about 3M entries. Design for about 10M entries, and treat 50M as a stretch target the design must not rule out.

## Test plan

| Group | Testing |
|---|---|
| General | Read-only, no network, non-root: end-to-end runs as a normal user over synthetic trees with unreadable folders. Check that nothing changed and that the unreadable count is right. |
| Scan | Synthetic file trees from a generator (known sizes, types, caches, excludes, nested mountpoints where the test env allows). Totals checked against expected values. Partial publishing and single-folder rescan tested by changing the tree mid-scan. On-disk size checked against recorded `du` and `zfs` output. |
| Index | Round trip: scan, copy the index, view it elsewhere, same totals. Size against the scale targets on generated large trees. Manual check on real pools. |
| Map | Pure tests, no filesystem: config plus index gives status. Covers include and exclude overlaps, nested rules, caches, missing paths. This is the core logic and should have the most cases. |
| View | Pure tests from index data to displayed figures (treemap areas, type tables, status). Manual review of the web UI against 03's sketches. Responsiveness checked manually on a real large pool. |
| Health (later) | Recorded monitor and timestamp inputs, and recorded `zfs` snapshot output for change detection. |
| Verify (later) | Pure tests: TOML dates to next due dates. Round-trip tests of the markdown export and import. |
