#!/usr/bin/env bash
# dewey-stat scan spike, run 1: non-root, read-only. Usage: ./run.sh ROOT [ROOT...]
# Writes spike-<host>-<time>.log (walk timings) and .json (collect.py survey) in the current folder.
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
out="$PWD/spike-$(hostname)-$(date +%Y%m%d-%H%M)"
walk="$here/walk"
rustc --edition 2021 -O -o "$walk" "$here/../local/walk/src/main.rs"  # std only, no downloads

arc() { grep -E '^(size|metadata_size|arc_meta_used) ' /proc/spl/kstat/zfs/arcstats 2>/dev/null | awk '{printf "%s=%s ", $1, $3}'; echo; }
log() { echo "$*" >> "$out.log"; }

log "start $(date '+%F %T') cpus=$(nproc) arc: $(arc)"
for root; do  # first pass: parallel, with whatever is cached already
  log "== first $root threads=8"; "$walk" "$root" 8 1000 >> "$out.log"; log "arc: $(arc)"
done
python3 "$here/collect.py" "$out.json" "$@"  # second pass: data shape and sizes
for root; do  # warm passes
  for t in 1 4 16; do log "== warm $root threads=$t"; "$walk" "$root" "$t" 1000 >> "$out.log"; done
done
log "end $(date '+%F %T') arc: $(arc)"
echo "done: $out.log $out.json"
