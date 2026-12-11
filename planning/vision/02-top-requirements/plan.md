Depends on: [[vision/01-user-stories/plan]]

## Objective

Define requirements the project must meet to best solve the [[vision/01-user-stories/plan]].

Ground them in a survey of existing tools, so the requirements focus on what makes this project different and don't rebuild what already works well.

## Scope
Do not create any code implementations.
Creating comments for future tests modules is acceptable, as long as it doesn't constrain the possible designs to meet these requirements (for now, don't even commit to a specific programming language, yet).
Think - high-level test plan (OK), specific test cases assuming specific endpoints or interfaces (NO).

Survey of existing tools (first step of this task):
- Short notes go in this plan's folder (e.g. `prior-art.md`). For each tool: which stories it covers, where it falls short, and whether it's worth using as a dependency, a data source, or a design reference.
- Use docs, READMEs and issue trackers. Installing and trying a tool briefly is fine. No benchmarking (that's [[vision/05-scan-spike/plan]]).

Out of scope: choosing a language, storage format or UI framework. These belong to [[vision/04-top-design/plan]].

## Done when
- Survey notes exist, and the stories each surveyed tool already covers well are named.
- Requirements are written where [[vision/vision]] puts outputs (TODO(review): `README.md` section, a `docs/requirements.md`, or both?), each one tracing back to a story ID.
- Requirements are split into a first slice and later work, with one line of reasoning per split.
- The forks below are each decided or explicitly deferred, recorded in `## Decisions`.
- The high-level test plan says which kinds of testing back each requirement group (e.g. synthetic file trees, recorded zfs output, manual).
- `README.md` reflects the decisions.
- Open questions for [[vision/03-ui-sketches/plan]] and [[vision/05-scan-spike/plan]] are listed as Follow-ups.

## Brainstorming
- update the project-level documentation to make it clear to potential users (From a glance) what the project will do to solve their needs
- limit complexity in these areas to keep the tool nimble:
	- the user inputs the kind of backup for backed up folders, but the tool likely shouldn't have a list of "backup tools it knows about". rather, the user should configure backup type and the verify process as freeform text. output would be to supply user provided shell script snippets for copy/paste, but out of scope for tool to run those scripts itself (the whole point is for the user to exercise their checks)
	- one idea for the verification scheduling is to use obsidian task plugin style - the tool uses markdown as the state of the tasks to run. user marks completions in obsidian, which adds repeat entries automatically. then the tool reconciles any changes between the new-export and old-user-updated markdown to keep the user's external task list up to date
- visualization of files/folder sizes by a coherent snapshot of colored (light shine gradient?) rectangles is desirable, with the area conveying the size and individual color showing the file extension
- for a specific folder scope zoom level (or even globally) may want to identify the contribution of file types in aggregate (e.g. mp3 total size and count, vs .mp4 total size and count)

Survey candidates (starting points, not a closed list):
- Size review: duc (indexes to a database and browses later, has a treemap, index can be copied, so close to R1–R3 and A1), ncdu (export/import of scans), gdu, dua, QDirStat/WinDirStat (treemap colored by type), Filelight.
- Health and monitoring: borgmatic (hooks and checks), healthchecks.io / Uptime Kuma (last-success pings, H1), zfs snapshot tools (sanoid/syncoid, zrepl).
- Key question: is the gap only "protection status overlaid on a size view" (M1 + R4/R5), or are the size tools also missing something (R7/R8 at 20 TB, live browsing while scanning)?

Forks to decide or defer (TODO(review): drop any you'd rather decide yourself before execution):
- **Shape of the product**: web UI served from the server, TUI, desktop app, or something else? A1 (scan remotely, review offline) suggests separating the scanner from a viewer that reads a portable index. Decide here or hand it to 03 as a question to answer.
- **Health data source** (01 follow-up): does the tool collect H1–H3 itself (reading snapshot lists, job logs), take it from the admin or other tools (pings, exported status), or defer Health from the first slice?
- **Path → protection model**: how a user-described mirror or backup (M2) becomes per-folder status. Cover includes and excludes, nested zfs datasets, caches (R6), and the same data having different paths on different hosts.
- **Which size**: logical size vs space used on disk. Compression, hardlinks, dedup and snapshots make these differ on zfs, and it affects M3 cost. May need data from 05 before final.
- **Where config and state live**: plain text the admin edits and versions (e.g. TOML/markdown in git) vs app-managed. Connects to the Obsidian task idea (V3).

Requirements that are easy to forget:
- **Explicit non-goals**: doesn't run backups or mirrors, doesn't run verification snippets, one admin, no value scoring (01 decision).
- **Permissions**: a full scan needs broad read access. Can it run without root, or what's the least privilege?
- **Index privacy**: the index holds every filename and path. Matters once it's copied off the server for A1.
- **Read-only**: the tool never modifies scanned data. Moving and deleting stays with the admin.
- Rough scale targets to carry into 05 (e.g. file count, pool size, time until the first folder can be browsed). Keep them approximate.
