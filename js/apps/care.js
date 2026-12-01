/* Care: protecting your data and finding problems.
   6 Storage meter and warning        7 Backup reminder            8 Automatic backup to a folder you choose
   9 Move to another device wizard   10 Data health page (#/datahealth) 11 Error log   12 In-app self-check
   The self-check draws every app, every view and every landing page off screen and lists whatever fails: run it in the real
   app (Data health, Run self-check, or the palette) to find what a stub could not. Load after nav-plus.js. */
(function () {
  'use strict';
  const gx = K.gx;
  if (!gx) { console.warn('care: nav-plus.js must load first'); return; }
  const U = K.util, UI = K.ui, S = K.shell, esc = U.esc;
  const DAY = 864e5;
  const cols = () => (K.db.COLS || Object.keys(K.types || {}));
  const itemCount = () => cols().reduce((n, c) => { try { return n + K.db.all(c).length; } catch (e) { return n; } }, 0);
  const mb = (b) => (b >= 1e9 ? (b / 1e9).toFixed(1) + ' GB' : b >= 1e6 ? (b / 1e6).toFixed(1) + ' MB' : Math.max(1, Math.round(b / 1e3)) + ' KB');

  /* ---------- 11 error log ---------- */
  const errors = gx.ls.get('errors', []);
  const push = (type, msg, src) => { errors.unshift({ t: Date.now(), type, msg: String(msg).slice(0, 400), src: src || '', route: location.hash }); errors.length = Math.min(errors.length, 60); gx.ls.set('errors', errors.slice(0, 30)); };
  window.addEventListener('error', (e) => push('error', e.message || 'error', (e.filename || '').split('/').pop() + ':' + (e.lineno || '')));
  window.addEventListener('unhandledrejection', (e) => push('promise', (e.reason && (e.reason.stack || e.reason.message)) || e.reason));
  const ce = console.error;
  console.error = function () { try { push('console', Array.from(arguments).map((a) => (a && a.stack) || (typeof a === 'object' ? JSON.stringify(a) : String(a))).join(' ')); } catch (x) { /* ignore */ } return ce.apply(console, arguments); };
  gx.errors = errors;
  const report = () => ['GSD report ' + new Date().toISOString(), navigator.userAgent, 'Apps: ' + Object.keys(K.apps).length + ', items: ' + itemCount(), ''].concat(errors.length ? errors.map((e) => new Date(e.t).toISOString() + ' [' + e.type + '] ' + e.route + ' ' + e.msg + (e.src ? ' (' + e.src + ')' : '')) : ['No errors recorded.']).join('\n');
  const errorDialog = () => gx.dlg('Error log', errors.length ? gx.table(['When', 'Where', 'Message'], errors.slice(0, 40).map((e) => [esc(new Date(e.t).toLocaleTimeString()), esc(e.route || ''), '<code>' + esc(e.msg.slice(0, 160)) + '</code>'])) : '<p>No errors recorded in this browser.</p>', [{ label: 'Clear', run: () => { errors.length = 0; gx.ls.set('errors', []); } }, { label: 'Copy report', run: () => { gx.copy(report()); return false; }, keep: true }, { label: 'Close', primary: true }], { wide: true });

  /* ---------- 6 storage ---------- */
  const storage = async () => {
    const engine = (K.db.adapter && K.db.adapter.name) || 'browser storage';
    if (/local/i.test(engine) && !/indexed/i.test(engine)) {
      let n = 0; try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); n += (k.length + (localStorage.getItem(k) || '').length) * 2; } } catch (e) { /* ignore */ }
      return { engine, usage: n, quota: 5 * 1048576, pct: n / (5 * 1048576), limited: true };
    }
    try { if (navigator.storage && navigator.storage.estimate) { const e = await navigator.storage.estimate(); return { engine, usage: e.usage || 0, quota: e.quota || 0, pct: e.quota ? (e.usage || 0) / e.quota : 0 }; } } catch (e) { /* ignore */ }
    return { engine, usage: 0, quota: 0, pct: 0, unknown: true };
  };
  gx.storage = storage;
  const bar = (pct) => '<div class="gx-bar' + (pct > 0.9 ? ' bad' : pct > 0.7 ? ' warn' : '') + '"><i style="width:' + Math.min(100, Math.round(pct * 100)) + '%"></i></div>';
  let warned = false;
  const sidebarMeter = async () => {
    const foot = document.querySelector('.sb-data'); if (!foot) return;
    let m = document.getElementById('gx-store');
    if (!m) { m = U.h('<a id="gx-store" href="#/datahealth" class="gx-card" style="display:block;margin:6px 10px;padding:6px 8px;font-size:11px;color:var(--text-2);text-decoration:none" title="Storage and data health"></a>'); foot.parentNode.insertBefore(m, foot); }
    const s = await storage();
    if (s.unknown) { m.innerHTML = 'Data health'; return; }
    m.innerHTML = 'Storage ' + esc(mb(s.usage)) + (s.quota ? ' of ' + esc(mb(s.quota)) : '') + bar(s.pct);
    if (!warned && s.pct >= (s.limited ? 0.7 : 0.8)) { warned = true; UI.toast('Storage is ' + Math.round(s.pct * 100) + '% full. Save all data to a file, then remove what you do not need.', { error: true, ms: 8000 }); }
  };

  /* ---------- 8 backup folder ---------- */
  const IDB = () => new Promise((res, rej) => { const r = indexedDB.open('gsd-care', 1); r.onupgradeneeded = () => r.result.createObjectStore('h'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
  const idb = async (mode, fn) => { const db = await IDB(); return new Promise((res, rej) => { const tx = db.transaction('h', mode); const rq = fn(tx.objectStore('h')); tx.oncomplete = () => res(rq && rq.result); tx.onerror = () => rej(tx.error); }); };
  const canFolder = () => !!window.showDirectoryPicker;
  const getDir = () => idb('readonly', (s) => s.get('dir')).catch(() => null);
  const perm = async (h, ask) => { try { const o = { mode: 'readwrite' }; if ((await h.queryPermission(o)) === 'granted') return true; return ask ? (await h.requestPermission(o)) === 'granted' : false; } catch (e) { return false; } };
  const pickFolder = async () => { if (!canFolder()) return gx.toast('This browser cannot back up to a folder. Use Save all instead.', { error: true }); try { const h = await window.showDirectoryPicker({ mode: 'readwrite', id: 'gsd-backup' }); await idb('readwrite', (s) => s.put(h, 'dir')); gx.toast('Backup folder: ' + h.name, { ms: 2500 }); return h; } catch (e) { return null; } };
  const folderBackup = async (ask) => {
    const h = await getDir(); if (!h) return false;
    if (!(await perm(h, ask))) return false;
    try {
      if (K.db.save) await K.db.save();
      const data = await K.db.exportBackup(true);
      const name = 'gsd-backup-' + gx.stamp() + '.json';
      const w = await (await h.getFileHandle(name, { create: true })).createWritable();
      await w.write(JSON.stringify(data)); await w.close();
      const keep = gx.get('folderKeep', 7), files = [];
      for await (const [n] of h.entries()) if (/^gsd-backup-\d{4}-\d{2}-\d{2}\.json$/.test(n)) files.push(n);
      files.sort().reverse().slice(keep).forEach((n) => h.removeEntry(n).catch(() => {}));
      K.db.setSetting('lastBackup', Date.now()); gx.set('folderLast', Date.now());
      gx.toast('Backed up to ' + h.name + '/' + name, { ms: 3000 });
      return true;
    } catch (e) { push('backup', e.message); gx.toast('Folder backup failed: ' + e.message, { error: true, ms: 6000 }); return false; }
  };
  gx.folderBackup = folderBackup;
  const autoFolder = async () => { const h = await getDir(); if (!h || Date.now() - gx.get('folderLast', 0) < 20 * 3600e3) return; if (await perm(h, false)) folderBackup(false); else showBar('folder', h.name); };

  /* ---------- 7 reminder bar ---------- */
  let barEl = null;
  const hideBar = () => { if (barEl) { barEl.remove(); barEl = null; } };
  const showBar = (kind, name) => {
    hideBar();
    const tb = document.getElementById('topbar'); if (!tb) return;
    const last = K.db.settings.lastBackup;
    const days = last ? Math.floor((Date.now() - last) / DAY) : null;
    barEl = U.h('<div class="gx-remind" role="status" style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;padding:6px 14px;background:var(--sel);border-bottom:1px solid var(--line);font-size:13px"><span style="flex:1">' + (kind === 'folder' ? 'The daily backup to <b>' + esc(name) + '</b> needs your permission.' : days == null ? 'You have not saved a backup yet.' : 'Your last backup was ' + days + ' day' + (days === 1 ? '' : 's') + ' ago.') + '</span><button class="btn sm primary" data-do>' + (kind === 'folder' ? 'Allow and back up' : 'Save all now') + '</button><button class="btn sm" data-later>Remind me tomorrow</button></div>');
    tb.after(barEl);
    barEl.querySelector('[data-do]').onclick = async () => { if (kind === 'folder') await folderBackup(true); else await K.apps.settings.saveAll(); hideBar(); };
    barEl.querySelector('[data-later]').onclick = () => { gx.ls.set('snooze', Date.now() + DAY); hideBar(); };
  };
  const checkReminder = () => {
    if (barEl || Date.now() < gx.ls.get('snooze', 0) || itemCount() < 10) return;
    const last = K.db.settings.lastBackup, every = gx.get('backupDays', 14);
    if (!last || Date.now() - last > every * DAY) showBar('days');
  };

  const pickJson = () => new Promise((res) => { const i = document.createElement('input'); i.type = 'file'; i.accept = '.json,application/json'; i.onchange = () => res(i.files[0] || null); i.click(); });

  /* ---------- 9 move to another device ---------- */
  const moveWizard = () => {
    const body = U.h('<div><p class="gx-muted">GSD keeps your data in this browser, so moving takes two steps: a backup file out, and the same file in.</p>' +
      '<div class="gx-card"><b>1. On this device</b><p>Save everything to one file. Keep it somewhere you can reach from the other device: a USB drive, cloud folder or email to yourself.</p><div class="gx-row"><button class="btn primary" data-save>Save all data…</button></div></div>' +
      '<div class="gx-card" style="margin-top:8px"><b>2. Check the file (optional)</b><p>Pick the file and compare it with what is here. Use this before you wipe or change anything.</p><div class="gx-row"><button class="btn" data-check>Check a backup file…</button></div><div data-res style="margin-top:8px"></div></div>' +
      '<div class="gx-card" style="margin-top:8px"><b>3. On the new device</b><p>Open GSD there, press <b>Load saved</b> in the sidebar and choose the file. Choose <b>Merge</b> to keep what is already there, or <b>Replace all</b> for an exact copy. A snapshot is taken first.</p><div class="gx-row"><button class="btn" data-load>Load saved… (use this on the new device)</button></div></div></div>');
    body.querySelector('[data-save]').onclick = () => K.apps.settings.saveAll();
    body.querySelector('[data-load]').onclick = () => K.apps.settings.loadSaved();
    body.querySelector('[data-check]').onclick = async () => {
      const f = await pickJson(); if (!f) return;
      const res = body.querySelector('[data-res]');
      try {
        const obj = JSON.parse(await f.text()); K.db.validateBackup(obj);
        const rows = cols().map((c) => [c, Object.keys((obj.data || {})[c] || {}).length, K.db.all(c).length]).filter((r) => r[1] || r[2]);
        const diff = rows.filter((r) => r[1] !== r[2]);
        res.innerHTML = '<p>Backup from <b>' + esc(obj.exportedAt ? new Date(obj.exportedAt).toLocaleString() : 'an unknown date') + '</b>: ' + rows.reduce((n, r) => n + r[1], 0) + ' items in the file, ' + rows.reduce((n, r) => n + r[2], 0) + ' here. ' + (diff.length ? diff.length + ' collections differ.' : 'Everything matches.') + '</p>' + gx.table(['Collection', 'In file', 'Here'], (diff.length ? diff : rows).slice(0, 30).map((r) => [esc(r[0]), r[1], r[2]]));
      } catch (e) { res.innerHTML = '<p style="color:#dc2626">That file is not a usable GSD backup: ' + esc(e.message) + '</p>'; }
    };
    gx.dlg('Move to another device', body, [{ label: 'Done', primary: true }], { wide: true });
  };
  gx.moveWizard = moveWizard;

  /* ---------- 12 self-check ---------- */
  const SKIP = ['settings', 'search', 'apps'].concat(gx.PAGES);
  const selfCheck = async (progress) => {
    const keys = Object.keys(K.apps).filter((k) => !SKIP.includes(k));
    const out = [], host = U.h('<div style="position:fixed;left:-99999px;top:0;width:1200px;visibility:hidden"></div>');
    document.body.appendChild(host);
    const run = (label, fn) => {
      const e0 = errors.length, t0 = performance.now(), c = U.h('<div></div>');
      host.appendChild(c);
      let clean = null, why = '';
      try { clean = fn(c); } catch (e) { why = 'threw: ' + (e && e.message); }
      if (!why && c.querySelector('.err')) why = 'showed an error panel';
      if (!why && !c.textContent.trim() && !c.querySelector('svg,img,canvas,input,table')) why = 'drew nothing';
      if (!why && errors.length > e0) why = 'console error: ' + errors[0].msg.slice(0, 120);
      if (typeof clean === 'function') { try { clean(); } catch (e) { /* ignore */ } }
      c.remove();
      out.push({ label, ok: !why, why, ms: Math.round(performance.now() - t0) });
    };
    let n = 0;
    for (const k of keys) {
      const def = K.rec && K.rec.defs[k], app = K.apps[k], r0 = { app: k, id: null, q: new URLSearchParams() };
      const title = app.title || k;
      if (def) {
        const api = def.api, prev = api.st.view;
        const vs = def.views || ['list', 'table'].concat(def.board ? ['board'] : [], def.date ? ['calendar'] : [], def.chart ? ['chart'] : []);
        vs.forEach((v) => { api.st.view = v; run(title + ' · ' + v + ' view', (c) => { c.className = 'view-' + k; return app.render(c, r0); }); });
        api.st.view = prev;
        const first = K.db.all(def.col)[0];
        if (first) run(title + ' · item detail', (c) => { c.className = 'view-' + k; return app.render(c, { app: k, id: first.id, q: new URLSearchParams() }); });
      } else run(title, (c) => { c.className = 'view-' + k; return app.render(c, r0); });
      if (K.apps.landing) run(title + ' · landing page', (c) => K.apps.landing.render(c, { app: 'landing', id: k, q: new URLSearchParams() }));
      if (++n % 4 === 0) { if (progress) progress(n, keys.length); await new Promise((r) => setTimeout(r, 0)); }
    }
    host.remove();
    return out;
  };
  gx.selfCheck = selfCheck;
  const selfCheckDialog = () => {
    const body = U.h('<div><p class="gx-muted">Drawing every app, view and landing page off screen. This takes a little while and does not change your data.</p><div class="gx-bar"><i data-p style="width:0"></i></div><div data-out style="margin-top:10px"></div></div>');
    let results = [];
    const d = gx.dlg('Self-check', body, [{ label: 'Copy report', run: () => { gx.copy(report() + '\n\nSelf-check: ' + results.filter((r) => !r.ok).length + ' failed of ' + results.length + '\n' + results.filter((r) => !r.ok).map((r) => '- ' + r.label + ': ' + r.why).join('\n')); return false; }, keep: true }, { label: 'Close', primary: true }], { wide: true });
    selfCheck((n, t) => { const p = body.querySelector('[data-p]'); if (p) p.style.width = Math.round((n / t) * 100) + '%'; }).then((res) => {
      results = res;
      const bad = res.filter((r) => !r.ok), slow = res.slice().sort((a, b) => b.ms - a.ms).slice(0, 5);
      const o = body.querySelector('[data-out]'); if (!o) return;
      body.querySelector('[data-p]').style.width = '100%';
      o.innerHTML = '<p><b>' + (res.length - bad.length) + ' of ' + res.length + ' checks passed.</b> ' + (bad.length ? bad.length + ' failed.' : 'Nothing failed.') + '</p>' + (bad.length ? gx.table(['Check', 'Problem'], bad.slice(0, 80).map((r) => [esc(r.label), esc(r.why)])) : '') + '<p class="gx-muted" style="margin-top:8px">Slowest: ' + slow.map((r) => esc(r.label) + ' ' + r.ms + ' ms').join(', ') + '</p>';
    });
    return d;
  };
  gx.selfCheckDialog = selfCheckDialog;

  /* ---------- 10 data health page ---------- */
  gx.page('datahealth', 'Data health', 'check', (el) => {
    const draw = async () => {
      const s = await storage();
      const sizes = cols().map((c) => { let n = 0, len = 0; try { const a = K.db.all(c); n = a.length; len = JSON.stringify(a).length; } catch (e) { /* ignore */ } return { c, n, len }; }).filter((x) => x.n).sort((a, b) => b.len - a.len);
      const total = sizes.reduce((n, x) => n + x.len, 0) || 1;
      const untitled = cols().map((c) => { let k = 0; try { k = K.db.all(c).filter((it) => K.types[c] && !(K.types[c].title(it) || '').trim()).length; } catch (e) { /* ignore */ } return [c, k]; }).filter((x) => x[1]);
      const big = []; sizes.forEach((x) => { try { K.db.all(x.c).forEach((it) => { const l = JSON.stringify(it).length; if (l > 200000) big.push([x.c, (K.types[x.c].title(it) || 'Untitled'), l]); }); } catch (e) { /* ignore */ } });
      const last = K.db.settings.lastBackup, folder = await getDir().catch(() => null);
      el.innerHTML = '<h1>Data health</h1><div class="gx-card"><h2>Storage</h2>' + (s.unknown ? '<p class="gx-muted">This browser does not report storage use.</p>' : bar(s.pct) + '<p>' + esc(mb(s.usage)) + (s.quota ? ' used of about ' + esc(mb(s.quota)) : '') + ' · engine: ' + esc(s.engine) + (s.limited ? '. This fallback holds only about 5 MB, so save a backup often.' : '') + '</p>') + '<p class="gx-muted">' + itemCount() + ' items in ' + sizes.length + ' collections.</p></div>' +
        '<div class="gx-card"><h2>Backups</h2><p>' + (last ? 'Last backup: ' + esc(new Date(last).toLocaleString()) : 'No backup yet.') + '</p><div class="gx-row"><button class="btn primary" data-save>Save all data…</button><button class="btn" data-move>Move to another device…</button></div>' +
        '<p style="margin-top:10px"><b>Automatic backup folder</b> ' + (canFolder() ? '' : '<span class="gx-muted">(not available in this browser)</span>') + '</p><p class="gx-muted">' + (folder ? 'Backing up to <b>' + esc(folder.name) + '</b>' + (gx.get('folderLast', 0) ? ', last on ' + esc(new Date(gx.get('folderLast')).toLocaleString()) : '') + '. The newest ' + gx.get('folderKeep', 7) + ' files are kept.' : 'Choose a folder and GSD writes a dated backup file there about once a day while it is open.') + '</p><div class="gx-row"><button class="btn" data-pick' + (canFolder() ? '' : ' disabled') + '>' + (folder ? 'Change folder…' : 'Choose folder…') + '</button>' + (folder ? '<button class="btn" data-now>Back up now</button><button class="btn" data-forget>Stop</button>' : '') + '</div></div>' +
        '<div class="gx-card"><h2>What takes space</h2>' + gx.table(['Collection', 'Items', 'Size', ''], sizes.slice(0, 12).map((x) => [esc(x.c), x.n, esc(mb(x.len)), '<div class="gx-bar"><i style="width:' + Math.round((x.len / total) * 100) + '%"></i></div>'])) + '</div>' +
        '<div class="gx-card"><h2>Checks</h2>' + (untitled.length || big.length ? '<ul>' + untitled.map((x) => '<li>' + x[1] + ' untitled item' + (x[1] === 1 ? '' : 's') + ' in ' + esc(x[0]) + '</li>').join('') + big.map((x) => '<li>' + esc(x[0]) + ': “' + esc(x[1]) + '” is ' + esc(mb(x[2])) + '</li>').join('') + '</ul>' : '<p>No untitled or oversized items.</p>') + '</div>' +
        '<div class="gx-card"><h2>Diagnostics</h2><p class="gx-muted">' + errors.length + ' errors recorded in this browser.</p><div class="gx-row"><button class="btn primary" data-sc>Run self-check</button><button class="btn" data-err>Error log</button><button class="btn" data-rep>Copy report</button></div></div>';
      const q = (a) => el.querySelector(a);
      q('[data-save]').onclick = () => K.apps.settings.saveAll();
      q('[data-move]').onclick = moveWizard;
      q('[data-pick]').onclick = async () => { if (await pickFolder()) draw(); };
      if (q('[data-now]')) q('[data-now]').onclick = async () => { await folderBackup(true); draw(); };
      if (q('[data-forget]')) q('[data-forget]').onclick = async () => { await idb('readwrite', (st) => st.delete('dir')); gx.set('folderLast', 0); draw(); };
      q('[data-sc]').onclick = selfCheckDialog; q('[data-err]').onclick = errorDialog; q('[data-rep]').onclick = () => gx.copy(report());
    };
    draw();
  });

  /* ---------- wiring ---------- */
  const r0 = S.render;
  S.render = function () { const out = r0.apply(this, arguments); try { sidebarMeter(); checkReminder(); } catch (e) { console.warn('care', e); } return out; };
  setTimeout(() => { try { autoFolder(); } catch (e) { /* ignore */ } }, 4000);
  setInterval(() => { try { autoFolder(); } catch (e) { /* ignore */ } }, 3600e3);
  [['Data health', 'check', () => gx.go('#/datahealth')], ['Run self-check', 'check', selfCheckDialog], ['Error log', 'bug', errorDialog], ['Move to another device', 'upload', moveWizard], ['Back up to my backup folder now', 'download', () => folderBackup(true)], ['Choose a backup folder', 'download', pickFolder]].forEach(([title, icon, run]) => gx.cmd({ title, icon, group: 'General', run }));
  K.care = { storage, errors, report, selfCheck, folderBackup, moveWizard };
})();
