//! Throwaway parallel metadata walker (std only) for the 05 scan spike.
//!
//! Usage: walk ROOT THREADS PUBLISH_MS
//! - THREADS workers share one LIFO work queue (depth-first-ish).
//! - Every PUBLISH_MS (0 = never) a publisher locks the folder table, rolls
//!   totals up to the root, and notes when each top-level folder completes.
//!   This measures what publishing partial totals costs the walk.
//! - Stays on ROOT's filesystem. Counts errors, never prints paths.

use std::collections::HashSet;
use std::os::unix::fs::MetadataExt;
use std::path::PathBuf;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Condvar, Mutex};
use std::time::{Duration, Instant};

#[derive(Clone, Default)]
struct Dir {
    parent: u32,
    depth: u16,
    done: bool,
    files: u64,
    bytes: u64,
    blocks: u64,
}

#[derive(Default)]
struct Queue {
    jobs: Vec<(u32, PathBuf)>,
    busy: usize,
}

struct Shared {
    queue: Mutex<Queue>,
    cv: Condvar,
    dirs: Mutex<Vec<Dir>>,
    links: Mutex<HashSet<(u64, u64)>>,
    dev: u64,
}

#[derive(Default)]
struct Tally {
    errors: u64,
    other_fs: u64,
    linked_files: u64,
    linked_bytes_dup: u64,
    max_entries: u64,
}

fn worker(sh: &Shared) -> Tally {
    let mut t = Tally::default();
    loop {
        let (id, path) = {
            let mut q = sh.queue.lock().unwrap();
            loop {
                if let Some(job) = q.jobs.pop() {
                    q.busy += 1;
                    break job;
                }
                if q.busy == 0 {
                    sh.cv.notify_all();
                    return t;
                }
                q = sh.cv.wait(q).unwrap();
            }
        };
        let (mut files, mut bytes, mut blocks, mut entries) = (0, 0, 0, 0);
        let mut subdirs = vec![];
        match std::fs::read_dir(&path) {
            Err(_) => t.errors += 1,
            Ok(rd) => {
                for e in rd {
                    let Ok(e) = e else {
                        t.errors += 1;
                        continue;
                    };
                    entries += 1;
                    let Ok(m) = e.metadata() else {
                        t.errors += 1;
                        continue;
                    };
                    if m.is_dir() {
                        if m.dev() == sh.dev {
                            subdirs.push(e.path());
                        } else {
                            t.other_fs += 1;
                        }
                        continue;
                    }
                    if m.nlink() > 1 && m.is_file() {
                        t.linked_files += 1;
                        if !sh.links.lock().unwrap().insert((m.dev(), m.ino())) {
                            t.linked_bytes_dup += m.len();
                            continue; // count each inode once
                        }
                    }
                    files += 1;
                    bytes += m.len();
                    blocks += m.blocks();
                }
            }
        }
        t.max_entries = t.max_entries.max(entries);
        let mut new_jobs = vec![];
        {
            let mut dirs = sh.dirs.lock().unwrap();
            let depth = dirs[id as usize].depth + 1;
            for p in subdirs {
                new_jobs.push((dirs.len() as u32, p));
                dirs.push(Dir { parent: id, depth, ..Dir::default() });
            }
            let d = &mut dirs[id as usize];
            (d.files, d.bytes, d.blocks, d.done) = (files, bytes, blocks, true);
        }
        let mut q = sh.queue.lock().unwrap();
        q.jobs.extend(new_jobs);
        q.busy -= 1;
        sh.cv.notify_all();
    }
}

/// Roll totals up to the root. Children always have larger ids than parents.
/// Returns (root totals, ids of complete depth-1 folders, rollup time).
fn rollup(sh: &Shared) -> (Dir, Vec<u32>, Duration, Duration) {
    let t0 = Instant::now();
    let mut v = sh.dirs.lock().unwrap().clone();
    let locked = t0.elapsed();
    for i in (1..v.len()).rev() {
        let d = v[i].clone();
        let p = &mut v[d.parent as usize];
        p.files += d.files;
        p.bytes += d.bytes;
        p.blocks += d.blocks;
        p.done &= d.done;
    }
    let top = (1..v.len() as u32).filter(|&i| v[i as usize].depth == 1 && v[i as usize].done);
    let top = top.collect();
    (v[0].clone(), top, locked, t0.elapsed())
}

fn main() {
    let a: Vec<String> = std::env::args().collect();
    let root = PathBuf::from(&a[1]);
    let threads: usize = a[2].parse().unwrap();
    let publish_ms: u64 = a[3].parse().unwrap();
    let sh = Arc::new(Shared {
        queue: Mutex::new(Queue { jobs: vec![(0, root.clone())], busy: 0 }),
        cv: Condvar::new(),
        dirs: Mutex::new(vec![Dir::default()]),
        links: Mutex::new(HashSet::new()),
        dev: std::fs::metadata(&root).unwrap().dev(),
    });
    let start = Instant::now();
    let finished = Arc::new(AtomicBool::new(false));
    let publisher = (publish_ms > 0).then(|| {
        let (sh, finished) = (sh.clone(), finished.clone());
        std::thread::spawn(move || {
            let (mut n, mut lock_max, mut roll_sum, mut roll_max) = (0u32, Duration::ZERO, Duration::ZERO, Duration::ZERO);
            let mut seen = HashSet::new();
            let mut progress = vec![];
            let mut first_top = None;
            while !finished.load(Ordering::Relaxed) {
                std::thread::sleep(Duration::from_millis(publish_ms));
                let (tot, top, locked, took) = rollup(&sh);
                n += 1;
                lock_max = lock_max.max(locked);
                roll_sum += took;
                roll_max = roll_max.max(took);
                for id in top {
                    if seen.insert(id) && first_top.is_none() {
                        first_top = Some(start.elapsed());
                    }
                }
                progress.push((start.elapsed(), tot.files, tot.bytes));
            }
            (n, lock_max, roll_sum, roll_max, first_top, progress)
        })
    });
    let workers: Vec<_> = (0..threads)
        .map(|_| {
            let sh = sh.clone();
            std::thread::spawn(move || worker(&sh))
        })
        .collect();
    let tallies: Vec<Tally> = workers.into_iter().map(|w| w.join().unwrap()).collect();
    let walk = start.elapsed();
    finished.store(true, Ordering::Relaxed);
    let (tot, _, _, _) = rollup(&sh);
    let dirs = sh.dirs.lock().unwrap().len();
    let sum = |f: fn(&Tally) -> u64| tallies.iter().map(f).sum::<u64>();
    println!(
        "threads={threads} publish_ms={publish_ms} walk_s={:.2} files={} dirs={dirs} bytes={} blocks512={} errors={} other_fs={} linked_files={} linked_dup_bytes={} max_entries={} files_per_s={:.0}",
        walk.as_secs_f64(),
        tot.files,
        tot.bytes,
        tot.blocks,
        sum(|t| t.errors),
        sum(|t| t.other_fs),
        sum(|t| t.linked_files),
        sum(|t| t.linked_bytes_dup),
        tallies.iter().map(|t| t.max_entries).max().unwrap_or(0),
        (tot.files + dirs as u64) as f64 / walk.as_secs_f64(),
    );
    if let Some(p) = publisher {
        let (n, lock_max, roll_sum, roll_max, first_top, progress) = p.join().unwrap();
        println!(
            "  publishes={n} clone_max_ms={:.1} rollup_mean_ms={:.1} rollup_max_ms={:.1} first_top_complete_s={:.2}",
            lock_max.as_secs_f64() * 1e3,
            roll_sum.as_secs_f64() * 1e3 / n.max(1) as f64,
            roll_max.as_secs_f64() * 1e3,
            first_top.map_or(f64::NAN, |d| d.as_secs_f64()),
        );
        let step = (progress.len() / 8).max(1);
        let pts: Vec<String> = progress
            .iter()
            .step_by(step)
            .map(|(t, f, b)| format!("{:.1}s:{:.0}%f/{:.0}%b", t.as_secs_f64(), 100.0 * *f as f64 / tot.files as f64, 100.0 * *b as f64 / tot.bytes as f64))
            .collect();
        println!("  seen_so_far {}", pts.join(" "));
    }
}
