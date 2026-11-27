/* GSD Sheets: pivot tables.
   K.pivot.compute() is a pure engine (no DOM, no K.db). The rest is the builder dialog, the writer that puts a
   pivot onto a sheet, refresh, drill-down and a toolbar button. A pivot is a snapshot of values plus a stored
   definition (sheet.pivots[]), so it can be edited and refreshed; it does not recalculate on every keystroke. */
(function () {
  'use strict';
  const U = K.util, UI = K.ui, F = K.formula, esc = U.esc;
  const P = (K.pivot = {});

  /* ---------- value helpers ---------- */
  const blank = (v) => v === '' || v == null;
  const NUM = /^[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/i;
  const toNum = (v) => {
    if (typeof v === 'number') return isFinite(v) ? v : NaN;
    if (typeof v !== 'string') return NaN;
    let t = v.trim().replace(/^\$/, '').replace(/,/g, '');
    if (!t) return NaN;
    let neg = false;
    if (/^\(.*\)$/.test(t)) { neg = true; t = t.slice(1, -1); }
    let pct = false;
    if (t.endsWith('%')) { pct = true; t = t.slice(0, -1); }
    if (!NUM.test(t)) return NaN;
    let n = parseFloat(t);
    if (pct) n /= 100;
    return neg ? -n : n;
  };
  const rnd = (x) => (typeof x === 'number' && isFinite(x) ? Math.round(x * 1e10) / 1e10 : x);
  const nums = (a) => { const o = []; for (const v of a) { const n = toNum(v); if (n === n) o.push(n); } return o; };
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const pad = (n) => (n < 10 ? '0' : '') + n;
  const parseDate = (v) => {
    if (typeof v !== 'string') return null;
    let m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(v.trim());
    let y, mo, d;
    if (m) { y = +m[1]; mo = +m[2]; d = +m[3]; } else { m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(v.trim()); if (!m) return null; mo = +m[1]; d = +m[2]; y = +m[3]; }
    if (mo < 1 || mo > 12 || d < 1 || d > 31) return null;
    return { y, m: mo, d, t: Date.UTC(y, mo - 1, d) };
  };

  /* aggregates */
  P.AGGS = [['sum', 'Sum'], ['count', 'Count'], ['countnums', 'Count numbers'], ['avg', 'Average'], ['min', 'Min'], ['max', 'Max'], ['median', 'Median'], ['distinct', 'Distinct count'], ['product', 'Product'], ['stdev', 'Std deviation'], ['var', 'Variance'], ['first', 'First'], ['last', 'Last']];
  P.SHOW = [['none', 'Value'], ['pctGrand', '% of grand total'], ['pctRow', '% of row total'], ['pctCol', '% of column total'], ['run', 'Running total down'], ['diff', 'Difference from previous'], ['rank', 'Rank (largest first)']];
  P.GROUPS = [['', 'None'], ['year', 'Year'], ['quarter', 'Quarter'], ['month', 'Year-month'], ['monthname', 'Month name'], ['weekday', 'Weekday'], ['day', 'Day']];
  P.AGGX = {}; /* extra aggregations: name -> (vals, ctx) => value (see pivot-plus-a.js) */
  P.SHOWX = {}; /* extra show-as modes: name -> (api) => void, fills api.shown */
  P.FNX = {}; /* derived fields: kind -> (spec, ctx) => (row) => value */
  P.PRE = []; P.POST = []; /* hooks: (tbl, def) => tbl ; (res, def, tbl) => void */
  const agg = (name, vals, v) => {
    if (!vals.length) return '';
    if (P.AGGX[name]) { const x = P.AGGX[name](vals, v || {}); return x == null ? '' : x; }
    switch (name) {
      case 'count': { let n = 0; for (const v of vals) if (!blank(v)) n++; return n; }
      case 'countnums': return nums(vals).length;
      case 'distinct': return new Set(vals.filter((v) => !blank(v)).map(String)).size;
      case 'first': { for (const v of vals) if (!blank(v)) return v; return ''; }
      case 'last': { for (let i = vals.length - 1; i >= 0; i--) if (!blank(vals[i])) return vals[i]; return ''; }
      default: break;
    }
    const a = nums(vals);
    if (name === 'sum') return rnd(a.reduce((s, x) => s + x, 0));
    if (!a.length) return '';
    if (name === 'avg') return rnd(a.reduce((s, x) => s + x, 0) / a.length);
    if (name === 'min') return Math.min.apply(null, a.length > 50000 ? a.slice(0, 50000) : a);
    if (name === 'max') return Math.max.apply(null, a.length > 50000 ? a.slice(0, 50000) : a);
    if (name === 'product') return rnd(a.reduce((s, x) => s * x, 1));
    if (name === 'median') { const b = a.slice().sort((x, y) => x - y), h = b.length >> 1; return rnd(b.length % 2 ? b[h] : (b[h - 1] + b[h]) / 2); }
    if (name === 'stdev' || name === 'var') {
      if (a.length < 2) return '';
      const m = a.reduce((s, x) => s + x, 0) / a.length, v = a.reduce((s, x) => s + (x - m) * (x - m), 0) / (a.length - 1);
      return rnd(name === 'var' ? v : Math.sqrt(v));
    }
    return '';
  };
  P.agg = agg;
  P.toNum = toNum; P.nums = nums; P.parseDate = parseDate; P.blank = blank; P.rnd = rnd; P.MON = MON; P.DOW = DOW;
  P.GL = {}; P.GROUPX = {}; P.TEXTGROUPS = null; P.NUMGROUPS = null; /* extra grouping kinds: name or name:arg -> (v, arg) => {l, n, t} */

  /* calculated-field expressions: numbers, [Field], + - * / ^ and parentheses. No eval. */
  P.parseExpr = (src) => {
    const tk = []; let i = 0;
    while (i < src.length) {
      const ch = src[i];
      if (/\s/.test(ch)) { i++; continue; }
      if (ch === '[') { const j = src.indexOf(']', i); if (j < 0) throw new Error('Missing ] in the formula'); tk.push({ f: src.slice(i + 1, j).trim() }); i = j + 1; continue; }
      const m = /^(\d+\.?\d*|\.\d+)/.exec(src.slice(i));
      if (m) { tk.push({ n: parseFloat(m[1]) }); i += m[1].length; continue; }
      if ('+-*/^()'.includes(ch)) { tk.push({ o: ch }); i++; continue; }
      throw new Error('Unexpected "' + ch + '" in the formula (write fields as [Field name])');
    }
    let p = 0;
    const peek = () => tk[p], eat = () => tk[p++];
    const prim = () => {
      const t = eat();
      if (!t) throw new Error('The formula ends too early');
      if (t.n !== undefined) return { n: t.n };
      if (t.f !== undefined) return { f: t.f };
      if (t.o === '(') { const e = add(); const c = eat(); if (!c || c.o !== ')') throw new Error('Missing )'); return e; }
      if (t.o === '-') return { u: prim() };
      if (t.o === '+') return prim();
      throw new Error('Unexpected "' + t.o + '"');
    };
    const pow = () => { let l = prim(); if (peek() && peek().o === '^') { eat(); l = { o: '^', l, r: pow() }; } return l; };
    const mul = () => { let l = pow(); while (peek() && (peek().o === '*' || peek().o === '/')) { const o = eat().o; l = { o, l, r: pow() }; } return l; };
    const add = () => { let l = mul(); while (peek() && (peek().o === '+' || peek().o === '-')) { const o = eat().o; l = { o, l, r: mul() }; } return l; };
    const e = add();
    if (p < tk.length) throw new Error('Unexpected text after the formula');
    return e;
  };
  const evalExpr = (n, get) => {
    if (n.n !== undefined) return n.n;
    if (n.f !== undefined) return get(n.f);
    if (n.u) return -evalExpr(n.u, get);
    const a = evalExpr(n.l, get), b = evalExpr(n.r, get);
    if (a !== a || b !== b) return NaN;
    if (n.o === '+') return a + b;
    if (n.o === '-') return a - b;
    if (n.o === '*') return a * b;
    if (n.o === '/') return b === 0 ? NaN : a / b;
    return Math.pow(a, b);
  };

  /* ---------- field keys (labels + sort keys), with date and number grouping ---------- */
  const keyOf = (v, group) => {
    if (blank(v)) return { l: '(blank)', n: null, t: '￿', b: 1 };
    if (group && group.indexOf('bin:') === 0) {
      const sz = parseFloat(group.slice(4)), n = toNum(v);
      if (sz > 0 && n === n) { const lo = Math.floor(n / sz) * sz; return { l: rnd(lo) + '–' + rnd(lo + sz), n: lo, t: '' }; }
      return { l: '(not a number)', n: null, t: '￿', b: 1 };
    }
    if (group && P.GROUPX) { const ix = group.indexOf(':'), gx = P.GROUPX[ix > 0 ? group.slice(0, ix) : group]; if (gx) return gx(v, ix > 0 ? group.slice(ix + 1) : '') || { l: '(blank)', n: null, t: '￿', b: 1 }; }
    if (group) {
      const d = parseDate(v);
      if (!d) return { l: '(not a date)', n: null, t: '￿', b: 1 };
      const q = Math.ceil(d.m / 3);
      switch (group) {
        case 'year': return { l: String(d.y), n: d.y, t: '' };
        case 'quarter': return { l: d.y + ' Q' + q, n: d.y * 4 + q, t: '' };
        case 'month': return { l: d.y + '-' + pad(d.m), n: d.y * 12 + d.m, t: '' };
        case 'monthname': return { l: MON[d.m - 1], n: d.m, t: '' };
        case 'weekday': { const w = new Date(d.t).getUTCDay(); return { l: DOW[w], n: w, t: '' }; }
        case 'day': return { l: d.y + '-' + pad(d.m) + '-' + pad(d.d), n: d.t, t: '' };
        default: break;
      }
    }
    const n = toNum(v);
    if (typeof v === 'number' || (n === n && NUM.test(String(v).trim()))) return { l: String(v).trim(), n, t: '' };
    return { l: String(v), n: null, t: String(v) };
  };
  P.keyOf = (v, g) => keyOf(v, g);
  const cmpKey = (a, b) => {
    if (a.b || b.b) return (a.b || 0) - (b.b || 0);
    if (a.n !== null && b.n !== null) return a.n - b.n;
    if (a.n !== null) return -1;
    if (b.n !== null) return 1;
    return a.t.localeCompare(b.t, undefined, { numeric: true, sensitivity: 'base' });
  };

  /* ---------- the engine ---------- */
  const DEF = () => ({ rows: [], cols: [], vals: [], filters: [], calc: [], totals: { rows: true, cols: true, sub: true, colSub: false }, layout: { compact: false, repeat: false, empty: '' }, topN: { n: 0, v: 0, dir: 'top' } });
  P.newDef = DEF;
  P.normalize = (d) => { const b = DEF(); const o = Object.assign(b, d || {}); o.totals = Object.assign(b.totals, o.totals); o.layout = Object.assign(b.layout, o.layout); o.topN = Object.assign(b.topN, o.topN); ['rows', 'cols', 'vals', 'filters', 'calc'].forEach((k) => { if (!Array.isArray(o[k])) o[k] = []; }); return o; };
  P.defaultLabel = (v) => (P.AGGS.find((a) => a[0] === v.agg) || [0, 'Sum'])[1] + ' of ' + v.f;

  /* tbl = {headers:[...], rows:[[...]...]}; returns {matrix, nr, nc, warn, cellIdx, hdrRows, labelCols, records} */
  P.compute = (tbl, defIn) => {
    const def = P.normalize(defIn), warn = [];
    const srcTbl0 = tbl;
    P.PRE.forEach((f) => { tbl = f(tbl, def, warn) || tbl; });
    const headers = tbl.headers.slice(), rows = tbl.rows;
    /* calculated fields become extra columns */
    const calcCols = [];
    def.calc.forEach((c) => {
      if (!c.name || (!c.expr && !c.fn)) return;
      if (c.fn) { calcCols.push({ name: c.name, spec: c }); return; }
      try { calcCols.push({ name: c.name, ast: P.parseExpr(c.expr) }); } catch (e) { warn.push('Calculated field "' + c.name + '": ' + e.message); }
    });
    const nBase = headers.length;
    calcCols.forEach((c) => headers.push(c.name));
    const hIdx = {}; headers.forEach((h, i) => { if (!(h in hIdx)) hIdx[h] = i; });
    let data = rows;
    if (calcCols.length) {
      calcCols.forEach((c) => { if (c.spec) { const mk = P.FNX[c.spec.fn]; if (!mk) { warn.push('Derived field "' + c.name + '": unknown kind ' + c.spec.fn); c.run = () => ''; } else { try { c.run = mk.make(c.spec, { rows, headers, hIdx, toNum, keyOf, parseDate, nums, rnd }); } catch (e) { warn.push('Derived field "' + c.name + '": ' + e.message); c.run = () => ''; } } } });
      data = rows.map((r) => {
        const o = r.slice();
        calcCols.forEach((c) => {
          if (c.run) { let x; try { x = c.run(o, o.length); } catch (e) { x = ''; } o.push(x == null || (typeof x === 'number' && !isFinite(x)) ? '' : x); return; }
          const n = evalExpr(c.ast, (f) => { const i = hIdx[f]; if (i === undefined) return NaN; const v = o[i]; return toNum(v); });
          o.push(n === n && isFinite(n) ? rnd(n) : '');
        });
        return o;
      });
    }
    const colOf = (f) => (f in hIdx ? hIdx[f] : -1);
    const fs = (list, what) => list.map((x) => { const c = colOf(x.f); if (c < 0) { warn.push(what + ' field "' + x.f + '" is not in the source any more'); return null; } return Object.assign({ c }, x); }).filter(Boolean);
    const R = fs(def.rows, 'Row'), C = fs(def.cols, 'Column'), V = fs(def.vals, 'Value').map((v) => Object.assign({ agg: 'sum', show: 'none' }, v));
    if (!V.length) { V.push({ c: -1, f: '(count of records)', agg: 'count', show: 'none', label: 'Records', rec: true }); }
    V.forEach((v) => { if (!v.label) v.label = P.defaultLabel(v); });
    const flt = fs(def.filters, 'Filter');

    /* records that pass the filters */
    const recs = [];
    for (let i = 0; i < data.length; i++) {
      const r = data[i];
      let ok = true;
      for (const f of flt) {
        if (!f.hide || !f.hide.length) continue;
        if (f.hide.indexOf(keyOf(r[f.c], f.group).l) >= 0) { ok = false; break; }
      }
      if (ok && def.rf && def.rf.length && P.rowPass && !P.rowPass(def.rf, r, hIdx, i)) ok = false;
      if (ok) recs.push(i);
    }
    /* top / bottom N on the first row field: keep only records of the winning groups */
    if (def.topN && def.topN.n > 0 && R.length) {
      const vv = V[Math.min(Math.max(def.topN.v | 0, 0), V.length - 1)], by = new Map();
      recs.forEach((i) => { const k = keyOf(data[i][R[0].c], R[0].group).l; const l = by.get(k); if (l) l.push(i); else by.set(k, [i]); });
      const sc = Array.from(by.entries()).map(([k, ix]) => { const n = toNum(agg(vv.agg, vv.rec ? ix.map(() => 1) : ix.map((i) => data[i][vv.c]), vv)); return [k, n === n ? n : -Infinity]; });
      sc.sort((x, y) => (def.topN.dir === 'bottom' ? 1 : -1) * (x[1] - y[1]));
      const keep = new Set(sc.slice(0, Math.floor(def.topN.n)).map((x) => x[0]));
      const kept = recs.filter((i) => keep.has(keyOf(data[i][R[0].c], R[0].group).l));
      recs.length = 0; kept.forEach((i) => recs.push(i));
    }
    /* trees */
    let nid = 0;
    const mk = (key, depth, leaf) => ({ key, depth, leaf, kids: new Map(), idx: [], id: nid++ });
    const grow = (root, fields, r, i) => {
      let node = root; node.idx.push(i);
      for (let d = 0; d < fields.length; d++) {
        const k = keyOf(r[fields[d].c], fields[d].group);
        let ch = node.kids.get(k.l);
        if (!ch) { ch = mk(k, d + 1, d + 1 === fields.length); node.kids.set(k.l, ch); }
        ch.idx.push(i); node = ch;
      }
      return node;
    };
    const rootR = mk(null, 0, R.length === 0), rootC = mk(null, 0, C.length === 0);
    const leafMap = new Map();
    for (const i of recs) {
      const r = data[i];
      const a = grow(rootR, R, r, i), b = grow(rootC, C, r, i);
      const k = a.id + '|' + b.id;
      const l = leafMap.get(k); if (l) l.push(i); else leafMap.set(k, [i]);
    }
    const ALL = recs;
    const vals = (idx, v) => (v.rec ? idx.map(() => 1) : idx.map((i) => data[i][v.c]));
    const valueOf = (node, vi) => { const v = V[Math.min(Math.max(vi | 0, 0), V.length - 1)]; const x = agg(v.agg, vals(node.idx, v), v); const n = toNum(x); return n === n ? n : -Infinity; };
    const sortTree = (node, fields) => {
      if (node.leaf) { node.list = []; return; }
      const f = fields[node.depth] || {};
      const arr = Array.from(node.kids.values());
      if (f.sort === 'val') { const dir = f.sdir === 'asc' ? 1 : -1; const cache = new Map(arr.map((n) => [n, valueOf(n, f.sv)])); arr.sort((a, b) => dir * (cache.get(a) - cache.get(b)) || cmpKey(a.key, b.key)); } else if (f.sort === 'custom' && f.order) { const od = f.order; arr.sort((a, b) => { const ia = od.indexOf(a.key.l), ib = od.indexOf(b.key.l); return (ia < 0 ? 1e9 : ia) - (ib < 0 ? 1e9 : ib) || cmpKey(a.key, b.key); }); } else { const dir = f.sort === 'desc' ? -1 : 1; arr.sort((a, b) => (a.key.b || b.key.b ? cmpKey(a.key, b.key) : dir * cmpKey(a.key, b.key))); }
      node.list = arr;
      arr.forEach((n) => sortTree(n, fields));
    };
    sortTree(rootR, R); sortTree(rootC, C);
    const leavesOf = (node) => { if (node.leaf) return [node]; const o = []; node.list.forEach((c) => o.push.apply(o, leavesOf(c))); return o; };
    /* flatten a tree to display entries */
    const flatten = (root, n, sub, compact) => {
      const out = [];
      const walk = (node, path) => {
        if (node.leaf) { out.push({ type: path.length ? 'leaf' : 'root', path, node, all: !path.length, leaves: [node] }); return; }
        if (compact && path.length) out.push({ type: 'sub', head: true, path, node, leaves: leavesOf(node) });
        node.list.forEach((c) => walk(c, path.concat([c.key])));
        if (!compact && sub && path.length && path.length < n) out.push({ type: 'sub', path, node, leaves: leavesOf(node) });
      };
      walk(root, []);
      return out;
    };
    const rowE = flatten(rootR, R.length, def.totals.sub && R.length > 1, def.layout.compact && R.length > 1);
    const colE = flatten(rootC, C.length, def.totals.colSub && C.length > 1, false);
    const rowGT = def.totals.rows && R.length > 0, colGT = def.totals.cols && C.length > 0;
    if (rowGT) rowE.push({ type: 'gt', path: [], node: rootR, all: true, leaves: [] });
    if (colGT) colE.push({ type: 'gt', path: [], node: rootC, all: true, leaves: [] });
    const inter = (E, G) => {
      if (E.head && !def.totals.sub) return null;
      if (E.all && G.all) return ALL;
      if (G.all) return E.node.idx;
      if (E.all) return G.node.idx;
      const out = [];
      for (const a of E.leaves) for (const b of G.leaves) { const l = leafMap.get(a.id + '|' + b.id); if (l) for (const i of l) out.push(i); }
      return out;
    };
    /* raw aggregates [vi][ri][ci] */
    const nV = V.length, cellIdx = {};
    const raw = V.map(() => rowE.map(() => []));
    rowE.forEach((E, ri) => colE.forEach((G, ci) => {
      const idx = inter(E, G);
      V.forEach((v, vi) => { raw[vi][ri][ci] = idx && idx.length ? agg(v.agg, vals(idx, v), v) : ''; });
      cellIdx[ri + ',' + ci] = idx || [];
    }));
    /* "show values as" */
    const shown = raw.map((m) => m.map((r) => r.slice()));
    V.forEach((v, vi) => {
      if (!v.show || v.show === 'none') return;
      if (P.SHOWX[v.show]) { const rawT = toNum; P.SHOWX[v.show]({ rawAll: raw, shownAll: shown, raw: raw[vi], shown: shown[vi], rowE, colE, v, vi, V, vals: (idx) => vals(idx, v), agg: (idx) => agg(v.agg, vals(idx, v), v), ALL, toNum: rawT, rnd, def, R, C }); return; }
      const grand = toNum(agg(v.agg, vals(ALL, v), v));
      const rowTot = rowE.map((E) => toNum(agg(v.agg, vals(E.all ? ALL : E.node.idx, v), v)));
      const colTot = colE.map((G) => toNum(agg(v.agg, vals(G.all ? ALL : G.node.idx, v), v)));
      const div = (a, b) => { const n = toNum(a); return n === n && b === b && b !== 0 ? n / b : ''; };
      colE.forEach((G, ci) => {
        let acc = 0, prev = null;
        const leafRows = [];
        rowE.forEach((E, ri) => {
          const x = raw[vi][ri][ci];
          if (v.show === 'pctGrand') shown[vi][ri][ci] = div(x, grand);
          else if (v.show === 'pctRow') shown[vi][ri][ci] = div(x, rowTot[ri]);
          else if (v.show === 'pctCol') shown[vi][ri][ci] = div(x, colTot[ci]);
          else if (E.type === 'leaf' || E.type === 'root') {
            const n = toNum(x);
            if (v.show === 'run') { if (n === n) { acc += n; shown[vi][ri][ci] = rnd(acc); } } else if (v.show === 'diff') { shown[vi][ri][ci] = n === n && prev !== null ? rnd(n - prev) : ''; if (n === n) prev = n; } else if (v.show === 'rank') leafRows.push([ri, n]);
          }
        });
        if (v.show === 'rank') { const s = leafRows.filter((p) => p[1] === p[1]).map((p) => p[1]).sort((a, b) => b - a); leafRows.forEach(([ri, n]) => { shown[vi][ri][ci] = n === n ? s.indexOf(n) + 1 : ''; }); }
      });
    });
    /* assemble the matrix */
    const nameOf = (f) => f.f + (f.group ? ' (' + (((P.GL && P.GL[f.group]) || (P.GROUPS.find((g) => g[0] === f.group) || [0, f.group.replace('bin:', 'bins of ')])[1])).toLowerCase() + ')' : '');
    const compact = def.layout.compact && R.length > 1;
    const labelCols = compact ? 1 : Math.max(1, R.length);
    const valRow = nV > 1 || C.length === 0;
    const hdrRows = C.length + (valRow ? 1 : 0);
    const outCols = colE.length * nV;
    const M = [];
    const cell = (v, k, nf) => ({ v, k, nf: nf || '' });
    const lastKey = [];
    for (let h = 0; h < hdrRows; h++) {
      const row = [];
      for (let c = 0; c < labelCols; c++) row.push(cell('', 'hdr'));
      const lastHdr = h === hdrRows - 1;
      if (lastHdr) { if (compact) row[0] = cell(R.map(nameOf).join(' / '), 'hdr'); else R.forEach((f, i) => { row[i] = cell(nameOf(f), 'hdr'); }); }
      if (h < C.length) {
        let txt = nameOf(C[h]);
        if (h === 0 && nV === 1 && C.length > 0) txt = V[0].label + ' by ' + txt;
        row[labelCols - 1] = cell(txt, 'hdr');
      }
      colE.forEach((G) => {
        for (let vi = 0; vi < nV; vi++) {
          let t = '';
          if (h < C.length) {
            if (G.type === 'gt') { t = h === 0 && vi === 0 ? 'Total' : ''; lastKey[h] = ''; }
            else if (G.type === 'sub') { t = h === G.path.length - 1 && vi === 0 ? G.path[h].l + ' Total' : ''; lastKey[h] = ''; }
            else if (G.path[h]) {
              const k = G.path.slice(0, h + 1).map((x) => x.l).join('\u0001');
              if (vi === 0 && (def.layout.repeat || k !== lastKey[h])) t = G.path[h].l;
              if (vi === 0) lastKey[h] = k;
            }
          } else t = V[vi].label;
          row.push(cell(t, 'hdr'));
        }
      });
      M.push(row);
    }
    let prev = [];
    rowE.forEach((E, ri) => {
      const row = [];
      for (let c = 0; c < labelCols; c++) row.push(cell('', 'lbl'));
      const kind = E.type === 'gt' ? 'gt' : E.type === 'sub' ? 'sub' : 'val';
      if (E.type === 'gt') row[0] = cell('Grand Total', 'gt');
      else if (E.type === 'root') row[0] = cell('Total', 'lbl');
      else if (compact) { const ind = ' '.repeat(Math.max(0, E.path.length - 1)); row[0] = cell(ind + E.path[E.path.length - 1].l, E.type === 'sub' ? 'sub' : 'lbl'); }
      else if (E.type === 'sub') row[E.path.length - 1] = cell(E.path[E.path.length - 1].l + ' Total', 'sub');
      else {
        let diff = def.layout.repeat;
        E.path.forEach((k, l) => { if (!diff && (!prev[l] || prev[l].l !== k.l)) diff = true; if (diff) row[l] = cell(k.l, 'lbl'); });
        prev = E.path;
      }
      if (E.type === 'sub') prev = [];
      if (compact && E.type !== 'sub') prev = [];
      if (E.type === 'gt' || E.type === 'sub') for (let c = 1; c < labelCols; c++) row[c].k = E.type;
      colE.forEach((G, ci) => {
        for (let vi = 0; vi < nV; vi++) {
          const v = V[vi];
          let x = shown[vi][ri][ci];
          if (E.head && !def.totals.sub) x = '';
          if (x === '' && def.layout.empty === '0' && E.type !== 'sub') x = 0;
          const nf = v.nf || (v.show && v.show.indexOf('pct') === 0 ? 'pct' : (v.agg === 'count' || v.agg === 'distinct' || v.agg === 'countnums' || v.show === 'rank') ? 'num0' : '');
          row.push(cell(x, G.type === 'gt' || E.type === 'gt' ? 'gt' : kind, nf));
        }
      });
      M.push(row);
    });
    const out = { matrix: M, nr: M.length, nc: labelCols + outCols, warn, cellIdx, hdrRows, labelCols, nV, rowE, colE, records: recs.length, total: data.length, V, srcTbl: tbl, srcTbl0, nR: R.length, nC: C.length };
    P.POST.forEach((f) => { try { f(out, def, tbl); } catch (e) { warn.push('Pivot option failed: ' + e.message); } });
    out.nr = out.matrix.length; out.nc = out.matrix.reduce((m, r) => Math.max(m, r.length), 0);
    return out;
  };

  /* ---------- reading a source range ---------- */
  const pa = (a) => F.parseAddr(a);
  P.usedRange = (s) => {
    let r1 = -1, c1 = -1;
    Object.keys(s.cells || {}).forEach((a) => { const p = pa(a); if (p && s.cells[a] !== '') { if (p.r > r1) r1 = p.r; if (p.c > c1) c1 = p.c; } });
    return r1 < 0 ? null : { r0: 0, c0: 0, r1, c1 };
  };
  P.parseRange = (txt) => {
    const m = /^\s*([A-Za-z]{1,3}\d+)\s*(?::\s*([A-Za-z]{1,3}\d+))?\s*$/.exec(txt || '');
    if (!m) return null;
    const a = pa(m[1]), b = pa(m[2] || m[1]);
    if (!a || !b) return null;
    return { r0: Math.min(a.r, b.r), c0: Math.min(a.c, b.c), r1: Math.max(a.r, b.r), c1: Math.max(a.c, b.c) };
  };
  P.rangeText = (g) => F.addr(g.r0, g.c0) + ':' + F.addr(g.r1, g.c1);
  /* returns {headers, rows, range, sig} or throws */
  P.readSource = (s, rangeTxt, grow) => {
    let g = rangeTxt ? P.parseRange(rangeTxt) : P.usedRange(s);
    if (!g) throw new Error(rangeTxt ? 'The source range "' + rangeTxt + '" is not valid (use something like A1:F200)' : 'That sheet is empty');
    if (g.r1 <= g.r0) {
      if (rangeTxt && !grow) throw new Error('The source needs a header row and at least one data row');
    }
    const ev = F.evaluator(s.cells || {});
    const val = (r, c) => { const v = ev.get(F.addr(r, c)); return v instanceof F.Err ? '' : v == null ? '' : v; };
    if (grow) { let last = g.r1; for (let r = g.r1 + 1; r < Math.min(s.rows || 5000, 5000); r++) { let any = false; for (let c = g.c0; c <= g.c1 && !any; c++) if (!blank((s.cells || {})[F.addr(r, c)])) any = true; if (!any) break; last = r; } g = Object.assign({}, g, { r1: last }); }
    if (g.r1 <= g.r0) throw new Error('The source needs a header row and at least one data row');
    const seen = {}, headers = [];
    for (let c = g.c0; c <= g.c1; c++) {
      let h = String(val(g.r0, c)).trim() || 'Column ' + F.colName(c);
      if (seen[h]) { seen[h]++; h = h + ' (' + seen[h] + ')'; } else seen[h] = 1;
      headers.push(h);
    }
    const rows = []; let sig = 5381;
    for (let r = g.r0 + 1; r <= g.r1; r++) {
      const row = []; let any = false;
      for (let c = g.c0; c <= g.c1; c++) { const v = val(r, c); if (!blank(v)) any = true; row.push(v); }
      if (!any) continue;
      rows.push(row);
    }
    const flat = headers.join('\t') + '\n' + rows.map((r) => r.join('\t')).join('\n');
    for (let i = 0; i < flat.length; i++) sig = ((sig << 5) + sig + flat.charCodeAt(i)) | 0;
    return { headers, rows, range: g, sig: String(sig) };
  };
  P.fieldInfo = (tbl) => tbl.headers.map((h, i) => {
    let n = 0, d = 0, t = 0; const set = new Set();
    for (const r of tbl.rows) { const v = r[i]; if (blank(v)) continue; if (typeof v === 'number' || toNum(v) === toNum(v)) n++; else if (parseDate(v)) d++; else t++; if (set.size < 2000) set.add(String(v)); }
    const kind = n >= d && n >= t ? (n ? 'number' : 'empty') : d >= t ? 'date' : 'text';
    return { name: h, kind, distinct: set.size, values: set };
  });
  /* a sensible first pivot: first low-cardinality text column down, first number column summed */
  P.suggest = (tbl) => {
    const info = P.fieldInfo(tbl), d = P.newDef();
    const cat = info.find((f) => f.kind === 'text' && f.distinct > 1 && f.distinct <= Math.max(12, tbl.rows.length / 2)) || info.find((f) => f.kind === 'text') || info.find((f) => f.kind === 'date');
    const num = info.find((f) => f.kind === 'number' && !/\b(id|year|zip|code|no|number)\b/i.test(f.name)) || info.find((f) => f.kind === 'number');
    if (cat) d.rows.push({ f: cat.name, group: cat.kind === 'date' ? 'month' : '' });
    if (num) d.vals.push({ f: num.name, agg: 'sum', show: 'none' }); else d.vals.push({ f: cat ? cat.name : tbl.headers[0], agg: 'count', show: 'none' });
    return d;
  };

  /* ---------- writing to a sheet ---------- */
  const HDR_BG = '#dbe4f5', SUB_BG = '#eef2fa', GT_BG = '#cfd8ea';
  P.cellFmt = (c) => {
    const f = {};
    if (c.k === 'hdr') { f.b = true; f.bg = HDR_BG; f.al = 'ac'; }
    else if (c.k === 'sub') { f.b = true; f.bg = SUB_BG; }
    else if (c.k === 'gt') { f.b = true; f.bg = GT_BG; }
    else if (c.k === 'lbl') { f.b = false; }
    if (c.nf && (c.k === 'val' || c.k === 'sub' || c.k === 'gt')) f.nf = c.nf;
    if (c.k === 'val' || c.k === 'sub' || c.k === 'gt') { if (typeof c.v === 'number') f.al = 'ar'; }
    if (c.x) Object.assign(f, c.x);
    if (P.styleHook) P.styleHook(c, f);
    return Object.keys(f).some((k) => f[k]) ? f : null;
  };
  const rawOf = (v) => (typeof v === 'number' ? String(rnd(v)) : v == null ? '' : /^[=+\-@]/.test(String(v)) && !/^[-+]?\d/.test(String(v)) ? ' ' + v : String(v));
  P.rectOf = (res, at) => ({ r0: at.r, c0: at.c, r1: at.r + res.nr - 1, c1: at.c + res.nc - 1 });
  const touches = (a, b) => a && b && a.r0 <= b.r1 && a.r1 >= b.r0 && a.c0 <= b.c1 && a.c1 >= b.c0;
  P.countConflicts = (s, rect, old) => {
    let n = 0;
    for (let r = rect.r0; r <= rect.r1; r++) for (let c = rect.c0; c <= rect.c1; c++) {
      if (old && r >= old.r0 && r <= old.r1 && c >= old.c0 && c <= old.c1) continue;
      if (!blank((s.cells || {})[F.addr(r, c)])) n++;
    }
    return n;
  };
  /* writes the pivot output into sheet sid; stores/updates the definition. Returns the new rect. */
  P.write = (sid, def, res, at, label) => {
    const s = K.db.get('sheets', sid);
    if (!s) throw new Error('The sheet is gone');
    const rect = P.rectOf(res, at);
    if (rect.r1 >= 5000 || rect.c1 >= 702) throw new Error('The pivot is too big to fit on a sheet here (' + res.nr + ' rows × ' + res.nc + ' columns)');
    const cells = Object.assign({}, s.cells), fmt = Object.assign({}, s.fmt), colW = Object.assign({}, s.colW || {});
    const old = def.rect && def.dest && def.dest.sheet === sid ? def.rect : null;
    if (old) for (let r = old.r0; r <= old.r1; r++) for (let c = old.c0; c <= old.c1; c++) { const a = F.addr(r, c); delete cells[a]; delete fmt[a]; }
    res.matrix.forEach((row, i) => row.forEach((c, j) => {
      const a = F.addr(rect.r0 + i, rect.c0 + j), v = rawOf(c.v);
      if (v === '') delete cells[a]; else cells[a] = v;
      const f = P.cellFmt(c);
      if (f) fmt[a] = f; else delete fmt[a];
    }));
    for (let j = 0; j < res.labelCols; j++) { const k = rect.c0 + j; if (!colW[k] || colW[k] < 150) colW[k] = 150; }
    const pivots = (s.pivots || []).filter((p) => p.id !== def.id);
    const stored = Object.assign({}, def, { dest: { sheet: sid, addr: F.addr(at.r, at.c) }, rect, updatedAt: Date.now(), size: [res.nr, res.nc] });
    pivots.push(stored);
    K.db.update('sheets', sid, { cells, fmt, colW, pivots, rows: Math.max(s.rows || 0, rect.r1 + 12), cols: Math.min(702, Math.max(s.cols || 0, rect.c1 + 2)) }, { label: label || 'Pivot table' });
    return { rect, def: stored };
  };
  const rerender = () => { try { K.shell.render(); } catch (e) { /* ignore */ } };

  /* run a pivot definition against its source and write it. */
  P.build = (def, opts) => {
    opts = opts || {};
    const src = K.db.get('sheets', def.src.sheet);
    if (!src) throw new Error('The source sheet was deleted');
    const tbl = P.readSource(src, def.src.range, def.src.grow !== false);
    const res = P.compute(tbl, def);
    const next = Object.assign({}, def, { src: Object.assign({}, def.src, { range: P.rangeText(tbl.range) }), sig: tbl.sig });
    return { tbl, res, def: next };
  };
  P.refresh = (sid, id, quiet) => {
    const s = K.db.get('sheets', sid), def = s && (s.pivots || []).find((p) => p.id === id);
    if (!def) throw new Error('That pivot table no longer exists');
    const b = P.build(def);
    const at = F.parseAddr(def.dest.addr);
    const rect = P.rectOf(b.res, at);
    if (def.src.sheet === sid && touches(rect, P.parseRange(b.def.src.range))) throw new Error('The refreshed pivot would overlap its own source data. Move the pivot (Edit, then choose another cell).');
    P.write(sid, b.def, b.res, at, 'Refresh pivot');
    if (!quiet) UI.toast('Pivot refreshed: ' + b.res.records + ' records');
    return b;
  };
  P.refreshAll = (sid, onlyStale) => {
    const s = K.db.get('sheets', sid); if (!s) return 0;
    let n = 0;
    (s.pivots || []).slice().forEach((p) => {
      try {
        if (onlyStale) { const src = K.db.get('sheets', p.src.sheet); if (!src) return; const t = P.readSource(src, p.src.range, p.src.grow !== false); if (t.sig === p.sig) return; }
        P.refresh(sid, p.id, true); n++;
      } catch (e) { console.warn('Pivot refresh failed', e); }
    });
    return n;
  };
  P.remove = (sid, id, clear) => {
    const s = K.db.get('sheets', sid), def = s && (s.pivots || []).find((p) => p.id === id);
    if (!def) return;
    const patch = { pivots: s.pivots.filter((p) => p.id !== id) };
    if (clear && def.rect) {
      const cells = Object.assign({}, s.cells), fmt = Object.assign({}, s.fmt), r = def.rect;
      for (let i = r.r0; i <= r.r1; i++) for (let j = r.c0; j <= r.c1; j++) { const a = F.addr(i, j); delete cells[a]; delete fmt[a]; }
      patch.cells = cells; patch.fmt = fmt;
    }
    K.db.update('sheets', sid, patch, { label: clear ? 'Delete pivot' : 'Detach pivot' });
  };
  /* source records behind one pivot cell */
  P.drill = (sid, def, r, c) => {
    const b = P.build(def), res = b.res;
    const ri = r - def.rect.r0 - res.hdrRows, cj = c - def.rect.c0 - res.labelCols;
    if (ri < 0 || cj < 0) return null;
    const ci = Math.floor(cj / res.nV);
    const idx = res.cellIdx[ri + ',' + ci];
    if (!idx) return null;
    const tbl = res.srcTbl || b.tbl, hasCalc = def.calc && def.calc.length;
    return { headers: tbl.headers, rows: idx.map((i) => tbl.rows[i]).filter(Boolean), calc: hasCalc };
  };

  /* ---------- HTML preview of a computed pivot ---------- */
  P.previewHtml = (res, max) => {
    const rows = res.matrix.slice(0, max || 200);
    const body = rows.map((row, i) => '<tr class="pv-' + (i < res.hdrRows ? 'h' : row[row.length - 1].k) + '">' + row.map((c, j) => {
      const txt = typeof c.v === 'number' ? F.format(c.v, c.nf || '') : String(c.v);
      const tag = c.k === 'hdr' ? 'th' : 'td';
      return '<' + tag + (typeof c.v === 'number' ? ' class="num"' : '') + '>' + esc(txt) + '</' + tag + '>';
    }).join('') + '</tr>').join('');
    return '<div class="pv-scroll"><table class="pv-tbl">' + body + '</table></div>' + (res.matrix.length > rows.length ? '<p class="muted">Showing the first ' + rows.length + ' of ' + res.matrix.length + ' rows.</p>' : '');
  };

  /* ---------- builder dialog ---------- */
  const CSS = '.pv-b{display:grid;gap:10px;font-size:13px}.pv-b h4{margin:6px 0 2px;font-size:12px;text-transform:uppercase;letter-spacing:.04em;opacity:.7}.pv-zones{display:grid;grid-template-columns:repeat(auto-fit,minmax(250px,1fr));gap:10px}.pv-zone{border:1px solid var(--border,#cfd4dc);border-radius:8px;padding:8px;display:grid;gap:6px;align-content:start}.pv-zone>b{font-size:12px}.pv-item{display:flex;flex-wrap:wrap;gap:4px;align-items:center;background:var(--surface-2,rgba(120,130,150,.12));border-radius:6px;padding:4px 6px}.pv-item .nm{font-weight:600;margin-right:auto}.pv-item select,.pv-item input{max-width:150px;font-size:12px}.pv-x{cursor:pointer;opacity:.7}.pv-row{display:flex;flex-wrap:wrap;gap:10px;align-items:center}.pv-scroll{max-height:300px;overflow:auto;border:1px solid var(--border,#cfd4dc);border-radius:6px}.pv-tbl{border-collapse:collapse;font-size:12px;width:100%}.pv-tbl td,.pv-tbl th{padding:3px 8px;border-bottom:1px solid var(--border,#e3e6ec);white-space:nowrap}.pv-tbl td.num{text-align:right}.pv-tbl .pv-h th{background:rgba(70,110,200,.16)}.pv-tbl .pv-sub td{font-weight:600;background:rgba(70,110,200,.07)}.pv-tbl .pv-gt td{font-weight:700;background:rgba(70,110,200,.14)}.pv-warn{color:#b45309;font-size:12px}.pv-err{color:#b91c1c;font-size:12px}.pv-b input[type=text],.pv-b select{padding:3px 6px}';
  let cssOn = false;
  const addCss = () => { if (cssOn) return; cssOn = true; const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st); };
  const sel = (name, opts, cur, attrs) => '<select data-k="' + name + '"' + (attrs || '') + '>' + opts.map((o) => '<option value="' + esc(o[0]) + '"' + (String(o[0]) === String(cur) ? ' selected' : '') + '>' + esc(o[1]) + '</option>').join('') + '</select>';
  const NFS = [['', 'Auto'], ['num0', '1,235'], ['num2', '1,234.56'], ['cur', 'Currency'], ['pct', 'Percent']];

  /* opts: {sheetId, def?, range?, onDone}. */
  P.open = (opts) => {
    addCss();
    const sheets = K.db.all('sheets').slice().sort((a, b) => (a.title || '').localeCompare(b.title || ''));
    const cur = K.db.get('sheets', opts.sheetId);
    const st = P.normalize(opts.def ? U.clone(opts.def) : null);
    if (!st.id) st.id = U.uid();
    st.src = st.src || { sheet: opts.sheetId, range: opts.range || '', grow: true };
    if (st.src.grow === undefined) st.src.grow = true;
    st.dest = st.dest || { sheet: 'new', addr: '' };
    if (st.auto === undefined) st.auto = true;
    if (!st.name) st.name = 'Pivot ' + ((cur && cur.pivots ? cur.pivots.length : 0) + 1);
    const editing = !!opts.def;
    let tbl = null, res = null, err = '', suggested = false;
    const body = U.h('<div class="pv-b"></div>');
    let host = null;
    const loadSource = () => {
      err = '';
      try {
        const s = K.db.get('sheets', st.src.sheet);
        tbl = P.readSource(s, st.src.range, st.src.grow);
        if (!st.src.range) st.src.range = P.rangeText(tbl.range);
        if (!st.rows.length && !st.cols.length && !st.vals.length && !suggested && !editing) { suggested = true; const d = P.suggest(tbl); st.rows = d.rows; st.vals = d.vals; }
      } catch (e) { tbl = null; res = null; err = e.message; }
    };
    const fieldNames = () => (tbl ? tbl.headers.concat(st.calc.filter((c) => c.name).map((c) => c.name)) : []);
    const fieldKind = (f) => { if (!tbl) return 'text'; const i = tbl.headers.indexOf(f); if (i < 0) { const cc = st.calc.find((c) => c.name === f); return cc && cc.kind ? cc.kind : 'number'; } return P.fieldInfo({ headers: [f], rows: tbl.rows.map((r) => [r[i]]) })[0].kind; };
    const compute = () => { res = null; if (!tbl) return; try { res = P.compute(tbl, st); } catch (e) { err = e.message; } };
    const addSel = (zone) => '<select data-add="' + zone + '"><option value="">+ Add a field…</option>' + (zone === 'vals' ? '<option value="\u0001rec">(count of records)</option>' : '') + fieldNames().map((n) => '<option value="' + esc(n) + '">' + esc(n) + '</option>').join('') + '</select>';
    const dim = (zone) => st[zone].map((f, i) => {
      const k = fieldKind(f.f);
      const grp = k === 'text' && P.TEXTGROUPS ? sel('group', P.TEXTGROUPS, f.group || '') : k === 'date' ? sel('group', P.GROUPS, f.group || '') : k === 'number' ? (P.NUMGROUPS ? sel('group', P.NUMGROUPS, f.group && !/^bin:/.test(f.group) ? f.group : '') : '') + '<input type="text" data-k="bin" value="' + esc(f.group && f.group.indexOf('bin:') === 0 ? f.group.slice(4) : '') + '" placeholder="bin size" size="6" title="Group numbers into ranges of this size">' : '';
      const sv = f.sort === 'val' ? sel('sv', st.vals.map((v, j) => [j, v.label || P.defaultLabel(v)]), f.sv | 0) + sel('sdir', [['desc', '↓ high first'], ['asc', '↑ low first']], f.sdir || 'desc') : '';
      return '<div class="pv-item" data-z="' + zone + '" data-i="' + i + '"><span class="nm">' + esc(f.f) + '</span>' + grp + sel('sort', [['asc', 'A→Z'], ['desc', 'Z→A'], ['val', 'By value']].concat(f.order ? [['custom', 'Custom order']] : []), f.sort || 'asc') + sv + '<span class="pv-x" data-act="up" title="Move up">↑</span><span class="pv-x" data-act="down" title="Move down">↓</span><span class="pv-x" data-act="del" title="Remove">✕</span></div>';
    }).join('');
    const valsHtml = () => st.vals.map((v, i) => '<div class="pv-item" data-z="vals" data-i="' + i + '"><span class="nm">' + esc(v.f) + '</span>' + (v.rec ? '' : sel('agg', P.AGGS, v.agg)) + sel('show', P.SHOW, v.show || 'none') + sel('nf', NFS, v.nf || '') + '<input type="text" data-k="label" value="' + esc(v.label || '') + '" placeholder="' + esc(P.defaultLabel(v)) + '" title="Column title"><span class="pv-x" data-act="up">↑</span><span class="pv-x" data-act="down">↓</span><span class="pv-x" data-act="del">✕</span></div>').join('');
    const fltHtml = () => st.filters.map((f, i) => {
      const ci = tbl ? tbl.headers.indexOf(f.f) : -1;
      const hidden = (f.hide || []).length;
      return '<div class="pv-item" data-z="filters" data-i="' + i + '"><span class="nm">' + esc(f.f) + '</span><span class="muted">' + (hidden ? hidden + ' hidden' : 'all shown') + '</span><button class="btn small" data-act="pick"' + (ci < 0 && !st.calc.some((c) => c.name === f.f) ? ' disabled' : '') + '>Choose values…</button><span class="pv-x" data-act="del">✕</span></div>';
    }).join('');
    const calcHtml = () => st.calc.map((c, i) => c.fn ? '<div class="pv-item" data-z="calc" data-i="' + i + '"><span class="nm">' + esc(c.name) + '</span><span class="muted">derived: ' + esc(c.fn) + (c.src ? ' of ' + esc(c.src) : '') + '</span><span class="pv-x" data-act="del">✕</span></div>' : '<div class="pv-item" data-z="calc" data-i="' + i + '"><input type="text" data-k="cname" value="' + esc(c.name) + '" placeholder="Field name" size="14"><input type="text" data-k="cexpr" value="' + esc(c.expr) + '" placeholder="e.g. [Qty] * [Price]" size="26"><span class="pv-x" data-act="del">✕</span></div>').join('');
    const chk = (k, label, v) => '<label><input type="checkbox" data-o="' + k + '"' + (v ? ' checked' : '') + '> ' + label + '</label>';
    const draw = () => {
      const keepFocus = document.activeElement && document.activeElement.getAttribute && document.activeElement.getAttribute('data-keep');
      body.innerHTML =
        '<div class="pv-row"><label>Name <input type="text" data-o="name" value="' + esc(st.name) + '" size="18"></label>' +
        '<label>Source sheet ' + '<select data-o="srcSheet">' + sheets.map((s) => '<option value="' + s.id + '"' + (s.id === st.src.sheet ? ' selected' : '') + '>' + esc(s.title || 'Untitled') + '</option>').join('') + '</select></label>' +
        '<label>Range <input type="text" data-o="range" value="' + esc(st.src.range || '') + '" size="14" placeholder="A1:F200"></label>' + chk('grow', 'Include new rows below', st.src.grow) + '</div>' +
        (err ? '<div class="pv-err">' + esc(err) + '</div>' : '<div class="muted">' + (tbl ? tbl.rows.length + ' records, ' + tbl.headers.length + ' columns. The first row of the range is used as the field names.' : '') + '</div>') +
        '<div class="pv-zones"><div class="pv-zone"><b>Rows</b>' + dim('rows') + addSel('rows') + '</div><div class="pv-zone"><b>Columns</b>' + dim('cols') + addSel('cols') + '</div><div class="pv-zone"><b>Values</b>' + valsHtml() + addSel('vals') + '</div><div class="pv-zone"><b>Filters (hide values)</b>' + fltHtml() + addSel('filters') + '</div></div>' +
        '<details' + (st.calc.length ? ' open' : '') + '><summary>Calculated fields (' + st.calc.length + ')</summary><div class="pv-zone">' + calcHtml() + '<button class="btn small" data-act="addcalc">+ Add a calculated field</button><span class="muted">Use [Field name] with + - * / ^ and brackets. Calculated per record before totalling.</span></div></details>' +
        '<h4>Layout</h4><div class="pv-row">' + chk('trows', 'Grand total row', st.totals.rows) + chk('tcols', 'Grand total column', st.totals.cols) + chk('tsub', 'Row subtotals', st.totals.sub) + chk('tcsub', 'Column subtotals', st.totals.colSub) + chk('compact', 'Compact rows', st.layout.compact) + chk('repeat', 'Repeat labels', st.layout.repeat) +
        '<label>Empty cells ' + sel('empty', [['', 'blank'], ['0', 'zero']], st.layout.empty, ' data-o="empty"') + '</label>' +
        '<label>Only the ' + sel('topdir', [['top', 'top'], ['bottom', 'bottom']], st.topN.dir, ' data-o="topdir"') + ' <input type="text" data-o="topn" value="' + (st.topN.n || '') + '" size="3" placeholder="all"> rows by ' + sel('topv', st.vals.map((v, j) => [j, v.label || P.defaultLabel(v)]), st.topN.v | 0, ' data-o="topv"') + '</label></div>' +
        '<h4>Put the pivot</h4><div class="pv-row"><label><input type="radio" name="pvdest" data-o="destnew"' + (st.dest.sheet === 'new' ? ' checked' : '') + '> On a new sheet</label><label><input type="radio" name="pvdest" data-o="desthere"' + (st.dest.sheet !== 'new' ? ' checked' : '') + '> On sheet ' + '<select data-o="destSheet"' + (st.dest.sheet === 'new' ? ' disabled' : '') + '>' + sheets.map((s) => '<option value="' + s.id + '"' + (s.id === st.dest.sheet ? ' selected' : '') + '>' + esc(s.title || 'Untitled') + '</option>').join('') + '</select> at <input type="text" data-o="destAddr" value="' + esc(st.dest.addr) + '" size="6" placeholder="H1"' + (st.dest.sheet === 'new' ? ' disabled' : '') + '></label>' + chk('auto', 'Update it when the sheet opens and the data changed', st.auto) + '</div>' +
        '<h4>Preview' + (res ? ' (' + res.records + ' of ' + res.total + ' records, ' + res.nr + ' × ' + res.nc + ')' : '') + '</h4><div class="pv-prev">' + (res ? P.previewHtml(res, 120) : '<p class="muted">Add at least one row, column or value field to see the pivot.</p>') + '</div>' +
        (res && res.warn.length ? '<div class="pv-warn">' + res.warn.map(esc).join('<br>') + '</div>' : '');
      host = body;
      if (P.onDraw) { try { P.onDraw(body, st, redraw, { tbl, res, fieldNames, fieldKind, sheetId: opts.sheetId }); } catch (e) { console.warn(e); } }
    };
    const redraw = () => { compute(); draw(); };
    const move = (arr, i, d) => { const j = i + d; if (j < 0 || j >= arr.length) return; const t = arr[i]; arr[i] = arr[j]; arr[j] = t; };
    body.addEventListener('click', (e) => {
      const a = e.target.closest('[data-act]'); if (!a) return;
      const it = a.closest('.pv-item'), z = it && it.dataset.z, i = it && +it.dataset.i, act = a.dataset.act;
      if (act === 'addcalc') { st.calc.push({ name: 'Calc ' + (st.calc.length + 1), expr: '' }); return redraw(); }
      if (!it) return;
      if (act === 'del') { st[z].splice(i, 1); }
      else if (act === 'up') move(st[z], i, -1);
      else if (act === 'down') move(st[z], i, 1);
      else if (act === 'pick') {
        const f = st.filters[i];
        const ci = tbl.headers.indexOf(f.f);
        const lab = new Map();
        const rowsX = st.calc.length ? P.compute(tbl, Object.assign({}, st, { rows: [{ f: f.f, group: f.group }], cols: [], vals: [], filters: [], topN: { n: 0 }, totals: { rows: false, cols: false } })) : null;
        if (ci >= 0) tbl.rows.forEach((r) => { const k = keyOf(r[ci], f.group); lab.set(k.l, k); });
        else if (rowsX) rowsX.rowE.forEach((E) => { if (E.path[0]) lab.set(E.path[0].l, E.path[0]); });
        const keys = Array.from(lab.values()).sort(cmpKey).slice(0, 500);
        const hide = new Set(f.hide || []);
        const box = U.h('<div style="max-height:320px;overflow:auto;display:grid;gap:4px">' + keys.map((k) => '<label><input type="checkbox" data-v="' + esc(k.l) + '"' + (hide.has(k.l) ? '' : ' checked') + '> ' + esc(k.l) + '</label>').join('') + '</div>');
        UI.modal({ title: 'Show which "' + f.f + '" values?', body: box, actions: [{ label: 'Show all', onClick: () => { f.hide = []; redraw(); } }, { label: 'Apply', primary: true, onClick: () => { f.hide = Array.from(box.querySelectorAll('input')).filter((x) => !x.checked).map((x) => x.getAttribute('data-v')); redraw(); } }] });
        return;
      }
      redraw();
    });
    body.addEventListener('change', (e) => {
      const t = e.target;
      if (t.dataset.add !== undefined) {
        const v = t.value, z = t.dataset.add; if (!v) return;
        if (z === 'vals') st.vals.push(v === '\u0001rec' ? { f: '(count of records)', agg: 'count', show: 'none', rec: true, label: 'Records' } : { f: v, agg: fieldKind(v) === 'number' ? 'sum' : 'count', show: 'none' });
        else if (z === 'filters') { if (!st.filters.some((f) => f.f === v)) st.filters.push({ f: v, hide: [] }); }
        else if (!st.rows.concat(st.cols).some((f) => f.f === v)) st[z].push({ f: v, sort: 'asc', group: fieldKind(v) === 'date' ? 'month' : '' });
        return redraw();
      }
      const it = t.closest('.pv-item');
      if (it && t.dataset.k) {
        const z = it.dataset.z, i = +it.dataset.i, o = st[z][i], k = t.dataset.k;
        if (k === 'group') o.group = t.value;
        else if (k === 'bin') o.group = parseFloat(t.value) > 0 ? 'bin:' + parseFloat(t.value) : '';
        else if (k === 'sv') o.sv = +t.value;
        else if (k === 'sdir') o.sdir = t.value;
        else if (k === 'sort') o.sort = t.value;
        else if (k === 'agg') o.agg = t.value;
        else if (k === 'show') o.show = t.value;
        else if (k === 'nf') o.nf = t.value;
        else if (k === 'label') o.label = t.value.trim();
        else if (k === 'cname') o.name = t.value.trim();
        else if (k === 'cexpr') o.expr = t.value;
        return redraw();
      }
      const o = t.dataset.o;
      if (!o) return;
      if (o === 'name') st.name = t.value;
      else if (o === 'srcSheet') { st.src.sheet = t.value; st.src.range = ''; st.rows = []; st.cols = []; st.vals = []; st.filters = []; suggested = false; loadSource(); }
      else if (o === 'range') { st.src.range = t.value.trim(); loadSource(); }
      else if (o === 'grow') { st.src.grow = t.checked; loadSource(); }
      else if (o === 'trows') st.totals.rows = t.checked;
      else if (o === 'tcols') st.totals.cols = t.checked;
      else if (o === 'tsub') st.totals.sub = t.checked;
      else if (o === 'tcsub') st.totals.colSub = t.checked;
      else if (o === 'compact') st.layout.compact = t.checked;
      else if (o === 'repeat') st.layout.repeat = t.checked;
      else if (o === 'empty') st.layout.empty = t.value;
      else if (o === 'topn') st.topN.n = Math.max(0, Math.floor(parseFloat(t.value) || 0));
      else if (o === 'topdir') st.topN.dir = t.value;
      else if (o === 'topv') st.topN.v = +t.value;
      else if (o === 'auto') st.auto = t.checked;
      else if (o === 'destnew') st.dest.sheet = 'new';
      else if (o === 'desthere') { st.dest.sheet = opts.sheetId; if (!st.dest.addr) st.dest.addr = freeSpot(opts.sheetId); }
      else if (o === 'destSheet') { st.dest.sheet = t.value; st.dest.addr = freeSpot(t.value); }
      else if (o === 'destAddr') st.dest.addr = t.value.trim().toUpperCase();
      redraw();
    });
    const freeSpot = (sid) => { const s = K.db.get('sheets', sid), u = s && P.usedRange(s); return u ? F.addr(0, Math.min(700, u.c1 + 2)) : 'A1'; };
    loadSource(); compute(); draw();
    const create = async () => {
      const bad = (m) => { UI.toast(m, { error: true }); return false; };
      if (!tbl) return bad(err || 'Pick a source range first');
      if (!res || (!st.rows.length && !st.cols.length && !st.vals.length)) return bad('Add at least one field first');
      if (res.warn.length) return bad(res.warn[0]);
      const def = Object.assign({}, st, { sig: tbl.sig, src: Object.assign({}, st.src, { range: P.rangeText(tbl.range) }) });
      try {
        let sid, at;
        if (def.dest.sheet === 'new') {
          const ns = K.db.create('sheets', { title: (def.name || 'Pivot') + ' – ' + ((K.db.get('sheets', def.src.sheet) || {}).title || 'Sheet'), cells: {}, fmt: {}, colW: {}, rows: Math.max(100, res.nr + 12), cols: Math.max(12, res.nc + 2), pivots: [] }, { label: 'New pivot sheet' });
          sid = ns.id; at = { r: 0, c: 0 };
        } else {
          sid = def.dest.sheet; at = F.parseAddr(def.dest.addr || 'A1');
          if (!at) return bad('The destination cell is not valid (try H1)');
          const s = K.db.get('sheets', sid), rect = P.rectOf(res, at);
          if (sid === def.src.sheet && touches(rect, P.parseRange(def.src.range))) return bad('The pivot would cover its own source data. Choose a cell to the right of or below the data.');
          const old = editing && opts.def.dest && opts.def.dest.sheet === sid ? opts.def.rect : null;
          const n = P.countConflicts(s, rect, old);
          if (n && !(await UI.confirm('That area already holds ' + n + ' filled cell' + (n === 1 ? '' : 's') + '. Overwrite them?'))) return false;
        }
        /* editing a pivot whose output moves to another sheet: detach the old one */
        if (editing && opts.def.dest && opts.def.dest.sheet !== sid && K.db.get('sheets', opts.def.dest.sheet)) P.remove(opts.def.dest.sheet, opts.def.id, true);
        const r = P.write(sid, def, res, at, editing ? 'Edit pivot' : 'Create pivot');
        UI.toast('Pivot created: ' + res.nr + ' rows × ' + res.nc + ' columns');
        if (sid !== opts.sheetId) location.hash = '#/sheets/' + sid; else rerender();
        if (opts.onDone) opts.onDone(r);
        return true;
      } catch (e) { console.error(e); return bad(e.message); }
    };
    UI.modal({ title: editing ? 'Edit pivot table' : 'New pivot table', wide: true, body, actions: [{ label: 'Copy as CSV', onClick: () => { if (!res) return UI.toast('Nothing to copy yet'); K.copyText(U.csvStringify(res.matrix.map((r) => r.map((c) => (typeof c.v === 'number' ? String(c.v) : c.v))))); UI.toast('Copied'); return false; } }, { label: editing ? 'Save and rebuild' : 'Create pivot', primary: true, onClick: create }, { label: 'Cancel' }] });
  };

  /* ---------- toolbar entry ---------- */
  const ctx = () => (K.edPlus && K.edPlus.apps && K.edPlus.apps.sheets ? K.edPlus.apps.sheets.ctx() : null);
  const sid = () => K.shell.route.id;
  const showRecords = (d) => {
    if (!d) return UI.toast('Click a number inside a pivot table first', { error: true });
    const t = '<div class="pv-scroll"><table class="pv-tbl"><tr>' + d.headers.map((h) => '<th>' + esc(h) + '</th>').join('') + '</tr>' + d.rows.slice(0, 500).map((r) => '<tr>' + r.map((v) => '<td>' + esc(v) + '</td>').join('') + '</tr>').join('') + '</table></div>' + (d.rows.length > 500 ? '<p class="muted">First 500 of ' + d.rows.length + ' records.</p>' : '');
    UI.modal({ title: d.rows.length + ' source record' + (d.rows.length === 1 ? '' : 's'), wide: true, body: U.h('<div>' + t + '</div>'), actions: [{ label: 'Copy as CSV', onClick: () => { K.copyText(U.csvStringify([d.headers].concat(d.rows.map((r) => r.map(String))))); UI.toast('Copied'); return false; } }, { label: 'Close', primary: true }] });
  };
  const quick = (id) => {
    try {
      const s = K.db.get('sheets', id), t = P.readSource(s, '', true), d = P.suggest(t);
      Object.assign(d, { id: U.uid(), name: 'Quick pivot', auto: true, src: { sheet: id, range: P.rangeText(t.range), grow: true }, dest: { sheet: 'new', addr: '' }, sig: t.sig });
      const res = P.compute(t, d);
      const ns = K.db.create('sheets', { title: 'Quick pivot – ' + (s.title || 'Sheet'), cells: {}, fmt: {}, colW: {}, rows: Math.max(100, res.nr + 12), cols: Math.max(12, res.nc + 2), pivots: [] }, { label: 'New pivot sheet' });
      P.write(ns.id, d, res, { r: 0, c: 0 }, 'Quick pivot');
      UI.toast('Quick pivot: ' + (d.rows[0] ? d.rows[0].f : 'all') + ' by ' + d.vals[0].f);
      location.hash = '#/sheets/' + ns.id;
    } catch (e) { UI.toast(e.message, { error: true }); }
  };
  const menu = (btn) => {
    const id = sid(), s = K.db.get('sheets', id); if (!s) return;
    addCss();
    const x = ctx(), cur = x ? x.cur() : null, sel = x ? x.sel() : null;
    const pv = (s.pivots || []);
    const inside = cur ? pv.find((p) => p.rect && cur.r >= p.rect.r0 && cur.r <= p.rect.r1 && cur.c >= p.rect.c0 && cur.c <= p.rect.c1) : null;
    const items = [
      { label: 'New pivot table…', icon: 'plus', run: () => { let range = ''; if (sel && (sel.r1 > sel.r0 || sel.c1 > sel.c0)) range = P.rangeText(sel); P.open({ sheetId: id, range }); } },
      { label: 'Quick pivot from the data (automatic)', icon: 'apps', run: () => quick(id) }
    ];
    if (inside) items.push({ label: 'Show the records behind this cell', icon: 'search', run: () => { try { showRecords(P.drill(id, inside, cur.r, cur.c)); } catch (e) { UI.toast(e.message, { error: true }); } } });
    pv.forEach((p) => {
      items.push({ label: 'Edit “' + p.name + '”…', icon: 'edit', run: () => P.open({ sheetId: id, def: p }) });
      items.push({ label: 'Refresh “' + p.name + '”', icon: 'refresh', run: () => { try { P.refresh(id, p.id); rerender(); } catch (e) { UI.toast(e.message, { error: true }); } } });
      items.push({ label: 'Delete “' + p.name + '” (remove the table)', icon: 'trash', run: async () => { if (await UI.confirm('Delete the pivot table “' + p.name + '” and clear its cells?')) { P.remove(id, p.id, true); rerender(); } } });
      items.push({ label: 'Keep “' + p.name + '” as plain values', icon: 'down', run: () => { P.remove(id, p.id, false); UI.toast('Now plain values'); rerender(); } });
    });
    if (pv.length > 1) items.push({ label: 'Refresh all pivot tables here', icon: 'refresh', run: () => { const n = P.refreshAll(id, false); UI.toast(n + ' refreshed'); rerender(); } });
    UI.menu(btn, items);
  };
  P.inject = () => {
    const t = document.querySelector('.view-sheets .title-inp'), bar = t && t.closest('.toolbar');
    if (!bar || bar.querySelector('[data-pivot]')) return;
    const b = U.h('<button class="icon-btn" data-pivot title="Pivot tables"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 10h18M9 10v10M3 15h6M14 14h4"/></svg></button>');
    b.onclick = (e) => menu(e.currentTarget);
    const anchor = bar.querySelector('[data-pluse]') || bar.querySelector('[data-more]');
    if (anchor) bar.insertBefore(b, anchor); else bar.appendChild(b);
    /* keep pivots whose source changed up to date when the sheet is shown */
    const id = K.shell.route && K.shell.route.id, s = id && K.db.get('sheets', id);
    if (s && (s.pivots || []).some((p) => p.auto) && !P._auto[id]) {
      P._auto[id] = 1;
      setTimeout(() => { try { const stale = (s.pivots || []).filter((p) => p.auto); let n = 0; stale.forEach((p) => { const src = K.db.get('sheets', p.src.sheet); if (!src) return; const tb = P.readSource(src, p.src.range, p.src.grow !== false); if (tb.sig !== p.sig) { P.refresh(id, p.id, true); n++; } }); if (n) { UI.toast(n + ' pivot table' + (n === 1 ? '' : 's') + ' updated from changed data'); rerender(); } } catch (e) { console.warn(e); } }, 300);
    }
  };
  P._auto = {};
  if (typeof document === 'undefined' || typeof MutationObserver === 'undefined') return;
  let queued = false;
  const queue = () => { if (!queued) { queued = true; (window.requestAnimationFrame || setTimeout)(() => { queued = false; try { P.inject(); } catch (e) { console.warn(e); } }); } };
  /* forget the "already refreshed" marker whenever another sheet is shown */
  window.addEventListener('hashchange', () => { P._auto = {}; });
  const root = document.getElementById('view') || document.body;
  new MutationObserver(queue).observe(root, { childList: true, subtree: true });
  queue();
})();
