/* Docs Pro core: shared helpers for the Word-parity features in Docs (docs-pro-*.js).
   - K.dp: the open editor, the open document, the current user, settings, selection memory
   - a task pane on the right of the page (comments, spelling, styles of review, and so on)
   - a status bar under the page (page count, words, language, track changes, views, zoom)
   - ribbon tabs and groups, Plus menu groups and palette commands
   - a save filter: temporary markup (page gaps, highlights) is removed before a document is stored
   Load after beyond-docs.js and before the other docs-pro files. */
(function () {
  'use strict';
  const U = K.util, UI = K.ui, esc = U.esc;
  const DP = (K.dp = { v: 1 });
  DP.esc = esc;

  /* ---------- editor and document ---------- */
  DP.ed = () => document.querySelector('.view-docs .doc-editor');
  DP.page = () => document.querySelector('.view-docs .doc-page');
  DP.wrap = () => document.querySelector('.view-docs .doc-wrap');
  DP.id = () => (K.shell.route && K.shell.route.app === 'docs' ? K.shell.route.id : null);
  DP.doc = (id) => K.db.get('docs', id || DP.id());
  DP.fire = () => { const e = DP.ed(); if (e) e.dispatchEvent(new Event('input', { bubbles: true })); };
  /* save fields on the open document without re-rendering the editor */
  DP.patch = (patch, label, id) => { const d = DP.doc(id); if (!d) return null; return K.db.update('docs', d.id, patch, { silent: true, label: label || 'Edit document' }); };
  DP.meta = (key, def, id) => { const d = DP.doc(id); const v = d && d[key]; return v === undefined ? (typeof def === 'function' ? def() : def) : v; };
  DP.need = (fn) => (...a) => { if (!DP.ed()) return UI.toast('Open a document first'); try { const r = fn(...a); if (r && r.catch) r.catch(DP.fail); return r; } catch (e) { DP.fail(e); } };
  DP.fail = (e) => { console.error(e); UI.toast('That did not work: ' + (e && e.message || e), { error: true }); };
  /* save a version, then run fn; fn returns a count of changes or false */
  DP.mut = (label, fn) => {
    const d = DP.doc(); if (!d) return;
    const before = DP.clean(DP.ed().innerHTML);
    const n = fn();
    if (n === 0 || n === false) { UI.toast('Nothing to change'); return n; }
    const vs = (DP.doc().versions || []).slice(); vs.unshift({ at: Date.now(), title: d.title, html: before, label: 'Before: ' + label });
    DP.patch({ versions: vs.slice(0, 15) }, 'Save version');
    DP.fire();
    return n;
  };

  /* ---------- the person using GSD (author of changes and comments) ---------- */
  const COLORS = ['#2f5bea', '#c2185b', '#2e7d32', '#ef6c00', '#6a1b9a', '#00796b', '#5d4037', '#3949ab'];
  DP.user = () => { const u = (K.db.settings.dp || {}).user || {}; const name = u.name || 'You'; return { name, initials: u.initials || name.split(/\s+/).map((w) => w[0] || '').join('').slice(0, 3).toUpperCase(), color: u.color || COLORS[0] }; };
  DP.colorFor = (name) => { let h = 0; String(name || '').split('').forEach((c) => { h = (h * 31 + c.charCodeAt(0)) >>> 0; }); return name === DP.user().name ? DP.user().color : COLORS[h % COLORS.length]; };
  DP.get = (k, def) => { const s = K.db.settings.dp || {}; return s[k] === undefined ? def : s[k]; };
  DP.set = (k, v) => { const s = Object.assign({}, K.db.settings.dp || {}); if (v === undefined) delete s[k]; else s[k] = v; K.db.setSetting('dp', s); };
  DP.setUser = async () => {
    const u = DP.user();
    const v = await UI.form({ title: 'Your name for changes and comments', ok: 'Save', fields: [{ name: 'name', label: 'Name', value: u.name === 'You' ? '' : u.name }, { name: 'initials', label: 'Initials', value: u.initials }, { name: 'color', label: 'Colour', type: 'color', value: u.color }] });
    if (!v) return;
    DP.set('user', { name: (v.name || '').trim() || 'You', initials: (v.initials || '').trim(), color: v.color || COLORS[0] });
    UI.toast('Saved. New changes and comments use “' + DP.user().name + '”');
  };
  DP.now = () => new Date().toISOString();
  DP.when = (iso) => { try { const d = new Date(iso); return isNaN(d) ? '' : d.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }); } catch (e) { return ''; } };
  DP.uid = (p) => (p || 'dp') + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

  /* ---------- selection memory ---------- */
  DP.range = null;
  document.addEventListener('selectionchange', () => { const e = DP.ed(), s = getSelection(); if (e && s.rangeCount && e.contains(s.anchorNode)) DP.range = s.getRangeAt(0).cloneRange(); });
  DP.restore = () => { const e = DP.ed(); if (!e) return null; e.focus({ preventScroll: true }); const s = getSelection(); if (DP.range && e.contains(DP.range.startContainer)) { s.removeAllRanges(); s.addRange(DP.range); } else if (!s.rangeCount || !e.contains(s.anchorNode)) { const r = document.createRange(); r.selectNodeContents(e); r.collapse(false); s.removeAllRanges(); s.addRange(r); } return s.getRangeAt(0); };
  DP.selText = () => (DP.range && !DP.range.collapsed ? DP.range.toString() : '');
  DP.insertHtml = (html) => { DP.restore(); let ok = false; try { ok = document.execCommand('insertHTML', false, html); } catch (e) { ok = false; } if (!ok) DP.ed().insertAdjacentHTML('beforeend', html); DP.fire(); };
  DP.anchorEl = () => { const r = DP.range; if (!r) return null; const n = r.startContainer; return n.nodeType === 1 ? n : n.parentElement; };
  /* the leaf block (paragraph, heading, list item, cell) holding the caret */
  DP.BLOCK = 'p,h1,h2,h3,h4,h5,h6,li,blockquote,pre,td,th,dd,dt,figcaption';
  DP.blockOf = (n) => { n = n && (n.nodeType === 1 ? n : n.parentElement); const b = n && n.closest(DP.BLOCK); return b && DP.ed() && DP.ed().contains(b) ? b : null; };
  DP.textNodes = (root, skip) => { const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), o = []; let n; while ((n = w.nextNode())) { if (skip && n.parentElement && n.parentElement.closest(skip)) continue; o.push(n); } return o; };

  /* ---------- save filter: strip temporary markup ---------- */
  const strippers = [];
  DP.stripper = (fn) => strippers.push(fn);
  DP.clean = (html) => {
    if (!html || !strippers.length || !/data-dpt|class="[^"]*dpt/.test(html)) return html;
    const box = document.createElement('div'); box.innerHTML = html;
    box.querySelectorAll('[data-dpt]').forEach((n) => { if (n.dataset.dpt === 'unwrap') n.replaceWith(...Array.from(n.childNodes)); else n.remove(); });
    strippers.forEach((f) => { try { f(box); } catch (e) { console.warn(e); } });
    return box.innerHTML;
  };
  /* every write of a document's html goes through the filter (and the encryption hook in docs-pro-review.js) */
  const hooks = [];
  DP.saveHook = (fn) => hooks.push(fn);
  const origUpdate = K.db.update;
  K.db.update = function (col, id, patch, opts) {
    if (col === 'docs' && patch && typeof patch.html === 'string') {
      patch = Object.assign({}, patch, { html: DP.clean(patch.html) });
      for (const h of hooks) { const r = h(id, patch, opts); if (r) patch = r; }
    }
    return origUpdate.call(this, col, id, patch, opts);
  };

  /* ---------- editor lifecycle ---------- */
  const mounts = [];
  DP.onEditor = (fn) => { mounts.push(fn); const e = DP.ed(); if (e && e.dataset.dpMounted) try { fn(e, DP.id()); } catch (x) { console.warn(x); } };
  const scan = () => {
    const e = DP.ed(); if (!e || e.dataset.dpMounted) return;
    e.dataset.dpMounted = '1';
    const id = DP.id();
    mounts.forEach((fn) => { try { fn(e, id); } catch (x) { console.error('docs-pro mount', x); } });
  };
  let q = false;
  const queue = () => { if (q) return; q = true; requestAnimationFrame(() => { q = false; scan(); }); };
  new MutationObserver(queue).observe(document.getElementById('view') || document.body, { childList: true, subtree: true });
  window.addEventListener('hashchange', queue); queue();
  /* the attribute that marks a mounted editor is not part of the document */
  DP.stripper((box) => box.querySelectorAll('[data-dp-mounted]').forEach((n) => n.removeAttribute('data-dp-mounted')));

  /* ---------- keyboard shortcuts in the editor ---------- */
  const keys = {};
  DP.key = (combo, fn) => { keys[combo.toLowerCase()] = fn; };
  const comboOf = (e) => [(e.ctrlKey || e.metaKey) && 'ctrl', e.altKey && 'alt', e.shiftKey && 'shift', e.key.length === 1 ? e.key.toLowerCase() : e.key.toLowerCase()].filter(Boolean).join('+');
  document.addEventListener('keydown', (e) => {
    if (!DP.ed() || UI.hasModal()) return;
    const inDoc = document.activeElement && (DP.ed().contains(document.activeElement) || document.activeElement === document.body || (document.activeElement.closest && document.activeElement.closest('.view-docs')));
    if (!inDoc) return;
    const f = keys[comboOf(e)];
    if (f) { e.preventDefault(); e.stopPropagation(); DP.need(f)(); }
  }, true);

  /* ---------- styles ---------- */
  DP.css = (id, text) => { let s = document.getElementById(id); if (!s) { s = document.createElement('style'); s.id = id; document.head.appendChild(s); } s.textContent = text; return s; };
  DP.css('dp-core-css', `
.view-docs .doc-body { position: relative; }
.dp-pane { width: 320px; flex: none; border-left: 1px solid var(--line); background: var(--surface); display: flex; flex-direction: column; min-height: 0; }
.dp-pane-head { display: flex; align-items: center; gap: 6px; padding: 8px 10px; border-bottom: 1px solid var(--line); font-weight: 600; font-size: 13px; }
.dp-pane-head .t { flex: 1; }
.dp-pane-body { flex: 1; overflow: auto; padding: 10px; font-size: 13px; }
.dp-pane-body .dp-row { display: flex; gap: 6px; align-items: center; flex-wrap: wrap; margin: 6px 0; }
.dp-card { border: 1px solid var(--line); border-radius: 8px; padding: 8px 10px; margin: 0 0 8px; background: var(--surface); }
.dp-card.on { border-color: var(--accent); box-shadow: 0 0 0 2px color-mix(in srgb, var(--accent) 25%, transparent); }
.dp-card .who { font-weight: 600; font-size: 12px; display: flex; align-items: center; gap: 6px; }
.dp-card .when { color: var(--text-3); font-size: 11px; font-weight: 400; }
.dp-card .body { margin: 4px 0; white-space: pre-wrap; overflow-wrap: anywhere; }
.dp-av { width: 20px; height: 20px; border-radius: 50%; color: #fff; display: inline-flex; align-items: center; justify-content: center; font-size: 10px; font-weight: 700; flex: none; }
.dp-muted { color: var(--text-3); }
.dp-status { display: flex; align-items: center; gap: 10px; padding: 3px 12px; border-top: 1px solid var(--line); background: var(--surface); font-size: 12px; color: var(--text-2); flex: none; user-select: none; }
.dp-status button { border: 0; background: none; color: inherit; font: inherit; cursor: pointer; padding: 2px 6px; border-radius: 4px; }
.dp-status button:hover { background: var(--hover); }
.dp-status button.on { background: var(--sel); color: var(--text); }
.dp-status .sp { flex: 1; }
.dp-status input[type=range] { width: 110px; }
.dp-banner { display: flex; gap: 10px; align-items: center; padding: 6px 12px; background: color-mix(in srgb, var(--warn) 18%, var(--surface)); border-bottom: 1px solid var(--line); font-size: 13px; }
.dp-banner .sp { flex: 1; }
.dp-list { list-style: none; margin: 0; padding: 0; }
.dp-list li { padding: 5px 6px; border-radius: 6px; cursor: pointer; }
.dp-list li:hover { background: var(--hover); }
.dp-kbd { font: 11px var(--mono); background: var(--surface-2); border: 1px solid var(--line); border-radius: 4px; padding: 0 4px; }
.dp-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(90px, 1fr)); gap: 6px; }
.dp-grid button { border: 1px solid var(--line); background: var(--surface); border-radius: 6px; padding: 6px; cursor: pointer; font-size: 12px; color: var(--text); }
.dp-grid button:hover { border-color: var(--accent); }
.dp-tbl { border-collapse: collapse; width: 100%; font-size: 12px; }
.dp-tbl td, .dp-tbl th { border: 1px solid var(--line); padding: 3px 6px; text-align: left; vertical-align: top; }
.dp-field { display: flex; flex-direction: column; gap: 3px; margin: 0 0 8px; font-size: 12px; }
.dp-field > span { color: var(--text-2); }
@media print { .dp-pane, .dp-status, .dp-banner { display: none !important; } }
`);

  /* ---------- task pane ---------- */
  let paneState = null;
  DP.pane = (id, title, render, opts = {}) => {
    const body = document.querySelector('.view-docs .doc-body'); if (!body) return null;
    const old = body.querySelector('.dp-pane');
    if (old && old.dataset.pane === id && !opts.refresh) { old.remove(); paneState = null; return null; }
    if (old) old.remove();
    const p = U.h('<aside class="dp-pane" data-pane="' + esc(id) + '"><div class="dp-pane-head"><span class="t">' + esc(title) + '</span><button class="icon-btn sm" data-x title="Close">' + K.icon('close') + '</button></div><div class="dp-pane-body"></div></aside>');
    p.querySelector('[data-x]').onclick = () => { p.remove(); paneState = null; if (opts.onClose) opts.onClose(); };
    body.appendChild(p);
    paneState = { id, title, render, opts };
    const b = p.querySelector('.dp-pane-body');
    try { render(b, p); } catch (e) { DP.fail(e); }
    K.hydrateIcons && K.hydrateIcons(p);
    return b;
  };
  DP.paneOpen = (id) => { const p = document.querySelector('.view-docs .dp-pane'); return !!p && (!id || p.dataset.pane === id); };
  DP.refreshPane = (id) => { if (paneState && DP.paneOpen(paneState.id) && (!id || paneState.id === id)) DP.pane(paneState.id, paneState.title, paneState.render, Object.assign({}, paneState.opts, { refresh: true })); };
  DP.onEditor(() => { if (paneState && !DP.paneOpen()) DP.pane(paneState.id, paneState.title, paneState.render, Object.assign({}, paneState.opts, { refresh: true })); });

  /* ---------- banners above the page ---------- */
  DP.banner = (id, html, buttons) => {
    const wrap = document.querySelector('.view-docs .doc-body'); if (!wrap) return null;
    const host = wrap.parentElement;
    let b = host.querySelector('.dp-banner[data-b="' + id + '"]');
    if (!html) { if (b) b.remove(); return null; }
    if (!b) { b = U.h('<div class="dp-banner" data-b="' + esc(id) + '"></div>'); host.insertBefore(b, wrap); }
    b.innerHTML = '<span>' + html + '</span><span class="sp"></span>';
    (buttons || []).forEach((x) => { const btn = U.h('<button class="btn sm' + (x.primary ? ' primary' : '') + '">' + esc(x.label) + '</button>'); btn.onclick = x.run; b.appendChild(btn); });
    return b;
  };

  /* ---------- status bar ---------- */
  const statusParts = [];
  DP.status = (order, render) => { statusParts.push({ order, render }); statusParts.sort((a, b) => a.order - b.order); DP.drawStatus(); };
  DP.drawStatus = () => {
    const body = document.querySelector('.view-docs .doc-body'); if (!body) return;
    const host = body.parentElement;
    let bar = host.querySelector('.dp-status');
    if (!bar) { bar = U.h('<div class="dp-status" role="status"></div>'); host.insertBefore(bar, body.nextSibling); }
    bar.innerHTML = '';
    statusParts.forEach((p) => { try { const el = p.render(); if (el) bar.appendChild(typeof el === 'string' ? U.h('<span>' + el + '</span>') : el); } catch (e) { console.warn(e); } });
  };
  const redrawSoon = U.debounce(() => DP.drawStatus(), 250);
  DP.onEditor((ed) => { DP.drawStatus(); ed.addEventListener('input', redrawSoon); });
  DP.status(50, () => U.h('<span class="sp"></span>'));

  /* ---------- ribbon, Plus menu and palette ---------- */
  const RB = K.ribbon;
  DP.rb = RB && RB.api;
  DP.tab = (tab, beforeId) => {
    if (!RB || !RB.defs.docs) return;
    const tabs = RB.defs.docs.tabs, ex = tabs.findIndex((t) => t.id === tab.id);
    if (ex >= 0) tabs.splice(ex, 1);
    const i = beforeId ? tabs.findIndex((t) => t.id === beforeId) : -1;
    if (i >= 0) tabs.splice(i, 0, tab); else tabs.push(tab);
  };
  /* add groups to an existing tab: fn returns an array of groups */
  DP.extendTab = (id, fn, first) => {
    if (!RB || !RB.defs.docs) return;
    const t = RB.defs.docs.tabs.find((x) => x.id === id); if (!t) return;
    const orig = t.groups;
    t.groups = () => (first ? fn().concat(orig()) : orig().concat(fn()));
  };
  const EP = K.edPlus;
  DP.cat = (key, label, icon) => EP && EP.cat('docs', key, label, icon);
  DP.tool = (cat, label, icon, run) => EP && EP.add('docs', cat, label, icon, (x) => DP.need(run)(x));
  DP.cmd = (title, run, icon) => {
    try { if (K.gx && K.gx.cmd) K.gx.cmd({ title: 'Docs: ' + title, icon: icon || 'docs', group: 'Docs', run: DP.need(run) }); } catch (e) { /* ignore */ }
  };
  /* one call registers a feature in the Plus menu and the palette */
  DP.feature = (cat, label, icon, run) => { DP.tool(cat, label, icon, run); DP.cmd(label.replace(/…$/, ''), run, icon); return run; };

  /* ---------- small helpers ---------- */
  DP.dlg = (title, body, actions, o = {}) => UI.modal(Object.assign({ title, body, actions: actions || [{ label: 'Close', primary: true, value: true }], wide: o.wide !== false }, o));
  DP.form = (title, fields, ok) => UI.form({ title, fields, ok: ok || 'OK' });
  DP.download = (name, data, type) => { const blob = data instanceof Blob ? data : new Blob([data], { type: type || 'application/octet-stream' }); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500); };
  DP.safeName = (s) => (U.safeName ? U.safeName(s) : String(s || 'document').replace(/[\\/:*?"<>|]+/g, '_'));
  DP.jsonAttr = (el, name, def) => { try { return JSON.parse(el.getAttribute(name) || 'null') || def; } catch (e) { return def; } };
  DP.setJson = (el, name, v) => el.setAttribute(name, JSON.stringify(v));
  DP.sha256 = async (text) => { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)); return Array.from(new Uint8Array(b)).map((x) => x.toString(16).padStart(2, '0')).join(''); };
  DP.loadScript = (src) => new Promise((res, rej) => { if (document.querySelector('script[data-dp-src="' + src + '"]')) return res(); const s = document.createElement('script'); s.src = src; s.dataset.dpSrc = src; s.onload = () => res(); s.onerror = () => rej(new Error('Could not load ' + src)); document.head.appendChild(s); });
  DP.gunzip = async (b64) => { const bin = atob(b64), u8 = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i); return new Response(new Blob([u8]).stream().pipeThrough(new DecompressionStream('gzip'))).text(); };
  DP.pickFile = async (accept) => { const f = await U.pickFiles(accept); return f && f[0]; };
  DP.fileToDataUrl = (f) => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(f); });
  DP.wordsOf = (t) => String(t || '').match(/[\p{L}\p{N}'’]+/gu) || [];
  DP.ready = true;
})();
