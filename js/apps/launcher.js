/* All apps: a searchable launcher for every app, grouped, with sidebar visibility toggles. */
(function () {
  'use strict';
  const U = K.util, esc = U.esc;
  const st = { q: '' };
  const DESC = { dashboard: 'Your day at a glance', docs: 'Rich documents with Word and PDF export', sheets: 'Spreadsheets with formulas and charts', slides: 'Presentations with PowerPoint export', calendar: 'Events, recurring schedules and agenda', tasks: 'To-dos, boards and repeating tasks', notes: 'Markdown notes with wiki links', projects: 'Projects, milestones and timelines', calculator: 'Scientific calculator and converters', tools: '104 everyday utilities', contacts: 'People and companies', bookmarks: 'Saved links', files: 'Folders and uploaded files' };
  const count = (k) => { const a = K.apps[k]; if (a.rec) return K.db.count(K.rec.defs[k].col); const m = { slides: 'decks', calendar: 'events' }; const c = m[k] || k; return K.db.data[c] ? K.db.count(c) : null; };
  K.register({
    key: 'apps', title: 'All apps', noun: 'App', icon: 'apps',
    render(view) {
      const ws = K.shell.ws();
      const inWs = new Set(ws ? ws.apps : []);
      const keys = K.defaultApps().filter((k) => K.apps[k]);
      const q = st.q.trim().toLowerCase();
      const match = (k) => !q || (K.apps[k].title + ' ' + (K.apps[k].desc || DESC[k] || '') + ' ' + (K.apps[k].group || 'Workspace')).toLowerCase().includes(q);
      const groups = K.NAV_GROUPS.map((g) => [g, keys.filter((k) => (K.apps[k].group || 'Workspace') === g && match(k))]).filter(([, l]) => l.length);
      const el = U.h('<div class="page ra-launch"><div class="page-head"><h1>All apps <span class="muted" style="font-weight:400">· ' + keys.length + '</span></h1><input class="inp" type="search" placeholder="Find an app" value="' + esc(st.q) + '" data-q style="max-width:300px" aria-label="Find an app"></div>' +
        (groups.length ? groups.map(([g, l]) => '<h2 class="ra-lg">' + esc(g) + ' <span class="badge">' + l.length + '</span></h2><div class="ra-lgrid">' + l.map((k) => { const a = K.apps[k]; const n = count(k); return '<div class="ra-lcard"><a href="#/' + k + '" class="ra-lmain"><span class="ra-lic">' + K.icon(a.icon) + '</span><span><b>' + esc(a.title) + '</b><span class="sm muted">' + esc(a.desc || DESC[k] || '') + '</span></span></a><div class="ra-lfoot"><span class="sm muted">' + (n == null ? '' : n + ' item' + (n === 1 ? '' : 's')) + '</span><label class="sm"><input type="checkbox" data-side="' + k + '"' + (inWs.has(k) ? ' checked' : '') + '> In sidebar</label></div></div>'; }).join('') + '</div>').join('') : '<div class="empty">No apps match</div>') + '</div>');
      view.appendChild(el);
      const qi = el.querySelector('[data-q]');
      qi.addEventListener('input', U.debounce(() => { st.q = qi.value; K.shell.render(); const n = document.querySelector('.ra-launch [data-q]'); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); } }, 150));
      el.addEventListener('change', (e) => {
        const c = e.target.closest('[data-side]'); if (!c || !ws) return;
        const apps = ws.apps.filter((k) => k !== c.dataset.side);
        if (c.checked) { const all = K.defaultApps(); const idx = all.indexOf(c.dataset.side); let at = apps.length; for (let i = 0; i < apps.length; i++) if (all.indexOf(apps[i]) > idx) { at = i; break; } apps.splice(at, 0, c.dataset.side); }
        if (!apps.length) { c.checked = true; return K.ui.toast('Keep at least one app in the sidebar'); }
        K.db.update('workspaces', ws.id, { apps }, { label: 'Sidebar apps' });
      });
    }
  });
  K.cmd({ title: 'All apps', icon: 'apps', group: 'General', run: () => { location.hash = '#/apps'; } });
})();
