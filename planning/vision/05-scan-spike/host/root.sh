#!/usr/bin/env bash
# dewey-stat scan spike, run 2: needs root. Usage: sudo ./root.sh USER ROOT [ROOT...]
# Root is used only to drop caches and to run `zfs diff`. Walks run as USER.
# Run ./run.sh first (it builds ./walk). Dropping caches briefly slows other services.
set -euo pipefail
user=$1; shift
here=$(cd "$(dirname "$0")" && pwd)
out="$PWD/spike-root-$(hostname)-$(date +%Y%m%d-%H%M).log"

arc() { grep -E '^(size|metadata_size|arc_meta_used) ' /proc/spl/kstat/zfs/arcstats 2>/dev/null | awk '{printf "%s=%s ", $1, $3}'; echo; }
log() { echo "$*" >> "$out"; }

for root; do  # cold walks
  for t in 1 4 16; do
    log "arc before drop: $(arc)"; sync; echo 3 > /proc/sys/vm/drop_caches; log "arc after drop: $(arc)"
    log "== cold $root threads=$t"; runuser -u "$user" -- "$here/walk" "$root" "$t" 1000 >> "$out"
  done
done

# zfs diff for the dataset mounted at each ROOT: two newest snapshots, then newest vs live.
# Prints change type counts (M + - R, file type) and timing. Paths are cut off, snapshot names not printed.
for root; do
  ds=$(findmnt -rn -t zfs -o SOURCE --mountpoint "$root") || continue
  mapfile -t snaps < <(zfs list -Hp -t snapshot -d 1 -s creation -o name "$ds" | tail -2)
  [ "${#snaps[@]}" -eq 2 ] || { log "== diff $ds: fewer than 2 snapshots"; continue; }
  t0=$(zfs get -Hp -o value creation "${snaps[0]}")
  t1=$(zfs get -Hp -o value creation "${snaps[1]}")
  for kind in two-newest newest-vs-live; do
    if [ "$kind" = two-newest ]; then a=${snaps[0]} b=${snaps[1]} gap=$((t1 - t0))
    else a=${snaps[1]} b=$ds gap=$(($(date +%s) - t1)); fi
    start=$(date +%s%N)
    counts=$(timeout 3600 zfs diff -HF "$a" "$b" | cut -f1,2 | sort | uniq -c | tr -s ' \n\t' ' ')
    log "== diff $ds $kind gap_s=$gap elapsed_ms=$((($(date +%s%N) - start) / 1000000)) counts: $counts"
  done
done
echo "done: $out"
