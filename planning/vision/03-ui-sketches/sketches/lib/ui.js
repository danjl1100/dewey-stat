// Shared widgets: treemap, breadcrumb, readouts, key/stats panels, scan simulation.
// Each variant is a TM.widget(el, opts) call; opts change one design axis at a time.
"use strict";

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const h = (html) => { const t = document.createElement("template"); t.innerHTML = html.trim(); return t.content.firstChild; };

const UI = (() => {
  const S = M.STATUS;
  const chip = (st) => `<span class="chip" style="background:${S[st].color}">${S[st].short}</span>`;

  // ---------------------------------------------------------- scan simulation (UI6, onboarding)
  // Each top folder of a dataset gets a finish time in [0,1]; at time T, unfinished subtrees are not walked.
  // Dataset roots are never pending: zfs list knows them before the walk starts.
  const finish = new Map();
  const dsRoots = new Set(M.datasets.filter((d) => d.node).map((d) => d.node.id));
  {
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const holdsDs = new Set(); for (const id of dsRoots) for (let c = M.nodes[id]; c; c = c.parent == null ? null : M.nodes[c.parent]) holdsDs.add(c.id);
    for (const n of M.nodes) if (n.parent != null && dsRoots.has(n.parent) && !holdsDs.has(n.id)) finish.set(n.id, Math.pow(rnd(), 0.7));
  }
  const dsRootOf = (n) => { let c = n; while (c && !dsRoots.has(c.id)) c = c.parent == null ? null : M.nodes[c.parent]; return c; };
  function scanState(T) {
    if (T == null || T >= 1) return null;
    const unwalked = new Set(), pending = new Map(), disp = new Map(), partial = new Set();
    const mark = (n, hidden) => {
      const f = finish.get(n.id), un = hidden || (f != null && f > T);
      if (un) {
        unwalked.add(n.id);
        if (!hidden) { const r = dsRootOf(n); pending.set(r.id, (pending.get(r.id) || 0) + n.tot.bytes); }
      }
      for (const c of n.children) mark(c, un);
    };
    mark(M.root(), false);
    // displayed size: walked bytes plus pending space of datasets inside (known from zfs list)
    const size = (n) => {
      if (unwalked.has(n.id)) return 0;
      let b = pending.get(n.id) || 0;
      for (const x of n.files) b += x.bytes; for (const x of n.rest) b += x.bytes;
      for (const c of n.children) b += size(c);
      disp.set(n.id, b);
      if ([...unwalked].length && hasPending(n)) partial.add(n.id);
      return b;
    };
    const hasPending = (n) => n.children.some((c) => unwalked.has(c.id) || partial.has(c.id));
    size(M.root());
    return { T, unwalked, pending, disp, partial };
  }

  // ---------------------------------------------------------- items with variant transforms
  function itemsFor(node, o) {
    let its = M.items(node, { hideCaches: o.hideCaches });
    if (o.scan) {
      its = its.filter((i) => i.kind !== "folder" || !o.scan.unwalked.has(i.node.id)).map((i) =>
        i.kind === "folder" ? { ...i, bytes: o.scan.disp.get(i.node.id), partial: o.scan.partial.has(i.node.id) } : i);
      const pend = o.scan.pending.get(node.id) || 0;
      if (pend > 0) its.push({ kind: "pending", name: "not walked yet (zfs list total − walked)", bytes: pend, ext: "", status: node.own, parent: node });
      its = its.filter((i) => i.bytes > 0).sort((a, b) => b.bytes - a.bytes);
    }
    const loose = its.filter((i) => i.kind === "file" || i.kind === "group");
    if (o.loose === "single" && loose.length > 1) {
      const tot = loose.reduce((a, i) => a + i.bytes, 0), cnt = loose.reduce((a, i) => a + (i.count || 1), 0);
      const byExt = {}; for (const i of loose) byExt[i.ext] = (byExt[i.ext] || 0) + i.bytes;
      its = its.filter((i) => !loose.includes(i));
      its.push({ kind: "loose", name: `${M.fmtCount(cnt)} files here`, bytes: tot, byExt, ext: Object.entries(byExt).sort((a, b) => b[1] - a[1])[0][0], status: node.own, parent: node });
      its.sort((a, b) => b.bytes - a.bytes);
    }
    if (o.loose === "threshold") {
      const tot = its.reduce((a, i) => a + i.bytes, 0), cut = tot * 0.004;
      const small = its.filter((i) => i.bytes < cut);
      if (small.length > 1) {
        const sb = small.reduce((a, i) => a + i.bytes, 0);
        its = its.filter((i) => i.bytes >= cut);
        its.push({ kind: "small", name: `${small.length} smaller items`, bytes: sb, ext: "", status: node.own, parent: node, members: small });
      }
    }
    return its;
  }

  // ---------------------------------------------------------- colors
  function fillFor(it, o) {
    if (it.kind === "hidden") return "url(#unk)";
    if (it.kind === "pending") return "url(#pend)";
    if (it.kind === "small") return "#3a4150";
    if (o.colorMode === "status") return S[it.kind === "folder" ? it.node.status : it.status].color;
    return M.colorOf(it.ext, o.colorMode || "category");
  }
  function bandsFor(it, o) {
    // ordered [color, weight] list for a leaf rectangle that stands for many files
    if (o.colorMode === "status" && it.kind === "folder" && it.node.status === "mixed")
      return M.STATUS_KEYS.map((k) => [S[k].color, it.node.tot.byStatus[k]]).filter((x) => x[1] > 0);
    if (o.folderFill !== "bands") return null;
    let byExt = it.kind === "folder" ? Object.fromEntries(Object.entries(it.node.tot.byExt).map(([e, v]) => [e, v.bytes])) : it.byExt;
    if (!byExt) return null;
    const ents = Object.entries(byExt).sort((a, b) => b[1] - a[1]);
    const byColor = new Map();
    for (const [e, b] of ents) { const c = M.colorOf(e, o.colorMode || "category"); byColor.set(c, (byColor.get(c) || 0) + b); }
    return [...byColor.entries()].slice(0, 6);
  }

  // ---------------------------------------------------------- svg render
  const DEFS = `<defs>
    <pattern id="hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="2.2" height="6" fill="#fff" fill-opacity=".55"/></pattern>
    <pattern id="dots" width="6" height="6" patternUnits="userSpaceOnUse"><circle cx="3" cy="3" r="1" fill="#fff" fill-opacity=".55"/></pattern>
    <pattern id="unk" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="8" height="8" fill="#2a2f3a"/><rect width="1.5" height="8" fill="#4a5162"/></pattern>
    <pattern id="pend" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)"><rect width="10" height="10" fill="#1d2230"/><rect width="4" height="10" fill="#262c3b"/></pattern>
    <linearGradient id="cush" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".28"/><stop offset=".55" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".35"/></linearGradient>
  </defs>`;

  function render(svg, node, o, reg) {
    const W = svg.clientWidth || 600, H = o.height;
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    svg.setAttribute("height", H);
    const out = [DEFS];
    reg.length = 0;
    const HDR = o.labels === false ? 3 : 15, PAD = 2;
    const maxDepth = o.depth === "full" ? 99 : (o.depth || 1);

    const leafDecor = (it, x, y, w, hh, k) => {
      const st = it.kind === "folder" ? it.node.status : it.status;
      const sm = o.statusMode;
      if (sm === "hatch" && it.kind !== "hidden" && it.kind !== "pending") {
        const own = it.kind === "folder" ? it.node.tot.byStatus : null;
        if (st === "none") out.push(`<rect x="${x}" y="${y}" width="${w}" height="${hh}" fill="url(#hatch)" data-k="${k}"/>`);
        else if (st === "mirror" || st === "backup") out.push(`<rect x="${x}" y="${y}" width="${w}" height="${hh}" fill="url(#dots)" data-k="${k}"/>`);
        else if (st === "mixed" && own) {
          // hatch the unprotected share as a band along the bottom
          const f = own.none / it.node.tot.bytes;
          if (f > 0.01) out.push(`<rect x="${x}" y="${y + hh * (1 - f)}" width="${w}" height="${hh * f}" fill="url(#hatch)" data-k="${k}"/>`);
        }
      }
      if (sm === "outline") out.push(`<rect x="${x + 1}" y="${y + 1}" width="${Math.max(0, w - 2)}" height="${Math.max(0, hh - 2)}" fill="none" stroke="${S[st].color}" stroke-width="2" pointer-events="none"/>`);
      if (sm === "corner" && w > 8 && hh > 8) out.push(`<rect x="${x}" y="${y}" width="${Math.min(w, 5)}" height="${hh}" fill="${S[st].color}" pointer-events="none"/>`);
    };

    const leafOpacity = (it) => {
      const st = it.kind === "folder" ? it.node.status : it.status;
      let op = 1;
      if (o.statusMode === "dim") op = st === "both" ? 0.22 : st === "mirror" || st === "backup" ? 0.55 : st === "mixed" ? 0.75 : 1;
      if (o.filter === "unprotected" && st !== "none" && st !== "mixed") op = Math.min(op, 0.12);
      if (o.filter === "protected" && st === "none") op = Math.min(op, 0.12);
      if (o.highlightExt && it.ext !== o.highlightExt && !(it.kind === "folder" && it.node.tot.byExt[o.highlightExt])) op = Math.min(op, 0.15);
      return op;
    };

    const draw = (n, x, y, w, hh, level) => {
      const its = itemsFor(n, o);
      const vals = its.map((i) => Math.max(i.bytes, 1));
      const rects = M.squarify(vals, x, y, w, hh);
      its.forEach((it, i) => {
        const r = rects[i];
        if (r.w < 0.5 || r.h < 0.5) return;
        const k = reg.push({ it, r, level }) - 1;
        const nest = it.kind === "folder" && level < maxDepth && r.w > 28 && r.h > HDR + 14 && it.node.children.length + it.node.files.length + it.node.rest.length > 0;
        if (nest) {
          const st = it.node.status;
          const hdrFill = o.statusMode === "header" ? S[st].color : "#2a303d";
          out.push(`<rect x="${r.x}" y="${r.y}" width="${r.w}" height="${r.h}" fill="#1b1f29" stroke="#0c0e13" stroke-width="1" data-k="${k}"${o.statusMode === "outline" ? ` style="stroke:${S[st].color};stroke-width:2"` : ""}/>`);
          if (HDR > 3) {
            out.push(`<rect x="${r.x}" y="${r.y}" width="${r.w}" height="${HDR - 1}" fill="${hdrFill}" data-k="${k}"/>`);
            const lbl = `${it.name}  ${M.fmtBytes(it.bytes)}${it.partial ? " ≥" : ""}`;
            out.push(`<text class="hd" x="${r.x + 4}" y="${r.y + 11}" ${o.statusMode === "header" ? 'style="fill:#0b0d12;font-weight:600"' : ""}>${esc(clip(lbl, r.w - 8, 6))}</text>`);
          }
          draw(it.node, r.x + PAD, r.y + HDR, r.w - 2 * PAD, r.h - HDR - PAD, level + 1);
          if (it.partial) out.push(`<rect x="${r.x + .5}" y="${r.y + .5}" width="${r.w - 1}" height="${r.h - 1}" fill="none" stroke="#c9cfdb" stroke-dasharray="4 3" pointer-events="none"/>`);
          return;
        }
        const op = leafOpacity(it);
        const bands = bandsFor(it, o);
        out.push(`<g opacity="${op}">`);
        if (bands && r.w > 3 && r.h > 3) {
          const tot = bands.reduce((a, b) => a + b[1], 0); let off = 0;
          const horiz = r.w >= r.h;
          for (const [c, b] of bands) {
            const len = (horiz ? r.w : r.h) * b / tot;
            out.push(horiz ? `<rect x="${r.x + off}" y="${r.y}" width="${len}" height="${r.h}" fill="${c}" data-k="${k}"/>` :
              `<rect x="${r.x}" y="${r.y + off}" width="${r.w}" height="${len}" fill="${c}" data-k="${k}"/>`);
            off += len;
          }
        } else {
          out.push(`<rect x="${r.x}" y="${r.y}" width="${r.w}" height="${r.h}" fill="${fillFor(it, o)}" data-k="${k}"/>`);
        }
        if (o.cushion) out.push(`<rect x="${r.x}" y="${r.y}" width="${r.w}" height="${r.h}" fill="url(#cush)" pointer-events="none"/>`);
        out.push(`<rect x="${r.x}" y="${r.y}" width="${r.w}" height="${r.h}" fill="none" stroke="#0c0e13" stroke-width="${o.cushion ? 0.4 : 1}" pointer-events="none"/>`);
        leafDecor(it, r.x, r.y, r.w, r.h, k);
        if (it.partial) out.push(`<rect x="${r.x + 1}" y="${r.y + 1}" width="${r.w - 2}" height="${r.h - 2}" fill="none" stroke="#e6e9ef" stroke-dasharray="4 3" pointer-events="none"/>`);
        if (o.labels !== false && r.w > 46 && r.h > 16) {
          const light = it.kind === "hidden" || it.kind === "pending" || it.kind === "small";
          out.push(`<text x="${r.x + 4}" y="${r.y + 13}" ${light ? 'style="fill:#aeb5c4"' : ""}>${esc(clip(it.name + (it.kind === "folder" ? "/" : ""), r.w - 8, 6.2))}</text>`);
          if (r.h > 30) out.push(`<text x="${r.x + 4}" y="${r.y + 26}" style="opacity:.75${light ? ";fill:#aeb5c4" : ""}">${M.fmtBytes(it.bytes)}${it.partial ? " ≥" : ""}</text>`);
        }
        out.push(`</g>`);
      });
    };
    draw(node, 0, 0, W, H, 1);
    svg.innerHTML = out.join("");
  }
  const clip = (s, px, cw) => { const n = Math.floor(px / cw); return s.length <= n ? s : n > 2 ? s.slice(0, n - 1) + "…" : ""; };

  // ---------------------------------------------------------- describing an item
  function itemPath(it) {
    if (it.kind === "folder") return it.node.path;
    const base = it.parent.path === "/" ? "" : it.parent.path;
    if (it.kind === "file") return `${base}/${it.name}`;
    if (it.kind === "group") return `${base}/*.${it.ext}`;
    return `${base}/ (${it.name})`;
  }
  function describe(it) {
    const st = it.kind === "folder" ? it.node.status : it.status;
    const ty = it.kind === "folder" ? `mostly .${M.domExt(it.node)}, ${M.fmtCount(it.node.tot.files)} files` :
      it.kind === "group" ? `${M.fmtCount(it.count)} files .${it.ext}` : it.kind === "file" ? `.${it.ext} · ${M.CATS[M.catOf(it.ext)].label}` : it.name;
    const reps = it.kind === "folder" ? it.node.reps : it.parent?.reps || [];
    return { path: itemPath(it), size: M.fmtBytes(it.bytes) + (it.partial ? " (partial)" : ""), type: ty, status: st, reps };
  }

  // ---------------------------------------------------------- breadcrumb
  function crumb(el, node, onNav, o = {}) {
    const chain = []; for (let c = node; c; c = c.parent == null ? null : M.nodes[c.parent]) chain.unshift(c);
    let segs = chain.map((c) => ({ c, label: c.parent == null ? "/" : c.name }));
    if (o.collapse && segs.length > o.collapse) segs = [segs[0], { ellipsis: chain.slice(1, segs.length - o.collapse + 2) }, ...segs.slice(segs.length - o.collapse + 2)];
    el.innerHTML = segs.map((s, i) => s.ellipsis ? `<span class="seg" data-i="e" title="${esc(s.ellipsis.map((c) => c.name).join("/"))}">…</span><span class="sep">/</span>` :
      `<span class="seg ${s.c === node ? "cur" : ""}" data-id="${s.c.id}">${esc(s.label)}</span>${i && s.c !== node ? '<span class="sep">/</span>' : ""}`).join("")
      + `<span class="tot">${M.fmtBytes(node.tot.bytes)} logical · ${M.fmtCount(node.tot.files)} files</span>`;
    el.querySelectorAll(".seg[data-id]").forEach((s) => s.onclick = () => onNav(M.nodes[+s.dataset.id]));
    const e = el.querySelector('.seg[data-i="e"]'); if (e) e.onclick = () => { o.collapse = 99; crumb(el, node, onNav, o); };
  }

  // ---------------------------------------------------------- key / stats panels
  function typeRows(node, limit, o) {
    const ents = Object.entries(node.tot.byExt).sort((a, b) => b[1].bytes - a[1].bytes);
    const top = ents.slice(0, limit), rest = ents.slice(limit);
    const max = top[0]?.[1].bytes || 1;
    const rows = top.map(([e, v]) => `<tr class="hov ${o.highlightExt && o.highlightExt !== e ? "dim" : ""}" data-ext="${esc(e)}"><td><span class="sw" style="background:${M.colorOf(e, o.colorMode === "status" ? "category" : o.colorMode)}"></span>.${esc(e)}</td>
      <td style="width:40%"><div class="bar"><i style="width:${(100 * v.bytes / max).toFixed(1)}%;background:${M.colorOf(e, o.colorMode === "status" ? "category" : o.colorMode)}"></i></div></td>
      <td class="n">${M.fmtBytes(v.bytes)}</td><td class="n">${M.fmtCount(v.count)}</td></tr>`);
    if (rest.length) rows.push(`<tr><td class="muted">${rest.length} more</td><td></td><td class="n">${M.fmtBytes(rest.reduce((a, r) => a + r[1].bytes, 0))}</td><td class="n">${M.fmtCount(rest.reduce((a, r) => a + r[1].count, 0))}</td></tr>`);
    return `<table>${rows.join("")}</table>`;
  }
  function statusStack(node) {
    const t = node.tot.bytes || 1;
    return `<div class="stack">${M.STATUS_KEYS.map((k) => `<i title="${S[k].label}: ${M.fmtBytes(node.tot.byStatus[k])}" style="width:${M.pct(node.tot.byStatus[k], t)}%;background:${S[k].color}"></i>`).join("")}</div>
      <table>${M.STATUS_KEYS.map((k) => `<tr><td><span class="sw" style="background:${S[k].color}"></span>${S[k].label}</td><td class="n">${M.fmtBytes(node.tot.byStatus[k])}</td><td class="n">${M.pct(node.tot.byStatus[k], t).toFixed(0)}%</td></tr>`).join("")}</table>`;
  }
  function repRows(node) {
    return `<table>${M.D.replications.map((r) => `<tr><td title="${esc(r.description)}">${esc(r.name)} <span class="muted">${r.kind}</span></td><td class="n">${M.fmtBytes(node.tot.byRep[r.name] || 0)}</td></tr>`).join("")}</table>`;
  }
  function catStack(node, o) {
    const byCat = {}; for (const [e, v] of Object.entries(node.tot.byExt)) { const c = M.catOf(e); byCat[c] = (byCat[c] || 0) + v.bytes; }
    const ents = Object.entries(byCat).sort((a, b) => b[1] - a[1]), t = node.tot.bytes || 1;
    return { bar: `<div class="stack">${ents.map(([c, b]) => `<i title="${M.CATS[c].label} ${M.fmtBytes(b)}" style="width:${M.pct(b, t)}%;background:${M.CATS[c].color}"></i>`).join("")}</div>`,
      legend: `<div class="legend-inline">${ents.map(([c, b]) => `<span><span class="sw" style="background:${M.CATS[c].color}"></span>${M.CATS[c].label} <b>${M.fmtBytes(b)}</b></span>`).join("")}</div>` };
  }
  function legendFor(o) {
    if (o.colorMode === "status") return `<div class="legend-inline">${Object.entries(S).map(([k, s]) => `<span><span class="sw" style="background:${s.color}"></span>${s.label}</span>`).join("")}</div>`;
    if (o.colorMode === "topN") return `<div class="legend-inline">${M.topExts().map((e) => `<span><span class="sw" style="background:${M.colorOf(e, "topN")}"></span>.${e}</span>`).join("")}<span><span class="sw" style="background:#4a5262"></span>other</span></div>`;
    return `<div class="legend-inline">${Object.values(M.CATS).map((c) => `<span><span class="sw" style="background:${c.color}"></span>${c.label}</span>`).join("")}</div>`;
  }
  function statusLegend(o) {
    if (!o.statusMode || o.statusMode === "none") return "";
    const sw = (k) => o.statusMode === "hatch" ? (k === "none" ? "hatched" : k === "both" ? "plain" : k === "mixed" ? "hatched band = unprotected share" : "dotted")
      : o.statusMode === "dim" ? (k === "none" ? "bright" : k === "both" ? "faint" : "half") : "";
    return `<div class="legend-inline" style="margin-top:3px">status: ${Object.entries(S).map(([k, s]) => `<span><span class="sw" style="background:${s.color}"></span>${s.short}${sw(k) ? ` <i>(${sw(k)})</i>` : ""}</span>`).join("")}</div>`;
  }

  // ---------------------------------------------------------- widget
  // opts: start (path), height, depth, colorMode, folderFill, statusMode, loose, labels, cushion,
  //       readout: bar|tooltip|none, key: side|bottom|overlay|legend|none, sideTree, crumbCollapse, controls, scanT
  function widget(el, opts) {
    const o = { height: 360, depth: 2, colorMode: "category", statusMode: "none", readout: "bar", key: "legend", ...opts };
    let node = M.byPath.get(o.start || "/tank");
    const reg = [];
    el.classList.add("tm");
    el.innerHTML = `<div class="crumb"></div>${o.controls ? '<div class="toggles ctl"></div>' : ""}<div class="row"><div class="mapwrap"><svg></svg><div class="ovl"></div></div>${o.key === "side" ? '<div class="key side"></div>' : ""}${o.sideTree ? '<div class="key side stree scroll"></div>' : ""}</div>${o.readout === "bar" ? '<div class="readout"><span class="m">hover a rectangle</span></div>' : ""}${o.key === "bottom" || o.key === "legend" ? '<div class="key bottom"></div>' : ""}`;
    const svg = el.querySelector("svg"), cr = el.querySelector(".crumb"), ro = el.querySelector(".readout");
    const key = el.querySelector(".key.side:not(.stree)") || el.querySelector(".key.bottom"), ovl = el.querySelector(".ovl"), stree = el.querySelector(".stree");
    let tip = null, hoverK = -1;
    if (o.scanT != null) o.scan = scanState(o.scanT);

    const nav = (n) => { node = n; o.highlightExt = null; draw(); };
    const draw = () => {
      render(svg, node, o, reg);
      crumb(cr, node, nav, { collapse: o.crumbCollapse });
      drawKey(); drawControls(); drawTree();
    };
    const drawControls = () => {
      const c = el.querySelector(".ctl"); if (!c) return;
      const b = (id, label, on) => `<button data-c="${id}" class="${on ? "on" : ""}">${label}</button>`;
      c.innerHTML = (o.controls.includes("color") ? b("color", o.colorMode === "status" ? "color: status" : "color: type", o.colorMode === "status") : "")
        + (o.controls.includes("filter") ? ["all", "unprotected", "protected"].map((f) => b("f:" + f, f, (o.filter || "all") === f)).join("") : "")
        + (o.controls.includes("cache") ? b("cache", o.hideCaches ? "caches hidden" : "caches shown", o.hideCaches) : "");
      c.querySelectorAll("button").forEach((x) => x.onclick = () => {
        const d = x.dataset.c;
        if (d === "color") o.colorMode = o.colorMode === "status" ? "category" : "status";
        else if (d.startsWith("f:")) o.filter = d.slice(2);
        else if (d === "cache") o.hideCaches = !o.hideCaches;
        draw();
      });
    };
    const drawKey = () => {
      if (o.key === "side") {
        key.innerHTML = `<h4>file types · logical size · count</h4>${typeRows(node, 9, o)}
          <h4>protection</h4>${statusStack(node)}
          <h4>covered by replication</h4>${repRows(node)}
          ${node.tot.cacheBytes ? `<h4>caches</h4><div class="muted">${M.fmtBytes(node.tot.cacheBytes)} in ${M.fmtCount(node.tot.cacheFiles)} files ${o.hideCaches ? "(hidden)" : ""}</div>` : ""}`;
        key.querySelectorAll("tr[data-ext]").forEach((tr) => {
          tr.onmouseenter = () => { o.highlightExt = tr.dataset.ext; render(svg, node, o, reg); key.querySelectorAll("tr[data-ext]").forEach((t) => t.classList.toggle("dim", t !== tr)); };
          tr.onmouseleave = () => { o.highlightExt = null; render(svg, node, o, reg); key.querySelectorAll("tr[data-ext]").forEach((t) => t.classList.remove("dim")); };
        });
      } else if (o.key === "bottom") {
        const cs = catStack(node, o);
        const t = node.tot.bytes || 1;
        key.innerHTML = `${cs.bar}${cs.legend}<div class="stack" style="height:8px;margin-top:6px">${M.STATUS_KEYS.map((k) => `<i style="width:${M.pct(node.tot.byStatus[k], t)}%;background:${S[k].color}"></i>`).join("")}</div>
          <div class="legend-inline">${M.STATUS_KEYS.map((k) => `<span><span class="sw" style="background:${S[k].color}"></span>${S[k].short} <b>${M.fmtBytes(node.tot.byStatus[k])}</b></span>`).join("")}</div>`;
      } else if (o.key === "legend") {
        key.innerHTML = legendFor(o) + statusLegend(o);
      }
      if (o.key === "overlay") {
        ovl.innerHTML = `<div class="overlay-key">${legendFor(o)}<div style="margin-top:4px"><a href="#" class="more">details ▸</a></div></div>`;
        ovl.querySelector(".more").onclick = (e) => { e.preventDefault(); ovl.querySelector(".overlay-key").innerHTML = `<b>${esc(node.name)}</b>${typeRows(node, 6, o)}${statusStack(node)}<a href="#" class="less">close</a>`; ovl.querySelector(".less").onclick = (e2) => { e2.preventDefault(); drawKey(); }; };
      }
    };
    const drawTree = (hl) => {
      if (!stree) return;
      // linked linear tree: ancestors of the current folder plus its children; highlights the hovered chain
      const rows = [];
      const chain = []; for (let c = node; c; c = c.parent == null ? null : M.nodes[c.parent]) chain.unshift(c);
      chain.forEach((c, i) => rows.push(`<tr class="click" data-id="${c.id}"><td style="padding-left:${i * 8}px">▾ ${esc(c.parent == null ? "/" : c.name)}</td><td class="n">${M.fmtBytes(c.tot.bytes)}</td></tr>`));
      const hlChain = new Set(); for (let c = hl; c; c = c.parent == null ? null : M.nodes[c.parent]) hlChain.add(c.id);
      const kids = [...node.children].sort((a, b) => b.tot.bytes - a.tot.bytes).slice(0, 40);
      for (const c of kids) {
        rows.push(`<tr class="click" data-id="${c.id}" ${hlChain.has(c.id) ? 'style="background:#8ab4ff30"' : ""}><td style="padding-left:${chain.length * 8}px">▸ ${esc(c.name)}</td><td class="n">${M.fmtBytes(c.tot.bytes)}</td></tr>`);
        if (hlChain.has(c.id) && hl !== c) {
          // show the hovered descendant path under it
          const sub = []; for (let d = hl; d && d !== c; d = M.nodes[d.parent]) sub.unshift(d);
          sub.forEach((d, j) => rows.push(`<tr style="background:#8ab4ff1c"><td style="padding-left:${(chain.length + j + 1) * 8}px">${j === sub.length - 1 ? "●" : "▾"} ${esc(d.name)}</td><td class="n">${M.fmtBytes(d.tot.bytes)}</td></tr>`));
        }
      }
      stree.innerHTML = `<h4>folder tree (linked)</h4><table>${rows.join("")}</table>`;
      stree.querySelectorAll("tr[data-id]").forEach((tr) => tr.onclick = () => nav(M.nodes[+tr.dataset.id]));
    };

    const hit = (e) => { const k = e.target.getAttribute && e.target.getAttribute("data-k"); return k == null ? null : reg[+k]; };
    svg.onmousemove = (e) => {
      const r = hit(e);
      if (!r) return;
      const d = describe(r.it);
      if (ro) ro.innerHTML = `<div class="p">${esc(d.path)}</div><div class="m">${d.size} · ${esc(d.type)} · ${chip(d.status)} ${d.reps.length ? esc(d.reps.join(", ")) : "<span class='bad'>no replication</span>"}</div>`;
      if (o.readout === "tooltip") {
        tip ||= document.body.appendChild(h('<div class="tip"></div>'));
        tip.style.display = "block";
        tip.innerHTML = `<div class="p">${esc(d.path)}</div><div>${d.size} · ${esc(d.type)}</div><div>${chip(d.status)} ${esc(d.reps.join(", ") || "no replication")}</div>`;
        const x = Math.min(e.clientX + 14, innerWidth - 430);
        tip.style.left = x + "px"; tip.style.top = (e.clientY + 16) + "px";
      }
      if (o.hoverOutline !== false && hoverK !== reg.indexOf(r)) {
        hoverK = reg.indexOf(r);
        svg.querySelector(".hl")?.remove();
        // outline hovered rect and its nested ancestors (the reactive path cue)
        const g = document.createElementNS("http://www.w3.org/2000/svg", "g"); g.setAttribute("class", "hl"); g.setAttribute("pointer-events", "none");
        const anc = o.depth > 1 || o.depth === "full" ? reg.filter((q) => q.it.kind === "folder" && q.level < r.level && r.r.x >= q.r.x - .1 && r.r.y >= q.r.y - .1 && r.r.x + r.r.w <= q.r.x + q.r.w + .1 && r.r.y + r.r.h <= q.r.y + q.r.h + .1) : [];
        for (const q of [...anc, r]) g.innerHTML += `<rect x="${q.r.x + 1}" y="${q.r.y + 1}" width="${Math.max(0, q.r.w - 2)}" height="${Math.max(0, q.r.h - 2)}" fill="none" stroke="#fff" stroke-width="${q === r ? 2 : 1}" stroke-opacity="${q === r ? 1 : .6}"/>`;
        svg.appendChild(g);
        if (stree) drawTree(r.it.kind === "folder" ? r.it.node : r.it.parent);
      }
    };
    svg.onmouseleave = () => { if (tip) tip.style.display = "none"; svg.querySelector(".hl")?.remove(); hoverK = -1; };
    svg.onclick = (e) => {
      const r = hit(e); if (!r) return;
      // drill into the outermost folder under the cursor (one level), like most treemaps
      const top = reg.find((q) => q.level === 1 && q.it.kind === "folder" && e.offsetX * (svg.viewBox.baseVal.width / svg.clientWidth) >= q.r.x && e.offsetX * (svg.viewBox.baseVal.width / svg.clientWidth) <= q.r.x + q.r.w && e.offsetY >= q.r.y && e.offsetY <= q.r.y + q.r.h);
      if (top) nav(top.it.node);
    };
    svg.oncontextmenu = (e) => { e.preventDefault(); if (node.parent != null) nav(M.nodes[node.parent]); };
    let rt; new ResizeObserver(() => { clearTimeout(rt); rt = setTimeout(() => render(svg, node, o, reg), 80); }).observe(svg);
    draw();
    return { nav, set: (p) => { Object.assign(o, p); if ("scanT" in p) o.scan = scanState(p.scanT); draw(); }, get node() { return node; } };
  }

  // ---------------------------------------------------------- page helpers
  function variant(container, tag, title, desc, pros = [], cons = []) {
    const v = h(`<div class="variant"><div class="vhead"><span class="tag">${tag}</span><h3>${title}</h3></div><div class="vdesc">${desc}</div><div class="body"></div>
      ${pros.length || cons.length ? `<div class="pc"><div>${pros.map((p) => `<div class="pro">${p}</div>`).join("")}</div><div>${cons.map((c) => `<div class="con">${c}</div>`).join("")}</div></div>` : ""}</div>`);
    container.appendChild(v);
    return v.querySelector(".body");
  }
  function siteHeader(active) {
    document.querySelectorAll("h2 .q").forEach((q) => { q.parentElement.id = q.textContent; });
    const pages = [["index.html", "overview"], ["treemap.html", "treemap"], ["tree.html", "folder tree"], ["onboarding.html", "onboarding & scan"], ["layout.html", "R2 layout"], ["replications.html", "R2 replications"]];
    document.body.prepend(h(`<header class="site"><b>dewey-stat · UI sketches</b><nav>${pages.map(([f, l]) => `<a href="${f}" class="${f === active ? "on" : ""}">${l}</a>`).join("")}</nav>
      <span class="muted" style="margin-left:auto;font-size:12px">synthetic host <code>${M.D.host}</code> · right-click goes up</span></header>`));
  }

  return { widget, variant, siteHeader, chip, describe, crumb, typeRows, statusStack, repRows, catStack, scanState, legendFor };
})();
