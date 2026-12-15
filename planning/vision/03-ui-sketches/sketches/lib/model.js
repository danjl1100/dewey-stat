// Shared data model for the sketches: rollups, protection status, colors, formatting.
// Pure functions over window.DATA (from gen_data.py). No DOM here.
"use strict";

// data.js is generated, not committed: show how to create it instead of a blank page.
if (!window.DATA) {
  document.addEventListener("DOMContentLoaded", () => {
    document.body.innerHTML = `<main><h1>Sample data missing</h1><p class="lead">Generate it first, from this folder:</p>
      <pre class="toml">python3 gen_data.py</pre><p class="note">It writes <code>data.js</code> next to the pages. The script is seeded, so the data matches the interview notes.</p></main>`;
  });
  throw new Error("data.js missing: run python3 gen_data.py in the sketches folder");
}

const M = (() => {
  const D = window.DATA;

  // ------------------------------------------------------------ formatting
  const fmtBytes = (b) => {
    if (b == null) return "–";
    const u = ["B", "KB", "MB", "GB", "TB", "PB"];
    let i = 0;
    while (b >= 1000 && i < u.length - 1) { b /= 1024; i++; }
    return (b >= 100 || i === 0 ? b.toFixed(0) : b >= 10 ? b.toFixed(1) : b.toFixed(2)) + " " + u[i];
  };
  const fmtCount = (n) => n >= 1e6 ? (n / 1e6).toFixed(1) + "M" : n >= 1e4 ? (n / 1e3).toFixed(0) + "k" :
    n >= 1e3 ? (n / 1e3).toFixed(1) + "k" : String(n);
  const pct = (a, b) => b ? (100 * a / b) : 0;

  // ------------------------------------------------------------ file types
  const CATS = {
    video:   { label: "video",       color: "#7c83fd", exts: "mkv mp4 avi m4v webm mts vob mov" },
    image:   { label: "images",      color: "#e879a9", exts: "jpg jpeg png webp heic gif svg" },
    raw:     { label: "raw photos",  color: "#b04a8a", exts: "cr2 nef arw dng" },
    audio:   { label: "audio",       color: "#2bb3a3", exts: "mp3 flac opus m4a ogg wav" },
    archive: { label: "archives",    color: "#c08a4a", exts: "zip zst gz iso tar xz 7z deb" },
    doc:     { label: "documents",   color: "#d9c26b", exts: "pdf docx odt md xlsx txt epub" },
    code:    { label: "source/text", color: "#7dbf5a", exts: "rs py js ts nix json toml html css c h" },
    binary:  { label: "binaries/VM", color: "#8a93a6", exts: "qcow2 img bin dll so exe pak rlib mca" },
    system:  { label: "no extension / system", color: "#5c6677", exts: "<none> journal cache-9 whl" },
    other:   { label: "other",       color: "#9b7fd1", exts: "" },
  };
  const EXT_CAT = {};
  for (const [k, c] of Object.entries(CATS)) for (const e of c.exts.split(" ")) if (e) EXT_CAT[e] = k;
  const catOf = (ext) => EXT_CAT[ext] || "other";

  const hash = (s) => { let h = 2166136261; for (const ch of s) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return h >>> 0; };
  const hexToHsl = (hex) => {
    const n = parseInt(hex.slice(1), 16), r = (n >> 16) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2;
    let h = 0, s = 0;
    if (mx !== mn) {
      const d = mx - mn; s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
      h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60;
    }
    return [h, s * 100, l * 100];
  };
  // color modes: "category" (one hue per category), "ext" (category hue, shade per extension),
  // "topN" (distinct colors for the 10 largest extensions, grey for the rest)
  const TOPN_PALETTE = ["#7c83fd", "#e879a9", "#2bb3a3", "#c08a4a", "#d9c26b", "#7dbf5a", "#f08c5a", "#5ab0e8",
    "#b04a8a", "#a3a0ff"];
  let topN = null;
  const colorOf = (ext, mode = "category") => {
    const base = CATS[catOf(ext)].color;
    if (mode === "ext") {
      const [h, s, l] = hexToHsl(base), j = hash(ext);
      const L = Math.min(78, Math.max(42, l + ((j >> 5) % 30) - 15)), Sat = Math.min(65, s);
      return `hsl(${(h + (j % 20) - 10).toFixed(0)} ${Sat.toFixed(0)}% ${L.toFixed(0)}%)`;
    }
    if (mode === "topN") {
      if (!topN) topN = Object.entries(root().tot.byExt).sort((a, b) => b[1].bytes - a[1].bytes).slice(0, 10).map((e) => e[0]);
      const i = topN.indexOf(ext);
      return i >= 0 ? TOPN_PALETTE[i] : "#4a5262";
    }
    return base;
  };
  const topExts = () => { colorOf("x", "topN"); return topN; };

  // ------------------------------------------------------------ tree
  const nodes = D.folders.map(([p, n, fs, flags, f, r], id) => ({
    id, parent: p, name: n, fs, cache: !!(flags & 1), unreadable: !!(flags & 2), children: [],
    files: f.map(([name, bytes, disk]) => ({ name, bytes, disk, ext: extOf(name) })),
    rest: Object.entries(r).map(([ext, [count, bytes, disk]]) => ({ ext, count, bytes, disk })),
  }));
  function extOf(name) {
    if (name.endsWith(".tar.gz")) return "gz";
    if (name.endsWith(".tar.zst")) return "zst";
    const i = name.lastIndexOf(".");
    return i > 0 ? name.slice(i + 1).toLowerCase() : "<none>";
  }
  for (const n of nodes) if (n.parent != null) nodes[n.parent].children.push(n);
  const pathOf = (n) => n.parent == null ? "/" : (n.parent === 0 ? "" : pathOf(nodes[n.parent])) + "/" + n.name;
  for (const n of nodes) n.path = pathOf(n);
  for (const n of nodes) n.depth = n.parent == null ? 0 : nodes[n.parent].depth + 1;
  const byPath = new Map(nodes.map((n) => [n.path, n]));
  const root = () => nodes[0];

  // ------------------------------------------------------------ protection status
  // A replication covers a path when its most specific matching rule is an include (MP2).
  // Caches take their status from skip_caches (MP3).
  const under = (p, rule) => p === rule || p.startsWith(rule === "/" ? "/" : rule + "/");
  const covers = (rep, n) => {
    let best = null, len = -1;
    for (const r of rep.include) if (under(n.path, r) && r.length > len) { best = true; len = r.length; }
    for (const r of rep.exclude) if (under(n.path, r) && r.length > len) { best = false; len = r.length; }
    if (best && rep.skip_caches && inCache(n)) return false;
    return !!best;
  };
  function inCache(n) { for (let c = n; c; c = c.parent == null ? null : nodes[c.parent]) if (c.cache) return true; return false; }
  const STATUS = {
    both:   { label: "mirrored + backed up", short: "both",   color: "#34c77b" },
    backup: { label: "backed up only",       short: "backup", color: "#4aa3ff" },
    mirror: { label: "mirrored only",        short: "mirror", color: "#f0b429" },
    none:   { label: "unprotected",          short: "none",   color: "#f25f5c" },
    mixed:  { label: "mixed (children differ)", short: "mixed", color: "#9aa3b5" },
  };
  for (const n of nodes) {
    n.reps = D.replications.filter((r) => covers(r, n)).map((r) => r.name);
    const kinds = new Set(D.replications.filter((r) => n.reps.includes(r.name)).map((r) => r.kind));
    n.own = kinds.has("mirror") && kinds.has("backup") ? "both" : kinds.has("backup") ? "backup" : kinds.has("mirror") ? "mirror" : "none";
  }

  // ------------------------------------------------------------ rollups (post-order)
  const STATUS_KEYS = ["both", "backup", "mirror", "none"];
  function emptyTot() { return { bytes: 0, disk: 0, files: 0, folders: 0, cacheBytes: 0, cacheFiles: 0, byExt: {}, byStatus: { both: 0, backup: 0, mirror: 0, none: 0 }, byRep: {}, unreadable: 0 }; }
  function addInto(t, s) {
    t.bytes += s.bytes; t.disk += s.disk; t.files += s.files; t.folders += s.folders;
    t.cacheBytes += s.cacheBytes; t.cacheFiles += s.cacheFiles; t.unreadable += s.unreadable;
    for (const [e, v] of Object.entries(s.byExt)) { const x = t.byExt[e] ||= { bytes: 0, count: 0 }; x.bytes += v.bytes; x.count += v.count; }
    for (const k of STATUS_KEYS) t.byStatus[k] += s.byStatus[k];
    for (const [r, v] of Object.entries(s.byRep)) t.byRep[r] = (t.byRep[r] || 0) + v;
  }
  const order = [...nodes].sort((a, b) => b.depth - a.depth);
  for (const n of order) {
    const t = emptyTot(), cache = inCache(n);
    const own = (ext, count, bytes, disk) => {
      t.bytes += bytes; t.disk += disk; t.files += count;
      const x = t.byExt[ext] ||= { bytes: 0, count: 0 }; x.bytes += bytes; x.count += count;
      t.byStatus[n.own] += bytes;
      for (const r of n.reps) t.byRep[r] = (t.byRep[r] || 0) + bytes;
      if (cache) { t.cacheBytes += bytes; t.cacheFiles += count; }
    };
    for (const f of n.files) own(f.ext, 1, f.bytes, f.disk);
    for (const r of n.rest) own(r.ext, r.count, r.bytes, r.disk);
    if (n.unreadable) t.unreadable += 1;
    for (const c of n.children) { addInto(t, c.tot); t.folders += 1; }
    n.tot = t;
    const st = STATUS_KEYS.filter((k) => t.byStatus[k] > 0);
    n.status = st.length > 1 ? "mixed" : (st[0] || n.own);
  }
  const domExt = (n) => Object.entries(n.tot.byExt).sort((a, b) => b[1].bytes - a[1].bytes)[0]?.[0] || "<none>";

  // datasets: estimated hidden (unreadable or not walked) bytes = referenced - walked (05 results)
  const fsRoots = D.filesystems.map((f, i) => nodes.find((n) => n.fs === i && (n.parent == null || nodes[n.parent].fs !== i)));
  const datasets = D.filesystems.map((f, i) => {
    const r = fsRoots[i];
    let walkedOwn = 0;
    for (const n of nodes) if (n.fs === i) { for (const f of n.files) walkedOwn += f.bytes; for (const g of n.rest) walkedOwn += g.bytes; }
    return { ...f, index: i, node: r, walked: walkedOwn, referenced: walkedOwn + f.hidden };
  });

  // MP5: config paths not in the index
  const missing = [];
  for (const r of D.replications) for (const p of [...r.include, ...r.exclude]) if (!byPath.has(p)) missing.push({ rep: r.name, path: p });

  // ------------------------------------------------------------ items in one folder (for treemap / tables)
  // kind: folder | file | group (aggregated files of one ext) | hidden (unreadable estimate)
  function items(n, opt = {}) {
    const out = [];
    for (const c of n.children) {
      if (opt.hideCaches && c.cache) continue;
      const bytes = opt.hideCaches ? c.tot.bytes - c.tot.cacheBytes : c.tot.bytes;
      if (bytes > 0 || c.unreadable) out.push({ kind: "folder", node: c, name: c.name, bytes, status: c.status, ext: domExt(c) });
    }
    for (const f of n.files) out.push({ kind: "file", name: f.name, bytes: f.bytes, ext: f.ext, status: n.own, parent: n });
    for (const r of n.rest) out.push({ kind: "group", name: `${fmtCount(r.count)} × .${r.ext}`, count: r.count, bytes: r.bytes, ext: r.ext, status: n.own, parent: n });
    const ds = datasets.find((d) => d.node === n);
    if (ds && ds.hidden > 0) out.push({ kind: "hidden", name: "unreadable / not walked (estimate)", bytes: ds.hidden, ext: "", status: "none", parent: n });
    return out.sort((a, b) => b.bytes - a.bytes);
  }

  // ------------------------------------------------------------ squarified treemap
  function squarify(values, x, y, w, h) {
    // values: sorted desc, positive. returns [{x,y,w,h}] aligned with values.
    const total = values.reduce((a, b) => a + b, 0), out = new Array(values.length);
    if (!total || w <= 0 || h <= 0) return values.map(() => ({ x, y, w: 0, h: 0 }));
    const scale = (w * h) / total;
    let i = 0;
    while (i < values.length) {
      const short = Math.min(w, h);
      let row = [], rowSum = 0, worst = Infinity;
      while (i + row.length < values.length) {
        const v = values[i + row.length] * scale, s = rowSum + v;
        const mx = Math.max(v, ...row.map((r) => r)), mn = Math.min(v, ...row.map((r) => r));
        const wst = Math.max((short * short * mx) / (s * s), (s * s) / (short * short * mn));
        if (row.length && wst > worst) break;
        row.push(v); rowSum = s; worst = wst;
      }
      const thick = rowSum / short;
      let off = 0;
      for (let k = 0; k < row.length; k++) {
        const len = row[k] / thick;
        out[i + k] = w >= h ? { x, y: y + off, w: thick, h: len } : { x: x + off, y, w: len, h: thick };
        off += len;
      }
      if (w >= h) { x += thick; w -= thick; } else { y += thick; h -= thick; }
      i += row.length;
    }
    return out;
  }

  return { D, nodes, byPath, root, items, squarify, datasets, missing, STATUS, STATUS_KEYS, CATS, catOf, colorOf, topExts,
    fmtBytes, fmtCount, pct, domExt, inCache, extOf };
})();
