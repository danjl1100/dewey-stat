# UI sketch recommendations

Summary of [[vision/03-ui-sketches/plan]], for [[vision/04-top-design/plan]]. Evidence is in [[vision/03-ui-sketches/round1-feedback]] and [[vision/03-ui-sketches/round2-feedback]]. The sketches are in `sketches/`: run `python3 gen_data.py` there once to generate `data.js` (seeded, so it reproduces the data from the interviews), then open `sketches/index.html` (static HTML, no server). These are recommendations, not binding decisions.

## Recommended main view

`sketches/layout.html` (R2-A), one screen:
- **Toolbar:** middle-collapse breadcrumb (keeps the root and the nearest dataset, and collapses the middle to "… n levels"); four status filter chips; caches shown/hidden; color by type or status.
- **Left:** expandable folder tree. Columns: name, logical size (with a share-of-parent bar behind the number), files, and a protection split bar. Indent capped at 8 levels, with deeper rows marked ↳n. Type groups expand to their largest files and then a "… N more" row.
- **Center:** treemap nested down to files. Folder headers appear only for the first 2 levels; below that, cushioned rectangles with hairline borders. Color is the file-type category (with subtle per-extension shades). Protection is texture: hatched means unprotected, dotted means one kind only, plain means both. Below the map is a readout: path, then status · size · type · count.
- **Right:** side panel with a selection card (status, then size / type / dataset / count, then the path), the type table (hover highlights in the map), protection totals, coverage per replication (click to highlight), dataset facts (referenced, unreadable estimate, held by snapshots, written), and caches.
- **Gestures:** click selects anything, file or folder, and reveals it in the tree. Double-click or a tree row opens a folder. Right-click goes up.

A replication view (`sketches/replications.html`) sits beside it: coverage per replication, copies per byte, the largest unprotected folders with the rule that decided each one, and the live config check.

## Per question: pick, and what the others did well

| Q | Pick | Strengths of the rest worth keeping |
|---|---|---|
| T1 nesting | Nested to files (D), plus headers for 2 levels from C | Flat type bands (B) show a folder's type mix compactly; reuse as the tree's type-mix bar |
| T2 status | Texture (B) + four filter chips (D) | Status color mode (D) is still a toggle. Header strips (E) read well next to names. Dimming safe data (C) is a good "at risk" preset |
| T3 path | Readout bar (A) | Linked tree (C) survives as the tree beside the map, linked by selection rather than hover |
| T4 key | Side panel (A) | Bottom strip (B) is the compact form for narrow windows |
| T5 loose files | Type groups holding their largest files plus a banded tail (R2-C) | The threshold bucket (C) calms a map. It may be needed for rendering performance |
| T6 palette | Category hue with a subtle extension shade | Top-N (C) is exact; useful in the side panel only |
| T7 / O3 scan | Live treemap. Dataset totals from `zfs list` at once; always sorted by size; "not walked yet" pinned to the small end | Per-dataset bars (O3-A) and the status line (O3-C) suit the CLI and a collapsed panel |
| L1 tree | Expandable tree (A), made quieter in the style of B | The one-folder table (B) is a good narrow or mobile fallback. Miller columns (C) show siblings at every level |
| L2 status in row | Split bar with a minimum width for weaker shares | The chip (A) is used for files and in the selection card |
| L3 deep paths | Middle-collapse breadcrumb (B); capped indent (C) | |
| L4 wide folders | Group by type (B) + top N and a remainder (A) | Virtual scroll (C) only if the index keeps every name (it does, per 05) |
| O1 detect | Device / pool tree (B) with bind mounts as aliases | The flat table's reasons (A) are good help text. Steps in a wizard (C) suit docs |
| O2 config | Live config check (C) | `detect` printing commented TOML (B) is a natural first-run CLI command |

## Implications for 04 (design)

- **Per-file index.** Type groups subdivided into files, top-N lists and file selection all need per-file sizes. 05 already recommends a per-file index with names stored once per folder.
- **Status is computed at view time.** It comes from config plus index (MP4): per folder, bytes by status and by replication, plus the deciding rule per replication (for "why unprotected"). This is pure logic over paths and rules, as 04's brainstorm expects.
- **Rendering scale.** The sketches use SVG with a few thousand rectangles. Nesting to files at real scale (10⁵–10⁶ files in view) needs a canvas or WebGL renderer, with a pixel cutoff and hit-testing.
- **Scan updates.** The viewer re-lays out once per published rollup (about 1 s, from 05). It needs dataset totals at t=0 (`zfs list`) and an "is complete" flag per folder, for the "…" marker and the pending block.
- **Config watching.** The live config check needs the server to watch the admin's TOML files and push updates (MP4, MP5).
- **Selection is a first-class state.** It's shared by the map, tree and side panel, and it can be a file inside an aggregated group.

## Not sketched

- Keyboard navigation, narrow or mobile layout, UI9 (switching between logical and on-disk overhead), multi-host maps (MP8), and the Health and Verify views (later slices).
