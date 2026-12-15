# Scan spike results

Hosts measured on 2026-12-13 with `host/run.sh` (no root) and `host/root.sh` (root, cold cache, `zfs diff`). Local results on a generated tree: `local/results-local.md`. Every host number below is in `host/summary.txt`, which `host/summarize.py` builds from the raw logs. The raw logs are not in git.

| Host | RAM / CPUs | Pool | Scanned | Entries (files + folders) |
|---|---|---|---|---|
| jeremy | 16 GB / 12 | `jeremy`, 20 TB, 15.9 TB allocated (5 TB of it held by snapshots) | 11.0 TB logical in 17 datasets, plus a 0.5 TB ext4 boot SSD | 1.57M pool, 3.2M boot |
| wilbur | 32 GB / 16 | `wilbur` 13.1 TB, `rpool` 0.6 TB | 5.9 TB mounted (7.3 TB in unmounted datasets not scanned) | 1.1M |
| milton | 32 GB / 20 | `milton`, 2.8 TB (backup replica of wilbur datasets) | 1.9 TB with NTFS partition | 0.9M |

jeremy is the reference pool below unless another host is named.

Caveats:
- milton's `/persist-home` is left out of the shape and size numbers. It held this spike's generated tree (5.3M files modified in the past 7 days, 7.1 TB logical on 0.3 TB disk, on the same NVMe partition as the executor's checkout).
- Dropping caches shrank the ARC to a 0.4 to 0.6 GB floor on jeremy and wilbur, and not at all on milton (2.0 GB before and after). Only the large datasets give clean cold numbers. Small datasets walked again at 4 and 16 threads were partly cached. The same wilbur dataset under two paths took 1.4 s and 176 s cold at 1 thread, unexplained.
- On jeremy, the "warm" 1-thread pass ran about 40 minutes after the survey had read the same metadata, and it ran at cold speed. The ARC (2 to 6 GB of 16 GB RAM) did not keep the pool's metadata.

## Shape of the data

| | jeremy (pool + boot) | wilbur | milton (no generated tree) |
|---|---|---|---|
| Files / folders | 4.0M / 0.74M | 0.94M / 0.17M | 0.69M / 0.18M |
| Files per folder | 5.4 | 5.6 | 3.8 |
| Max depth (most common) | 28 (7) | 26 (4) | 18 (3) |
| Largest folder (entries) | 201k (boot drive), 30.7k (pool) | 9.6k | 45.7k (NTFS) |
| Folders with 1024 or more entries | 137 | 66 | 47 |
| Mean name length | 33.5 B | 21.8 B | 32.2 B |
| Files at least 1 MiB | 18% of files, 98.9% of bytes | 20%, 99.2% | 7%, 98.4% |
| Files under 64 KiB | 74% of files, 0.12% of bytes | 68%, 0.06% | 80%, 0.21% |
| Distinct extensions (bucketed) | 284 | 283 | 228 |
| Top extensions by bytes | mp4 3.5 TB, mkv 2.6 TB, zip, mp3, jpg, cr2 | mkv, mp4, cr2 | mkv, mp4, mp3 |
| Files modified in the last 1 / 7 / 30 days | 3.3k / 15k / 84k | 18k / 20k / 24k | 0 / 0.6k / 1.1k |

- Bytes are video and photos. The file count is source trees, system files and photo thumbnails. jeremy's pool holds about 140k entries per TB, 17× fewer than the 50M-files-in-20-TB target assumes (2.5M per TB).
- The same dataset is mounted at two paths on wilbur (`/wilbur/dan` and `/home/daniel/dan`). milton has 2697 mount entries, mostly impermanence bind mounts, and its admin passed two roots twice. A bind mount's source shows as `dataset[/subpath]`, which broke `zfs diff` in `root.sh` for one root.
- milton's backup datasets have the same file counts as their wilbur sources, which makes them real test data for mapping replicas (MP8).

For 04: the scanner identifies filesystems by device or dataset, not by path, and resolves bind mounts. The UI must handle folders with 10^5 children and trees 28 levels deep.

## Walk speed

Rust walker (`local/walk`), entries per second. Cold means right after dropping caches.

| What | 1 thread | 4 threads | 16 threads |
|---|---|---|---|
| jeremy pool, cold, 1.57M entries (HDD) | 2560 s (614/s) | 1230 s | 554 s (2.8k/s) |
| jeremy pool, warm | (evicted, see caveats) | 14 s | 4 s (416k/s) |
| `jeremy/user1`, cold, 569k entries | 472 s | 159 s | 76 s (7.5k/s) |
| `jeremy/sys/immich`, cold, 188k entries in 58k folders | 1294 s | 764 s | 320 s (590/s) |
| `wilbur/.../old_systems`, cold, 366k entries | 337 s | 115 s | 39 s (9.4k/s) |
| jeremy boot SSD (ext4), cold, 3.2M entries | 76 s | 21 s | 7.8 s (409k/s) |
| milton NVMe (ext4), cold, 6.8M entries | 74 s | 18 s | 5.9 s |
| Python survey (`collect.py`, 1 thread, jeremy, partly cached) | 1.8k/s, 43 min for the host | | |

- Cold walks on HDD pools are I/O bound and gain 3 to 9× from 16 threads (2.7× on `user3` to 8.6× on `old_systems`). On SSD, cold at 16 threads is as fast as warm.
- Cost goes with folders more than files: immich's thumbnail tree (2.2 files per folder) took 58% of jeremy's cold time for 12% of its entries.
- First top-level total: every walk finished its first top-level folder by the first publish (1 to 2 s), but those are small folders. On a parallel cold walk, byte totals pass half the final value early (immich 92% at 41 s of 320 s; `user1` 35% at 10 s of 76 s). A 1-thread depth-first walk shows almost nothing for minutes (`jeremy/daniel` 4% of bytes after 336 s of 538 s).
- `zfs list` reads every dataset's `referenced`, `used` and `logicalreferenced` in 25 to 250 ms with no root. The walked totals match them (`user1` walked 2071.0 GB logical against `logicalreferenced` 2074.5 GB, and 1992 GB on disk against `referenced` 1993 GB).

For 04: walk with many threads (16 is a good default for HDD pools). Show dataset totals from `zfs list` at once, then fill in folders. Plan for a full rescan of a large HDD pool to take minutes to tens of minutes cold, and don't count on the ARC to keep it warm.

## Index size

Measured by `collect.py` on real names (jeremy, 4.78M entries including the boot drive).

| Encoding | jeremy | Per entry | At 50M entries |
|---|---|---|---|
| Naive TSV, full path + size + blocks + mtime | 466 MB | 97 B | 4.9 GB |
| Per file: name, parent id, size, blocks, mtime as varints | 199 MB | 41.6 B | 2.1 GB |
| Same, zlib -6 | 99 MB | 20.6 B | 1.0 GB |
| Per folder only: totals plus per-extension counts and bytes | 14.1 MB (6.8 MB zlib) | 3.5 B per file | 175 MB |

- Real names (33.5 B mean on jeremy, 21.8 B on wilbur) make a per-file record about 2.4× larger than on the generated tree. Per file is about name length + 8 B.
- The hosts' real per-file index is 34 to 199 MB raw. In memory, an estimate (not measured) of 60 to 80 B per entry for a compact layout gives about 0.4 GB for jeremy and 3 to 4 GB at 50M entries.

For 04: a per-file index with names stored once per folder (parent id, varints) is small enough at real scale and fits in memory. Compressed, it is portable (A1) even at the 50M target. Per-folder aggregates are an order of magnitude smaller if a portable index ever needs to drop files.

## Which size

- Logical size and space used come from the same `lstat` (`st_size`, `st_blocks`), so both are free per file. `du` and `du --apparent-size` add nothing.
- Compression barely matters on the data pools (compressratio 1.00 to 1.05). It matters on system and home data (`rpool` up to 2.1). jeremy has 264k files with less disk than size.
- Hardlinks are rare on the zfs pools (44 linked entries on jeremy, 10 on wilbur). milton's NTFS partition has 406k linked entries (Windows component store), so counting per link would add 18.5 GB there.
- Snapshots: `usedbysnapshots` holds 5.0 TB of `jeremy/user1`'s 7.0 TB (deleted data still held). The sum of that dataset's 80 per-snapshot `used` values is about 0, because space shared by two or more snapshots is unique to none of them. Listing all snapshots took 1.3 s (1518 snapshots), 6.2 s (3440) and 24 s (5866).
- Unmounted datasets (wilbur's 7.3 TB `mirror_abrums`) and unreadable folders still show in `zfs list`.

For 04: record logical and on-disk size per file (free) and count hardlinks once per inode. Take per-dataset `referenced`, `usedbysnapshots` and `written` from `zfs list`. Don't show per-snapshot `used` as "what snapshots hold", because it misleads.

## Change detection

- `zfs diff` (root or `zfs allow diff`) between the two newest snapshots: median 18 ms, max 1.8 s (34 changes). Newest snapshot vs live: median 3.4 s, max 6.2 s, even with no changes, on the HDD pools (30 to 200 ms on wilbur's SSD `rpool`). Output is one line per changed path with type (`M + - R`) and file type, enough to rescan only changed folders.
- Only small change sets were seen (snapshot gaps of minutes to hours, at most 34 changes). Diff time for a large change set is not measured.
- Without root, `zfs list -o written,usedbysnapshots,referenced` (part of the 25 to 250 ms list) shows per dataset how much changed since the last snapshot. A mass deletion shows as `referenced` falling while `usedbysnapshots` rises.
- Changes are rare: on jeremy, 0.4% of files changed in a week. Without zfs, the fallback is a full mtime walk (cold cost as above), because a folder's mtime only reflects its direct children.

For 04: H3 (mass change) can use per-dataset `written` and `referenced` deltas with no root. R9 (fast rescan) can use `zfs diff` paths where the admin grants `zfs allow diff`, and fall back to a full walk otherwise. SC8 becomes feasible for slice 1 at dataset granularity.

## Live browsing while scanning

- On the real trees, a publish every second (clone the folder table and roll up totals) took 0.1 to 16 ms mean, 30 ms max, on folder tables up to 702k rows. Cold walks are I/O bound, so this cost doesn't show in the walk time. The local estimate (5 to 10% at 1 publish per second for 5M folders, warm) is the worst case.
- Partial totals are lower bounds. With many threads, the work queue spreads over the tree, so byte totals approach their final value long before file counts do (see Walk speed).

For 04: publish about once a second with a full rollup. An incremental rollup is only needed past a few million folders. Mark totals as partial until each folder's subtree is done.

## Caches (`CACHEDIR.TAG`)

| | Cache folders | Files inside | Bytes inside |
|---|---|---|---|
| jeremy | 12 (6 on the boot drive) | 240k (6% of all files) | 6.1 GB (0.05%) |
| wilbur | 10 | 7.0k | 1.6 GB |
| milton (NTFS) | 4 | 10.5k | 1.1 GB |

For 04: caches matter for file counts on system and home disks, not for bytes on data pools. Hiding them (UI5) declutters more than it frees.

## Permissions (no root)

- Unreadable folders: 813 on jeremy (280 in `user1`, 378 in `daniel`, 153 on the boot drive), 847 on wilbur (797 in `/bulk`). Some whole roots are unreadable (`/boot`, service datasets such as kopia, syncthing, firefly-iii). One wilbur service folder returned ELOOP 61 times.
- The bytes they hide are small: `user1` walked 0.17% short of `logicalreferenced`.
- Only cold-cache timing and `zfs diff` needed root.

For 04: G5 holds. Report "unreadable ≈ `referenced` − walked" per dataset, so hidden space shows without root.

## Scale targets (from 02)

| Target | Naive approach | With the findings above |
|---|---|---|
| About 20 TB and 50M files in one pool | Not met: 1-thread cold walk at 614 entries/s is 22 h for 50M | At risk: 16 threads cold is 1.5 to 5 h for 50M on HDD. Met at measured scale: jeremy's 11 TB pool (1.57M entries) takes 9 min cold, 4 s warm. Real pools hold about 17× fewer entries per TB than the target. |
| First top-level totals within about a minute | Not met: a 1-thread depth-first walk shows a few percent of bytes after 5 min | Met: `zfs list` gives every dataset total in under 0.3 s. Parallel walks reach most bytes per dataset within a minute, but a large dataset's tree is complete only after its whole walk (up to 5 min cold). |
| Index small enough to copy to a laptop | At risk: naive TSV 4.9 GB at 50M | Met: 1.0 GB compressed per-file at 50M (99 MB for jeremy), 175 MB per-folder only |

## Follow-ups

- `zfs diff` time for a large change set (thousands to millions of changes), and whether `zfs allow diff` is acceptable to the admin.
- What snapshots hold in a form an admin can act on (`zfs destroy -nv` ranges, `written@`), not measured.
- In-memory index size, estimated but not measured.
- A Python threaded walk on a cold HDD pool was not run. Results here are for the Rust walker.
