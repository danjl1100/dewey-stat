# dewey-stat

For home server admins who want to know that their important files are protected, and that they aren't paying to protect files that don't matter.

- **Map**: one view of which folders are mirrored, backed up, both, or neither, whatever tools you use.
- **Review**: browse storage use by folder and file type across all disks and pools, from the top level down to a single folder, even on very large storage and while scanning is still running.
- **Verify** (planned): keep track of manual restore tests, and keep your own check steps next to each backup.
- **Health** (planned): how long since each backup ran, integrity check results, and warnings when a lot of files suddenly change or disappear.

## How it works

- A **scanner** runs on the server as a normal user (no root needed) and writes an **index**. It reports what it couldn't read.
- A local **web UI** reads the index, even while the scan is still running. Copy the index to another computer to review it offline.
- You describe your mirrors and backups in **TOML**, by folder path, in your own words. Keep the file in git alongside your other config.

## What it doesn't do

- It never modifies, moves or deletes your files.
- It doesn't run backups, mirrors, or your verification steps. It shows you where things stand and leaves the actions to you.
- It doesn't replace backup monitoring like healthchecks.io or Uptime Kuma.

Status: planning. Full user stories: `planning/vision/01-user-stories/user-stories.md`. Requirements: `planning/vision/docs/requirements.md`.
