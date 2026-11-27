/* Record-app Plus: 50 shared improvements for every record app (selection, editing, analysis, export/import, view).
   Loaded right after engine.js. It wraps K.rec.define, so every app defined afterwards gets a "Plus" button in its toolbar.
   The feature list is exposed as K.rec.plus.features so tests and docs can count it. */
(function () {
  'use strict';
  const U = K.util, UI = K.ui, E = K.rec, esc = U.esc;
  const ft = (f) => f.ftype || f.type;
  const val = (f, it) => (f.calc ? f.calc(it) : it[f.k]);
  const NUMT = ['number', 'money', 'percent', 'duration', 'progress'];
  const BIGT = ['md', 'code', 'lines', 'checklist', 'longtext'];
  const TEXTT = ['text', 'longtext', 'md', 'code', 'url', 'email', 'phone'];
  const empty = (v) => v == null || v === '' || v === false || (Array.isArray(v) && !v.length);
  const copy = (t) => (K.copyText ? K.copyText(t) : navigator.clipboard && navigator.clipboard.writeText(t).then(() => UI.toast('Copied'), () => {}));
  const re = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const fmtV = (f, v) => (ft(f) === 'money' ? E.money(v) : ft(f) === 'percent' ? E.num(v, 1) + '%' : ft(f) === 'duration' ? E.dur(v) : E.num(v));
  const tbl = (head, rows) => '<table class="tool-tbl" style="width:100%"><tr>' + head.map((h) => '<th>' + esc(h) + '</th>').join('') + '</tr>' + rows.map((r) => '<tr>' + r.map((c) => '<td>' + c + '</td>').join('') + '</tr>').join('') + '</table>';
  const report = (title, html) => UI.modal({ title, wide: true, body: '<div style="max-height:60vh;overflow:auto">' + html + '</div>', actions: [{ label: 'Close', primary: true, value: true }] });

  /* ---------- per-app view settings (kept in localStorage) ---------- */
  const SET = {};
  const settings = (key) => {
    if (SET[key]) return SET[key];
    let s = {};
    try { s = JSON.parse(localStorage.getItem('gsd-plus-' + key) || '{}') || {}; } catch (e) { s = {}; }
    s.hidden = Array.isArray(s.hidden) ? s.hidden : [];
    SET[key] = s;
    return s;
  };
  const saveSettings = (key) => { try { localStorage.setItem('gsd-plus-' + key, JSON.stringify(SET[key] || {})); } catch (e) { /* ignore */ } };

  const style = document.createElement('style');
  style.textContent = '.plus-compact .ra-table td,.plus-compact .ra-table th{padding-top:2px;padding-bottom:2px;font-size:12px}.plus-compact .list-row{padding-top:4px;padding-bottom:4px}' +
    '.plus-zebra .ra-table tbody tr:nth-child(even){background:rgba(128,128,128,.08)}.plus-wrap .ra-table td{white-space:normal;word-break:break-word}.plus-arch{opacity:.55}';
  document.head.appendChild(style);

  /* ---------- context for one app ---------- */
  const ctxOf = (def, api) => {
    const x = { def, api };
    x.shown = () => api.items();
    x.selected = () => Array.from(api.st.sel).map((id) => api.get(id)).filter(Boolean);
    x.fields = (pred) => def.fields.filter(pred);
    x.stored = () => def.fields.filter((f) => !f.calc);
    x.nums = () => def.fields.filter((f) => NUMT.includes(ft(f)));
    x.render = () => { if (/^#\/[^/]+\/[^/?]+/.test(location.hash)) location.hash = '#/' + def.key; else K.shell.render(); };
    x.toTable = () => { if ((def.views || ['list', 'table']).includes('table')) api.st.view = 'table'; };
    x.select = (items, what) => {
      if (!items.length) { UI.toast('Nothing matches'); return; }
      x.toTable(); items.forEach((it) => api.st.sel.add(it.id)); x.render();
      UI.toast(items.length + ' ' + (what || 'selected') + ' · use Table view for bulk actions', { ms: 2500 });
    };
    x.scope = async (verb) => {
      const s = x.selected();
      if (s.length) return s;
      const all = x.shown();
      if (!all.length) { UI.toast('Nothing to change'); return null; }
      if (all.length > 1 && !(await UI.confirm(verb + ' all ' + all.length + ' items shown? (Tip: select rows in Table view to limit this.)', { ok: 'Apply' }))) return null;
      return all;
    };
    x.pick = async (title, fs, extra) => {
      if (!fs.length) { UI.toast('This app has no suitable field'); return null; }
      const r = await UI.form({ title, ok: 'Next', fields: [{ name: 'k', label: 'Field', type: 'select', options: fs.map((f) => ({ value: f.k, label: f.label })) }].concat(extra || []) });
      if (!r) return null;
      return Object.assign({ f: fs.find((f) => f.k === r.k) }, r);
    };
    x.update = (items, patchFn, label) => { K.db.batch(label, () => items.forEach((it) => { const p = patchFn(it); if (p) K.db.update(def.col, it.id, p, { label }); })); };
    x.nonEmpty = (f, items) => items.map((it) => ({ it, v: val(f, it) })).filter((o) => !empty(o.v) && !isNaN(+o.v));
    x.link = (it) => '<a href="#/' + def.key + '/' + it.id + '">' + esc(it.title || 'Untitled') + '</a>';
    x.cols = () => E.tableCols(def);
    return x;
  };

  /* ---------- the 50 features ---------- */
  const F = [];
  const add = (cat, label, icon, run) => F.push({ id: F.length + 1, cat, label, icon, run });
  const TITLE = (s) => String(s || '').toLowerCase().replace(/(^|[\s\-–/(])([a-zà-ɏ])/g, (m, a, b) => a + b.toUpperCase());

  /* Select (1-7) */
  add('Select', 'Select all shown', 'check', (x) => x.select(x.shown(), 'selected'));
  add('Select', 'Clear selection', 'close', (x) => { x.api.st.sel.clear(); x.render(); });
  add('Select', 'Invert selection', 'refresh', (x) => { const sel = x.api.st.sel; x.toTable(); x.shown().forEach((it) => (sel.has(it.id) ? sel.delete(it.id) : sel.add(it.id))); x.render(); });
  add('Select', 'Select items missing a field…', 'search', async (x) => { const r = await x.pick('Select items missing…', x.stored()); if (r) x.select(x.shown().filter((it) => empty(val(r.f, it))), 'missing ' + r.f.label.toLowerCase()); });
  add('Select', 'Select overdue items', 'calendar', (x) => { const today = U.today(); const ds = x.fields((f) => ft(f) === 'date'); const due = ds.filter((f) => f.due); const use = due.length ? due : ds; x.select(x.shown().filter((it) => use.some((f) => { const v = val(f, it); return v && v < today; })), 'overdue'); });
  add('Select', 'Select duplicate titles (keep first)', 'copy', (x) => { const seen = new Set(); const dup = []; x.shown().slice().sort((a, b) => (a.created || 0) - (b.created || 0)).forEach((it) => { const k = (it.title || '').trim().toLowerCase(); if (!k) return; if (seen.has(k)) dup.push(it); else seen.add(k); }); x.select(dup, 'duplicates'); });
  add('Select', 'Select edited in the last 7 days', 'clock', (x) => x.select(x.shown().filter((it) => (it.updated || 0) > Date.now() - 7 * 864e5), 'recently edited'));

  /* Edit (8-23) */
  add('Edit', 'Add a tag to selection or shown…', 'tag', async (x) => { const items = await x.scope('Tag'); if (!items) return; const t = await UI.prompt('Tag to add', '', { title: 'Add tag', ok: 'Add' }); if (!t) return; const tags = UI.parseTags(t); x.update(items, (it) => ({ tags: Array.from(new Set((it.tags || []).concat(tags))) }), 'Add tag'); UI.toast('Tagged ' + items.length); });
  add('Edit', 'Remove a tag…', 'tag', async (x) => { const items = await x.scope('Untag'); if (!items) return; const all = Array.from(new Set(items.flatMap((it) => it.tags || []))).sort(); if (!all.length) return UI.toast('No tags on these items'); const r = await UI.form({ title: 'Remove tag', ok: 'Remove', fields: [{ name: 't', label: 'Tag', type: 'select', options: all }] }); if (!r) return; x.update(items, (it) => ((it.tags || []).includes(r.t) ? { tags: it.tags.filter((t) => t !== r.t) } : null), 'Remove tag'); });
  add('Edit', 'Pin selection', 'pin', async (x) => { const s = x.selected(); if (!s.length) return UI.toast('Select rows in Table view first'); x.update(s, () => ({ pinned: true }), 'Pin'); UI.toast(s.length + ' pinned'); });
  add('Edit', 'Unpin selection', 'pin', async (x) => { const s = x.selected(); if (!s.length) return UI.toast('Select rows in Table view first'); x.update(s, () => ({ pinned: false }), 'Unpin'); UI.toast(s.length + ' unpinned'); });
  add('Edit', 'Archive selection', 'down', (x) => { const s = x.selected(); if (!s.length) return UI.toast('Select rows in Table view first'); x.update(s, () => ({ archived: true }), 'Archive'); x.api.st.sel.clear(); x.render(); UI.toast(s.length + ' archived', { action: { label: 'Undo', run: () => K.shell.undo() } }); });
  add('Edit', 'Unarchive selection', 'up', (x) => { const s = x.selected(); if (!s.length) return UI.toast('Show archived, then select rows in Table view'); x.update(s, () => ({ archived: false }), 'Unarchive'); x.render(); });
  add('Edit', 'Show or hide archived items', 'eye', (x) => { const s = settings(x.def.key); s.showArchived = !s.showArchived; saveSettings(x.def.key); x.render(); UI.toast(s.showArchived ? 'Showing archived items' : 'Hiding archived items', { ms: 1500 }); });
  add('Edit', 'Clear a field…', 'eraser', async (x) => { const r = await x.pick('Clear a field', x.stored()); if (!r) return; const items = await x.scope('Clear ' + r.f.label.toLowerCase() + ' on'); if (!items) return; const t = ft(r.f); const blank = t === 'check' ? false : ['multi', 'checklist', 'lines'].includes(t) ? [] : ''; x.update(items, () => ({ [r.f.k]: U.clone(blank) }), 'Clear ' + r.f.label.toLowerCase()); UI.toast(r.f.label + ' cleared on ' + items.length); });
  add('Edit', 'Find and replace text…', 'search', async (x) => {
    const fs = [{ k: 'title', label: 'Title' }].concat(x.stored().filter((f) => TEXTT.includes(f.type)));
    const r = await x.pick('Find and replace', fs, [{ name: 'find', label: 'Find', type: 'text' }, { name: 'rep', label: 'Replace with', type: 'text' }, { name: 'cs', label: 'Match case', type: 'checkbox' }]);
    if (!r || !r.find) return;
    const items = await x.scope('Replace in'); if (!items) return;
    const rx = new RegExp(re(r.find), r.cs ? 'g' : 'gi'); let n = 0;
    x.update(items, (it) => { const old = it[r.k]; if (typeof old !== 'string' || !rx.test(old)) { rx.lastIndex = 0; return null; } rx.lastIndex = 0; n++; return { [r.k]: old.replace(rx, () => r.rep || '') }; }, 'Find and replace');
    UI.toast('Replaced in ' + n + ' items');
  });
  add('Edit', 'Capitalise Each Word In Titles', 'edit', async (x) => { const items = await x.scope('Change titles of'); if (!items) return; x.update(items, (it) => (it.title && TITLE(it.title) !== it.title ? { title: TITLE(it.title) } : null), 'Title case'); });
  add('Edit', 'Clean up titles (trim and collapse spaces)', 'eraser', async (x) => { const items = await x.scope('Clean titles of'); if (!items) return; let n = 0; x.update(items, (it) => { const t = String(it.title || '').replace(/\s+/g, ' ').trim(); if (t === it.title) return null; n++; return { title: t }; }, 'Clean titles'); UI.toast('Cleaned ' + n + ' titles'); });
  add('Edit', 'Add prefix or suffix to titles…', 'edit', async (x) => { const r = await UI.form({ title: 'Prefix or suffix', ok: 'Apply', fields: [{ name: 'pre', label: 'Prefix', type: 'text' }, { name: 'suf', label: 'Suffix', type: 'text' }] }); if (!r || (!r.pre && !r.suf)) return; const items = await x.scope('Rename'); if (!items) return; x.update(items, (it) => ({ title: (r.pre || '') + (it.title || '') + (r.suf || '') }), 'Rename'); });
  add('Edit', 'Set a date field to today…', 'calendar', async (x) => { const r = await x.pick('Set date to today', x.stored().filter((f) => f.type === 'date')); if (!r) return; const items = await x.scope('Set ' + r.f.label.toLowerCase() + ' on'); if (!items) return; x.update(items, () => ({ [r.f.k]: U.today() }), 'Stamp ' + r.f.label.toLowerCase()); });
  add('Edit', 'Delete duplicate titles (keep oldest)', 'trash', async (x) => {
    const by = new Map(); K.db.all(x.def.col).slice().sort((a, b) => (a.created || 0) - (b.created || 0)).forEach((it) => { const k = (it.title || '').trim().toLowerCase(); if (!k) return; if (!by.has(k)) by.set(k, []); by.get(k).push(it); });
    const drop = []; by.forEach((l) => l.slice(1).forEach((it) => drop.push(it)));
    if (!drop.length) return UI.toast('No duplicate titles found');
    if (!(await UI.confirm('Delete ' + drop.length + ' duplicate item(s), keeping the oldest of each? You can undo this.', { ok: 'Delete', danger: true }))) return;
    K.db.batch('Delete duplicates', () => drop.forEach((it) => K.db.remove(x.def.col, it.id))); UI.toast(drop.length + ' deleted · Ctrl Z to undo'); x.render();
  });
  add('Edit', 'Delete empty items', 'trash', async (x) => {
    const st = x.stored(); const drop = K.db.all(x.def.col).filter((it) => !String(it.title || '').trim() && !(it.tags || []).length && st.every((f) => empty(it[f.k]) || (f.def !== undefined && JSON.stringify(it[f.k]) === JSON.stringify(typeof f.def === 'function' ? f.def() : f.def))));
    if (!drop.length) return UI.toast('No empty items found');
    if (!(await UI.confirm('Delete ' + drop.length + ' empty item(s)?', { ok: 'Delete', danger: true }))) return;
    K.db.batch('Delete empty', () => drop.forEach((it) => K.db.remove(x.def.col, it.id))); UI.toast(drop.length + ' deleted'); x.render();
  });
  add('Edit', 'Add many from a pasted list…', 'plus', async (x) => { const r = await UI.form({ title: 'Add several ' + x.def.plural.toLowerCase(), ok: 'Create', fields: [{ name: 't', label: 'One title per line', type: 'textarea', rows: 8, full: true }] }); if (!r) return; const lines = String(r.t || '').split(/\r?\n/).map((s) => s.trim()).filter(Boolean); if (!lines.length) return; K.db.batch('Add several', () => lines.forEach((t) => x.api.create({ title: t }, false))); UI.toast(lines.length + ' added'); x.render(); });

  /* Analyze (24-35) */
  add('Analyze', 'Statistics for a number field…', 'chart', async (x) => {
    const r = await x.pick('Statistics', x.nums()); if (!r) return;
    const vals = x.nonEmpty(r.f, x.shown()).map((o) => +o.v).sort((a, b) => a - b);
    if (!vals.length) return UI.toast('No numbers to analyse');
    const n = vals.length, sum = vals.reduce((s, v) => s + v, 0), mean = sum / n, q = (p) => { const i = (n - 1) * p, lo = Math.floor(i), hi = Math.ceil(i); return vals[lo] + (vals[hi] - vals[lo]) * (i - lo); };
    const sd = Math.sqrt(vals.reduce((s, v) => s + (v - mean) * (v - mean), 0) / n);
    const allSum = x.nonEmpty(r.f, K.db.all(x.def.col)).reduce((s, o) => s + +o.v, 0);
    const rows = [['Count', n], ['Missing', x.shown().length - n], ['Sum', fmtV(r.f, sum)], ['Average', fmtV(r.f, mean)], ['Median', fmtV(r.f, q(0.5))], ['Minimum', fmtV(r.f, vals[0])], ['Maximum', fmtV(r.f, vals[n - 1])], ['25th percentile', fmtV(r.f, q(0.25))], ['75th percentile', fmtV(r.f, q(0.75))], ['Standard deviation', fmtV(r.f, sd)], ['Sum of everything (unfiltered)', fmtV(r.f, allSum)]];
    report(r.f.label + ' · statistics (' + x.shown().length + ' items shown)', tbl(['Measure', 'Value'], rows.map((a) => [esc(a[0]), esc(String(a[1]))])));
  });
  add('Analyze', 'Distribution of a choice field…', 'chart', async (x) => {
    const r = await x.pick('Distribution', x.fields((f) => ['select', 'check', 'rating', 'multi'].includes(ft(f)))); if (!r) return;
    const by = {}; x.shown().forEach((it) => { const v = val(r.f, it); const keys = ft(r.f) === 'multi' ? (v && v.length ? v : ['None']) : [empty(v) && ft(r.f) !== 'check' ? 'None' : E.text(r.f, it) || (ft(r.f) === 'check' ? 'No' : 'None')]; keys.forEach((k) => { const l = ft(r.f) === 'multi' && k !== 'None' ? (E.opt(r.f, k) || { l: k }).l : k; by[l] = (by[l] || 0) + 1; }); });
    report(r.f.label + ' · distribution', E.barChart(Object.entries(by).sort((a, b) => b[1] - a[1]).map(([l, v]) => ({ l, v, c: ft(r.f) === 'select' ? (E.opts(r.f).find((o) => o.l === l) || {}).c : null }))));
  });
  add('Analyze', 'Pivot: total by group…', 'table', async (x) => {
    const g = await x.pick('Pivot: group by', x.fields((f) => ['select', 'check', 'rating', 'ref'].includes(ft(f)))); if (!g) return;
    const n = await x.pick('Pivot: measure', x.nums(), [{ name: 'agg', label: 'Calculate', type: 'select', options: ['Sum', 'Average', 'Count'] }]); if (!n) return;
    const m = new Map(); x.shown().forEach((it) => { const k = E.text(g.f, it) || (ft(g.f) === 'check' ? 'No' : 'None'); const v = val(n.f, it); if (!m.has(k)) m.set(k, []); if (!empty(v) && !isNaN(+v)) m.get(k).push(+v); else if (n.agg === 'Count') m.get(k).push(0); });
    const calc = (a) => (n.agg === 'Count' ? a.length : n.agg === 'Average' ? (a.length ? a.reduce((s, v) => s + v, 0) / a.length : 0) : a.reduce((s, v) => s + v, 0));
    const rows = Array.from(m.entries()).map(([k, a]) => [k, a.length, calc(a)]).sort((p, q) => q[2] - p[2]);
    report(n.agg + ' of ' + n.f.label + ' by ' + g.f.label, tbl([g.f.label, 'Items', n.agg + ' ' + n.f.label], rows.map((r2) => [esc(r2[0]), r2[1], esc(n.agg === 'Count' ? String(r2[2]) : fmtV(n.f, r2[2]))])));
  });
  const topN = (low) => async (x) => { const r = await x.pick((low ? 'Bottom' : 'Top') + ' 10', x.nums()); if (!r) return; const l = x.nonEmpty(r.f, x.shown()).sort((a, b) => (low ? a.v - b.v : b.v - a.v)).slice(0, 10); if (!l.length) return UI.toast('No numbers to rank'); report((low ? 'Lowest' : 'Highest') + ' 10 by ' + r.f.label, tbl(['#', x.def.noun, r.f.label], l.map((o, i) => [i + 1, x.link(o.it), esc(fmtV(r.f, o.v))]))); };
  add('Analyze', 'Top 10 by a number field…', 'up', topN(false));
  add('Analyze', 'Bottom 10 by a number field…', 'down', topN(true));
  add('Analyze', 'Completeness report', 'check', (x) => {
    const items = x.shown(); if (!items.length) return UI.toast('Nothing to analyse');
    const rows = x.stored().map((f) => { const n = items.filter((it) => !empty(it[f.k]) || (ft(f) === 'check')).length; return [f.label, Math.round((n / items.length) * 100)]; }).sort((a, b) => a[1] - b[1]);
    const overall = Math.round(rows.reduce((s, r2) => s + r2[1], 0) / Math.max(1, rows.length));
    report('Completeness · ' + overall + '% overall', E.barChart(rows.map(([l, v]) => ({ l, v, c: v < 50 ? '#e5484d' : v < 90 ? '#f5a524' : '#2f9e6b' })), { max: 100 }));
  });
  add('Analyze', 'Dates overview', 'calendar', (x) => {
    const ds = x.fields((f) => ft(f) === 'date'); if (!ds.length) return UI.toast('This app has no date fields');
    const t = U.today(), t7 = E.addDays(t, 7), t30 = E.addDays(t, 30), items = x.shown();
    report('Dates overview', tbl(['Field', 'Overdue', 'Next 7 days', 'Next 30 days', 'Later', 'Not set'], ds.map((f) => { const v = items.map((it) => val(f, it)); return [esc(f.label), v.filter((d) => d && d < t).length, v.filter((d) => d && d >= t && d <= t7).length, v.filter((d) => d && d > t7 && d <= t30).length, v.filter((d) => d && d > t30).length, v.filter((d) => !d).length]; })));
  });
  add('Analyze', 'Tag statistics', 'tag', (x) => { const by = {}; x.shown().forEach((it) => (it.tags || []).forEach((t) => (by[t] = (by[t] || 0) + 1))); const e = Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 20); if (!e.length) return UI.toast('No tags yet'); report('Tags', E.barChart(e.map(([l, v]) => ({ l: '#' + l, v })))); });
  add('Analyze', 'Items created per month', 'chart', (x) => { const by = {}; K.db.all(x.def.col).forEach((it) => { if (!it.created) return; const d = new Date(it.created); const k = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); by[k] = (by[k] || 0) + 1; }); const e = Object.entries(by).sort().slice(-12); report('Created per month', e.length ? E.barChart(e.map(([l, v]) => ({ l, v }))) : '<p class="muted">No data</p>'); });
  add('Analyze', 'Recent activity', 'clock', (x) => { const all = K.db.all(x.def.col), n = Date.now(); const c = (d) => all.filter((it) => (it.updated || 0) > n - d * 864e5).length; const recent = all.slice().sort((a, b) => (b.updated || 0) - (a.updated || 0)).slice(0, 5); report('Recent activity', tbl(['Edited', 'Items'], [['Last 24 hours', c(1)], ['Last 7 days', c(7)], ['Last 30 days', c(30)], ['Older', all.length - c(30)]]) + '<h4>Last edited</h4>' + tbl(['Item', 'When'], recent.map((it) => [x.link(it), esc(U.ago(it.updated))]))); });
  add('Analyze', 'Outliers in a number field…', 'alert', async (x) => { const r = await x.pick('Outliers', x.nums()); if (!r) return; const l = x.nonEmpty(r.f, x.shown()); if (l.length < 4) return UI.toast('Need at least 4 values'); const m = l.reduce((s, o) => s + +o.v, 0) / l.length; const sd = Math.sqrt(l.reduce((s, o) => s + (+o.v - m) * (+o.v - m), 0) / l.length); const out = l.filter((o) => sd > 0 && Math.abs(+o.v - m) > 2 * sd); report('Outliers in ' + r.f.label, out.length ? tbl([x.def.noun, r.f.label, 'Distance from average'], out.map((o) => [x.link(o.it), esc(fmtV(r.f, o.v)), ((+o.v - m) / sd).toFixed(1) + ' sd'])) : '<p>No values are more than two standard deviations from the average (' + esc(fmtV(r.f, m)) + ').</p>'); });
  add('Analyze', 'Weekly growth (last 8 weeks)', 'chart', (x) => { const n = Date.now(), W = 7 * 864e5; const rows = []; for (let i = 7; i >= 0; i--) { const a = n - (i + 1) * W, b = n - i * W; rows.push({ l: i === 0 ? 'This week' : i + 'w ago', v: K.db.all(x.def.col).filter((it) => it.created > a && it.created <= b).length }); } report('New ' + x.def.plural.toLowerCase() + ' per week', E.barChart(rows)); });

  /* Export and import (36-45) */
  const exportRows = (x, items) => E.rows(x.def, items);
  add('Export', 'Export shown as JSON', 'download', (x) => { const l = x.shown(); if (!l.length) return UI.toast('Nothing to export'); U.download(U.safeName(x.def.title) + '.json', JSON.stringify(l, null, 2), 'application/json'); });
  add('Export', 'Export shown as Markdown table', 'download', (x) => { const r = exportRows(x, x.shown()); if (r.length < 2) return UI.toast('Nothing to export'); const md = '| ' + r[0].join(' | ') + ' |\n|' + r[0].map(() => ' --- |').join('') + '\n' + r.slice(1).map((row) => '| ' + row.map((c) => String(c).replace(/\|/g, '/').replace(/\n/g, ' ')).join(' | ') + ' |').join('\n') + '\n'; U.download(U.safeName(x.def.title) + '.md', md, 'text/markdown'); });
  add('Export', 'Export shown as web page (.html)', 'download', (x) => { const r = exportRows(x, x.shown()); if (r.length < 2) return UI.toast('Nothing to export'); const html = '<!DOCTYPE html><meta charset="utf-8"><title>' + esc(x.def.title) + '</title><style>body{font:14px system-ui;margin:24px}table{border-collapse:collapse}td,th{border:1px solid #ccc;padding:4px 8px;text-align:left}th{background:#f3f3f3}</style><h1>' + esc(x.def.title) + '</h1><table><tr>' + r[0].map((h) => '<th>' + esc(h) + '</th>').join('') + '</tr>' + r.slice(1).map((row) => '<tr>' + row.map((c) => '<td>' + esc(String(c)) + '</td>').join('') + '</tr>').join('') + '</table>'; U.download(U.safeName(x.def.title) + '.html', html, 'text/html'); });
  add('Export', 'Copy shown for Excel (tab separated)', 'copy', (x) => { const r = exportRows(x, x.shown()); if (r.length < 2) return UI.toast('Nothing to copy'); copy(r.map((row) => row.map((c) => String(c).replace(/[\t\r\n]+/g, ' ')).join('\t')).join('\n')); });
  add('Export', 'Copy shown as Markdown table', 'copy', (x) => { const r = exportRows(x, x.shown()); if (r.length < 2) return UI.toast('Nothing to copy'); copy('| ' + r[0].join(' | ') + ' |\n|' + r[0].map(() => ' --- |').join('') + '\n' + r.slice(1).map((row) => '| ' + row.map((c) => String(c).replace(/\|/g, '/').replace(/\n/g, ' ')).join(' | ') + ' |').join('\n')); });
  add('Export', 'Export selection as CSV', 'download', (x) => { const s = x.selected(); if (!s.length) return UI.toast('Select rows in Table view first'); U.download(U.safeName(x.def.title) + '-selection.csv', '﻿' + U.csvStringify(exportRows(x, s)), 'text/csv'); });
  add('Export', 'Import from a JSON file…', 'upload', async (x) => {
    const [file] = await U.pickFiles('.json,application/json'); if (!file) return;
    let data; try { data = JSON.parse(await U.readFile(file)); } catch (e) { return UI.toast('That is not valid JSON', { error: true }); }
    const list = Array.isArray(data) ? data : Array.isArray(data && data.items) ? data.items : null; if (!list) return UI.toast('Expected a list of items', { error: true });
    const ok = new Set(['title', 'tags'].concat(x.stored().map((f) => f.k))); let n = 0;
    K.db.batch('Import JSON', () => list.forEach((o) => { if (!o || typeof o !== 'object' || Array.isArray(o)) return; const it = {}; Object.keys(o).forEach((k) => { if (ok.has(k)) it[k] = o[k]; }); if (!it.title && !Object.keys(it).length) return; K.db.create(x.def.col, it); n++; }));
    UI.toast('Imported ' + n + ' ' + (n === 1 ? x.def.noun.toLowerCase() : x.def.plural.toLowerCase())); x.render();
  });
  add('Export', 'Import from pasted text (CSV or tab)…', 'upload', async (x) => {
    const r = await UI.form({ title: 'Paste rows with a header line', ok: 'Import', fields: [{ name: 't', label: 'Paste from Excel or a CSV', type: 'textarea', rows: 9, full: true }] }); if (!r || !String(r.t || '').trim()) return;
    const text = String(r.t); const rows = text.includes('\t') ? text.split(/\r?\n/).filter((l) => l.trim()).map((l) => l.split('\t')) : U.csvParse(text);
    if (rows.length < 2) return UI.toast('Need a header row and at least one data row', { error: true });
    const head = rows[0].map((h) => String(h).trim().toLowerCase()); const ti = Math.max(0, head.findIndex((h) => h === 'title' || h === 'name'));
    const map = x.stored().filter((f) => !BIGT.includes(f.type) || f.type === 'md' || f.type === 'longtext').map((f) => [f, head.findIndex((h) => h === f.label.toLowerCase() || h === f.k.toLowerCase())]).filter(([, i]) => i >= 0); let n = 0;
    K.db.batch('Import pasted rows', () => rows.slice(1).forEach((rw) => {
      if (!rw.some((c) => String(c).trim())) return; const it = { title: String(rw[ti] || '').trim() };
      map.forEach(([f, i]) => { let v = rw[i]; if (v === '' || v == null) return; const t = f.type; if (['number', 'money', 'percent', 'duration', 'progress', 'rating'].includes(t)) v = parseFloat(String(v).replace(/[^\d.\-]/g, '')) || 0; else if (t === 'check') v = /^(1|y|yes|true|x|✓)$/i.test(String(v).trim()); else if (t === 'select') { const o = E.opts(f).find((o2) => String(o2.v).toLowerCase() === String(v).toLowerCase() || String(o2.l).toLowerCase() === String(v).toLowerCase()); v = o ? o.v : v; } else if (t === 'multi') v = String(v).split(/[,;]/).map((s) => s.trim()).filter(Boolean); else if (t === 'date') { const d = new Date(v); v = /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : isNaN(d) ? '' : U.ymd(d); } else if (t === 'ref') { const m = K.db.all(f.col).find((y) => (K.types[f.col].title(y) || '').toLowerCase() === String(v).toLowerCase()); v = m ? m.id : ''; } it[f.k] = v; });
      K.db.create(x.def.col, it); n++;
    }));
    UI.toast('Imported ' + n + ' rows'); x.render();
  });
  add('Export', 'Download a blank CSV template', 'download', (x) => { const head = [x.def.titleLabel || 'Title'].concat(x.stored().filter((f) => !BIGT.includes(f.type) || f.type === 'md' || f.type === 'longtext').map((f) => f.label), ['Tags']); U.download(U.safeName(x.def.title) + '-template.csv', '﻿' + U.csvStringify([head]), 'text/csv'); });
  add('Export', 'Copy titles as a list', 'copy', (x) => { const l = x.shown().map((it) => it.title || 'Untitled'); if (!l.length) return UI.toast('Nothing to copy'); copy(l.join('\n')); });

  /* View (46-50) */
  const toggle = (key, label) => (x) => { const s = settings(x.def.key); s[key] = !s[key]; saveSettings(x.def.key); x.render(); UI.toast(label + (s[key] ? ' on' : ' off'), { ms: 1200 }); };
  add('View', 'Compact density', 'menu', toggle('compact', 'Compact density'));
  add('View', 'Striped table rows', 'table', toggle('zebra', 'Striped rows'));
  add('View', 'Wrap long text in table cells', 'list', toggle('wrap', 'Text wrapping'));
  add('View', 'Choose table columns…', 'table', async (x) => { const cols = x.cols(); const s = settings(x.def.key); const r = await UI.form({ title: 'Table columns', ok: 'Apply', fields: cols.map((f) => ({ name: f.k, label: f.label, type: 'checkbox', value: !s.hidden.includes(f.k) })) }); if (!r) return; s.hidden = cols.filter((f) => !r[f.k]).map((f) => f.k); saveSettings(x.def.key); x.toTable(); x.render(); });
  add('View', 'Reset these view settings', 'refresh', (x) => { SET[x.def.key] = { hidden: [] }; saveSettings(x.def.key); x.render(); UI.toast('View settings reset', { ms: 1200 }); });

  const CATS = [['Select', 'Select', 'check'], ['Edit', 'Edit and clean up', 'edit'], ['Analyze', 'Analyze', 'chart'], ['Export', 'Export and import', 'download'], ['View', 'View options', 'eye']];
  const menuFor = (btn, x) => UI.menu(btn, CATS.map(([c, label, icon]) => ({ label: label + ' (' + F.filter((f) => f.cat === c).length + ')', icon, run: () => setTimeout(() => UI.menu(btn, F.filter((f) => f.cat === c).map((f) => ({ label: f.label, icon: f.icon, run: () => Promise.resolve(f.run(x)).catch((e) => { console.error(e); UI.toast('That did not work: ' + e.message, { error: true }); }) }))), 0) })));

  /* ---------- wrap define: archive filter + toolbar button + view settings ---------- */
  const define0 = E.define;
  E.define = function (def) {
    const h0 = def.hide;
    def.hide = (it) => (h0 ? h0(it) : false) || (!!it.archived && !settings(def.key).showArchived);
    const api = define0.call(this, def);
    const app = K.apps[def.key];
    const x = ctxOf(def, api);
    const r0 = app.render;
    app.render = function (view, r) {
      const out = r0.call(this, view, r);
      try {
        const s = settings(def.key), root = view.querySelector('.ra'); if (!root) return out;
        root.classList.toggle('plus-compact', !!s.compact); root.classList.toggle('plus-zebra', !!s.zebra); root.classList.toggle('plus-wrap', !!s.wrap);
        const bar = root.querySelector('.ra-bar');
        if (bar && !bar.querySelector('[data-plus]')) {
          const b = U.h('<button class="btn sm" data-plus title="Plus: extra tools to select, edit, analyze, export and view">' + K.icon('apps') + '<span>Plus</span></button>');
          b.onclick = (e) => menuFor(e.currentTarget, x);
          const g = bar.querySelector('.grow'); if (g) bar.insertBefore(b, g); else bar.appendChild(b);
        }
        const arch = K.db.all(def.col).filter((it) => it.archived).length, sum = root.querySelector('.ra-sum');
        if (arch && sum) sum.appendChild(U.h('<span class="muted">' + arch + ' archived ' + (s.showArchived ? 'shown' : 'hidden') + '</span>'));
        root.querySelectorAll('.ra-table tbody tr[data-id]').forEach((tr) => { const it = K.db.get(def.col, tr.dataset.id); if (it && it.archived) tr.classList.add('plus-arch'); });
        const table = root.querySelector('.ra-table');
        if (table && s.hidden.length) {
          const ths = Array.from(table.querySelectorAll('thead th'));
          s.hidden.forEach((k) => { const i = ths.findIndex((th) => th.dataset.sort === k); if (i < 0) return; table.querySelectorAll('tr').forEach((tr) => { if (tr.children[i]) tr.children[i].style.display = 'none'; }); });
        }
      } catch (e) { console.warn('plus', def.key, e); }
      return out;
    };
    return api;
  };

  E.plus = { features: F, get count() { return F.length; }, cats: CATS, get categories() { return CATS.map((c) => c[0]); }, settings, ctxOf, add, helpers: { ft, val, empty, copy, re, fmtV, tbl, report, NUMT, BIGT, TEXTT } };
})();
