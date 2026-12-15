# Local results (generated tree)

Machine: 20 cores, 31 GB RAM, NVMe ext4. Warm cache only (no root to drop caches locally).
Tree: `gen_tree.py gen/big 5000000` → 5.0M files, 526k folders, max 60k entries in one folder, 6.2 TB logical (sparse), ~2 GB on disk, ~1% hardlinks, ~0.5% `CACHEDIR.TAG` folders. Generation: 64 s.

## Walk speed, warm (entries = files + folders)

| Walker | Threads | Time | Entries/s |
|---|---|---|---|
| Rust std, `walk/` | 1 | 5.5 s | 1.0M |
| Rust std | 2 | 2.85 s | 1.9M |
| Rust std | 4 | 1.5 s | 3.6M |
| Rust std | 8 | 0.82 s | 6.7M |
| Rust std | 16 | 0.60 s | 9.2M |
| Python `os.scandir` + lstat, `pywalk.py` | 1 | 11.6 s | 0.47M |
| Python, `pywalk_threads.py` | 2 / 4 / 8 | 16 / 20 / 25 s | slower (GIL contention) |
| `find -printf '%s\n'` | 1 | 2.3 s | 2.4M |
| `du -s` | 1 | 5.9 s | 0.94M |

Two repeats agreed within 2%. An earlier sweep was disturbed by an unrelated file copy and is discarded.

- Warm walks scale almost linearly with threads up to 8. Cold-cache scaling depends on the disks and needs the host runs.
- The implementation changes warm single-thread speed by up to 5× (find vs Python). With a warm cache, the walk is CPU-bound.
- Python threads only slow down a warm walk. Whether they help a cold, I/O-bound walk is unknown.

## Publishing partial totals

`walk ROOT THREADS PUBLISH_MS`: every PUBLISH_MS the publisher clones the folder table (526k rows) under the lock and rolls totals up to the root.

| Publish every | 1 thread slowdown | 8 threads slowdown | Rollup | Lock held (max) |
|---|---|---|---|---|
| 1000 ms | 0% | ~3% | 4–14 ms | ≤13 ms |
| 100 ms | 2% | 5% | 3–5 ms mean | ≤16 ms |
| 20 ms | 7% | 18% | 2.5–3.5 ms | ≤6 ms |
| 5 ms | 19% | 37% | 2–3 ms | ≤5 ms |

- A full rollup costs about 8 ns per folder. At about 5M folders (50M files at 10 files per folder), that is about 50–100 ms, so publishing once a second costs about 5–10% with a naive full rollup. An incremental rollup (only changed ancestors) would remove most of that.
- With a depth-first walk, the root total grows linearly with time and only reaches the final value when the walk ends. Partial totals are lower bounds. Folders are complete early (the first top-level folder completed at the first publish), but a large top-level folder only completes near the end.

## Index size (from `host/collect.py` on the same tree)

5.53M entries (5.0M files, 526k folders). Generated names are short (mean 8 bytes) and repetitive, so the compressed sizes are optimistic; the host runs measure real names.

| Encoding | Raw | Raw per entry | zlib -6 |
|---|---|---|---|
| Naive TSV, full path + size + blocks + mtime per file | 396 MB | 72 B | not measured |
| Per file: name, parent folder id, size, blocks, mtime as varints | 93 MB | 17 B | 37.5 MB (6.8 B) |
| Per folder only: totals plus per-extension count and bytes | 7.5 MB | 1.4 B per file | 4.4 MB |

- Per-file cost is about name length + 9 bytes. Most of the naive cost comes from repeating parent paths.
- Survey overhead: `collect.py` walked at 124k entries/s (45 s), about 4× slower than a plain Python walk. Compression took 3.5 s more. Peak RSS was 81 MB.
