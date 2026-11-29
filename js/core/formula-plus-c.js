/* Formula library, part C: lookup and reference, dynamic-array functions and database functions.
   Array results are returned as 2-D arrays; a cell shows the first element, and nesting (SUM(FILTER(...)), INDEX(SORT(...),1,2)) works. */
(function () {
  'use strict';
  const F = K.formula, H = F.H, FN = F.FN, LAZY = F.LAZY;
  const { err, toNum, toStr, toBool, flat, isErr, mapArr } = H;
  const D = (cat, syn, fn) => { const n = syn.slice(0, syn.indexOf('(')).toUpperCase(); FN[n] = fn; F.META[n] = { cat, syn }; };
  const L = (cat, syn, fn) => { const n = syn.slice(0, syn.indexOf('(')).toUpperCase(); LAZY[n] = fn; F.META[n] = { cat, syn }; };
  const num = toNum, opt = (x, d) => (x === undefined || x === '' ? d : toNum(x));
  const grid = (a) => (Array.isArray(a) ? a : [[a]]);
  const R = 'Lookup & Reference';
  const lc = (v) => (typeof v === 'string' ? v.toLowerCase() : v);
  /* comparison used for lookups: numbers < text < logical, text case-insensitive */
  const rankType = (v) => (typeof v === 'number' ? 0 : typeof v === 'string' ? 1 : typeof v === 'boolean' ? 2 : 3);
  const cmp = (a, b) => { const ta = rankType(a), tb = rankType(b); if (ta !== tb) return ta - tb; if (ta === 1) { a = a.toLowerCase(); b = b.toLowerCase(); } return a < b ? -1 : a > b ? 1 : 0; };
  const same = (a, b) => (typeof a === 'string' && typeof b === 'string' ? a.toLowerCase() === b.toLowerCase() : a === b);
  const wild = (k) => typeof k === 'string' && /[*?]/.test(k);
  const eqf = (key, w) => { if (w && wild(key)) { const rx = new RegExp('^(?:' + H.wildRx(key).source + ')$', 'i'); return (v) => typeof v === 'string' && rx.test(v); } return (v) => same(v, key); };
  /* find index in a 1-D list. type: 0 exact, 1 largest <=, -1 smallest >= ; sorted assumed for approx */
  const findIn = (list, key, type, wc) => {
    if (type === 0) { const f = eqf(key, wc); return list.findIndex((v) => !isErr(v) && f(v)); }
    let best = -1;
    if (type > 0) { for (let i = 0; i < list.length; i++) { const v = list[i]; if (isErr(v) || v === '' || rankType(v) !== rankType(key)) continue; if (cmp(v, key) <= 0) { if (best < 0 || cmp(v, list[best]) >= 0) best = i; } } }
    else { for (let i = 0; i < list.length; i++) { const v = list[i]; if (isErr(v) || v === '' || rankType(v) !== rankType(key)) continue; if (cmp(v, key) >= 0) { if (best < 0 || cmp(v, list[best]) <= 0) best = i; } } }
    return best;
  };
  H.findIn = findIn;
  D(R, 'VLOOKUP(lookup_value, table_array, col_index_num, [range_lookup])', ([key, table, col, approx]) => {
    const T = grid(table), c = Math.trunc(num(col)) - 1;
    if (c < 0) throw err('#VALUE!'); if (c >= T[0].length) throw err('#REF!');
    const exact = approx !== undefined && !toBool(approx);
    const i = findIn(T.map((r) => r[0]), key, exact ? 0 : 1, true);
    if (i < 0) throw err('#N/A');
    return T[i][c];
  });
  D(R, 'HLOOKUP(lookup_value, table_array, row_index_num, [range_lookup])', ([key, table, row, approx]) => {
    const T = grid(table), r = Math.trunc(num(row)) - 1;
    if (r < 0) throw err('#VALUE!'); if (r >= T.length) throw err('#REF!');
    const exact = approx !== undefined && !toBool(approx);
    const i = findIn(T[0], key, exact ? 0 : 1, true);
    if (i < 0) throw err('#N/A');
    return T[r][i];
  });
  D(R, 'LOOKUP(lookup_value, lookup_vector, [result_vector])', ([key, vec, res]) => {
    const V = grid(vec); let list, out;
    if (res !== undefined) { list = flat([vec]); out = flat([res]); } else if (V.length >= V[0].length) { list = V.map((r) => r[0]); out = V.map((r) => r[r.length - 1]); } else { list = V[0]; out = V[V.length - 1]; }
    const i = findIn(list, key, 1, false); if (i < 0) throw err('#N/A'); return out[i];
  });
  D(R, 'MATCH(lookup_value, lookup_array, [match_type])', ([key, arr, t]) => {
    const list = flat([arr]), mt = Math.trunc(opt(t, 1));
    const i = findIn(list, key, mt === 0 ? 0 : mt > 0 ? 1 : -1, true);
    if (i < 0) throw err('#N/A'); return i + 1;
  });
  D(R, 'XMATCH(lookup_value, lookup_array, [match_mode], [search_mode])', ([key, arr, mm, sm]) => {
    const list = flat([arr]), m = Math.trunc(opt(mm, 0)), s = Math.trunc(opt(sm, 1));
    const i = xfind(list, key, m, s); if (i < 0) throw err('#N/A'); return i + 1;
  });
  const xfind = (list, key, m, s) => {
    const idx = list.map((_, i) => i); const order = s === -1 ? idx.slice().reverse() : idx;
    if (s === 2 || s === -2) { // binary search assumed sorted asc (2) / desc (-2): use linear scan with comparison
      const asc = s === 2; let best = -1;
      for (const i of idx) { const v = list[i]; if (isErr(v) || rankType(v) !== rankType(key)) continue; const c = cmp(v, key) * (asc ? 1 : -1); if (c === 0) return i; if (m === -1 && c < 0 && (best < 0 || cmp(v, list[best]) * (asc ? 1 : -1) > 0)) best = i; if (m === 1 && c > 0 && (best < 0 || cmp(v, list[best]) * (asc ? 1 : -1) < 0)) best = i; }
      return best;
    }
    const f = m === 2 ? eqf(key, true) : (v) => same(v, key);
    for (const i of order) if (!isErr(list[i]) && f(list[i])) return i;
    if (m === -1 || m === 1) { let best = -1; for (const i of order) { const v = list[i]; if (isErr(v) || v === '' || rankType(v) !== rankType(key)) continue; const c = cmp(v, key); if (m === -1 && c < 0 && (best < 0 || cmp(v, list[best]) > 0)) best = i; if (m === 1 && c > 0 && (best < 0 || cmp(v, list[best]) < 0)) best = i; } return best; }
    return -1;
  };
  D(R, 'XLOOKUP(lookup_value, lookup_array, return_array, [if_not_found], [match_mode], [search_mode])', ([key, la, ra, nf, mm, sm]) => {
    const A = grid(la), Rt = grid(ra); const vertical = A[0].length === 1 || A.length >= A[0].length && A[0].length === 1;
    const list = flat([la]); const i = xfind(list, key, Math.trunc(opt(mm, 0)), Math.trunc(opt(sm, 1)));
    if (i < 0) { if (nf !== undefined) return nf; throw err('#N/A'); }
    if (A[0].length === 1 && A.length > 1 || (A.length === 1 && A[0].length === 1)) { if (Rt.length < A.length) throw err('#VALUE!'); return [Rt[i]]; }
    if (Rt[0].length < A[0].length) throw err('#VALUE!'); return Rt.map((r) => [r[i]]);
  });
  D(R, 'INDEX(array, row_num, [column_num], [area_num])', ([arr, r, c]) => {
    const A = grid(arr), rn = r === undefined ? 0 : Math.trunc(num(r)), cn = c === undefined ? 0 : Math.trunc(num(c));
    if (rn < 0 || cn < 0) throw err('#VALUE!');
    const isRow = A.length === 1 && A[0].length > 1;
    if (c === undefined && isRow) { if (rn === 0) return A; if (rn > A[0].length) throw err('#REF!'); return A[0][rn - 1]; }
    if (rn > A.length || cn > A[0].length) throw err('#REF!');
    if (rn === 0 && cn === 0) return A;
    if (rn === 0) return A.map((row) => [row[cn - 1]]);
    if (cn === 0) return [A[rn - 1]];
    const v = A[rn - 1][cn - 1]; if (isErr(v)) throw v; return v;
  });
  D(R, 'CHOOSECOLS(array, col_num1, ...)', ([a, ...cs]) => { const A = grid(a), ix = flat(cs).map((x) => Math.trunc(num(x))); if (ix.some((i) => i === 0 || Math.abs(i) > A[0].length)) throw err('#VALUE!'); return A.map((r) => ix.map((i) => r[i > 0 ? i - 1 : r.length + i])); });
  D(R, 'CHOOSEROWS(array, row_num1, ...)', ([a, ...rs]) => { const A = grid(a), ix = flat(rs).map((x) => Math.trunc(num(x))); if (ix.some((i) => i === 0 || Math.abs(i) > A.length)) throw err('#VALUE!'); return ix.map((i) => A[i > 0 ? i - 1 : A.length + i].slice()); });
  D(R, 'TRANSPOSE(array)', ([a]) => { const A = grid(a); return A[0].map((_, j) => A.map((r) => r[j])); });
  D(R, 'TOCOL(array, [ignore], [scan_by_column])', ([a, ig, sc]) => { const A = grid(a); const byCol = sc !== undefined && toBool(sc); let v = byCol ? A[0].map((_, j) => A.map((r) => r[j])).flat() : A.flat(); const i = opt(ig, 0); v = v.filter((x) => !((i === 1 || i === 3) && (x === '' || x == null)) && !((i === 2 || i === 3) && isErr(x))); return v.map((x) => [x]); });
  D(R, 'TOROW(array, [ignore], [scan_by_column])', ([a, ig, sc]) => FN.TOCOL([a, ig, sc]).map((r) => r[0]).reduce((o, x) => { o[0].push(x); return o; }, [[]]));
  D(R, 'VSTACK(array1, [array2], ...)', (as) => { const G = as.map(grid); const w = Math.max(...G.map((g) => g[0].length)); return G.flatMap((g) => g.map((r) => r.concat(Array(w - r.length).fill(err('#N/A'))))); });
  D(R, 'HSTACK(array1, [array2], ...)', (as) => { const G = as.map(grid); const h = Math.max(...G.map((g) => g.length)); return Array.from({ length: h }, (_, i) => G.flatMap((g) => (g[i] ? g[i] : Array(g[0].length).fill(err('#N/A'))))); });
  D(R, 'TAKE(array, rows, [columns])', ([a, r, c]) => { let A = grid(a); const rn = opt(r, A.length); A = rn >= 0 ? A.slice(0, rn) : A.slice(rn); if (c !== undefined) { const cn = num(c); A = A.map((row) => (cn >= 0 ? row.slice(0, cn) : row.slice(cn))); } if (!A.length || !A[0].length) throw err('#CALC!'); return A; });
  D(R, 'DROP(array, rows, [columns])', ([a, r, c]) => { let A = grid(a); const rn = opt(r, 0); A = rn >= 0 ? A.slice(rn) : A.slice(0, A.length + rn); if (c !== undefined) { const cn = num(c); A = A.map((row) => (cn >= 0 ? row.slice(cn) : row.slice(0, row.length + cn))); } if (!A.length || !A[0].length) throw err('#CALC!'); return A; });
  D(R, 'EXPAND(array, rows, [columns], [pad_with])', ([a, r, c, p]) => { const A = grid(a), rn = opt(r, A.length), cn = opt(c, A[0].length); if (rn < A.length || cn < A[0].length) throw err('#VALUE!'); return Array.from({ length: rn }, (_, i) => Array.from({ length: cn }, (_, j) => (A[i] && A[i][j] !== undefined ? A[i][j] : p === undefined ? err('#N/A') : p))); });
  const wrap = (byRow) => ([a, n, p]) => { const v = flat([a]), k = Math.trunc(num(n)); if (k < 1) throw err('#NUM!'); const chunks = []; for (let i = 0; i < v.length; i += k) { const ch = v.slice(i, i + k); while (ch.length < k) ch.push(p === undefined ? err('#N/A') : p); chunks.push(ch); } return byRow ? chunks : chunks[0].map((_, j) => chunks.map((c) => c[j])); };
  D(R, 'WRAPROWS(vector, wrap_count, [pad_with])', wrap(true)); D(R, 'WRAPCOLS(vector, wrap_count, [pad_with])', wrap(false));
  D(R, 'SEQUENCE(rows, [columns], [start], [step])', ([r, c, s, st]) => { const rn = Math.trunc(num(r)), cn = Math.trunc(opt(c, 1)), s0 = opt(s, 1), step = opt(st, 1); if (rn < 1 || cn < 1 || rn * cn > 200000) throw err('#CALC!'); return Array.from({ length: rn }, (_, i) => Array.from({ length: cn }, (_, j) => s0 + (i * cn + j) * step)); });
  D(R, 'RANDARRAY([rows], [columns], [min], [max], [whole_number])', ([r, c, mn, mx, w]) => { const rn = Math.trunc(opt(r, 1)), cn = Math.trunc(opt(c, 1)), lo = opt(mn, 0), hi = opt(mx, 1), whole = w !== undefined && toBool(w); if (rn < 1 || cn < 1 || rn * cn > 200000) throw err('#CALC!'); return Array.from({ length: rn }, () => Array.from({ length: cn }, () => (whole ? Math.ceil(lo) + Math.floor(Math.random() * (Math.floor(hi) - Math.ceil(lo) + 1)) : lo + Math.random() * (hi - lo)))); });
  const sortRows = (A, keys, orders) => A.map((r, i) => i).sort((x, y) => { for (let k = 0; k < keys.length; k++) { const c = cmp(keys[k][x], keys[k][y]) * orders[k]; if (c) return c; } return x - y; });
  D(R, 'SORT(array, [sort_index], [sort_order], [by_col])', ([a, si, so, bc]) => { let A = grid(a); const byCol = bc !== undefined && toBool(bc); if (byCol) A = A[0].map((_, j) => A.map((r) => r[j])); const idx = Math.trunc(opt(si, 1)) - 1; if (idx < 0 || idx >= A[0].length) throw err('#VALUE!'); const ord = opt(so, 1) === -1 ? -1 : 1; const o = sortRows(A, [A.map((r) => r[idx])], [ord]).map((i) => A[i]); return byCol ? o[0].map((_, j) => o.map((r) => r[j])) : o; });
  D(R, 'SORTBY(array, by_array1, [sort_order1], ...)', ([a, ...rest]) => { const A = grid(a), keys = [], ords = []; for (let i = 0; i < rest.length; i += 2) { const k = flat([rest[i]]); if (k.length !== A.length) throw err('#VALUE!'); keys.push(k); ords.push(opt(rest[i + 1], 1) === -1 ? -1 : 1); } return sortRows(A, keys, ords).map((i) => A[i]); });
  D(R, 'UNIQUE(array, [by_col], [exactly_once])', ([a, bc, once]) => { let A = grid(a); const byCol = bc !== undefined && toBool(bc), only = once !== undefined && toBool(once); if (byCol) A = A[0].map((_, j) => A.map((r) => r[j])); const key = (r) => JSON.stringify(r.map((v) => (typeof v === 'string' ? v.toLowerCase() : v))); const cnt = new Map(); A.forEach((r) => cnt.set(key(r), (cnt.get(key(r)) || 0) + 1)); const seen = new Set(); const o = []; A.forEach((r) => { const k = key(r); if (only ? cnt.get(k) === 1 : !seen.has(k)) { o.push(r); } seen.add(k); }); if (!o.length) throw err('#CALC!'); return byCol ? o[0].map((_, j) => o.map((r) => r[j])) : o; });
  D(R, 'FILTER(array, include, [if_empty])', ([a, inc, ie]) => { const A = grid(a), I = grid(inc); let o; if (I[0].length === 1 && I.length === A.length) o = A.filter((_, i) => toBool(I[i][0])); else if (I.length === 1 && I[0].length === A[0].length) { const keep = I[0].map((v) => toBool(v)); o = A.map((r) => r.filter((_, j) => keep[j])); if (!keep.some(Boolean)) o = []; } else throw err('#VALUE!'); if (!o.length || !o[0].length) { if (ie !== undefined) return ie; throw err('#CALC!'); } return o; });
  D(R, 'ADDRESS(row_num, column_num, [abs_num], [a1], [sheet_text])', ([r, c, ab, a1, sh]) => { const rn = Math.trunc(num(r)), cn = Math.trunc(num(c)), t = Math.trunc(opt(ab, 1)); if (rn < 1 || cn < 1) throw err('#VALUE!'); const useA1 = a1 === undefined || toBool(a1); let s; if (useA1) s = (t === 2 || t === 4 ? '' : '$') .replace('$', t === 1 || t === 3 ? '$' : '') + F.colName(cn - 1) + (t === 1 || t === 2 ? '$' : '') + rn; else s = 'R' + (t === 1 || t === 2 ? rn : '[' + rn + ']') + 'C' + (t === 1 || t === 3 ? cn : '[' + cn + ']'); if (useA1) s = (t === 1 || t === 3 ? '$' : '') + F.colName(cn - 1) + (t === 1 || t === 2 ? '$' : '') + rn; return sh !== undefined ? toStr(sh) + '!' + s : s; });
  D(R, 'HYPERLINK(link_location, [friendly_name])', ([u, n]) => (n === undefined ? toStr(u) : n));
  D(R, 'ENCODEURL(text)', ([t]) => encodeURIComponent(toStr(t)).replace(/[!'()*]/g, (c) => '%' + c.charCodeAt(0).toString(16).toUpperCase()));
  D(R, 'AREAS(reference)', () => 1);
  const refRange = (node, ctx) => { if (!node) throw err('#VALUE!'); if (node.k === 'ref') return { r0: F.parseAddr(node.v).r, c0: F.parseAddr(node.v).c, r1: F.parseAddr(node.v).r, c1: F.parseAddr(node.v).c }; if (node.k === 'range') { const p = F.parseAddr(node.a), q = F.parseAddr(node.b); return { r0: Math.min(p.r, q.r), c0: Math.min(p.c, q.c), r1: Math.max(p.r, q.r), c1: Math.max(p.c, q.c) }; } throw err('#VALUE!'); };
  const fromRect = (g, ctx) => { if (g.r0 < 0 || g.c0 < 0) throw err('#REF!'); if (g.r0 === g.r1 && g.c0 === g.c1) { const v = ctx.valueOf(F.addr(g.r0, g.c0)); if (isErr(v)) throw v; return v; } return ctx.range(F.addr(g.r0, g.c0), F.addr(g.r1, g.c1)); };
  L(R, 'OFFSET(reference, rows, cols, [height], [width])', (a, ev, ctx) => { const g = refRange(a[0], ctx); const dr = Math.trunc(num(ev(a[1]))), dc = Math.trunc(num(ev(a[2]))); const h = a[3] && a[3].k !== 'miss' ? Math.trunc(num(ev(a[3]))) : g.r1 - g.r0 + 1, w = a[4] && a[4].k !== 'miss' ? Math.trunc(num(ev(a[4]))) : g.c1 - g.c0 + 1; if (h < 1 || w < 1) throw err('#REF!'); const r0 = g.r0 + dr, c0 = g.c0 + dc; return fromRect({ r0, c0, r1: r0 + h - 1, c1: c0 + w - 1 }, a[0].sh === undefined ? ctx : ctx.on(a[0].sh)); });
  L(R, 'INDIRECT(ref_text, [a1])', (a, ev, ctx) => { let t = toStr(ev(a[0])).trim(); const pre = /^(?:'((?:[^']|'')+)'|([^'!]+))!(.*)$/.exec(t); if (pre) t = pre[3]; const m = /^([A-Z]{1,3}\d+)(?::([A-Z]{1,3}\d+))?$/.exec(t.replace(/\$/g, '').toUpperCase()); if (!m) throw err('#REF!'); const p = F.parseAddr(m[1]), q = F.parseAddr(m[2] || m[1]); return fromRect({ r0: Math.min(p.r, q.r), c0: Math.min(p.c, q.c), r1: Math.max(p.r, q.r), c1: Math.max(p.c, q.c) }, pre ? ctx.on(pre[1] !== undefined ? pre[1].replace(/''/g, "'") : pre[2]) : ctx); });

  /* ---------- database ---------- */
  const DB = 'Database';
  const dbRows = (db, field, crit) => {
    const T = grid(db), head = T[0].map((h) => toStr(h).toLowerCase());
    let fi; if (typeof field === 'number') fi = Math.trunc(field) - 1; else fi = head.indexOf(toStr(field).toLowerCase());
    if (fi < 0 || fi >= head.length) throw err('#VALUE!');
    const C = grid(crit), ch = C[0].map((h) => toStr(h).toLowerCase());
    const rows = T.slice(1).filter((row) => C.slice(1).some((cr) => cr.every((cv, j) => { if (cv === '' || cv == null) return true; const ci = head.indexOf(ch[j]); if (ci < 0) throw err('#VALUE!'); const v = row[ci]; const ctext = typeof cv === 'number' ? '=' + cv : String(cv); const f = H.matchCrit(/^(<=|>=|<>|=|<|>)/.test(ctext) ? ctext : '=' + ctext); return f(v); })));
    return rows.map((r) => r[fi]);
  };
  const dbn = (v) => v.filter((x) => typeof x === 'number');
  const dbf = (name, f) => D(DB, name + '(database, field, criteria)', ([d, fld, c]) => f(dbRows(d, fld, c)));
  dbf('DSUM', (v) => dbn(v).reduce((s, x) => s + x, 0));
  dbf('DAVERAGE', (v) => { const n = dbn(v); if (!n.length) throw err('#DIV/0!'); return n.reduce((s, x) => s + x, 0) / n.length; });
  dbf('DCOUNT', (v) => dbn(v).length); dbf('DCOUNTA', (v) => v.filter((x) => x !== '' && x != null).length);
  dbf('DMAX', (v) => { const n = dbn(v); return n.length ? Math.max(...n) : 0; }); dbf('DMIN', (v) => { const n = dbn(v); return n.length ? Math.min(...n) : 0; });
  dbf('DPRODUCT', (v) => dbn(v).reduce((s, x) => s * x, 1));
  dbf('DGET', (v) => { if (!v.length) throw err('#VALUE!'); if (v.length > 1) throw err('#NUM!'); return v[0]; });
  dbf('DSTDEV', (v) => Math.sqrt(H.vari(dbn(v), false))); dbf('DSTDEVP', (v) => Math.sqrt(H.vari(dbn(v), true)));
  dbf('DVAR', (v) => H.vari(dbn(v), false)); dbf('DVARP', (v) => H.vari(dbn(v), true));
  F.refreshFunctions();
})();
