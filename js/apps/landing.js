/* Landing pages: clicking an app in the sidebar opens that app's landing page (#/landing/<app>), and clicking a section
   heading opens the section's landing page (#/landing/~<Section>). #/landing alone is the overview of every section.
   Nothing here edits the shell: it wraps renderNav and render, and registers one extra view. Load after launcher.js, before main.js.
   The small arrow in a section heading still opens and closes the section. */
(function () {
  'use strict';
  const U = K.util, UI = K.ui, esc = U.esc, S = K.shell;
  const CORE_DESC = { dashboard: 'Your day at a glance: agenda, tasks, projects and quick notes', docs: 'Rich documents with Word and PDF export', sheets: 'Spreadsheets with formulas, pivots and charts', slides: 'Presentations with PowerPoint export', calendar: 'Events, recurring schedules and agenda', tasks: 'To-dos, boards and repeating tasks', notes: 'Markdown notes with wiki links', projects: 'Projects, milestones and timelines', calculator: 'Scientific calculator and converters', tools: 'Offline utilities for text, code, math, money, health and dates', contacts: 'People and companies', bookmarks: 'Saved links', files: 'Folders and uploaded files' };
  const SECTION_DESC = { Workspace: 'The everyday apps: dashboard, documents, spreadsheets, slides, calendar, tasks, notes and tools.', Work: 'Pipelines, invoices, time, meetings, goals, issues, hiring and other day-to-day work.', Business: 'Clients, quotes, contracts, purchasing, assets, campaigns and operations.', Teams: 'Sprints, stand-ups, retros, decisions, procedures, people and onboarding.', Knowledge: 'Wikis, snippets, forms, databases, boards, flashcards, courses and study.', Studio: 'Writing, podcasts, video, music, palettes and prompts.', Money: 'Budgets, bills, subscriptions, net worth, investments, debts and savings.', Admin: 'Shared costs, IOUs, warranties, insurance, documents, taxes, giving and meters.', Life: 'Journal, habits, mood, books, watchlist, recipes, meals, trips and gifts.', Lifestyle: 'Wishlists, restaurants, bucket list, tastings, games, hikes and the garden.', Health: 'Workouts, health log, medicines and wellbeing.', Home: 'Maintenance, plants, pets, vehicles and collections.' };
  const NOUN_COLS = { calendar: 'events' };

  /* ---------- data helpers ---------- */
  const colsOf = (k) => Object.keys(K.types).filter((c) => K.types[c].app === k);
  const itemsOf = (k) => colsOf(k).flatMap((c) => K.db.all(c).filter((it) => !(c === 'sheets' && K.book.isTab(it))).map((it) => ({ col: c, it })));
  const countOf = (k) => itemsOf(k).length;
  const stamp = (x) => (x.col === 'sheets' ? K.book.updated(x.it) : x.it.updated || x.it.created || 0);
  const titleOf = (x) => (K.types[x.col].title(x.it) || 'Untitled');
  const hrefOf = (x) => K.types[x.col].href(x.it.id);
  const subOf = (x) => {
    const def = K.rec && K.rec.defs[K.types[x.col].app];
    try { if (def && def.api && def.api.subtitle) return def.api.subtitle(x.it) || ''; } catch (e) { /* ignore */ }
    if (x.col === 'events') return [x.it.date, x.it.start].filter(Boolean).join(' ');
    if (x.col === 'tasks') return [x.it.due ? 'due ' + x.it.due : '', x.it.status].filter(Boolean).join(' · ');
    return '';
  };
  const descOf = (k) => (K.apps[k] && (K.apps[k].desc || CORE_DESC[k])) || '';
  const sectionApps = (g) => S.visibleApps().filter((k) => (K.apps[k].group || 'Workspace') === g);
  const sections = () => { const m = {}; S.visibleApps().forEach((k) => { const g = K.apps[k].group || 'Workspace'; (m[g] = m[g] || []).push(k); }); return K.NAV_GROUPS.filter((g) => m[g]).concat(Object.keys(m).filter((g) => !K.NAV_GROUPS.includes(g))).map((g) => [g, m[g]]); };
  const href = (k) => '#/landing/' + encodeURIComponent(k);
  const secHref = (g) => '#/landing/' + encodeURIComponent('~' + g);
  const ago = (t) => (t ? U.ago(t) : '');
  const createIn = (k) => { location.hash = '#/' + k; setTimeout(() => { const a = K.apps[k]; if (a && a.create) a.create(); }, 0); };

  /* what an app's landing page features */
  const featured = (k) => {
    const all = itemsOf(k);
    const today = U.today();
    if (k === 'calendar') { const l = all.filter((x) => x.it.date && x.it.date >= today).sort((a, b) => (a.it.date + (a.it.start || '')).localeCompare(b.it.date + (b.it.start || ''))).slice(0, 8); return { label: 'Coming up', list: l, sub: (x) => [U.fmtDay(x.it.date), x.it.start].filter(Boolean).join(' · ') }; }
    if (k === 'tasks') { const l = all.filter((x) => x.col === 'tasks' && x.it.status !== 'done').sort((a, b) => (a.it.due || '9999').localeCompare(b.it.due || '9999')).slice(0, 8); return { label: 'Open tasks', list: l, sub: (x) => (x.it.due ? 'due ' + U.fmtDay(x.it.due) : 'no due date') }; }
    const l = all.slice().sort((a, b) => stamp(b) - stamp(a)).slice(0, 8);
    return { label: 'Recently edited', list: l, sub: (x) => [subOf(x), ago(stamp(x))].filter(Boolean).join(' · ') };
  };
  const stats = (k) => {
    const out = [];
    const def = K.rec && K.rec.defs[k];
    const list = itemsOf(k).map((x) => x.it);
    out.push([list.length, list.length === 1 ? (K.apps[k].noun || 'item') : 'items']);
    if (def && def.insights && list.length && !K.db.settings.hideInsights) { try { (def.insights(list, def.api) || []).filter((p) => p && p[1] !== '' && p[1] != null).slice(0, 4).forEach((p) => out.push([String(p[1]), p[0]])); } catch (e) { /* ignore */ } }
    if (k === 'tasks') { const t = K.db.all('tasks'); out.push([t.filter((x) => x.status !== 'done').length, 'open']); out.push([t.filter((x) => x.status !== 'done' && x.due && x.due < U.today()).length, 'overdue']); }
    if (k === 'calendar') out.push([K.db.all('events').filter((x) => x.date === U.today()).length, 'today']);
    if (k === 'tools' && K.TOOLS) out.push([K.TOOLS.length, 'tools in ' + new Set(K.TOOLS.map((t) => t.cat)).size + ' categories']);
    if (k === 'dashboard') { const w = S.ws(); out.push([w && w.widgets ? w.widgets.length : 0, 'widgets']); }
    return out.slice(0, 6);
  };

  /* ---------- styles ---------- */
  const st = document.createElement('style');
  st.setAttribute('data-landing', '');
  st.textContent = `
.ld{max-width:1100px;margin:0 auto;padding:22px 22px 70px;display:flex;flex-direction:column;gap:22px}
.ld-head{display:flex;gap:16px;align-items:center;flex-wrap:wrap}
.ld-ic{width:56px;height:56px;flex:none;display:grid;place-items:center;background:var(--sel);color:var(--accent)}
.ld-ic svg{width:30px;height:30px}
.ld-ht{flex:1;min-width:220px}
.ld-ht h1{margin:0;font-size:24px;line-height:1.2}
.ld-ht p{margin:3px 0 0;color:var(--text-2)}
.ld-crumb{font-size:12px;color:var(--text-3);margin-bottom:2px}
.ld-crumb a{color:var(--text-3)}
.ld-crumb a:hover{color:var(--accent)}
.ld-act{display:flex;gap:8px;flex-wrap:wrap}
.ld-stats{display:flex;gap:10px;flex-wrap:wrap}
.ld-stat{background:var(--surface);border:1px solid var(--line);padding:10px 16px;min-width:110px}
.ld-stat b{display:block;font-size:20px;font-variant-numeric:tabular-nums}
.ld-stat span{font-size:12px;color:var(--text-3)}
.ld h2{font-size:12px;text-transform:uppercase;letter-spacing:.05em;color:var(--text-2);margin:0 0 8px;display:flex;align-items:center;gap:8px}
.ld-cols{display:grid;grid-template-columns:minmax(0,3fr) minmax(0,2fr);gap:22px}
@media(max-width:900px){.ld-cols{grid-template-columns:1fr}.ld{padding:14px 12px 60px}}
.ld-list{background:var(--surface);border:1px solid var(--line)}
.ld-row{display:flex;gap:10px;align-items:center;padding:9px 14px;border-bottom:1px solid var(--line);color:var(--text)}
.ld-row:last-child{border-bottom:0}
.ld-row:hover{background:var(--hover)}
.ld-row svg{width:15px;height:15px;color:var(--text-3);flex:none}
.ld-row b{font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}
.ld-row span{margin-left:auto;font-size:12px;color:var(--text-3);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:50%}
.ld-empty{padding:18px 14px;color:var(--text-3);font-size:13px}
.ld-chips{display:flex;gap:6px;flex-wrap:wrap}
.ld-chip{display:inline-flex;align-items:center;gap:6px;height:30px;padding:0 11px;border:1px solid var(--line-2);background:var(--surface);color:var(--text);font:inherit;font-size:13px;cursor:pointer}
.ld-chip:hover{border-color:var(--accent);color:var(--accent)}
.ld-chip svg{width:14px;height:14px}
.ld-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:10px}
.ld-card{background:var(--surface);border:1px solid var(--line);display:flex;flex-direction:column}
.ld-card:hover{border-color:var(--accent)}
.ld-cm{display:flex;gap:12px;padding:12px;color:var(--text);flex:1}
.ld-cm>span:last-child{display:flex;flex-direction:column;gap:2px;min-width:0}
.ld-cm small{font-size:12px;color:var(--text-3);overflow:hidden;text-overflow:ellipsis;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}
.ld-ci{width:38px;height:38px;flex:none;display:grid;place-items:center;background:var(--sel);color:var(--accent)}
.ld-cf{display:flex;justify-content:space-between;align-items:center;padding:6px 12px;border-top:1px solid var(--line);background:var(--surface-2);font-size:12px;color:var(--text-3)}
.ld-cf a{color:var(--accent);font-weight:600}
.ld-sec{background:var(--surface);border:1px solid var(--line);padding:14px;display:flex;flex-direction:column;gap:8px}
.ld-sec:hover{border-color:var(--accent)}
.ld-sec h3{margin:0;font-size:16px;display:flex;align-items:center;gap:8px;color:var(--text)}
.ld-sec p{margin:0;font-size:12px;color:var(--text-3)}
.ld-sec .ld-mini{display:flex;gap:4px;flex-wrap:wrap}
.ld-sec .ld-mini i{width:26px;height:26px;display:grid;place-items:center;background:var(--sel);color:var(--accent)}
.ld-sec .ld-mini svg{width:14px;height:14px}
.nav-gh .ld-open{cursor:pointer}
.nav-gh.ld-on span{color:var(--accent);font-weight:700}
`;
  document.head.appendChild(st);

  const icon = (n, cls) => K.icon(n, cls) || '';
  const chip = (h, ic, label) => '<a class="ld-chip" href="' + h + '">' + (ic ? icon(ic) : '') + esc(label) + '</a>';
  const rows = (list, subFn, empty) => list.length ? '<div class="ld-list">' + list.map((x) => '<a class="ld-row" href="' + hrefOf(x) + '">' + icon(K.types[x.col].icon) + '<b>' + esc(titleOf(x)) + '</b><span>' + esc(subFn(x)) + '</span></a>').join('') + '</div>' : '<div class="ld-list"><div class="ld-empty">' + esc(empty) + '</div></div>';
  const statsHtml = (s) => '<div class="ld-stats">' + s.map(([v, l]) => '<div class="ld-stat"><b>' + esc(String(v)) + '</b><span>' + esc(l) + '</span></div>').join('') + '</div>';

  /* ---------- an app's landing page ---------- */
  function appPage(el, k) {
    const a = K.apps[k];
    const def = K.rec && K.rec.defs[k];
    const g = a.group || 'Workspace';
    const f = featured(k);
    const pinned = itemsOf(k).filter((x) => x.it.pinned).slice(0, 8);
    const tpls = def && def.api && def.api.templates ? def.api.templates().slice(0, 8) : [];
    const sibs = sectionApps(g).filter((x) => x !== k);
    el.innerHTML = '<div class="ld-head"><div class="ld-ic">' + icon(a.icon) + '</div><div class="ld-ht"><div class="ld-crumb"><a href="#/landing">Home</a> › <a href="' + secHref(g) + '">' + esc(g) + '</a></div><h1>' + esc(a.title) + '</h1><p>' + esc(descOf(k)) + '</p></div><div class="ld-act"><a class="btn primary" href="#/' + k + '" data-open>' + icon('right') + 'Open ' + esc(a.title) + '</a>' + (a.create ? '<button class="btn" data-new>' + icon('plus') + 'New ' + esc((a.noun || a.title).toLowerCase()) + '</button>' : '') + '</div></div>' +
      statsHtml(stats(k)) +
      '<div class="ld-cols"><div><h2>' + esc(f.label) + '</h2>' + rows(f.list, f.sub, 'Nothing here yet. Create your first ' + (a.noun || 'item').toLowerCase() + ' to see it here.') + (pinned.length ? '<h2 style="margin-top:18px">Pinned</h2>' + rows(pinned, (x) => subOf(x), '') : '') + '</div>' +
      '<div>' + (k === 'tools' && K.TOOLS ? toolsSide() : tpls.length ? '<h2>Start from a template</h2><div class="ld-chips">' + tpls.map((t, i) => '<button class="ld-chip" data-tpl="' + i + '">' + icon('copy') + esc(t.name) + '</button>').join('') + '</div>' : '') +
      (sibs.length ? '<h2 style="margin-top:18px">More in ' + esc(g) + '</h2><div class="ld-chips">' + sibs.slice(0, 14).map((x) => chip(href(x), K.apps[x].icon, K.apps[x].title)).join('') + (sibs.length > 14 ? chip(secHref(g), '', 'All ' + sibs.length + ' →') : '') + '</div>' : '') + '</div></div>';
    const nw = el.querySelector('[data-new]'); if (nw) nw.onclick = () => createIn(k);
    el.querySelectorAll('[data-tpl]').forEach((b) => (b.onclick = () => { const t = tpls[+b.dataset.tpl]; if (t) def.api.fromTemplate(t.name); }));
  }
  function toolsSide() {
    const T = K.TOOLS, favs = (K.db.settings.toolFavs || []).map((id) => T.find((t) => t.id === id)).filter(Boolean).slice(0, 8), rec = (K.db.settings.toolRecent || []).map((id) => T.find((t) => t.id === id)).filter(Boolean).slice(0, 6);
    const cats = Array.from(new Set(T.map((t) => t.cat)));
    return (favs.length ? '<h2>Favorites</h2><div class="ld-chips">' + favs.map((t) => chip('#/tools/' + t.id, 'star', t.name)).join('') + '</div>' : '') + (rec.length ? '<h2 style="margin-top:18px">Recent</h2><div class="ld-chips">' + rec.map((t) => chip('#/tools/' + t.id, 'tools', t.name)).join('') + '</div>' : '') + '<h2 style="margin-top:18px">Categories</h2><div class="ld-chips">' + cats.map((c) => chip('#/tools/' + T.find((t) => t.cat === c).id, '', c + ' · ' + T.filter((t) => t.cat === c).length)).join('') + '</div>';
  }

  /* ---------- a section's landing page ---------- */
  function sectionPage(el, g) {
    const keys = sectionApps(g);
    if (!keys.length) { el.innerHTML = '<div class="ld-empty">No apps in this section in the current workspace. <a href="#/apps">Choose apps</a>.</div>'; return; }
    const all = keys.flatMap((k) => itemsOf(k));
    const recent = all.slice().sort((a, b) => stamp(b) - stamp(a)).slice(0, 8);
    el.innerHTML = '<div class="ld-head"><div class="ld-ic">' + icon(K.apps[keys[0]].icon) + '</div><div class="ld-ht"><div class="ld-crumb"><a href="#/landing">Home</a> › Section</div><h1>' + esc(g) + '</h1><p>' + esc(SECTION_DESC[g] || '') + '</p></div><div class="ld-act">' + (keys.some((k) => K.apps[k].create) ? '<button class="btn primary" data-new>' + icon('plus') + 'New…</button>' : '') + '</div></div>' +
      statsHtml([[keys.length, keys.length === 1 ? 'app' : 'apps'], [all.length, 'items'], [all.filter((x) => Date.now() - stamp(x) < 7 * 864e5).length, 'edited this week']]) +
      '<div><h2>Apps</h2><div class="ld-grid">' + keys.map((k) => { const a = K.apps[k], n = countOf(k); return '<div class="ld-card"><a class="ld-cm" href="' + href(k) + '"><span class="ld-ci">' + icon(a.icon) + '</span><span><b>' + esc(a.title) + '</b><small>' + esc(descOf(k)) + '</small></span></a><div class="ld-cf"><span>' + n + ' item' + (n === 1 ? '' : 's') + '</span><a href="#/' + k + '">Open</a></div></div>'; }).join('') + '</div></div>' +
      '<div><h2>Recently edited in ' + esc(g) + '</h2>' + rows(recent, (x) => [K.apps[K.types[x.col].app].title, ago(stamp(x))].filter(Boolean).join(' · '), 'Nothing here yet. Open an app and create something.') + '</div>' +
      '<div><h2>Other sections</h2><div class="ld-chips">' + sections().filter(([n]) => n !== g).map(([n, ks]) => chip(secHref(n), K.apps[ks[0]].icon, n + ' · ' + ks.length)).join('') + '</div></div>';
    const nw = el.querySelector('[data-new]');
    if (nw) nw.onclick = () => UI.menu(nw, keys.filter((k) => K.apps[k].create).map((k) => ({ label: 'New ' + (K.apps[k].noun || K.apps[k].title).toLowerCase(), icon: K.apps[k].icon, run: () => createIn(k) })));
  }

  /* ---------- the overview of all sections ---------- */
  function homePage(el) {
    const secs = sections();
    const total = S.visibleApps().reduce((n, k) => n + countOf(k), 0);
    el.innerHTML = '<div class="ld-head"><div class="ld-ic">' + icon('apps') + '</div><div class="ld-ht"><h1>Home</h1><p>Every section and app in this workspace. Click a section or an app to open its landing page.</p></div><div class="ld-act"><a class="btn" href="#/apps">' + icon('apps') + 'All apps</a></div></div>' +
      statsHtml([[secs.length, 'sections'], [S.visibleApps().length, 'apps'], [total, 'items']]) +
      '<div class="ld-grid">' + secs.map(([g, ks]) => '<a class="ld-sec" href="' + secHref(g) + '"><h3>' + icon(K.apps[ks[0]].icon) + esc(g) + '</h3><p>' + esc(SECTION_DESC[g] || '') + '</p><div class="ld-mini">' + ks.slice(0, 10).map((k) => '<i title="' + esc(K.apps[k].title) + '">' + icon(K.apps[k].icon) + '</i>').join('') + (ks.length > 10 ? '<small class="muted">+' + (ks.length - 10) + '</small>' : '') + '</div><p>' + ks.length + ' app' + (ks.length === 1 ? '' : 's') + '</p></a>').join('') + '</div>';
  }

  K.register({
    key: 'landing', title: 'Landing page', noun: 'Landing page', icon: 'apps',
    docTitle: (id) => (id && id[0] === '~' ? id.slice(1) : K.apps[id] ? K.apps[id].title : ''),
    render(view, r) {
      const el = U.h('<div class="ld"></div>');
      view.appendChild(el);
      const id = r.id || '';
      if (id[0] === '~') sectionPage(el, id.slice(1));
      else if (K.apps[id] && id !== 'landing') appPage(el, id);
      else homePage(el);
    },
    commands: [{ title: 'Home: all sections', icon: 'apps', run: () => { location.hash = '#/landing'; } }]
  });
  K.landing = { href, secHref, sections, featured, stats, sectionApps };

  /* ---------- sidebar: apps and section headings lead to landing pages ---------- */
  const patchNav = () => {
    document.querySelectorAll('#nav .nav-item[data-app]').forEach((a) => {
      const k = a.dataset.app;
      if (k === 'apps' || !K.apps[k]) return;
      a.setAttribute('href', href(k));
      a.dataset.direct = '#/' + k;
    });
    document.querySelectorAll('#nav .nav-gh').forEach((h) => {
      const g = h.parentElement && h.parentElement.dataset.g;
      if (!g) return;
      h.title = 'Open the ' + g + ' section. The arrow opens or closes it.';
      h.classList.add('ld-open');
    });
  };
  document.addEventListener('click', (e) => {
    const h = e.target.closest && e.target.closest('#nav .nav-gh');
    if (!h) return;
    if (e.target.closest('svg')) return;            // the arrow keeps its open/close behaviour
    const grp = h.parentElement;
    const g = grp && grp.dataset.g;
    if (!g) return;
    e.stopPropagation(); e.preventDefault();
    if (grp.classList.contains('closed')) {
      grp.classList.remove('closed'); h.setAttribute('aria-expanded', 'true');
      const c = S.navCollapsed(); c[g] = false;
      try { localStorage.setItem('gsd-nav-groups', JSON.stringify(c)); } catch (x) { /* ignore */ }
    }
    location.hash = secHref(g);
  }, true);
  document.addEventListener('keydown', (e) => {
    const h = e.target.closest && e.target.closest('#nav .nav-gh');
    if (!h || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return;
    const grp = h.parentElement, closed = e.key === 'ArrowLeft';
    if (grp.classList.contains('closed') === closed) return;
    e.preventDefault();
    grp.classList.toggle('closed', closed); h.setAttribute('aria-expanded', String(!closed));
    const c = S.navCollapsed(); c[grp.dataset.g] = closed;
    try { localStorage.setItem('gsd-nav-groups', JSON.stringify(c)); } catch (x) { /* ignore */ }
  });

  const renderNav0 = S.renderNav;
  S.renderNav = function () { const out = renderNav0.apply(this, arguments); try { patchNav(); markNav(); } catch (e) { console.warn('landing nav', e); } return out; };

  /* highlight the entry the landing page belongs to */
  function markNav() {
    const r = S.route;
    document.querySelectorAll('#nav .nav-gh.ld-on').forEach((x) => x.classList.remove('ld-on'));
    if (!r || r.app !== 'landing') return;
    const id = r.id || '';
    if (id[0] === '~') {
      const grp = document.querySelector('#nav .nav-group[data-g="' + CSS.escape(id.slice(1)) + '"]');
      document.querySelectorAll('#nav .nav-item.on').forEach((n) => n.classList.remove('on'));
      if (grp) grp.querySelector('.nav-gh').classList.add('ld-on');
    } else {
      document.querySelectorAll('#nav .nav-item').forEach((n) => n.classList.toggle('on', n.dataset.app === id));
      const on = document.querySelector('#nav .nav-item.on');
      if (on && on.closest('.nav-group.closed')) on.closest('.nav-group').classList.remove('closed');
    }
  }
  const render0 = S.render;
  S.render = function () {
    const out = render0.apply(this, arguments);
    try {
      const r = S.route;
      if (r && r.app === 'landing') {
        const id = r.id || '';
        const t = id[0] === '~' ? id.slice(1) : K.apps[id] && id !== 'landing' ? K.apps[id].title : 'Home';
        const tb = document.getElementById('tb-title'); if (tb) tb.textContent = t;
        document.title = t + ' · GSD';
      }
      markNav();
    } catch (e) { console.warn('landing', e); }
    return out;
  };
})();
