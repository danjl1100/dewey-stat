Depends on: [[vision/02-top-requirements/plan]]

## Objective

Measure the hard performance and data questions on real storage before [[vision/04-top-design/plan]] fixes an architecture. R7/R8 (fast browsing of very large storage, while a scan is still running) is the biggest technical risk, and the design should rest on numbers, not guesses.

## Scope
Throwaway code only, kept in this plan's folder (scripts, small programs, result notes). Nothing goes into the project tree. The code is evidence, not a starting point for the real implementation.

Any language is fine, even one different from what 04 picks. Note where results depend on the language or library (e.g. parallel directory walking).

Don't design the index format or the UI. Measure what any design will be up against.

Work locally first. Questions that depend on the design rather than on the real data (publish rate during a walk, bytes per entry for candidate encodings, parallel walker comparisons) are measured on a generated tree on the executor's own machine. Then the host runs only need to supply what can't be generated: the shape of the data, walk timings, and sizes. This keeps the host scripts short and the round trips few.

Create metric-collection scripts to talk admins through data collection. These machines are available:
- host `milton`  (nixos)
	- zpool `milton` contains a subset of `wilbur` datasets, ~1TB pub + ~300GB dan (see below)
	- ~2TB boot drive, partitions for nix store, impermanence persisted data, etc.
- host `wilbur` (nixos)
	- zpool `wilbur` has ~12TB used, not all filesystems are mounted (and thus shouldn't be scanned)
	- zpool `rpool` has ~550GB used, again, only some are mounted, and some are root-only (not accessible for this spike)
- host `jeremy` (debian, with nix installed)
	- zpool `jeremy` has ~15TB used.   
	- 900GB boot drive
The executor has no access to these machines. Instructions may have the admin `nix shell` common tools (e.g. `fd`, `python3`, `gdu`) on any of the hosts, but prefer tools the admin can audit quickly over opaque binaries.
Script and instructions will be sent to the admin, to be manually audited before running.
Back-and-forth is permitted, though of course try to limit for logistical reasons.
- script should be straight-forward to understand (terse where possible), to expedite the data-safety audit of the script
- returned output metrics log is allowed to contain dataset names and device/partition identifiers if needed, but shall not contain any specific sub-folder/file names (for data privacy reasons)
	- mountpoint paths are allowed, like dataset names
	- file extensions are allowed in aggregate (counts and sizes per extension), only for extensions of at most 8 characters. Longer ones are bucketed together.
	- stderr from walks contains paths: count errors, don't print them
Root access will not be available for initial runs on this spike. If a final metric run is needed with root access, that requires even deeper buy-in from the data-safety team, which is possible. Cold-cache timing (dropping caches, especially the zfs ARC) and `zfs diff` (root or `zfs allow`) likely need it, so plan for that second run from the start and keep its root steps minimal and separate.

## Done when
- A results note in this folder answers the questions below with numbers from at least one real large pool (any selection among `milton`, `wilbur`, `rpool`, `jeremy`)
- Each answer ends with what it implies for 04 (one or two lines).
- Scale targets from 02 are marked met, at risk, or not met by a naive approach.

## Brainstorming
Questions to answer:
- **Shape of the data**: file and directory count, depth, largest directories (entries per folder), file type spread.
- **Walk speed**: time for a full metadata walk, cold and warm cache, single-threaded vs parallel. How fast does the first top-level total arrive?
- **Index size**: bytes per entry for a naive per-file record vs aggregates only (per folder, per type). Does a per-file index for the whole pool fit in memory or on disk comfortably? How big would a portable index for A1 be?
- **Which size**: compare logical size vs space used on disk on zfs (compression, recordsize), hardlinks counted once vs per link, and what snapshots hold. Which numbers can be read cheaply, per file or per dataset (`zfs list`, `du` vs `du --apparent-size`)?
- **Change detection** (R9, H3): can `zfs diff` between snapshots, or snapshot `used`/`written` properties, show what changed without a full walk? How fast and how detailed? What's the fallback on non-zfs disks (mtime walk)?
- **Live browsing while scanning** (R8): roughly how often can partial totals be published without slowing the walk? Note behaviour, don't build a UI.
- **Caches** (R6): how many `CACHEDIR.TAG` folders exist, and how much do they hold?
- **Permissions**: what fails when scanning without root?

Keep the spike short. If a question turns out deep, record what's known and list it as a Follow-up instead of chasing it.

## Decisions
- Local first: a generated 5M-file tree (`local/gen_tree.py`) on ext4, warm cache only. Results in `local/results-local.md`.
- Host runs use a stdlib Python script for data shape, sizes and encodings, plus the std-only Rust walker from `local/walk` for parallel timing. Python threads slowed warm walks locally (GIL), so they can't stand in for a native parallel walker. The user accepted the extra audit and build step.
- Raw host logs (`host/spike-*`, 1.2 MB) stay out of git, as the user agreed. `host/summary.txt`, built by `host/summarize.py`, keeps every number the results use.
- milton's `/persist-home` is left out of the shape and size results: it held this spike's generated tree.
- Results are in `results.md`.

## Outcome
- Measured walk speed, index size and publishing on a generated 5M-file tree locally (`local/results-local.md`).
- Wrote audited host scripts (`host/`). The admin ran them on jeremy, wilbur and milton, without and with root.
- `results.md` answers each question with numbers from jeremy's 11 TB pool, marks the scale targets, and ends each answer with what it implies for 04. In short: walk with many threads, take dataset totals from `zfs list` at once, a compact per-file index is about 1 GB at 50M entries, and per-dataset `written` gives change detection with no root.

Follow-ups:
- `zfs diff` time on a large change set, and whether the admin accepts `zfs allow diff`.
- What snapshots hold, in a form the admin can act on (`zfs destroy -nv`, `written@`).
- Measure in-memory index size (only estimated here).

Process friction:
- Raw host logs (1.2 MB) were too large for git history. Plans that collect host data should say up front where raw output lives and that only a summary is committed.
- Mount layouts (bind mounts, the same dataset under two paths, roots passed twice) were only found in the results. A quick look at `findmnt` output before the main run would have caught them.
