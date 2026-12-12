#!/usr/bin/env python3
"""dewey-stat scan spike: read-only metadata survey. Python 3.9+, stdlib only.

Usage: python3 collect.py OUT.log ROOT [ROOT...]

ROOTs are mountpoints. Each walk stays on its root's filesystem.
Read-only: only open() for reading CACHEDIR.TAG, and OUT.log is the only file written.
Privacy: the log holds counts, sizes, timings, dataset/mountpoint names and
aggregated file extensions. It holds no file or folder names below a ROOT:
- extensions: lowercased, longer than 8 chars or not [a-z0-9] are bucketed,
  and any seen on fewer than 10 files goes to "<rare>"
- errors are counted by errno name; messages (which contain paths) are dropped
- encoded index sizes are measured in memory and only the byte counts are kept
"""
import json
import os
import re
import subprocess
import sys
import time
import zlib
from collections import Counter, defaultdict

TAG = b"Signature: 8a477f597d28d172789f06886806bc55"
EXT_OK = re.compile(r"[a-z0-9]{1,8}")
NOW = time.time()
AGES = [("1d", 86400), ("7d", 7 * 86400), ("30d", 30 * 86400), ("365d", 365 * 86400)]


def log(out, key, value):
    out.write(json.dumps({key: value}) + "\n")
    out.flush()


def cmd(args):
    """Run a read-only command. Returns (seconds, stdout lines), or the error name."""
    t0 = time.monotonic()
    try:
        r = subprocess.run(args, capture_output=True, text=True, timeout=600)
    except (OSError, subprocess.TimeoutExpired) as e:
        return type(e).__name__
    return [round(time.monotonic() - t0, 3), r.returncode, r.stdout.splitlines()]


def arc():
    try:
        with open("/proc/spl/kstat/zfs/arcstats") as f:
            rows = (line.split() for line in f)
            keep = {"size", "c_max", "metadata_size", "arc_meta_used", "dnode_size"}
            return {r[0]: int(r[2]) for r in rows if len(r) == 3 and r[0] in keep}
    except OSError:
        return None


def snapshots():
    """Per dataset: snapshot count, sum of used, sum of written, newest age (s). No snapshot names."""
    res = cmd(["zfs", "list", "-Hp", "-t", "snapshot", "-o", "name,used,written,creation"])
    if not isinstance(res, list):
        return res
    agg = defaultdict(lambda: [0, 0, 0, None])
    for line in res[2]:
        name, used, written, created = line.split("\t")
        a = agg[name.split("@")[0]]
        a[0] += 1
        a[1] += int(used)
        a[2] += int(written)
        age = int(NOW - int(created))
        a[3] = age if a[3] is None else min(a[3], age)
    return {"seconds": res[0], "datasets": agg}


def varint(n):
    out = bytearray()
    while n > 0x7F:
        out.append(n & 0x7F | 0x80)
        n >>= 7
    out.append(n)
    return out


class Enc:
    """Byte count of a stream, raw and zlib-compressed. Compression time is kept apart from the walk."""

    def __init__(self):
        self.z, self.buf, self.raw, self.comp, self.secs = zlib.compressobj(6), bytearray(), 0, 0, 0.0

    def add(self, b):
        self.buf += b
        if len(self.buf) > 1 << 20:
            self.flush(False)

    def flush(self, final=True):
        t0 = time.monotonic()
        self.raw += len(self.buf)
        self.comp += len(self.z.compress(bytes(self.buf)))
        if final:
            self.comp += len(self.z.flush())
        self.buf.clear()
        self.secs += time.monotonic() - t0

    def result(self):
        return {"raw": self.raw, "zlib6": self.comp, "zlib_s": round(self.secs, 1)}


def ext_of(name):
    i = name.rfind(".")
    return name[i + 1:].lower() if i > 0 else "<none>"


def walk(root):
    dev = os.lstat(root).st_dev
    c = Counter()
    errors = Counter()
    depth_dirs, entries_hist, size_hist, size_hist_bytes = Counter(), Counter(), Counter(), Counter()
    ext = defaultdict(lambda: [0, 0, 0])  # count, bytes, disk bytes
    age = Counter()
    links = set()
    biggest = []  # entries per folder, largest 20
    top = defaultdict(lambda: [0, 0])  # top-level child index -> files, bytes (no names)
    per_file, per_dir_agg = Enc(), Enc()
    ext_ids = {}
    progress = []
    t0 = last = time.monotonic()
    stack = [(root, 0, False, 0, b"", -1)]  # path, depth, in_cache, parent id, name, top index
    dir_id = 0
    while stack:
        path, depth, in_cache, parent, dname, tix = stack.pop()
        my_id, dir_id = dir_id, dir_id + 1
        c["dirs"] += 1
        depth_dirs[depth] += 1
        try:
            with os.scandir(path) as it:
                entries = list(it)
        except OSError as e:
            errors["scandir_" + (os.strerror(e.errno) if e.errno else type(e).__name__)] += 1
            continue
        n = len(entries)
        entries_hist[n.bit_length()] += 1
        biggest = sorted(biggest + [n])[-20:]
        rel_len = len(os.fsencode(path)) - len(os.fsencode(root))
        per_file.add(b"\1" + varint(parent) + dname + b"\0")
        if any(e.name == "CACHEDIR.TAG" for e in entries) and not in_cache:
            try:
                with open(os.path.join(path, "CACHEDIR.TAG"), "rb") as f:
                    if f.read(len(TAG)) == TAG:
                        in_cache = True
                        c["cache_dirs"] += 1
            except OSError:
                errors["cachetag_read"] += 1
        dir_files = dir_bytes = dir_disk = 0
        dir_ext = defaultdict(lambda: [0, 0])
        for i, e in enumerate(entries):
            try:
                st = e.stat(follow_symlinks=False)
            except OSError as err:
                errors["stat_" + (os.strerror(err.errno) if err.errno else type(err).__name__)] += 1
                continue
            nb = os.fsencode(e.name)
            c["name_bytes"] += len(nb)
            c["path_bytes"] += rel_len + 1 + len(nb)
            c["max_name_bytes"] = max(c["max_name_bytes"], len(nb))
            if e.is_dir(follow_symlinks=False):
                if st.st_dev != dev:
                    c["other_fs_dirs"] += 1
                else:
                    stack.append((e.path, depth + 1, in_cache, my_id, nb, i if depth == 0 else tix))
                continue
            if e.is_symlink():
                c["symlinks"] += 1
                continue
            if not e.is_file(follow_symlinks=False):
                c["other"] += 1
                continue
            size, disk = st.st_size, st.st_blocks * 512
            c["files"] += 1
            if st.st_nlink > 1:
                c["linked_entries"] += 1
                c["linked_bytes_per_link"] += size
                if (st.st_dev, st.st_ino) in links:
                    c["linked_repeat_entries"] += 1
                    c["linked_repeat_bytes"] += size
                    c["linked_repeat_disk"] += disk
                links.add((st.st_dev, st.st_ino))
            c["bytes"] += size
            c["disk"] += disk
            if disk < size:
                c["disk_lt_size_files"] += 1
            if in_cache:
                c["cache_files"] += 1
                c["cache_bytes"] += size
                c["cache_disk"] += disk
            size_hist[size.bit_length()] += 1
            size_hist_bytes[size.bit_length()] += size
            x = ext_of(e.name)
            ext[x][0] += 1
            ext[x][1] += size
            ext[x][2] += disk
            dir_ext[x][0] += 1
            dir_ext[x][1] += size
            dir_files, dir_bytes, dir_disk = dir_files + 1, dir_bytes + size, dir_disk + disk
            mt = int(st.st_mtime)
            for label, secs in AGES:
                if NOW - mt < secs:
                    age[label] += 1
                    age[label + "_bytes"] += size
                    break
            c["mtime_future"] += mt > NOW
            per_file.add(nb + b"\0" + varint(size) + varint(st.st_blocks) + varint(max(mt, 0)))
            c["naive_tsv_bytes"] += rel_len + len(nb) + len(f"\t{size}\t{st.st_blocks}\t{mt}\n") + 1
            if tix >= 0 or depth == 0:
                t = top[i if depth == 0 else tix]
                t[0] += 1
                t[1] += size
        rec = dname + b"\0" + varint(dir_files) + varint(dir_bytes) + varint(dir_disk)
        for x, (cnt, b) in dir_ext.items():
            rec += varint(ext_ids.setdefault(x, len(ext_ids))) + varint(cnt) + varint(b)
        per_dir_agg.add(rec)
        now = time.monotonic()
        if now - last >= 30:
            last = now
            progress.append([round(now - t0), c["files"] + c["dirs"], c["bytes"]])
            print(f"  {now - t0:.0f}s {c['files'] + c['dirs']} entries", file=sys.stderr)
    per_file.flush()
    per_dir_agg.flush()
    secs = time.monotonic() - t0
    walk_secs = secs - per_file.secs - per_dir_agg.secs
    return {
        "walk_s_total": round(secs, 1),
        "walk_s_excl_encode": round(walk_secs, 1),
        "entries_per_s": round((c["files"] + c["dirs"]) / max(walk_secs, 1e-9)),
        "counts": c,
        "errors": errors,
        "unique_linked_inodes": len(links),
        "depth_dirs": dict(sorted(depth_dirs.items())),
        "entries_per_dir_log2": dict(sorted(entries_hist.items())),
        "largest_dirs_entries": biggest,
        "file_size_log2_count": dict(sorted(size_hist.items())),
        "file_size_log2_bytes": dict(sorted(size_hist_bytes.items())),
        "mtime_age": age,
        "top_level_children_files_bytes": sorted(top.values(), key=lambda v: -v[1]),
        "ext": bucket_ext(ext),
        "encodings": {"per_file": per_file.result(), "per_dir_agg_with_ext": per_dir_agg.result(),
                      "distinct_exts_in_agg": len(ext_ids)},
        "progress_s_entries_bytes": progress,
    }


def bucket_ext(ext):
    out = defaultdict(lambda: [0, 0, 0])
    for x, v in ext.items():
        key = x if x == "<none>" or EXT_OK.fullmatch(x) else ("<long>" if len(x) > 8 else "<odd>")
        for i in range(3):
            out[key][i] += v[i]
    rare = [x for x, v in out.items() if v[0] < 10 and not x.startswith("<")]
    for x in rare:
        v = out.pop(x)
        for i in range(3):
            out["<rare>"][i] += v[i]
    return {"distinct_after_bucketing": len(out),
            "count_bytes_disk": dict(sorted(out.items(), key=lambda kv: -kv[1][1])[:100])}


def main():
    out_path, roots = sys.argv[1], sys.argv[2:]
    with open(out_path, "x") as out:
        log(out, "env", {"python": sys.version.split()[0], "cpus": os.cpu_count(),
                         "kernel": os.uname().release, "start": time.strftime("%F %T")})
        log(out, "mem_total_kb", cmd(["grep", "MemTotal", "/proc/meminfo"]))
        log(out, "zpool_list", cmd(["zpool", "list", "-Hp", "-o", "name,size,alloc,free,dedupratio"]))
        log(out, "zfs_list", cmd(["zfs", "list", "-Hp", "-t", "filesystem", "-o",
                                  "name,mountpoint,mounted,used,logicalused,referenced,logicalreferenced,"
                                  "usedbysnapshots,usedbychildren,compressratio,recordsize,compression,written"]))
        log(out, "snapshots", snapshots())
        log(out, "mounts", cmd(["findmnt", "-rnv", "-t", "zfs,ext4,xfs,btrfs,vfat,ext3,f2fs",
                                "-o", "TARGET,FSTYPE,SOURCE"]))
        for root in roots:
            print(f"walking {root}", file=sys.stderr)
            vfs = os.statvfs(root)
            log(out, "root", {"root": root, "fs_used_bytes": (vfs.f_blocks - vfs.f_bfree) * vfs.f_frsize,
                              "fs_inodes_used": vfs.f_files - vfs.f_ffree, "arc_before": arc()})
            log(out, "walk", walk(root))
            log(out, "arc_after", arc())
        log(out, "end", time.strftime("%F %T"))


if __name__ == "__main__":
    main()
