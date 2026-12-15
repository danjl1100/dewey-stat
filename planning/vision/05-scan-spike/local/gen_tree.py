#!/usr/bin/env python3
"""Generate a synthetic file tree for local walk benchmarks.

Usage: gen_tree.py DEST N_FILES [SEED]

Shape (rough guess at a home server, refined once host data is back):
- folders have heavy-tailed file counts (most small, a few with tens of thousands)
- depth up to ~16, fanout heavy-tailed
- files are sparse (truncate), so logical size != on-disk size and nothing is written
- ~1% of files are hardlinks to an earlier file; ~0.5% of folders are CACHEDIR.TAG caches
"""
import os
import random
import sys

EXTS = ["jpg", "mp4", "mkv", "flac", "mp3", "pdf", "txt", "json", "py", "rs", "o", "gz",
        "zip", "png", "nef", "cr2", "mov", "", "log", "html", "js", "md", "iso", "db"]
EXT_W = [20, 4, 2, 6, 8, 2, 6, 5, 4, 3, 3, 2, 1, 8, 3, 2, 2, 6, 3, 3, 5, 3, 0.2, 1]
TAG = b"Signature: 8a477f597d28d172789f06886806bc55\n"


def main() -> None:
    dest, n_files = sys.argv[1], int(sys.argv[2])
    rng = random.Random(int(sys.argv[3]) if len(sys.argv) > 3 else 1)
    os.makedirs(dest)
    made, dirs, recent = 0, 0, []
    stack = [(dest, 0)]
    while stack and made < n_files:
        path, depth = stack.pop(rng.randrange(len(stack)) if rng.random() < 0.3 else -1)
        dirs += 1
        if rng.random() < 0.005:
            with open(os.path.join(path, "CACHEDIR.TAG"), "wb") as f:
                f.write(TAG)
        n = min(int(rng.paretovariate(0.9)) - 1, 60_000, n_files - made)
        for i in range(n):
            fp = os.path.join(path, f"f{i}.{rng.choices(EXTS, EXT_W)[0]}")
            if recent and rng.random() < 0.01:
                os.link(rng.choice(recent), fp)
            else:
                with open(fp, "wb") as f:
                    f.truncate(int(rng.lognormvariate(11, 2.5)))
                if len(recent) < 1000:
                    recent.append(fp)
            made += 1
        if depth < 16:
            for i in range(min(int(rng.paretovariate(1.1)) - 1, 200)):
                sub = os.path.join(path, f"d{i}")
                os.mkdir(sub)
                stack.append((sub, depth + 1))
        if not stack and made < n_files:  # keep growing from the root
            stack.append((os.path.join(dest, f"r{dirs}"), 1))
            os.mkdir(stack[-1][0])
    print(f"files={made} dirs={dirs}")


if __name__ == "__main__":
    main()
