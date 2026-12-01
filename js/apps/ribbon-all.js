/* Ribbon for every app: the Office-style ribbon from ribbon.js, mounted under the top bar for all 200 apps.
   - The 187 record apps get Home, Edit, Data, Share and View tabs. The buttons drive the app's own search, filters,
     views, bulk bar and menus, and the 50 shared Plus tools are spread over the tabs by what they do.
   - The other core apps (Dashboard, Calendar, Tasks, Notes, Projects, Calculator, Tools, Contacts, Bookmarks, Files and the
     list pages of Docs, Sheets and Slides) get Home, Plus, Share and View tabs; their own toolbar buttons are repeated on Home.
   - An open document, spreadsheet or presentation keeps its own editor ribbon (see ribbon.js).
   Load after ribbon.js and landing.js, before main.js. Nothing in the apps themselves is changed. */
(function () {
  'use strict';
  const RB = K.ribbon;
  if (!RB || !RB.api) { console.warn('ribbon-all: ribbon.js must load first'); return; }
  const { b, L, m, sel, stack, row, grp, build, viaMenu, LS } = RB.api;
  const U = K.util, UI = K.ui, S = K.shell;
  const SKIP = ['settings', 'search', 'apps', 'landing'].concat((K.gx && K.gx.PAGES) || ['datahealth', 'flow', 'insights']);
  const EDIT = ['docs', 'sheets', 'slides'];

  /* ---------- helpers ---------- */
  const cur = () => S.route && S.route.app;
  const V = () => document.getElementById('view');
  const nat = (s) => { const v = V(); return v ? v.querySelector(s) : null; };
  const natAll = (s) => { const v = V(); return v ? Array.from(v.querySelectorAll(s)) : []; };
  const click = (s) => { const e = nat(s); if (e) { e.click(); return true; } return false; };
  const toast = (msg, o) => UI.toast(msg, o);
  const isRec = (k) => !!(K.rec && K.rec.defs[k]);
  const defn = () => K.rec.defs[cur()];
  const noun = () => { const a = K.apps[cur()]; return ((a && (a.noun || a.title)) || 'item').toLowerCase(); };
  const setNative = (el, v, ev) => { el.value = v; el.dispatchEvent(new Event(ev || 'change', { bubbles: true })); };
  const optsOf = (s) => (s ? Array.from(s.options).map((o) => [o.value, o.textContent]) : []);
  const chunk = (a, n) => { const o = []; for (let i = 0; i < a.length; i += n) o.push(a.slice(i, i + n)); return o; };
  const copy = (t) => (K.copyText ? K.copyText(t) : navigator.clipboard && navigator.clipboard.writeText(t));
  const createNew = () => {
    const k = cur(), a = K.apps[k];
    if (!a || !a.create) return toast('Nothing to create in this app', { ms: 1500 });
    if (S.route.id) { location.hash = '#/' + k; setTimeout(() => a.create(), 0); } else a.create();
  };
  const viaBar = (rx, msg) => () => { if (!viaMenu('#view .ra-bar [data-more]', rx)) toast(msg || 'Not available here', { ms: 1500 }); };
  const viaItem = (rx, msg) => () => { if (!S.route.id) return toast('Open an item first', { ms: 1500 }); if (!viaMenu('#view .ra-dhead [data-more]', rx)) toast(msg || 'Not available for this item', { ms: 1500 }); };

  /* ---------- Plus tools of the current app ---------- */
  const plusOf = () => {
    const k = cur();
    if (isRec(k) && K.rec.plus) return { cats: K.rec.plus.cats, F: K.rec.plus.features, ctx: () => K.rec.plus.ctxOf(defn(), defn().api) };
    if (K.corePlus && K.corePlus.apps.indexOf(k) >= 0) return { cats: K.corePlus.cats, F: K.corePlus.features, ctx: () => K.corePlus.ctxOf(k) };
    if (K.miscPlus && K.miscPlus.apps[k]) { const a = K.miscPlus.apps[k]; return { cats: a.cats, F: a.F, ctx: () => K.miscPlus.ctx[k]() }; }
    return null;
  };
  const runF = (f, P) => Promise.resolve().then(() => f.run(P.ctx())).catch((e) => { console.error(e); toast('That did not work: ' + e.message, { error: true }); });
  const catItems = (c) => () => { const P = plusOf(); return P ? P.F.filter((f) => f.cat === c).map((f) => ({ label: f.label, icon: f.icon, run: () => runF(f, P) })) : []; };
  const catBtn = (c, lg) => { const P = plusOf(); const meta = P && P.cats.find((x) => x[0] === c); return meta && P.F.some((f) => f.cat === c) ? m(meta[1] + ' (' + P.F.filter((f) => f.cat === c).length + ')', meta[2], catItems(c), { lg: lg !== false }) : null; };
  const plusGroup = (label, cats) => { const items = cats.map((c) => catBtn(c)).filter(Boolean); return items.length ? grp(label, ...items) : null; };
  const feat = (rx) => { const P = plusOf(); return P ? P.F.find((f) => rx.test(f.label)) : null; };
  const featBtn = (label, ico, rx) => { const f = feat(rx); return f ? b(label, ico, () => runF(f, plusOf()), { text: label }) : null; };
  const compact = (a) => a.filter(Boolean);

  /* ---------- the app's own toolbar, repeated on Home for the core apps ---------- */
  const ROOTS = '.toolbar, .list-tools, .page-head, [class$="-bar"], [class*="-bar "], [class*="-tools"]';
  const selectorFor = (el) => {
    const tag = el.tagName.toLowerCase();
    for (const a of Array.from(el.attributes)) if (/^data-/.test(a.name) && !/^data-(id|i|r|c|ck|d|k|v)$/.test(a.name)) return tag + '[' + a.name + (a.value ? '="' + CSS.escape(a.value) + '"' : '') + ']';
    const t = el.getAttribute('title'); if (t) return tag + '[title="' + CSS.escape(t) + '"]';
    return null;
  };
  const mirrorList = () => {
    const v = V(); if (!v) return [];
    const seen = new Set(), out = [];
    Array.from(v.querySelectorAll(ROOTS)).filter((r) => !r.closest('.rb') && !r.closest('.list-body') && !r.closest('.detail-scroll') && !r.closest('[class*="widget"]')).forEach((root) => {
      root.querySelectorAll('button, select').forEach((el) => {
        if (seen.has(el) || el.closest('.rb') || el.disabled || el.matches('[data-plus],[data-plusc],[data-plusm],[data-pluse],.rb-b')) return;
        const label = (el.getAttribute('title') || el.getAttribute('aria-label') || el.textContent || '').trim().replace(/\s+/g, ' ');
        const selector = selectorFor(el);
        if (!label || label.length > 40 || !selector || label.toLowerCase() === 'new ' + noun()) return;
        seen.add(el);
        const svg = el.querySelector('svg');
        out.push({ label, selector, isSel: el.tagName === 'SELECT', ico: svg ? svg.outerHTML : '' });
      });
    });
    return out.filter((x, i, a) => a.findIndex((y) => y.label === x.label) === i).slice(0, 18);
  };
  const mirrorGroup = () => {
    const l = mirrorList();
    if (!l.length) return null;
    const items = l.map((x) => (x.isSel
      ? sel(x.label, () => optsOf(nat(x.selector)), () => { const s = nat(x.selector); return s ? s.value : ''; }, (val) => { const s = nat(x.selector); if (s) setNative(s, val); }, { dyn: true, w: 118 })
      : b(x.label, x.ico, () => { if (!click(x.selector)) toast('That control is not on this page right now', { ms: 1500 }); }, { text: x.label })));
    return grp('This app', ...chunk(items, 3).map((c) => stack(...c)));
  };

  /* ---------- shared pieces ---------- */
  const fileItems = () => [
    { label: 'New ' + noun(), icon: 'plus', run: createNew },
    { label: 'Landing page for this app', icon: 'apps', run: () => { location.hash = '#/landing/' + cur(); } },
    { label: 'Home: all sections', icon: 'grid', run: () => { location.hash = '#/landing'; } },
    '-',
    { label: 'Save now', icon: 'check', run: () => S.saveNow() },
    { label: 'Save all data…', icon: 'download', run: () => K.apps.settings.saveAll() },
    { label: 'Export full backup', icon: 'download', run: () => K.apps.settings.backup() },
    { label: 'Load saved data…', icon: 'upload', run: () => K.apps.settings.loadSaved() },
    '-',
    { label: 'Print', icon: 'print', run: () => window.print() },
    { label: 'Preferences', icon: 'settings', run: () => { location.hash = '#/settings?tab=prefs'; } },
    { label: 'Keyboard shortcuts', icon: 'keyboard', run: () => S.showShortcuts() }
  ];
  const zoomApply = () => { const v = V(); if (v) v.style.zoom = LS.get('gen.zoom', 100) === 100 ? '' : String(LS.get('gen.zoom', 100) / 100); };
  const viewCommon = () => [
    grp('Appearance', L('Light / dark', 'contrast', () => S.toggleTheme()), sel('Zoom', [['80', '80%'], ['90', '90%'], ['100', '100%'], ['110', '110%'], ['125', '125%'], ['150', '150%']], () => String(LS.get('gen.zoom', 100)), (v) => { LS.set('gen.zoom', +v); zoomApply(); })),
    grp('Window', L('Focus', 'eye', () => document.getElementById('app').classList.toggle('rb-focus'), { on: () => document.getElementById('app').classList.contains('rb-focus') }), L('Full screen', 'grid', () => { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen && document.documentElement.requestFullscreen(); }), L('Sidebar', 'list', () => document.getElementById('app').classList.toggle('sb-open')))
  ];
  const dataShare = () => grp('Data', L('Save all', 'download', () => K.apps.settings.saveAll()), L('Backup', 'download', () => K.apps.settings.backup()), L('Restore', 'upload', () => K.apps.settings.restore()));
  const printGroup = () => grp('Page', L('Print', 'print', () => window.print()), L('Copy link', 'link', () => { copy(location.href); toast('Link copied', { ms: 1200 }); }));

  /* ================================================================ record apps (187) */
  const searchItem = { t: 'i', title: 'Search this app', ph: 'Search…', w: 170, get: () => { const e = nat('.ra-bar .ra-q'); return e ? e.value : ''; }, set: (v) => { const e = nat('.ra-bar .ra-q'); if (e) { e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); } } };
  const nativeSel = (selector, title, w) => sel(title, () => optsOf(nat(selector)), () => { const s = nat(selector); return s ? s.value : ''; }, (v) => { const s = nat(selector); if (s) setNative(s, v); else toast('Not available in this view', { ms: 1400 }); }, { dyn: true, w: w || 128 });
  const viewsGroup = () => {
    const bs = natAll('.ra-bar .ra-views [data-view]');
    if (bs.length < 2) return null;
    return grp('Views', ...bs.map((btn) => { const v = btn.dataset.view, svg = btn.querySelector('svg'); const s = '.ra-bar [data-view="' + v + '"]'; return L(btn.title || v, svg ? svg.outerHTML : 'grid', () => click(s), { on: () => { const x = nat(s); return !!x && x.classList.contains('on'); } }); }));
  };
  const templatesMenu = () => { const api = defn().api, t = api.templates(); return t.length ? t.map((x) => ({ label: x.name + (x.builtIn ? '' : ' (yours)'), icon: 'copy', run: () => api.fromTemplate(x.name) })) : [{ label: 'No templates yet', run: () => {} }]; };
  const bulk = (s, msg) => () => { if (!click('#view .ra-bulk ' + s)) toast(msg || 'Tick items in the Table view first', { ms: 1600 }); };
  const noBulk = () => !nat('.ra-bulk');
  const REC_TABS = [
    { id: 'home', label: 'Home', groups: () => compact([
      grp('New', L('New ' + noun(), 'plus', createNew), m('From template', 'copy', templatesMenu, { lg: true }), featBtn('Paste a list', 'plus', /Add many/i)),
      viewsGroup(),
      grp('Find', stack(searchItem, row(nativeSel('.ra-bar select[data-f]:nth-of-type(1)', 'Filter', 110), nativeSel('.ra-bar select[data-tag]', 'Tag', 90)), row(b('Clear filters', 'close', () => { if (!click('#view .ra-sum [data-clear]')) { searchItem.set(''); toast('No filters are set', { ms: 1200 }); } }, { text: 'Clear filters' })))),
      grp('Sort', stack(nativeSel('.ra-bar select[data-sort]', 'Sort by', 140), nativeSel('.ra-bar select[data-group]', 'Group by', 140), m('Saved views', 'bookmarks', () => [], { text: 'Saved views', native: true }))),
      grp('History', L('Undo', 'undo', () => S.undo()), L('Redo', 'redo', () => S.redo()))
    ]) },
    { id: 'edit', label: 'Edit', groups: () => compact([
      grp('Select', L('Select all', 'check', () => { const c = nat('[data-ckall]'); if (c) { c.checked = !c.checked; c.dispatchEvent(new Event('change', { bubbles: true })); } else toast('Switch to the Table view to select several items', { ms: 1600 }); }), L('Clear selection', 'close', bulk('[data-bclr]', 'Nothing is selected'), { dis: noBulk })),
      grp('Selected items', L('Set field', 'edit', bulk('[data-bset]'), { dis: noBulk }), stack(b('Add tag', 'tag', bulk('[data-btag]'), { text: 'Add tag', dis: noBulk }), b('Duplicate', 'copy', bulk('[data-bdup]'), { text: 'Duplicate', dis: noBulk }), b('Export', 'download', bulk('[data-bexp]'), { text: 'Export', dis: noBulk })), L('Delete', 'trash', bulk('[data-bdel]'), { dis: noBulk })),
      grp('Open item', L('Back to list', 'left', () => { location.hash = '#/' + cur(); }, { dis: () => !S.route.id }), stack(b('Pin / unpin', 'pin', viaItem(/pin/i), { text: 'Pin / unpin', dis: () => !S.route.id }), b('Duplicate', 'copy', viaItem(/duplicate/i), { text: 'Duplicate', dis: () => !S.route.id }), b('Save as template', 'copy', viaItem(/template/i), { text: 'Save as template', dis: () => !S.route.id })), L('Delete item', 'trash', viaItem(/delete/i), { dis: () => !S.route.id })),
      plusGroup('Select and edit tools', ['Select', 'Edit'])
    ]) },
    { id: 'data', label: 'Data', groups: () => compact([
      plusGroup('Analyze', ['Analyze']),
      grp('Charts', L('Chart view', 'chart', () => { if (!click('.ra-bar [data-view="chart"]')) toast('This app has no chart view', { ms: 1500 }); }), L('Insights', 'eye', () => { K.db.setSetting('hideInsights', !K.db.settings.hideInsights); S.render(); }, { on: () => !K.db.settings.hideInsights })),
      grp('Import', L('Import CSV', 'upload', viaBar(/Import CSV/i)), L('Add samples', 'plus', viaBar(/Add sample/i, 'This app has no sample data')))
    ]) },
    { id: 'share', label: 'Share', groups: () => compact([
      grp('Export this list', L('Excel', 'download', viaBar(/Excel/i)), L('PDF', 'download', viaBar(/PDF/i)), L('CSV', 'download', viaBar(/CSV/i))),
      grp('Export this item', L('Word', 'download', viaItem(/Word/i), { dis: () => !S.route.id }), L('PDF', 'download', viaItem(/PDF/i), { dis: () => !S.route.id }), L('Markdown', 'copy', viaItem(/Markdown/i), { dis: () => !S.route.id })),
      printGroup(),
      plusGroup('More export and import', ['Export'])
    ]) },
    { id: 'view', label: 'View', groups: () => compact([
      plusGroup('View options', ['View']),
      grp('Quick', ...compact([featBtn('Compact rows', 'list', /compact/i), featBtn('Zebra stripes', 'table', /zebra|stripe/i), featBtn('Wrap text', 'edit', /wrap/i), featBtn('Show archived', 'eye', /archived/i)]).map((x) => stack(x))),
      ...viewCommon()
    ]) }
  ];

  /* ================================================================ other apps (13 core apps) */
  const CORE_TABS = [
    { id: 'home', label: 'Home', groups: () => compact([
      K.apps[cur()] && K.apps[cur()].create ? grp('New', L('New ' + noun(), 'plus', createNew)) : null,
      grp('Go to', L('Landing page', 'apps', () => { location.hash = '#/landing/' + cur(); }), stack(b('All apps', 'grid', () => { location.hash = '#/apps'; }, { text: 'All apps' }), b('Search everything', 'search', () => S.go('search'), { text: 'Search everything' }), b('Command palette', 'keyboard', () => S.palette(), { text: 'Command palette' }))),
      grp('History', L('Undo', 'undo', () => S.undo()), L('Redo', 'redo', () => S.redo())),
      mirrorGroup()
    ]) },
    { id: 'plus', label: 'Plus tools', groups: () => { const P = plusOf(); if (!P) return [grp('Plus tools', b('No extra tools for this app', '', () => {}, { text: 'No extra tools for this app' }))]; return [grp('Plus tools (' + P.F.length + ')', ...compact(P.cats.map((c) => catBtn(c[0]))))]; } },
    { id: 'share', label: 'Share', groups: () => compact([dataShare(), printGroup(), plusGroup('Export and import', ['Export'])]) },
    { id: 'view', label: 'View', groups: () => viewCommon() }
  ];

  const DEFS = {
    rec: { key: 'rec', gen: true, tabs: REC_TABS, file: fileItems },
    core: { key: 'core', gen: true, tabs: CORE_TABS, file: fileItems }
  };

  /* ---------- styles ---------- */
  const st = document.createElement('style');
  st.setAttribute('data-ribbon-all', '');
  st.textContent = '.rb.rb-gen{border-top:0}body.rb-gen-rec #view .ra>.ra-bar{display:none}#app.rb-focus #sidebar{display:none}#app.rb-focus .rb-gen,#app.rb-focus #topbar{display:none}@media print{.rb{display:none!important}}';
  document.head.appendChild(st);

  /* ---------- mounting ---------- */
  let el = null, sig = '';
  const remove = () => { if (el) { el.remove(); el = null; sig = ''; } document.body.classList.remove('rb-gen-rec'); };
  const sync = () => {
    const r = S.route, k = r && r.app;
    const want = k && K.apps[k] && SKIP.indexOf(k) < 0 && !(EDIT.indexOf(k) >= 0 && r.id);
    if (!want) { remove(); return; }
    const kind = isRec(k) ? 'rec' : 'core';
    const nsig = kind + '|' + k + '|' + (r.id ? 'item:' + r.id : 'list') + (kind === 'core' ? '|' + mirrorList().map((x) => x.label).join(',') : '');
    const tb = document.getElementById('topbar');
    if (!tb) return;
    if (el && el._kind !== kind) remove();
    if (!el) { el = build(DEFS[kind], null); el._kind = kind; el.classList.add('rb-gen'); tb.after(el); sig = ''; }
    else if (el.previousElementSibling !== tb) tb.after(el);
    if (sig !== nsig) { sig = nsig; el._show(LS.get('tab.' + DEFS[kind].key, 'home')); }
    document.body.classList.toggle('rb-gen-rec', kind === 'rec');
    zoomApply();
    el._ctx.refresh();
  };
  const render0 = S.render;
  S.render = function () { const out = render0.apply(this, arguments); try { sync(); } catch (e) { console.warn('ribbon-all', e); } return out; };
  K.ribbonAll = { sync, DEFS, mirrorList, plusOf, get el() { return el; } };
})();
