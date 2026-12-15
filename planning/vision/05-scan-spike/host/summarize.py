#!/usr/bin/env python3
"""Condense the raw host results (spike-*.log/.json, kept out of git) into summary.txt.

Usage: python3 summarize.py > summary.txt   (run in host/)
Roots that are the same filesystem under two paths (same used bytes, inodes, files, dirs)
are counted once in the survey totals.
"""
import collections
import glob
import json
import re

C = collections.Counter
SKIP_SURVEY = {"milton": ("/persist-home",)}  # holds the spike's generated tree, see results.md


def gb(x):
    return f"{int(x) / 1e9:.0f}"


def records(path):
    for line in open(path):
        yield next(iter(json.loads(line).items()))


def host_info(path):
    snaps, zl = {}, []
    for k, v in records(path):
        if k == "env":
            print(f"cpus={v['cpus']} kernel={v['kernel']} python={v['python']}")
        elif k == "mem_total_kb":
            print(v[2][0].replace("  ", ""))
        elif k == "zpool_list":
            for line in v[2]:
                p = line.split("\t")
                print(f"zpool {p[0]} size={gb(p[1])}G alloc={gb(p[2])}G")
        elif k == "zfs_list":
            print(f"zfs list filesystems: {len(v[2])} in {v[0]}s")
            zl = v[2]
        elif k == "snapshots":
            ds = v["datasets"]
            print(f"zfs list snapshots: {sum(a[0] for a in ds.values())} in {v['seconds']}s;"
                  f" sum of per-snapshot used={sum(a[1] for a in ds.values()) / 1e9:.0f}G")
            snaps = ds
        elif k == "mounts":
            print(f"findmnt entries: {len(v[2])}")
    print("datasets >= 5G (GB): name mounted used logicalused referenced usedbysnapshots"
          " compressratio compression | snapshots sum_snap_used newest_age_h")
    for line in zl:
        p = line.split("\t")
        if int(p[3]) < 5e9:
            continue
        s = snaps.get(p[0], [0, 0, 0, 0])
        print(f"  {p[0]} {'yes' if p[2] == 'yes' else 'no'} {gb(p[3])} {gb(p[4])} {gb(p[5])} {gb(p[7])}"
              f" {p[9]} {p[11]} | {s[0]} {s[1] / 1e9:.1f} {(s[3] or 0) / 3600:.1f}")


def survey(path, skip):
    seen, tot, err, depth, eh, sh, shb, age, enc = set(), C(), C(), C(), C(), C(), C(), C(), C()
    ext = collections.defaultdict(lambda: [0, 0, 0])
    largest, walk_s, max_name, root, big = [], 0.0, 0, None, []
    for k, v in records(path):
        if k == "root":
            root = v
        if k != "walk":
            continue
        c = v["counts"]
        key = (root["fs_used_bytes"], root["fs_inodes_used"], c.get("files", 0), c.get("dirs", 0))
        if key in seen or root["root"] in skip:
            continue
        seen.add(key)
        max_name = max(max_name, c.pop("max_name_bytes", 0))
        tot.update(c)
        err.update(v["errors"])
        depth.update({int(a): b for a, b in v["depth_dirs"].items()})
        eh.update({int(a): b for a, b in v["entries_per_dir_log2"].items()})
        sh.update({int(a): b for a, b in v["file_size_log2_count"].items()})
        shb.update({int(a): b for a, b in v["file_size_log2_bytes"].items()})
        age.update(v["mtime_age"])
        largest = sorted(largest + v["largest_dirs_entries"])[-10:]
        for x, (n, b, d) in v["ext"]["count_bytes_disk"].items():
            e = ext[x]
            e[0], e[1], e[2] = e[0] + n, e[1] + b, e[2] + d
        e = v["encodings"]
        enc["pf_raw"] += e["per_file"]["raw"]
        enc["pf_z"] += e["per_file"]["zlib6"]
        enc["pd_raw"] += e["per_dir_agg_with_ext"]["raw"]
        enc["pd_z"] += e["per_dir_agg_with_ext"]["zlib6"]
        walk_s += v["walk_s_excl_encode"]
        n = c.get("files", 0) + c.get("dirs", 0)
        if n >= 50000:
            top = [[f, round(b / 1e9)] for f, b in v["top_level_children_files_bytes"][:3]]
            big.append(f"  {root['root']}: entries={n} python_entries_per_s={v['entries_per_s']}"
                       f" max_depth={max(map(int, v['depth_dirs']))} largest_dir={v['largest_dirs_entries'][-1]}"
                       f" top3_children[files,GB]={top}"
                       f" errors={dict(v['errors'])} cache_dirs={c.get('cache_dirs', 0)}"
                       f" cache_files={c.get('cache_files', 0)} cache_GB={c.get('cache_bytes', 0) / 1e9:.2f}")
    f, d = tot["files"], tot["dirs"]
    n = f + d + tot["symlinks"] + tot["other"]
    print(f"survey over {len(seen)} distinct roots" + (f", excluding {', '.join(skip)}" if skip else ""))
    print(f"  files={f} dirs={d} symlinks={tot['symlinks']} other={tot['other']} entries={n} files_per_dir={f / d:.1f}")
    print(f"  logical={tot['bytes'] / 1e12:.2f}TB on_disk={tot['disk'] / 1e12:.2f}TB"
          f" files_with_disk<size={tot['disk_lt_size_files']} mtime_in_future={tot['mtime_future']}")
    print(f"  name_mean={tot['name_bytes'] / n:.1f}B path_mean={tot['path_bytes'] / n:.1f}B name_max={max_name}B")
    print(f"  hardlinked_entries={tot['linked_entries']} repeat_links={tot['linked_repeat_entries']}"
          f" repeat_bytes={tot['linked_repeat_bytes'] / 1e9:.2f}GB")
    print(f"  CACHEDIR.TAG dirs={tot['cache_dirs']} files={tot['cache_files']}"
          f" logical={tot['cache_bytes'] / 1e9:.2f}GB disk={tot['cache_disk'] / 1e9:.2f}GB")
    print(f"  errors={dict(err)}")
    print(f"  index: naive_tsv={tot['naive_tsv_bytes'] / 1e6:.0f}MB ({tot['naive_tsv_bytes'] / n:.0f}B/entry)"
          f" per_file_varint={enc['pf_raw'] / 1e6:.0f}MB ({enc['pf_raw'] / n:.1f}B/entry)"
          f" zlib={enc['pf_z'] / 1e6:.0f}MB ({enc['pf_z'] / n:.1f}B/entry)"
          f" per_dir_agg={enc['pd_raw'] / 1e6:.1f}MB zlib={enc['pd_z'] / 1e6:.1f}MB ({enc['pd_raw'] / f:.2f}B/file)")
    print(f"  python survey walk={walk_s:.0f}s ({n / walk_s:.0f} entries/s)")
    print(f"  depth: max={max(depth)} mode={depth.most_common(1)[0][0]} dirs_at_depth>=10={sum(v for k, v in depth.items() if k >= 10)}")
    print(f"  entries_per_dir log2 histogram={dict(sorted(eh.items()))} largest={largest}")
    cum = 0
    for b in sorted(sh):
        cum += sh[b]
        if cum >= f / 2:
            print(f"  median file size < 2^{b} B")
            break
    big_n = sum(v for k, v in sh.items() if k >= 21)
    print(f"  files >=1MiB: {big_n} ({big_n / f * 100:.0f}% of files, {sum(v for k, v in shb.items() if k >= 21) / tot['bytes'] * 100:.1f}% of bytes);"
          f" files <64KiB: {sum(v for k, v in sh.items() if k <= 16) / f * 100:.0f}% of files,"
          f" {sum(v for k, v in shb.items() if k <= 16) / tot['bytes'] * 100:.2f}% of bytes")
    top = sorted(ext.items(), key=lambda kv: -kv[1][1])[:12]
    print(f"  ext by bytes [ext,GB,files]: {[[x, round(e[1] / 1e9), e[0]] for x, e in top]}")
    top = sorted(ext.items(), key=lambda kv: -kv[1][0])[:12]
    print(f"  ext by count [ext,files]: {[[x, e[0]] for x, e in top]} distinct_after_bucketing={len(ext)}")
    print(f"  mtime age bins (first match, files/GB): " + " ".join(
        f"<{a}:{age[a]}/{age[a + '_bytes'] / 1e9:.0f}" for a in ("1d", "7d", "30d", "365d")))
    for line in big:
        print(line)


def walks(path):
    rows = collections.OrderedDict()
    arc, cur = {}, None
    for line in open(path):
        m = re.match(r"arc (before|after) drop: size=(\d+)", line)
        if m:
            arc[m[1]] = int(m[2]) / 1e9
        m = re.match(r"== (first|warm|cold) (\S+) threads=(\d+)", line)
        if m:
            cur = (m[2], m[1] + m[3])
            continue
        if cur and line.startswith(("threads=", "  publishes=", "  seen_so_far")):
            kv = dict(x.split("=", 1) for x in line.split() if "=" in x)
            r = rows.setdefault(cur[0], collections.OrderedDict()).setdefault(cur[1], {})
            r.update(kv)
            if line.startswith("  seen_so_far"):
                r["seen"] = line.strip().partition(" ")[2]
            if line.startswith("threads=") and arc:
                r["arc"] = f"{arc.get('before', 0):.2f}>{arc.get('after', 0):.2f}G"
    print("root: entries files dirs logical_GB disk_GB errors max_entries hardlinked | pass=walk_s ...")
    for root, d in rows.items():
        a = next(iter(d.values()))
        n = int(a["files"]) + int(a["dirs"])
        if n < 1000:
            continue
        passes = " ".join(f"{k}={v['walk_s']}" + (f"[arc {v['arc']}]" if "arc" in v else "") for k, v in d.items())
        print(f"  {root}: {n} {a['files']} {a['dirs']} {gb(a['bytes'])} {int(a['blocks512']) * 512 / 1e9:.0f}"
              f" {a['errors']} {a['max_entries']} {a['linked_files']} | {passes}")
        for k, v in d.items():
            if float(v["walk_s"]) >= 30:
                print(f"    {k}: rollup_mean_ms={v['rollup_mean_ms']} clone_max_ms={v['clone_max_ms']}"
                      f" seen_so_far {v.get('seen', '')}")
    for line in open(path):
        if line.startswith(("start", "end")):
            print("  " + line.strip())


def diffs(paths):
    stats = collections.defaultdict(list)
    for path in paths:
        for line in open(path):
            m = re.match(r"== diff (\S+) (\S+) gap_s=(\d+) elapsed_ms=(\d+) counts:(.*)", line)
            if m:
                stats[m[2]].append((int(m[4]), int(m[3])))
                if m[5].strip():
                    print(f"  changes: {m[1]} {m[2]} gap_s={m[3]} elapsed_ms={m[4]} counts={m[5].strip()}")
            elif line.startswith("== diff"):
                print("  " + line.strip())
    for kind, v in stats.items():
        ms = sorted(e for e, _ in v)
        gaps = sorted(g for _, g in v)
        print(f"  {kind}: n={len(v)} elapsed_ms median={ms[len(ms) // 2]} max={ms[-1]}"
              f" gap_s median={gaps[len(gaps) // 2]} max={gaps[-1]}")


def main():
    for host in ("jeremy", "wilbur", "milton"):
        print(f"######## {host}")
        js = glob.glob(f"spike-{host}*.json")[0]
        host_info(js)
        survey(js, SKIP_SURVEY.get(host, ()))
        print("-- run 1 walks (Rust walker; first = whatever was cached, then collect.py, then warm)")
        walks(glob.glob(f"spike-{host}*.log")[0])
        print("-- run 2 cold walks (root.sh; ARC size before>after each drop)")
        walks(glob.glob(f"spike-root-{host}*.log")[0])
        print()
    print("######## zfs diff, all hosts (root.sh)")
    diffs(sorted(glob.glob("spike-root-*.log")))


if __name__ == "__main__":
    main()
