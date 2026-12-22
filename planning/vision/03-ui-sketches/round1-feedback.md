# Round 1 feedback

Interview over [[vision/03-ui-sketches/plan]] round 1 sketches (`sketches/`, commit 41bb3785, change-id qxmryrlr2). One entry per design question: preference, what the user said, and what round 2 should do with it.

## Treemap

**T1 nesting and folder color.** Prefers T1-D (nested to files, cushion, WinDirStat feel), with the minimal borders of T1-C. Clicking a file should go straight to the file, without having to tell folders and files apart, unless some feature needs a folder selected. Folder file counts (T3-A readout) are valuable, so folders may need to give up some border width for headers: frames and headers down to a set depth below the current view, and only files below that.
- Round 2: hybrid. Thin headers for the first N levels below the current folder, then cushioned files with hairline borders. Click selects the item under the cursor (file or folder), and drilling in is a separate gesture.

**T2 protection status.** Texture (T2-B) as the primary encoding. Filtering (T2-D) adds four toggles that combine freely: protected by either kind, backup only, mirror only, unprotected (neither). The status color mode is kept as an option.
- Round 2: hatch/dots by default, plus a filter of four combinable chips.

**T3 path readout.** Readout bar (T3-A). Its path line order is right. On the second line, protection goes first (it changes least while moving through deeper folders), then size, type, and contained count.

**T4 key and stats.** Side panel (T4-A).

**T5 loose files and wide folders.** Open question, following from T1: how far down can individual files be drawn? Probably one group-by-type element per extension (as in T5-A), but with some way to show the different files inside it, especially when their sizes vary.
- Round 2: a per-extension group frame subdivided into its files. The largest files are drawn individually, and the long tail as a size distribution. The sample index aggregates wide folders, so the file sizes inside groups are synthesized for display. The real index is per file (05), so it has them.

**T6 palette.** With the T4 side panel naming types, similar colors within a family are fine. There's no need for distinct per-extension colors.
- Round 2: category hues, with subtle per-extension shades (T6-B, toned down) only where they come for free.

**T7 partial scan.** Good for top-level ZFS datasets. Open question: what the inside of a volume looks like while subfolder sizes are unknown, as discovery grows a folder until it rises to the top. Is that feasible for the first slice?
- Feasibility: the data side is (05: a full rollup published once per second costs 0.1 to 16 ms; parallel walks reach most bytes early). The open part is layout stability while sizes grow and the order changes.
- Round 2: a finer scan simulation (per-folder progress at every depth, play button), comparing live reordering with a stable layout that only resizes until the folder completes.

## Folder tree

**L1 tree shape.** Expandable tree (L1-A) for its detail and wider context. L1-B's clean look is appealing.
- Round 2: L1-A with L1-B's restraint: fewer default columns, sortable headers, quieter rows.

**L2 status in a row.** Split bar (L2-C). Caveat: small shares of weaker protection (backup → mirror → none) get a minimum width, maybe 5–10%, so they aren't missed on inspection.
- Round 2: split bar with a minimum visible width for any non-zero share weaker than the folder's strongest status. The exact share is in the hover text.

**L3 deep paths.** Middle-collapse breadcrumb (L3-B). No preference given for tree indentation.
- Round 2: L3-B breadcrumb. Indent capped (L3-C) as the default, to keep names readable, and noted as untested.

**L4 very wide folders.** Group by type when wide (L4-B), combined with top N plus a remainder row (L4-A). A type group expands to its top N files and a remainder.

## Onboarding

**O1 choosing what to scan.** Device / pool tree (O1-B).

**O2 config handoff.** Live config check (O2-C), described as "so helpful". Follow-up requested: an optional in-UI editor, so the analyze-edit cycle doesn't need a separate editor. This goes against G6 as written (the tool doesn't manage admin inputs); the requirement may be amended later. Recorded for the plan's Follow-ups, not in round 2 scope.

**O3 first scan.** Live treemap (O3-B). The open T7 question about interior folders applies here too.

## Missing from round 1

- A combined full layout: treemap, tree and side panel on one page.
- A replication view.
