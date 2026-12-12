# Prior Art

Survey for [[vision/02-top-requirements/plan]]. Story IDs are from [[vision/01-user-stories/user-stories]].
Source: tool docs, READMEs, and `--help` (ncdu 2.13 tried locally). Nothing was benchmarked. (?) marks claims the docs don't state either way.

Role key: **dep** = use as a dependency, **data** = read its output as a data source, **ref** = design reference only, **skip** = not useful here.

## Size review (R1–R9, A1)

| Tool | Covers well | Falls short | Role |
|---|---|---|---|
| ncdu 2.x | R1, R2 (drill-down TUI), R6 (`--exclude-caches`), A1 (`-o`/`-O` export, `-f` import: scan on server, browse elsewhere). Multithreaded scan (`-t`). | No file-type breakdown (R3). No treemap. No browsing until the scan finishes (R8). Refresh is disabled when browsing an imported export, so no R9 against saved scans. The binary `-O` export can be browsed without loading the whole tree into memory, but JSON imports load it all. | **data** (export format is documented JSON) + **ref** (A1 workflow) |
| duc | R1, R2, A1: indexes to a database and browses it later (`duc ui`, `duc gui`, CGI web). Indexes can be copied. Fast queries on huge trees. | GUI draws sunburst graphs, not a treemap. No per-type stats (R3). Docs mention no CACHEDIR handling and no incremental reindex (?). Index has to be complete before browsing (R8). | **ref** (index-then-browse split, scale) |
| gdu | R1, R2, fast parallel scan, JSON export/import (`-o`/`-f`), optional on-disk storage for huge trees (`--db`, SQLite or BadgerDB). | No type breakdown or treemap. No R8. | **ref** |
| dua | R1, R2, fast parallel scan, interactive delete. Can output folded stacks and flamegraph SVGs. | No documented export of scans for later browsing, no types, no R8. | **skip** |
| QDirStat / WinDirStat | R2, R3: treemap colored by file type, file type stats view (size and count per extension). QDirStat's `qdirstat-cache-writer` (Perl) scans on the server and writes a cache file to view on the desktop (A1). | Desktop Qt app with the whole tree in memory. Not built for very large trees (R7) (?). No R8, no protection overlay. | **ref** (treemap + type colors are the closest match to the brainstorm view) |
| Filelight / Baobab | R2 (sunburst). | No types, no export, desktop only. | **skip** |

**Gap in size tools**: none combines R3 (type breakdown) with A1 (portable index) and R7 at 20 TB. None does R8 (browse while scanning), or R9 against a saved index. None knows about protection (R4/R5). So the gap is not only the overlay. R3 + R7 + R8 + R9 together are also missing, which is why [[vision/05-scan-spike/plan]] matters.

## Health and monitoring (H1–H3)

| Tool | Covers well | Falls short | Role |
|---|---|---|---|
| borgmatic | H1 (hooks ping healthchecks / Uptime Kuma / ntfy on start, finish, fail), H2 (`check` with configurable frequency). | Borg only. Doesn't know which folders on the host are left uncovered (M1). | **data** (it already pings monitors) / **ref** |
| healthchecks.io (self-hostable) | H1 for any job: dead-man switch that alerts if a ping stops arriving. Has an API for last-ping times. | Doesn't know about paths, coverage, or size. | **data** (read last-success times by API) or **ref** |
| Uptime Kuma | H1 through push monitors, the same idea as healthchecks. | Same as healthchecks. | **data** / **ref** |
| sanoid / syncoid | Snapshot policy and replication for zfs. `sanoid --monitor-snapshots` gives a freshness check (H1 for snapshots and mirrors). | No H3 (change spikes), no coverage map. | **data** (monitor output, or `zfs list -t snapshot` directly) |
| zrepl | zfs replication daemon. `zrepl status`, Prometheus metrics (H1). | Same as sanoid. | **data** |
| restic / kopia / borg (native) | H2 (`check` / `verify`). Diffing two snapshots shows change counts (H3 building block). | Each tool's output format is different. Neither restic nor kopia documents a change-spike alert. They only report counts (restic `diff`, backup summaries). | **ref**. The admin's own snippets call these. |

**Gap in health tools**: H1 is solved well by dead-man switches, and the tool should not rebuild it. H3 (alert on mass change or deletion) has no common off-the-shelf answer. H2 already exists in each backup tool's own `check`.

## Map and Verify (M1–M3, V1–V3)

- No surveyed tool gives a tool-agnostic map of which folders are covered (M1/M2). Each backup tool knows only its own includes. This is the core gap.
- Cost (M3): tools report their own repo size (`borg info`, `kopia content stats`, `zfs list`) but don't split it out per folder.
- Verify (V1–V3): nothing dedicated was found. The Obsidian Tasks plugin (recurring `- [ ] ... 🔁 every month 📅 date`) is a good **ref** for V3: plain markdown state that the admin's existing workflow already reads.

## Summary: stories already covered well elsewhere

- **H1**: healthchecks.io / Uptime Kuma, fed by borgmatic hooks or cron. Integrate or link out. Don't rebuild.
- **H2**: each backup tool's `check`. The admin's V2 snippets can call it.
- **R1, R2** (alone): ncdu, duc, gdu.
- **R3** (on small trees): QDirStat.
- **R6**: ncdu `--exclude-caches` (and borg/restic `--exclude-caches`) set the convention to follow.
- **A1** (alone): ncdu export, duc index, QDirStat cache writer.

Not covered by anything surveyed: M1, M2, M3 (per folder), H3, R4, R5, R7 + R8 + R9 together with R3, V1, V3.
