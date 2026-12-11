## Objective

Define user stories to explore the dimensions of measuring future proposed solutions.

Distill the user-stories into a very terse format that even a casual user stumbling upon the project can quickly skim to grok what problems the project aims to solve.

## Scope
Do not define exact requirements.

## Brainstorming

Initial Brief (as a series of layers):
0. On a home server, files can be backed up by several methods: one-way mirrored to external devices (that themselves catalog versions, e.g. zfs auto snapshots) or sent as explicit backups to other servers (point in time, decaying, etc via tools like kopia or borg). Both of these have costs (space on a shared home nas, or cloud storage quota costs)
1. Backups and mirrors are configured with varying processes, and it can be tedious to keep a global view of which folder sets are replicated via mirrors or backups
2. Backups (and to a limited extent, mirrors too) have health checks associated with them
    - how long since the last backup (e.g. backup misconfigured, connection unavailable, etc)
    - check file integrity within certain kinds of backup (e.g. `git fsck`)
    - check if too many files changed or deleted between snapshots (e.g. user error, ransom)
3. Backup plans are good, but actual storage usage can be messy and not fall within the clean dividers of an existing replication plan. The user must be re-evaluate their files periodically to ensure critical data is not mistakenly kept in a non-replicated folder.  (conversely, detect storing huge archives of little value inside expensive replicated folders)
    - Files across a host have varying intrinsic value to the user (even assuming a one-admin model), which weighs against backup retention cost, which files to mirror, etc.
    - Visually reviewing file sizes for all folders, across all storage media (zfs pool datasets, disk partitions) at differing depth levels / folder scope can help the user verify their replication strategy matches their actual file storage patterns
        - positive outcomes of this review may include adding/removing folders from backup/mirroring configurations, or moving or deleting files entirely if they are miscategorized based on their value
4. Once the files are sorted into the right replication groupings, the user must ensure the replications are working as expected. Other than general automated monitoring (backups failed, connection errors) the user may also want inputs to guide periodic checks (date of last check, next scheduled date). This can help the user test manual recovery procedures, exercising the backup to verify passphrases are known, etc. With knowledge from the previous layer (which folders are backed by which strategy) it's a natural extension to also help track the verification schedule

Additional details:
- simple file browsers do not convey the size nor reveal patterns of space usage (thousands of small .mp3 files, with a few .flac or .wav files consuming huge swaths of space)
- even state-of-the-art tools fall over when faced with massive (20TB zfs pools, multi-TB drives) sets of files
    - difficult to marry the micro view (small folder of pictures) to the macro view (top-level folders, showing which one is using the most space by file type, or number of files)
    - difficult to keeping responsiveness for the user, starting their perusal of file usage (in the micro) before the whole macro scan is complete
    - initial scan time is non critical, and some delay when rescanning a modified folder (when user knows they just reorganized some files, externally) is fine. the important note is to keep the visualization for other folders usable while there's number crunching going on. Adjustments to the overall display when those parts complete is acceptable
- some folders are caches (e.g. CACHEDIR.TAG) should be treated intelligently, to ignore from the views similarly to how backups (and mirrors) may choose to exclude them
- difficult to keep a general purpose tool, when intimate details of the backup/mirror configuration are needed (e.g. backups to S3, sftp by various tools, mirroring by syncthing or rsync etc.)
- while not a common use case, a user may want to scan a remote server, then examine the results offline later on their own computer


## Decisions
- One admin is the only user. Other household members' files are just data.
- The tool doesn't model how much data is worth. The admin judges value by eye from size, file type and protection status (R4/R5).
- Stories use a short "want, so that value" format with IDs (M/H/R/V/A) so later plans can refer to them.
- The full stories go in [[vision/01-user-stories/user-stories]]. The skimmable summary goes in the root `README.md` (a vision output), and 02 can refine it.

## Outcome
- Wrote 19 user stories in [[vision/01-user-stories/user-stories]], grouped as Map, Health, Review, Verify and Anywhere.
- Added a root `README.md` with a 4-line summary that links to the full stories.

Follow-ups:
- 02 should decide whether the tool gathers backup health (H1–H3) itself or takes it from the admin or other tools. This sits right at the line of the "freeform, tool-agnostic" brainstorm.
- No story covers remote or cloud-only data with no local copy. Revisit if that comes up.

Process friction:
- `plan.md` Anatomy doesn't say whether extra output files (like `user-stories.md`) belong in the task folder. 03 does this explicitly, so I followed that.
