/* Workbooks: a spreadsheet with several tabs.
   Every tab is an ordinary 'sheets' record, so the grid, pivots and tools work on a tab exactly as on a spreadsheet.
   The first record is the spreadsheet itself (it owns the title, folder, tags, pin and links). Other tabs carry
   book: <that record's id>, tabName and tabPos, and are titled "Spreadsheet › Tab" so pickers can tell them apart. */
(function () {
  'use strict';
  const U = K.util, F = K.formula, DB = K.db;
  const B = (K.book = {});
  const SEP = ' › ';
  const BAD = /[[\]:*?/\\]/;
  const upd = DB.update, rm = DB.remove, dup = DB.duplicate;
  const get = (id) => DB.get('sheets', id);
  const quiet = { silent: true, touch: false };

  B.isTab = (rec) => !!(rec && rec.book && rec.book !== rec.id && get(rec.book));
  B.root = (x) => { const rec = typeof x === 'string' ? get(x) : x; return B.isTab(rec) ? get(rec.book) : rec; };
  B.name = (rec) => rec.tabName || 'Sheet1';
  B.tabs = (x) => {
    const r = B.root(x);
    if (!r) return [];
    return [r].concat(DB.all('sheets').filter((s) => s.book === r.id && s.id !== r.id))
      .sort((a, b) => (a.tabPos || 0) - (b.tabPos || 0) || a.created - b.created);
  };
  const children = (r) => DB.all('sheets').filter((s) => s.book === r.id && s.id !== r.id);
  B.updated = (r) => B.tabs(r).reduce((m, t) => Math.max(m, t.updated), r.updated);
  const titleFor = (rootTitle, tabName) => (rootTitle || 'Untitled spreadsheet') + SEP + tabName;

  /* ---------- names ---------- */
  /* returns why a name cannot be used, or '' */
  B.nameProblem = (x, name, exceptId) => {
    const n = String(name || '').trim();
    if (!n) return 'Give the tab a name';
    if (n.length > 31) return 'Tab names can be at most 31 characters';
    if (BAD.test(n) || n[0] === "'" || n[n.length - 1] === "'") return 'Tab names cannot contain [ ] : * ? / \\ or start or end with an apostrophe';
    if (B.tabs(x).some((t) => t.id !== exceptId && B.name(t).toLowerCase() === n.toLowerCase())) return 'There is already a tab called “' + n + '”';
    return '';
  };
  const unused = (wanted, taken) => {
    const base = String(wanted || '').replace(/[[\]:*?/\\]/g, ' ').replace(/^'+|'+$/g, '').trim().slice(0, 31) || 'Sheet';
    let n = base, i = 2;
    while (taken.has(n.toLowerCase())) { const suffix = ' (' + i++ + ')'; n = base.slice(0, 31 - suffix.length) + suffix; }
    taken.add(n.toLowerCase());
    return n;
  };
  const takenIn = (x) => new Set(B.tabs(x).map((t) => B.name(t).toLowerCase()));
  const nextName = (x) => { const taken = takenIn(x); let i = 1; while (taken.has('sheet' + i)) i++; return 'Sheet' + i; };

  /* ---------- following Sheet2!A1 from the formula engine ---------- */
  F.sheetHome = (cells) => {
    const hit = DB.all('sheets').find((s) => s.cells === cells);
    if (hit) return hit.id;
    const route = K.shell && K.shell.route;
    return route && route.app === 'sheets' ? route.id : null;
  };
  F.sheetResolver = (homeId, name) => {
    const home = homeId && get(homeId);
    if (!home) return null;
    const want = String(name).toLowerCase();
    const t = B.tabs(home).find((s) => B.name(s).toLowerCase() === want);
    return t ? { id: t.id, cells: t.cells || {} } : null;
  };
  /* SHEET() and SHEETS() know about tabs */
  const position = (ctx) => { const id = ctx.tabId(); const list = id ? B.tabs(id) : []; return { list, id }; };
  F.LAZY.SHEET = (a, ev, ctx) => { const p = position(ctx); const want = a[0] && a[0].sh !== undefined ? String(a[0].sh).toLowerCase() : null; const i = p.list.findIndex((t) => (want === null ? t.id === p.id : B.name(t).toLowerCase() === want)); return i < 0 ? 1 : i + 1; };
  F.LAZY.SHEETS = (a, ev, ctx) => (a[0] && a[0].k !== 'miss' ? 1 : position(ctx).list.length || 1);
  F.refreshFunctions();

  /* ---------- keeping formulas right when tabs change ---------- */
  const rewrite = (rec, fn) => {
    const cells = {};
    let changed = false;
    Object.entries(rec.cells || {}).forEach(([a, raw]) => { cells[a] = fn(raw); if (cells[a] !== raw) changed = true; });
    if (changed) upd('sheets', rec.id, { cells }, { silent: true });
  };
  /* which references inside this tab point at itself */
  B.selfRefs = (id) => { const rec = get(id); const me = rec ? B.name(rec).toLowerCase() : ''; return (sheet) => sheet === null || sheet.toLowerCase() === me; };
  /* rows or columns moved in tab `id`: fix the references other tabs hold into it */
  B.remapRefs = (id, fn) => {
    const me = get(id);
    if (!me) return;
    const name = B.name(me).toLowerCase();
    B.tabs(me).forEach((t) => { if (t.id !== id) rewrite(t, (raw) => F.remap(raw, fn, (sheet) => sheet !== null && sheet.toLowerCase() === name)); });
  };

  /* ---------- tab operations ---------- */
  B.add = (x, init) => {
    const r = B.root(x);
    const list = B.tabs(r);
    const name = nextName(r);
    const pos = list.reduce((m, t) => Math.max(m, t.tabPos || 0), 0) + 1;
    return DB.create('sheets', Object.assign({ cells: {}, fmt: {}, colW: {}, rows: K.pref('sheetsRows'), cols: K.pref('sheetsCols') }, init || {}, { title: titleFor(r.title, name), book: r.id, tabName: name, tabPos: pos }), { label: 'Add tab' });
  };
  B.rename = (id, wanted) => {
    const rec = get(id);
    if (!rec) return 'Tab not found';
    const name = String(wanted || '').trim();
    if (name === B.name(rec)) return '';
    const problem = B.nameProblem(rec, name, id);
    if (problem) return problem;
    const old = B.name(rec);
    DB.batch('Rename tab', () => {
      const patch = { tabName: name };
      if (B.isTab(rec)) patch.title = titleFor(B.root(rec).title, name);
      upd('sheets', id, patch, { silent: true });
      B.tabs(id).forEach((t) => rewrite(t, (raw) => F.renameSheet(raw, old, name)));
    });
    return '';
  };
  B.move = (id, dir) => {
    const list = B.tabs(id);
    const i = list.findIndex((t) => t.id === id), j = i + dir;
    if (i < 0 || j < 0 || j >= list.length) return;
    [list[i], list[j]] = [list[j], list[i]];
    DB.batch('Move tab', () => list.forEach((t, k) => upd('sheets', t.id, { tabPos: k }, quiet)));
  };
  const remapOwners = (sheetId, map) => {
    const rec = get(sheetId);
    if (!rec) return;
    const patch = {};
    if ((rec.pivots || []).some((p) => p.src && map[p.src.sheet])) patch.pivots = rec.pivots.map((p) => (p.src && map[p.src.sheet] ? Object.assign({}, p, { src: Object.assign({}, p.src, { sheet: map[p.src.sheet] }) }) : p));
    if ((rec.links || []).some((l) => map[l.from])) patch.links = rec.links.map((l) => (map[l.from] ? Object.assign({}, l, { from: map[l.from] }) : l));
    if (Object.keys(patch).length) upd('sheets', sheetId, patch, { silent: true });
  };
  B.duplicateTab = (id) => {
    const src = get(id);
    if (!src) return null;
    const r = B.root(src);
    const list = B.tabs(r);
    const name = unused(B.name(src), takenIn(r));
    return DB.batch('Duplicate tab', () => {
      const copy = U.clone(src);
      ['id', 'sample', 'created', 'updated'].forEach((k) => delete copy[k]);
      Object.assign(copy, { book: r.id, tabName: name, title: titleFor(r.title, name), pinned: false, tags: [], folderId: null });
      Object.keys(copy.cells || {}).forEach((a) => { copy.cells[a] = F.renameSheet(copy.cells[a], B.name(src), name); });
      const made = DB.create('sheets', copy, { label: 'Duplicate tab' });
      remapOwners(made.id, { [id]: made.id });
      const order = list.slice();
      order.splice(order.findIndex((t) => t.id === id) + 1, 0, made);
      order.forEach((t, k) => upd('sheets', t.id, { tabPos: k }, quiet));
      return get(made.id);
    });
  };
  /* delete one tab; returns the id of the tab to show next, or null if it is the only one */
  B.removeTab = (id) => {
    const rec = get(id);
    if (!rec) return null;
    const r = B.root(rec);
    const list = B.tabs(r);
    if (list.length < 2) return null;
    const i = list.findIndex((t) => t.id === id);
    const next = (list[i + 1] || list[i - 1]).id;
    if (id !== r.id) { DB.remove('sheets', id, { silent: true }); return next; }
    /* the first record holds the spreadsheet's title, folder and links: hand them to another tab */
    const heir = list.find((t) => t.id !== id);
    const gone = B.name(r);
    DB.batch('Delete tab', () => {
      upd('sheets', heir.id, { title: r.title, book: null, tabName: B.name(heir), folderId: r.folderId, tags: r.tags, pinned: r.pinned }, { silent: true });
      list.forEach((t) => { if (t.id !== id && t.id !== heir.id) upd('sheets', t.id, { book: heir.id }, quiet); });
      const from = 'sheets:' + id, to = 'sheets:' + heir.id;
      DB.all('links').forEach((l) => {
        if (l.a === from) upd('links', l.id, { a: to }, { silent: true });
        else if (l.b === from) upd('links', l.id, { b: to }, { silent: true });
      });
      rm('sheets', id, { silent: true });
      B.tabs(heir.id).forEach((t) => rewrite(t, (raw) => F.renameSheet(raw, gone, null)));
    });
    return next;
  };

  /* make one spreadsheet with several tabs (used by import); list: [{ name, cells, fmt, ... }] */
  B.create = (title, list, label) => DB.batch(label || 'New spreadsheet', () => {
    const taken = new Set();
    const names = list.map((s, i) => unused(s.name || 'Sheet' + (i + 1), taken));
    const clean = (s) => {
      const o = Object.assign({}, s);
      delete o.name;
      o.cells = Object.assign({}, o.cells);
      list.forEach((other, i) => { if (other.name && other.name !== names[i]) Object.keys(o.cells).forEach((a) => { o.cells[a] = F.renameSheet(o.cells[a], other.name, names[i]); }); });
      return o;
    };
    const root = DB.create('sheets', Object.assign(clean(list[0]), { title, tabName: names[0] }), { label });
    list.slice(1).forEach((s, i) => DB.create('sheets', Object.assign(clean(s), { title: titleFor(title, names[i + 1]), book: root.id, tabName: names[i + 1], tabPos: i + 1 }), { label }));
    return root;
  });

  /* ---------- the generic store operations understand workbooks ---------- */
  DB.update = (col, id, patch, opts) => {
    if (col !== 'sheets' || !patch || patch.title === undefined) return upd(col, id, patch, opts);
    const rec = get(id);
    if (!rec) return upd(col, id, patch, opts);
    if (B.isTab(rec)) {
      /* renaming "the spreadsheet" from a tool that is looking at a tab renames the whole spreadsheet */
      const rest = Object.assign({}, patch);
      delete rest.title;
      const out = Object.keys(rest).length ? upd(col, id, rest, opts) : rec;
      if (patch.title !== rec.title && !String(patch.title).includes(SEP)) DB.update(col, rec.book, { title: patch.title }, opts);
      return out;
    }
    const kids = children(rec);
    if (!kids.length || patch.title === rec.title) return upd(col, id, patch, opts);
    return DB.batch((opts && opts.label) || 'Rename', () => {
      const out = upd(col, id, patch, opts);
      kids.forEach((k) => upd(col, k.id, { title: titleFor(patch.title, B.name(k)) }, quiet));
      return out;
    });
  };
  DB.remove = (col, id, opts) => {
    const rec = col === 'sheets' && get(id);
    if (!rec) return rm(col, id, opts);
    if (B.isTab(rec)) {
      return DB.batch((opts && opts.label) || 'Delete tab', () => {
        const r = B.root(rec), name = B.name(rec);
        rm(col, id, opts);
        B.tabs(r).forEach((t) => rewrite(t, (raw) => F.renameSheet(raw, name, null)));
      });
    }
    const kids = children(rec);
    if (!kids.length) return rm(col, id, opts);
    return DB.batch((opts && opts.label) || 'Delete', () => { kids.forEach((k) => rm(col, k.id, { silent: true })); rm(col, id, opts); });
  };
  DB.duplicate = (col, id) => {
    const rec = col === 'sheets' && get(id);
    if (!rec) return dup(col, id);
    if (B.isTab(rec)) return B.duplicateTab(id);
    const kids = B.tabs(rec).filter((t) => t.id !== id);
    if (!kids.length) return dup(col, id);
    return DB.batch('Duplicate', () => {
      const copy = dup(col, id);
      const map = { [id]: copy.id };
      kids.forEach((k) => {
        const c = U.clone(k);
        ['id', 'created', 'updated'].forEach((key) => delete c[key]);
        Object.assign(c, { book: copy.id, title: titleFor(copy.title, B.name(k)) });
        map[k.id] = DB.create(col, c, { label: 'Duplicate' }).id;
      });
      Object.values(map).forEach((sid) => remapOwners(sid, map));
      return get(copy.id);
    });
  };
})();
