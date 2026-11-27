/* Sheets Power (core): the change watcher shared by the Power features, cell and sheet history, relational keys,
   column schemas, cell permissions, sheet tests and the Power panel.
   Everything is offline and single-device: "who" is a name set on this device, permissions are enforced inside the app
   only, and sharing is by exchanging files. See the README for the honest limits. */
(function () {
  'use strict';
  const U = K.util, UI = K.ui, F = K.formula, esc = U.esc;
  const PW = (K.power = { features: [], hooks: [], afters: [] });

  /* ---------- small helpers ---------- */
  const lsGet = (k, d) => { try { const v = localStorage.getItem('gsd.power.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } };
  const lsSet = (k, v) => { try { localStorage.setItem('gsd.power.' + k, JSON.stringify(v)); return true; } catch (e) { UI.toast('Could not save in this browser', { error: true }); return false; } };
  PW.lsGet = lsGet; PW.lsSet = lsSet;
  PW.sid = () => (K.shell && K.shell.route && K.shell.route.id) || null;
  PW.sheet = (id) => K.db.get('sheets', id || PW.sid());
  PW.ctx = () => { try { return K.edPlus.apps.sheets.ctx(); } catch (e) { return null; } };
  PW.cur = () => { const x = PW.ctx(); try { return x ? x.cur() : null; } catch (e) { return null; } };
  PW.sel = () => { const x = PW.ctx(); try { return x ? x.sel() : null; } catch (e) { return null; } };
  PW.goto = (a) => { const x = PW.ctx(); if (x && x.goto) x.goto(a); };
  PW.addr = F.addr; PW.parse = F.parseAddr;
  PW.parseRange = (t) => {
    const m = /^\s*(\$?[A-Za-z]{1,3}\$?\d+)\s*(?::\s*(\$?[A-Za-z]{1,3}\$?\d+))?\s*$/.exec(String(t || ''));
    if (!m) return null;
    const a = F.parseAddr(m[1]), b = F.parseAddr(m[2] || m[1]);
    return a && b ? { r0: Math.min(a.r, b.r), c0: Math.min(a.c, b.c), r1: Math.max(a.r, b.r), c1: Math.max(a.c, b.c) } : null;
  };
  PW.rangeText = (g) => (g.r0 === g.r1 && g.c0 === g.c1 ? F.addr(g.r0, g.c0) : F.addr(g.r0, g.c0) + ':' + F.addr(g.r1, g.c1));
  PW.inRange = (g, r, c) => !!g && r >= g.r0 && r <= g.r1 && c >= g.c0 && c <= g.c1;
  PW.used = (cells) => { let r1 = -1, c1 = -1; Object.keys(cells).forEach((a) => { const p = F.parseAddr(a); if (p && cells[a] !== '' && cells[a] != null) { if (p.r > r1) r1 = p.r; if (p.c > c1) c1 = p.c; } }); return r1 < 0 ? null : { r0: 0, c0: 0, r1, c1 }; };
  PW.blank = (v) => v === '' || v == null;
  PW.isNum = (raw) => typeof raw === 'number' || (typeof raw === 'string' && /^[-+]?(\d+\.?\d*|\.\d+)([eE][-+]?\d+)?$/.test(raw.trim()));
  PW.text = (raw) => (typeof raw === 'string' && raw.charCodeAt(0) === 39 ? raw.slice(1) : raw);
  PW.when = (t) => new Date(t).toLocaleString();
  PW.author = () => { const sid = PW.sid(), u = sid && PW.activeUser(sid); return (u && u.name) || lsGet('author', 'Me'); };
  PW.value = (cells, a) => F.evaluator(cells).get(a);
  PW.fmtVal = (v) => (v instanceof F.Err ? v.code : F.format(v, ''));
  PW.ask = (title, fields) => UI.form({ title, ok: 'OK', fields });
  PW.fld = {
    text: (name, label, value, extra) => Object.assign({ name, label, type: 'text', value: value == null ? '' : value }, extra || {}),
    num: (name, label, value) => ({ name, label, type: 'number', value: value == null ? '' : value }),
    sel: (name, label, opts, value) => ({ name, label, type: 'select', options: opts, value: value != null ? value : (Array.isArray(opts[0]) ? opts[0][0] : (opts[0] && opts[0].value !== undefined ? opts[0].value : opts[0])) }),
    chk: (name, label, value) => ({ name, label, type: 'checkbox', value: !!value }),
    area: (name, label, value, rows) => ({ name, label, type: 'textarea', rows: rows || 4, value: value || '', full: true })
  };
  PW.opt = (l) => l.map((x) => (Array.isArray(x) ? { value: x[0], label: x[1] } : x));
  PW.table = (head, rows, cls) => '<div style="overflow:auto"><table class="pw-tbl' + (cls ? ' ' + cls : '') + '"><tr>' + head.map((h) => '<th>' + esc(h) + '</th>').join('') + '</tr>' + rows.map((r) => '<tr>' + r.map((c) => '<td>' + (c && c.html != null ? c.html : esc(c == null ? '' : c)) + '</td>').join('') + '</tr>').join('') + '</table></div>';
  /* dialog: returns {body, close}. Elements with data-goto jump to a cell and close the dialog. */
  PW.dlg = (title, content, actions, o) => {
    PW.css();
    o = o || {};
    const body = typeof content === 'string' ? U.h('<div class="pw-b">' + content + '</div>') : content;
    let closeFn = null;
    const api = { body, close: () => { if (closeFn) closeFn(); } };
    body.addEventListener('click', (e) => { const g = e.target.closest('[data-goto]'); if (g) { api.close(); setTimeout(() => PW.goto(g.getAttribute('data-goto')), 50); } });
    UI.modal({ title, wide: o.wide !== false, body, onOpen: (b, close) => { closeFn = close; if (o.onOpen) o.onOpen(body, close); }, actions: (actions || [{ label: 'Close', primary: true }]).map((a) => Object.assign({}, a, a.onClick ? { onClick: (b, close) => a.onClick(body, close) } : {})) });
    return api;
  };
  const CSS = '.pw-b{display:grid;gap:10px;font-size:13px}.pw-tbl{border-collapse:collapse;font-size:12px;width:100%}.pw-tbl th,.pw-tbl td{padding:3px 8px;border-bottom:1px solid var(--border,#e3e6ec);text-align:left;vertical-align:top}.pw-tbl th{background:rgba(70,110,200,.12);position:sticky;top:0}.pw-ok{color:#15803d;font-weight:600}.pw-bad{color:#b91c1c;font-weight:600}.pw-warn{color:#b45309}.pw-row{display:flex;flex-wrap:wrap;gap:8px;align-items:center}.pw-card{border:1px solid var(--border,#cfd4dc);border-radius:8px;padding:8px 10px;display:grid;gap:4px}.pw-card b{font-size:13px}.pw-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:8px}.pw-mono{font-family:var(--mono,monospace);font-size:12px}.pw-pre{white-space:pre-wrap;font-family:var(--mono,monospace);font-size:12px;max-height:48vh;overflow:auto;border:1px solid var(--border,#cfd4dc);border-radius:6px;padding:6px}.pw-tree{font-family:var(--mono,monospace);font-size:12px;line-height:1.6}.pw-b a[data-goto]{cursor:pointer;color:var(--accent,#2f5bea);text-decoration:underline}.pw-b input[type=text],.pw-b select,.pw-b textarea{padding:3px 6px}';
  let cssOn = false;
  PW.css = () => { if (cssOn || typeof document === 'undefined') return; cssOn = true; const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st); };
  PW.feature = (f) => PW.features.push(f);
  PW.render = () => { try { K.shell.render(); } catch (e) { /* ignore */ } };

  /* ---------- the change watcher ---------- */
  const shadow = {};
  const timers = {};
  PW.snap = (s) => { shadow[s.id] = { cells: Object.assign({}, s.cells), fmt: Object.assign({}, s.fmt || {}) }; };
  PW.ensure = (id) => { const s = PW.sheet(id); if (s && !shadow[id]) PW.snap(s); return s; };
  const diff = (a, b) => { const out = []; const keys = new Set(Object.keys(a).concat(Object.keys(b))); keys.forEach((k) => { if ((a[k] === undefined ? '' : a[k]) !== (b[k] === undefined ? '' : b[k])) out.push({ a: k, f: a[k], v: b[k] }); }); return out; };
  PW.diff = diff;

  /* store history entries inside the sheet (not undoable, not shown as an edit) */
  const HIST_MAX = 6000;
  PW.logHist = (sid, entries, note) => {
    const s = PW.sheet(sid); if (!s || !entries.length) return;
    const by = PW.author(), t = Date.now();
    const add = entries.map((e) => { const o = { t, a: e.a, f: e.f === undefined ? '' : e.f, v: e.v === undefined ? '' : e.v, by }; if (note || e.n) o.n = note || e.n; return o; });
    let hist = (s.hist || []).concat(add);
    if (hist.length > HIST_MAX) hist = hist.slice(hist.length - HIST_MAX);
    K.db._suppress = (K.db._suppress || 0) + 1;
    try { K.db.update('sheets', sid, { hist }, { touch: false, silent: true }); } finally { K.db._suppress--; }
  };
  /* write cells (and keep the watcher in step so this write is not treated as a user edit) */
  PW.write = (sid, patch, label, o) => {
    o = o || {};
    const s = PW.sheet(sid); if (!s) return false;
    PW.ensure(sid);
    const cells = Object.assign({}, s.cells), ch = [];
    Object.keys(patch).forEach((a) => { const v = patch[a]; const old = cells[a]; if (v === '' || v == null) { if (old !== undefined) { delete cells[a]; ch.push({ a, f: old, v: '' }); } } else if (String(old) !== String(v)) { cells[a] = typeof v === 'number' ? String(v) : v; ch.push({ a, f: old, v }); } });
    if (!ch.length && !o.fmt) return false;
    const upd = { cells };
    if (o.fmt) { const fmt = Object.assign({}, s.fmt || {}); Object.keys(o.fmt).forEach((a) => { if (o.fmt[a] === null) delete fmt[a]; else fmt[a] = o.fmt[a]; }); upd.fmt = fmt; }
    if (o.extra) Object.assign(upd, o.extra);
    shadow[sid] = { cells: Object.assign({}, cells), fmt: Object.assign({}, upd.fmt || s.fmt || {}) };
    K.db.update('sheets', sid, upd, { silent: true, label: label || 'Power tool' });
    if (!o.noLog) PW.logHist(sid, ch, o.note || label);
    if (!o.noRender) setTimeout(PW.render, 0);
    return ch.length || true;
  };
  PW.patchSheet = (sid, patch, label) => { K.db.update('sheets', sid, patch, { silent: true, label: label || 'Power tool' }); };

  const process = (sid, loggingOnly) => {
    const s = PW.sheet(sid); if (!s) { delete shadow[sid]; return; }
    const sh = shadow[sid];
    if (!sh) { PW.snap(s); return; }
    const ch = diff(sh.cells, s.cells);
    if (!ch.length) { sh.fmt = Object.assign({}, s.fmt || {}); PW.after(sid); return; }
    const W = Object.assign({}, s.cells), writes = {}, msgs = [], rejected = new Set();
    const w = {
      W, s, sid, ch,
      set: (a, v, note) => { if (v === '' || v == null) delete W[a]; else W[a] = v; writes[a] = { v: v == null ? '' : v, n: note }; },
      reject: (a, msg) => { const e = ch.find((x) => x.a === a); const back = e ? e.f : undefined; if (back === undefined) delete W[a]; else W[a] = back; writes[a] = { v: back === undefined ? '' : back, n: 'blocked' }; rejected.add(a); if (msg && !msgs.includes(msg)) msgs.push(msg); }
    };
    if (!loggingOnly) PW.hooks.forEach((h) => { try { h(w); } catch (e) { console.warn('power hook', e); } });
    const keep = ch.filter((e) => !rejected.has(e.a));
    /* what the user did (kept) + what the hooks changed on top */
    const extra = [];
    Object.keys(writes).forEach((a) => { if (rejected.has(a)) return; const e = keep.find((x) => x.a === a); if (e) { if (String(e.v) !== String(writes[a].v)) { e.n = writes[a].n; e.v = writes[a].v; } } else { const old = s.cells[a]; if (String(old === undefined ? '' : old) !== String(writes[a].v)) extra.push({ a, f: old, v: writes[a].v, n: writes[a].n || 'rule' }); } });
    const need = Object.keys(writes).some((a) => String(s.cells[a] === undefined ? '' : s.cells[a]) !== String(W[a] === undefined ? '' : W[a]));
    if (need) {
      const cells = {}; Object.keys(W).forEach((a) => { if (W[a] !== '' && W[a] != null) cells[a] = W[a]; });
      shadow[sid] = { cells: Object.assign({}, cells), fmt: Object.assign({}, s.fmt || {}) };
      K.db.update('sheets', sid, { cells }, { silent: true, label: 'Power rule' });
    } else shadow[sid] = { cells: Object.assign({}, s.cells), fmt: Object.assign({}, s.fmt || {}) };
    PW.logHist(sid, keep.concat(extra), loggingOnly ? 'undo/redo' : '');
    if (msgs.length) UI.toast(msgs.slice(0, 2).join(' · ') + (msgs.length > 2 ? ' (+' + (msgs.length - 2) + ' more)' : ''), { error: true });
    if (need) setTimeout(PW.render, 0);
    PW.after(sid);
  };
  PW.after = (sid) => { PW.afters.forEach((f) => { try { f(sid); } catch (e) { console.warn('power after', e); } }); };
  const queue = (sid, loggingOnly) => { clearTimeout(timers[sid]); timers[sid] = setTimeout(() => { try { process(sid, loggingOnly); } catch (e) { console.warn(e); } }, 0); };
  K.db.on((ev) => {
    if (!ev) return;
    if (ev.type === 'update' && ev.col === 'sheets') queue(ev.id);
    else if (ev.type === 'create' && ev.col === 'sheets') { const s = PW.sheet(ev.id); if (s) PW.snap(s); }
    else if (ev.type === 'history' && (ev.cols || []).includes('sheets')) K.db.all('sheets').forEach((s) => { if (shadow[s.id]) queue(s.id, true); });
    else if (ev.type === 'reload') Object.keys(shadow).forEach((k) => delete shadow[k]);
  });

  /* ---------- 1 + 16. History ---------- */
  PW.cellsAt = (s, t) => { const cells = Object.assign({}, s.cells); const h = s.hist || []; for (let i = h.length - 1; i >= 0; i--) { if (h[i].t <= t) break; if (h[i].f === '' || h[i].f === undefined) delete cells[h[i].a]; else cells[h[i].a] = h[i].f; } return cells; };
  const histOf = (s, a) => (s.hist || []).filter((e) => e.a === a);
  const short = (v, n) => { v = String(v == null ? '' : v); return v.length > (n || 60) ? v.slice(0, n || 60) + '…' : v; };
  const histDialog = (mode) => {
    const sid = PW.sid(), s = PW.ensure(sid); if (!s) return UI.toast('Open a spreadsheet first', { error: true });
    const cur = PW.cur(), a0 = cur ? F.addr(cur.r, cur.c) : 'A1';
    const body = U.h('<div class="pw-b"></div>');
    let filt = { cell: mode === 'cell' ? a0 : '', range: '', user: '', since: 0, text: '' };
    const draw = () => {
      const S = PW.sheet(sid), all = (S.hist || []);
      let g = filt.cell ? PW.parseRange(filt.cell) : null;
      const rows = all.filter((e) => (!g || PW.inRange(g, ...(() => { const p = F.parseAddr(e.a); return p ? [p.r, p.c] : [-1, -1]; })())) && (!filt.user || e.by === filt.user) && e.t >= filt.since && (!filt.text || (String(e.f) + ' ' + String(e.v)).toLowerCase().includes(filt.text.toLowerCase()))).slice().reverse();
      const users = Array.from(new Set(all.map((e) => e.by)));
      const SINCE = [[0, 'All time'], [Date.now() - 3600e3, 'Last hour'], [Date.now() - 86400e3, 'Last 24 hours'], [Date.now() - 7 * 86400e3, 'Last 7 days'], [Date.now() - 30 * 86400e3, 'Last 30 days']];
      body.innerHTML = '<div class="pw-row"><label>Cell or range <input type="text" data-f="cell" value="' + esc(filt.cell) + '" size="10" placeholder="all cells"></label><label>Who <select data-f="user"><option value="">Anyone</option>' + users.map((u) => '<option' + (u === filt.user ? ' selected' : '') + '>' + esc(u) + '</option>').join('') + '</select></label><label>When <select data-f="since">' + SINCE.map((x, i) => '<option value="' + i + '"' + (filt.sinceIdx === i ? ' selected' : '') + '>' + x[1] + '</option>').join('') + '</select></label><label>Contains <input type="text" data-f="text" value="' + esc(filt.text) + '" size="12"></label></div>' +
        '<div class="muted">' + rows.length + ' of ' + all.length + ' recorded changes (history keeps the latest ' + HIST_MAX + ', saved with the sheet, so it survives closing and restarting). It records changes made from now on.</div>' +
        '<div style="max-height:42vh;overflow:auto">' + PW.table(['When', 'Who', 'Cell', 'Was', 'Became', ''], rows.slice(0, 300).map((e) => [PW.when(e.t), e.by + (e.n ? ' (' + e.n + ')' : ''), { html: '<a data-goto="' + e.a + '">' + e.a + '</a>' }, { html: '<span class="pw-mono">' + esc(short(e.f)) + '</span>' }, { html: '<span class="pw-mono">' + esc(short(e.v)) + '</span>' }, { html: '<button class="btn small" data-revert="' + e.t + '|' + e.a + '">Put back “was”</button>' }])) + '</div>' +
        '<div class="pw-row"><b>Go back in time:</b><input type="datetime-local" data-when><button class="btn small" data-act="preview">Preview</button><button class="btn small" data-act="restore">Restore the sheet to then</button></div><div data-pv class="muted"></div>';
      body.querySelectorAll('[data-f]').forEach((el) => { el.value = el.dataset.f === 'since' ? String(filt.sinceIdx || 0) : el.value; });
    };
    body.addEventListener('change', (e) => { const f = e.target.dataset.f; if (!f) return; if (f === 'since') { const i = +e.target.value; filt.sinceIdx = i; filt.since = i === 0 ? 0 : [0, 3600e3, 86400e3, 7 * 86400e3, 30 * 86400e3][i] ? Date.now() - [0, 3600e3, 86400e3, 7 * 86400e3, 30 * 86400e3][i] : 0; } else filt[f] = e.target.value.trim(); draw(); });
    body.addEventListener('click', (e) => {
      const rv = e.target.closest('[data-revert]');
      if (rv) { const [t, a] = rv.dataset.revert.split('|'); const ent = (PW.sheet(sid).hist || []).find((x) => String(x.t) === t && x.a === a); if (!ent) return; PW.write(sid, { [a]: ent.f }, 'Put back one cell', { note: 'reverted' }); UI.toast(a + ' put back'); return draw(); }
      const act = e.target.dataset.act; if (!act) return;
      const dv = body.querySelector('[data-when]').value; if (!dv) return UI.toast('Pick a date and time first', { error: true });
      const t = new Date(dv).getTime(), S = PW.sheet(sid), then = PW.cellsAt(S, t), d = diff(S.cells, then);
      if (act === 'preview') { body.querySelector('[data-pv]').innerHTML = d.length ? d.length + ' cell' + (d.length === 1 ? '' : 's') + ' would change: ' + d.slice(0, 12).map((x) => x.a).join(', ') + (d.length > 12 ? '…' : '') : 'The sheet looked the same then (as far as the recorded history shows).'; return; }
      if (!d.length) return UI.toast('Nothing to restore');
      UI.confirm('Restore ' + d.length + ' cells to how they were on ' + PW.when(t) + '? You can undo with Ctrl+Z.').then((ok) => { if (!ok) return; const patch = {}; d.forEach((x) => { patch[x.a] = x.v === undefined ? '' : x.v; }); PW.write(sid, patch, 'Restore sheet to ' + PW.when(t), { note: 'restored' }); UI.toast('Restored'); draw(); });
    });
    filt.sinceIdx = 0; draw();
    PW.dlg(mode === 'cell' ? 'History of ' + a0 : 'Sheet history and time machine', body, [{ label: 'Close', primary: true }]);
  };
  PW.feature({ n: 1, group: 'Formulas and logic', title: 'Formula diff and history per cell', desc: 'See what a cell held before, who changed it and when, and put one cell back without touching the rest.', open: () => histDialog('cell') });
  PW.feature({ n: 16, group: 'Usability and safety', title: 'Permanent sheet history and time machine', desc: 'A browsable edit log that is saved with the sheet. Preview and restore the whole sheet to any moment.', open: () => histDialog('sheet') });

  /* ---------- 6. Relational keys ---------- */
  const relOf = (s) => (s.rel && s.rel.tables) || [];
  const ncell = (W, a) => { const v = W[a]; return v == null ? '' : String(PW.text(v)).trim(); };
  const tinfo = (T, W) => {
    const g = PW.parseRange(T.range); if (!g) return null;
    const cols = {}; for (let c = g.c0; c <= g.c1; c++) { const h = ncell(W, F.addr(g.r0, c)); if (h) cols[h.toLowerCase()] = c; }
    let r1 = g.r1;
    if (T.grow !== false) { let last = g.r0; for (let r = g.r0 + 1; r < 5000; r++) { let any = false; for (let c = g.c0; c <= g.c1 && !any; c++) if (ncell(W, F.addr(r, c)) !== '') any = true; if (any) last = r; else if (r > g.r1) break; } r1 = Math.max(g.r1, last); }
    return { g: { r0: g.r0, c0: g.c0, r1, c1: g.c1 }, cols, col: (n) => cols[String(n).toLowerCase()] };
  };
  PW.relCheck = (s, W) => {
    W = W || s.cells; const out = [], tabs = relOf(s), I = {}; tabs.forEach((T) => { I[T.name] = tinfo(T, W); });
    tabs.forEach((T) => {
      const ti = I[T.name]; if (!ti) { out.push({ t: T.name, msg: 'Range ' + T.range + ' is not valid' }); return; }
      const colsOf = (names) => (names || []).map((n) => ({ n, c: ti.col(n) }));
      const keys = {};
      for (let r = ti.g.r0 + 1; r <= ti.g.r1; r++) {
        const rowBlank = (() => { for (let c = ti.g.c0; c <= ti.g.c1; c++) if (ncell(W, F.addr(r, c)) !== '') return false; return true; })(); if (rowBlank) continue;
        [].concat(T.pk && T.pk.length ? [{ n: T.pk.join('+'), cs: colsOf(T.pk), kind: 'Primary key' }] : [], (T.unique || []).map((n) => ({ n, cs: colsOf([n]), kind: 'Unique' }))).forEach((k) => {
          if (k.cs.some((x) => x.c === undefined)) { if (r === ti.g.r0 + 1) out.push({ t: T.name, msg: k.kind + ' column “' + k.n + '” is not in the header row' }); return; }
          const val = k.cs.map((x) => ncell(W, F.addr(r, x.c))).join('\u0001');
          if (val.replace(/\u0001/g, '') === '') { out.push({ t: T.name, a: F.addr(r, k.cs[0].c), msg: k.kind + ' “' + k.n + '” is empty in row ' + (r + 1) }); return; }
          const id = k.kind + k.n; keys[id] = keys[id] || {};
          if (keys[id][val] !== undefined) out.push({ t: T.name, a: F.addr(r, k.cs[0].c), msg: k.kind + ' “' + k.n + '” repeats ' + val.replace(/\u0001/g, ' / ') + ' (rows ' + (keys[id][val] + 1) + ' and ' + (r + 1) + ')' }); else keys[id][val] = r;
        });
        (T.notnull || []).forEach((n) => { const c = ti.col(n); if (c !== undefined && ncell(W, F.addr(r, c)) === '') out.push({ t: T.name, a: F.addr(r, c), msg: '“' + n + '” must not be empty (row ' + (r + 1) + ')' }); });
        (T.fks || []).forEach((fk) => {
          const c = ti.col(fk.col), RT = tabs.find((x) => x.name === fk.ref), ri = RT && I[RT.name], rc = ri && ri.col(fk.refCol);
          if (c === undefined || rc === undefined) { if (r === ti.g.r0 + 1) out.push({ t: T.name, msg: 'Foreign key ' + fk.col + ' → ' + fk.ref + '.' + fk.refCol + ' cannot be resolved' }); return; }
          const v = ncell(W, F.addr(r, c)); if (v === '') return;
          if (!fk.set) { fk.set = null; }
          let found = false; for (let rr = ri.g.r0 + 1; rr <= ri.g.r1 && !found; rr++) if (ncell(W, F.addr(rr, rc)) === v) found = true;
          if (!found) out.push({ t: T.name, a: F.addr(r, c), msg: fk.col + ' = “' + v + '” does not exist in ' + fk.ref + '.' + fk.refCol });
        });
      }
    });
    tabs.forEach((T) => (T.fks || []).forEach((fk) => { delete fk.set; }));
    return out;
  };
  PW.hooks.push((w) => {
    const tabs = relOf(w.s); if (!tabs.length) return;
    const before = Object.assign({}, w.s.cells); w.ch.forEach((e) => { before[e.a] = e.f; if (e.f === undefined) delete before[e.a]; });
    const I = () => { const m = {}; tabs.forEach((T) => { m[T.name] = tinfo(T, w.W); }); return m; };
    const info = I();
    const where = (a) => { const p = F.parseAddr(a); if (!p) return null; for (const T of tabs) { const ti = info[T.name]; if (ti && p.r > ti.g.r0 && PW.inRange(ti.g, p.r, p.c)) return { T, ti, r: p.r, c: p.c, name: Object.keys(ti.cols).find((k) => ti.cols[k] === p.c) }; } return null; };
    const rowEmpty = (ti, r) => { for (let c = ti.g.c0; c <= ti.g.c1; c++) if (ncell(w.W, F.addr(r, c)) !== '') return false; return true; };
    const revertRow = (ti, r, msg) => { w.ch.forEach((e) => { const p = F.parseAddr(e.a); if (p && p.r === r && PW.inRange(ti.g, p.r, p.c)) w.reject(e.a, msg); }); };
    w.ch.slice().forEach((e) => {
      const loc = where(e.a); if (!loc) return;
      if (!w.ch.includes(e) || (w.W[e.a] === (e.f === undefined ? undefined : e.f) && e.v !== e.f)) { /* already reverted */ }
      const { T, ti, r } = loc, nv = ncell(w.W, e.a), ov = String(e.f == null ? '' : PW.text(e.f)).trim();
      if (nv === ov) return;
      const deleting = rowEmpty(ti, r);
      /* references from other tables */
      tabs.forEach((CT) => (CT.fks || []).forEach((fk) => {
        if (fk.ref !== T.name || ti.col(fk.refCol) !== loc.c || ov === '') return;
        const ci = info[CT.name], fc = ci && ci.col(fk.col); if (fc === undefined) return;
        const kids = []; for (let rr = ci.g.r0 + 1; rr <= ci.g.r1; rr++) if (ncell(w.W, F.addr(rr, fc)) === ov) kids.push(rr);
        if (!kids.length) return;
        if (deleting) {
          const act = fk.onDelete || 'restrict';
          if (act === 'restrict') revertRow(ti, r, 'Cannot delete ' + ov + ': ' + kids.length + ' row(s) in ' + CT.name + ' still use it');
          else if (act === 'cascade') kids.forEach((rr) => { for (let c = ci.g.c0; c <= ci.g.c1; c++) w.set(F.addr(rr, c), '', 'cascade delete'); });
          else kids.forEach((rr) => w.set(F.addr(rr, fc), '', 'set empty'));
        } else {
          const act = fk.onUpdate || 'cascade';
          if (act === 'restrict') w.reject(e.a, 'Cannot change ' + ov + ': ' + kids.length + ' row(s) in ' + CT.name + ' use it');
          else kids.forEach((rr) => w.set(F.addr(rr, fc), nv, 'cascade update'));
        }
      }));
      if (deleting || !w.ch.includes(e)) return;
      if (w.W[e.a] !== e.v && !(w.W[e.a] === undefined && (e.v === '' || e.v === undefined))) return;
      const nm = loc.name || '', isPk = (T.pk || []).map((x) => x.toLowerCase()).includes(nm), isUq = (T.unique || []).map((x) => x.toLowerCase()).includes(nm), isNn = (T.notnull || []).map((x) => x.toLowerCase()).includes(nm);
      if ((isPk || isNn) && nv === '') return w.reject(e.a, nm + ' in ' + T.name + ' cannot be empty');
      if ((isUq || (isPk && (T.pk || []).length === 1)) && nv !== '') {
        for (let rr = ti.g.r0 + 1; rr <= ti.g.r1; rr++) if (rr !== r && ncell(w.W, F.addr(rr, loc.c)) === nv) return w.reject(e.a, nm + ' “' + nv + '” already exists in ' + T.name);
      }
      (T.fks || []).forEach((fk) => {
        if (fk.col.toLowerCase() !== nm || nv === '') return;
        const RT = tabs.find((x) => x.name === fk.ref), ri = RT && info[RT.name], rc = ri && ri.col(fk.refCol); if (rc === undefined) return;
        for (let rr = ri.g.r0 + 1; rr <= ri.g.r1; rr++) if (ncell(w.W, F.addr(rr, rc)) === nv) return;
        w.reject(e.a, nm + ' “' + nv + '” does not exist in ' + fk.ref + '.' + fk.refCol);
      });
    });
  });
  const relDialog = () => {
    const sid = PW.sid(), s = PW.ensure(sid); if (!s) return UI.toast('Open a spreadsheet first', { error: true });
    const body = U.h('<div class="pw-b"></div>');
    const draw = () => {
      const S = PW.sheet(sid), tabs = relOf(S), viol = PW.relCheck(S);
      body.innerHTML = '<p class="muted">Declare a range with a header row as a table, name its key columns and link columns with foreign keys. From then on, edits that break a rule are blocked and put back, and changing or deleting a key can cascade to the tables that use it. Rules apply to changes made in this app.</p>' +
        (tabs.length ? PW.table(['Table', 'Range', 'Primary key', 'Unique', 'Required', 'Foreign keys', ''], tabs.map((T, i) => [T.name, T.range, (T.pk || []).join(', '), (T.unique || []).join(', '), (T.notnull || []).join(', '), (T.fks || []).map((f) => f.col + ' → ' + f.ref + '.' + f.refCol + ' (update ' + (f.onUpdate || 'cascade') + ', delete ' + (f.onDelete || 'restrict') + ')').join('; '), { html: '<button class="btn small" data-act="edit" data-i="' + i + '">Edit</button> <button class="btn small" data-act="del" data-i="' + i + '">Remove</button>' }])) : '<p class="muted">No tables declared yet.</p>') +
        '<div class="pw-row"><button class="btn small" data-act="add">Declare a table…</button><button class="btn small" data-act="fk">Add a foreign key…</button></div><h4>Check of the current data</h4>' +
        (viol.length ? PW.table(['Table', 'Cell', 'Problem'], viol.slice(0, 200).map((v) => [v.t, v.a ? { html: '<a data-goto="' + v.a + '">' + v.a + '</a>' } : '', v.msg])) + (viol.length > 200 ? '<p class="muted">First 200 of ' + viol.length + '.</p>' : '') : '<p class="pw-ok">No rule is broken.</p>');
    };
    body.addEventListener('click', async (e) => {
      const act = e.target.dataset.act; if (!act) return;
      const S = PW.sheet(sid), rel = Object.assign({ tables: [] }, S.rel), tabs = rel.tables.slice(), i = +e.target.dataset.i;
      const save = () => { PW.patchSheet(sid, { rel: { tables: tabs } }, 'Tables and keys'); draw(); };
      if (act === 'del') { tabs.splice(i, 1); return save(); }
      if (act === 'add' || act === 'edit') {
        const T = act === 'edit' ? tabs[i] : { name: 'Table' + (tabs.length + 1), range: '', pk: [], unique: [], notnull: [], fks: [] }, sel = PW.sel();
        const v = await PW.ask(act === 'edit' ? 'Edit table' : 'Declare a table', [PW.fld.text('name', 'Table name', T.name), PW.fld.text('range', 'Range with a header row (e.g. A1:D50)', T.range || (sel && (sel.r1 > sel.r0 || sel.c1 > sel.c0) ? PW.rangeText(sel) : '')), PW.fld.text('pk', 'Primary key column(s) (header names, comma separated)', (T.pk || []).join(', ')), PW.fld.text('unique', 'Unique columns', (T.unique || []).join(', ')), PW.fld.text('notnull', 'Required (never empty) columns', (T.notnull || []).join(', ')), PW.fld.chk('grow', 'The table grows downward as rows are added', T.grow !== false)]);
        if (!v) return; if (!PW.parseRange(v.range)) return UI.toast('That range is not valid', { error: true });
        const lst = (x) => String(x || '').split(',').map((q) => q.trim()).filter(Boolean);
        const nt = Object.assign(T, { name: v.name.trim() || T.name, range: v.range.toUpperCase().replace(/\s/g, ''), pk: lst(v.pk), unique: lst(v.unique), notnull: lst(v.notnull), grow: v.grow }); if (act === 'add') tabs.push(nt); return save();
      }
      if (act === 'fk') {
        if (tabs.length < 1) return UI.toast('Declare a table first', { error: true });
        const names = tabs.map((t) => t.name);
        const v = await PW.ask('Add a foreign key', [PW.fld.sel('t', 'In table', names), PW.fld.text('col', 'Column that holds the key'), PW.fld.sel('ref', 'Refers to table', names, names[names.length - 1]), PW.fld.text('refCol', 'Column it refers to'), PW.fld.sel('upd', 'When the referred value changes', PW.opt([['cascade', 'Change it here too'], ['restrict', 'Block the change']])), PW.fld.sel('del', 'When the referred row is deleted', PW.opt([['restrict', 'Block the delete'], ['cascade', 'Delete the rows here too'], ['null', 'Empty the key here']]))]);
        if (!v || !v.col.trim() || !v.refCol.trim()) return; const T = tabs.find((t) => t.name === v.t); T.fks = (T.fks || []).concat([{ col: v.col.trim(), ref: v.ref, refCol: v.refCol.trim(), onUpdate: v.upd, onDelete: v.del }]); return save();
      }
    });
    draw(); PW.dlg('Tables, keys and relations', body, [{ label: 'Close', primary: true }]);
  };
  PW.feature({ n: 6, group: 'Data and structure', title: 'Relational tables with enforced keys', desc: 'Primary keys, unique and required columns and foreign keys with cascade or block rules, plus a check of the existing data.', open: relDialog });

  /* ---------- 9. column schema (import types are in power-data.js) ---------- */
  const NUMLIKE = /^[-+]?(\d+\.?\d*|\.\d+)([eE][-+]?\d+)?$/;
  PW.validType = (type, raw, opt) => {
    const v = String(PW.text(raw) == null ? '' : PW.text(raw)).trim(); if (v === '') return true;
    if (typeof raw === 'string' && raw[0] === '=') return type === 'number' || type === 'integer' || type === 'text' || type === 'any' || true;
    switch (type) {
      case 'number': return NUMLIKE.test(v.replace(/,/g, ''));
      case 'integer': return /^[-+]?\d+$/.test(v.replace(/,/g, ''));
      case 'date': return /^\d{4}-\d{2}-\d{2}$/.test(v) && !isNaN(Date.parse(v));
      case 'boolean': return /^(true|false|yes|no|1|0)$/i.test(v);
      case 'choice': return (opt || '').split(';').map((x) => x.trim().toLowerCase()).includes(v.toLowerCase());
      case 'pattern': try { return new RegExp(opt || '.*').test(v); } catch (e) { return true; }
      default: return true;
    }
  };
  PW.hooks.push((w) => {
    const sc = w.s.schema; if (!sc || !sc.cols) return;
    w.ch.slice().forEach((e) => {
      const p = F.parseAddr(e.a); if (!p) return; const col = F.colName(p.c), d = sc.cols[col]; if (!d || p.r < (sc.start || 1)) return;
      const raw = w.W[e.a]; if (raw === undefined || raw === '') { if (d.req) w.reject(e.a, col + ' is required (column “' + (d.name || col) + '”)'); return; }
      if ((d.type === 'text' || d.type === 'id') && typeof raw === 'string' && NUMLIKE.test(raw.trim()) && raw.charCodeAt(0) !== 39) { w.set(e.a, "'" + raw, 'kept as text'); return; }
      if (!PW.validType(d.type, raw, d.opt)) w.reject(e.a, 'Column ' + col + ' (' + (d.name || col) + ') holds ' + d.type + (d.type === 'choice' ? ' (' + d.opt + ')' : '') + ': “' + short(raw, 24) + '” was not accepted');
    });
  });

  /* ---------- 19. permissions (in-app) ---------- */
  const hashPw = async (salt, pw) => { try { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(salt + '|' + pw)); return Array.from(new Uint8Array(b)).map((x) => x.toString(16).padStart(2, '0')).join(''); } catch (e) { return salt + ':' + pw; } };
  PW.activeUser = (sid) => { const s = PW.sheet(sid); const p = s && s.perm; if (!p || !p.enabled) return null; const n = lsGet('user.' + sid, null); return (p.users || []).find((u) => u.name === n) || { name: '(not signed in)', guest: true }; };
  PW.hooks.push((w) => {
    const p = w.s.perm; if (!p || !p.enabled) return;
    const u = PW.activeUser(w.sid); if (u && u.admin) return;
    w.ch.slice().forEach((e) => { const pt = F.parseAddr(e.a); if (!pt) return; for (const r of p.rules || []) { const g = PW.parseRange(r.range); if (!g || !PW.inRange(g, pt.r, pt.c)) continue; const ok = r.edit && r.edit.length ? r.edit.includes(u.name) : true; if (!ok) return w.reject(e.a, e.a + ' is locked (' + r.range + ' can be edited by ' + r.edit.join(', ') + '). You are ' + u.name); } });
  });
  const permDialog = () => {
    const sid = PW.sid(), s = PW.ensure(sid); if (!s) return UI.toast('Open a spreadsheet first', { error: true });
    const body = U.h('<div class="pw-b"></div>');
    const draw = () => {
      const S = PW.sheet(sid), p = S.perm || { enabled: false, users: [], rules: [] }, me = PW.activeUser(sid);
      body.innerHTML = '<p class="pw-warn"><b>Read this first.</b> GSD has no server, so this is not security. The rules stop edits made in this app on this device and are meant to prevent accidents and to document who may change what. Anyone who can open the browser tools or has a backup file can bypass them. They also do not hide data.</p>' +
        '<div class="pw-row"><label><input type="checkbox" data-act="toggle"' + (p.enabled ? ' checked' : '') + '> Enforce permissions on this sheet</label>' + (p.enabled ? '<span>You are: <b>' + esc(me ? me.name : '') + '</b></span><button class="btn small" data-act="signin">Switch user…</button>' : '') + '</div>' +
        '<h4>People</h4>' + (p.users && p.users.length ? PW.table(['Name', 'Admin', 'Passphrase', ''], p.users.map((u, i) => [u.name, u.admin ? 'Yes' : '', u.hash ? 'Set' : 'None', { html: '<button class="btn small" data-act="deluser" data-i="' + i + '">Remove</button>' }])) : '<p class="muted">No people yet.</p>') + '<button class="btn small" data-act="adduser">Add a person…</button>' +
        '<h4>Protected ranges</h4>' + (p.rules && p.rules.length ? PW.table(['Range', 'Can edit', ''], p.rules.map((r, i) => [r.range, (r.edit || []).join(', ') || 'anyone', { html: '<button class="btn small" data-act="delrule" data-i="' + i + '">Remove</button>' }])) : '<p class="muted">No protected ranges. A range with a list of editors can be changed only by those people (and admins).</p>') + '<button class="btn small" data-act="addrule">Protect a range…</button>';
    };
    body.addEventListener('click', async (e) => {
      const act = e.target.dataset.act; if (!act) return;
      const S = PW.sheet(sid), p = JSON.parse(JSON.stringify(S.perm || { enabled: false, users: [], rules: [] })), me = PW.activeUser(sid), i = +e.target.dataset.i;
      const need = () => { if (p.enabled && !(me && me.admin)) { UI.toast('Only an admin can change the permissions', { error: true }); return false; } return true; };
      const save = () => { PW.patchSheet(sid, { perm: p }, 'Permissions'); draw(); };
      if (act === 'toggle') { if (!need()) { e.target.checked = p.enabled; return; } if (!p.enabled && !p.users.some((u) => u.admin)) { const v = await PW.ask('Create the first admin', [PW.fld.text('n', 'Your name', lsGet('author', 'Me')), PW.fld.text('pw', 'Passphrase (optional)', '')]); if (!v) { e.target.checked = false; return; } const salt = U.uid(); p.users.push({ name: v.n.trim() || 'Admin', admin: true, salt, hash: v.pw ? await hashPw(salt, v.pw) : '' }); lsSet('user.' + sid, p.users[p.users.length - 1].name); } p.enabled = !p.enabled; return save(); }
      if (act === 'signin') { const v = await PW.ask('Switch user', [PW.fld.sel('n', 'User', p.users.map((u) => u.name)), PW.fld.text('pw', 'Passphrase (if the person has one)', '')]); if (!v) return; const u = p.users.find((x) => x.name === v.n); if (u.hash && (await hashPw(u.salt, v.pw)) !== u.hash) return UI.toast('Wrong passphrase', { error: true }); lsSet('user.' + sid, u.name); return draw(); }
      if (!need()) return;
      if (act === 'adduser') { const v = await PW.ask('Add a person', [PW.fld.text('n', 'Name'), PW.fld.chk('admin', 'Admin (may edit everything and the rules)', false), PW.fld.text('pw', 'Passphrase (optional)', '')]); if (!v || !v.n.trim()) return; const salt = U.uid(); p.users.push({ name: v.n.trim(), admin: v.admin, salt, hash: v.pw ? await hashPw(salt, v.pw) : '' }); return save(); }
      if (act === 'deluser') { p.users.splice(i, 1); return save(); }
      if (act === 'addrule') { const sel = PW.sel(); const v = await PW.ask('Protect a range', [PW.fld.text('r', 'Range', sel ? PW.rangeText(sel) : ''), PW.fld.text('who', 'People who can edit it (comma separated; admins always can)', '')]); if (!v || !PW.parseRange(v.r)) return UI.toast('That range is not valid', { error: true }); p.rules.push({ range: v.r.toUpperCase().replace(/\s/g, ''), edit: v.who.split(',').map((x) => x.trim()).filter(Boolean) }); return save(); }
      if (act === 'delrule') { p.rules.splice(i, 1); return save(); }
    });
    draw(); PW.dlg('Cell-level permissions (in this app)', body, [{ label: 'Close', primary: true }]);
  };
  PW.feature({ n: 19, group: 'Usability and safety', title: 'Cell-level permissions (in-app)', desc: 'Name people, protect ranges so only chosen people can edit them. Enforced inside GSD on this device only, not a security boundary.', open: permDialog });

  /* ---------- 5. sheet tests ---------- */
  const KINDS = [['eq', 'Two values are equal'], ['noblank', 'A range has no blanks'], ['unique', 'A range has no duplicates'], ['numeric', 'A range holds only numbers'], ['noerror', 'A range has no errors'], ['between', 'Numbers in a range are between two values'], ['count', 'A range has exactly N filled cells'], ['sorted', 'A column is sorted ascending'], ['formula', 'A formula is TRUE']];
  PW.runTests = (s) => {
    const cells = Object.assign({}, s.cells), ev = F.evaluator(cells), res = [];
    const exprVal = (txt) => { const k = 'ZZZ4999'; const e2 = F.evaluator(Object.assign({}, cells, { [k]: '=' + String(txt).replace(/^=/, '') })); return e2.get(k); };
    const rangeVals = (txt) => { const g = PW.parseRange(txt); if (!g) throw new Error('Range “' + txt + '” is not valid'); const o = []; for (let r = g.r0; r <= g.r1; r++) for (let c = g.c0; c <= g.c1; c++) o.push({ a: F.addr(r, c), v: ev.get(F.addr(r, c)) }); return o; };
    (s.tests || []).forEach((t) => {
      let ok = false, msg = '';
      try {
        if (t.kind === 'eq') { const a = exprVal(t.a), b = exprVal(t.b), tol = parseFloat(t.tol) || 0; if (a instanceof F.Err || b instanceof F.Err) { msg = 'An expression is an error: ' + PW.fmtVal(a instanceof F.Err ? a : b); } else { ok = typeof a === 'number' && typeof b === 'number' ? Math.abs(a - b) <= tol + 1e-9 : String(a) === String(b); msg = PW.fmtVal(a) + ' vs ' + PW.fmtVal(b); } }
        else if (t.kind === 'formula') { const v = exprVal(t.a); ok = v === true || (typeof v === 'number' && v !== 0); msg = 'Result: ' + PW.fmtVal(v); }
        else {
          const vs = rangeVals(t.a);
          if (t.kind === 'noblank') { const bad = vs.filter((x) => x.v === '' || x.v == null); ok = !bad.length; msg = ok ? 'No blanks' : bad.length + ' blank: ' + bad.slice(0, 5).map((x) => x.a).join(', '); }
          else if (t.kind === 'unique') { const seen = {}; const bad = []; vs.forEach((x) => { if (x.v === '') return; const k = String(x.v).toLowerCase(); if (seen[k]) bad.push(x.a); else seen[k] = 1; }); ok = !bad.length; msg = ok ? 'All different' : 'Repeats at ' + bad.slice(0, 5).join(', '); }
          else if (t.kind === 'numeric') { const bad = vs.filter((x) => x.v !== '' && typeof x.v !== 'number'); ok = !bad.length; msg = ok ? 'All numbers' : 'Not numbers: ' + bad.slice(0, 5).map((x) => x.a).join(', '); }
          else if (t.kind === 'noerror') { const bad = vs.filter((x) => x.v instanceof F.Err); ok = !bad.length; msg = ok ? 'No errors' : bad.length + ' errors: ' + bad.slice(0, 5).map((x) => x.a + ' ' + x.v.code).join(', '); }
          else if (t.kind === 'between') { const lo = parseFloat(t.lo), hi = parseFloat(t.hi); const bad = vs.filter((x) => typeof x.v === 'number' && (x.v < lo || x.v > hi)); ok = !bad.length; msg = ok ? 'All within ' + lo + '–' + hi : 'Outside: ' + bad.slice(0, 5).map((x) => x.a + '=' + x.v).join(', '); }
          else if (t.kind === 'count') { const n = vs.filter((x) => x.v !== '' && x.v != null).length; ok = n === parseInt(t.n, 10); msg = n + ' filled, expected ' + t.n; }
          else if (t.kind === 'sorted') { const nv = vs.filter((x) => x.v !== ''); const bad = nv.findIndex((x, i) => i && (typeof x.v === 'number' && typeof nv[i - 1].v === 'number' ? x.v < nv[i - 1].v : String(x.v).toLowerCase() < String(nv[i - 1].v).toLowerCase())); ok = bad < 0; msg = ok ? 'In order' : 'Out of order at ' + nv[bad].a; }
        }
      } catch (e) { msg = e.message || String(e); }
      res.push({ t, ok, msg });
    });
    return res;
  };
  let lastTestKey = {};
  const badge = () => {
    const sid = PW.sid(), s = sid && PW.sheet(sid), el = document.querySelector('[data-pwtests]'); if (!el) return;
    const n = s && (s.tests || []).length; if (!n) { el.style.display = 'none'; return; }
    const r = PW.runTests(s), bad = r.filter((x) => !x.ok);
    el.style.display = ''; el.textContent = (bad.length ? '✖ ' + bad.length + ' failing' : '✔ ' + r.length + '/' + r.length); el.style.color = bad.length ? '#b91c1c' : '#15803d'; el.title = bad.length ? bad.map((x) => x.t.name + ': ' + x.msg).join('\n') : 'All sheet tests pass';
    const key = bad.map((x) => x.t.id).join(); if (bad.length && key !== lastTestKey[sid]) UI.toast('Sheet tests failing: ' + bad.slice(0, 2).map((x) => x.t.name).join(', ') + (bad.length > 2 ? '…' : ''), { error: true });
    lastTestKey[sid] = key;
  };
  PW.afters.push((sid) => { if (sid === PW.sid()) badge(); });
  const testDialog = () => {
    const sid = PW.sid(), s = PW.ensure(sid); if (!s) return UI.toast('Open a spreadsheet first', { error: true });
    const body = U.h('<div class="pw-b"></div>');
    const draw = () => {
      const S = PW.sheet(sid), r = PW.runTests(S);
      body.innerHTML = '<p class="muted">Tests run again after every change to this sheet. A badge by the Power button shows how many pass.</p>' + (r.length ? PW.table(['', 'Test', 'What it says', ''], r.map((x, i) => [{ html: '<span class="' + (x.ok ? 'pw-ok' : 'pw-bad') + '">' + (x.ok ? '✔ pass' : '✖ fail') + '</span>' }, x.t.name, x.msg, { html: '<button class="btn small" data-act="del" data-i="' + i + '">Remove</button>' }])) : '<p class="muted">No tests yet.</p>') + '<div class="pw-row"><button class="btn small" data-act="add">Add a test…</button><button class="btn small" data-act="suite">Add a starter set for this data…</button></div>';
      badge();
    };
    body.addEventListener('click', async (e) => {
      const act = e.target.dataset.act; if (!act) return;
      const S = PW.sheet(sid), tests = (S.tests || []).slice(), save = () => { PW.patchSheet(sid, { tests }, 'Sheet tests'); draw(); };
      if (act === 'del') { tests.splice(+e.target.dataset.i, 1); return save(); }
      if (act === 'suite') { const sel = PW.sel(), g = sel && (sel.r1 > sel.r0 || sel.c1 > sel.c0) ? sel : PW.used(S.cells); if (!g) return; for (let c = g.c0; c <= g.c1; c++) { const rr = PW.rangeText({ r0: g.r0 + 1, c0: c, r1: g.r1, c1: c }); const h = String(S.cells[F.addr(g.r0, c)] || F.colName(c)); tests.push({ id: U.uid(), name: h + ': no errors', kind: 'noerror', a: rr }); } return save(); }
      if (act === 'add') {
        const v = await PW.ask('Add a test', [PW.fld.sel('kind', 'Kind', PW.opt(KINDS)), PW.fld.text('name', 'Name'), PW.fld.text('a', 'Range, or first expression / formula (e.g. SUM(C2:C20))'), PW.fld.text('b', 'Second expression (for “equal”), e.g. D21'), PW.fld.text('tol', 'Allowed difference (for “equal”)', '0'), PW.fld.text('lo', 'Minimum (for “between”)'), PW.fld.text('hi', 'Maximum (for “between”)'), PW.fld.text('n', 'N (for “exactly N cells”)')]);
        if (!v || !v.a.trim()) return; tests.push({ id: U.uid(), name: v.name.trim() || (KINDS.find((k) => k[0] === v.kind) || [0, 'Test'])[1] + ' ' + v.a, kind: v.kind, a: v.a.trim(), b: v.b, tol: v.tol, lo: v.lo, hi: v.hi, n: v.n }); return save();
      }
    });
    draw(); PW.dlg('Sheet tests', body, [{ label: 'Close', primary: true }]);
  };
  PW.feature({ n: 5, group: 'Formulas and logic', title: 'Native unit tests for sheets', desc: 'Declare “this total equals that cell”, “no blanks here”, “values between 0 and 100”. A badge shows pass/fail and re-runs on every change.', open: testDialog });

  /* ---------- panel and toolbar ---------- */
  PW.openPanel = () => {
    const body = U.h('<div class="pw-b"><input type="text" data-q placeholder="Search the ' + PW.features.length + ' Power features" style="width:100%"><div data-list></div></div>');
    let api = null;
    const draw = () => {
      const q = body.querySelector('[data-q]').value.trim().toLowerCase(), groups = {};
      PW.features.slice().sort((a, b) => a.n - b.n).filter((f) => !q || (f.title + ' ' + f.desc + ' ' + f.group).toLowerCase().includes(q)).forEach((f) => { (groups[f.group] = groups[f.group] || []).push(f); });
      body.querySelector('[data-list]').innerHTML = Object.keys(groups).map((g) => '<h4 style="margin:10px 0 4px">' + esc(g) + '</h4><div class="pw-grid">' + groups[g].map((f) => '<div class="pw-card"><b>' + f.n + '. ' + esc(f.title) + '</b><span class="muted">' + esc(f.desc) + '</span><span><button class="btn small" data-n="' + f.n + '">Open</button></span></div>').join('') + '</div>').join('') || '<p class="muted">Nothing matches.</p>';
    };
    body.addEventListener('input', draw);
    body.addEventListener('click', (e) => { const b = e.target.closest('[data-n]'); if (!b) return; const f = PW.features.find((x) => x.n === +b.dataset.n); if (!f) return; if (api) api.close(); setTimeout(() => { try { const r = f.open(); if (r && r.catch) r.catch((er) => UI.toast(er.message, { error: true })); } catch (er) { console.error(er); UI.toast(er.message || String(er), { error: true }); } }, 30); });
    draw(); api = PW.dlg('Sheets Power', body, [{ label: 'Close', primary: true }]);
  };
  PW.inject = () => {
    const t = document.querySelector('.view-sheets .title-inp'), bar = t && t.closest('.toolbar'); if (!bar) return;
    const sid = PW.sid(); if (sid) PW.ensure(sid);
    if (bar.querySelector('[data-pwpower]')) { badge(); return; }
    const b = U.h('<button class="icon-btn" data-pwpower title="Sheets Power (' + PW.features.length + ' features)" style="font-weight:700;font-size:11px">PW</button>');
    b.onclick = () => PW.openPanel();
    const tb = U.h('<button class="icon-btn" data-pwtests style="display:none;font-size:11px;font-weight:600"></button>'); tb.onclick = () => { const f = PW.features.find((x) => x.n === 5); if (f) f.open(); };
    const anchor = bar.querySelector('[data-pivotplus]') || bar.querySelector('[data-pivot]');
    if (anchor && anchor.nextSibling) { bar.insertBefore(b, anchor.nextSibling); bar.insertBefore(tb, b.nextSibling); } else { bar.appendChild(b); bar.appendChild(tb); }
    badge();
  };
  if (typeof document !== 'undefined' && typeof MutationObserver !== 'undefined') {
    let q = false;
    const run = () => { if (!q) { q = true; (window.requestAnimationFrame || setTimeout)(() => { q = false; try { PW.inject(); } catch (e) { console.warn(e); } }); } };
    new MutationObserver(run).observe(document.getElementById('view') || document.body, { childList: true, subtree: true }); run();
  }
})();
