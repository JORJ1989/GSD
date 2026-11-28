/* Application shell: registry, router, navigation, workspaces, command palette, shortcuts, theme. */
(function () {
  'use strict';
  const U = K.util;
  const esc = U.esc;
  const S = (K.shell = {});
  K.commands = [];

  K.register = (app) => { K.apps[app.key] = app; (app.commands || []).forEach((c) => K.commands.push(Object.assign({ group: app.title }, c))); };
  K.type = (col, t) => { K.types[col] = Object.assign({ href: (id) => '#/' + t.app + '/' + id, text: () => '' }, t); };
  K.cmd = (c) => K.commands.push(c);

  K.CORE_APPS = ['dashboard', 'docs', 'sheets', 'slides', 'calendar', 'tasks', 'notes', 'projects', 'calculator', 'tools', 'contacts', 'bookmarks', 'files'];
  K.defaultApps = () => K.CORE_APPS.concat(K.rec ? Object.keys(K.rec.defs) : []);
  K.NAV_GROUPS = ['Workspace', 'Work', 'Business', 'Teams', 'Knowledge', 'Studio', 'Money', 'Admin', 'Life', 'Lifestyle', 'Health', 'Home'];
  K.defaultWidgets = () => [
    { type: 'clock', size: 1 }, { type: 'agenda', size: 1 }, { type: 'tasks', size: 1 },
    { type: 'projects', size: 1 }, { type: 'recent', size: 1 }, { type: 'quicknote', size: 1 },
    { type: 'pinned', size: 1 }, { type: 'stats', size: 1 }
  ];

  /* ---------- Workspaces ---------- */
  S.ws = () => K.db.get('workspaces', K.db.settings.activeWorkspace) || K.db.all('workspaces')[0] || null;
  S.ensureWorkspace = () => {
    if (!K.db.count('workspaces')) {
      const w = K.db.create('workspaces', { title: 'Personal', apps: K.defaultApps(), widgets: K.defaultWidgets(), accent: '#2f5bea' }, { silent: true });
      K.db.history.undo.length = 0;
      K.db.setSetting('activeWorkspace', w.id);
    }
    if (!K.db.get('workspaces', K.db.settings.activeWorkspace)) K.db.setSetting('activeWorkspace', K.db.all('workspaces')[0].id);
    if (!K.db.settings.appsV2) {
      K.db.all('workspaces').forEach((w) => {
        if (Array.isArray(w.apps) && !w.apps.includes('tools')) {
          const a = w.apps.slice(); const i = a.indexOf('calculator');
          a.splice(i >= 0 ? i + 1 : a.length, 0, 'tools');
          K.db.update('workspaces', w.id, { apps: a }, { silent: true });
        }
      });
      K.db.history.undo.length = 0;
      K.db.setSetting('appsV2', true);
    }
    if (!K.db.settings.appsV3 && K.rec) {
      const extra = Object.keys(K.rec.defs);
      K.db.all('workspaces').forEach((w) => {
        if (!Array.isArray(w.apps)) return;
        const add = extra.filter((k) => !w.apps.includes(k));
        if (add.length) K.db.update('workspaces', w.id, { apps: w.apps.concat(add) }, { silent: true });
      });
      K.db.history.undo.length = 0;
      K.db.setSetting('appsV3', true);
    }
    if (K.rec) {
      /* later releases: add apps that this data has never seen, but never re-add apps the user removed */
      const all = Object.keys(K.rec.defs);
      const known = Array.isArray(K.db.settings.recKnown) ? K.db.settings.recKnown : all.filter((k) => !K.rec.defs[k].since);
      const fresh = all.filter((k) => !known.includes(k));
      if (fresh.length) {
        K.db.all('workspaces').forEach((w) => {
          if (!Array.isArray(w.apps)) return;
          const add = fresh.filter((k) => !w.apps.includes(k));
          if (add.length) K.db.update('workspaces', w.id, { apps: w.apps.concat(add) }, { silent: true });
        });
        K.db.history.undo.length = 0;
      }
      if (fresh.length || !Array.isArray(K.db.settings.recKnown)) K.db.setSetting('recKnown', known.concat(fresh));
    }
  };
  S.switchWorkspace = (id) => {
    if (!K.db.get('workspaces', id)) return;
    K.db.setSetting('activeWorkspace', id);
    S.applyTheme();
    S.renderNav();
    const w = S.ws();
    if (!w.apps.includes(S.route.app) && !['settings', 'search', 'apps'].includes(S.route.app)) location.hash = '#/' + (w.apps[0] || 'dashboard');
    else S.render();
  };
  S.visibleApps = () => { const w = S.ws(); return (w ? w.apps : K.defaultApps()).filter((k) => K.apps[k]); };

  /* ---------- Theme ---------- */
  S.applyTheme = () => {
    const t = K.db.settings.theme;
    const dark = t === 'dark' || (t === 'auto' && window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches);
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    const w = S.ws();
    /* '#2f5bea' was the stored default before 4.2: leave it to the theme so light and dark each get a tuned accent */
    const acc = w && w.accent && String(w.accent).toLowerCase() !== '#2f5bea' ? w.accent : '';
    if (acc) document.documentElement.style.setProperty('--accent', acc); else document.documentElement.style.removeProperty('--accent');
    if (K.applyPrefs) K.applyPrefs();
  };
  S.toggleTheme = () => {
    const cur = document.documentElement.dataset.theme;
    K.db.setSetting('theme', cur === 'dark' ? 'light' : 'dark');
    S.applyTheme();
  };

  /* ---------- Routing ---------- */
  S.route = { app: 'dashboard', id: null, q: new URLSearchParams() };
  S.parseHash = () => {
    const h = location.hash.replace(/^#\/?/, '');
    const [path, qs] = h.split('?');
    const parts = path.split('/').filter(Boolean).map(decodeURIComponent);
    return { app: parts[0] || '', id: parts[1] || null, q: new URLSearchParams(qs || '') };
  };
  S.go = (app, id) => { location.hash = '#/' + app + (id ? '/' + encodeURIComponent(id) : ''); };
  S.render = () => {
    const r = S.parseHash();
    if (!r.app || (!K.apps[r.app])) { location.replace('#/' + S.startRoute()); return; }
    S.route = r;
    const app = K.apps[r.app];
    const view = document.getElementById('view');
    const scroll = S._lastRenderKey === r.app + '/' + r.id ? view.scrollTop : 0;
    S._lastRenderKey = r.app + '/' + r.id;
    if (S.cleanup) { try { S.cleanup(); } catch (e) { console.error(e); } S.cleanup = null; }
    view.innerHTML = '';
    view.className = 'view-' + r.app;
    document.getElementById('tb-title').textContent = app.title;
    document.title = (r.id && app.docTitle ? app.docTitle(r.id) + ' · ' : '') + app.title + ' · GSD';
    if (r.app !== 'settings') try { localStorage.setItem('gsd-last-route', location.hash); } catch (e) { /* ignore */ }
    U.$$('#nav .nav-item, .sb-foot .nav-item').forEach((n) => n.classList.toggle('on', n.dataset.app === r.app));
    const onNav = document.querySelector('#nav .nav-item.on'); if (onNav && onNav.closest('.nav-group.closed')) onNav.closest('.nav-group').classList.remove('closed');
    if (K.pref('closeSidebarOnNav')) document.getElementById('app').classList.remove('sb-open');
    try {
      const c = app.render(view, r);
      if (typeof c === 'function') S.cleanup = c;
    } catch (e) {
      console.error(e);
      view.innerHTML = '<div class="empty big"><p>Something went wrong rendering this view.</p><pre class="err">' + esc(e.stack || e.message) + '</pre></div>';
    }
    K.hydrateIcons(view);
    view.scrollTop = scroll;
    S.updateHistoryButtons();
  };
  S.refresh = () => S.render();
  S.startRoute = () => {
    const sp = K.pref('startApp'), apps = S.visibleApps();
    let last = '';
    try { last = localStorage.getItem('gsd-last-route') || ''; } catch (e) { /* ignore */ }
    if (sp === 'last' && last && !S._booted) { const a = last.replace(/^#\/?/, '').split(/[/?]/)[0]; if (K.apps[a] && apps.concat(['settings', 'search', 'apps']).includes(a)) { S._booted = true; return last.replace(/^#\/?/, ''); } }
    S._booted = true;
    if (sp !== 'last' && K.apps[sp]) return sp;
    return apps[0] || 'dashboard';
  };
  S.saveNow = () => K.db.save().then(() => { if (K.pref('saveToast')) K.ui.toast('Saved', { ms: 1000 }); });

  /* ---------- Navigation ---------- */
  S.renderNav = () => {
    const nav = document.getElementById('nav');
    const vis = S.visibleApps();
    const item = (k) => { const a = K.apps[k]; const i = vis.indexOf(k); return '<a class="nav-item" href="#/' + k + '" data-app="' + k + '" title="' + esc(a.title) + (i < 9 ? ' (Alt+' + (i + 1) + ')' : '') + '">' + K.icon(a.icon) + '<span>' + esc(a.title) + '</span></a>'; };
    const groups = {};
    vis.forEach((k) => { const g = K.apps[k].group || 'Workspace'; (groups[g] = groups[g] || []).push(k); });
    const order = K.NAV_GROUPS.filter((g) => groups[g]).concat(Object.keys(groups).filter((g) => !K.NAV_GROUPS.includes(g)));
    const flat = !K.pref('navGroups') || order.length < 2;
    const col = S.navCollapsed();
    const activeGroup = K.apps[S.route.app] && (K.apps[S.route.app].group || 'Workspace');
    nav.innerHTML = (Object.keys(K.rec ? K.rec.defs : {}).length ? '<a class="nav-item" href="#/apps" data-app="apps" title="All apps">' + K.icon('apps') + '<span>All apps</span></a>' : '') + (flat ? vis.map(item).join('') : order.map((g) => {
      const closed = g === activeGroup ? false : col[g] !== undefined ? col[g] : g !== 'Workspace';
      return '<div class="nav-group' + (closed ? ' closed' : '') + '" data-g="' + esc(g) + '"><button class="nav-gh" aria-expanded="' + !closed + '">' + K.icon('down') + '<span>' + esc(g) + '</span><em>' + groups[g].length + '</em></button><div class="nav-gb">' + groups[g].map(item).join('') + '</div></div>';
    }).join(''));
    const sel = document.getElementById('ws-select');
    sel.innerHTML = K.db.all('workspaces').sort((a, b) => a.created - b.created).map((w) => '<option value="' + w.id + '"' + (w.id === K.db.settings.activeWorkspace ? ' selected' : '') + '>' + esc(w.title || 'Workspace') + '</option>').join('') + '<option value="__manage">Manage workspaces…</option>';
    U.$$('#nav .nav-item').forEach((n) => n.classList.toggle('on', n.dataset.app === S.route.app));
    S.renderPinned();
  };
  S.navCollapsed = () => { try { return JSON.parse(localStorage.getItem('gsd-nav-groups') || '{}') || {}; } catch (e) { return {}; } };
  document.addEventListener('click', (e) => {
    const h = e.target.closest && e.target.closest('#nav .nav-gh');
    if (!h) return;
    const g = h.parentElement; const closed = !g.classList.contains('closed');
    g.classList.toggle('closed', closed); h.setAttribute('aria-expanded', String(!closed));
    const c = S.navCollapsed(); c[g.dataset.g] = closed;
    try { localStorage.setItem('gsd-nav-groups', JSON.stringify(c)); } catch (x) { /* ignore */ }
  });
  S.renderPinned = () => {
    const box = document.getElementById('pinned');
    const items = [];
    Object.keys(K.types).forEach((col) => K.db.all(col).forEach((it) => { if (it.pinned) items.push({ col, it }); }));
    items.sort((a, b) => (a.it.title || '').localeCompare(b.it.title || ''));
    box.innerHTML = items.length ? items.map(({ col, it }) => '<a class="nav-item sub" href="' + K.types[col].href(it.id) + '">' + K.icon(K.types[col].icon) + '<span>' + esc(K.types[col].title(it) || 'Untitled') + '</span></a>').join('') : '<div class="muted sm pad-x">Pin items from their menu</div>';
    box.previousElementSibling.style.display = '';
  };

  /* ---------- Actions ---------- */
  S.newItem = (appKey) => {
    const app = K.apps[appKey || S.route.app];
    if (app && app.create) return app.create();
    // fallback: offer a chooser
    S.quickCreate();
  };
  S.quickCreate = () => {
    const opts = S.visibleApps().filter((k) => K.apps[k].create);
    K.ui.menu(document.querySelector('.tb-new'), opts.map((k) => ({ label: 'New ' + (K.apps[k].noun || K.apps[k].title), icon: K.apps[k].icon, run: () => { location.hash = '#/' + k; setTimeout(() => K.apps[k].create(), 0); } })));
  };
  S.undo = () => {
    if (document.activeElement && U.isTyping()) document.activeElement.blur();
    const r = K.db.undo();
    if (!K.pref('undoToast')) return;
    if (r) K.ui.toast('Undid ' + (typeof r === 'string' ? r.toLowerCase() : 'change'), { ms: 1500 });
    else K.ui.toast('Nothing to undo', { ms: 1200 });
  };
  S.redo = () => {
    if (document.activeElement && U.isTyping()) document.activeElement.blur();
    const r = K.db.redo();
    if (!K.pref('undoToast')) return;
    if (r) K.ui.toast('Redid ' + (typeof r === 'string' ? r.toLowerCase() : 'change'), { ms: 1500 });
    else K.ui.toast('Nothing to redo', { ms: 1200 });
  };
  S.updateHistoryButtons = () => {
    const u = document.getElementById('btn-undo'), r = document.getElementById('btn-redo');
    if (u) u.disabled = !K.db.canUndo();
    if (r) r.disabled = !K.db.canRedo();
  };
  S.setSaveStatus = (s) => {
    const el = document.getElementById('save-status');
    const map = { idle: '', pending: 'Unsaved', saving: 'Saving…', saved: 'Saved', error: 'Save failed' };
    el.textContent = map[s] || '';
    el.className = 's-' + s;
    el.title = s === 'error' ? 'Saving failed: ' + ((K.db.lastError && K.db.lastError.message) || 'storage error') + '. Click to retry.' : 'Autosave (' + (K.db.adapter ? K.db.adapter.name : '') + ')';
  };

  /* ---------- Implicit relations ---------- */
  K.findByTitle = (title) => {
    const t = String(title || '').trim().toLowerCase();
    if (!t) return null;
    for (const col of Object.keys(K.types)) {
      if (col === 'files') continue;
      const it = K.db.all(col).find((x) => (K.types[col].title(x) || '').trim().toLowerCase() === t);
      if (it) return col + ':' + it.id;
    }
    return null;
  };
  const wikiTargets = (text) => { const out = []; String(text || '').replace(/\[\[([^\]]+)\]\]/g, (_, t) => { out.push(t); }); return out; };
  const itemText = (col, it) => (col === 'notes' ? it.body : col === 'docs' ? it.html : col === 'tasks' ? it.notes : col === 'projects' ? it.description : col === 'events' ? it.notes : K.types[col] && K.types[col].text && K.rec && K.rec.defs[K.types[col].app] ? K.types[col].text(it) : '') || '';
  K.relations = (col, id) => {
    const out = new Set();
    const it = K.db.get(col, id);
    if (!it) return [];
    if (col === 'projects') K.db.all('tasks').forEach((t) => { if (t.projectId === id) out.add('tasks:' + t.id); });
    if (col === 'tasks' && it.projectId && K.db.get('projects', it.projectId)) out.add('projects:' + it.projectId);
    if (it.folderId && K.db.get('folders', it.folderId)) out.add('folders:' + it.folderId);
    // outgoing wiki links
    wikiTargets(itemText(col, it)).forEach((t) => { const r = K.findByTitle(t); if (r && r !== col + ':' + id) out.add(r); });
    // incoming wiki links (backlinks)
    const myTitle = (K.types[col].title(it) || '').trim().toLowerCase();
    if (myTitle) ['notes', 'docs', 'tasks', 'projects', 'events'].concat(K.rec ? Object.values(K.rec.defs).filter((d) => d.wiki).map((d) => d.col) : []).forEach((c) => K.db.all(c).forEach((x) => {
      if (c === col && x.id === id) return;
      if (wikiTargets(itemText(c, x)).some((t) => t.trim().toLowerCase() === myTitle)) out.add(c + ':' + x.id);
    }));
    K.db.linksOf(col + ':' + id).forEach((r) => out.delete(r));
    return Array.from(out).filter((r) => K.types[K.db.parseRef(r).col]);
  };

  /* ---------- Command palette ---------- */
  S.palette = (initial = '') => {
    if (S._palette) return;
    const el = U.h('<div class="palette-wrap"><div class="palette" role="dialog" aria-label="Command palette"><div class="pal-in">' + K.icon('search') + '<input placeholder="Search items or type > for commands" aria-label="Command"></div><div class="pal-list" role="listbox"></div><div class="pal-foot"><span><kbd>↑↓</kbd> move</span><span><kbd>Enter</kbd> open</span><span><kbd>></kbd> commands</span><span><kbd>Esc</kbd> close</span></div></div></div>');
    document.getElementById('overlay-root').appendChild(el);
    S._palette = el;
    const inp = el.querySelector('input'), list = el.querySelector('.pal-list');
    let rows = [], sel = 0;
    const close = () => { el.remove(); S._palette = null; };
    const cmds = () => K.commands.filter((c) => !c.when || c.when());
    const draw = () => {
      const v = inp.value;
      const cmdOnly = v.startsWith('>');
      const q = cmdOnly ? v.slice(1).trim() : v.trim();
      const cmdRows = (!q && !cmdOnly && !K.pref('paletteCommands') ? [] : cmds()).map((c) => ({ kind: 'cmd', c, s: U.fuzzy(q, c.title + ' ' + (c.group || '') + ' ' + (c.keywords || '')) })).filter((r) => r.s > 0).sort((a, b) => b.s - a.s).slice(0, q ? 8 : 12);
      const itemRows = cmdOnly ? [] : q ? K.ui.searchAll(q, 30).map((r) => ({ kind: 'item', r })) : Object.keys(K.types).flatMap((col) => K.db.all(col).map((it) => ({ col, it }))).sort((a, b) => b.it.updated - a.it.updated).slice(0, K.pref('paletteRecent')).map((x) => ({ kind: 'item', r: { col: x.col, id: x.it.id, item: x.it } }));
      rows = q && !cmdOnly ? itemRows.concat(cmdRows) : cmdOnly ? cmdRows : itemRows.concat(cmdRows);
      sel = Math.min(sel, Math.max(0, rows.length - 1));
      let lastKind = '';
      list.innerHTML = rows.map((row, i) => {
        let head = '';
        if (row.kind !== lastKind) { head = '<div class="pal-sec">' + (row.kind === 'cmd' ? 'Commands' : q ? 'Items' : 'Recent') + '</div>'; lastKind = row.kind; }
        if (row.kind === 'cmd') return head + '<button class="pal-row' + (i === sel ? ' on' : '') + '" data-i="' + i + '">' + K.icon(row.c.icon || 'right') + '<span>' + esc(row.c.title) + '</span>' + (row.c.kbd ? '<kbd>' + esc(row.c.kbd) + '</kbd>' : '<em>' + esc(row.c.group || '') + '</em>') + '</button>';
        const t = K.types[row.r.col];
        return head + '<button class="pal-row' + (i === sel ? ' on' : '') + '" data-i="' + i + '">' + K.icon(t.icon) + '<span>' + esc(t.title(row.r.item) || 'Untitled') + '</span><em>' + esc(t.label) + '</em></button>';
      }).join('') || '<div class="empty sm">No results' + (q ? ' · <button class="link-btn" data-full>Search all for “' + esc(q) + '”</button>' : '') + '</div>';
      const on = list.querySelector('.on');
      if (on) on.scrollIntoView({ block: 'nearest' });
    };
    const run = (i) => {
      const row = rows[i];
      if (!row) return;
      close();
      if (row.kind === 'cmd') row.c.run();
      else location.hash = K.types[row.r.col].href(row.r.id);
    };
    inp.addEventListener('input', () => { sel = 0; draw(); });
    inp.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown') { e.preventDefault(); sel = Math.min(rows.length - 1, sel + 1); draw(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); sel = Math.max(0, sel - 1); draw(); }
      else if (e.key === 'Enter') { e.preventDefault(); if (rows.length) run(sel); else if (inp.value.trim()) { close(); location.hash = '#/search?q=' + encodeURIComponent(inp.value.trim()); } }
      else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); }
    });
    list.addEventListener('click', (e) => {
      if (e.target.closest('[data-full]')) { const q = inp.value.trim(); close(); location.hash = '#/search?q=' + encodeURIComponent(q); return; }
      const b = e.target.closest('[data-i]'); if (b) run(+b.dataset.i);
    });
    el.addEventListener('mousedown', (e) => { if (e.target === el) close(); });
    inp.value = initial;
    draw();
    inp.focus();
  };

  /* ---------- Shortcuts ---------- */
  S.shortcuts = [
    ['Ctrl/⌘ K', 'Command palette and quick search'],
    ['/', 'Focus global search'],
    ['Alt N', 'New item in current app'],
    ['Alt 1…9', 'Switch to app by sidebar position'],
    ['Ctrl/⌘ Z', 'Undo (outside text fields)'],
    ['Ctrl/⌘ Shift Z · Ctrl Y', 'Redo'],
    ['Ctrl/⌘ S', 'Save now'],
    ['Ctrl/⌘ P', 'Print / export current document (Docs)'],
    ['?', 'Show shortcuts'],
    ['Esc', 'Close dialog or menu'],
    ['Sheets: arrows, Enter, Tab, F2, Del', 'Navigate, edit, clear cells'],
    ['Sheets: Ctrl C / V / D', 'Copy, paste, fill down'],
    ['Slides: ← → Space, Esc, N', 'Present controls, speaker notes'],
    ['Calendar: ← → T', 'Previous, next, today'],
    ['Calculator: keyboard', 'Type expressions, Enter to evaluate'],
    ['Docs: Ctrl Shift F', 'Focus mode'],
    ['Docs / Sheets: Ctrl ;', 'Insert today\'s date'],
    ['Notes: Ctrl B / I / K', 'Bold, italic, link'],
    ['Notes: Ctrl Enter', 'Toggle checkbox on current line'],
    ['Sheets: Ctrl F', 'Find in sheet'],
    ['Sheets: Ctrl R', 'Fill right'],
    ['Slides: Alt Enter', 'Add slide'],
    ['Slides (presenting): B or .', 'Black screen'],
    ['Slides (presenting): number, Enter', 'Jump to slide'],
    ['Calendar: D / W / M / A', 'Day, week, month, agenda view'],
    ['Calendar: G', 'Go to date'],
    ['Calendar: Q', 'Quick add event'],
    ['Tasks: J / K', 'Next, previous task'],
    ['Tasks: X', 'Toggle done'],
    ['Search: ↑ ↓ Enter', 'Move through results and open']
  ];
  S.showShortcuts = () => K.ui.modal({ title: 'Keyboard shortcuts', body: '<table class="kbd-table">' + S.shortcuts.map(([k, d]) => '<tr><td><kbd>' + esc(k) + '</kbd></td><td>' + esc(d) + '</td></tr>').join('') + '</table>' });

  document.addEventListener('keydown', (e) => {
    if (e.defaultPrevented) return;
    const mod = e.ctrlKey || e.metaKey;
    const k = e.key;
    if (k === 'Escape') {
      if (K.ui.closeMenu()) return;
      if (S._palette) { S._palette.remove(); S._palette = null; return; }
      if (K.ui.closeTop()) return;
      if (document.getElementById('app').classList.contains('sb-open')) { document.getElementById('app').classList.remove('sb-open'); return; }
    }
    const P = K.pref;
    if (mod && (k === 'k' || k === 'K') && !e.shiftKey && P('kbPalette')) { e.preventDefault(); if (K.ui.hasModal()) return; S.palette(); return; }
    if (mod && (k === 's' || k === 'S') && P('kbSave')) { e.preventDefault(); S.saveNow(); return; }
    if (K.ui.hasModal() || S._palette) return;
    const typing = U.isTyping(e.target);
    if (mod && !e.altKey && (k === 'z' || k === 'Z') && !typing && P('kbUndo')) { e.preventDefault(); e.shiftKey ? S.redo() : S.undo(); return; }
    if (mod && (k === 'y' || k === 'Y') && !typing && P('kbUndo')) { e.preventDefault(); S.redo(); return; }
    if (e.altKey && !mod && (e.code === 'KeyN') && P('kbNew')) { e.preventDefault(); S.newItem(); return; }
    if (e.altKey && !mod && /^Digit[1-9]$/.test(e.code) && P('kbDigits')) {
      const apps = S.visibleApps();
      const i = +e.code.slice(5) - 1;
      if (apps[i]) { e.preventDefault(); S.go(apps[i]); }
      return;
    }
    if (typing) return;
    if (k === '/' && !mod && P('kbSlash')) { e.preventDefault(); const g = document.getElementById('global-search'); if (g.offsetParent) g.focus(); else S.palette(); return; }
    if (k === '?' && !mod && P('kbHelp')) { e.preventDefault(); S.showShortcuts(); return; }
    const app = K.apps[S.route.app];
    if (app && app.onKey && P('kbApp')) app.onKey(e);
  });

  /* ---------- Shell bindings ---------- */
  S.bind = () => {
    document.addEventListener('click', (e) => {
      const a = e.target.closest('[data-act]');
      if (!a) return;
      const act = a.dataset.act;
      if (act === 'open-sidebar') document.getElementById('app').classList.add('sb-open');
      else if (act === 'close-sidebar') document.getElementById('app').classList.remove('sb-open');
      else if (act === 'undo') S.undo();
      else if (act === 'redo') S.redo();
      else if (act === 'theme') S.toggleTheme();
      else if (act === 'new') S.newItem();
      else if (act === 'palette') S.palette();
      else if (act === 'save-all') K.apps.settings.saveAll();
      else if (act === 'load-saved') K.apps.settings.loadSaved();
      else if (act === 'clear-sample') K.apps.settings.clearSample();
    });
    document.getElementById('save-status').addEventListener('click', () => { if (K.db.status === 'error') K.db.save(); });
    const gs = document.getElementById('global-search');
    gs.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && gs.value.trim()) { location.hash = '#/search?q=' + encodeURIComponent(gs.value.trim()); gs.blur(); }
      if (e.key === 'Escape') { gs.value = ''; gs.blur(); }
    });
    gs.addEventListener('focus', () => { if (S.route.app === 'search') gs.select(); });
    document.getElementById('ws-select').addEventListener('change', (e) => {
      const v = e.target.value;
      if (v === '__manage') { e.target.value = K.db.settings.activeWorkspace; location.hash = '#/settings?tab=workspaces'; return; }
      S.switchWorkspace(v);
    });
    window.addEventListener('hashchange', S.render);
    if (window.matchMedia) matchMedia('(prefers-color-scheme: dark)').addEventListener('change', S.applyTheme);

    let navTimer = null;
    K.db.on((ev) => {
      if (ev.type === 'status') return S.setSaveStatus(ev.status);
      if (ev.type === 'save-error') return K.ui.toast('Could not save: ' + ((ev.error && ev.error.message) || 'storage error') + '. Export a backup to be safe.', { error: true, ms: 6000 });
      S.updateHistoryButtons();
      clearTimeout(navTimer);
      navTimer = setTimeout(() => { if (ev.cols && ev.cols.includes('workspaces') || ev.col === 'workspaces' || ev.type === 'reload') { S.ensureWorkspace(); S.applyTheme(); S.renderNav(); } else S.renderPinned(); }, 30);
      if (ev.type === 'history' || ev.type === 'reload') { S.ensureWorkspace(); S.render(); if (ev.external) K.ui.toast('Updated from another tab', { ms: 1500 }); return; }
      if (!ev.silent) { const app = K.apps[S.route.app]; if (app && app.onChange) app.onChange(ev); else if (!app || !app.manualRefresh) S.render(); }
    });

    /* global commands */
    K.cmd({ title: 'New item…', icon: 'plus', kbd: 'Alt N', group: 'General', run: () => S.newItem() });
    K.cmd({ title: 'Search everything', icon: 'search', group: 'General', run: () => S.go('search') });
    K.cmd({ title: 'Undo', icon: 'undo', kbd: 'Ctrl Z', group: 'General', run: S.undo, when: K.db.canUndo });
    K.cmd({ title: 'Redo', icon: 'redo', kbd: 'Ctrl Shift Z', group: 'General', run: S.redo, when: K.db.canRedo });
    K.cmd({ title: 'Toggle dark / light theme', icon: 'contrast', group: 'General', run: S.toggleTheme });
    K.cmd({ title: 'Keyboard shortcuts', icon: 'keyboard', kbd: '?', group: 'General', run: S.showShortcuts });
    K.cmd({ title: 'Save now', icon: 'check', kbd: 'Ctrl S', group: 'General', run: S.saveNow });
    K.cmd({ title: 'Export full backup', icon: 'download', group: 'Data', keywords: 'backup export json', run: () => K.apps.settings.backup() });
    K.cmd({ title: 'Save all data', icon: 'download', group: 'Data', keywords: 'backup export save file', run: () => K.apps.settings.saveAll() });
    K.cmd({ title: 'Load saved data', icon: 'upload', group: 'Data', keywords: 'restore import open file', run: () => K.apps.settings.loadSaved() });
    K.cmd({ title: 'Clear sample data', icon: 'trash', group: 'Data', keywords: 'remove demo example seed', run: () => K.apps.settings.clearSample() });
    K.cmd({ title: 'Preferences', icon: 'settings', group: 'General', keywords: 'settings options prefs', run: () => { location.hash = '#/settings?tab=prefs'; } });
    K.cmd({ title: 'Restore from backup', icon: 'upload', group: 'Data', keywords: 'import restore json', run: () => K.apps.settings.restore() });
    K.cmd({ title: 'Settings', icon: 'settings', group: 'General', run: () => S.go('settings') });
    K.cmd({ title: 'Manage workspaces', icon: 'grid', group: 'Workspace', run: () => { location.hash = '#/settings?tab=workspaces'; } });
    K.cmd({ title: 'Customize dashboard', icon: 'dashboard', group: 'Workspace', run: () => { location.hash = '#/dashboard?edit=1'; } });
  };
  S.addAppCommands = () => {
    Object.values(K.apps).forEach((a) => {
      K.cmd({ title: 'Go to ' + a.title, icon: a.icon, group: 'Navigate', run: () => S.go(a.key) });
      if (a.create) K.cmd({ title: 'New ' + (a.noun || a.title).toLowerCase(), icon: 'plus', group: a.title, run: () => { S.go(a.key); setTimeout(() => a.create(), 0); } });
    });
    K.db.all('workspaces').forEach(() => {});
    K.cmd({ title: 'Switch workspace…', icon: 'grid', group: 'Workspace', run: () => {
      K.ui.form({ title: 'Switch workspace', ok: 'Switch', fields: [{ name: 'ws', label: 'Workspace', type: 'select', value: K.db.settings.activeWorkspace, options: K.db.all('workspaces').map((w) => ({ value: w.id, label: w.title })) }] }).then((v) => v && S.switchWorkspace(v.ws));
    } });
  };
})();
