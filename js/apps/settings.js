/* Settings: appearance, workspaces, data (backup/restore/merge, snapshots, storage), shortcuts, about. */
(function () {
  'use strict';
  const U = K.util, UI = K.ui, esc = U.esc, DB = K.db;

  const counts = (data) => DB.COLS.filter((c) => c !== 'links' && c !== 'workspaces').map((c) => [c, Object.keys(data[c] || {}).length]).filter(([, n]) => n).map(([c, n]) => n + ' ' + c).join(', ') || 'no items';

  const backup = async (withFiles = true) => {
    UI.toast('Preparing backup…', { ms: 1200 });
    const b = await DB.exportBackup(withFiles !== false);
    U.download('gsd-backup-' + U.today() + '.json', JSON.stringify(b), 'application/json');
    DB.setSetting('lastBackup', Date.now());
    UI.toast('Backup downloaded (' + counts(b.data) + ')');
  };
  const readBackupFile = async () => {
    const [f] = await U.pickFiles('.json,application/json');
    if (!f) return null;
    let obj;
    try { obj = JSON.parse(await U.readFile(f)); } catch (e) { UI.toast('That file is not valid JSON', { error: true }); return null; }
    try { DB.validateBackup(obj); } catch (e) { UI.toast(e.message, { error: true, ms: 5000 }); return null; }
    return obj;
  };
  const preRestoreSnapshot = async () => {
    await DB.save();
    await DB.adapter.put('kv', 'snap:' + U.today() + '~before-restore-' + Date.now(), { at: Date.now(), data: U.clone(DB.data), settings: U.clone(DB.settings) });
  };
  const restore = async () => {
    const obj = await readBackupFile();
    if (!obj) return;
    const pm = K.pref('restoreMode');
    const mode = pm !== 'ask' ? pm : await UI.modal({
      title: 'Restore backup',
      body: '<p>Backup from <b>' + esc(obj.exportedAt ? new Date(obj.exportedAt).toLocaleString() : 'unknown date') + '</b> contains ' + esc(counts(obj.data)) + (obj.blobs ? ' and ' + Object.keys(obj.blobs).length + ' stored files' : '') + '.</p><p><b>Replace</b> discards current data. <b>Merge</b> keeps current data and adds or updates items from the backup (newer edit wins).</p><p class="muted sm">A snapshot of your current data is saved first, so either action can be reverted from Settings → Data.</p>',
      actions: [{ label: 'Cancel', value: null }, { label: 'Merge', value: 'merge' }, { label: 'Replace all', danger: true, primary: true, value: 'replace' }]
    });
    if (!mode) return;
    try {
      await preRestoreSnapshot();
      let issues;
      if (mode === 'replace') issues = await DB.importBackup(obj);
      else {
        const merged = U.clone(DB.data);
        let added = 0, updated = 0;
        DB.COLS.forEach((c) => Object.values(obj.data[c] || {}).forEach((it) => {
          if (!it || !it.id) return;
          const cur = merged[c][it.id];
          if (!cur) { merged[c][it.id] = it; added++; } else if ((it.updated || 0) > (cur.updated || 0)) { merged[c][it.id] = it; updated++; }
        }));
        issues = await DB.importBackup({ app: DB.APP_ID, schema: DB.SCHEMA, data: merged, settings: DB.settings, blobs: obj.blobs || {} });
        UI.toast('Merged: ' + added + ' added, ' + updated + ' updated');
      }
      if (mode === 'replace') UI.toast('Backup restored');
      if (issues && issues.length) UI.toast('Repaired ' + issues.length + ' inconsistencies in the backup', { ms: 4000 });
      location.hash = '#/dashboard';
    } catch (e) {
      console.error(e);
      UI.toast('Restore failed: ' + e.message + '. Your data was not changed.', { error: true, ms: 6000 });
    }
  };

  /* Save all data: flush pending edits, then download one file with everything */
  const saveAll = async () => {
    await DB.save();
    await backup(K.pref('backupIncludeFiles'));
  };
  const loadSaved = () => restore();

  /* Sample content: records created by K.seed carry sample:true. Older installs are matched by title. */
  const SAMPLE_TITLES = {
    folders: ['Getting started', 'Work'], projects: ['Website relaunch'],
    tasks: ['Review homepage wireframes', 'Write launch announcement', 'Set up analytics dashboard', 'Collect testimonials', 'Renew passport', 'Plan weekend trip'],
    contacts: ['Ana Fischer', 'Marcus Lee'], events: ['Design review', 'Team standup', 'Launch day', 'Gym'],
    notes: ['Website brief', 'Ideas'], docs: ['Welcome to GSD', 'Welcome to Keystone'], sheets: ['Launch budget'], decks: ['Relaunch kickoff'], bookmarks: ['MDN Web Docs', 'Wikipedia']
  };
  const sampleItems = () => {
    const out = [];
    DB.COLS.forEach((c) => DB.all(c).forEach((it) => { if (it.sample) out.push([c, it]); }));
    if (out.length) return out;
    const welcome = DB.all('docs').find((d) => SAMPLE_TITLES.docs.includes(d.title));
    if (!welcome) return out;
    const t0 = welcome.created;
    Object.keys(SAMPLE_TITLES).forEach((c) => DB.all(c).forEach((it) => { if (SAMPLE_TITLES[c].includes(it.title) && Math.abs(it.created - t0) < 60000) out.push([c, it]); }));
    return out;
  };
  const ORDER = ['links', 'tasks', 'events', 'notes', 'docs', 'sheets', 'decks', 'contacts', 'bookmarks', 'projects', 'files', 'folders'];
  const clearSample = async () => {
    const items = sampleItems();
    if (!items.length) { UI.toast('No sample data found'); return 0; }
    if (K.pref('confirmDelete') && !(await UI.confirm('Remove ' + items.length + ' sample items? Your own items are kept.', { title: 'Clear sample data', ok: 'Clear', danger: true }))) return 0;
    items.sort((a, b) => ORDER.indexOf(a[0]) - ORDER.indexOf(b[0]));
    DB.batch('Clear sample data', () => items.forEach(([c, it]) => { if (DB.get(c, it.id)) DB.remove(c, it.id, { silent: true }); }));
    K.shell.render();
    K.shell.renderNav();
    UI.toast('Removed ' + items.length + ' sample items', { action: { label: 'Undo', run: () => K.shell.undo() } });
    return items.length;
  };

  const TABS = [['general', 'General'], ['prefs', 'Preferences'], ['workspaces', 'Workspaces'], ['data', 'Data & backup'], ['shortcuts', 'Shortcuts'], ['about', 'About']];

  /* Preferences: every entry of K.PREFS, grouped, searchable, resettable */
  function prefs(box) {
    const groups = [];
    K.PREFS.forEach((p) => { if (!groups.includes(p.group)) groups.push(p.group); });
    const ctl = (p) => {
      const v = K.pref(p.key);
      if (p.type === 'bool') return '<input type="checkbox" data-pref="' + p.key + '" id="pf_' + p.key + '"' + (v ? ' checked' : '') + '>';
      if (p.type === 'select') return '<select class="inp" data-pref="' + p.key + '" id="pf_' + p.key + '">' + p.options.map((o) => '<option value="' + esc(o.value) + '"' + (String(o.value) === String(v) ? ' selected' : '') + '>' + esc(o.label) + '</option>').join('') + '</select>';
      if (p.type === 'number') return '<input class="inp" type="number" data-pref="' + p.key + '" id="pf_' + p.key + '" value="' + esc(v) + '" min="' + p.min + '" max="' + p.max + '" step="' + p.step + '">';
      if (p.type === 'color') return '<input type="color" data-pref="' + p.key + '" id="pf_' + p.key + '" value="' + esc(v || '#2f5bea') + '">' + (v ? '<button class="icon-btn sm" data-clear="' + p.key + '" title="Clear">' + K.icon('close') + '</button>' : '');
      return '<input class="inp" data-pref="' + p.key + '" id="pf_' + p.key + '" value="' + esc(v) + '">';
    };
    const changed = (p) => (DB.settings.prefs || {})[p.key] !== undefined && String(K.pref(p.key)) !== String(p.def);
    const draw = () => {
      const q = (box.querySelector('[data-pq]') || {}).value || '';
      const list = K.PREFS.filter((p) => !q || U.fuzzy(q, p.label + ' ' + p.group + ' ' + p.key) > 0);
      const nChanged = K.PREFS.filter(changed).length;
      box.querySelector('[data-plist]').innerHTML = groups.map((g) => {
        const rows = list.filter((p) => p.group === g);
        if (!rows.length) return '';
        return '<div class="pref-group"><h3><span>' + esc(g) + '</span><button class="btn sm" data-reset-g="' + esc(g) + '">Reset</button></h3>' + rows.map((p) => '<div class="pref-row' + (changed(p) ? ' changed' : '') + '" data-key="' + p.key + '"><label for="pf_' + p.key + '">' + esc(p.label) + '</label><div class="ctl">' + ctl(p) + '</div></div>').join('') + '</div>';
      }).join('') || '<div class="empty sm">No matching settings</div>';
      box.querySelector('[data-pcount]').textContent = K.PREFS.length + ' settings · ' + nChanged + ' changed';
    };
    box.innerHTML = '<div class="pref-tools"><input class="inp" type="search" placeholder="Find a setting" data-pq aria-label="Find a setting"><button class="btn" data-reset-all>' + K.icon('refresh') + 'Reset all</button><button class="btn" data-pexport>' + K.icon('download') + 'Export</button><button class="btn" data-pimport>' + K.icon('upload') + 'Import</button><span class="pref-count" data-pcount></span></div><div data-plist></div>';
    box.querySelector('[data-pq]').addEventListener('input', draw);
    box.addEventListener('change', (e) => {
      const el = e.target.closest('[data-pref]');
      if (!el) return;
      const p = K.prefDef(el.dataset.pref);
      let v = p.type === 'bool' ? el.checked : p.type === 'number' ? (el.value === '' ? p.def : U.clamp(+el.value, p.min, p.max)) : el.value;
      if (p.type === 'number') el.value = v;
      K.setPref(p.key, v);
      if (p.key === 'accentOverride' || p.key === 'undoDepth') K.shell.applyTheme();
      const row = el.closest('.pref-row');
      if (row) row.classList.toggle('changed', changed(p));
      box.querySelector('[data-pcount]').textContent = K.PREFS.length + ' settings · ' + K.PREFS.filter(changed).length + ' changed';
      if (p.type === 'color') draw();
    });
    box.addEventListener('click', async (e) => {
      const dl = e.target.closest('[data-snapdl]');
      if (dl) {
        const snap = await DB.adapter.get('kv', dl.dataset.snapdl);
        if (!snap) return UI.toast('Snapshot not found', { error: true });
        const obj = { app: 'gsd-workspace', version: 1, exportedAt: new Date(snap.at || Date.now()).toISOString(), data: snap.data, settings: snap.settings };
        U.download('gsd-' + dl.dataset.snapdl.replace(/[^\w.-]+/g, '-') + '.json', JSON.stringify(obj), 'application/json');
        return;
      }
      const del = e.target.closest('[data-snapdel]');
      if (del) {
        if (!(await UI.confirm('Delete snapshot ' + del.dataset.snapdel.replace('snap:', '') + '? This cannot be undone.', { ok: 'Delete', danger: true }))) return;
        await DB.adapter.del('kv', del.dataset.snapdel); UI.toast('Snapshot deleted'); K.shell.render(); return;
      }
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.clear) { K.setPref(b.dataset.clear, undefined); K.shell.applyTheme(); draw(); }
      if (b.dataset.resetG) { K.resetPrefs(b.dataset.resetG); K.shell.applyTheme(); draw(); UI.toast(b.dataset.resetG + ' reset'); }
      if (b.hasAttribute('data-reset-all')) { if (!(await UI.confirm('Reset all ' + K.PREFS.length + ' preferences to defaults?', { ok: 'Reset' }))) return; K.resetPrefs(); K.shell.applyTheme(); draw(); }
      if (b.hasAttribute('data-pexport')) U.download('gsd-preferences.json', JSON.stringify({ app: 'gsd-preferences', prefs: DB.settings.prefs || {} }, null, 2), 'application/json');
      if (b.hasAttribute('data-pimport')) {
        const [f] = await U.pickFiles('.json,application/json');
        if (!f) return;
        try {
          const o = JSON.parse(await U.readFile(f));
          if (!o || o.app !== 'gsd-preferences' || typeof o.prefs !== 'object') throw new Error('Not a GSD preferences file');
          const clean = {};
          Object.keys(o.prefs).forEach((k) => { if (K.prefDef(k)) clean[k] = o.prefs[k]; });
          DB.setSetting('prefs', clean); K.shell.applyTheme(); draw(); UI.toast('Imported ' + Object.keys(clean).length + ' settings');
        } catch (x) { UI.toast(x.message, { error: true }); }
      }
    });
    draw();
  }

  const dataButtons = () => '<div class="btn-row"><button class="btn primary" data-saveall>' + K.icon('save') + 'Save all data</button><button class="btn" data-loadsaved>' + K.icon('upload') + 'Load saved data</button><button class="btn" data-clearsample>' + K.icon('eraser') + 'Clear sample data</button></div>';
  const bindDataButtons = (box) => {
    box.querySelector('[data-saveall]').onclick = saveAll;
    box.querySelector('[data-loadsaved]').onclick = loadSaved;
    box.querySelector('[data-clearsample]').onclick = clearSample;
  };

  function general(box) {
    box.innerHTML = `
      <div class="set-sec"><h3>Theme</h3><div class="seg" data-theme>${['auto', 'light', 'dark'].map((t) => '<button data-v="' + t + '" class="' + (DB.settings.theme === t ? 'on' : '') + '">' + t[0].toUpperCase() + t.slice(1) + '</button>').join('')}</div></div>
      <div class="set-sec"><h3>Week starts on</h3><div class="seg" data-week><button data-v="1" class="${DB.settings.weekStart === 1 ? 'on' : ''}">Monday</button><button data-v="0" class="${DB.settings.weekStart === 0 ? 'on' : ''}">Sunday</button></div></div>
      <div class="set-sec"><h3>Calculator angle mode</h3><div class="seg" data-calc><button data-v="deg" class="${DB.settings.calcMode !== 'rad' ? 'on' : ''}">Degrees</button><button data-v="rad" class="${DB.settings.calcMode === 'rad' ? 'on' : ''}">Radians</button></div></div>
      <div class="set-sec"><h3>Your data</h3>${dataButtons()}</div>
      <div class="set-sec"><h3>Sample content</h3><p>Example documents, tasks, events and more.</p><div class="btn-row"><button class="btn" data-sample>${K.icon('plus')}Add sample content</button></div></div>`;
    box.querySelector('[data-theme]').onclick = (e) => { const b = e.target.closest('[data-v]'); if (!b) return; DB.setSetting('theme', b.dataset.v); K.shell.applyTheme(); K.shell.render(); };
    box.querySelector('[data-week]').onclick = (e) => { const b = e.target.closest('[data-v]'); if (!b) return; DB.setSetting('weekStart', +b.dataset.v); K.shell.render(); };
    box.querySelector('[data-calc]').onclick = (e) => { const b = e.target.closest('[data-v]'); if (!b) return; DB.setSetting('calcMode', b.dataset.v); K.shell.render(); };
    box.querySelector('[data-sample]').onclick = () => { K.seed(); UI.toast('Sample content added'); };
    bindDataButtons(box);
  }

  function workspaces(box) {
    const list = DB.all('workspaces').sort((a, b) => a.created - b.created);
    const active = DB.settings.activeWorkspace;
    box.innerHTML = '<div class="set-sec"><p>Workspaces are separate layouts over the same data: each has its own apps and order in the sidebar, dashboard widgets and accent color.</p><button class="btn primary" data-new>' + K.icon('plus') + 'New workspace</button></div>' + list.map((w) => `
      <div class="card set-sec" data-w="${w.id}">
        <div class="card-head"><span class="dot" style="background:${esc(w.accent)};width:12px;height:12px"></span><h3 style="text-transform:none;letter-spacing:0;font-size:14px;color:var(--text)">${esc(w.title)}${w.id === active ? ' <span class="badge">ACTIVE</span>' : ''}</h3>
          ${w.id !== active ? '<button class="btn sm" data-act-w>Switch</button>' : ''}<button class="btn sm" data-ren>Rename</button><button class="btn sm" data-dup>Duplicate</button>${list.length > 1 ? '<button class="btn sm" data-del>Delete</button>' : ''}</div>
        <div class="card-body">
          <div class="field" style="margin-bottom:10px"><span>Accent</span>${UI.fieldHtml({ name: 'accent', label: '', type: 'color', value: w.accent }).replace(/<label[^>]*><span><\/span>|<\/label>$/g, '')}</div>
          <div class="field"><span>Apps (checked apps show in the sidebar; arrows change order)</span></div>
          <div class="ws-apps">${w.apps.concat(K.defaultApps().filter((a) => !w.apps.includes(a))).filter((a) => K.apps[a]).map((a) => { const on = w.apps.includes(a); const i = w.apps.indexOf(a); return '<div class="ws-app' + (on ? '' : ' off') + '" data-a="' + a + '"><input type="checkbox"' + (on ? ' checked' : '') + ' data-tog aria-label="Show ' + esc(K.apps[a].title) + '">' + K.icon(K.apps[a].icon) + '<span>' + esc(K.apps[a].title) + '</span>' + (on ? '<button class="icon-btn sm" data-up' + (i === 0 ? ' disabled' : '') + ' title="Move up">' + K.icon('up') + '</button><button class="icon-btn sm" data-down' + (i === w.apps.length - 1 ? ' disabled' : '') + ' title="Move down">' + K.icon('down') + '</button>' : '') + '</div>'; }).join('')}</div>
        </div>
      </div>`).join('');
    UI.bindSwatches(box);
    box.querySelector('[data-new]').onclick = async () => {
      const name = await UI.prompt('Workspace name', 'New workspace', { ok: 'Create' });
      if (!name) return;
      const w = DB.create('workspaces', { title: name, apps: K.defaultApps(), widgets: K.defaultWidgets(), accent: U.colorList[DB.count('workspaces') % U.colorList.length] }, { label: 'New workspace' });
      K.shell.switchWorkspace(w.id);
    };
    box.addEventListener('change', (e) => {
      const card = e.target.closest('[data-w]'); if (!card) return;
      const w = DB.get('workspaces', card.dataset.w);
      if (e.target.name === 'accent') { DB.update('workspaces', w.id, { accent: e.target.value }, { label: 'Accent' }); K.shell.applyTheme(); }
      if (e.target.matches('[data-tog]')) {
        const a = e.target.closest('[data-a]').dataset.a;
        let apps = w.apps.slice();
        if (e.target.checked) apps.push(a); else apps = apps.filter((x) => x !== a);
        if (!apps.length) { UI.toast('Keep at least one app'); e.target.checked = true; return; }
        DB.update('workspaces', w.id, { apps }, { label: 'Workspace apps' });
      }
    });
    box.addEventListener('click', async (e) => {
      const card = e.target.closest('[data-w]'); if (!card) return;
      const w = DB.get('workspaces', card.dataset.w);
      const b = e.target.closest('button'); if (!b) return;
      const row = b.closest('[data-a]');
      if (row && (b.hasAttribute('data-up') || b.hasAttribute('data-down'))) {
        const apps = w.apps.slice(); const i = apps.indexOf(row.dataset.a); const j = i + (b.hasAttribute('data-up') ? -1 : 1);
        if (j < 0 || j >= apps.length) return;
        [apps[i], apps[j]] = [apps[j], apps[i]];
        DB.update('workspaces', w.id, { apps }, { label: 'Reorder apps' });
      }
      if (b.hasAttribute('data-act-w')) K.shell.switchWorkspace(w.id);
      if (b.hasAttribute('data-ren')) { const n = await UI.prompt('Workspace name', w.title, { ok: 'Rename' }); if (n) DB.update('workspaces', w.id, { title: n }, { label: 'Rename workspace' }); }
      if (b.hasAttribute('data-dup')) { const c = DB.duplicate('workspaces', w.id); if (c) UI.toast('Workspace duplicated'); }
      if (b.hasAttribute('data-del')) {
        if (!(await UI.confirm('Delete workspace "' + w.title + '"? Your data is not affected.', { ok: 'Delete', danger: true }))) return;
        DB.remove('workspaces', w.id, { label: 'Delete workspace' });
        if (DB.settings.activeWorkspace === w.id) K.shell.switchWorkspace(DB.all('workspaces')[0].id);
      }
    });
  }

  async function data(box) {
    const u = await DB.usage();
    const snaps = await DB.listSnapshots();
    const fileBytes = DB.all('files').reduce((s, f) => s + (f.size || 0), 0);
    box.innerHTML = `
      <div class="set-sec"><h3>Storage</h3>
        <p>Data is stored only in this browser (${esc(DB.adapter.name)}). Nothing is sent anywhere. Items: ${esc(counts(DB.data))}. Data size ${U.fmtBytes(u.bytes)}, files ${U.fmtBytes(fileBytes)}${u.quota && u.quota.quota ? ' · browser quota used ' + U.fmtBytes(u.quota.usage || 0) + ' of ' + U.fmtBytes(u.quota.quota) : ''}.</p>
        ${DB.adapter.name.startsWith('memory') ? '<p style="color:var(--danger)"><b>Warning:</b> this browser blocked local storage, so changes will be lost when the page closes. Export a backup before leaving.</p>' : ''}
        <table class="tool-tbl" style="max-width:640px;margin:8px 0"><tr><th>Collection</th><th>Items</th><th>Size</th><th style="width:40%"></th></tr>${(() => { const rows = Object.keys(DB.data).map((c) => [c, Object.keys(DB.data[c]).length, JSON.stringify(DB.data[c]).length]); const mx = Math.max(1, ...rows.map((r) => r[2])); return rows.sort((a, b) => b[2] - a[2]).map((r) => '<tr><td>' + esc(r[0]) + '</td><td>' + r[1] + '</td><td>' + U.fmtBytes(r[2]) + '</td><td><div style="height:8px;background:var(--accent);width:' + Math.max(1, Math.round(r[2] / mx * 100)) + '%"></div></td></tr>').join(''); })()}</table>
        <p class="muted sm">Last backup: ${DB.settings.lastBackup ? U.ago(DB.settings.lastBackup) : 'never'}</p>
        ${navigator.storage && navigator.storage.persist ? '<button class="btn sm" data-persist>Request persistent storage</button>' : ''}
      </div>
      <div class="set-sec"><h3>Save and load</h3>${dataButtons()}</div>
      <div class="set-sec"><h3>Backup &amp; restore</h3><p>A backup is a single JSON file with every item, setting and uploaded file.</p>
        <div class="btn-row"><button class="btn primary" data-backup>${K.icon('download')}Export full backup</button><button class="btn" data-backup-lite>${K.icon('download')}Export without files</button><button class="btn" data-restore>${K.icon('upload')}Restore or merge…</button></div></div>
      <div class="set-sec"><h3>Automatic snapshots</h3><p>A data snapshot is taken once per day (last 7 kept) and before every restore. Uploaded file contents are not part of snapshots.</p>
        <div class="row-list" style="max-width:640px">${snaps.length ? snaps.map((k) => '<div class="r"><span class="t">' + esc(k.replace('snap:', '').replace(/~before-restore-(\d+)/, (_, t) => ' · before restore ' + new Date(+t).toLocaleTimeString())) + '</span><button class="btn sm" data-snap="' + esc(k) + '">Restore</button> <button class="btn sm" data-snapdl="' + esc(k) + '" title="Download as backup file">' + K.icon('download') + '</button> <button class="btn sm" data-snapdel="' + esc(k) + '" title="Delete snapshot">' + K.icon('trash') + '</button></div>').join('') : '<div class="muted sm">No snapshots yet</div>'}</div>
        <div class="btn-row" style="margin-top:8px"><button class="btn sm" data-snapnow>Take snapshot now</button></div></div>
      <div class="set-sec"><h3>Integrity check</h3><p>Scan all data for broken links, orphaned items and malformed records, and repair them.</p><button class="btn" data-check>${K.icon('check')}Run check</button> <span class="sm" data-checkres></span></div>
      <div class="set-sec"><h3>Danger zone</h3><p>Erase every item, setting, snapshot and file stored by GSD in this browser.</p><button class="btn danger" data-wipe>${K.icon('trash')}Erase all data</button></div>`;
    const q = (s) => box.querySelector(s);
    q('[data-backup]').onclick = () => backup(true);
    bindDataButtons(box);
    q('[data-backup-lite]').onclick = async () => { const b = await DB.exportBackup(false); U.download('gsd-backup-' + U.today() + '-nofiles.json', JSON.stringify(b), 'application/json'); DB.setSetting('lastBackup', Date.now()); };
    q('[data-restore]').onclick = restore;
    if (q('[data-persist]')) q('[data-persist]').onclick = async () => { const ok = await navigator.storage.persist(); UI.toast(ok ? 'Storage marked persistent' : 'The browser declined persistent storage'); };
    q('[data-snapnow]').onclick = async () => { await DB.save(); await DB.adapter.put('kv', 'snap:' + U.today() + '~manual-' + Date.now(), { at: Date.now(), data: U.clone(DB.data), settings: U.clone(DB.settings) }); UI.toast('Snapshot saved'); K.shell.render(); };
    box.addEventListener('click', async (e) => {
      const s = e.target.closest('[data-snap]');
      if (!s) return;
      if (!(await UI.confirm('Restore snapshot ' + s.dataset.snap.replace('snap:', '') + '? Current data is snapshotted first.', { ok: 'Restore' }))) return;
      try { await preRestoreSnapshot(); await DB.restoreSnapshot(s.dataset.snap); UI.toast('Snapshot restored'); } catch (x) { UI.toast(x.message, { error: true }); }
    });
    q('[data-check]').onclick = async () => {
      const copy = U.clone(DB.data);
      const issues = DB.repair(copy, U.clone(DB.settings));
      const missing = [];
      for (const f of DB.all('files')) { const b = await DB.getBlob(f.id); if (!b) missing.push(f.title); }
      if (!issues.length && !missing.length) { q('[data-checkres]').textContent = '✓ No problems found across ' + Object.values(DB.data).reduce((s, c) => s + Object.keys(c).length, 0) + ' records.'; return; }
      await preRestoreSnapshot();
      await DB.importBackup({ app: DB.APP_ID, schema: DB.SCHEMA, data: copy, settings: DB.settings, blobs: {} });
      q('[data-checkres]').textContent = 'Repaired ' + issues.length + ' issue(s).' + (missing.length ? ' Missing file contents: ' + missing.join(', ') : '');
    };
    q('[data-wipe]').onclick = async () => {
      const v = await UI.prompt('Type ERASE to confirm', '', { title: 'Erase all data', ok: 'Erase' });
      if (v !== 'ERASE') return v !== null && UI.toast('Not erased');
      await DB.wipe();
      location.hash = '#/dashboard';
      location.reload();
    };
  }

  K.register({
    key: 'settings', title: 'Settings', icon: 'settings', manualRefresh: true,
    render(view, r) {
      const tab = r.q.get('tab') || 'general';
      const el = U.h('<div class="page" style="max-width:960px"><div class="set-tabs">' + TABS.map(([k, l]) => '<a href="#/settings?tab=' + k + '" class="' + (k === tab ? 'on' : '') + '">' + l + '</a>').join('') + '</div><div data-body></div></div>');
      view.appendChild(el);
      const body = el.querySelector('[data-body]');
      if (tab === 'workspaces') workspaces(body);
      else if (tab === 'data') data(body);
      else if (tab === 'prefs') prefs(body);
      else if (tab === 'shortcuts') {
        body.innerHTML = '<input class="inp" type="search" data-kq placeholder="Filter ' + K.shell.shortcuts.length + ' shortcuts" aria-label="Filter shortcuts" style="max-width:360px;margin-bottom:10px"><table class="kbd-table" data-kt></table><div class="btn-row" style="margin-top:10px"><button class="btn sm" data-kprint>' + K.icon('print') + 'Print cheat sheet</button></div>';
        const draw = () => { const v = body.querySelector('[data-kq]').value.toLowerCase(); const rows = K.shell.shortcuts.filter(([k, d]) => !v || (k + ' ' + d).toLowerCase().includes(v)); body.querySelector('[data-kt]').innerHTML = rows.map(([k, d]) => '<tr><td><kbd>' + esc(k) + '</kbd></td><td>' + esc(d) + '</td></tr>').join('') || '<tr><td class="muted">No shortcuts match</td></tr>'; };
        body.querySelector('[data-kq]').oninput = draw; draw();
        body.querySelector('[data-kprint]').onclick = () => window.print();
      }
      else if (tab === 'about') body.innerHTML = '<div class="set-sec"><h3>GSD</h3><p>Offline productivity workspace. Version 5.0.0 · data schema ' + DB.SCHEMA + '.</p><p>Runs entirely from local files with no network access, external fonts, CDNs or tracking. Storage engine: ' + esc(DB.adapter.name) + '.</p><p class="muted sm">Apps: ' + Object.values(K.apps).filter((a) => !['search', 'settings'].includes(a.key)).map((a) => a.title).join(', ') + '.</p></div>';
      else general(body);
    },
    onChange(ev) { if (ev.col === 'workspaces' || ev.type === 'history') K.shell.render(); },
    backup, restore, saveAll, loadSaved, clearSample, sampleItems
  });
})();
