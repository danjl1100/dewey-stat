# Scan spike: host data collection

Two runs. Run 1 needs no root. Run 2 is optional and needs root, so it is a separate script with its root steps kept minimal.

Everything here only reads. The logs hold counts, sizes, timings, zfs dataset names, mountpoints and device names. They hold no file or folder names below the roots you pass.

## Files to audit

| File | What it does |
|---|---|
| `run.sh` | Run 1. Builds `walk`, then walks each root: one parallel pass, one survey pass (`collect.py`), and warm passes at 1, 4 and 16 threads. |
| `collect.py` | Survey pass, Python stdlib only. Counts, size and depth histograms, extensions (bucketed), hardlinks, `CACHEDIR.TAG` caches, and index sizes measured in memory. Also read-only `zpool list`, `zfs list` (snapshots aggregated per dataset, names dropped) and `findmnt -v`. |
| `../local/walk/src/main.rs` | Parallel walker, Rust std only, built with plain `rustc`. Prints totals and timings only. |
| `root.sh` | Run 2 (optional, root). Drops caches before each cold walk (walks run as your user via `runuser`). Runs `zfs diff` and keeps only change-type counts. |

The only files written are the logs (in the current folder) and the `walk` binary (next to `run.sh`). `collect.py` reads file contents only for `CACHEDIR.TAG` files (the first 43 bytes).

## Run 1 (normal user)

```sh
nix shell nixpkgs#python3 nixpkgs#rustc nixpkgs#gcc
zfs list -Hp -o mountpoint,mounted -r <pool> | awk '$2=="yes" {print $1}'   # roots to pass
./run.sh <mountpoint> [<mountpoint>...]
```

- Pass every mounted dataset mountpoint you want counted. Each walk stays on one filesystem and stops at nested mounts, so nothing is counted twice.
- Leave out `/nix/store` and other rebuildable data. Boot-drive partitions are welcome but optional.
- Time: roughly 10 µs per file once cached, so a few minutes per 20M files. The first, uncached pass can take much longer on spinning disks.
- Output: `spike-<host>-<time>.log` and `.json`. Read them before sending.

Most useful hosts, in order: `jeremy` (~15 TB), `wilbur` (`wilbur` and readable `rpool` datasets), `milton`. One large pool is enough to close the spike.

## Run 2 (root, optional)

After run 1, on the same host:

```sh
sudo ./root.sh <your-user> <mountpoint> [<mountpoint>...]
```

- Before each cold walk, it runs `sync; echo 3 > /proc/sys/vm/drop_caches`. Other services on the host slow down briefly while caches refill. It logs ARC size before and after, to show how much of the ARC was actually dropped.
- `zfs diff -HF` for each root's dataset: the two newest snapshots, then the newest snapshot vs. live. Only the change type and file type columns are kept. Each diff has a 1 hour limit.
- Output: `spike-root-<host>-<time>.log`.
