/* Pivot Plus D: the pivot tools catalogue. Every tool edits a pivot definition (or reports on / exports the result) and then
   rebuilds the pivot, so a tool works on a pivot stored in a sheet and, from the builder, on the definition being edited.
   Tools are generated from the registries in pivot-plus-a/b/c (aggregations, show-as modes, groupings, derived fields,
   filters, data steps, colour rules, themes) plus a set of hand-written layout, label, source, output and analysis tools. */
(function () {
  'use strict';
  const P = K.pivot;
  if (!P || !P.REG || !P.POST) return;
  const U = K.util, UI = K.ui, F = K.formula, esc = U.esc;
  const REG = P.REG, toNum = P.toNum, blank = P.blank, rnd = P.rnd;
  const TOOLS = (P.TOOLS = []);
  const seenLabel = new Set();
  const add = (cat, label, run, o) => { if (seenLabel.has(label)) return; seenLabel.add(label); TOOLS.push(Object.assign({ cat, label, run }, o || {})); };
  const px = (d) => (d.px = d.px || {});
  const fieldsOf = (a) => a.fields();
  const sel = (name, label, opts, value) => ({ name, label, type: 'select', options: opts, value: value != null ? value : Array.isArray(opts[0]) ? opts[0][0] : opts[0] });
  const txt = (name, label, value) => ({ name, label, type: 'text', value: value == null ? '' : value });
  const num = (name, label, value) => ({ name, label, type: 'number', value: value == null ? '' : value });
  const chk = (name, label, value) => ({ name, label, type: 'checkbox', value: !!value });
  const area = (name, label, value, rows) => ({ name, label, type: 'textarea', rows: rows || 4, value: value || '', full: true });
  const opt = (l) => l.map((x) => (Array.isArray(x) ? { value: x[0], label: x[1] } : x));
  const fsel = (a, name, label, kind) => { const l = a.fields(kind); return sel(name, label, l.length ? l : a.fields()); };
  const valSel = (d, name, label) => sel(name, label, opt(d.vals.map((v, i) => [i, v.label || P.defaultLabel(v)])), 0);
  const COLORS = Object.keys(P.PAL || {});
  const colSel = (name, label, def) => sel(name, label, COLORS.concat(['#ffd54f', '#80cbc4', '#90caf9', '#ce93d8', '#ef9a9a', '#a5d6a7']), def || COLORS[0]);

  /* a tool: set(d) changes the definition; ask() first collects values */
  const set = (cat, label, fn) => add(cat, label, (d, a) => fn(d, a));
  const askT = (cat, label, fields, fn) => add(cat, label, async (d, a) => { const fl = typeof fields === 'function' ? fields(d, a) : fields; const v = fl.length ? await a.ask(label.replace(/…$/, ''), fl) : {}; if (!v) return false; return fn(d, v, a); });
  const view = (cat, label, fn, fields) => add(cat, label, async (d, a) => { let v = {}; if (fields) { v = await a.ask(label.replace(/…$/, ''), typeof fields === 'function' ? fields(d, a) : fields); if (!v) return false; } const c = a.compute(); if (!c) return false; await fn(c.res, d, a, v, c); return false; }, { view: true });

  const dimOf = (d, zone, f) => d[zone].find((x) => x.f === f);
  const ensureDim = (d, zone, f, extra) => { const other = zone === 'rows' ? 'cols' : 'rows'; d[other] = d[other].filter((x) => x.f !== f); let o = dimOf(d, zone, f); if (!o) { o = { f, sort: 'asc', group: '' }; d[zone].push(o); } return Object.assign(o, extra || {}); };
  const dimNames = (d) => d.rows.concat(d.cols).map((x) => x.f);

  /* ---------- 1. calculations (one tool for every aggregation) ---------- */
  REG.aggs.forEach((g) => {
    const needP = /parameter|\(set/.test(g.label), needQ = /parameters/.test(g.label);
    askT('Calculations', 'Add value: ' + g.label + '…', (d, a) => [fsel(a, 'f', 'Field')].concat(needP ? [txt('p', needQ ? 'First value' : 'Parameter', needQ ? '4' : '50')] : []).concat(needQ ? [txt('q', 'Second value', '9')] : []).concat([txt('label', 'Column title (optional)')]), (d, v) => { const o = { f: v.f, agg: g.name, show: 'none' }; if (needP) o.p = v.p; if (needQ) o.q = v.q; if (v.label) o.label = v.label; d.vals.push(o); });
  });
  P.AGGS.slice(0, 13).forEach((g) => askT('Calculations', 'Add value: ' + g[1] + '…', (d, a) => [fsel(a, 'f', 'Field'), txt('label', 'Column title (optional)')], (d, v) => { const o = { f: v.f, agg: g[0], show: 'none' }; if (v.label) o.label = v.label; d.vals.push(o); }));
  askT('Calculations', 'Change how a value is calculated…', (d) => [valSel(d, 'i', 'Value'), sel('agg', 'Calculation', opt(P.AGGS)), txt('p', 'Parameter (for percentile, trimmed mean, counts above…)', '')], (d, v) => { const o = d.vals[+v.i]; if (!o) return false; o.agg = v.agg; if (v.p !== '') o.p = v.p; delete o.label; });
  askT('Calculations', 'Set the extra parameters of a value…', (d) => [valSel(d, 'i', 'Value'), txt('p', 'Parameter p'), txt('q', 'Parameter q (second value)'), valSel(d, 'ref', 'Compare with (for ratio / difference modes)')], (d, v) => { const o = d.vals[+v.i]; if (!o) return false; o.p = v.p; o.q = v.q; o.ref = +v.ref; });
  askT('Calculations', 'Rename a value’s column title…', (d) => [valSel(d, 'i', 'Value'), txt('t', 'New title')], (d, v) => { if (d.vals[+v.i]) d.vals[+v.i].label = v.t; });
  askT('Calculations', 'Remove a value…', (d) => [valSel(d, 'i', 'Value')], (d, v) => { d.vals.splice(+v.i, 1); });
  askT('Calculations', 'Duplicate a value with another calculation…', (d) => [valSel(d, 'i', 'Value'), sel('agg', 'Calculation', opt(P.AGGS))], (d, v) => { const o = Object.assign({}, d.vals[+v.i], { agg: v.agg }); delete o.label; d.vals.splice(+v.i + 1, 0, o); });
  askT('Calculations', 'Move a value earlier…', (d) => [valSel(d, 'i', 'Value')], (d, v) => { const i = +v.i; if (i > 0) { const t = d.vals[i]; d.vals[i] = d.vals[i - 1]; d.vals[i - 1] = t; } });
  askT('Calculations', 'Move a value later…', (d) => [valSel(d, 'i', 'Value')], (d, v) => { const i = +v.i; if (i < d.vals.length - 1) { const t = d.vals[i]; d.vals[i] = d.vals[i + 1]; d.vals[i + 1] = t; } });
  askT('Calculations', 'Number format of a value…', (d) => [valSel(d, 'i', 'Value'), sel('nf', 'Format', opt([['', 'Automatic'], ['num0', '1,235'], ['num2', '1,234.56'], ['cur', 'Currency'], ['pct', 'Percent'], ['date', 'Date']]))], (d, v) => { if (d.vals[+v.i]) d.vals[+v.i].nf = v.nf; });
  askT('Calculations', 'Add a calculated field from a formula…', () => [txt('name', 'Field name', 'Margin'), txt('expr', 'Formula, e.g. [Revenue] - [Cost]', '')], (d, v, a) => { if (!v.name.trim() || !v.expr.trim()) return false; try { P.parseExpr(v.expr); } catch (e) { UI.toast(e.message, { error: true }); return false; } d.calc.push({ name: v.name.trim(), expr: v.expr }); });
  [['Profit margin', '([Revenue] - [Cost]) / [Revenue]'], ['Line total', '[Qty] * [Price]'], ['Percent change', '([New] - [Old]) / [Old]'], ['Discounted price', '[Price] * (1 - [Discount])']].forEach(([n, e]) => askT('Calculations', 'Calculated field idea: ' + n + '…', (d, a) => [txt('name', 'Field name', n), txt('expr', 'Formula (edit field names)', e)], (d, v) => { try { P.parseExpr(v.expr); } catch (er) { UI.toast(er.message, { error: true }); return false; } d.calc.push({ name: v.name.trim() || n, expr: v.expr }); }));
  askT('Calculations', 'Remove a calculated or derived field…', (d) => [sel('n', 'Field', d.calc.map((c) => c.name).concat(d.calc.length ? [] : ['(none)']))], (d, v) => { const n = d.calc.length; d.calc = d.calc.filter((c) => c.name !== v.n); ['rows', 'cols', 'vals', 'filters'].forEach((z) => { d[z] = d[z].filter((x) => x.f !== v.n); }); if (d.calc.length === n) return false; });
  /* ---------- 2. show values as ---------- */
  P.SHOW.forEach((m) => { if (m[0] === 'none') return; const needRef = /another value field/.test(m[1]); askT('Show values as', 'Show values as: ' + m[1] + '…', (d) => [valSel(d, 'i', 'Value')].concat(needRef ? [valSel(d, 'ref', 'Compare with')] : []), (d, v) => { const o = d.vals[+v.i]; if (!o) return false; o.show = m[0]; if (needRef) o.ref = +v.ref; }); });
  askT('Show values as', 'Show every value as plain numbers', () => [], (d) => { d.vals.forEach((v) => { v.show = 'none'; }); });
  /* ---------- 3. fields and layout of fields ---------- */
  ['rows', 'cols', 'filters'].forEach((z) => askT('Fields', 'Add a field to ' + (z === 'filters' ? 'the filters' : z) + '…', (d, a) => [fsel(a, 'f', 'Field')], (d, v, a) => { if (z === 'filters') { if (!d.filters.some((x) => x.f === v.f)) d.filters.push({ f: v.f, hide: [] }); } else ensureDim(d, z, v.f, { group: a.kindOf(v.f) === 'date' ? 'month' : '' }); }));
  askT('Fields', 'Add a value field…', (d, a) => [fsel(a, 'f', 'Field')], (d, v, a) => { d.vals.push({ f: v.f, agg: a.kindOf(v.f) === 'number' ? 'sum' : 'count', show: 'none' }); });
  set('Fields', 'Add a count of records', (d) => { d.vals.push({ f: '(count of records)', agg: 'count', show: 'none', rec: true, label: 'Records' }); });
  askT('Fields', 'Remove a field from the pivot…', (d) => [sel('f', 'Field', dimNames(d).concat(d.filters.map((x) => x.f)).concat(d.vals.map((x) => x.f)).filter((v, i, a) => a.indexOf(v) === i))], (d, v) => { ['rows', 'cols', 'filters', 'vals'].forEach((z) => { d[z] = d[z].filter((x) => x.f !== v.f); }); });
  askT('Fields', 'Move a field to the rows…', (d) => [sel('f', 'Field', dimNames(d))], (d, v) => { const o = dimOf(d, 'cols', v.f) || dimOf(d, 'rows', v.f); if (o) { d.cols = d.cols.filter((x) => x.f !== v.f); if (!dimOf(d, 'rows', v.f)) d.rows.push(o); } });
  askT('Fields', 'Move a field to the columns…', (d) => [sel('f', 'Field', dimNames(d))], (d, v) => { const o = dimOf(d, 'rows', v.f) || dimOf(d, 'cols', v.f); if (o) { d.rows = d.rows.filter((x) => x.f !== v.f); if (!dimOf(d, 'cols', v.f)) d.cols.push(o); } });
  askT('Fields', 'Move a field to the filters…', (d) => [sel('f', 'Field', dimNames(d))], (d, v) => { d.rows = d.rows.filter((x) => x.f !== v.f); d.cols = d.cols.filter((x) => x.f !== v.f); if (!d.filters.some((x) => x.f === v.f)) d.filters.push({ f: v.f, hide: [] }); });
  set('Fields', 'Swap rows and columns', (d) => { const r = d.rows; d.rows = d.cols; d.cols = r; });
  askT('Fields', 'Move a row field up…', (d) => [sel('f', 'Field', d.rows.map((x) => x.f))], (d, v) => { const i = d.rows.findIndex((x) => x.f === v.f); if (i > 0) { const t = d.rows[i]; d.rows[i] = d.rows[i - 1]; d.rows[i - 1] = t; } else return false; });
  askT('Fields', 'Move a row field down…', (d) => [sel('f', 'Field', d.rows.map((x) => x.f))], (d, v) => { const i = d.rows.findIndex((x) => x.f === v.f); if (i >= 0 && i < d.rows.length - 1) { const t = d.rows[i]; d.rows[i] = d.rows[i + 1]; d.rows[i + 1] = t; } else return false; });
  askT('Fields', 'Move a column field earlier…', (d) => [sel('f', 'Field', d.cols.map((x) => x.f))], (d, v) => { const i = d.cols.findIndex((x) => x.f === v.f); if (i > 0) { const t = d.cols[i]; d.cols[i] = d.cols[i - 1]; d.cols[i - 1] = t; } else return false; });
  askT('Fields', 'Move a column field later…', (d) => [sel('f', 'Field', d.cols.map((x) => x.f))], (d, v) => { const i = d.cols.findIndex((x) => x.f === v.f); if (i >= 0 && i < d.cols.length - 1) { const t = d.cols[i]; d.cols[i] = d.cols[i + 1]; d.cols[i + 1] = t; } else return false; });
  set('Fields', 'Clear all fields', (d) => { d.rows = []; d.cols = []; d.vals = []; d.filters = []; });
  set('Fields', 'Remove all column fields', (d) => { d.cols = []; });
  set('Fields', 'Remove all row fields', (d) => { d.rows = []; });
  set('Fields', 'Keep only the first row field', (d) => { d.rows = d.rows.slice(0, 1); });
  set('Fields', 'Keep only the first value', (d) => { d.vals = d.vals.slice(0, 1); });
  /* sorting and ordering of labels */
  const dimSel = (d) => sel('f', 'Field', dimNames(d).length ? dimNames(d) : ['(none)']);
  const onDim = (d, f, fn) => { const o = dimOf(d, 'rows', f) || dimOf(d, 'cols', f); if (!o) return false; fn(o); };
  askT('Sort and order', 'Sort a field A to Z…', (d) => [dimSel(d)], (d, v) => onDim(d, v.f, (o) => { o.sort = 'asc'; }));
  askT('Sort and order', 'Sort a field Z to A…', (d) => [dimSel(d)], (d, v) => onDim(d, v.f, (o) => { o.sort = 'desc'; }));
  askT('Sort and order', 'Sort a field by a value, largest first…', (d) => [dimSel(d), valSel(d, 'i', 'Value')], (d, v) => onDim(d, v.f, (o) => { o.sort = 'val'; o.sv = +v.i; o.sdir = 'desc'; }));
  askT('Sort and order', 'Sort a field by a value, smallest first…', (d) => [dimSel(d), valSel(d, 'i', 'Value')], (d, v) => onDim(d, v.f, (o) => { o.sort = 'val'; o.sv = +v.i; o.sdir = 'asc'; }));
  askT('Sort and order', 'Give a field a custom order…', (d) => [dimSel(d), area('o', 'Labels in the order you want, one per line', '', 6)], (d, v) => onDim(d, v.f, (o) => { o.order = v.o.split(/\n+/).map((x) => x.trim()).filter(Boolean); o.sort = 'custom'; }));
  askT('Sort and order', 'Remove the custom order of a field…', (d) => [dimSel(d)], (d, v) => onDim(d, v.f, (o) => { delete o.order; o.sort = 'asc'; }));
  askT('Sort and order', 'Put these labels first…', (d) => [dimSel(d), txt('o', 'Labels separated by ;', '')], (d, v) => onDim(d, v.f, (o) => { const first = v.o.split(';').map((x) => x.trim()).filter(Boolean); o.order = first; o.sort = 'custom'; }));
  set('Sort and order', 'Sort every row field A to Z', (d) => d.rows.forEach((o) => { o.sort = 'asc'; }));
  set('Sort and order', 'Sort every row field by the first value, largest first', (d) => d.rows.forEach((o) => { o.sort = 'val'; o.sv = 0; o.sdir = 'desc'; }));
  set('Sort and order', 'Sort every row field by the first value, smallest first', (d) => d.rows.forEach((o) => { o.sort = 'val'; o.sv = 0; o.sdir = 'asc'; }));
  set('Sort and order', 'Sort every column field by the first value, largest first', (d) => d.cols.forEach((o) => { o.sort = 'val'; o.sv = 0; o.sdir = 'desc'; }));
  set('Sort and order', 'Sort every column field A to Z', (d) => d.cols.forEach((o) => { o.sort = 'asc'; }));
  [['total', 'the total column'], ['0', 'the first column']].forEach(([c, l]) => ['desc', 'asc'].forEach((dir) => askT('Sort and order', 'Sort the rows by ' + l + ', ' + (dir === 'desc' ? 'largest' : 'smallest') + ' first…', (d) => [valSel(d, 'i', 'Value')], (d, v) => { px(d).rsort = { vi: +v.i, col: c, dir }; })));
  set('Sort and order', 'Stop sorting the rows by a column', (d) => { delete px(d).rsort; });
  /* ---------- 4. grouping ---------- */
  REG.groups.forEach((g) => { const arg = /^(edges|contains|fyear|fquarter|prefix|suffix|round|pctband)$/.test(g.id); askT('Grouping', 'Group a ' + g.kind + ' field by ' + g.label + '…', (d, a) => [fsel(a, 'f', 'Field', g.kind), sel('z', 'Put it in', ['rows', 'columns'])].concat(arg ? [txt('a', 'Setting (list, month number, letters or decimals)', g.id === 'edges' ? '10,50,100' : g.id === 'contains' ? 'text' : g.id === 'fyear' || g.id === 'fquarter' ? '4' : '2')] : []), (d, v) => { ensureDim(d, v.z === 'rows' ? 'rows' : 'cols', v.f, { group: arg ? g.id + ':' + v.a : g.id }); });
  });
  askT('Grouping', 'Group numbers into equal ranges…', (d, a) => [fsel(a, 'f', 'Field', 'number'), num('n', 'Range size', 10), sel('z', 'Put it in', ['rows', 'columns'])], (d, v) => { if (!(v.n > 0)) return false; ensureDim(d, v.z === 'rows' ? 'rows' : 'cols', v.f, { group: 'bin:' + v.n }); });
  askT('Grouping', 'Remove the grouping of a field…', (d) => [dimSel(d)], (d, v) => onDim(d, v.f, (o) => { o.group = ''; }));
  P.GROUPS.slice(1, 7).filter((g) => !REG.groups.some((r) => r.id === g[0])).forEach((g) => askT('Grouping', 'Group a date field by ' + g[1].toLowerCase() + '…', (d, a) => [fsel(a, 'f', 'Field', 'date'), sel('z', 'Put it in', ['rows', 'columns'])], (d, v) => { ensureDim(d, v.z === 'rows' ? 'rows' : 'cols', v.f, { group: g[0] }); }));
  askT('Grouping', 'Combine labels into groups…', (d) => [dimSel(d), area('m', 'One rule per line: label=Group (several labels: a|b=Group)', '', 6)], (d, v) => onDim(d, v.f, (o) => { const m = {}; v.m.split(/\n+/).forEach((l) => { const k = l.indexOf('='); if (k > 0) { const to = l.slice(k + 1).trim(); l.slice(0, k).split('|').forEach((x) => { m[x.trim().toLowerCase()] = to; }); } }); o.map = m; }));
  askT('Grouping', 'Remove the label groups of a field…', (d) => [dimSel(d)], (d, v) => onDim(d, v.f, (o) => { delete o.map; }));
  askT('Grouping', 'Rename a label shown in the pivot…', (d) => [dimSel(d), txt('a', 'Label as it is now'), txt('b', 'New label')], (d, v) => { if (!v.a) return false; const r = (px(d).ren = px(d).ren || {}); (r[v.f] = r[v.f] || {})[v.a] = v.b; });
  set('Grouping', 'Forget all renamed labels', (d) => { delete px(d).ren; });
  /* ---------- 5. derived fields ---------- */
  REG.derive.forEach((g) => askT('New fields', 'New field: ' + g.label + '…', (d, a) => [txt('name', 'Name of the new field', g.label)].concat(g.nsrc >= 1 ? [fsel(a, 'src', g.nsrc === 2 ? (g.cat === 'By group' ? 'Group by field' : 'First field') : 'Source field', g.cat === 'Date' ? 'date' : g.cat === 'Number' ? 'number' : g.cat === 'Text' ? 'text' : undefined)] : []).concat(g.nsrc >= 2 ? [fsel(a, 'src2', g.cat === 'By group' ? 'Value field' : 'Second field')] : []).concat(g.arg ? [txt('arg', g.arg, '')] : []).concat([sel('z', 'Also use it as', ['(nothing)', 'a row', 'a column', 'a value', 'a filter'])]), (d, v) => {
    let nm = v.name.trim() || g.label; while (d.calc.some((c) => c.name === nm)) nm += ' 2';
    d.calc.push(P.deriveSpec(g.fn, v.src || '', v.src2 || '', v.arg || '', nm));
    if (v.z === 'a row') ensureDim(d, 'rows', nm); else if (v.z === 'a column') ensureDim(d, 'cols', nm); else if (v.z === 'a value') d.vals.push({ f: nm, agg: g.kind === 'number' ? 'sum' : 'count', show: 'none' }); else if (v.z === 'a filter') d.filters.push({ f: nm, hide: [] });
  }));
  /* ---------- 6. record filters ---------- */
  REG.rowops.forEach((o) => [false, true].forEach((neg) => askT('Filter records', (neg ? 'Drop records where the field ' : 'Keep records where the field ') + o.label + '…', (d, a) => [fsel(a, 'f', 'Field')].concat(o.args >= 1 ? [txt('a', o.args === 2 ? 'From' : /field/.test(o.label) ? 'Other field name' : 'Value')] : []).concat(o.args >= 2 ? [txt('b', 'To')] : []).concat([sel('c', 'Combine with earlier conditions using', ['AND', 'OR'])]), (d, v) => { d.rf = d.rf || []; d.rf.push({ f: v.f, op: o.op, a: v.a, b: v.b, not: neg, or: v.c === 'OR' && d.rf.length > 0 }); })));
  askT('Filter records', 'Switch one record condition off or on…', (d) => [sel('n', 'Condition', (d.rf || []).map((e, i) => [i, e.f + ' ' + e.op + ' ' + (e.a || '')]).concat((d.rf || []).length ? [] : [['x', '(none)']]).map((x) => ({ value: x[0], label: x[1] })))], (d, v) => { const e = (d.rf || [])[+v.n]; if (!e) return false; e.off = !e.off; });
  askT('Filter records', 'Remove one record condition…', (d) => [sel('n', 'Condition', (d.rf || []).map((e, i) => ({ value: i, label: e.f + ' ' + e.op + ' ' + (e.a || '') })).concat((d.rf || []).length ? [] : [{ value: 'x', label: '(none)' }]))], (d, v) => { if (!(d.rf || [])[+v.n]) return false; d.rf.splice(+v.n, 1); });
  set('Filter records', 'Remove all record conditions', (d) => { d.rf = []; });
  set('Filter records', 'Switch all record conditions off', (d) => (d.rf || []).forEach((e) => { e.off = true; }));
  set('Filter records', 'Switch all record conditions on', (d) => (d.rf || []).forEach((e) => { e.off = false; }));
  askT('Filter records', 'Show only some labels of a field…', (d, a) => [fsel(a, 'f', 'Field'), txt('v', 'Labels to show, separated by ;')], (d, v, a) => { const keep = v.v.split(';').map((x) => x.trim().toLowerCase()).filter(Boolean); const all = a.labelsOf(v.f, d); let o = d.filters.find((x) => x.f === v.f); if (!o) { o = { f: v.f, hide: [] }; d.filters.push(o); } o.hide = all.filter((l) => !keep.includes(String(l).toLowerCase())); });
  askT('Filter records', 'Hide some labels of a field…', (d, a) => [fsel(a, 'f', 'Field'), txt('v', 'Labels to hide, separated by ;')], (d, v) => { const hide = v.v.split(';').map((x) => x.trim()).filter(Boolean); let o = d.filters.find((x) => x.f === v.f); if (!o) { o = { f: v.f, hide: [] }; d.filters.push(o); } o.hide = Array.from(new Set(o.hide.concat(hide))); });
  askT('Filter records', 'Show all labels of a filter field…', (d) => [sel('f', 'Field', d.filters.map((x) => x.f).concat(d.filters.length ? [] : ['(none)']))], (d, v) => { const o = d.filters.find((x) => x.f === v.f); if (!o) return false; o.hide = []; });
  set('Filter records', 'Show all labels of every filter', (d) => d.filters.forEach((o) => { o.hide = []; }));
  set('Filter records', 'Hide the blank label of every row and column field', (d) => { dimNames(d).forEach((f) => { let o = d.filters.find((x) => x.f === f); if (!o) { o = { f, hide: [] }; d.filters.push(o); } if (!o.hide.includes('(blank)')) o.hide.push('(blank)'); }); });
  askT('Filter records', 'Only the top N groups of the first row field…', () => [num('n', 'How many', 10), sel('dir', 'Which end', ['top', 'bottom']), num('v', 'By value number (1 = first)', 1)], (d, v) => { d.topN = { n: Math.max(0, Math.floor(v.n)), dir: v.dir, v: Math.max(0, Math.floor(v.v) - 1) }; });
  [3, 5, 10, 20].forEach((n) => set('Filter records', 'Only the top ' + n + ' groups of the first row field', (d) => { d.topN = { n, dir: 'top', v: 0 }; }));
  [3, 5, 10].forEach((n) => set('Filter records', 'Only the bottom ' + n + ' groups of the first row field', (d) => { d.topN = { n, dir: 'bottom', v: 0 }; }));
  set('Filter records', 'Show all groups (turn off top / bottom N)', (d) => { d.topN = { n: 0, v: 0, dir: 'top' }; });
  /* value filters on rows */
  ['gt', 'ge', 'lt', 'le', 'eq', 'ne'].forEach((op) => askT('Filter the result', 'Keep rows where a value is ' + { gt: 'greater than', ge: 'at least', lt: 'less than', le: 'at most', eq: 'equal to', ne: 'not equal to' }[op] + '…', (d) => [valSel(d, 'i', 'Value'), num('a', 'Number', 0), sel('col', 'Look at', opt([['total', 'The total column'], ['any', 'Any column'], ['all', 'Every column'], ['0', 'The first column']]))], (d, v) => { const l = (px(d).vf = px(d).vf || []); l.push({ vi: +v.i, op, a: v.a, col: v.col }); }));
  askT('Filter the result', 'Keep rows where a value is between two numbers…', (d) => [valSel(d, 'i', 'Value'), num('a', 'From', 0), num('b', 'To', 100), sel('col', 'Look at', opt([['total', 'The total column'], ['any', 'Any column'], ['all', 'Every column']]))], (d, v) => { (px(d).vf = px(d).vf || []).push({ vi: +v.i, op: 'between', a: v.a, b: v.b, col: v.col }); });
  [['top', 'largest'], ['bottom', 'smallest']].forEach(([op, l]) => askT('Filter the result', 'Keep only the N rows with the ' + l + ' value…', (d) => [valSel(d, 'i', 'Value'), num('a', 'How many', 5)], (d, v) => { (px(d).vf = px(d).vf || []).push({ vi: +v.i, op, a: v.a, col: 'total' }); }));
  set('Filter the result', 'Remove the filters on the result', (d) => { delete px(d).vf; });
  set('Filter the result', 'Drop rows that are empty', (d) => { px(d).dropRows = 'blank'; });
  set('Filter the result', 'Drop rows that are empty or zero', (d) => { px(d).dropRows = 'zero'; });
  set('Filter the result', 'Drop columns that are empty', (d) => { px(d).dropCols = 'blank'; });
  set('Filter the result', 'Drop columns that are empty or zero', (d) => { px(d).dropCols = 'zero'; });
  set('Filter the result', 'Keep empty rows and columns', (d) => { delete px(d).dropRows; delete px(d).dropCols; });
  askT('Filter the result', 'Hide rows with these labels…', () => [txt('v', 'Labels separated by ;')], (d, v) => { px(d).hideRows = v.v.split(';').map((x) => x.trim()).filter(Boolean); });
  askT('Filter the result', 'Hide columns with these labels…', () => [txt('v', 'Labels separated by ;')], (d, v) => { px(d).hideCols = v.v.split(';').map((x) => x.trim()).filter(Boolean); });
  set('Filter the result', 'Show hidden rows and columns again', (d) => { delete px(d).hideRows; delete px(d).hideCols; });
  /* ---------- 7. data preparation steps ---------- */
  REG.prep.forEach((o) => askT('Prepare the data', 'Data step: ' + o.label + '…', (d, a) => o.params.map((p) => p.type === 'field' ? sel(p.k, p.label, ['(all fields)'].concat(a.sourceFields())) : p.type === 'sheet' ? sel(p.k, p.label, opt(K.db.all('sheets').map((s) => [s.id, s.title || 'Untitled']))) : p.type === 'choice' ? sel(p.k, p.label, p.opts) : txt(p.k, p.label, p.def || '')), (d, v) => { const st = { op: o.op }; o.params.forEach((p) => { let x = v[p.k]; if (p.type === 'field' && x === '(all fields)') x = ''; st[p.k] = x; }); (d.prep = d.prep || []).push(st); }));
  askT('Prepare the data', 'Switch a data step off or on…', (d) => [sel('n', 'Step', (d.prep || []).map((e, i) => ({ value: i, label: (i + 1) + '. ' + e.op + (e.f ? ' ' + e.f : '') })).concat((d.prep || []).length ? [] : [{ value: 'x', label: '(none)' }]))], (d, v) => { const e = (d.prep || [])[+v.n]; if (!e) return false; e.off = !e.off; });
  askT('Prepare the data', 'Remove one data step…', (d) => [sel('n', 'Step', (d.prep || []).map((e, i) => ({ value: i, label: (i + 1) + '. ' + e.op + (e.f ? ' ' + e.f : '') })).concat((d.prep || []).length ? [] : [{ value: 'x', label: '(none)' }]))], (d, v) => { if (!(d.prep || [])[+v.n]) return false; d.prep.splice(+v.n, 1); });
  set('Prepare the data', 'Remove all data steps', (d) => { d.prep = []; });
  [['Trim and collapse spaces in every field', [{ op: 'trim' }, { op: 'collapse' }]], ['Clean text: trim, merge case spellings, no hidden characters', [{ op: 'nonprint' }, { op: 'trim' }]], ['Treat n/a, null, none, - as blank everywhere', [{ op: 'nullwords', a: 'n/a; null; none; -; ?' }]], ['Remove total and repeated header rows', [{ op: 'droptotals' }, { op: 'dropheaders' }]], ['Fix numbers stored as text everywhere', [{ op: 'textnum' }]]].forEach(([l, steps]) => set('Prepare the data', 'Quick clean: ' + l, (d) => { d.prep = (d.prep || []).concat(steps.map((s) => Object.assign({}, s))); }));
  /* ---------- 8. layout and totals ---------- */
  const tg = (cat, label, path, key, on) => set(cat, label, (d) => { d[path] = d[path] || {}; d[path][key] = on; });
  [['rows', 'grand total row'], ['cols', 'grand total column'], ['sub', 'row subtotals'], ['colSub', 'column subtotals']].forEach(([k, l]) => { tg('Layout', 'Show the ' + l, 'totals', k, true); tg('Layout', 'Hide the ' + l, 'totals', k, false); });
  set('Layout', 'Hide all totals', (d) => { d.totals = { rows: false, cols: false, sub: false, colSub: false }; });
  set('Layout', 'Show all totals', (d) => { d.totals = { rows: true, cols: true, sub: true, colSub: true }; });
  tg('Layout', 'Compact rows (one label column)', 'layout', 'compact', true); tg('Layout', 'Outline rows (one label column per field)', 'layout', 'compact', false);
  tg('Layout', 'Repeat labels in every row', 'layout', 'repeat', true); tg('Layout', 'Show each label once', 'layout', 'repeat', false);
  set('Layout', 'Empty cells show zero', (d) => { d.layout.empty = '0'; delete px(d).emptyText; }); set('Layout', 'Empty cells stay blank', (d) => { d.layout.empty = ''; delete px(d).emptyText; });
  ['–', '—', 'n/a', '-', '·', '0.00', 'none', '(empty)'].forEach((t) => set('Layout', 'Empty cells show “' + t + '”', (d) => { px(d).emptyText = t; }));
  askT('Layout', 'Empty cells show custom text…', () => [txt('t', 'Text')], (d, v) => { px(d).emptyText = v.t; });
  set('Layout', 'Turn the pivot sideways (transpose the result)', (d) => { px(d).transpose = true; }); set('Layout', 'Turn the sideways pivot back', (d) => { delete px(d).transpose; });
  set('Layout', 'Blank row between groups', (d) => { px(d).spacer = 'group'; }); set('Layout', 'Blank row after every row', (d) => { px(d).spacer = 'leaf'; }); set('Layout', 'Remove blank rows between groups', (d) => { delete px(d).spacer; });
  set('Layout', 'Number the rows (#)', (d) => { px(d).rownum = true; }); set('Layout', 'Stop numbering the rows', (d) => { delete px(d).rownum; });
  [['avg', 'an average'], ['sum', 'a sum'], ['min', 'the smallest'], ['max', 'the largest'], ['median', 'the median'], ['count', 'a count'], ['stdev', 'the standard deviation'], ['range', 'the range']].forEach(([k, l]) => { set('Layout', 'Add a row with ' + l + ' of each column', (d) => { const e = (px(d).extra = px(d).extra || []); if (!e.includes(k)) e.push(k); else return false; }); });
  [['avg', 'an average'], ['sum', 'a sum'], ['min', 'the smallest'], ['max', 'the largest'], ['count', 'a count']].forEach(([k, l]) => set('Layout', 'Add a column with ' + l + ' of each row', (d) => { const e = (px(d).extraCols = px(d).extraCols || []); if (!e.includes(k)) e.push(k); else return false; }));
  set('Layout', 'Remove the extra rows and columns', (d) => { delete px(d).extra; delete px(d).extraCols; });
  set('Layout', 'Tidy: no spacers, numbers, extras or transposing', (d) => { ['spacer', 'rownum', 'extra', 'extraCols', 'transpose'].forEach((k) => delete px(d)[k]); });
  /* numbers */
  [[1e3, 'thousands'], [1e6, 'millions'], [1e9, 'billions']].forEach(([n, l]) => set('Numbers', 'Show values in ' + l, (d) => { px(d).scale = { div: n, label: l }; }));
  set('Numbers', 'Show values at full size', (d) => { delete px(d).scale; });
  [0, 1, 2, 3, 4].forEach((n) => set('Numbers', 'Round values to ' + n + ' decimal' + (n === 1 ? '' : 's'), (d) => { px(d).round = { d: n }; }));
  set('Numbers', 'Stop rounding values', (d) => { delete px(d).round; });
  /* labels */
  askT('Labels', 'Rename “Grand Total”…', () => [txt('t', 'New text', 'Total')], (d, v) => { (px(d).lab = px(d).lab || {}).gt = v.t; });
  askT('Labels', 'Rename the subtotal ending “ Total”…', () => [txt('t', 'New ending', ' subtotal')], (d, v) => { (px(d).lab = px(d).lab || {}).sub = v.t; });
  askT('Labels', 'Rename the label of the blank group…', () => [txt('t', 'New text', 'None')], (d, v) => { (px(d).lab = px(d).lab || {}).blank = v.t; });
  askT('Labels', 'Rename the corner cell…', () => [txt('t', 'New text', '')], (d, v) => { (px(d).lab = px(d).lab || {}).corner = v.t; });
  askT('Labels', 'Rename the “Total” label when there are no rows…', () => [txt('t', 'New text', 'All')], (d, v) => { (px(d).lab = px(d).lab || {}).total = v.t; });
  set('Labels', 'Restore the standard labels', (d) => { delete px(d).lab; });
  askT('Labels', 'Rename this pivot…', (d) => [txt('n', 'Name', d.name)], (d, v) => { d.name = v.n || d.name; });
  askT('Labels', 'Add a title above the pivot…', () => [txt('t', 'Title'), txt('s', 'Sub-title (optional)'), chk('g', 'Leave a blank line after it', true)], (d, v) => { px(d).title = { text: v.t, sub: v.s, gap: v.g }; });
  set('Labels', 'Title from the pivot name', (d) => { px(d).title = { text: d.name, sub: '' }; });
  set('Labels', 'Remove the title', (d) => { delete px(d).title; });
  askT('Labels', 'Add a note below the pivot…', () => [area('n', 'Note (one line per row)', '', 3)], (d, v) => { px(d).note = v.n; });
  set('Labels', 'Remove the note', (d) => { delete px(d).note; });
  [['filters', 'the filters and data steps used'], ['stamp', 'when it was updated'], ['source', 'the source range and record count'], ['counts', 'the number of records and rows']].forEach(([k, l]) => { set('Labels', 'Footer: show ' + l, (d) => { (px(d).footer = px(d).footer || {})[k] = true; }); set('Labels', 'Footer: hide ' + l, (d) => { (px(d).footer = px(d).footer || {})[k] = false; }); });
  /* ---------- 9. style ---------- */
  Object.keys(P.THEMES).forEach((k) => set('Style', 'Theme: ' + (k === 'none' ? 'no fills' : k), (d) => { px(d).theme = k; }));
  set('Style', 'Theme: standard', (d) => { delete px(d).theme; });
  [['rows', 'Banded rows'], ['cols', 'Banded columns'], ['both', 'Checkerboard bands']].forEach(([k, l]) => set('Style', l, (d) => { (px(d).st = px(d).st || {}).band = k; }));
  askT('Style', 'Band colour…', () => [colSel('c', 'Colour', 'grey')], (d, v) => { (px(d).st = px(d).st || {}).bandColor = v.c; });
  set('Style', 'No bands', (d) => { delete (px(d).st = px(d).st || {}).band; });
  [['boldLabels', 'Bold labels'], ['bold1', 'Bold first column'], ['boldLast', 'Bold last column'], ['lastRowBold', 'Bold last row'], ['italicSub', 'Italic subtotals'], ['centerNums', 'Centre numbers'], ['centerAll', 'Centre the whole body'], ['leftNums', 'Left-align numbers'], ['hdrLeft', 'Left-align headers'], ['noBold', 'No bold on headers and totals'], ['negFill', 'Fill negative numbers red'], ['zeroFade', 'Fade zeros grey']].forEach(([k, l]) => { set('Style', l, (d) => { (px(d).st = px(d).st || {})[k] = true; }); set('Style', 'Stop: ' + l.toLowerCase(), (d) => { delete (px(d).st = px(d).st || {})[k]; }); });
  set('Style', 'Right-align numbers', (d) => { (px(d).st = px(d).st || {}).numAlign = 'ar'; });
  [['hdrFill', 'header'], ['lblFill', 'label'], ['gtFill', 'total']].forEach(([k, l]) => askT('Style', 'Fill colour of the ' + l + ' cells…', () => [colSel('c', 'Colour')], (d, v) => { (px(d).st = px(d).st || {})[k] = v.c; }));
  set('Style', 'Clear all style choices', (d) => { delete px(d).st; delete px(d).theme; delete px(d).noFill; });
  set('Style', 'Clear colour rules', (d) => { delete px(d).cf; delete px(d).tcf; });
  set('Style', 'Fit column widths to the content', (d) => { px(d).colW = { auto: true }; });
  [90, 120, 160, 220].forEach((w) => set('Style', 'Label columns ' + w + ' wide', (d) => { px(d).colW = Object.assign(px(d).colW && !px(d).colW.auto ? px(d).colW : {}, { label: w }); }));
  [70, 90, 110, 140].forEach((w) => set('Style', 'Value columns ' + w + ' wide', (d) => { px(d).colW = Object.assign(px(d).colW && !px(d).colW.auto ? px(d).colW : {}, { val: w }); }));
  set('Style', 'Standard column widths', (d) => { delete px(d).colW; });
  /* colour rules */
  REG.cf.forEach((r) => askT('Colour rules', 'Colour rule: ' + r.label + '…', (d) => [valSel(d, 'vi', 'Value (applies to)')].concat(r.params.includes('a') ? [txt('a', r.t === 'top' || r.t === 'bottom' || r.t === 'toppct' || r.t === 'bottompct' ? 'How many (or percent)' : 'Number', '')] : []).concat(r.params.includes('b') ? [txt('b', 'Second number', '')] : []).concat(r.params.includes('c') ? [colSel('c', /scale|quart/.test(r.t) ? 'Low colour' : 'Colour', /scale|quart/.test(r.t) ? 'white' : 'yellow')] : []).concat(r.params.includes('c2') ? [colSel('c2', 'High colour', 'green')] : []).concat(r.params.includes('c3') ? [colSel('c3', 'Top colour', 'green')] : []).concat([sel('scope', 'Compare cells', opt([['all', 'Across the whole value'], ['col', 'Within each column'], ['row', 'Within each row']])), chk('tot', 'Include totals', false), chk('b', 'Bold', false)]), (d, v) => { const x = { t: r.t, vi: +v.vi, scope: v.scope, tot: v.tot, b: v.b }; ['a', 'b2', 'c', 'c2', 'c3'].forEach(() => 0); if (v.a !== undefined) x.a = v.a; if (v.c !== undefined) x.c = v.c; if (v.c2 !== undefined) x.c2 = v.c2; if (v.c3 !== undefined) x.c3 = v.c3; if (r.params.includes('b')) x.b = undefined, x.bnum = v.b; (px(d).cf = px(d).cf || []).push(x); }));
  [['tcontains', 'contains'], ['tstarts', 'starts with'], ['tends', 'ends with'], ['teq', 'equals']].forEach(([t, l]) => askT('Colour rules', 'Colour cells whose text ' + l + '…', () => [txt('a', 'Text'), colSel('c', 'Colour', 'yellow'), sel('where', 'Where', opt([['all', 'Everywhere'], ['labels', 'Row labels and headers only'], ['body', 'Values only']])), chk('b', 'Bold', false)], (d, v) => { (px(d).tcf = px(d).tcf || []).push({ t, a: v.a, c: v.c, where: v.where, b: v.b }); }));
  askT('Colour rules', 'Switch a colour rule off or on…', (d) => [sel('n', 'Rule', (px(d).cf || []).map((r, i) => ({ value: i, label: (i + 1) + '. ' + r.t })).concat((px(d).cf || []).length ? [] : [{ value: 'x', label: '(none)' }]))], (d, v) => { const r = (px(d).cf || [])[+v.n]; if (!r) return false; r.off = !r.off; });
  askT('Colour rules', 'Remove one colour rule…', (d) => [sel('n', 'Rule', (px(d).cf || []).map((r, i) => ({ value: i, label: (i + 1) + '. ' + r.t })).concat((px(d).cf || []).length ? [] : [{ value: 'x', label: '(none)' }]))], (d, v) => { if (!(px(d).cf || [])[+v.n]) return false; px(d).cf.splice(+v.n, 1); });
  [['Heat map (white to green)', { t: 'scale2', c: 'white', c2: 'green', scope: 'all' }], ['Heat map (white to red)', { t: 'scale2', c: 'white', c2: 'red', scope: 'all' }], ['Heat map by column', { t: 'scale2', c: 'white', c2: 'blue', scope: 'col' }], ['Heat map by row', { t: 'scale2', c: 'white', c2: 'orange', scope: 'row' }], ['Red to green traffic light', { t: 'scale3', c: 'red', c2: 'yellow', c3: 'green', scope: 'all' }], ['Highlight the top 3', { t: 'top', a: '3', c: 'green', scope: 'all' }], ['Highlight the bottom 3', { t: 'bottom', a: '3', c: 'red', scope: 'all' }], ['Highlight above average', { t: 'above', c: 'green', scope: 'all' }], ['Highlight below average', { t: 'below', c: 'red', scope: 'all' }], ['Highlight negatives', { t: 'neg', c: 'red', scope: 'all' }], ['Highlight outliers', { t: 'outlier', a: '2', c: 'orange', scope: 'all' }], ['Shaded bars', { t: 'bars', c: 'blue', scope: 'col' }], ['Quartile colours', { t: 'quart', c: 'white', c2: 'green', scope: 'col' }], ['Highlight the largest in each column', { t: 'max', c: 'green', scope: 'col' }], ['Highlight the smallest in each column', { t: 'min', c: 'red', scope: 'col' }], ['Highlight the largest in each row', { t: 'max', c: 'green', scope: 'row' }]].forEach(([l, r]) => set('Colour rules', 'Quick colour: ' + l, (d) => { (px(d).cf = px(d).cf || []).push(Object.assign({ vi: -1, tot: false }, r)); }));
  /* ---------- 10. source and refresh ---------- */
  askT('Source', 'Change the source range…', (d) => [txt('r', 'Range, e.g. A1:F500 (blank = all data)', d.src.range)], (d, v) => { d.src.range = v.r.trim(); });
  askT('Source', 'Use another sheet as the source…', (d) => [sel('s', 'Sheet', opt(K.db.all('sheets').map((s) => [s.id, s.title || 'Untitled'])), d.src.sheet), txt('r', 'Range (blank = all data)', '')], (d, v) => { d.src.sheet = v.s; d.src.range = v.r.trim(); });
  set('Source', 'Include new rows added below the data', (d) => { d.src.grow = true; }); set('Source', 'Use exactly the range given', (d) => { d.src.grow = false; });
  set('Source', 'Update automatically when the data changed', (d) => { d.auto = true; }); set('Source', 'Update only when I refresh', (d) => { d.auto = false; });
  set('Source', 'Lock this pivot (skip refresh-all)', (d) => { d.locked = true; }); set('Source', 'Unlock this pivot', (d) => { d.locked = false; });
  askT('Source', 'Move the pivot to another cell…', (d) => [txt('a', 'Top-left cell', d.dest.addr)], (d, v) => { if (!F.parseAddr(v.a.trim())) { UI.toast('That is not a cell address', { error: true }); return false; } d.dest.addr = v.a.trim().toUpperCase(); });
  askT('Source', 'Set a note about this pivot (not shown in the sheet)…', (d) => [area('n', 'Note', d.memo || '', 3)], (d, v) => { d.memo = v.n; });
  /* ---------- 11. output, export, charts, analysis (do not change the pivot) ---------- */
  const textOf = (res) => res.matrix.map((row) => row.map((c) => (typeof c.v === 'number' ? F.format(c.v, c.nf || '') : String(c.v == null ? '' : c.v))));
  const raw = (res) => res.matrix.map((row) => row.map((c) => (typeof c.v === 'number' ? String(c.v) : String(c.v == null ? '' : c.v))));
  P.toText = textOf;
  const fname = (d) => U.safeName(d.name || 'pivot');
  const FORMATS = {
    csv: ['CSV', (res) => U.csvStringify(raw(res)), 'text/csv', 'csv'], tsv: ['tab-separated text', (res) => raw(res).map((r) => r.map((c) => c.replace(/[\t\n]/g, ' ')).join('\t')).join('\n'), 'text/tab-separated-values', 'tsv'],
    md: ['Markdown table', (res) => { const t = textOf(res), h = t[res.hdrRows - 1 >= 0 ? res.hdrRows - 1 : 0] || t[0]; const w = t[0].length; const row = (r) => '| ' + r.map((c) => String(c).replace(/\|/g, '\\|')).join(' | ') + ' |'; return [row(t[0])].concat(['| ' + Array(w).fill('---').join(' | ') + ' |']).concat(t.slice(1).map(row)).join('\n'); }, 'text/markdown', 'md'],
    html: ['HTML table', (res) => '<table>\n' + textOf(res).map((r, i) => '<tr>' + r.map((c) => '<' + (i < res.hdrRows ? 'th' : 'td') + '>' + esc(c) + '</' + (i < res.hdrRows ? 'th' : 'td') + '>').join('') + '</tr>').join('\n') + '\n</table>', 'text/html', 'html'],
    json: ['JSON (list of rows)', (res) => { const h = textOf(res)[Math.max(0, res.hdrRows - 1)].map((x, i) => x || 'Column ' + (i + 1)); return JSON.stringify(res.matrix.slice(res.hdrRows).map((r) => Object.fromEntries(h.map((k, i) => [k, r[i] ? r[i].v : '']))), null, 2); }, 'application/json', 'json'],
    jsonm: ['JSON (grid of values)', (res) => JSON.stringify(res.matrix.map((r) => r.map((c) => c.v))), 'application/json', 'json'],
    latex: ['LaTeX table', (res) => '\\begin{tabular}{' + 'l' + 'r'.repeat(Math.max(0, res.matrix[0].length - 1)) + '}\n\\hline\n' + textOf(res).map((r, i) => r.map((c) => String(c).replace(/([&%$#_{}])/g, '\\$1')).join(' & ') + ' \\\\' + (i === res.hdrRows - 1 ? '\n\\hline' : '')).join('\n') + '\n\\hline\n\\end{tabular}', 'text/x-tex', 'tex'],
    plain: ['aligned plain text', (res) => { const t = textOf(res), w = t[0].map((_, j) => Math.max(...t.map((r) => String(r[j] || '').length))); return t.map((r) => r.map((c, j) => (j === 0 ? String(c).padEnd(w[j]) : String(c).padStart(w[j]))).join('  ')).join('\n'); }, 'text/plain', 'txt'],
    sql: ['SQL insert statements', (res) => { const h = textOf(res)[Math.max(0, res.hdrRows - 1)].map((x, i) => (x || 'col' + (i + 1)).replace(/\W+/g, '_')); const q = (c) => (typeof c.v === 'number' ? String(c.v) : "'" + String(c.v == null ? '' : c.v).replace(/'/g, "''") + "'"); return res.matrix.slice(res.hdrRows).map((r) => 'INSERT INTO pivot (' + h.join(', ') + ') VALUES (' + r.map(q).join(', ') + ');').join('\n'); }, 'text/plain', 'sql'],
    xml: ['XML', (res) => '<pivot>\n' + res.matrix.slice(res.hdrRows).map((r) => '  <row>' + r.map((c, j) => '<c' + j + '>' + esc(c.v) + '</c' + j + '>').join('') + '</row>').join('\n') + '\n</pivot>', 'application/xml', 'xml'],
    yaml: ['YAML', (res) => { const h = textOf(res)[Math.max(0, res.hdrRows - 1)].map((x, i) => x || 'col' + (i + 1)); return res.matrix.slice(res.hdrRows).map((r) => '- ' + h.map((k, i) => (i ? '  ' : '') + k + ': ' + JSON.stringify(r[i] ? r[i].v : '')).join('\n')).join('\n'); }, 'text/yaml', 'yaml'],
    bbcode: ['wiki / forum table', (res) => '{|\n' + textOf(res).map((r, i) => '|-\n' + r.map((c) => (i < res.hdrRows ? '! ' : '| ') + c).join('\n')).join('\n') + '\n|}', 'text/plain', 'txt']
  };
  P.FORMATS = FORMATS;
  Object.keys(FORMATS).forEach((k) => { const f = FORMATS[k]; view('Output', 'Copy the result as ' + f[0], (res, d) => { try { K.copyText ? K.copyText(f[1](res)) : navigator.clipboard.writeText(f[1](res)); UI.toast('Copied as ' + f[0]); } catch (e) { UI.toast(e.message, { error: true }); } }); view('Output', 'Download the result as ' + f[0], (res, d) => { U.download(fname(d) + '.' + f[3], (k === 'csv' ? '﻿' : '') + f[1](res), f[2]); }); });
  view('Output', 'Preview the result', (res) => { UI.modal({ title: 'Pivot preview', wide: true, body: U.h('<div>' + P.previewHtml(res, 400) + '</div>'), actions: [{ label: 'Close', primary: true }] }); });
  view('Output', 'Copy the result without totals as CSV', (res) => { const rows = raw(res).filter((r, i) => i < res.hdrRows || (res.rowE[i - res.hdrRows] && res.rowE[i - res.hdrRows].type === 'leaf')); K.copyText(U.csvStringify(rows)); UI.toast('Copied'); });
  view('Output', 'Copy the first column of labels', (res) => { K.copyText(raw(res).slice(res.hdrRows).map((r) => r[0]).filter(Boolean).join('\n')); UI.toast('Copied'); });
  view('Output', 'Copy as a flat list (one line per number)', (res) => { const t = textOf(res), h = t.slice(0, res.hdrRows), o = ['Row,Column,Value']; res.matrix.slice(res.hdrRows).forEach((r, i) => { const rl = (r[0].v || '') ; r.forEach((c, j) => { if (j >= res.labelCols && c.v !== '') o.push([rl, h.map((x) => x[j]).filter(Boolean).join(' / '), c.v].map((x) => '"' + String(x).replace(/"/g, '""') + '"').join(',')); }); }); K.copyText(o.join('\n')); UI.toast('Copied'); });
  add('Output', 'Copy this pivot’s definition (JSON)', (d) => { const x = U.clone(d); delete x.rect; K.copyText(JSON.stringify(x, null, 1)); UI.toast('Definition copied'); return false; }, { view: true });
  add('Output', 'Paste a pivot definition from the clipboard', async (d, a) => { let o; try { o = JSON.parse(await navigator.clipboard.readText()); } catch (e) { UI.toast('Copy a pivot definition first', { error: true }); return false; } const n = P.normalize(o); ['rows', 'cols', 'vals', 'filters', 'calc', 'totals', 'layout', 'topN', 'rf', 'prep', 'px'].forEach((k) => { if (n[k] !== undefined) d[k] = n[k]; }); });
  view('Output', 'Describe this pivot in words', (res, d) => { const g = (z) => d[z].map((x) => x.f + (x.group ? ' (' + x.group + ')' : '')).join(', ') || 'nothing'; const s = ['Rows: ' + g('rows'), 'Columns: ' + g('cols'), 'Values: ' + (res.V.map((v) => v.label).join(', ')), 'Records used: ' + res.records + ' of ' + res.total].concat(P.describe(d).map((x) => 'Applied: ' + x)); UI.modal({ title: 'About “' + d.name + '”', body: '<p>' + s.map(esc).join('<br>') + '</p>', actions: [{ label: 'Close', primary: true }] }); });
  view('Output', 'Show the definition (JSON)', (res, d) => { UI.modal({ title: 'Definition', wide: true, body: '<pre style="max-height:50vh;overflow:auto">' + esc(JSON.stringify(Object.assign({}, d, { rect: undefined }), null, 1)) + '</pre>', actions: [{ label: 'Close', primary: true }] }); });
  /* charts */
  const series = (res) => {
    const cats = [], catIdx = [];
    res.rowE.forEach((E, ri) => { if (E.type === 'leaf' || E.type === 'root') { cats.push(E.path && E.path.length ? E.path.map((k) => k.l).join(' › ') : 'Total'); catIdx.push(ri); } });
    const ser = [];
    res.colE.forEach((G, ci) => { if (G.type !== 'leaf' && G.type !== 'root') return; for (let vi = 0; vi < res.nV; vi++) { const nm = (G.path && G.path.length ? G.path.map((k) => k.l).join(' › ') : '') + (res.nV > 1 ? (G.path && G.path.length ? ' · ' : '') + res.V[vi].label : G.path && G.path.length ? '' : res.V[vi].label); ser.push({ name: nm || res.V[vi].label, vals: catIdx.map((ri) => { const c = res.matrix[res.hdrRows + ri][res.labelCols + ci * res.nV + vi]; return c && typeof c.v === 'number' ? c.v : 0; }) }); } });
    return { cats, ser };
  };
  P.chartData = series;
  const PALETTE = ['#2f5bea', '#e4572e', '#17a398', '#f3a712', '#7b4b94', '#6c757d', '#c2185b', '#2e7d32', '#00838f', '#8d6e63'];
  const nice = (mx) => { if (mx <= 0) return 1; const p = Math.pow(10, Math.floor(Math.log10(mx))), f = mx / p; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p; };
  P.chartSvg = (res, kind, title) => {
    const { cats, ser } = series(res); if (!cats.length || !ser.length) throw new Error('Nothing to chart: the pivot needs row labels and values');
    const W = 640, H = 360, ml = 56, mr = 150, mt = title ? 34 : 14, mb = 56, pw = W - ml - mr, ph = H - mt - mb;
    const e = (s) => esc(String(s));
    let g = title ? '<text x="' + W / 2 + '" y="20" text-anchor="middle" font-size="14" font-weight="600" font-family="sans-serif">' + e(title) + '</text>' : '';
    const legend = ser.slice(0, 14).map((s, i) => '<rect x="' + (W - mr + 12) + '" y="' + (mt + i * 18) + '" width="10" height="10" fill="' + PALETTE[i % 10] + '"/><text x="' + (W - mr + 28) + '" y="' + (mt + 9 + i * 18) + '" font-size="11" font-family="sans-serif">' + e(s.name.slice(0, 18)) + '</text>').join('');
    if (kind === 'pie' || kind === 'donut') {
      const s = ser[0], tot = s.vals.reduce((a, v) => a + Math.max(0, v), 0) || 1, cx = 170, cy = mt + ph / 2, r = Math.min(ph / 2, 130); let a0 = -Math.PI / 2;
      s.vals.forEach((v, i) => { const f = Math.max(0, v) / tot, a1 = a0 + f * 2 * Math.PI, big = f > 0.5 ? 1 : 0; if (f > 0) { g += f >= 0.9999 ? '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="' + PALETTE[i % 10] + '"/>' : '<path d="M' + cx + ' ' + cy + ' L' + (cx + r * Math.cos(a0)) + ' ' + (cy + r * Math.sin(a0)) + ' A' + r + ' ' + r + ' 0 ' + big + ' 1 ' + (cx + r * Math.cos(a1)) + ' ' + (cy + r * Math.sin(a1)) + ' Z" fill="' + PALETTE[i % 10] + '" stroke="#fff"/>'; } a0 = a1; });
      if (kind === 'donut') g += '<circle cx="' + cx + '" cy="' + cy + '" r="' + r * 0.55 + '" fill="#fff"/>';
      g += cats.slice(0, 14).map((c, i) => '<rect x="330" y="' + (mt + i * 18) + '" width="10" height="10" fill="' + PALETTE[i % 10] + '"/><text x="346" y="' + (mt + 9 + i * 18) + '" font-size="11" font-family="sans-serif">' + e(c.slice(0, 24)) + ' (' + Math.round((Math.max(0, s.vals[i]) / tot) * 100) + '%)</text>').join('');
      return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + W + ' ' + Math.max(H, mt + cats.length * 18 + 10) + '" width="' + W + '">' + '<rect width="100%" height="100%" fill="#fff"/>' + g + '</svg>';
    }
    const stacked = kind === 'stacked' || kind === 'stack100', horiz = kind === 'bar';
    const tots = cats.map((_, i) => ser.reduce((a, s) => a + Math.max(0, s.vals[i]), 0));
    let mx = stacked ? (kind === 'stack100' ? 1 : Math.max(...tots, 1)) : Math.max(...ser.map((s) => Math.max(...s.vals)), 1), mn = Math.min(0, ...ser.map((s) => Math.min(...s.vals)));
    mx = nice(mx); if (mn < 0) mn = -nice(-mn);
    const X = (i) => ml + (pw / cats.length) * (i + 0.5), Y = (v) => mt + ph - ((v - mn) / (mx - mn)) * ph;
    if (horiz) {
      const bh = ph / cats.length, sx = (v) => ml + ((v - mn) / (mx - mn)) * pw;
      for (let t = 0; t <= 4; t++) { const v = mn + ((mx - mn) * t) / 4, x = sx(v); g += '<line x1="' + x + '" y1="' + mt + '" x2="' + x + '" y2="' + (mt + ph) + '" stroke="#e5e7eb"/><text x="' + x + '" y="' + (mt + ph + 14) + '" font-size="10" text-anchor="middle" font-family="sans-serif">' + rnd(v) + '</text>'; }
      cats.forEach((c, i) => { g += '<text x="' + (ml - 4) + '" y="' + (mt + bh * i + bh / 2 + 4) + '" font-size="10" text-anchor="end" font-family="sans-serif">' + e(c.slice(0, 10)) + '</text>'; const sw = (bh * 0.7) / ser.length; ser.forEach((s, si) => { const v = s.vals[i]; g += '<rect x="' + Math.min(sx(0), sx(v)) + '" y="' + (mt + bh * i + bh * 0.15 + sw * si) + '" width="' + Math.abs(sx(v) - sx(0)) + '" height="' + sw + '" fill="' + PALETTE[si % 10] + '"/>'; }); });
      return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + W + ' ' + H + '" width="' + W + '"><rect width="100%" height="100%" fill="#fff"/>' + g + legend + '</svg>';
    }
    for (let t = 0; t <= 4; t++) { const v = mn + ((mx - mn) * t) / 4, y = Y(v); g += '<line x1="' + ml + '" y1="' + y + '" x2="' + (ml + pw) + '" y2="' + y + '" stroke="#e5e7eb"/><text x="' + (ml - 4) + '" y="' + (y + 4) + '" font-size="10" text-anchor="end" font-family="sans-serif">' + (kind === 'stack100' ? Math.round(v * 100) + '%' : rnd(v)) + '</text>'; }
    const bw = pw / cats.length;
    if (kind === 'column' || stacked) {
      cats.forEach((c, i) => { let acc = 0; const sw = (bw * 0.7) / (stacked ? 1 : ser.length); ser.forEach((s, si) => { let v = s.vals[i]; if (stacked) { const t = kind === 'stack100' ? tots[i] || 1 : 1; v = Math.max(0, v) / t; const y0 = Y(acc), y1 = Y(acc + v); acc += v; g += '<rect x="' + (ml + bw * i + bw * 0.15) + '" y="' + y1 + '" width="' + sw + '" height="' + Math.max(0, y0 - y1) + '" fill="' + PALETTE[si % 10] + '"/>'; } else g += '<rect x="' + (ml + bw * i + bw * 0.15 + sw * si) + '" y="' + Math.min(Y(0), Y(v)) + '" width="' + sw + '" height="' + Math.abs(Y(v) - Y(0)) + '" fill="' + PALETTE[si % 10] + '"/>'; }); });
    } else {
      ser.forEach((s, si) => { const pts = s.vals.map((v, i) => [X(i), Y(v)]); if (kind === 'area') g += '<polygon points="' + pts.map((p) => p.join(',')).join(' ') + ' ' + X(cats.length - 1) + ',' + Y(0) + ' ' + X(0) + ',' + Y(0) + '" fill="' + PALETTE[si % 10] + '" fill-opacity="0.25"/>'; g += '<polyline fill="none" stroke="' + PALETTE[si % 10] + '" stroke-width="2" points="' + pts.map((p) => p.join(',')).join(' ') + '"/>' + pts.map((p) => '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="3" fill="' + PALETTE[si % 10] + '"/>').join(''); });
    }
    cats.forEach((c, i) => { g += '<text x="' + (ml + bw * (i + 0.5)) + '" y="' + (mt + ph + 14) + '" font-size="10" text-anchor="middle" font-family="sans-serif" transform="rotate(' + (cats.length > 8 ? 30 : 0) + ' ' + (ml + bw * (i + 0.5)) + ' ' + (mt + ph + 14) + ')">' + e(c.slice(0, 10)) + '</text>'; });
    g += '<line x1="' + ml + '" y1="' + Y(0) + '" x2="' + (ml + pw) + '" y2="' + Y(0) + '" stroke="#888"/>';
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + W + ' ' + H + '" width="' + W + '"><rect width="100%" height="100%" fill="#fff"/>' + g + legend + '</svg>';
  };
  const KINDS = [['column', 'Column chart'], ['stacked', 'Stacked column chart'], ['stack100', '100% stacked column chart'], ['bar', 'Bar chart (horizontal)'], ['line', 'Line chart'], ['area', 'Area chart'], ['pie', 'Pie chart'], ['donut', 'Donut chart']];
  P.CHART_KINDS = KINDS;
  const pngOf = (svg, name) => new Promise((res, rej) => { const im = new Image(), url = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg); im.onload = () => { const c = document.createElement('canvas'); c.width = im.width * 2 || 1280; c.height = im.height * 2 || 720; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height); c.toBlob((b) => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = name + '.png'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); res(); }, 'image/png'); }; im.onerror = () => rej(new Error('Could not draw the chart')); im.src = url; });
  KINDS.forEach(([k, l]) => {
    view('Charts', 'View a ' + l.toLowerCase(), (res, d) => { try { UI.modal({ title: l, wide: true, body: U.h('<div style="overflow:auto">' + P.chartSvg(res, k, d.name) + '</div>'), actions: [{ label: 'Close', primary: true }] }); } catch (e) { UI.toast(e.message, { error: true }); } });
    view('Charts', 'Download a ' + l.toLowerCase() + ' (SVG picture)', (res, d) => { try { U.download(fname(d) + '-' + k + '.svg', P.chartSvg(res, k, d.name), 'image/svg+xml'); } catch (e) { UI.toast(e.message, { error: true }); } });
    view('Charts', 'Download a ' + l.toLowerCase() + ' (PNG picture)', async (res, d) => { try { await pngOf(P.chartSvg(res, k, d.name), fname(d) + '-' + k); } catch (e) { UI.toast(e.message, { error: true }); } });
    view('Charts', 'Copy a ' + l.toLowerCase() + ' as SVG text', (res, d) => { try { K.copyText(P.chartSvg(res, k, d.name)); UI.toast('SVG copied'); } catch (e) { UI.toast(e.message, { error: true }); } });
  });
  add('Charts', 'Put a chart into a new document…', async (d, a) => { const v = await a.ask('Chart in a document', [sel('k', 'Chart type', opt(KINDS))]); if (!v) return false; const c = a.compute(); if (!c) return false; try { const html = '<h1>' + esc(d.name) + '</h1><p>' + P.chartSvg(c.res, v.k, d.name) + '</p>'; const doc = K.db.create('docs', { title: d.name + ' (chart)', html, text: d.name, tags: [] }, { label: 'Pivot chart' }); UI.toast('Document created'); if (doc) location.hash = '#/docs/' + doc.id; } catch (e) { UI.toast(e.message, { error: true }); } return false; }, { view: true });
  /* analysis */
  const leafCells = (res) => { const o = []; res.rowE.forEach((E, ri) => { if (E.type !== 'leaf' && E.type !== 'root') return; res.colE.forEach((G, ci) => { if (G.type !== 'leaf' && G.type !== 'root') return; for (let vi = 0; vi < res.nV; vi++) { const c = res.matrix[res.hdrRows + ri][res.labelCols + ci * res.nV + vi]; if (c && typeof c.v === 'number') o.push({ ri, ci, vi, v: c.v, row: E.path.map((k) => k.l).join(' › '), col: G.path.map((k) => k.l).join(' › '), name: res.V[vi].label }); } }); }); return o; };
  const table = (head, rows) => '<table class="pv-tbl"><tr>' + head.map((h) => '<th>' + esc(h) + '</th>').join('') + '</tr>' + rows.map((r) => '<tr>' + r.map((c) => '<td>' + esc(c) + '</td>').join('') + '</tr>').join('') + '</table>';
  const rep = (title, html) => UI.modal({ title, wide: true, body: U.h('<div style="max-height:60vh;overflow:auto">' + html + '</div>'), actions: [{ label: 'Close', primary: true }] });
  [['largest', 'The 10 largest cells', (a, b) => b.v - a.v], ['smallest', 'The 10 smallest cells', (a, b) => a.v - b.v]].forEach(([k, l, f]) => view('Analysis', l, (res) => { const c = leafCells(res).sort(f).slice(0, 10); rep(l, table(['Row', 'Column', 'Value', 'Number'], c.map((x) => [x.row, x.col, x.name, x.v]))); }));
  view('Analysis', 'Share of the total by row (Pareto table)', (res) => { const ci = res.colE.findIndex((G) => G.type === 'gt'), cc = ci >= 0 ? ci : 0; const rows = leafCells(res).filter((x) => x.ci === cc && x.vi === 0).sort((a, b) => b.v - a.v); const t = rows.reduce((s, x) => s + Math.max(0, x.v), 0) || 1; let acc = 0; rep('Pareto', table(['Row', 'Value', 'Share', 'Cumulative'], rows.map((x) => { acc += Math.max(0, x.v); return [x.row, x.v, rnd((x.v / t) * 100) + '%', rnd((acc / t) * 100) + '%']; }))); });
  view('Analysis', 'Statistics of all body cells', (res) => { const v = leafCells(res).map((x) => x.v); if (!v.length) return UI.toast('No numbers'); const s = v.slice().sort((a, b) => a - b), m = v.reduce((a, b) => a + b, 0) / v.length; rep('Statistics', table(['Measure', 'Value'], [['Cells', v.length], ['Sum', rnd(v.reduce((a, b) => a + b, 0))], ['Average', rnd(m)], ['Median', P.agg('median', v)], ['Smallest', s[0]], ['Largest', s[s.length - 1]], ['Std deviation', P.agg('stdev', v)], ['Zeros', v.filter((x) => x === 0).length]])); });
  view('Analysis', 'Outlier cells (more than 2 deviations from the average)', (res) => { const c = leafCells(res), v = c.map((x) => x.v), m = v.reduce((a, b) => a + b, 0) / (v.length || 1), sd = Math.sqrt(v.reduce((a, b) => a + (b - m) * (b - m), 0) / Math.max(1, v.length - 1)); const o = sd ? c.filter((x) => Math.abs(x.v - m) > 2 * sd) : []; rep('Outliers', o.length ? table(['Row', 'Column', 'Value', 'Number'], o.map((x) => [x.row, x.col, x.name, x.v])) : '<p>No outliers.</p>'); });
  view('Analysis', 'Empty cells in the pivot', (res) => { let n = 0, t = 0; res.rowE.forEach((E, ri) => { if (E.type !== 'leaf') return; res.colE.forEach((G, ci) => { if (G.type !== 'leaf') return; for (let vi = 0; vi < res.nV; vi++) { t++; if (res.matrix[res.hdrRows + ri][res.labelCols + ci * res.nV + vi].v === '') n++; } }); }); rep('Empty cells', '<p>' + n + ' of ' + t + ' body cells are empty (' + (t ? Math.round((n / t) * 100) : 0) + '%).</p>'); });
  view('Analysis', 'Check the totals against the source', (res, d, a, v, c) => { const rows = []; res.V.forEach((val, vi) => { if (val.rec) { rows.push([val.label, res.records, res.records, 'ok']); return; } const idx = c.tbl.headers.indexOf(val.f); if (idx < 0) { rows.push([val.label, '', '', 'derived field']); return; } const src = P.agg(val.agg, c.tbl.rows.map((r) => r[idx]), val); const gt = res.matrix.slice(res.hdrRows).find((r, i) => res.rowE[i] && (res.rowE[i].type === 'gt' || res.rowE[i].type === 'root')); const col = gt && gt[res.labelCols + (res.colE.findIndex((G) => G.type === 'gt') >= 0 ? res.colE.findIndex((G) => G.type === 'gt') : 0) * res.nV + vi]; const pv = col ? col.v : ''; rows.push([val.label, src, pv, !res.records || res.records === res.total ? (String(src) === String(pv) ? 'matches' : 'differs') : 'filtered (' + res.records + ' of ' + res.total + ' records)']); }); rep('Totals check', table(['Value', 'Source data', 'Pivot total', 'Result'], rows)); });
  view('Analysis', 'Fields of the source and what they hold', (res, d, a, v, c) => { const inf = P.fieldInfo(c.tbl); rep('Source fields', table(['Field', 'Type', 'Distinct values', 'Blank'], inf.map((f, i) => [f.name, f.kind, f.distinct, c.tbl.rows.filter((r) => blank(r[i])).length]))); });
  view('Analysis', 'Duplicate rows in the source', (res, d, a, v, c) => { const m = new Map(); c.tbl.rows.forEach((r) => { const k = JSON.stringify(r); m.set(k, (m.get(k) || 0) + 1); }); const dup = Array.from(m.entries()).filter((e) => e[1] > 1); rep('Duplicates', dup.length ? table(['Copies', 'Row'], dup.slice(0, 100).map((e) => [e[1], JSON.parse(e[0]).join(' | ')])) : '<p>No duplicate rows.</p>'); });
  view('Analysis', 'Blank counts per source field', (res, d, a, v, c) => { rep('Blanks', table(['Field', 'Blank', 'Filled'], c.tbl.headers.map((h, i) => [h, c.tbl.rows.filter((r) => blank(r[i])).length, c.tbl.rows.filter((r) => !blank(r[i])).length]))); });
  view('Analysis', 'Which source rows are left out by the filters', (res, d, a, v, c) => { rep('Records', '<p>' + res.records + ' of ' + res.total + ' records are used; ' + (res.total - res.records) + ' are left out.</p>' + (P.describe(d).length ? '<p>' + P.describe(d).map(esc).join('<br>') + '</p>' : '')); });
  view('Analysis', 'Number of rows and columns this pivot takes', (res) => { rep('Size', '<p>' + res.nr + ' rows × ' + res.nc + ' columns.</p>'); });
  /* ---------- 12. pivot management ---------- */
  add('Manage', 'Duplicate this pivot onto a new sheet', (d, a) => { const x = U.clone(d); x.id = U.uid(); x.name = d.name + ' copy'; delete x.rect; delete x.sig; x.dest = { sheet: 'new', addr: '' }; P.createNew(x); return false; }, { view: true });
  add('Manage', 'Copy the result to a new sheet as plain values', (d, a) => { const c = a.compute(); if (!c) return false; const cells = {}, fmt = {}; c.res.matrix.forEach((row, i) => row.forEach((cl, j) => { const ad = F.addr(i, j); const v = cl.v; if (v !== '' && v != null) cells[ad] = typeof v === 'number' ? String(v) : String(v); const f = P.cellFmt(cl); if (f) fmt[ad] = f; })); const ns = K.db.create('sheets', { title: d.name + ' (values)', cells, fmt, colW: { 0: 150 }, rows: c.res.nr + 12, cols: Math.max(12, c.res.nc + 2), pivots: [] }, { label: 'Pivot values copy' }); UI.toast('Copied to a new sheet'); location.hash = '#/sheets/' + ns.id; return false; }, { view: true });
  add('Manage', 'Save this pivot as a template', async (d, a) => { const v = await a.ask('Save template', [txt('n', 'Template name', d.name)]); if (!v || !v.n.trim()) return false; const t = P.loadTpl(); const x = U.clone(d); ['id', 'rect', 'sig', 'dest', 'src', 'size', 'updatedAt', 'name'].forEach((k) => delete x[k]); t[v.n.trim()] = x; P.saveTpl(t); UI.toast('Template saved'); return false; }, { view: true });
  add('Manage', 'Apply a saved template to this pivot', async (d, a) => { const t = P.loadTpl(), k = Object.keys(t); if (!k.length) { UI.toast('No saved templates', { error: true }); return false; } const v = await a.ask('Apply template', [sel('n', 'Template', k)]); if (!v) return false; const x = P.normalize(U.clone(t[v.n])); const have = new Set(a.fields()); ['rows', 'cols', 'filters'].forEach((z) => { x[z] = x[z].filter((f) => have.has(f.f)); }); x.vals = x.vals.filter((f) => f.rec || have.has(f.f)); ['rows', 'cols', 'vals', 'filters', 'calc', 'totals', 'layout', 'topN', 'rf', 'prep', 'px'].forEach((kk) => { if (x[kk] !== undefined) d[kk] = x[kk]; }); });
  add('Manage', 'Delete a saved template', async (d, a) => { const t = P.loadTpl(), k = Object.keys(t); if (!k.length) { UI.toast('No saved templates', { error: true }); return false; } const v = await a.ask('Delete template', [sel('n', 'Template', k)]); if (!v) return false; delete t[v.n]; P.saveTpl(t); UI.toast('Deleted'); return false; }, { view: true });
  add('Manage', 'Undo the last pivot change', (d, a) => { if (!a.undo) return false; a.undo(); return false; }, { view: true });
  P.loadTpl = () => { try { return JSON.parse(localStorage.getItem('gsd.pivot.templates') || '{}'); } catch (e) { return {}; } };
  P.saveTpl = (t) => { try { localStorage.setItem('gsd.pivot.templates', JSON.stringify(t)); } catch (e) { UI.toast('Could not save in this browser', { error: true }); } };
  /* ---------- 13. recipes: new pivots from the shape of the data ---------- */
  const recipe = (label, mk) => add('Recipes', 'New pivot: ' + label + '…', async (d, a) => { const v = await a.ask(label, mk.fields(a)); if (!v) return false; const x = P.newDef(); const r = mk.make(x, v, a); if (r === false) return false; Object.assign(x, { id: U.uid(), name: label, auto: true, src: { sheet: a.sourceSheet(), range: a.sourceRange(), grow: true }, dest: { sheet: 'new', addr: '' } }); P.createNew(x); return false; }, { view: true, noTarget: true });
  const R1 = (a) => [fsel(a, 'f', 'Field to group by')];
  recipe('Count of records by a field', { fields: R1, make: (x, v) => { x.rows = [{ f: v.f, sort: 'val', sv: 0, sdir: 'desc' }]; x.vals = [{ f: '(count of records)', agg: 'count', show: 'none', rec: true, label: 'Records' }]; } });
  recipe('Share of records by a field', { fields: R1, make: (x, v) => { x.rows = [{ f: v.f, sort: 'val', sv: 0, sdir: 'desc' }]; x.vals = [{ f: '(count of records)', agg: 'count', show: 'pctGrand', rec: true, label: 'Share' }]; } });
  recipe('Sum of a number by a field', { fields: (a) => [fsel(a, 'f', 'Group by'), fsel(a, 'n', 'Number', 'number')], make: (x, v) => { x.rows = [{ f: v.f, sort: 'val', sv: 0, sdir: 'desc' }]; x.vals = [{ f: v.n, agg: 'sum', show: 'none' }]; } });
  recipe('Average of a number by a field', { fields: (a) => [fsel(a, 'f', 'Group by'), fsel(a, 'n', 'Number', 'number')], make: (x, v) => { x.rows = [{ f: v.f, sort: 'val', sv: 0, sdir: 'desc' }]; x.vals = [{ f: v.n, agg: 'avg', show: 'none' }]; } });
  recipe('Minimum, average and maximum of a number by a field', { fields: (a) => [fsel(a, 'f', 'Group by'), fsel(a, 'n', 'Number', 'number')], make: (x, v) => { x.rows = [{ f: v.f, sort: 'asc' }]; x.vals = [{ f: v.n, agg: 'min', show: 'none' }, { f: v.n, agg: 'avg', show: 'none' }, { f: v.n, agg: 'max', show: 'none' }]; } });
  recipe('Cross-tab of two fields (counts)', { fields: (a) => [fsel(a, 'f', 'Down the side'), fsel(a, 'g', 'Across the top')], make: (x, v) => { x.rows = [{ f: v.f, sort: 'asc' }]; x.cols = [{ f: v.g, sort: 'asc' }]; x.vals = [{ f: '(count of records)', agg: 'count', show: 'none', rec: true, label: 'Records' }]; } });
  recipe('Cross-tab of two fields (sum of a number)', { fields: (a) => [fsel(a, 'f', 'Down the side'), fsel(a, 'g', 'Across the top'), fsel(a, 'n', 'Number', 'number')], make: (x, v) => { x.rows = [{ f: v.f, sort: 'asc' }]; x.cols = [{ f: v.g, sort: 'asc' }]; x.vals = [{ f: v.n, agg: 'sum', show: 'none' }]; } });
  [['month', 'Sum of a number by month'], ['year', 'Sum of a number by year'], ['quarter', 'Sum of a number by quarter'], ['weekday', 'Sum of a number by weekday'], ['week', 'Sum of a number by week'], ['monthname', 'Sum of a number by month name (all years together)']].forEach(([g, l]) => recipe(l, { fields: (a) => [fsel(a, 'f', 'Date field', 'date'), fsel(a, 'n', 'Number', 'number')], make: (x, v) => { x.rows = [{ f: v.f, group: g, sort: 'asc' }]; x.vals = [{ f: v.n, agg: 'sum', show: 'none' }, { f: v.n, agg: 'sum', show: 'run', label: 'Running total' }]; } }));
  recipe('Month-over-month change of a number', { fields: (a) => [fsel(a, 'f', 'Date field', 'date'), fsel(a, 'n', 'Number', 'number')], make: (x, v) => { x.rows = [{ f: v.f, group: 'month', sort: 'asc' }]; x.vals = [{ f: v.n, agg: 'sum', show: 'none' }, { f: v.n, agg: 'sum', show: 'diffPctPrev', label: 'Change vs previous month' }]; } });
  recipe('Year by month grid (sum of a number)', { fields: (a) => [fsel(a, 'f', 'Date field', 'date'), fsel(a, 'n', 'Number', 'number')], make: (x, v) => { x.rows = [{ f: v.f, group: 'monthname', sort: 'asc' }]; x.cols = [{ f: v.f, group: 'year', sort: 'asc' }]; x.vals = [{ f: v.n, agg: 'sum', show: 'none' }]; } });
  recipe('Top 10 groups by a number', { fields: (a) => [fsel(a, 'f', 'Group by'), fsel(a, 'n', 'Number', 'number')], make: (x, v) => { x.rows = [{ f: v.f, sort: 'val', sv: 0, sdir: 'desc' }]; x.vals = [{ f: v.n, agg: 'sum', show: 'none' }, { f: v.n, agg: 'sum', show: 'runPct', label: 'Cumulative share' }]; x.topN = { n: 10, v: 0, dir: 'top' }; } });
  recipe('Distribution of a number in ranges', { fields: (a) => [fsel(a, 'n', 'Number', 'number'), num('b', 'Range size', 10)], make: (x, v) => { x.rows = [{ f: v.n, group: 'bin:' + (v.b > 0 ? v.b : 10), sort: 'asc' }]; x.vals = [{ f: '(count of records)', agg: 'count', show: 'none', rec: true, label: 'Records' }, { f: '(count of records)', agg: 'count', show: 'pctGrand', rec: true, label: 'Share' }]; } });
  recipe('Values that appear more than once in a field', { fields: R1, make: (x, v) => { x.rows = [{ f: v.f, sort: 'val', sv: 0, sdir: 'desc' }]; x.vals = [{ f: '(count of records)', agg: 'count', show: 'none', rec: true, label: 'Copies' }]; x.px = { vf: [{ vi: 0, op: 'gt', a: 1, col: 'total' }] }; } });
  recipe('Summary statistics of a number by a field', { fields: (a) => [fsel(a, 'f', 'Group by'), fsel(a, 'n', 'Number', 'number')], make: (x, v) => { x.rows = [{ f: v.f, sort: 'asc' }]; x.vals = ['count', 'sum', 'avg', 'median', 'min', 'max', 'stdev'].map((g) => ({ f: v.n, agg: g, show: 'none' })); } });
  recipe('Percentiles of a number by a field', { fields: (a) => [fsel(a, 'f', 'Group by'), fsel(a, 'n', 'Number', 'number')], make: (x, v) => { x.rows = [{ f: v.f, sort: 'asc' }]; x.vals = ['p10', 'q1', 'median', 'q3', 'p90'].map((g) => ({ f: v.n, agg: g, show: 'none' })); } });
  recipe('Share of a number by two levels (parent share)', { fields: (a) => [fsel(a, 'f', 'Outer field'), fsel(a, 'g', 'Inner field'), fsel(a, 'n', 'Number', 'number')], make: (x, v) => { x.rows = [{ f: v.f, sort: 'asc' }, { f: v.g, sort: 'asc' }]; x.vals = [{ f: v.n, agg: 'sum', show: 'none' }, { f: v.n, agg: 'sum', show: 'pctParent', label: 'Share of group' }]; } });
  recipe('ABC analysis of a number', { fields: (a) => [fsel(a, 'f', 'Group by'), fsel(a, 'n', 'Number', 'number')], make: (x, v) => { x.rows = [{ f: v.f, sort: 'val', sv: 0, sdir: 'desc' }]; x.vals = [{ f: v.n, agg: 'sum', show: 'none' }, { f: v.n, agg: 'sum', show: 'pareto', label: 'Class' }]; } });
  recipe('Missing data report (blanks per field)', { fields: () => [], make: (x, v, a) => { const nf = a.fields().slice(0, 12); x.rows = []; x.vals = nf.map((f) => ({ f, agg: 'countblank', show: 'none', label: 'Blank ' + f })); } });
  recipe('Distinct counts per field', { fields: () => [], make: (x, v, a) => { x.vals = a.fields().slice(0, 12).map((f) => ({ f, agg: 'distinct', show: 'none' })); } });
  recipe('Heat map of two fields (counts)', { fields: (a) => [fsel(a, 'f', 'Down the side'), fsel(a, 'g', 'Across the top')], make: (x, v) => { x.rows = [{ f: v.f, sort: 'asc' }]; x.cols = [{ f: v.g, sort: 'asc' }]; x.vals = [{ f: '(count of records)', agg: 'count', show: 'none', rec: true, label: 'Records' }]; x.px = { cf: [{ t: 'scale2', c: '#ffffff', c2: '#63be7b', vi: -1, scope: 'all' }], theme: 'green' }; } });

  /* ---------- running tools ---------- */
  const sheetFor = (sid) => K.db.get('sheets', sid);
  const pivotsOf = (sid) => (sheetFor(sid) || {}).pivots || [];
  const curCell = () => { try { const x = K.edPlus && K.edPlus.apps && K.edPlus.apps.sheets && K.edPlus.apps.sheets.ctx(); return x ? x.cur() : null; } catch (e) { return null; } };
  P.targetDef = async (sid) => {
    const pv = pivotsOf(sid); if (!pv.length) return null;
    const cur = curCell(); const inside = cur && pv.find((p) => p.rect && cur.r >= p.rect.r0 && cur.r <= p.rect.r1 && cur.c >= p.rect.c0 && cur.c <= p.rect.c1);
    if (inside) return inside; if (pv.length === 1) return pv[0];
    const v = await UI.form({ title: 'Which pivot table?', ok: 'Use it', fields: [sel('p', 'Pivot', opt(pv.map((p) => [p.id, p.name])))] });
    return v ? pv.find((p) => p.id === v.p) : null;
  };
  P.createNew = (x) => {
    const src = K.db.get('sheets', x.src.sheet), t = P.readSource(src, x.src.range, x.src.grow !== false), d = P.normalize(x); d.sig = t.sig; d.src.range = P.rangeText(t.range);
    const res = P.compute(t, d); if (res.warn.length && !res.matrix.length) throw new Error(res.warn[0]);
    const ns = K.db.create('sheets', { title: (d.name || 'Pivot') + ' – ' + (src.title || 'Sheet'), cells: {}, fmt: {}, colW: {}, rows: Math.max(100, res.nr + 12), cols: Math.max(12, res.nc + 2), pivots: [] }, { label: 'New pivot sheet' });
    P.write(ns.id, d, res, { r: 0, c: 0 }, 'New pivot'); UI.toast('Pivot created: ' + res.nr + ' rows × ' + res.nc + ' columns'); location.hash = '#/sheets/' + ns.id; return ns.id;
  };
  P.apply = (def, label) => {
    const out = def.dest && def.dest.sheet; if (!out || !sheetFor(out)) throw new Error('The sheet holding this pivot is gone');
    const b = P.build(def), at = F.parseAddr(def.dest.addr);
    if (def.src.sheet === out) { const r = P.rectOf(b.res, at), g = P.parseRange(b.def.src.range); if (g && r.r0 <= g.r1 && r.r1 >= g.r0 && r.c0 <= g.c1 && r.c1 >= g.c0) throw new Error('The pivot would cover its own source data'); }
    P.write(out, b.def, b.res, at, label || 'Pivot tool'); try { K.shell.render(); } catch (e) { /* ignore */ }
    return b;
  };
  const mkApi = (d, ctx) => {
    const a = {
      sheetId: ctx.sheetId,
      tbl: () => { if (ctx.tbl) return ctx.tbl(); const s = K.db.get('sheets', d.src.sheet); return P.readSource(s, d.src.range, d.src.grow !== false); },
      fields: (kind) => { const t = a.tbl(); const names = t.headers.concat(d.calc.filter((c) => c.name).map((c) => c.name)); if (!kind) return names; const out = names.filter((n) => a.kindOf(n) === kind); return out; },
      sourceFields: () => a.tbl().headers,
      kindOf: (f) => { const t = a.tbl(), i = t.headers.indexOf(f); if (i < 0) { const c = d.calc.find((x) => x.name === f); return c && c.kind ? c.kind : 'number'; } return P.fieldInfo({ headers: [f], rows: t.rows.map((r) => [r[i]]) })[0].kind; },
      labelsOf: (f, def) => { const t = a.tbl(), i = t.headers.indexOf(f); const set = new Set(); if (i >= 0) t.rows.forEach((r) => set.add(P.keyOf(r[i], '').l)); return Array.from(set); },
      ask: (title, fields) => UI.form({ title, ok: 'Apply', fields }),
      compute: () => { try { if (ctx.compute) return ctx.compute(); const b = P.build(d); return { res: b.res, tbl: b.tbl }; } catch (e) { UI.toast(e.message, { error: true }); return null; } },
      sourceSheet: () => d.src.sheet, sourceRange: () => d.src.range, undo: K.shell && K.shell.undo
    };
    return a;
  };
  const prep = (d) => P.normalize(U.clone(d));
  P.runTool = async (tool, sid) => {
    const pv = pivotsOf(sid);
    if (!pv.length && !tool.noTarget) { UI.toast('This sheet has no pivot table yet. Use “New pivot table…” first.', { error: true }); return false; }
    let d0 = await P.targetDef(sid); if (!d0) return false;
    const d = prep(d0), a = mkApi(d, { sheetId: sid });
    let r; try { r = await tool.run(d, a); } catch (e) { console.error(e); UI.toast(e.message || String(e), { error: true }); return false; }
    if (r === false || tool.view) return false;
    try { P.apply(d, tool.label.replace(/…$/, '')); UI.toast(tool.label.replace(/…$/, '') + ': done'); return true; } catch (e) { UI.toast(e.message, { error: true }); return false; }
  };
  P.runToolOn = async (tool, st, payload, redraw) => {
    const a = mkApi(st, { sheetId: payload.sheetId, tbl: () => payload.tbl, compute: () => { try { const r = P.compute(payload.tbl, st); return { res: r, tbl: payload.tbl }; } catch (e) { UI.toast(e.message, { error: true }); return null; } } });
    let r; try { r = await tool.run(st, a); } catch (e) { UI.toast(e.message, { error: true }); return; }
    if (r !== false && !tool.view) redraw();
  };
  /* ---------- catalogue window ---------- */
  P.openCatalog = (opts) => {
    const cats = []; TOOLS.forEach((t) => { if (!cats.includes(t.cat)) cats.push(t.cat); });
    const body = U.h('<div class="pv-b"><div class="pv-row"><input type="text" data-q placeholder="Search ' + TOOLS.length + ' tools (for example: median, quarter, heat map, transpose)" style="flex:1;min-width:240px"><select data-cat><option value="">All groups</option>' + cats.map((c) => '<option>' + esc(c) + '</option>').join('') + '</select></div><div class="muted" data-n></div><div data-list style="max-height:52vh;overflow:auto;display:grid;gap:2px"></div></div>');
    let closeFn = null, shown = [];
    const draw = () => {
      const q = body.querySelector('[data-q]').value.trim().toLowerCase(), c = body.querySelector('[data-cat]').value;
      const words = q.split(/\s+/).filter(Boolean);
      shown = TOOLS.filter((t) => (!c || t.cat === c) && words.every((w) => (t.label + ' ' + t.cat).toLowerCase().includes(w)));
      body.querySelector('[data-n]').textContent = shown.length + ' of ' + TOOLS.length + ' tools' + (shown.length > 150 ? ' (showing the first 150, type to narrow)' : '');
      body.querySelector('[data-list]').innerHTML = shown.slice(0, 150).map((t, i) => '<button class="btn small" data-i="' + i + '" style="text-align:left;justify-content:flex-start">' + esc(t.label) + ' <span class="muted">· ' + esc(t.cat) + '</span></button>').join('') || '<p class="muted">No tool matches.</p>';
    };
    body.addEventListener('input', draw); body.addEventListener('change', draw);
    body.addEventListener('click', (e) => { const b = e.target.closest('[data-i]'); if (!b) return; const t = shown[+b.dataset.i]; if (!t) return; if (closeFn) closeFn(null); setTimeout(() => opts.run(t), 0); });
    draw();
    UI.modal({ title: 'Pivot tools', wide: true, body, onOpen: (b, close) => { closeFn = close; }, actions: [{ label: 'Close', primary: true }] });
    return body;
  };
  P.openToolsForSheet = (sid) => P.openCatalog({ run: (t) => P.runTool(t, sid) });
  /* builder: a Tools button next to the layout options */
  const prevDraw = P.onDraw;
  P.onDraw = (body, st, redraw, payload) => {
    if (prevDraw) prevDraw(body, st, redraw, payload);
    if (!payload.tbl || body.querySelector('[data-pvtools]')) return;
    const bar = U.h('<div class="pv-row"><button class="btn small" data-pvtools>More pivot tools… (' + TOOLS.length + ')</button><span class="muted">' + (P.describe(st).length ? esc(P.describe(st).length + ' filters / data steps active') : 'Filters, derived fields, colours, charts, export and more') + '</span></div>');
    bar.querySelector('button').onclick = () => P.openCatalog({ run: (t) => P.runToolOn(t, st, payload, redraw) });
    const h = body.querySelector('h4'); if (h) h.parentNode.insertBefore(bar, h); else body.appendChild(bar);
  };
  /* toolbar button on sheets */
  P.injectPlus = () => {
    const t = document.querySelector('.view-sheets .title-inp'), bar = t && t.closest('.toolbar');
    if (!bar || bar.querySelector('[data-pivotplus]')) return;
    const b = U.h('<button class="icon-btn" data-pivotplus title="Pivot tools (' + TOOLS.length + ')" style="font-weight:700;font-size:11px">PT+</button>');
    b.onclick = () => P.openToolsForSheet(K.shell.route.id);
    const anchor = bar.querySelector('[data-pivot]');
    if (anchor && anchor.nextSibling) bar.insertBefore(b, anchor.nextSibling); else bar.appendChild(b);
  };
  if (typeof document !== 'undefined' && typeof MutationObserver !== 'undefined') {
    let queued = false;
    const q = () => { if (!queued) { queued = true; (window.requestAnimationFrame || setTimeout)(() => { queued = false; try { P.injectPlus(); } catch (e) { console.warn(e); } }); } };
    new MutationObserver(q).observe(document.getElementById('view') || document.body, { childList: true, subtree: true }); q();
  }
  P.counts = () => ({ tools: TOOLS.length, aggs: REG.aggs.length + 13, show: P.SHOW.length - 1, groups: REG.groups.length + 7, derive: REG.derive.length, rowops: REG.rowops.length, prep: REG.prep.length, cf: REG.cf.length + 4, themes: REG.themes.length, formats: Object.keys(FORMATS).length, charts: KINDS.length });
})();
