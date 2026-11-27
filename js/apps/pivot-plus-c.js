/* Pivot Plus C: result post-processing (def.px) for K.pivot: tidy-up, value filters, sorting, spacing, labels, extra totals,
   colour themes, conditional colours, titles and notes, transpose and column widths. Runs on the computed matrix, so a pivot
   stays a snapshot of values with a stored definition. */
(function () {
  'use strict';
  const P = K.pivot;
  if (!P || !P.POST) return;
  const F = K.formula, toNum = P.toNum, blank = P.blank, rnd = P.rnd;
  const REG = (P.REG = P.REG || { aggs: [], show: [], groups: [], derive: [], rowops: [], prep: [], themes: [], cf: [], post: [] });
  const fin = (x) => typeof x === 'number' && isFinite(x);
  const sum = (a) => a.reduce((s, x) => s + x, 0);
  const isVal = (c) => c && (c.k === 'val' || c.k === 'sub' || c.k === 'gt');
  const leaf = (E) => E && (E.type === 'leaf' || E.type === 'root');
  const mkc = (v, k, nf) => ({ v, k: k || 'lbl', nf: nf || '' });

  /* ---------- structure helpers ---------- */
  const rebuildRows = (res, spec) => {
    const hdr = res.matrix.slice(0, res.hdrRows), body = res.matrix.slice(res.hdrRows), nc = res.matrix[0] ? res.matrix[0].length : 0;
    const nb = [], nE = [], nIdx = {};
    spec.forEach((o, ni) => {
      if (o >= 0) { nb.push(body[o]); nE.push(res.rowE[o]); res.colE.forEach((G, ci) => { const k = o + ',' + ci; if (res.cellIdx[k]) nIdx[ni + ',' + ci] = res.cellIdx[k]; }); }
      else { nb.push(Array.from({ length: nc }, () => mkc('', 'lbl'))); nE.push({ type: 'blank', path: [], leaves: [] }); }
    });
    res.matrix = hdr.concat(nb); res.rowE = nE; res.cellIdx = nIdx;
  };
  const rebuildCols = (res, spec) => {
    const L = res.labelCols, nV = res.nV;
    res.matrix = res.matrix.map((row, i) => { const out = row.slice(0, L); spec.forEach((o) => { for (let k = 0; k < nV; k++) out.push(o >= 0 ? row[L + o * nV + k] : mkc('', i < res.hdrRows ? 'hdr' : 'lbl')); }); return out; });
    const nIdx = {}; spec.forEach((o, ni) => { if (o < 0) return; res.rowE.forEach((E, ri) => { const k = ri + ',' + o; if (res.cellIdx[k]) nIdx[ri + ',' + ni] = res.cellIdx[k]; }); });
    res.colE = spec.map((o) => (o >= 0 ? res.colE[o] : { type: 'blank', path: [], leaves: [] })); res.cellIdx = nIdx;
  };
  P.rebuildRows = rebuildRows; P.rebuildCols = rebuildCols;
  const bodyRow = (res, ri) => res.matrix[res.hdrRows + ri];
  const cellAt = (res, ri, ci, vi) => bodyRow(res, ri)[res.labelCols + ci * res.nV + (vi || 0)];
  const numAt = (res, ri, ci, vi) => { const c = cellAt(res, ri, ci, vi); return c && typeof c.v === 'number' ? c.v : NaN; };
  const colTotalIdx = (res) => { const i = res.colE.findIndex((G) => G.type === 'gt'); return i >= 0 ? i : 0; };
  const colSel = (res, col) => (col === 'total' || col == null ? colTotalIdx(res) : Math.min(Math.max(parseInt(col, 10) || 0, 0), res.colE.length - 1));

  /* ---------- number format hints for the new aggregations and show-as modes ---------- */
  const fixNf = (res) => {
    const L = res.labelCols, nV = res.nV;
    res.V.forEach((v, vi) => {
      if (v.nf) return;
      let nf = null;
      if (v.show && v.show !== 'none') { if (P.SHOWNF && v.show in P.SHOWNF) nf = P.SHOWNF[v.show]; }
      else if (P.AGGNF && P.AGGNF[v.agg]) nf = P.AGGNF[v.agg];
      if (nf === null) return;
      for (let i = res.hdrRows; i < res.matrix.length; i++) { const row = res.matrix[i]; for (let j = L + vi; j < row.length; j += nV) { const c = row[j]; if (c && isVal(c) && !c.nf) c.nf = nf; } }
    });
  };

  /* ---------- colours ---------- */
  const hex = (c) => { const m = /^#?([0-9a-f]{6})$/i.exec(String(c || '').trim()); return m ? [parseInt(m[1].slice(0, 2), 16), parseInt(m[1].slice(2, 4), 16), parseInt(m[1].slice(4), 16)] : [255, 255, 255]; };
  const toHex = (a) => '#' + a.map((x) => Math.round(Math.min(255, Math.max(0, x))).toString(16).padStart(2, '0')).join('');
  const lerp = (a, b, t) => { const x = hex(a), y = hex(b); t = Math.min(1, Math.max(0, t)); return toHex(x.map((v, i) => v + (y[i] - v) * t)); };
  P.lerpColor = lerp;
  const THEMES = {
    none: null,
    blue: ['#dbe4f5', '#eef2fa', '#cfd8ea'], sky: ['#d6ecfa', '#ebf6fd', '#c3e2f5'], teal: ['#d3efec', '#e8f7f5', '#bfe5e0'], green: ['#dcefd9', '#eef7ec', '#c9e4c4'], lime: ['#ecf4c9', '#f6faea', '#e0ecaa'], yellow: ['#fbf1c2', '#fdf8e1', '#f6e69c'], orange: ['#fbe2c8', '#fdf0e3', '#f5d0aa'], red: ['#f8d7d7', '#fcebeb', '#f1c0c0'], pink: ['#f9d9e8', '#fcecf4', '#f2c3da'], purple: ['#e6dcf3', '#f2ecf9', '#d8c9ec'], indigo: ['#d9dcf5', '#ecedfa', '#c7cbee'], brown: ['#eadccf', '#f4ece4', '#dcc8b5'], grey: ['#e3e5e8', '#f1f2f4', '#d3d6da'], slate: ['#dde3ea', '#eef1f5', '#cbd4de'], sand: ['#efe6d2', '#f7f2e6', '#e4d7b8'], mint: ['#d8f2e6', '#ecf9f2', '#c4ead7'], rose: ['#f6dde0', '#fbeff1', '#eec7cc'], lavender: ['#e9e3f6', '#f4f1fb', '#dbd1f0'], peach: ['#fbe4d8', '#fdf1ea', '#f6d2bf'], ocean: ['#cfe6ee', '#e5f2f6', '#b8d8e4'], forest: ['#d2e4d2', '#e7f1e7', '#bad6ba'], sunset: ['#fadcc0', '#fdeedd', '#f3c79c'], berry: ['#ead2e6', '#f5e8f2', '#dcb8d6'], steel: ['#d5dde5', '#e9eef2', '#c0cbd6'], cream: ['#f7f0dc', '#fbf8ee', '#efe4c3'], ice: ['#e2f1fa', '#f0f8fd', '#cfe6f4'], clay: ['#efd9cf', '#f7ece6', '#e4c2b3'], moss: ['#e1e8c9', '#eff3e1', '#d1dcaa'], plum: ['#e3d3e8', '#f1e8f4', '#d3bcdb'], coal: ['#d4d4d4', '#e8e8e8', '#bdbdbd']
  };
  P.THEMES = THEMES;
  Object.keys(THEMES).forEach((k) => REG.themes.push({ name: k }));
  P.styleHook = (c, f) => {
    const d = P._cur, px = d && d.px;
    if (!px) return;
    const th = px.theme && THEMES[px.theme];
    if (th) { if (c.k === 'hdr') f.bg = th[0]; else if (c.k === 'sub') f.bg = th[1]; else if (c.k === 'gt') f.bg = th[2]; }
    if (px.theme === 'none' || px.noFill) { if (c.k === 'hdr' || c.k === 'sub' || c.k === 'gt') f.bg = ''; }
    const st = px.st || {};
    if (st.hdrLeft && c.k === 'hdr') f.al = 'al';
    if (st.numAlign && typeof c.v === 'number' && isVal(c)) f.al = st.numAlign;
    if (st.noBold && (c.k === 'hdr' || c.k === 'sub' || c.k === 'gt')) f.b = false;
    if (st.boldLabels && c.k === 'lbl') f.b = true;
  };

  /* ---------- conditional colours ---------- */
  const PAL = { green: '#c8e6c9', red: '#ffcdd2', yellow: '#fff3b0', orange: '#ffe0b2', blue: '#bbdefb', purple: '#e1bee7', grey: '#e0e0e0', teal: '#b2dfdb', pink: '#f8bbd0' };
  P.PAL = PAL;
  const CF = {};
  const C = (t, label, params, mk) => { CF[t] = { label, params, mk }; REG.cf.push({ t, label, params }); };
  const colorOf = (r, d) => (PAL[r.c] || r.c || d);
  const pick = (g) => g.map((x) => x.v);
  const stats = (vals) => { const s = vals.slice().sort((a, b) => a - b), n = s.length, m = n ? sum(s) / n : NaN, sd = n > 1 ? Math.sqrt(sum(s.map((x) => (x - m) * (x - m))) / (n - 1)) : 0, q = (p) => { const k = (n - 1) * p, lo = Math.floor(k), hi = Math.ceil(k); return s[lo] + (s[hi] - s[lo]) * (k - lo); }; return { s, n, min: s[0], max: s[n - 1], mean: m, sd, med: n ? q(0.5) : NaN, q1: n ? q(0.25) : NaN, q3: n ? q(0.75) : NaN }; };
  C('scale2', 'Two-colour scale', ['c', 'c2'], (g, r) => { const st = stats(pick(g)); return (x) => lerp(colorOf({ c: r.c }, '#ffffff'), colorOf({ c: r.c2 }, '#63be7b'), st.max > st.min ? (x - st.min) / (st.max - st.min) : 0.5); });
  C('scale3', 'Three-colour scale', ['c', 'c2', 'c3'], (g, r) => { const st = stats(pick(g)), mid = r.mid === 'median' ? st.med : r.mid === 'mean' ? st.mean : (st.min + st.max) / 2, a = colorOf({ c: r.c }, '#f8696b'), b = colorOf({ c: r.c2 }, '#ffeb84'), c = colorOf({ c: r.c3 }, '#63be7b'); return (x) => (x <= mid ? lerp(a, b, mid > st.min ? (x - st.min) / (mid - st.min) : 1) : lerp(b, c, st.max > mid ? (x - mid) / (st.max - mid) : 0)); });
  C('bars', 'Shaded bars (5 steps)', ['c'], (g, r) => { const st = stats(pick(g)); return (x) => lerp('#ffffff', colorOf(r, '#8ab4f8'), st.max > 0 ? Math.ceil((5 * Math.max(0, x)) / st.max) / 5 : 0); });
  C('quart', 'Quartile colours (4 steps)', ['c', 'c2'], (g, r) => { const st = stats(pick(g)); const a = colorOf({ c: r.c }, '#ffffff'), b = colorOf({ c: r.c2 }, '#63be7b'); return (x) => lerp(a, b, x <= st.q1 ? 0.15 : x <= st.med ? 0.4 : x <= st.q3 ? 0.7 : 1); });
  const cmp = (t, label, f, two) => C(t, label, two ? ['a', 'b', 'c'] : ['a', 'c'], (g, r) => { const a = parseFloat(r.a), b = parseFloat(r.b); return (x) => (f(x, a, b) ? colorOf(r, '#fff3b0') : null); });
  cmp('gt', 'Greater than', (x, a) => x > a); cmp('ge', 'Greater than or equal', (x, a) => x >= a); cmp('lt', 'Less than', (x, a) => x < a); cmp('le', 'Less than or equal', (x, a) => x <= a); cmp('eq', 'Equal to', (x, a) => x === a); cmp('ne', 'Not equal to', (x, a) => x !== a);
  cmp('between', 'Between', (x, a, b) => x >= Math.min(a, b) && x <= Math.max(a, b), true); cmp('nbetween', 'Not between', (x, a, b) => !(x >= Math.min(a, b) && x <= Math.max(a, b)), true);
  const rankRule = (t, label, f) => C(t, label, ['a', 'c'], (g, r) => { const st = stats(pick(g)), n = Math.max(1, Math.floor(parseFloat(r.a) || 3)); return f(st, n, g, r); });
  rankRule('top', 'Top N', (st, n, g, r) => { const t = st.s[Math.max(0, st.n - n)]; return (x) => (x >= t ? colorOf(r, '#c8e6c9') : null); });
  rankRule('bottom', 'Bottom N', (st, n, g, r) => { const t = st.s[Math.min(st.n - 1, n - 1)]; return (x) => (x <= t ? colorOf(r, '#ffcdd2') : null); });
  rankRule('toppct', 'Top N percent', (st, n, g, r) => { const k = Math.max(1, Math.round((st.n * n) / 100)), t = st.s[Math.max(0, st.n - k)]; return (x) => (x >= t ? colorOf(r, '#c8e6c9') : null); });
  rankRule('bottompct', 'Bottom N percent', (st, n, g, r) => { const k = Math.max(1, Math.round((st.n * n) / 100)), t = st.s[Math.min(st.n - 1, k - 1)]; return (x) => (x <= t ? colorOf(r, '#ffcdd2') : null); });
  const simple = (t, label, f, d) => C(t, label, ['c'], (g, r) => { const st = stats(pick(g)); const fn = f(st, r); return (x) => (fn(x) ? colorOf(r, d || '#fff3b0') : null); });
  simple('above', 'Above the average', (st) => (x) => x > st.mean, '#c8e6c9'); simple('below', 'Below the average', (st) => (x) => x < st.mean, '#ffcdd2');
  simple('abovemed', 'Above the median', (st) => (x) => x > st.med, '#c8e6c9'); simple('belowmed', 'Below the median', (st) => (x) => x < st.med, '#ffcdd2');
  simple('max', 'The largest', (st) => (x) => x === st.max, '#c8e6c9'); simple('min', 'The smallest', (st) => (x) => x === st.min, '#ffcdd2');
  simple('pos', 'Positive', () => (x) => x > 0, '#c8e6c9'); simple('neg', 'Negative', () => (x) => x < 0, '#ffcdd2'); simple('zero', 'Zero', () => (x) => x === 0, '#e0e0e0');
  simple('outlier', 'Outliers (more than 2 deviations away)', (st, r) => (x) => st.sd > 0 && Math.abs(x - st.mean) > (parseFloat(r.a) || 2) * st.sd, '#ffe0b2');
  simple('iqrout', 'Outliers by quartile fences (1.5 × IQR)', (st) => (x) => x < st.q1 - 1.5 * (st.q3 - st.q1) || x > st.q3 + 1.5 * (st.q3 - st.q1), '#ffe0b2');
  simple('dup', 'Duplicate values', (st) => { const m = new Map(); st.s.forEach((x) => m.set(x, (m.get(x) || 0) + 1)); return (x) => m.get(x) > 1; }, '#fff3b0');
  simple('unique', 'Values that occur once', (st) => { const m = new Map(); st.s.forEach((x) => m.set(x, (m.get(x) || 0) + 1)); return (x) => m.get(x) === 1; }, '#b2dfdb');
  simple('wholeNum', 'Whole numbers', () => (x) => Number.isInteger(x), '#bbdefb'); simple('even', 'Even numbers', () => (x) => Number.isInteger(x) && x % 2 === 0, '#bbdefb'); simple('odd', 'Odd numbers', () => (x) => Number.isInteger(x) && Math.abs(x % 2) === 1, '#f8bbd0');
  simple('nearmax', 'Within 10% of the largest', (st) => (x) => st.max > 0 && x >= st.max * 0.9, '#c8e6c9'); simple('nearmin', 'Within 10% of the smallest', (st) => (x) => st.min >= 0 && x <= st.min * 1.1, '#ffcdd2');
  C('multiple', 'Multiples of', ['a', 'c'], (g, r) => { const m = parseFloat(r.a) || 1; return (x) => (Math.abs(x % m) < 1e-9 ? colorOf(r, '#bbdefb') : null); });
  C('fixed', 'Colour every cell', ['c'], (g, r) => () => colorOf(r, '#e3f2fd'));
  const applyCf = (res, px) => {
    const L = res.labelCols, nV = res.nV, H = res.hdrRows;
    (px.cf || []).forEach((r) => {
      const def = CF[r.t]; if (!def || r.off) return;
      const groups = new Map(), all = [];
      for (let i = H; i < res.matrix.length; i++) { const E = res.rowE[i - H]; const row = res.matrix[i]; for (let j = L; j < row.length; j++) { const c = row[j], vi = (j - L) % nV; if (!c || typeof c.v !== 'number' || !fin(c.v)) continue; if (c.k !== 'val' && !(r.tot && isVal(c))) continue; if (r.vi >= 0 && r.vi !== undefined && r.vi !== vi) continue; const key = r.scope === 'col' ? vi + '|' + j : r.scope === 'row' ? i + '|' + vi : r.scope === 'rowall' ? String(i) : String(vi); (groups.get(key) || groups.set(key, []).get(key)).push({ c, v: c.v }); all.push(c); } }
      groups.forEach((g) => { const fn = def.mk(g, r); g.forEach((x) => { const col = fn(x.v); if (col) { x.c.x = Object.assign(x.c.x || {}, { bg: col }); if (r.b) x.c.x.b = true; if (r.it) x.c.x.it = true; } }); });
    });
  };
  P.CF = CF;
  const textCf = (res, px) => {
    (px.tcf || []).forEach((r) => { const L = res.labelCols, t = String(r.a || '').toLowerCase(); if (!t) return; for (let i = res.hdrRows; i < res.matrix.length; i++) res.matrix[i].forEach((c, j) => { if (!c || c.v === '' || c.v == null) return; const s = String(c.v).toLowerCase(); const hit = r.t === 'tstarts' ? s.startsWith(t) : r.t === 'tends' ? s.endsWith(t) : r.t === 'teq' ? s === t : s.includes(t); if (hit && (r.where === 'all' || (r.where === 'labels' ? j < L : j >= L))) c.x = Object.assign(c.x || {}, { bg: PAL[r.c] || r.c || '#fff3b0' }, r.b ? { b: true } : {}); }); });
  };
  const band = (res, px) => {
    const st = px.st || {}; if (!st.band) return;
    const col = PAL[st.bandColor] || st.bandColor || '#f3f6fb', L = res.labelCols, nV = res.nV; let k = 0;
    for (let i = res.hdrRows; i < res.matrix.length; i++) {
      const E = res.rowE[i - res.hdrRows]; if (E && leaf(E)) k++; else if (E && E.type === 'sub') k = 0;
      res.matrix[i].forEach((c, j) => { if (!c || c.k === 'hdr' || c.k === 'gt' || c.k === 'sub') return; const odd = st.band === 'cols' ? Math.floor((j - L) / nV) % 2 === 1 : st.band === 'both' ? (k + Math.floor((j - L) / nV)) % 2 === 1 : k % 2 === 0; if (odd && !(c.x && c.x.bg)) c.x = Object.assign(c.x || {}, { bg: col }); });
    }
  };

  /* ---------- main pipeline ---------- */
  P.describe = (def) => {
    const o = [];
    (def.filters || []).forEach((f) => { if (f.hide && f.hide.length) o.push(f.f + ': hiding ' + f.hide.slice(0, 6).join(', ') + (f.hide.length > 6 ? ' and ' + (f.hide.length - 6) + ' more' : '')); });
    (def.rf || []).forEach((e) => { if (e && !e.off) { const r = (P.REG.rowops.find((x) => x.op === e.op) || { label: e.op }).label; o.push((e.or ? 'or ' : '') + (e.not ? 'not ' : '') + e.f + ' ' + r + (e.a !== undefined && e.a !== '' ? ' ' + e.a : '') + (e.b ? ' and ' + e.b : '')); } });
    if (def.topN && def.topN.n > 0) o.push(def.topN.dir + ' ' + def.topN.n + ' ' + ((def.rows[0] || {}).f || 'rows'));
    (def.prep || []).forEach((s) => { if (s && !s.off) { const r = (P.REG.prep.find((x) => x.op === s.op) || { label: s.op }).label; o.push(r + (s.f ? ' (' + s.f + ')' : '')); } });
    return o;
  };
  const px0 = (res, def) => {
    const px = def.px || {};
    fixNf(res);
    const L = () => res.labelCols;
    if (px.scale && px.scale.div > 1) {
      res.matrix.forEach((row, i) => row.forEach((c, j) => { if (isVal(c) && typeof c.v === 'number' && c.nf !== 'pct') c.v = rnd(c.v / px.scale.div); }));
      if (px.scale.label) for (let i = 0; i < res.hdrRows; i++) for (let j = L(); j < res.matrix[i].length; j++) { const c = res.matrix[i][j]; if (c && c.v !== '' && c.k === 'hdr' && i === res.hdrRows - 1) c.v = c.v + ' (' + px.scale.label + ')'; }
    }
    /* rounding after scaling */
    if (px.round && px.round.d !== undefined && px.round.d !== '') { const f = Math.pow(10, parseInt(px.round.d, 10) || 0); res.matrix.forEach((row) => row.forEach((c, j) => { if (isVal(c) && typeof c.v === 'number' && !(c.nf === 'pct')) c.v = Math.round(c.v * f) / f; })); }
    if (px.emptyText !== undefined && px.emptyText !== '') res.matrix.forEach((row, i) => { if (i >= res.hdrRows) row.forEach((c, j) => { if (j >= L() && isVal(c) && c.v === '' && c.k !== 'sub') c.v = px.emptyText; }); });
    /* tidy: drop rows and columns */
    if (px.dropRows) {
      const spec = [], mode = px.dropRows; res.rowE.forEach((E, ri) => { let drop = false; if (leaf(E) && E.type !== 'root') { const vals = []; res.colE.forEach((G, ci) => { if (!leaf(G) && G.type !== 'gt') return; for (let vi = 0; vi < res.nV; vi++) vals.push(cellAt(res, ri, ci, vi).v); }); drop = vals.every((v) => v === '' || v == null || (mode === 'zero' && v === 0)); } if (!drop) spec.push(ri); });
      if (spec.length !== res.rowE.length) rebuildRows(res, spec);
    }
    if (px.dropCols) {
      const spec = [], mode = px.dropCols; res.colE.forEach((G, ci) => { let drop = false; if (G.type === 'leaf') { drop = true; res.rowE.forEach((E, ri) => { if (!leaf(E)) return; for (let vi = 0; vi < res.nV; vi++) { const v = cellAt(res, ri, ci, vi).v; if (!(v === '' || v == null || (mode === 'zero' && v === 0))) drop = false; } }); } if (!drop) spec.push(ci); });
      if (spec.length !== res.colE.length) rebuildCols(res, spec);
    }
    if (px.hideRows && px.hideRows.length) { const hs = new Set(px.hideRows.map((x) => String(x).toLowerCase())); const spec = []; res.rowE.forEach((E, ri) => { if (!(E.type === 'leaf' && E.path.some((k) => hs.has(String(k.l).toLowerCase())))) spec.push(ri); }); if (spec.length !== res.rowE.length) rebuildRows(res, spec); }
    if (px.hideCols && px.hideCols.length) { const hs = new Set(px.hideCols.map((x) => String(x).toLowerCase())); const spec = []; res.colE.forEach((G, ci) => { if (!(G.type === 'leaf' && G.path.some((k) => hs.has(String(k.l).toLowerCase())))) spec.push(ci); }); if (spec.length !== res.colE.length) rebuildCols(res, spec); }
    /* value filters on the body rows */
    if (px.vf && px.vf.length) {
      const spec = [];
      res.rowE.forEach((E, ri) => {
        if (!(E.type === 'leaf')) { spec.push(ri); return; }
        let ok = true;
        px.vf.forEach((f) => {
          if (!ok || f.off) return;
          const vi = Math.min(Math.max(f.vi | 0, 0), res.nV - 1), cis = f.col === 'any' || f.col === 'all' ? res.colE.map((G, ci) => ci).filter((ci) => leaf(res.colE[ci])) : [colSel(res, f.col)];
          const a = parseFloat(f.a), b = parseFloat(f.b);
          const t = (x) => (f.op === 'gt' ? x > a : f.op === 'ge' ? x >= a : f.op === 'lt' ? x < a : f.op === 'le' ? x <= a : f.op === 'eq' ? x === a : f.op === 'ne' ? x !== a : f.op === 'between' ? x >= Math.min(a, b) && x <= Math.max(a, b) : true);
          const xs = cis.map((ci) => numAt(res, ri, ci, vi)).filter(fin);
          if (f.op === 'top' || f.op === 'bottom') return;
          ok = f.col === 'all' ? xs.length > 0 && xs.every(t) : xs.some(t);
        });
        if (ok) spec.push(ri);
      });
      px.vf.forEach((f) => {
        if (f.off || (f.op !== 'top' && f.op !== 'bottom')) return;
        const vi = Math.min(Math.max(f.vi | 0, 0), res.nV - 1), ci = colSel(res, f.col), n = Math.max(1, parseInt(f.a, 10) || 5);
        const cand = spec.filter((ri) => res.rowE[ri].type === 'leaf').map((ri) => [ri, numAt(res, ri, ci, vi)]).filter((x) => fin(x[1])).sort((x, y) => (f.op === 'top' ? y[1] - x[1] : x[1] - y[1]));
        const keep = new Set(cand.slice(0, n).map((x) => x[0]));
        for (let k = spec.length - 1; k >= 0; k--) if (res.rowE[spec[k]].type === 'leaf' && !keep.has(spec[k])) spec.splice(k, 1);
      });
      if (spec.length !== res.rowE.length) rebuildRows(res, spec);
    }
    /* sort the leaf rows by a column */
    if (px.rsort) {
      const vi = Math.min(Math.max(px.rsort.vi | 0, 0), res.nV - 1), ci = colSel(res, px.rsort.col), dir = px.rsort.dir === 'asc' ? 1 : -1;
      const order = res.rowE.map((E, i) => i); let i = 0;
      while (i < res.rowE.length) { if (res.rowE[i].type !== 'leaf') { i++; continue; } let j = i; while (j < res.rowE.length && res.rowE[j].type === 'leaf') j++; const run = order.slice(i, j).sort((x, y) => { const a = numAt(res, x, ci, vi), b = numAt(res, y, ci, vi); if (!fin(a) && !fin(b)) return x - y; if (!fin(a)) return 1; if (!fin(b)) return -1; return dir * (a - b) || x - y; }); run.forEach((o, k) => { order[i + k] = o; }); i = j; }
      if (order.some((o, k) => o !== k)) {
        rebuildRows(res, order);
        const compact = def.layout && def.layout.compact && res.nR > 1;
        if (!compact && res.nR > 0) { let prev = []; const rep = def.layout && def.layout.repeat; res.rowE.forEach((E, ri) => { if (E.type === 'sub') { prev = []; return; } if (E.type !== 'leaf') return; const row = bodyRow(res, ri); let diff = !!rep; E.path.forEach((k, l) => { if (!diff && (!prev[l] || prev[l].l !== k.l)) diff = true; row[l] = diff ? mkc(k.l, 'lbl') : mkc('', 'lbl'); }); prev = E.path; }); }
      }
    }
    /* spacer rows */
    if (px.spacer) {
      const spec = []; res.rowE.forEach((E, ri) => { spec.push(ri); const nx = res.rowE[ri + 1]; if (!nx || E.type === 'gt' || E.type === 'blank') return; if (px.spacer === 'leaf' && E.type === 'leaf') spec.push(-1); else if (px.spacer === 'group') { const a = E.path && E.path[0] && E.path[0].l, b = nx.path && nx.path[0] && nx.path[0].l; if (nx.type === 'gt' || (E.type !== 'blank' && a !== undefined && a !== b && !(E.type === 'leaf' && nx.type === 'sub'))) spec.push(-1); } });
      if (spec.length !== res.rowE.length) rebuildRows(res, spec);
    }
    /* extra summary rows and columns */
    if (px.extra && px.extra.length) {
      const STAT = { avg: ['Average', (a) => sum(a) / a.length], sum: ['Sum', sum], min: ['Smallest', (a) => Math.min(...a)], max: ['Largest', (a) => Math.max(...a)], median: ['Median', (a) => { const s = a.slice().sort((x, y) => x - y), n = s.length; return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2; }], count: ['Count', (a) => a.length], stdev: ['Std deviation', (a) => { if (a.length < 2) return NaN; const m = sum(a) / a.length; return Math.sqrt(sum(a.map((x) => (x - m) * (x - m))) / (a.length - 1)); }], range: ['Range', (a) => Math.max(...a) - Math.min(...a)] };
      px.extra.forEach((k) => {
        const st = STAT[k]; if (!st) return;
        const nc = res.matrix[0].length, row = Array.from({ length: nc }, () => mkc('', 'gt'));
        row[0] = mkc(st[0], 'gt');
        for (let j = res.labelCols; j < nc; j++) { const xs = []; res.rowE.forEach((E, ri) => { if (E.type !== 'leaf' && E.type !== 'root') return; const c = bodyRow(res, ri)[j]; if (c && typeof c.v === 'number') xs.push(c.v); }); const v = xs.length ? st[1](xs) : NaN; const hit = res.matrix.slice(res.hdrRows).map((r) => r[j]).find((c) => c && isVal(c) && c.nf); row[j] = mkc(fin(v) ? rnd(v) : '', 'gt', k === 'count' ? 'num0' : (hit && hit.nf) || ''); }
        res.matrix.push(row); res.rowE.push({ type: 'extra', path: [], leaves: [] });
      });
    }
    if (px.extraCols && px.extraCols.length) {
      const nV = res.nV;
      px.extraCols.forEach((k) => {
        const STAT = { avg: ['Average', (a) => sum(a) / a.length], sum: ['Sum', sum], min: ['Smallest', (a) => Math.min(...a)], max: ['Largest', (a) => Math.max(...a)], count: ['Count', (a) => a.length] }[k]; if (!STAT) return;
        const gi = res.colE.map((G, ci) => ci).filter((ci) => res.colE[ci].type === 'leaf');
        res.matrix.forEach((row, i) => { for (let vi = 0; vi < nV; vi++) { if (i < res.hdrRows) { row.push(mkc(i === res.hdrRows - 1 ? (nV > 1 ? STAT[0] + ' ' + res.V[vi].label : STAT[0]) : '', 'hdr')); continue; } const E = res.rowE[i - res.hdrRows]; if (!leaf(E) && E.type !== 'gt') { row.push(mkc('', row[row.length - nV] ? row[row.length - nV].k : 'lbl')); continue; } const xs = gi.map((ci) => numAt(res, i - res.hdrRows, ci, vi)).filter(fin); row.push(mkc(xs.length ? rnd(STAT[1](xs)) : '', E.type === 'gt' ? 'gt' : 'val', k === 'count' ? 'num0' : '')); } });
        res.colE.push({ type: 'extra', path: [], leaves: [] });
      });
    }
    /* row numbers */
    if (px.rownum) { let n = 0; res.matrix.forEach((row, i) => { if (i < res.hdrRows) row.unshift(mkc(i === res.hdrRows - 1 ? '#' : '', 'hdr')); else { const E = res.rowE[i - res.hdrRows]; row.unshift(mkc(E && E.type === 'leaf' ? ++n : '', 'lbl')); } }); res.labelCols += 1; }
    /* label text */
    if (px.lab) {
      const l = px.lab;
      res.matrix.forEach((row, i) => row.forEach((c, j) => {
        if (typeof c.v !== 'string') return;
        if (l.gt && c.k === 'gt' && c.v === 'Grand Total') c.v = l.gt;
        if (l.total && c.v === 'Total' && c.k === 'lbl') c.v = l.total;
        if (l.sub !== undefined && l.sub !== '' && c.v.endsWith(' Total') && (c.k === 'sub' || c.k === 'hdr')) c.v = c.v.slice(0, -6) + l.sub;
        if (l.blank && c.v === '(blank)') c.v = l.blank;
        if (l.corner !== undefined && l.corner !== '' && i === res.hdrRows - 1 && j === (px.rownum ? 1 : 0) && c.k === 'hdr') c.v = l.corner;
      }));
    }
    if (px.ren) Object.keys(px.ren).forEach((f) => {
      const m = px.ren[f] || {}, keys = Object.keys(m); if (!keys.length) return;
      const ri = (def.rows || []).findIndex((x) => x.f === f), ci = (def.cols || []).findIndex((x) => x.f === f), lc = px.rownum ? 1 : 0;
      const compact = def.layout && def.layout.compact && res.nR > 1;
      const swap = (c) => { if (typeof c.v !== 'string') return; const t = c.v.trim(); if (m[t] !== undefined) c.v = c.v.replace(t, m[t]); else if (t.endsWith(' Total') && m[t.slice(0, -6)] !== undefined) c.v = c.v.replace(t, m[t.slice(0, -6)] + ' Total'); };
      if (ri >= 0) for (let i = res.hdrRows; i < res.matrix.length; i++) { const row = res.matrix[i]; if (compact) { if (row[lc]) swap(row[lc]); } else if (row[lc + ri]) swap(row[lc + ri]); }
      if (ci >= 0 && ci < res.hdrRows) for (let j = res.labelCols; j < res.matrix[ci].length; j++) swap(res.matrix[ci][j]);
    });
    /* styling */
    band(res, px); applyCf(res, px); textCf(res, px);
    if (px.st) {
      const st = px.st;
      res.matrix.forEach((row, i) => row.forEach((c, j) => {
        if (!c) return;
        if (st.bold1 && j === (px.rownum ? 1 : 0) && i >= res.hdrRows && c.k === 'lbl') c.x = Object.assign(c.x || {}, { b: true });
        if (st.boldLast && j === row.length - 1 && i >= res.hdrRows) c.x = Object.assign(c.x || {}, { b: true });
        if (st.italicSub && c.k === 'sub') c.x = Object.assign(c.x || {}, { it: true });
        if (st.centerNums && isVal(c) && typeof c.v === 'number') c.x = Object.assign(c.x || {}, { al: 'ac' });
        if (st.centerAll && i >= res.hdrRows && j >= res.labelCols) c.x = Object.assign(c.x || {}, { al: 'ac' });
        if (st.leftNums && isVal(c) && typeof c.v === 'number') c.x = Object.assign(c.x || {}, { al: 'al' });
        if (st.hdrFill && c.k === 'hdr') c.x = Object.assign(c.x || {}, { bg: PAL[st.hdrFill] || st.hdrFill });
        if (st.lblFill && c.k === 'lbl' && j < res.labelCols && i >= res.hdrRows) c.x = Object.assign(c.x || {}, { bg: PAL[st.lblFill] || st.lblFill });
        if (st.gtFill && c.k === 'gt') c.x = Object.assign(c.x || {}, { bg: PAL[st.gtFill] || st.gtFill });
        if (st.negFill && isVal(c) && typeof c.v === 'number' && c.v < 0) c.x = Object.assign(c.x || {}, { bg: PAL.red });
        if (st.zeroFade && isVal(c) && c.v === 0) c.x = Object.assign(c.x || {}, { bg: PAL.grey });
      }));
      if (st.lastRowBold) { const row = res.matrix[res.matrix.length - 1]; row.forEach((c) => { c.x = Object.assign(c.x || {}, { b: true }); }); }
    }
    /* title, notes and summaries */
    const nc = () => res.matrix.reduce((m, r) => Math.max(m, r.length), 0);
    const top = [], bot = [];
    const line = (t, st) => { const row = Array.from({ length: nc() }, () => mkc('', 'ttl')); row[0] = mkc(t, 'ttl'); row[0].x = st; return row; };
    if (px.title && px.title.text) { top.push(line(px.title.text, { b: true })); if (px.title.sub) top.push(line(px.title.sub, { it: true })); }
    else if (px.title && px.title.sub) top.push(line(px.title.sub, { it: true }));
    if (px.note) String(px.note).split('\n').forEach((t) => bot.push(line(t, { it: true })));
    if (px.footer && px.footer.filters) { const d = P.describe(def); if (d.length) { bot.push(line('Filters and steps:', { b: true })); d.forEach((t) => bot.push(line('• ' + t, {}))); } }
    if (px.footer && px.footer.stamp) bot.push(line('Updated ' + new Date().toISOString().slice(0, 16).replace('T', ' '), { it: true }));
    if (px.footer && px.footer.source) { const sx = def.src || {}; bot.push(line('Source: ' + (sx.range || '') + ' (' + res.records + ' of ' + res.total + ' records)', { it: true })); }
    if (px.footer && px.footer.counts) bot.push(line(res.records + ' records, ' + res.rowE.filter((E) => E.type === 'leaf').length + ' rows', { it: true }));
    if (top.length && px.title && px.title.gap) top.push(line('', {}));
    if (top.length) { res.matrix = top.concat(res.matrix); res.hdrRows += top.length; }
    if (bot.length) { res.matrix = res.matrix.concat(bot); res.rowE = res.rowE.concat(bot.map(() => ({ type: 'note', path: [], leaves: [] }))); }
    /* transpose */
    if (px.transpose) { const w = nc(), t = Array.from({ length: w }, (_, j) => res.matrix.map((r) => r[j] || mkc('', 'lbl'))); res.matrix = t; res.cellIdx = {}; res.transposed = true; }
    res.matrix.forEach((row) => { const w = nc(); while (row.length < w) row.push(mkc('', 'lbl')); });
    /* column widths */
    if (px.colW) res.colW = px.colW;
  };
  P.POST.push(px0);

  /* ---------- apply to sheet: current def for styling, column widths ---------- */
  const baseWrite = P.write;
  P.write = (sid, def, res, at, label) => {
    P._cur = def;
    let out;
    try { out = baseWrite(sid, def, res, at, label); } finally { P._cur = null; }
    const cw = def.px && def.px.colW;
    if (cw) {
      const s = K.db.get('sheets', sid);
      if (s) {
        const colW = Object.assign({}, s.colW || {}), r = out.rect, w = res.matrix.reduce((m, row) => Math.max(m, row.length), 0);
        for (let j = 0; j < w; j++) {
          let px;
          if (cw.auto) { let len = 4; res.matrix.forEach((row, i) => { const c = row[j]; if (!c || c.v === '' || c.k === 'ttl') return; const t = typeof c.v === 'number' ? F.format(c.v, c.nf || '') : String(c.v); len = Math.max(len, t.length); }); px = Math.min(320, Math.max(60, len * 8 + 18)); }
          else px = j < res.labelCols ? cw.label || 150 : cw.val || 100;
          colW[r.c0 + j] = px;
        }
        K.db.update('sheets', sid, { colW }, { label: 'Pivot column widths' });
      }
    }
    return out;
  };
})();
