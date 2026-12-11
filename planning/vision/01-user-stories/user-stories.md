# User Stories

The user is **the admin**: the one person who runs a home server (or NAS) and is responsible for its data. Files are protected by **mirrors** (one-way copies to other devices, which may keep their own versions, e.g. zfs snapshots) and **backups** (point-in-time copies sent elsewhere, e.g. kopia, borg). Both cost something: space on a shared NAS, or cloud quota.

Each story says what the admin wants, then what a solution has to deliver ("so that"). IDs let later plans refer to stories. These are not requirements.

## Map: what is protected, and how

- **M1**: One view of which folders are mirrored, backed up, both, or neither, so that knowing what is protected doesn't mean reading through each tool's config.
- **M2**: Describe each mirror and backup in my own words (tool, destination, retention), so that the view covers any tool I use, including ones nobody built support for.
- **M3**: A rough cost for each replication (space used, quota), so that I can weigh it against what the data is worth to me.

## Health: is protection working

- **H1**: How long since each backup last succeeded, so that a misconfigured or disconnected job gets noticed before I need it.
- **H2**: Integrity check results for backups that support them (e.g. `git fsck`), so that silent corruption gets found early.
- **H3**: A warning when an unusually large number of files changed or disappeared between snapshots, so that a mistake or ransomware is caught while good copies still exist.

## Review: does protection match where data actually lives

- **R1**: Sizes for every folder across all storage (zfs pools and datasets, disk partitions), so that no storage is left unreviewed.
- **R2**: Easy movement between the big picture (which top-level folder is largest) and the details (one folder of photos), so that I can see how small things add up to big totals.
- **R3**: What makes up any folder by file type (total size and count, e.g. many small `.mp3` files vs. a few huge `.wav` files), so that I can spot patterns a plain file browser hides.
- **R4**: Protection status shown next to size and file type, so that I can spot valuable files in unprotected folders and move them or extend protection to cover them.
- **R5**: The same view for protected folders, so that I can spot bulky, low-value files in expensive replication and move or delete them.
- **R6**: Caches (e.g. folders marked with `CACHEDIR.TAG`) handled the same way my backups handle them, so that they don't clutter the review.
- **R7**: A responsive review on very large storage (20 TB pools, multi-TB drives), so that the tool works on the systems that need it most.
- **R8**: Browsing parts that are already scanned while the rest is still scanning or rescanning, so that I never wait on the whole system. Totals may change as scanning finishes.
- **R9**: Rescan just a folder I reorganized, so that the view catches up without a full rescan.

## Verify: can I actually restore

- **V1**: When I last tested restoring each backup and when the next test is due, so that I keep practicing recovery and confirming I still know the passphrases.
- **V2**: My own verification steps (e.g. shell snippets) kept next to each backup, so that I can do a check without having to remember how.
- **V3**: Verification reminders that fit into my existing task workflow, so that they show up where I already look.

## Anywhere

- **A1**: Scan a remote server and look at the results later on another computer, offline, so that I can review on my own schedule and machine.
