/* Right-click menus for every app and for the menus within them.
   One handler listens for the browser's contextmenu event and works out what was clicked, from the page itself:
   an item (row, card or link to an item), a table header or cell, a chart or image, a link, an editor, the ribbon,
   the top bar, the sidebar, or empty space in an app. It then builds a menu from what is available:
   the item actions every collection shares, the choices and links of the item's own fields, the app's own Plus tools,
   and the view and navigation commands. Because everything is read from K.apps, K.types, K.rec.defs and the Plus
   registries, all 200 apps get a menu, including apps added later. Apps can add their own entries with K.ctxMenu.add.

   Hold Shift while right-clicking to get the browser's own menu. Text boxes keep the browser's menu (spell check, paste).
   Turn the menus off with the command "Right-click menus: turn off" (stored with the other browser settings,
   so Reset browser settings turns them back on). Load after nav-plus.js and the Plus files, before main.js. */
(function () {
  'use strict';
  const U = K.util, UI = K.ui, S = K.shell, gx = K.gx, esc = U.esc;
  const KEY = 'ctxMenus';
  const enabled = () => gx.ls.get(KEY, true) !== false;
  const CORE_PINNABLE = new Set(['docs', 'sheets', 'slides', 'notes', 'tasks', 'projects', 'contacts', 'bookmarks', 'files', 'events']);

  /* ---------- small helpers ---------- */
  const SEP = '-';
  const warn = (what, e) => { try { console.warn('context-menus: ' + what, e); } catch (x) { /* ignore */ } };
  const safe = (what, fn) => { try { return fn() || []; } catch (e) { warn(what, e); return []; } };
  const tidy = (list) => {
    const out = [];
    list.flat().forEach((x) => { if (!x) return; if (x === SEP) { if (out.length && out[out.length - 1] !== SEP) out.push(SEP); } else out.push(x); });
    while (out.length && out[out.length - 1] === SEP) out.pop();
    return out;
  };
  const item = (label, icon, run) => ({ label, icon, run: () => Promise.resolve().then(run).catch((e) => { console.error(e); UI.toast('That did not work: ' + (e && e.message || e), { error: true }); }) });
  const copy = (t, msg) => { if (K.copyText) return K.copyText(t); try { navigator.clipboard.writeText(t).then(() => UI.toast(msg || 'Copied', { ms: 1200 }), () => UI.toast('Could not copy', { error: true })); } catch (e) { UI.toast('Could not copy', { error: true }); } };
  const click = (sel) => { const el = document.querySelector(sel); if (el) el.click(); return !!el; };
  const render = () => { try { S.render(); } catch (e) { warn('render', e); } };
  const pageUrl = (hash) => location.href.split('#')[0] + (hash || location.hash || '');
  const stampOf = (d) => gx.stamp(d);
  const addDays = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return stampOf(d); };
  const lab = (k) => { const s = String(k).replace(/([a-z])([A-Z])/g, '$1 $2').replace(/[_-]+/g, ' '); return s.charAt(0).toUpperCase() + s.slice(1); };

  /* ---------- the anchor the menu opens from (a 1 px box at the pointer) ---------- */
  let anchor = null;
  const placeAnchor = (x, y) => {
    if (anchor) anchor.remove();
    anchor = document.createElement('div');
    anchor.setAttribute('data-ctx-anchor', '');
    anchor.style.cssText = 'position:fixed;width:1px;height:1px;opacity:0;pointer-events:none;left:' + Math.round(x) + 'px;top:' + Math.round(y) + 'px';
    document.body.appendChild(anchor);
    return anchor;
  };
  const sub = (label, icon, build) => ({ label: label + ' ▸', icon, run: () => setTimeout(() => { const items = tidy([build()]); if (items.length) UI.menu(anchor, items); }, 0) });

  /* ---------- where are we, and what is under the pointer ---------- */
  const curApp = () => {
    const r = S.route || {};
    let k = r.app === 'landing' ? String(r.id || '').replace(/^~/, '') : r.app;
    if (!k) k = (location.hash.match(/^#\/([^/?]+)/) || [])[1] || 'dashboard';
    return decodeURIComponent(k);
  };
  const appOf = (k) => (K.apps && K.apps[k]) || null;
  const defOf = (k) => (K.rec && K.rec.defs && K.rec.defs[k]) || null;
  const defOfCol = (col) => (K.rec && K.rec.defs ? Object.values(K.rec.defs).find((d) => d.col === col) : null) || null;
  const colsOf = (k) => Object.keys(K.types || {}).filter((c) => K.types[c].app === k);
  const nounOf = (k) => { const a = appOf(k); return a ? String(a.noun || a.title || k).toLowerCase() : 'item'; };

  let prefixCache = null, prefixN = -1;
  const prefixes = () => {
    const cols = Object.keys(K.types || {});
    if (prefixCache && prefixN === cols.length) return prefixCache;
    prefixN = cols.length;
    prefixCache = cols.map((col) => { try { const p = K.types[col].href('\u0001'), i = p.indexOf('\u0001'); return i < 0 ? null : { col, pre: p.slice(0, i) }; } catch (e) { return null; } }).filter(Boolean).sort((a, b) => b.pre.length - a.pre.length);
    return prefixCache;
  };
  const fromHref = (h) => {
    if (!h) return null;
    const i = h.indexOf('#'); if (i < 0) return null; h = h.slice(i);
    for (const p of prefixes()) {
      if (!h.startsWith(p.pre)) continue;
      let id = h.slice(p.pre.length).split(/[?&#/]/)[0];
      try { id = decodeURIComponent(id); } catch (e) { /* keep */ }
      const it = id && K.db.get(p.col, id);
      if (it) return { col: p.col, it };
    }
    return null;
  };
  const fromId = (id, app) => {
    if (!id) return null;
    for (const col of colsOf(app)) { const it = K.db.get(col, id); if (it) return { col, it }; }
    return null;
  };
  const findItem = (el, app) => {
    for (let n = el; n && n !== document.body; n = n.parentElement) {
      if (n.matches && n.matches('a[href*="#/"]')) { const r = fromHref(n.getAttribute('href')); if (r) return Object.assign(r, { el: n }); }
      if (n.dataset && n.dataset.id) { const r = fromId(n.dataset.id, app); if (r) return Object.assign(r, { el: n }); }
      if (n.id === 'view') break;
    }
    return null;
  };
  const inEditable = (el) => !!(el.closest && el.closest('input,textarea,select,[contenteditable=""],[contenteditable="true"]'));
  const isTextField = (el) => !!(el.closest && el.closest('input,textarea,select'));
  const bigSvg = (el) => { const s = el.closest && el.closest('svg'); if (!s || s.closest('button,.ico,.icon-btn,.rb,#nav,.brand-mark,.menu')) return null; const b = s.getBoundingClientRect(); return b.width >= 80 && b.height >= 50 ? s : null; };

  /* ---------- the Plus tools of an app, from whichever registry owns them ---------- */
  const plusSets = (k) => {
    const out = [];
    const d = defOf(k);
    if (d && K.rec.plus) out.push({ title: 'Plus tools', cats: K.rec.plus.cats, F: K.rec.plus.features, ctx: () => K.rec.plus.ctxOf(d, d.api) });
    if (K.edPlus && K.edPlus.apps && K.edPlus.apps[k]) { const a = K.edPlus.apps[k]; out.push({ title: (a.title || appOf(k).title) + ' editor tools', cats: a.cats, F: a.F, ctx: () => a.ctx() }); }
    if (K.corePlus && K.corePlus.apps && K.corePlus.apps.includes(k)) out.push({ title: k === 'docs' || k === 'sheets' || k === 'slides' || k === 'notes' ? 'Collection tools' : 'Plus tools', cats: K.corePlus.cats, F: K.corePlus.features, ctx: () => K.corePlus.ctxOf(k) });
    if (K.miscPlus && K.miscPlus.apps && K.miscPlus.apps[k] && K.miscPlus.ctx && K.miscPlus.ctx[k]) { const a = K.miscPlus.apps[k]; out.push({ title: 'Plus tools', cats: a.cats, F: a.F, ctx: () => K.miscPlus.ctx[k]() }); }
    return out;
  };
  const runTool = (f, x) => Promise.resolve().then(() => f.run(x)).catch((e) => { console.error(e); UI.toast('That did not work: ' + (e && e.message || e), { error: true }); });
  const plusItems = (k) => plusSets(k).map((ps) => sub(ps.title, 'apps', () => ps.cats.map(([c, label, icon]) => {
    const fs = ps.F.filter((f) => f.cat === c);
    return fs.length ? sub(label + ' (' + fs.length + ')', icon, () => { const x = ps.ctx(); return fs.map((f) => item(f.label, f.icon, () => runTool(f, x))); }) : null;
  })));
  /* run one named feature of the record-app Plus list, if it exists in this build */
  const feature = (k, label, icon, text) => {
    const d = defOf(k); if (!d || !K.rec.plus) return null;
    const f = K.rec.plus.features.find((x) => x.label === label); if (!f) return null;
    return item(text || label, icon || f.icon, () => runTool(f, K.rec.plus.ctxOf(d, d.api)));
  };

  /* ---------- item menu: what every collection shares, then what this item's fields allow ---------- */
  const titleKey = (col, it) => { const d = defOfCol(col); if (d && d.fields && d.fields[0] && d.fields[0].k) return d.fields[0].k; return 'title' in it ? 'title' : 'name' in it ? 'name' : null; };
  const titleOf = (col, it) => { try { return K.types[col].title(it) || 'Untitled'; } catch (e) { return it.title || it.name || 'Untitled'; } };
  const hrefOf = (col, it) => K.types[col].href(it.id);
  const patch = (col, it, p, label) => { K.db.update(col, it.id, p, { label }); render(); };
  const asText = (col, it) => {
    const d = defOfCol(col), keys = d && d.fields ? d.fields.filter((f) => !f.calc).map((f) => [f.k, f.label || lab(f.k)]) : Object.keys(it).filter((k) => !/^(id|created|updated|sample|_)/.test(k)).map((k) => [k, lab(k)]);
    return titleOf(col, it) + '\n' + keys.filter(([k]) => it[k] != null && it[k] !== '' && it[k] !== false && k !== titleKey(col, it)).map(([k, l]) => l + ': ' + (Array.isArray(it[k]) ? it[k].join(', ') : typeof it[k] === 'object' ? JSON.stringify(it[k]) : it[k])).join('\n');
  };
  const choicesOf = (f) => { const o = f.options || f.choices || f.values; return Array.isArray(o) ? o.map((v) => (v && typeof v === 'object' ? { value: v.value !== undefined ? v.value : v.k, label: v.label || String(v.value) } : { value: v, label: String(v) })) : []; };
  const ftype = (f) => f.ftype || f.type;

  const fieldItems = (col, it) => {
    const d = defOfCol(col); if (!d || !d.fields) return [];
    const out = [];
    d.fields.filter((f) => !f.calc).forEach((f) => {
      const t = ftype(f), ch = choicesOf(f);
      if (ch.length >= 2 && ch.length <= 14)
        out.push(sub('Set ' + (f.label || lab(f.k)).toLowerCase(), 'edit', () => ch.map((c) => item((String(it[f.k]) === String(c.value) ? '✓ ' : '') + c.label, 'edit', () => patch(col, it, { [f.k]: c.value }, 'Set ' + (f.label || f.k))))));
      else if (t === 'checkbox' || t === 'bool' || t === 'boolean' || t === 'check') out.push(item((it[f.k] ? 'Clear: ' : 'Mark: ') + (f.label || lab(f.k)), 'check', () => patch(col, it, { [f.k]: !it[f.k] }, 'Toggle ' + (f.label || f.k))));
      else if (t === 'url' && /^https?:\/\//i.test(String(it[f.k] || ''))) out.push(item('Open ' + (f.label || 'link').toLowerCase() + ' in a new tab', 'external', () => window.open(it[f.k], '_blank', 'noopener')), item('Copy ' + (f.label || 'link').toLowerCase(), 'copy', () => copy(it[f.k])));
      else if (t === 'email' && it[f.k]) out.push(item('Write to ' + it[f.k], 'external', () => { location.href = 'mailto:' + it[f.k]; }), item('Copy email address', 'copy', () => copy(it[f.k])));
      else if (t === 'phone' && it[f.k]) out.push(item('Call ' + it[f.k], 'external', () => { location.href = 'tel:' + String(it[f.k]).replace(/[^\d+]/g, ''); }), item('Copy phone number', 'copy', () => copy(it[f.k])));
    });
    return out;
  };

  /* apps whose items have their own natural actions (names of the fields are those the app files use) */
  const OWN = {
    tasks: (col, it) => [
      item(it.status === 'done' ? 'Mark as not done' : 'Mark as done', 'check', () => patch(col, it, it.status === 'done' ? { status: it.prevStatus || 'todo' } : { status: 'done', prevStatus: it.status }, it.status === 'done' ? 'Reopen task' : 'Complete task')),
      sub('Due date', 'calendar', () => [item('Today', 'calendar', () => patch(col, it, { due: addDays(0) }, 'Due today')), item('Tomorrow', 'calendar', () => patch(col, it, { due: addDays(1) }, 'Due tomorrow')), item('Next week', 'calendar', () => patch(col, it, { due: addDays(7) }, 'Due next week')), it.due ? item('Clear due date', 'close', () => patch(col, it, { due: '' }, 'Clear due date')) : null])
    ],
    events: (col, it) => [item('Copy to tomorrow', 'calendar', () => { const c = Object.assign({}, it); ['id', 'created', 'updated', 'sample'].forEach((k) => delete c[k]); c.date = addDays(1); K.db.create(col, c, { label: 'Copy event' }); UI.toast('Copied to tomorrow', { ms: 1500 }); render(); })],
    bookmarks: (col, it) => (/^https?:\/\//i.test(it.url || '') ? [item('Open link in a new tab', 'external', () => window.open(it.url, '_blank', 'noopener')), item('Copy link address', 'copy', () => copy(it.url))] : []),
    contacts: (col, it) => [it.email ? item('Write to ' + it.email, 'external', () => { location.href = 'mailto:' + it.email; }) : null, it.email ? item('Copy email address', 'copy', () => copy(it.email)) : null, it.phone ? item('Call ' + it.phone, 'external', () => { location.href = 'tel:' + String(it.phone).replace(/[^\d+]/g, ''); }) : null, it.phone ? item('Copy phone number', 'copy', () => copy(it.phone)) : null]
  };
  const extras = {}; /* K.ctxMenu.add */

  const selectionOf = (app) => { const d = defOf(app); return d && d.api && d.api.st && d.api.st.sel instanceof Set ? d.api.st.sel : null; };

  const itemMenu = (t) => {
    const { col, it } = t.hit, app = (K.types[col] && K.types[col].app) || t.app, d = defOfCol(col), key = titleKey(col, it);
    const href = hrefOf(col, it), out = [];
    out.push(item('Open', 'external', () => gx.go(href)), item('Open in a new tab', 'external', () => window.open(pageUrl(href), '_blank')));
    out.push(SEP);
    if (key) out.push(item('Rename…', 'edit', async () => { const v = await UI.prompt('Name', String(it[key] || ''), { title: 'Rename', ok: 'Rename' }); if (v != null && v !== String(it[key] || '')) patch(col, it, { [key]: v }, 'Rename'); }));
    if (CORE_PINNABLE.has(col) || CORE_PINNABLE.has(app) || 'pinned' in it) out.push(item(it.pinned ? 'Unpin' : 'Pin', 'pin', () => patch(col, it, { pinned: !it.pinned }, it.pinned ? 'Unpin' : 'Pin')));
    if (d) out.push(item(it.archived ? 'Restore from archive' : 'Archive', 'eye', () => patch(col, it, { archived: !it.archived }, it.archived ? 'Restore' : 'Archive')));
    out.push(...safe('own actions', () => (OWN[col] || OWN[app] || (() => []))(col, it)));
    out.push(...safe('field actions', () => fieldItems(col, it)));
    out.push(...safe('extras', () => [].concat(...(extras[col] || []).concat(extras[app] || []).map((fn) => fn(col, it, t) || []))));
    out.push(SEP);
    out.push(item('Add tag…', 'tag', async () => { const v = await UI.prompt('Tag', '', { title: 'Add tag', ok: 'Add' }); const tag = String(v || '').trim().replace(/^#/, ''); if (tag) patch(col, it, { tags: Array.from(new Set((it.tags || []).concat(tag))) }, 'Add tag'); }));
    if ((it.tags || []).length) out.push(sub('Remove tag', 'tag', () => it.tags.map((tg) => item(tg, 'close', () => patch(col, it, { tags: it.tags.filter((x) => x !== tg) }, 'Remove tag')))));
    out.push(sub('Copy', 'copy', () => [item('Copy name', 'copy', () => copy(titleOf(col, it))), item('Copy link', 'copy', () => copy(pageUrl(href))), item('Copy as text', 'copy', () => copy(asText(col, it))), item('Copy as JSON', 'copy', () => copy(JSON.stringify(it, null, 2))), t.cell ? item('Copy this cell', 'copy', () => copy(t.cell.innerText.trim())) : null]));
    out.push(item('Download as JSON', 'download', () => U.download(U.safeName(titleOf(col, it)) + '.json', JSON.stringify(it, null, 2), 'application/json')));
    out.push(item('Duplicate', 'copy', () => { K.db.duplicate(col, it.id); UI.toast('Duplicated · Ctrl Z to undo', { ms: 1800 }); render(); }));
    const sel = selectionOf(app);
    if (sel && d) out.push(item(sel.has(it.id) ? 'Deselect' : 'Select', 'check', () => { if (sel.has(it.id)) sel.delete(it.id); else sel.add(it.id); render(); }));
    if (col !== 'files') {
      out.push(SEP, item('Delete…', 'trash', async () => {
        if (!(await UI.confirm('Delete “' + titleOf(col, it) + '”? You can undo with Ctrl Z.', { title: 'Delete', ok: 'Delete', danger: true }))) return;
        K.db.remove(col, it.id); UI.toast('Deleted · Ctrl Z to undo', { ms: 2500 }); render();
      }));
    }
    const more = plusItems(app);
    if (more.length) out.push(SEP, ...more);
    return out;
  };

  /* ---------- table header and cell ---------- */
  const headerMenu = (t) => {
    const th = t.th, k = th.dataset.sort, app = t.app, out = [];
    if (k) out.push(item('Sort by ' + th.textContent.trim().toLowerCase(), 'list', () => th.click()));
    const plus = K.rec && K.rec.plus;
    if (k && plus && plus.settings && defOf(app)) {
      out.push(item('Hide this column', 'eye', () => { const s = plus.settings(app); if (!s.hidden.includes(k)) s.hidden.push(k); try { localStorage.setItem('gsd-plus-' + app, JSON.stringify(s)); } catch (e) { /* ignore */ } render(); }));
      out.push(item('Show all columns', 'table', () => { const s = plus.settings(app); s.hidden = []; try { localStorage.setItem('gsd-plus-' + app, JSON.stringify(s)); } catch (e) { /* ignore */ } render(); }));
      out.push(feature(app, 'Choose table columns…', 'table'));
    }
    out.push(SEP, ...tableCopyItems(th.closest('table')));
    return out;
  };

  const cellsOf = (table) => Array.from(table.querySelectorAll('tr')).filter((tr) => tr.offsetParent !== null || tr.getClientRects().length).map((tr) => Array.from(tr.children).filter((c) => c.style.display !== 'none').map((c) => c.innerText.replace(/\s+/g, ' ').trim()));
  const tableCopyItems = (table) => {
    if (!table) return [];
    return [item('Copy table (paste into a sheet)', 'table', () => copy(cellsOf(table).map((r) => r.join('\t')).join('\n'), 'Table copied')), item('Download table as CSV', 'download', () => U.download('table-' + stampOf() + '.csv', '﻿' + (U.csvStringify ? U.csvStringify(cellsOf(table)) : cellsOf(table).map((r) => r.map((c) => '"' + c.replace(/"/g, '""') + '"').join(',')).join('\n')), 'text/csv'))];
  };
  const plainTableMenu = (t) => [t.cell ? item('Copy this cell', 'copy', () => copy(t.cell.innerText.trim())) : null, ...tableCopyItems(t.table)];

  /* ---------- pictures ---------- */
  const svgMenu = (t) => {
    const svg = t.svg;
    const markup = () => { const c = svg.cloneNode(true); if (!c.getAttribute('xmlns')) c.setAttribute('xmlns', 'http://www.w3.org/2000/svg'); const b = svg.getBoundingClientRect(); if (!c.getAttribute('width')) c.setAttribute('width', Math.round(b.width)); if (!c.getAttribute('height')) c.setAttribute('height', Math.round(b.height)); return '<?xml version="1.0" encoding="UTF-8"?>\n' + new XMLSerializer().serializeToString(c); };
    return [
      item('Download chart as SVG', 'download', () => U.download('chart-' + stampOf() + '.svg', markup(), 'image/svg+xml')),
      item('Download chart as PNG', 'download', () => new Promise((res, rej) => {
        const b = svg.getBoundingClientRect(), url = URL.createObjectURL(new Blob([markup()], { type: 'image/svg+xml' })), img = new Image();
        img.onload = () => { const c = document.createElement('canvas'); c.width = Math.round(b.width * 2); c.height = Math.round(b.height * 2); const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url); c.toBlob((bl) => { if (!bl) return rej(new Error('Could not make the picture')); const a = document.createElement('a'); a.href = URL.createObjectURL(bl); a.download = 'chart-' + stampOf() + '.png'; document.body.appendChild(a); a.click(); a.remove(); res(); }, 'image/png'); };
        img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('Could not make the picture')); }; img.src = url;
      })),
      item('Copy chart as SVG text', 'copy', () => copy(markup()))
    ];
  };
  const imgMenu = (t) => [item('Download image', 'download', () => { const a = document.createElement('a'); a.href = t.img.src; a.download = (t.img.alt || 'image').replace(/[^\w.-]+/g, '-') + '.png'; document.body.appendChild(a); a.click(); a.remove(); }), item('Open image in a new tab', 'external', () => window.open(t.img.src, '_blank'))];

  const linkMenu = (t) => {
    const h = t.a.getAttribute('href') || '', abs = /^https?:/i.test(h);
    if (/^mailto:/i.test(h)) return [item('Write email', 'external', () => { location.href = h; }), item('Copy email address', 'copy', () => copy(h.replace(/^mailto:/i, '').split('?')[0]))];
    if (/^tel:/i.test(h)) return [item('Call', 'external', () => { location.href = h; }), item('Copy number', 'copy', () => copy(h.replace(/^tel:/i, '')))];
    return [item(abs ? 'Open link in a new tab' : 'Open', 'external', () => (abs ? window.open(h, '_blank', 'noopener') : gx.go(h.slice(h.indexOf('#'))))), !abs && h.includes('#') ? item('Open in a new tab', 'external', () => window.open(pageUrl(h.slice(h.indexOf('#'))), '_blank')) : null, item('Copy link address', 'copy', () => copy(abs ? h : pageUrl(h.slice(h.indexOf('#')))))];
  };

  /* ---------- editors (Docs, Notes and other rich-text surfaces) ---------- */
  const editMenu = (t) => {
    const ed = t.editable, rng = (() => { const s = getSelection(); return s && s.rangeCount ? s.getRangeAt(0).cloneRange() : null; })();
    const back = () => { ed.focus(); if (rng) { const s = getSelection(); s.removeAllRanges(); s.addRange(rng); } };
    const cmd = (c, v) => () => { back(); document.execCommand(c, false, v); };
    const hasSel = !!String(getSelection() || '');
    const out = [];
    if (hasSel) out.push(item('Cut', 'close', cmd('cut')), item('Copy', 'copy', cmd('copy')));
    out.push(item('Paste', 'download', async () => { back(); let txt = ''; try { txt = await navigator.clipboard.readText(); } catch (e) { UI.toast('Your browser needs permission to paste. Use Ctrl V instead.', { ms: 3000 }); return; } document.execCommand('insertText', false, txt); }));
    out.push(item('Select all', 'check', cmd('selectAll')), SEP);
    if (/^(docs|notes)$/.test(t.app) || ed.closest('.view-docs,.view-notes')) {
      out.push(item('Bold', 'edit', cmd('bold')), item('Italic', 'edit', cmd('italic')), item('Underline', 'edit', cmd('underline')), item('Clear formatting', 'eraser', cmd('removeFormat')), SEP);
    }
    out.push(item('Undo typing', 'undo', cmd('undo')), item('Redo typing', 'redo', cmd('redo')));
    return out;
  };

  /* ---------- chrome: ribbon, top bar, sidebar ---------- */
  const ribbonMenu = (t) => {
    const rb = t.rb, collapsed = rb.classList.contains('collapsed'), out = [];
    out.push(item(collapsed ? 'Expand the ribbon' : 'Collapse the ribbon', 'menu', () => { const b = rb.querySelector('[title^="Collapse or expand"]'); if (b) b.click(); else rb.classList.toggle('collapsed'); }));
    const btn = t.target.closest('.rb-b[title]'); if (btn) out.push(item('Copy button name', 'copy', () => copy(btn.getAttribute('title'))));
    const pe = document.querySelector('[data-pluse]'); if (pe) out.push(item('Plus tools', 'apps', () => pe.click()));
    return out;
  };
  const NEW_APPS = () => (S.visibleApps ? S.visibleApps() : Object.keys(K.apps)).filter((k) => appOf(k) && appOf(k).create);
  const newMenu = () => NEW_APPS().map((k) => item('New ' + nounOf(k), appOf(k).icon, () => { location.hash = '#/' + k; setTimeout(() => appOf(k).create(), 0); }));
  const topbarMenu = (t) => {
    const b = t.target.closest('[data-act],#save-status,#tb-title,.tb-search'); const act = b && b.dataset ? b.dataset.act : '';
    if (act === 'new' || b && b.classList.contains('tb-new')) return [item('New ' + nounOf(t.app), appOf(t.app) ? appOf(t.app).icon : 'plus', () => { if (appOf(t.app) && appOf(t.app).create) appOf(t.app).create(); else click('[data-act="new"]'); }), SEP, sub('New in another app', 'plus', newMenu)];
    if (act === 'undo' || act === 'redo') return [item('Undo', 'undo', () => click('#btn-undo')), item('Redo', 'redo', () => click('#btn-redo'))];
    if (act === 'theme') return [item('Switch theme (light, dark)', 'contrast', () => click('[data-act="theme"]')), item('Open Preferences → Appearance', 'settings', () => gx.go('#/settings?tab=prefs'))];
    if (b && b.id === 'save-status') return [item('Save now', 'save', () => { try { K.db.save().then(() => UI.toast('Saved', { ms: 1200 })); } catch (e) { click('[data-act="save-all"]'); } }), item('Save all to a file', 'save', () => click('[data-act="save-all"]')), item('Open data and backups', 'settings', () => gx.go('#/settings?tab=data'))];
    if (b && (b.id === 'tb-title')) return [item('Copy link to this page', 'copy', () => copy(pageUrl())), item('Copy page title', 'copy', () => copy(b.textContent.trim()))];
    if (act === 'palette' || (b && b.classList.contains('tb-search'))) return [item('Open the command palette', 'search', () => click('[data-act="palette"]')), item('Filter apps in the sidebar', 'search', () => { const f = document.querySelector('.gx-filter,#nav-filter'); document.getElementById('app').classList.add('sb-open'); if (f) f.focus(); })];
    return null;
  };
  const sidebarMenu = (t) => {
    const g = t.target.closest('#nav .nav-gh'), p = t.target.closest('#pinned [data-app], #pinned a'), d = t.target.closest('.sb-data button');
    if (g) {
      const grp = g.closest('.nav-group'), name = (grp && grp.dataset.g) || g.querySelector('span') && g.querySelector('span').textContent.trim();
      return [name && !/^Favorites|Recent/.test(name) ? item('Open ' + name + ' overview', 'external', () => gx.go('#/landing/' + encodeURIComponent('~' + name))) : null, item('Show every app', 'apps', () => gx.go('#/apps')), SEP, item('Customize sidebar…', 'settings', () => gx.customizeNav && gx.customizeNav())];
    }
    if (p) { const k = p.dataset.app || (p.getAttribute('href') || '').replace(/^#\//, '').split('/')[0]; if (appOf(k)) return [item('Open ' + appOf(k).title, 'external', () => gx.go('#/' + k)), item('Open ' + appOf(k).title + ' overview', 'external', () => gx.go('#/landing/' + k)), item('Unpin from Favorites', 'pin', () => { gx.set('navPinned', (gx.get('navPinned', []) || []).filter((x) => x !== k)); S.renderNav(); }), SEP, item('Customize sidebar…', 'settings', () => gx.customizeNav && gx.customizeNav())]; }
    if (d) return [item(d.textContent.trim(), 'save', () => d.click()), SEP, item('Open data and backups', 'settings', () => gx.go('#/settings?tab=data'))];
    if (t.target.closest('.sb-foot')) return [item('Open Settings', 'settings', () => gx.go('#/settings')), item('Reset browser settings…', 'refresh', () => K.resetBrowserSettings && K.resetBrowserSettings())];
    return [item('Customize sidebar…', 'settings', () => gx.customizeNav && gx.customizeNav()), item('Show every app', 'apps', () => gx.go('#/apps')), item('Open Settings', 'settings', () => gx.go('#/settings'))];
  };

  /* ---------- an app's own menu, for empty space in its view ---------- */
  const appMenu = (t) => {
    const k = t.app, a = appOf(k), d = defOf(k), out = [];
    if (!a) {
      /* a section page, the overview or another page that is not an app */
      return [item('Back', 'undo', () => history.back()), item('Forward', 'redo', () => history.forward()), item('Reload this view', 'refresh', render), item('Copy link to this page', 'copy', () => copy(pageUrl())), SEP, ...generalItems(t)];
    }
    if (a.create) out.push(item('New ' + nounOf(k), a.icon || 'plus', () => { if (curApp() !== k) { location.hash = '#/' + k; setTimeout(() => a.create(), 0); } else a.create(); }));
    out.push(...safe('app extras', () => [].concat(...(extras[k] || []).map((fn) => fn(k, null, t) || []))));
    if (d && K.rec && K.rec.plus) {
      out.push(SEP, feature(k, 'Select all shown', 'check'), feature(k, 'Clear selection', 'close'));
      out.push(sub('View', 'eye', () => [feature(k, 'Compact density', 'menu'), feature(k, 'Striped table rows', 'table'), feature(k, 'Wrap long text in table cells', 'list'), feature(k, 'Choose table columns…', 'table'), feature(k, 'Reset these view settings', 'refresh')]));
      out.push(feature(k, 'Copy titles as a list', 'copy'));
    }
    const more = plusItems(k); if (more.length) out.push(SEP, ...more);
    out.push(SEP, ...generalItems(t));
    return out;
  };
  const generalItems = (t) => {
    const k = t.app, a = appOf(k), pinned = gx.get('navPinned', []) || [], isPin = pinned.includes(k), out = [];
    if (a && k !== 'landing') {
      out.push(item('Open ' + a.title + ' overview', 'external', () => gx.go('#/landing/' + encodeURIComponent(k))));
      out.push(item(isPin ? 'Unpin app from Favorites' : 'Pin app to Favorites', 'pin', () => { gx.set('navPinned', isPin ? pinned.filter((x) => x !== k) : pinned.concat(k)); S.renderNav(); }));
    }
    out.push(item('Undo', 'undo', () => click('#btn-undo')), item('Redo', 'redo', () => click('#btn-redo')));
    out.push(SEP, item('Search everything…', 'search', () => click('[data-act="palette"]')), item('Copy link to this page', 'copy', () => copy(pageUrl())), item('Reload this view', 'refresh', render));
    out.push(SEP, sub('Go to', 'external', () => [item('Dashboard', 'external', () => gx.go('#/dashboard')), item('Every app', 'apps', () => gx.go('#/apps')), item('Settings', 'settings', () => gx.go('#/settings'))]),
      item('Switch theme', 'contrast', () => click('[data-act="theme"]')), item('Reset browser settings…', 'refresh', () => K.resetBrowserSettings && K.resetBrowserSettings()));
    out.push(item('Right-click menus: turn off', 'close', () => { gx.ls.set(KEY, false); UI.toast('Right-click menus are off. Use the command palette to turn them on.', { ms: 3500 }); }));
    return out;
  };

  /* ---------- put the pieces together ---------- */
  const classify = (e) => {
    const target = e.target.nodeType === 1 ? e.target : e.target.parentElement; if (!target) return null;
    const app = curApp(), t = { e, target, app };
    if (target.closest('#overlay-root,.gx-ov,.menu,[role=dialog],.modal')) return null; /* dialogs and open menus keep the browser's menu */
    if (isTextField(target)) return null;
    if (target.closest('#sidebar')) { t.kind = 'sidebar'; return t; }
    if (target.closest('.rb')) { t.kind = 'ribbon'; t.rb = target.closest('.rb'); return t; }
    if (target.closest('#topbar')) { t.kind = 'topbar'; return t; }
    if (!target.closest('#view')) return null;
    const ed = target.closest('[contenteditable=""],[contenteditable="true"]');
    if (ed) { t.kind = 'edit'; t.editable = ed; return t; }
    t.svg = bigSvg(target); if (t.svg) { t.kind = 'svg'; return t; }
    const img = target.closest('img'); if (img && img.src) { t.kind = 'img'; t.img = img; return t; }
    t.hit = findItem(target, app);
    t.th = target.closest('th'); t.cell = target.closest('td,th'); t.table = target.closest('table');
    if (t.hit) { t.kind = 'item'; return t; }
    const a = target.closest('a[href]'); if (a) { t.a = a; t.kind = 'link'; return t; }
    if (t.th && t.table && t.table.closest('.ra')) { t.kind = 'header'; return t; }
    if (t.table) { t.kind = 'table'; return t; }
    t.kind = 'app'; return t;
  };

  const build = (t) => {
    let items;
    switch (t.kind) {
      case 'item': items = itemMenu(t); break;
      case 'header': items = headerMenu(t); break;
      case 'table': items = plainTableMenu(t); break;
      case 'svg': items = svgMenu(t); break;
      case 'img': items = imgMenu(t); break;
      case 'link': items = linkMenu(t); break;
      case 'edit': items = editMenu(t).concat([SEP], plusItems(t.app)); break;
      case 'ribbon': items = ribbonMenu(t); break;
      case 'topbar': items = topbarMenu(t); break;
      case 'sidebar': items = sidebarMenu(t); break;
      default: items = appMenu(t);
    }
    if (!items) return [];
    let pre = [];
    const txt = String(getSelection() || '').trim();
    if (txt && t.kind !== 'edit' && txt.length < 2000) pre = [item('Copy selected text', 'copy', () => copy(txt)), item('Search for “' + (txt.length > 24 ? txt.slice(0, 24) + '…' : txt) + '”', 'search', () => { const q = document.getElementById('global-search'); click('[data-act="palette"]'); if (q) { q.value = txt; q.dispatchEvent(new Event('input', { bubbles: true })); } }), SEP];
    if (t.kind === 'table') items = items.concat([SEP], safe('app', () => appMenu(t)));
    return tidy([pre, items]);
  };

  document.addEventListener('contextmenu', (e) => {
    if (e.defaultPrevented || e.shiftKey || !enabled()) return; /* Shift gives the browser's own menu */
    let t; try { t = classify(e); } catch (x) { warn('classify', x); return; }
    if (!t) return;
    let items; try { items = build(t); } catch (x) { warn('build', x); return; }
    if (!items.length) return;
    e.preventDefault();
    const a = placeAnchor(e.clientX, e.clientY);
    UI.menu(a, items);
  });
  window.addEventListener('hashchange', () => { if (anchor) { anchor.remove(); anchor = null; } });

  /* ---------- commands and the public handle ---------- */
  gx.cmd({ title: 'Right-click menus: turn off', icon: 'close', group: 'General', run: () => { gx.ls.set(KEY, false); UI.toast('Right-click menus are off', { ms: 2000 }); } });
  gx.cmd({ title: 'Right-click menus: turn on', icon: 'check', group: 'General', run: () => { gx.ls.set(KEY, true); UI.toast('Right-click menus are on. Hold Shift for the browser menu.', { ms: 2500 }); } });

  K.ctxMenu = {
    enabled,
    setEnabled: (on) => gx.ls.set(KEY, !!on),
    /* add entries to the menu of one collection or app: fn(col, item, target) returns menu entries (item is null for the app menu) */
    add: (colOrApp, fn) => { (extras[colOrApp] = extras[colOrApp] || []).push(fn); },
    /* the pieces, for tests and for other files */
    classify, build, itemMenu, appMenu, findItem, plusItems, tidy, curApp
  };
})();
