// Round 2 widgets: hybrid treemap (headers N levels, then files), files inside type groups,
// fine-grained scan simulation, restrained linked tree, side panel with selection. See round1-feedback.md.
"use strict";

const UI2 = (() => {
  const S = M.STATUS;
  const RANK = { both: 3, backup: 2, mirror: 1, none: 0 };
  const chip = (st) => `<span class="chip" style="background:${S[st].color}">${S[st].short}</span>`;
  const seeded = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  // ---------------------------------------------------------- split status bar with minimum width (L2 feedback)
  // Shares weaker than the folder's strongest status get at least MIN of the width.
  function splitBar(byStatus, total, width = 64, MIN = 0.08) {
    const present = M.STATUS_KEYS.filter((k) => byStatus[k] > 0);
    if (!present.length) return `<div class="mix" style="width:${width}px"></div>`;
    const strongest = present.reduce((a, k) => RANK[k] > RANK[a] ? k : a);
    const w = {};
    let used = 0;
    for (const k of present) if (k !== strongest) { w[k] = Math.max(byStatus[k] / total, MIN); used += w[k]; }
    w[strongest] = Math.max(0, 1 - used);
    const order = ["both", "backup", "mirror", "none"].filter((k) => w[k] > 0);
    const title = present.map((k) => `${S[k].label}: ${M.fmtBytes(byStatus[k])} (${M.pct(byStatus[k], total).toFixed(1)}%)`).join("\n");
    return `<div class="mix" style="width:${width}px" title="${esc(title)}">${order.map((k) => `<i style="width:${(100 * w[k]).toFixed(1)}%;background:${S[k].color}"></i>`).join("")}</div>`;
  }

  // ---------------------------------------------------------- synthesized per-file sizes inside a type group (T5 feedback)
  // The sample index aggregates wide folders; the real index is per file (05), so it would have these.
  const groupCache = new Map();
  function groupFiles(g) {
    const key = g.parent.id + ":" + g.ext;
    if (groupCache.has(key)) return groupCache.get(key);
    const rnd = seeded(M.D.host.length * 7919 + g.parent.id * 31 + g.ext.length);
    const n = Math.min(g.count, 3000), xs = [];
    for (let i = 0; i < n; i++) { const u1 = rnd() || 1e-9, u2 = rnd(); xs.push(Math.exp(1.0 * Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2))); }
    const mean = xs.reduce((a, b) => a + b, 0) / n, per = g.bytes / g.count;
    const sizes = xs.map((x) => x / mean * per).sort((a, b) => b - a);
    const K = Math.min(g.count, 40);
    const top = sizes.slice(0, K).map((b, i) => ({ kind: "gfile", name: `${g.ext === "<none>" ? "file" : "IMG"}_${(i * 7919 + 1000) % 9999}${g.ext === "<none>" ? "" : "." + g.ext}`, bytes: b, ext: g.ext, status: g.status, parent: g.parent }));
    const topB = top.reduce((a, f) => a + f.bytes, 0);
    const restCount = g.count - K, restB = Math.max(0, g.bytes - topB);
    // size distribution of the tail by decade, for banding
    const buckets = new Map();
    for (const b of sizes.slice(K)) { const d = Math.floor(Math.log10(Math.max(b, 1))); buckets.set(d, (buckets.get(d) || 0) + b); }
    const bt = [...buckets.values()].reduce((a, b) => a + b, 0) || 1;
    const bands = [...buckets.entries()].sort((a, b) => b[0] - a[0]).map(([d, b]) => ({ decade: d, frac: b / bt }));
    const res = { top, tail: restCount > 0 ? { kind: "tail", name: `${M.fmtCount(restCount)} smaller .${g.ext}`, count: restCount, bytes: restB, bands, ext: g.ext, status: g.status, parent: g.parent } : null };
    groupCache.set(key, res);
    return res;
  }

  // ---------------------------------------------------------- fine scan simulation (T7 / O3 feedback)
  // Every folder gets a walk time t; children are discovered when their parent is listed.
  // Dataset totals are known at t=0 (zfs list); interior folder sizes grow as the walk lands.
  const dsRoots = new Set(M.datasets.filter((d) => d.node).map((d) => d.node.id));
  const tWalk = new Map();
  {
    const rnd = seeded(4242);
    const visit = (n, t) => {
      tWalk.set(n.id, t);
      for (const c of n.children) visit(c, dsRoots.has(c.id) ? t * 0.2 : t + 0.01 + rnd() * rnd() * 0.5);
    };
    visit(M.root(), 0);
    const mx = Math.max(...tWalk.values());
    for (const [k, v] of tWalk) tWalk.set(k, v / mx);
  }
  const ownBytes = (n) => n.files.reduce((a, f) => a + f.bytes, 0) + n.rest.reduce((a, g) => a + g.bytes, 0);
  const firstSeen = new Map();
  {
    const fs = (n) => { let m = ownBytes(n) > 0 ? tWalk.get(n.id) : Infinity; for (const c of n.children) m = Math.min(m, fs(c)); firstSeen.set(n.id, m); return m; };
    fs(M.root());
  }
  function scanAt(T) {
    if (T == null || T >= 1) return null;
    const walkedFs = new Map(), disp = new Map(), done = new Map(), visible = new Set();
    const rec = (n) => {
      visible.add(n.id);
      const w = tWalk.get(n.id) <= T;
      let b = w ? ownBytes(n) : 0, complete = w;
      if (w) walkedFs.set(n.fs, (walkedFs.get(n.fs) || 0) + ownBytes(n));
      if (w) for (const c of n.children) { const r = rec(c); b += r.b; complete = complete && r.complete; }
      disp.set(n.id, b); done.set(n.id, complete);
      return { b, complete };
    };
    rec(M.root());
    // pending per dataset root = zfs list total - walked so far (never shown below dataset level: unknown there)
    const pending = new Map();
    for (const d of M.datasets) if (d.node) { const p = d.walked - (walkedFs.get(d.index) || 0); if (p > 0) pending.set(d.node.id, p); }
    // disp so far excludes pending; add each dataset's pending to it and its ancestors
    for (const [id, p] of pending) for (let c = M.nodes[id]; c; c = c.parent == null ? null : M.nodes[c.parent]) disp.set(c.id, (disp.get(c.id) || 0) + p);
    return { T, disp, done, visible, pending };
  }

  // ---------------------------------------------------------- items for one folder (with scan, groups)
  function itemsOf(node, o) {
    let its = M.items(node, { hideCaches: o.hideCaches });
    if (o.scan) {
      its = its.filter((i) => i.kind !== "folder" || o.scan.visible.has(i.node.id)).map((i) => i.kind === "folder" ? { ...i, bytes: o.scan.disp.get(i.node.id), partial: !o.scan.done.get(i.node.id) } : i);
      if (tWalk.get(node.id) > o.scan.T) its = its.filter((i) => i.kind === "folder");
      const p = o.scan.pending.get(node.id);
      if (p) its.push({ kind: "pending", name: "not walked yet", bytes: p, ext: "", status: node.own, parent: node });
      its = its.filter((i) => i.bytes > 0);
      // "not walked yet" is pinned to the small/right end so it never swaps places mid-scan (round 2 feedback)
      const pend = (i) => i.kind === "pending";
      if (o.scanOrder === "stable" && !o.scan.done.get(node.id))
        its.sort((a, b) => pend(a) - pend(b) || (a.node ? firstSeen.get(a.node.id) : -1) - (b.node ? firstSeen.get(b.node.id) : -1));
      else its.sort((a, b) => pend(a) - pend(b) || b.bytes - a.bytes);
    }
    return its;
  }

  // ---------------------------------------------------------- hybrid treemap render
  const DEFS = `<defs>
    <pattern id="hatch2" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="2" height="6" fill="#fff" fill-opacity=".5"/></pattern>
    <pattern id="dots2" width="5" height="5" patternUnits="userSpaceOnUse"><circle cx="2.5" cy="2.5" r=".9" fill="#fff" fill-opacity=".55"/></pattern>
    <pattern id="unk2" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="8" height="8" fill="#2a2f3a"/><rect width="1.5" height="8" fill="#4a5162"/></pattern>
    <pattern id="pend2" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)"><rect width="10" height="10" fill="#1d2230"/><rect width="4" height="10" fill="#262c3b"/></pattern>
    <radialGradient id="cush2" cx=".35" cy=".3" r=".9"><stop offset="0" stop-color="#fff" stop-opacity=".22"/><stop offset=".6" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".38"/></radialGradient>
  </defs>`;
  const stOf = (it) => it.kind === "folder" ? it.node.status : it.status;
  const statusSetOf = (it) => it.kind === "folder" ? M.STATUS_KEYS.filter((k) => it.node.tot.byStatus[k] > 0) : [it.status];
  const repsOf = (it) => it.kind === "folder" ? it.node.reps : it.parent?.reps || [];

  function render(svg, node, o, reg) {
    const W = svg.clientWidth || 800, H = o.height;
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`); svg.setAttribute("height", H);
    const out = [DEFS]; reg.length = 0;
    const MINPX = 2.5;

    const visibleOp = (it) => {
      let op = 1;
      if (o.filter && o.filter.size > 0 && it.kind !== "pending" && it.kind !== "hidden") {
        const any = statusSetOf(it).some((k) => o.filter.has(k));
        if (!any) op = 0.1;
      }
      if (o.rep) { const reps = it.kind === "folder" ? (it.node.tot.byRep[o.rep] ? [o.rep] : []) : repsOf(it); if (!reps.includes(o.rep)) op = Math.min(op, 0.1); }
      if (o.highlightExt && it.ext !== o.highlightExt && !(it.kind === "folder" && it.node.tot.byExt[o.highlightExt])) op = Math.min(op, 0.12);
      return op;
    };
    const texture = (it, x, y, w, h, k) => {
      if (o.colorMode === "status" || it.kind === "pending" || it.kind === "hidden") return;
      const st = stOf(it);
      if (st === "none") out.push(`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#hatch2)" data-k="${k}"/>`);
      else if (st === "mirror" || st === "backup") out.push(`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#dots2)" data-k="${k}"/>`);
      else if (st === "mixed") { const f = it.node.tot.byStatus.none / it.node.tot.bytes; if (f > 0.01) out.push(`<rect x="${x}" y="${y + h * (1 - f)}" width="${w}" height="${h * f}" fill="url(#hatch2)" data-k="${k}"/>`); }
    };
    const fill = (it) => {
      if (it.kind === "hidden") return "url(#unk2)";
      if (it.kind === "pending") return "url(#pend2)";
      if (o.colorMode === "status") return S[stOf(it)].color;
      return M.colorOf(it.kind === "folder" ? M.domExt(it.node) : it.ext, "ext");
    };
    const leaf = (it, r, k, level) => {
      const op = visibleOp(it);
      out.push(`<g opacity="${op}">`);
      out.push(`<rect x="${r.x}" y="${r.y}" width="${r.w}" height="${r.h}" fill="${fill(it)}" data-k="${k}"/>`);
      if (it.kind === "tail" && r.w > 4 && r.h > 4) {
        // size distribution of the long tail: lighter = smaller files
        let off = 0; const horiz = r.w >= r.h;
        it.bands.forEach((b, i) => {
          const len = (horiz ? r.w : r.h) * b.frac, a = 0.08 + 0.1 * i;
          out.push(horiz ? `<rect x="${r.x + off}" y="${r.y}" width="${len}" height="${r.h}" fill="#fff" fill-opacity="${a}" data-k="${k}"/>` : `<rect x="${r.x}" y="${r.y + off}" width="${r.w}" height="${len}" fill="#fff" fill-opacity="${a}" data-k="${k}"/>`);
          off += len;
        });
      }
      if (o.cushion !== false && it.kind !== "pending" && it.kind !== "hidden") out.push(`<rect x="${r.x}" y="${r.y}" width="${r.w}" height="${r.h}" fill="url(#cush2)" pointer-events="none"/>`);
      texture(it, r.x, r.y, r.w, r.h, k);
      out.push(`<rect x="${r.x}" y="${r.y}" width="${r.w}" height="${r.h}" fill="none" stroke="#0c0e13" stroke-width=".5" pointer-events="none"/>`);
      if (it.partial) out.push(`<rect x="${r.x + 1}" y="${r.y + 1}" width="${Math.max(0, r.w - 2)}" height="${Math.max(0, r.h - 2)}" fill="none" stroke="#e6e9ef" stroke-dasharray="4 3" pointer-events="none"/>`);
      if (level <= o.hdrLevels + 1 && r.w > 56 && r.h > 18) {
        const light = it.kind === "pending" || it.kind === "hidden";
        out.push(`<text x="${r.x + 4}" y="${r.y + 13}" ${light ? 'style="fill:#aeb5c4"' : ""}>${esc(clip(it.name + (it.kind === "folder" ? "/" : ""), r.w - 8))}</text>`);
        if (r.h > 32) out.push(`<text x="${r.x + 4}" y="${r.y + 26}" style="opacity:.75${light ? ";fill:#aeb5c4" : ""}">${M.fmtBytes(it.bytes)}${it.partial ? " …" : ""}</text>`);
      }
      out.push(`</g>`);
    };

    const draw = (its, x, y, w, h, level) => {
      const rects = M.squarify(its.map((i) => Math.max(i.bytes, 1)), x, y, w, h);
      its.forEach((it, i) => {
        const r = rects[i];
        if (r.w < 0.4 || r.h < 0.4) return;
        const k = reg.push({ it, r, level }) - 1;
        const header = level <= o.hdrLevels;
        const HDR = header ? 15 : 0, PAD = header ? 2 : 1;
        const canNest = r.w > (header ? 30 : 6) && r.h > HDR + (header ? 12 : 6);
        if (it.kind === "folder" && canNest) {
          const kids = itemsOf(it.node, o);
          if (kids.length) {
            out.push(`<rect x="${r.x}" y="${r.y}" width="${r.w}" height="${r.h}" fill="${header ? "#1b1f29" : "#0c0e13"}" data-k="${k}"/>`);
            if (header) {
              out.push(`<rect x="${r.x}" y="${r.y}" width="${r.w}" height="${HDR - 1}" fill="#262b37" data-k="${k}"/>`);
              out.push(`<text class="hd" x="${r.x + 4}" y="${r.y + 11}">${esc(clip(`${it.name}  ${M.fmtBytes(it.bytes)}${it.partial ? " …" : ""}`, r.w - 8))}</text>`);
            }
            draw(kids, r.x + PAD, r.y + HDR, r.w - 2 * PAD, r.h - HDR - PAD, level + 1);
            if (it.partial) out.push(`<rect x="${r.x + .5}" y="${r.y + .5}" width="${r.w - 1}" height="${r.h - 1}" fill="none" stroke="#c9cfdb" stroke-dasharray="4 3" pointer-events="none"/>`);
            return;
          }
        }
        if (it.kind === "group" && r.w * r.h > 900 && r.w > 14 && r.h > 14) {
          // a type group is a frame holding its largest files and a banded tail
          const g = groupFiles(it), parts = [...g.top, ...(g.tail ? [g.tail] : [])];
          out.push(`<rect x="${r.x}" y="${r.y}" width="${r.w}" height="${r.h}" fill="#0c0e13" data-k="${k}"/>`);
          const sub = M.squarify(parts.map((p) => Math.max(p.bytes, 1)), r.x + 1, r.y + 1, r.w - 2, r.h - 2);
          parts.forEach((p, j) => { if (sub[j].w >= 0.4 && sub[j].h >= 0.4) leaf(p, sub[j], reg.push({ it: p, r: sub[j], level: level + 1, group: it }) - 1, level + 1); });
          return;
        }
        leaf(it, r, k, level);
      });
    };
    draw(itemsOf(node, o), 0, 0, W, H, 1);
    if (o.selected) {
      const q = reg.find((e) => e.it === o.selected || (e.it.kind === "folder" && o.selected.kind === "folder" && e.it.node === o.selected.node) || (e.it.kind === "gfile" && o.selected.kind === "gfile" && e.it.name === o.selected.name && e.it.parent === o.selected.parent));
      if (q) out.push(`<rect x="${q.r.x + 1}" y="${q.r.y + 1}" width="${Math.max(0, q.r.w - 2)}" height="${Math.max(0, q.r.h - 2)}" fill="none" stroke="#ffd866" stroke-width="2.5" pointer-events="none"/>`);
    }
    svg.innerHTML = out.join("");
  }
  const clip = (s, px) => { const n = Math.floor(px / 6.2); return s.length <= n ? s : n > 2 ? s.slice(0, n - 1) + "…" : ""; };

  // ---------------------------------------------------------- descriptions (T3 feedback: status first on line 2)
  function pathOf(it) {
    if (it.kind === "folder") return it.node.path;
    const base = it.parent.path === "/" ? "" : it.parent.path;
    if (it.kind === "file" || it.kind === "gfile") return `${base}/${it.name}`;
    if (it.kind === "group" || it.kind === "tail") return `${base}/*.${it.ext}`;
    return `${base}/ (${it.name})`;
  }
  function datasetOf(it) {
    const n = it.kind === "folder" ? it.node : it.parent;
    for (let c = n; c; c = c.parent == null ? null : M.nodes[c.parent]) { const d = M.datasets.find((x) => x.node === c && x.referenced > 0); if (d) return d; }
    return null;
  }
  function parts(it) {
    const st = stOf(it), reps = repsOf(it);
    return {
      status: `${chip(st)} ${reps.length ? esc(reps.join(", ")) : "<span class='bad'>no replication</span>"}`,
      size: `${M.fmtBytes(it.bytes)}${it.partial ? " so far" : ""} logical`,
      type: it.kind === "folder" ? `mostly .${M.domExt(it.node)}` : it.kind === "pending" || it.kind === "hidden" ? it.name : `.${it.ext} · ${M.CATS[M.catOf(it.ext)].label}`,
      count: it.kind === "folder" ? `${M.fmtCount(it.node.tot.files)} files · ${M.fmtCount(it.node.tot.folders)} folders` : it.count ? `${M.fmtCount(it.count)} files` : it.kind === "pending" || it.kind === "hidden" ? "" : "1 file",
      dataset: datasetOf(it)?.name || "",
    };
  }
  const dot = " <span class='m'>·</span> ";
  function line2(it) { const p = parts(it); return [p.status, p.size, p.type, p.count].filter(Boolean).join(dot); }

  // ---------------------------------------------------------- middle-collapse breadcrumb (L3 feedback)
  function crumb(el, node, onNav) {
    const chain = []; for (let c = node; c; c = c.parent == null ? null : M.nodes[c.parent]) chain.unshift(c);
    let segs = chain.map((c) => ({ c }));
    if (chain.length > 7) {
      const ds = [...chain].reverse().find((c) => dsRoots.has(c.id) && c !== node);
      const keepHead = ds ? chain.indexOf(ds) : 1;
      const tail = chain.slice(-3), mid = chain.slice(keepHead + 1, chain.length - 3);
      if (mid.length > 1) segs = [...chain.slice(0, keepHead + 1).map((c) => ({ c })), { mid }, ...tail.map((c) => ({ c }))];
    }
    el.innerHTML = segs.map((s) => s.mid ? `<span class="seg" data-mid="1" title="${esc(s.mid.map((c) => c.name).join("/"))}">… ${s.mid.length} levels</span><span class="sep">/</span>` :
      `<span class="seg ${s.c === node ? "cur" : ""}" data-id="${s.c.id}">${esc(s.c.parent == null ? "/" : s.c.name)}${dsRoots.has(s.c.id) && s.c.parent != null ? '<sup class="muted" title="dataset"> ds</sup>' : ""}</span>${s.c !== node && s.c.parent != null ? '<span class="sep">/</span>' : ""}`).join("");
    el.querySelectorAll(".seg[data-id]").forEach((s) => s.onclick = () => onNav(M.nodes[+s.dataset.id]));
    const m = el.querySelector(".seg[data-mid]"); if (m) m.onclick = () => { el.innerHTML = chain.map((c) => `<span class="seg ${c === node ? "cur" : ""}" data-id="${c.id}">${esc(c.parent == null ? "/" : c.name)}</span>`).join('<span class="sep">/</span>'); el.querySelectorAll(".seg[data-id]").forEach((s) => s.onclick = () => onNav(M.nodes[+s.dataset.id])); };
  }

  // mini map: crumb + map + readout
  function mini(el, start, o) {
    o = { height: 380, hdrLevels: 2, filter: new Set(), ...o };
    let node = M.byPath.get(start); const reg = [];
    el.classList.add("mini");
    el.innerHTML = `<div class="crumb"></div><svg></svg><div class="readout"><span class="m">hover</span></div>`;
    const svg = el.querySelector("svg"), ro = el.querySelector(".readout");
    const draw = () => { UI2.render(svg, node, o, reg); UI2.crumb(el.querySelector(".crumb"), node, (n) => { node = n; draw(); }); };
    svg.onmousemove = (e) => { const k = e.target.getAttribute("data-k"); if (k == null) return; const it = reg[+k].it; ro.innerHTML = `<div class="p">${esc(UI2.pathOf(it))}</div><div class="m">${UI2.line2(it)}</div>`; };
    svg.ondblclick = (e) => { const k = e.target.getAttribute("data-k"); if (k == null) return; const it = reg[+k].it; const t = it.kind === "folder" ? it.node : it.parent; if (t && t !== node) { const c = []; for (let x = t; x && x !== node; x = M.nodes[x.parent]) c.unshift(x); node = c[0] || t; draw(); } };
    svg.oncontextmenu = (e) => { e.preventDefault(); if (node.parent != null) { node = M.nodes[node.parent]; draw(); } };
    let rt; new ResizeObserver(() => { clearTimeout(rt); rt = setTimeout(() => UI2.render(svg, node, o, reg), 80); }).observe(svg);
    draw();
    return { set: (p) => { Object.assign(o, p); draw(); } };
  }

  return { mini, parts, datasetOf, render, itemsOf, splitBar, groupFiles, scanAt, crumb, line2, pathOf, chip, stOf, repsOf, statusSetOf, dsRoots, RANK };
})();
