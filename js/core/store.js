/* GSD data layer: in-memory store, IndexedDB persistence (localStorage fallback),
   undo/redo history, autosave, integrity repair, backup/restore, snapshots, cross-tab sync. */
(function () {
  'use strict';
  const U = K.util;
  const SCHEMA = 1;
  const APP_ID = 'gsd-workspace';
  const LEGACY_IDS = ['keystone-workspace'];
  const DB_NAME = 'gsd', LEGACY_DB = 'keystone', LS_PREFIX = 'gsd:', LEGACY_LS = 'keystone:';
  const COLS = ['docs', 'sheets', 'decks', 'events', 'tasks', 'notes', 'projects', 'contacts', 'bookmarks', 'folders', 'files', 'links', 'workspaces'];
  const DEFAULT_SETTINGS = { theme: 'auto', activeWorkspace: null, weekStart: 1, calcHistory: [], calcMode: 'deg', lastSnapshot: '', sidebarCollapsed: false, prefs: {} };

  /* ---------- Storage adapters ---------- */
  const IDBAdapter = {
    name: 'IndexedDB',
    db: null,
    open() {
      return new Promise((res, rej) => {
        let req;
        try { req = indexedDB.open(DB_NAME, 1); } catch (e) { return rej(e); }
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains('kv')) db.createObjectStore('kv');
          if (!db.objectStoreNames.contains('blobs')) db.createObjectStore('blobs');
        };
        req.onsuccess = () => { this.db = req.result; res(this); };
        req.onerror = () => rej(req.error);
        req.onblocked = () => rej(new Error('blocked'));
      });
    },
    tx(store, mode, fn) {
      return new Promise((res, rej) => {
        const t = this.db.transaction(store, mode);
        const os = t.objectStore(store);
        let out;
        const r = fn(os);
        if (r && 'onsuccess' in r) r.onsuccess = () => (out = r.result);
        t.oncomplete = () => res(out);
        t.onerror = () => rej(t.error);
        t.onabort = () => rej(t.error || new Error('aborted'));
      });
    },
    get(store, key) { return this.tx(store, 'readonly', (os) => os.get(key)); },
    keys(store) { return this.tx(store, 'readonly', (os) => os.getAllKeys()); },
    del(store, key) { return this.tx(store, 'readwrite', (os) => { os.delete(key); }); },
    putMany(store, entries) {
      return this.tx(store, 'readwrite', (os) => { entries.forEach(([k, v]) => os.put(v, k)); });
    },
    put(store, key, val) { return this.putMany(store, [[key, val]]); },
    clear() {
      return Promise.all([this.tx('kv', 'readwrite', (os) => { os.clear(); }), this.tx('blobs', 'readwrite', (os) => { os.clear(); })]);
    }
  };
  const LSAdapter = {
    name: 'localStorage',
    p: LS_PREFIX,
    async open() { localStorage.setItem(this.p + 'probe', '1'); localStorage.removeItem(this.p + 'probe'); return this; },
    async get(store, key) {
      const v = localStorage.getItem(this.p + store + ':' + key);
      if (v == null) return undefined;
      if (store === 'blobs') return U.dataUrlToBlob(v);
      return JSON.parse(v);
    },
    async keys(store) {
      const pre = this.p + store + ':';
      const out = [];
      for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith(pre)) out.push(k.slice(pre.length)); }
      return out;
    },
    async del(store, key) { localStorage.removeItem(this.p + store + ':' + key); },
    async putMany(store, entries) {
      for (const [k, v] of entries) {
        const val = store === 'blobs' ? await U.blobToDataUrl(v) : JSON.stringify(v);
        localStorage.setItem(this.p + store + ':' + k, val);
      }
    },
    put(store, key, val) { return this.putMany(store, [[key, val]]); },
    async clear() { (await this.keys('kv')).forEach((k) => this.del('kv', k)); (await this.keys('blobs')).forEach((k) => this.del('blobs', k)); }
  };
  const MemAdapter = {
    name: 'memory (not persisted)',
    m: { kv: new Map(), blobs: new Map() },
    async open() { return this; },
    async get(s, k) { return U.clone(this.m[s].get(k)) ?? (s === 'blobs' ? this.m[s].get(k) : undefined); },
    async keys(s) { return Array.from(this.m[s].keys()); },
    async del(s, k) { this.m[s].delete(k); },
    async putMany(s, e) { e.forEach(([k, v]) => this.m[s].set(k, s === 'blobs' ? v : U.clone(v))); },
    put(s, k, v) { return this.putMany(s, [[k, v]]); },
    async clear() { this.m.kv.clear(); this.m.blobs.clear(); }
  };

  /* ---------- Store ---------- */
  const DB = (K.db = {
    COLS, SCHEMA, APP_ID,
    data: {},
    settings: U.clone(DEFAULT_SETTINGS),
    adapter: null,
    dirty: new Set(),
    status: 'idle',
    lastError: null,
    listeners: [],
    history: { undo: [], redo: [], group: null, max: 300 },
    _suppress: 0
  });
  COLS.forEach((c) => (DB.data[c] = {}));
  /* Apps built on the record engine register extra collections before load. */
  DB.addCol = (c) => { if (!COLS.includes(c)) { COLS.splice(COLS.indexOf('links'), 0, c); DB.data[c] = {}; } };

  DB.on = (fn) => DB.listeners.push(fn);
  const emit = (ev) => DB.listeners.forEach((fn) => { try { fn(ev); } catch (e) { console.error(e); } });

  DB.all = (col) => Object.values(DB.data[col] || {});
  DB.get = (col, id) => (DB.data[col] ? DB.data[col][id] : undefined) || null;
  DB.count = (col) => Object.keys(DB.data[col] || {}).length;
  DB.ref = (col, id) => col + ':' + id;
  DB.parseRef = (r) => { const i = String(r).indexOf(':'); return { col: r.slice(0, i), id: r.slice(i + 1) }; };
  DB.resolve = (r) => { const p = DB.parseRef(r); return DB.get(p.col, p.id); };

  function setRaw(col, id, val) {
    if (val == null) delete DB.data[col][id];
    else DB.data[col][id] = val;
    DB.dirty.add(col);
  }

  /* history */
  function record(op) {
    if (DB._suppress) return;
    const H = DB.history;
    H.redo.length = 0;
    if (H.group) { H.group.ops.push(op); return; }
    const last = H.undo[H.undo.length - 1];
    if (op.coalesce && last && last.ops.length === 1 && last.ops[0].coalesce === op.coalesce && last.ops[0].col === op.col && last.ops[0].id === op.id && Date.now() - last.t < 1500) {
      last.ops[0].after = op.after;
      last.t = Date.now();
      return;
    }
    H.undo.push({ ops: [op], t: Date.now(), label: op.label });
    if (H.undo.length > H.max) H.undo.shift();
  }
  DB.batch = (label, fn) => {
    const H = DB.history;
    if (H.group) return fn();
    H.group = { ops: [], label };
    try { return fn(); }
    finally {
      const g = H.group;
      H.group = null;
      if (g.ops.length) { H.undo.push({ ops: g.ops, t: Date.now(), label }); if (H.undo.length > H.max) H.undo.shift(); }
    }
  };
  DB.canUndo = () => DB.history.undo.length > 0;
  DB.canRedo = () => DB.history.redo.length > 0;
  DB.undo = () => {
    const e = DB.history.undo.pop();
    if (!e) return false;
    for (let i = e.ops.length - 1; i >= 0; i--) { const o = e.ops[i]; setRaw(o.col, o.id, U.clone(o.before)); }
    DB.history.redo.push(e);
    scheduleSave();
    emit({ type: 'history', label: e.label, cols: e.ops.map((o) => o.col) });
    return e.label || true;
  };
  DB.redo = () => {
    const e = DB.history.redo.pop();
    if (!e) return false;
    for (const o of e.ops) setRaw(o.col, o.id, U.clone(o.after));
    DB.history.undo.push(e);
    scheduleSave();
    emit({ type: 'history', label: e.label, cols: e.ops.map((o) => o.col) });
    return e.label || true;
  };

  /* CRUD */
  DB.create = (col, obj, opts = {}) => {
    const now = Date.now();
    const item = Object.assign({ id: U.uid(), title: '', created: now, updated: now, tags: [], pinned: false, folderId: null }, U.clone(obj));
    if (DB._sampleTag) item.sample = true;
    if (DB.data[col][item.id]) item.id = U.uid();
    setRaw(col, item.id, item);
    record({ col, id: item.id, before: null, after: U.clone(item), label: opts.label || 'Create' });
    scheduleSave();
    emit({ type: 'create', col, id: item.id, silent: opts.silent });
    return item;
  };
  DB.update = (col, id, patch, opts = {}) => {
    const cur = DB.data[col][id];
    if (!cur) return null;
    const before = U.clone(cur);
    const next = Object.assign({}, cur, U.clone(patch));
    if (opts.touch !== false) next.updated = Date.now();
    if (JSON.stringify(Object.assign({}, before, { updated: 0 })) === JSON.stringify(Object.assign({}, next, { updated: 0 }))) return cur;
    setRaw(col, id, next);
    record({ col, id, before, after: U.clone(next), coalesce: opts.coalesce, label: opts.label || 'Edit' });
    scheduleSave();
    emit({ type: 'update', col, id, silent: opts.silent });
    return next;
  };
  DB.remove = (col, id, opts = {}) => {
    const cur = DB.data[col][id];
    if (!cur) return;
    DB.batch(opts.label || 'Delete', () => {
      const ref = DB.ref(col, id);
      const rm = (c, i) => { const b = U.clone(DB.data[c][i]); setRaw(c, i, null); record({ col: c, id: i, before: b, after: null }); };
      // cascade: links
      DB.all('links').forEach((l) => { if (l.a === ref || l.b === ref) rm('links', l.id); });
      // dependents
      if (col === 'projects') DB.all('tasks').forEach((t) => { if (t.projectId === id) DB.update('tasks', t.id, { projectId: null }, { silent: true }); });
      if (col === 'folders') {
        const parent = cur.folderId || null;
        DB.all('folders').forEach((f) => { if (f.folderId === id) DB.update('folders', f.id, { folderId: parent }, { silent: true }); });
        COLS.forEach((c) => { if (c !== 'folders' && c !== 'links' && c !== 'workspaces') DB.all(c).forEach((it) => { if (it.folderId === id) DB.update(c, it.id, { folderId: parent }, { silent: true }); }); });
      }
      rm(col, id);
    });
    scheduleSave();
    emit({ type: 'remove', col, id, silent: opts.silent });
  };
  DB.duplicate = (col, id) => {
    const cur = DB.get(col, id);
    if (!cur) return null;
    const copy = U.clone(cur);
    delete copy.id;
    copy.title = (copy.title || 'Untitled') + ' (copy)';
    copy.pinned = false;
    return DB.create(col, copy, { label: 'Duplicate' });
  };

  /* Links between any two items (undirected) */
  DB.link = (refA, refB) => {
    if (refA === refB || !DB.resolve(refA) || !DB.resolve(refB)) return null;
    if (DB.all('links').some((l) => (l.a === refA && l.b === refB) || (l.a === refB && l.b === refA))) return null;
    return DB.create('links', { a: refA, b: refB, title: '' }, { label: 'Link' });
  };
  DB.unlink = (refA, refB) => {
    DB.all('links').forEach((l) => { if ((l.a === refA && l.b === refB) || (l.a === refB && l.b === refA)) DB.remove('links', l.id, { label: 'Unlink' }); });
  };
  DB.linksOf = (ref) => DB.all('links').filter((l) => l.a === ref || l.b === ref).map((l) => (l.a === ref ? l.b : l.a)).filter((r) => DB.resolve(r));

  /* Settings (not part of undo history) */
  DB.setSetting = (k, v) => { DB.settings[k] = v; DB.dirty.add('settings'); scheduleSave(); emit({ type: 'settings', key: k, silent: true }); };

  /* Blobs (file contents) */
  DB.putBlob = async (id, blob) => { await DB.adapter.put('blobs', id, blob); };
  DB.getBlob = (id) => DB.adapter.get('blobs', id);
  DB.delBlob = (id) => DB.adapter.del('blobs', id);

  /* ---------- Persistence ---------- */
  let saveTimer = null;
  let saving = null;
  function setStatus(s) { DB.status = s; emit({ type: 'status', status: s, silent: true }); }
  function scheduleSave() {
    if (!DB.adapter) return;
    setStatus('pending');
    clearTimeout(saveTimer);
    saveTimer = setTimeout(DB.save, K.pref ? K.pref('autosaveDelay') : 400);
  }
  DB.save = async () => {
    clearTimeout(saveTimer);
    if (saving) { await saving; if (!DB.dirty.size) return; }
    if (!DB.dirty.size) { setStatus('saved'); return; }
    const cols = Array.from(DB.dirty);
    DB.dirty.clear();
    const entries = cols.map((c) => [c === 'settings' ? 'settings' : 'col:' + c, c === 'settings' ? DB.settings : DB.data[c]]);
    entries.push(['meta', { app: APP_ID, schema: SCHEMA, savedAt: Date.now(), tab: TAB }]);
    setStatus('saving');
    saving = DB.adapter.putMany('kv', entries)
      .then(() => {
        DB.lastError = null;
        setStatus(DB.dirty.size ? 'pending' : 'saved');
        if (chan) chan.postMessage({ type: 'saved', tab: TAB, cols });
      })
      .catch((e) => {
        console.error('Save failed', e);
        cols.forEach((c) => DB.dirty.add(c));
        DB.lastError = e;
        setStatus('error');
        emit({ type: 'save-error', error: e, silent: true });
      })
      .finally(() => { saving = null; });
    return saving;
  };
  DB.flush = () => DB.save();

  /* Integrity check & repair. Returns list of issues fixed. */
  DB.repair = (data, settings) => {
    const issues = [];
    COLS.forEach((c) => {
      if (!data[c] || typeof data[c] !== 'object' || Array.isArray(data[c])) { if (data[c] !== undefined) issues.push('Reset malformed collection ' + c); data[c] = {}; }
      Object.keys(data[c]).forEach((k) => {
        const it = data[c][k];
        if (!it || typeof it !== 'object' || Array.isArray(it)) { delete data[c][k]; issues.push('Removed malformed ' + c + ' record'); return; }
        if (it.id !== k) { it.id = k; issues.push('Fixed id of ' + c + ' record'); }
        if (typeof it.title !== 'string') it.title = it.title == null ? '' : String(it.title);
        if (!Array.isArray(it.tags)) it.tags = [];
        it.tags = it.tags.filter((t) => typeof t === 'string');
        if (typeof it.created !== 'number') it.created = Date.now();
        if (typeof it.updated !== 'number') it.updated = it.created;
        if (it.folderId && !data.folders[it.folderId]) { it.folderId = null; issues.push('Moved orphaned ' + c + ' item to root'); }
      });
    });
    // folder cycles
    Object.values(data.folders).forEach((f) => {
      const seen = new Set([f.id]);
      let p = f.folderId;
      while (p) {
        if (seen.has(p)) { f.folderId = null; issues.push('Broke folder cycle'); break; }
        seen.add(p);
        p = data.folders[p] ? data.folders[p].folderId : null;
      }
    });
    Object.values(data.tasks).forEach((t) => {
      if (t.projectId && !data.projects[t.projectId]) { t.projectId = null; issues.push('Unlinked task from missing project'); }
      if (!['todo', 'doing', 'done'].includes(t.status)) t.status = 'todo';
      if (!Array.isArray(t.subtasks)) t.subtasks = [];
    });
    Object.values(data.sheets).forEach((s) => { if (!s.cells || typeof s.cells !== 'object') s.cells = {}; if (!s.fmt || typeof s.fmt !== 'object') s.fmt = {}; s.rows = Math.max(+s.rows || 0, 50); s.cols = Math.max(+s.cols || 0, 12); });
    Object.values(data.decks).forEach((d) => { if (!Array.isArray(d.slides) || !d.slides.length) d.slides = [{ id: U.uid(), layout: 'title', title: d.title || 'Title', body: '', body2: '', notes: '' }]; });
    Object.values(data.projects).forEach((p) => { if (!Array.isArray(p.milestones)) p.milestones = []; });
    Object.values(data.contacts).forEach((p) => { ['emails', 'phones'].forEach((k) => { if (!Array.isArray(p[k])) p[k] = p[k] ? [String(p[k])] : []; }); });
    Object.values(data.docs).forEach((d) => { if (typeof d.html !== 'string') d.html = ''; });
    Object.values(data.notes).forEach((d) => { if (typeof d.body !== 'string') d.body = ''; });
    Object.values(data.links).forEach((l) => {
      const ok = (r) => { if (typeof r !== 'string') return false; const p = DB.parseRef(r); return data[p.col] && data[p.col][p.id]; };
      if (!ok(l.a) || !ok(l.b) || l.a === l.b) { delete data.links[l.id]; issues.push('Removed broken link'); }
    });
    const ws = Object.values(data.workspaces);
    ws.forEach((w) => { if (!Array.isArray(w.apps)) w.apps = K.defaultApps(); if (!Array.isArray(w.widgets)) w.widgets = K.defaultWidgets(); });
    if (settings) {
      if (!settings.activeWorkspace || !data.workspaces[settings.activeWorkspace]) settings.activeWorkspace = ws[0] ? ws[0].id : null;
      if (!Array.isArray(settings.calcHistory)) settings.calcHistory = [];
      if (!settings.prefs || typeof settings.prefs !== 'object' || Array.isArray(settings.prefs)) settings.prefs = {};
    }
    return issues;
  };

  DB.load = async () => {
    const tryOpen = async (a) => { try { return await a.open(); } catch (e) { console.warn(a.name + ' unavailable', e); return null; } };
    DB.adapter = (window.indexedDB && (await tryOpen(IDBAdapter))) || (await tryOpen(LSAdapter)) || (await tryOpen(MemAdapter));
    let meta = await DB.adapter.get('kv', 'meta');
    let migrated = false;
    if (!meta) { try { migrated = await migrateLegacy(); } catch (e) { console.warn('Legacy migration skipped', e); } if (migrated) meta = await DB.adapter.get('kv', 'meta'); }
    const data = {};
    for (const c of COLS) data[c] = (await DB.adapter.get('kv', 'col:' + c)) || {};
    const settings = Object.assign(U.clone(DEFAULT_SETTINGS), (await DB.adapter.get('kv', 'settings')) || {});
    if (meta && meta.schema > SCHEMA) throw new Error('Data was saved by a newer version of GSD (schema ' + meta.schema + ').');
    migrate(data, meta ? meta.schema : SCHEMA);
    const first = !meta;
    const issues = DB.repair(data, settings);
    DB.data = data;
    DB.settings = settings;
    if (issues.length) COLS.forEach((c) => DB.dirty.add(c));
    await gcBlobs();
    DB.migratedFrom = migrated || null;
    return { first, issues, migrated };
  };
  /* Copy data saved under the previous product name (Keystone) into GSD storage once.
     The old store is left untouched so nothing can be lost. */
  function openLegacyIdb() {
    return new Promise((res) => {
      let req, created = false;
      try { req = indexedDB.open(LEGACY_DB); } catch (e) { return res(null); }
      req.onupgradeneeded = () => { created = true; try { req.transaction.abort(); } catch (e) { /* ignore */ } };
      req.onsuccess = () => { const db = req.result; if (created || !db.objectStoreNames.contains('kv')) { db.close(); if (created) try { indexedDB.deleteDatabase(LEGACY_DB); } catch (e) { /* ignore */ } return res(null); } res(db); };
      req.onerror = () => res(null);
      req.onblocked = () => res(null);
    });
  }
  const idbAll = (db, store) => new Promise((res, rej) => {
    if (!db.objectStoreNames.contains(store)) return res([]);
    const t = db.transaction(store, 'readonly'), os = t.objectStore(store), out = [];
    const keysReq = os.getAllKeys(), valsReq = os.getAll();
    t.oncomplete = () => { keysReq.result.forEach((k, i) => out.push([k, valsReq.result[i]])); res(out); };
    t.onerror = () => rej(t.error);
  });
  async function migrateLegacy() {
    let kv = [], blobs = [], from = null;
    if (window.indexedDB) {
      const old = await openLegacyIdb();
      if (old) { kv = await idbAll(old, 'kv'); blobs = await idbAll(old, 'blobs'); old.close(); if (kv.length) from = 'IndexedDB'; }
    }
    if (!kv.length) {
      try {
        for (let i = 0; i < localStorage.length; i++) {
          const k = localStorage.key(i);
          if (!k || !k.startsWith(LEGACY_LS)) continue;
          const rest = k.slice(LEGACY_LS.length), j = rest.indexOf(':');
          const store = rest.slice(0, j), key = rest.slice(j + 1), v = localStorage.getItem(k);
          if (store === 'kv') kv.push([key, JSON.parse(v)]);
          else if (store === 'blobs') blobs.push([key, U.dataUrlToBlob(v)]);
        }
        if (kv.length) from = 'localStorage';
      } catch (e) { /* ignore */ }
    }
    const meta = kv.find(([k]) => k === 'meta');
    if (!kv.length || !meta || (meta[1] && meta[1].app && meta[1].app !== APP_ID && !LEGACY_IDS.includes(meta[1].app))) return false;
    if (blobs.length) await DB.adapter.putMany('blobs', blobs);
    kv = kv.map(([k, v]) => (k === 'meta' ? [k, Object.assign({}, v, { app: APP_ID, migratedFrom: 'keystone' })] : [k, v]));
    await DB.adapter.putMany('kv', kv);
    return from;
  }

  function migrate(data, from) {
    // Placeholder for future schema upgrades: if (from < 2) { ... }
    return data;
  }
  async function gcBlobs() {
    try {
      const keys = await DB.adapter.keys('blobs');
      const live = new Set(Object.keys(DB.data.files));
      for (const k of keys) if (!live.has(k)) await DB.adapter.del('blobs', k);
    } catch (e) { console.warn(e); }
  }
  DB.gcBlobs = gcBlobs;

  /* ---------- Backup / restore ---------- */
  DB.exportBackup = async (includeFiles = true) => {
    await DB.save();
    const blobs = {};
    if (includeFiles) {
      for (const id of Object.keys(DB.data.files)) {
        const b = await DB.getBlob(id);
        if (b) blobs[id] = await U.blobToDataUrl(b);
      }
    }
    return { app: APP_ID, schema: SCHEMA, exportedAt: new Date().toISOString(), data: U.clone(DB.data), settings: U.clone(DB.settings), blobs };
  };
  DB.validateBackup = (obj) => {
    if (!obj || typeof obj !== 'object') throw new Error('File is not a GSD backup.');
    if (obj.app !== APP_ID && !LEGACY_IDS.includes(obj.app)) throw new Error('File is not a GSD backup (missing signature).');
    if (typeof obj.schema !== 'number' || obj.schema > SCHEMA) throw new Error('Backup schema ' + obj.schema + ' is not supported by this version.');
    if (!obj.data || typeof obj.data !== 'object') throw new Error('Backup has no data section.');
    return true;
  };
  DB.importBackup = async (obj) => {
    DB.validateBackup(obj);
    clearTimeout(saveTimer);
    if (saving) await saving;
    const data = {};
    COLS.forEach((c) => (data[c] = U.clone(obj.data[c]) || {}));
    migrate(data, obj.schema);
    // sanitize rich text coming from outside
    Object.values(data.docs).forEach((d) => { d.html = U.sanitizeHtml(d.html || ''); });
    const settings = Object.assign(U.clone(DEFAULT_SETTINGS), obj.settings || {});
    const issues = DB.repair(data, settings);
    // write blobs first, then data in one transaction, so a failure leaves old data intact
    const blobEntries = Object.entries(obj.blobs || {}).filter(([id]) => data.files[id]).map(([id, url]) => [id, U.dataUrlToBlob(url)]);
    if (blobEntries.length) await DB.adapter.putMany('blobs', blobEntries);
    const entries = COLS.map((c) => ['col:' + c, data[c]]);
    entries.push(['settings', settings], ['meta', { app: APP_ID, schema: SCHEMA, savedAt: Date.now(), tab: TAB }]);
    await DB.adapter.putMany('kv', entries);
    DB.data = data;
    DB.settings = settings;
    DB.history.undo.length = 0;
    DB.history.redo.length = 0;
    DB.dirty.clear();
    await gcBlobs();
    setStatus('saved');
    emit({ type: 'reload' });
    if (chan) chan.postMessage({ type: 'reload', tab: TAB });
    return issues;
  };
  DB.wipe = async () => {
    clearTimeout(saveTimer);
    if (saving) await saving;
    await DB.adapter.clear();
    await DB.adapter.put('kv', 'meta', { app: APP_ID, schema: SCHEMA, savedAt: Date.now(), tab: TAB, wiped: true });
    COLS.forEach((c) => (DB.data[c] = {}));
    DB.settings = U.clone(DEFAULT_SETTINGS);
    DB.history.undo.length = 0;
    DB.history.redo.length = 0;
    DB.dirty.clear();
    if (chan) chan.postMessage({ type: 'reload', tab: TAB });
  };

  /* Daily automatic snapshots (data only, last 7 kept) */
  DB.snapshot = async (force) => {
    const key = 'snap:' + U.today();
    if (!force && (DB.settings.lastSnapshot === U.today() || (K.pref && !K.pref('snapshotsEnabled')))) return;
    await DB.adapter.put('kv', key, { at: Date.now(), data: U.clone(DB.data), settings: U.clone(DB.settings) });
    DB.setSetting('lastSnapshot', U.today());
    const snaps = (await DB.adapter.keys('kv')).filter((k) => String(k).startsWith('snap:')).sort();
    const keep = K.pref ? K.pref('snapshotsKeep') : 7;
    while (snaps.length > keep) await DB.adapter.del('kv', snaps.shift());
  };
  DB.listSnapshots = async () => (await DB.adapter.keys('kv')).filter((k) => String(k).startsWith('snap:')).sort().reverse();
  DB.restoreSnapshot = async (key) => {
    const s = await DB.adapter.get('kv', key);
    if (!s) throw new Error('Snapshot not found');
    return DB.importBackup({ app: APP_ID, schema: SCHEMA, data: s.data, settings: Object.assign({}, s.settings, { lastSnapshot: DB.settings.lastSnapshot }), blobs: {} });
  };
  DB.usage = async () => {
    let bytes = 0;
    try { bytes = new Blob([JSON.stringify(DB.data)]).size; } catch (e) { /* ignore */ }
    let quota = null;
    if (navigator.storage && navigator.storage.estimate) { try { quota = await navigator.storage.estimate(); } catch (e) { /* ignore */ } }
    return { bytes, quota };
  };

  /* ---------- Cross-tab sync ---------- */
  const TAB = U.uid();
  let chan = null;
  try { chan = new BroadcastChannel('gsd'); } catch (e) { chan = null; }
  if (chan) {
    chan.onmessage = async (ev) => {
      const m = ev.data || {};
      if (m.tab === TAB || (K.pref && !K.pref('crossTabSync'))) return;
      if (m.type === 'saved' || m.type === 'reload') {
        // pull changed collections from storage; local unsaved edits win for their collections
        const cols = m.type === 'reload' ? COLS.concat(['settings']) : m.cols || [];
        for (const c of cols) {
          if (DB.dirty.has(c)) continue;
          if (c === 'settings') { const s = await DB.adapter.get('kv', 'settings'); if (s) DB.settings = Object.assign(U.clone(DEFAULT_SETTINGS), s); }
          else if (COLS.includes(c)) DB.data[c] = (await DB.adapter.get('kv', 'col:' + c)) || {};
        }
        DB.history.undo.length = 0;
        DB.history.redo.length = 0;
        emit({ type: 'reload', external: true });
      }
    };
  }

  window.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && DB.dirty.size) DB.save(); });
  window.addEventListener('pagehide', () => { if (DB.dirty.size) DB.save(); });
  window.addEventListener('beforeunload', (e) => {
    if (DB.dirty.size || DB.status === 'saving') { DB.save(); if (!K.pref || K.pref('warnBeforeClose')) { e.preventDefault(); e.returnValue = ''; } }
  });
})();
