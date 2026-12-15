#!/usr/bin/env python3
"""Single-threaded os.scandir + lstat walk, as the host script does it. Usage: pywalk.py ROOT"""
import os
import sys
import time

t0 = time.monotonic()
stack, files, dirs, size = [sys.argv[1]], 0, 0, 0
while stack:
    with os.scandir(stack.pop()) as it:
        for e in it:
            st = e.stat(follow_symlinks=False)
            if e.is_dir(follow_symlinks=False):
                dirs += 1
                stack.append(e.path)
            else:
                files += 1
                size += st.st_size
dt = time.monotonic() - t0
print(f"python walk_s={dt:.2f} files={files} dirs={dirs} bytes={size} entries_per_s={(files + dirs) / dt:.0f}")
