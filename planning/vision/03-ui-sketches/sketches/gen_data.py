#!/usr/bin/env python3
"""Generate the synthetic index shared by every sketch: writes data.js.

Shape follows the aggregates in vision/05-scan-spike/results (jeremy's pool):
bytes in video and photos, file counts in source trees and thumbnails, a few
very wide folders, a deep node_modules chain, caches, unreadable folders, a
bind mount of one dataset under a second path. All names are invented.

Folders hold up to MAX_EXPLICIT named files; the rest of a folder's own files
are aggregated per extension, as an index might do for wide folders.
"""

import json
import random
from pathlib import Path

R = random.Random(3)
KB, MB, GB, TB = 1 << 10, 1 << 20, 1 << 30, 1 << 40
MAX_EXPLICIT = 12

filesystems = []
folders = []  # dicts: p (parent idx), n, fs, flags, f [[name, bytes, disk]], r {ext: [count, bytes, disk]}


def fs(name, kind, mount, device, compress=1.0, snap=0, written=0, extra_unreadable=0, mounted=True):
    filesystems.append(
        dict(name=name, kind=kind, mount=mount, device=device, compress=compress,
             usedbysnapshots=snap, written=written, hidden=extra_unreadable, mounted=mounted)
    )
    return len(filesystems) - 1


def disk_of(nbytes, fsi):
    c = filesystems[fsi]["compress"]
    blocks = max(1, -(-nbytes // 4096)) * 4096
    return int(blocks / c) if nbytes > 64 * KB else blocks


def folder(parent, name, fsi=None, cache=False, unreadable=False):
    if fsi is None:
        fsi = folders[parent]["fs"]
    folders.append(dict(p=parent, n=name, fs=fsi, cache=cache, unreadable=unreadable, f=[], r={}))
    return len(folders) - 1


def ext_of(name):
    return name.rsplit(".", 1)[1].lower() if "." in name[1:] else "<none>"


def add_file(fi, name, nbytes):
    d = folders[fi]
    disk = disk_of(nbytes, d["fs"])
    if len(d["f"]) < MAX_EXPLICIT:
        d["f"].append([name, nbytes, disk])
    else:
        e = d["r"].setdefault(ext_of(name), [0, 0, 0])
        e[0] += 1
        e[1] += nbytes
        e[2] += disk


def add_bulk(fi, ext, count, mean, spread=0.5):
    """Aggregate-only files (wide folders); never listed by name."""
    d = folders[fi]
    e = d["r"].setdefault(ext, [0, 0, 0])
    for _ in range(count):
        b = max(64, int(R.lognormvariate(0, spread) * mean))
        e[0] += 1
        e[1] += b
        e[2] += disk_of(b, d["fs"])


def path(*parts):
    """Create (or reuse) a folder chain under parent index parts[0]."""
    cur = parts[0]
    for p in parts[1:]:
        found = next((i for i, d in enumerate(folders) if d["p"] == cur and d["n"] == p), None)
        cur = found if found is not None else folder(cur, p)
    return cur


def size(lo, hi):
    return int(R.uniform(lo, hi))


WORDS = ("amber brook cedar delta ember fable glade harbor iris juniper kestrel lumen meadow "
         "nimbus orchid pebble quill raven sierra thistle umber vale willow yarrow zephyr "
         "atlas beacon cobalt drift echo fjord grove halo indigo jasper").split()


def title(n=2):
    return " ".join(R.choice(WORDS).capitalize() for _ in range(n))


# ---------------------------------------------------------------- filesystems
F_ROOT = fs("nvme0n1p2", "ext4", "/", "/dev/nvme0n1p2")
F_TANK = fs("tank", "zfs", "/tank", "tank", snap=0)
F_MEDIA = fs("tank/media", "zfs", "/tank/media", "tank/media", snap=180 * GB, written=12 * GB)
F_PHOTOS = fs("tank/photos", "zfs", "/tank/photos", "tank/photos", compress=1.01, snap=95 * GB, written=3 * GB)
F_MUSIC = fs("tank/music", "zfs", "/tank/music", "tank/music", snap=4 * GB, written=0)
F_ARCH = fs("tank/archive", "zfs", "/tank/archive", "tank/archive", snap=0, written=0)
F_ALICE = fs("tank/home/alice", "zfs", "/tank/home/alice", "tank/home/alice", compress=1.35,
             snap=1.9 * TB, written=21 * GB, extra_unreadable=2 * GB)
F_BOB = fs("tank/home/bob", "zfs", "/tank/home/bob", "tank/home/bob", compress=1.2, snap=40 * GB, written=1 * GB)
F_VM = fs("tank/vm", "zfs", "/tank/vm", "tank/vm", compress=1.6, snap=310 * GB, written=55 * GB)
F_SVC = fs("tank/svc/kopia", "zfs", "/tank/svc/kopia", "tank/svc/kopia", snap=12 * GB, written=4 * GB,
           extra_unreadable=412 * GB)
F_COLD = fs("tank/cold-mirror", "zfs", "-", "tank/cold-mirror", mounted=False, extra_unreadable=2.4 * TB)
F_BOOT = fs("nvme0n1p1", "vfat", "/boot", "/dev/nvme0n1p1", extra_unreadable=310 * MB)

ROOT = folder(None, "/", F_ROOT)

# ---------------------------------------------------------------- /tank/media
tank = folder(ROOT, "tank", F_TANK)
media = folder(tank, "media", F_MEDIA)
movies = folder(media, "movies")
for i in range(140):
    m = folder(movies, f"{title(R.choice((1, 2, 3)))} ({R.randint(1962, 2026)})")
    big = R.random() < 0.3
    add_file(m, f"{folders[m]['n']}.{'mkv' if R.random() < 0.6 else 'mp4'}",
             size(18 * GB, 62 * GB) if big else size(1.4 * GB, 9 * GB))
    add_file(m, "en.srt", size(40 * KB, 120 * KB))
    if R.random() < 0.3:
        add_file(m, "poster.jpg", size(200 * KB, 900 * KB))
tv = folder(media, "tv")
for _ in range(26):
    show = folder(tv, title(R.choice((1, 2))))
    for s in range(1, R.randint(2, 7)):
        season = folder(show, f"Season {s:02d}")
        ext = R.choice(("mkv", "mkv", "mp4"))
        for e in range(1, R.randint(6, 14)):
            add_file(season, f"S{s:02d}E{e:02d}.{ext}", size(0.35 * GB, 3.2 * GB))
hv = folder(media, "home-videos")
for y in range(2006, 2027):
    yf = folder(hv, str(y))
    for _ in range(R.randint(2, 8)):
        ev = folder(yf, f"{y}-{R.randint(1, 12):02d} {title(1).lower()}")
        ext = "mts" if y < 2012 else ("avi" if y < 2009 else "mp4")
        for k in range(R.randint(2, 14)):
            add_file(ev, f"clip{k:03d}.{ext}", size(30 * MB, 1.6 * GB))
yt = folder(media, "yt-archive")
for _ in range(40):
    ch = folder(yt, title(1).lower() + "-channel")
    for k in range(R.randint(3, 40)):
        add_file(ch, f"{title(3).lower().replace(' ', '_')}.webm", size(40 * MB, 900 * MB))

# ---------------------------------------------------------------- /tank/photos
photos = folder(tank, "photos", F_PHOTOS)
lib = folder(photos, "library")
for y in range(2007, 2027):
    yf = folder(lib, str(y))
    for mo in range(1, 13):
        if R.random() < 0.15:
            continue
        mf = folder(yf, f"{mo:02d}")
        n = R.randint(20, 400)
        raw = y >= 2013
        for k in range(n):
            add_file(mf, f"IMG_{R.randint(1000, 9999)}.jpg", size(3 * MB, 9 * MB))
            if raw and R.random() < 0.7:
                add_file(mf, f"IMG_{R.randint(1000, 9999)}.cr2", size(22 * MB, 32 * MB))
        if R.random() < 0.25:
            for k in range(R.randint(1, 8)):
                add_file(mf, f"VID_{k:04d}.mp4", size(50 * MB, 1.2 * GB))
thumbs = folder(photos, "thumbs")
# Wide and shallow: 2-level hash tree, many tiny files (immich-like). Costs folders, not bytes.
for a in range(48):
    af = folder(thumbs, f"{a:02x}")
    for b in range(24):
        bf = folder(af, f"{b:02x}")
        add_bulk(bf, "webp", R.randint(4, 40), 28 * KB)
        add_bulk(bf, "jpeg", R.randint(2, 20), 140 * KB)
upload = folder(photos, "upload-inbox")
add_bulk(upload, "jpg", 31_412, 4.2 * MB)  # one very wide folder of loose files
add_bulk(upload, "heic", 9_860, 2.4 * MB)
add_bulk(upload, "mp4", 1_204, 180 * MB, 1.0)
exp = folder(photos, "exports")
for _ in range(30):
    e = folder(exp, title(2).lower())
    for k in range(R.randint(10, 80)):
        add_file(e, f"{k:04d}.jpg", size(1 * MB, 14 * MB))

# ---------------------------------------------------------------- /tank/music
music = folder(tank, "music", F_MUSIC)
for _ in range(220):
    ar = folder(music, title(R.choice((1, 2))))
    for _ in range(R.randint(1, 6)):
        al = folder(ar, f"{R.randint(1965, 2026)} - {title(R.choice((1, 2, 3)))}")
        fmt, mean = R.choice((("mp3", 9 * MB), ("mp3", 9 * MB), ("flac", 32 * MB), ("opus", 5 * MB), ("m4a", 8 * MB)))
        for t in range(1, R.randint(8, 18)):
            add_file(al, f"{t:02d} {title(R.choice((1, 2, 3)))}.{fmt}", int(R.lognormvariate(0, 0.35) * mean))
        add_file(al, "cover.jpg", size(80 * KB, 3 * MB))

# ---------------------------------------------------------------- /tank/archive
arch = folder(tank, "archive", F_ARCH)
old = folder(arch, "old-laptops")
for name in ("thinkpad-2014", "macbook-2017", "desktop-2011"):
    o = folder(old, name)
    for k in range(R.randint(3, 9)):
        add_file(o, f"part{k}.tar.zst", size(20 * GB, 110 * GB))
    add_file(o, "home.zip", size(30 * GB, 180 * GB))
dumps = folder(arch, "db-dumps")
add_bulk(dumps, "zst", 2_410, 160 * MB, 1.2)
iso = folder(arch, "iso")
for k in range(24):
    add_file(iso, f"{R.choice(('debian', 'nixos', 'ubuntu', 'win10', 'fedora'))}-{k}.iso", size(0.7 * GB, 6 * GB))
tax = folder(arch, "tax")
for y in range(2010, 2026):
    t = folder(tax, str(y))
    for k in range(R.randint(4, 20)):
        add_file(t, f"{title(1).lower()}-{k}.pdf", size(80 * KB, 6 * MB))

# ---------------------------------------------------------------- /tank/home/alice
home = folder(tank, "home", F_TANK)
alice = folder(home, "alice", F_ALICE)
docs = folder(alice, "Documents")
for _ in range(18):
    d = folder(docs, title(1))
    for k in range(R.randint(5, 60)):
        add_file(d, f"{title(2).lower().replace(' ', '-')}.{R.choice(('pdf', 'pdf', 'docx', 'odt', 'md', 'xlsx'))}",
                 size(20 * KB, 25 * MB))
dl = folder(alice, "Downloads")
for k in range(160):
    ext = R.choice(("zip", "pdf", "iso", "deb", "tar.gz", "png", "mp4", "exe"))
    mx = 4 * GB if ext in ("iso", "mp4") else 300 * MB
    add_file(dl, f"{title(2).lower().replace(' ', '_')}.{ext}", size(100 * KB, mx))
code = folder(alice, "code")
SRC = ("rs", "py", "js", "ts", "nix", "json", "md", "toml", "html", "css", "c", "h")
for _ in range(9):
    pr = folder(code, title(1).lower())
    for sub in ("src", "tests", "docs", "scripts"):
        s = folder(pr, sub)
        for _ in range(R.randint(0, 6)):
            s2 = folder(s, R.choice(WORDS))
            add_bulk(s2, R.choice(SRC), R.randint(3, 60), 6 * KB, 1.0)
        add_bulk(s, R.choice(SRC), R.randint(2, 40), 8 * KB, 1.0)
    git = folder(pr, ".git")
    add_bulk(folder(git, "objects"), "<none>", R.randint(400, 9000), 9 * KB, 1.4)
    if R.random() < 0.6:
        tgt = folder(pr, "target", cache=True)  # cargo writes CACHEDIR.TAG
        add_bulk(folder(tgt, "debug"), "<none>", R.randint(800, 4000), 400 * KB, 2.0)
        add_bulk(folder(tgt, "release"), "rlib", R.randint(100, 700), 3 * MB, 1.2)
# deep chain: alice/code/legacy-webapp/node_modules/... to depth 28 from /
legacy = folder(code, "legacy-webapp")
cur = folder(legacy, "node_modules")
depth = 6
while depth < 27:
    pkg = folder(cur, R.choice(("@babel", "@types", "lodash", "core-js", "es-abstract", "glob", "minimatch",
                                "readable-stream", "string_decoder", "safe-buffer")))
    add_bulk(pkg, "js", R.randint(5, 120), 7 * KB, 1.2)
    add_bulk(pkg, "json", 1, 2 * KB)
    cur = folder(pkg, "node_modules")
    depth += 2
add_bulk(cur, "js", 30, 5 * KB)
cache = folder(alice, ".cache", cache=True)
for name in ("mozilla", "pip", "nix", "thumbnails", "yarn"):
    c = folder(cache, name)
    add_bulk(c, R.choice(("<none>", "<none>", "png", "whl")), R.randint(2000, 30000), 60 * KB, 1.5)
steam = path(alice, ".local", "share", "Steam", "steamapps", "common")
for _ in range(7):
    g = folder(steam, title(2))
    add_bulk(g, "pak", R.randint(2, 40), 900 * MB, 0.8)
    add_bulk(g, "dll", R.randint(20, 200), 3 * MB, 1.0)
priv = folder(alice, ".gnupg-backup", unreadable=True)
sync = folder(alice, "Sync")
for _ in range(5):
    s = folder(sync, title(1).lower())
    add_bulk(s, R.choice(("md", "jpg", "pdf")), R.randint(20, 400), 300 * KB, 1.5)

# ---------------------------------------------------------------- /tank/home/bob
bob = folder(home, "bob", F_BOB)
for name in ("Documents", "Pictures", "school"):
    b = folder(bob, name)
    for _ in range(R.randint(2, 8)):
        b2 = folder(b, title(1))
        add_bulk(b2, R.choice(("jpg", "pdf", "docx", "png")), R.randint(10, 300), 2 * MB, 1.2)
bobgames = folder(bob, "minecraft-worlds")
add_bulk(bobgames, "mca", 3_400, 6 * MB, 0.8)

# ---------------------------------------------------------------- /tank/vm, svc
vm = folder(tank, "vm", F_VM)
for name in ("win11", "ha-os", "nixos-test", "build-runner"):
    v = folder(vm, name)
    add_file(v, f"{name}.qcow2", size(20 * GB, 140 * GB))
    if R.random() < 0.5:
        add_file(v, f"{name}-snapshot.qcow2", size(5 * GB, 40 * GB))
svc = folder(tank, "svc", F_TANK)
kopia = folder(svc, "kopia", F_SVC, unreadable=True)

# ---------------------------------------------------------------- / (ext4 SSD)
home_root = folder(ROOT, "home", F_ROOT)  # /home/alice is a bind of tank/home/alice: not walked twice
var = folder(ROOT, "var", F_ROOT)
log = folder(var, "log")
add_bulk(folder(log, "journal"), "journal", 180, 64 * MB, 0.4)
docker = path(var, "lib", "docker", "overlay2")
for k in range(220):
    o = folder(docker, f"{R.getrandbits(64):016x}")
    add_bulk(folder(o, "diff"), R.choice(("<none>", "so", "py", "js")), R.randint(10, 900), 40 * KB, 1.5)
vcache = folder(var, "cache", cache=True)
add_bulk(folder(vcache, "fontconfig"), "cache-9", 400, 20 * KB)
add_bulk(folder(vcache, "man"), "gz", 6000, 3 * KB)
wide = path(var, "lib", "mail-spool", "cur")
add_bulk(wide, "<none>", 104_000, 12 * KB, 1.4)  # 10^5 entries in one folder
nix = folder(ROOT, "nix", F_ROOT)
store = folder(nix, "store")  # excluded in config; present so the UI can show it as excluded
usr = folder(ROOT, "usr", F_ROOT)
add_bulk(folder(usr, "share"), R.choice(("<none>",)), 2000, 20 * KB)
boot = folder(ROOT, "boot", F_BOOT, unreadable=True)

# ---------------------------------------------------------------- config & mounts
REPLICATIONS_TOML = '''# replications.toml (kept in the admin's git repo)

[[replication]]
name = "b2-restic"
kind = "backup"
description = "restic to Backblaze B2, nightly 02:00. keep 7 daily, 4 weekly, 12 monthly."
include = ["/tank/photos", "/tank/home", "/tank/media/home-videos", "/tank/archive/tax"]
exclude = ["/tank/home/alice/Downloads", "/tank/photos/thumbs", "/tank/home/bob/minecraft-worlds"]
skip_caches = true

[[replication]]
name = "milton-syncoid"
kind = "mirror"
description = "syncoid to milton (garage), hourly. sanoid prunes to 48 hourly, 30 daily."
include = ["/tank/photos", "/tank/music", "/tank/home/alice/Documnets"]
exclude = ["/tank/photos/upload-inbox"]
skip_caches = false

[[replication]]
name = "usb-borg"
kind = "backup"
description = "borg to two rotating USB disks, kept at the office. monthly, by hand."
include = ["/tank/archive", "/tank/home/alice/Documents"]
exclude = ["/tank/archive/iso"]
skip_caches = true
'''
REPLICATIONS = [
    dict(name="b2-restic", kind="backup",
         description="restic to Backblaze B2, nightly 02:00. keep 7 daily, 4 weekly, 12 monthly.",
         include=["/tank/photos", "/tank/home", "/tank/media/home-videos", "/tank/archive/tax"],
         exclude=["/tank/home/alice/Downloads", "/tank/photos/thumbs", "/tank/home/bob/minecraft-worlds"],
         skip_caches=True),
    dict(name="milton-syncoid", kind="mirror",
         description="syncoid to milton (garage), hourly. sanoid prunes to 48 hourly, 30 daily.",
         include=["/tank/photos", "/tank/music", "/tank/home/alice/Documnets"],
         exclude=["/tank/photos/upload-inbox"], skip_caches=False),
    dict(name="usb-borg", kind="backup",
         description="borg to two rotating USB disks, kept at the office. monthly, by hand.",
         include=["/tank/archive", "/tank/home/alice/Documents"],
         exclude=["/tank/archive/iso"], skip_caches=True),
]

SCAN_TOML = '''# scan.toml
roots = ["/", "/tank"]
exclude = ["/nix/store", "/proc", "/sys", "/dev", "/run", "/tmp"]
'''

# What a mount-table probe would detect, for the onboarding sketches.
MOUNTS = [
    dict(target="/", source="/dev/nvme0n1p2", fstype="ext4", size=476 * GB, used=212 * GB, note=""),
    dict(target="/boot", source="/dev/nvme0n1p1", fstype="vfat", size=1 * GB, used=310 * MB, note="root-only"),
    dict(target="/nix/store", source="/dev/nvme0n1p2[/nix/store]", fstype="ext4", size=476 * GB, used=212 * GB,
         note="bind, read-only; rebuildable"),
    dict(target="/home/alice", source="tank/home/alice", fstype="zfs", size=0, used=0,
         note="bind of /tank/home/alice"),
    dict(target="/tank", source="tank", fstype="zfs", size=0, used=0, note=""),
    *[dict(target=f["mount"], source=f["device"], fstype="zfs", size=0, used=0, note="")
      for f in filesystems if f["kind"] == "zfs" and f["mount"] not in ("/tank", "-")],
    dict(target="/proc", source="proc", fstype="proc", size=0, used=0, note="virtual"),
    dict(target="/sys", source="sysfs", fstype="sysfs", size=0, used=0, note="virtual"),
    dict(target="/run", source="tmpfs", fstype="tmpfs", size=16 * GB, used=40 * MB, note="virtual"),
    dict(target="/tmp", source="tmpfs", fstype="tmpfs", size=16 * GB, used=1 * GB, note="virtual"),
    dict(target="/run/media/alice/SANDISK", source="/dev/sdc1", fstype="exfat", size=128 * GB, used=41 * GB,
         note="removable"),
]

out = dict(
    host="atlas",
    pool=dict(name="tank", size=20 * TB, allocated=15.9 * TB),
    filesystems=filesystems,
    folders=[[d["p"], d["n"], d["fs"], (1 if d["cache"] else 0) | (2 if d["unreadable"] else 0), d["f"], d["r"]]
             for d in folders],
    replications=REPLICATIONS,
    replications_toml=REPLICATIONS_TOML,
    scan_toml=SCAN_TOML,
    mounts=MOUNTS,
)
dest = Path(__file__).with_name("data.js")
dest.write_text("// generated by gen_data.py; do not edit\nwindow.DATA = "
                + json.dumps(out, separators=(",", ":")) + ";\n")
print(f"{len(folders)} folders, {dest.stat().st_size / 1e6:.2f} MB -> {dest}")
