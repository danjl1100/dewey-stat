#!/usr/bin/env python3
"""Threaded os.scandir walk, to see if Python threads help. Usage: pywalk_threads.py ROOT THREADS"""
import os
import queue
import sys
import threading
import time


def main() -> None:
    root, n = sys.argv[1], int(sys.argv[2])
    q: queue.SimpleQueue = queue.SimpleQueue()
    q.put(root)
    pending = [1]
    lock = threading.Lock()
    done = threading.Event()
    totals = []

    def work() -> None:
        files = size = dirs = 0
        while not done.is_set():
            try:
                path = q.get(timeout=0.05)
            except queue.Empty:
                continue
            subdirs = []
            with os.scandir(path) as it:
                for e in it:
                    st = e.stat(follow_symlinks=False)
                    if e.is_dir(follow_symlinks=False):
                        dirs += 1
                        subdirs.append(e.path)
                    else:
                        files += 1
                        size += st.st_size
            with lock:  # count children before queueing them, so pending never hits 0 early
                pending[0] += len(subdirs) - 1
                if pending[0] == 0:
                    done.set()
            for p in subdirs:
                q.put(p)
        totals.append((files, dirs, size))

    t0 = time.monotonic()
    ts = [threading.Thread(target=work) for _ in range(n)]
    for t in ts:
        t.start()
    for t in ts:
        t.join()
    dt = time.monotonic() - t0
    files, dirs, size = (sum(x) for x in zip(*totals))
    print(f"python threads={n} walk_s={dt:.2f} files={files} dirs={dirs} entries_per_s={(files + dirs) / dt:.0f}")


main()
