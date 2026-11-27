/* Editor Plus: the shared frame for the Docs, Sheets, Slides and Notes editors (100 tools each).
   Each editor file (docs-plus.js, sheets-plus.js, slides-plus.js, notes-plus.js) registers its tools here.
   A Plus button (grid icon) is added to the editor's toolbar next to "More". Load this file first, then the four editor files,
   after misc-plus.js and before main.js. */
(function () {
  'use strict';
  const U = K.util, UI = K.ui, esc = U.esc;
  const EP = (K.edPlus = { apps: {}, h: {} });
  const H = EP.h;

  H.copy = (t) => (K.copyText ? K.copyText(t) : navigator.clipboard && navigator.clipboard.writeText(t).then(() => UI.toast('Copied'), () => {}));
  H.tbl = (head, rows) => '<table class="tool-tbl" style="width:100%"><tr>' + head.map((x) => '<th>' + esc(x) + '</th>').join('') + '</tr>' + rows.map((r) => '<tr>' + r.map((c) => '<td>' + c + '</td>').join('') + '</tr>').join('') + '</table>';
  H.report = (title, html) => UI.modal({ title, wide: true, body: '<div style="max-height:60vh;overflow:auto">' + html + '</div>', actions: [{ label: 'Close', primary: true, value: true }] });
  H.pre = (s) => '<pre style="white-space:pre-wrap;margin:0">' + esc(s) + '</pre>';
  H.kv = (rows) => H.tbl(['Measure', 'Value'], rows.map((r) => [esc(r[0]), esc(String(r[1]))]));
  H.rd = (v, d) => { const p = Math.pow(10, d == null ? 2 : d); return Math.round(v * p) / p; };
  H.pad = (n) => String(n).padStart(2, '0');
  H.re = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  H.title = (s) => s.toLowerCase().replace(/(^|[\s(\-"'/])(\p{L})/gu, (m, a, b) => a + b.toUpperCase());
  H.sentence = (s) => s.toLowerCase().replace(/(^\s*|[.!?]\s+)(\p{L})/gu, (m, a, b) => a + b.toUpperCase());
  H.words = (s) => String(s || '').match(/[\p{L}\p{N}'’]+/gu) || [];
  H.sentences = (s) => String(s || '').split(/(?<=[.!?])\s+|\n+/).map((x) => x.trim()).filter((x) => /[\p{L}\p{N}]/u.test(x));
  H.syl = (w) => Math.max(1, (w.toLowerCase().replace(/e$/, '').match(/[aeiouy]+/g) || []).length);
  H.flesch = (t) => { const w = H.words(t), s = H.sentences(t); if (!w.length || !s.length) return 0; return Math.round(206.835 - 1.015 * (w.length / s.length) - 84.6 * (w.reduce((a, x) => a + H.syl(x), 0) / w.length)); };
  H.STOP = new Set('the a an and or of to in on for is are was were be it this that with as at by from i you we they he she not but have has had will would can could should do does did so if then than there their them his her its our your my me us what which who when where how all any some no yes about into out up down over under more most other such only also just very'.split(' '));
  H.top = (text, n, minLen) => { const f = {}; H.words(text).forEach((w) => { const k = w.toLowerCase(); if (k.length >= (minLen || 3) && !H.STOP.has(k)) f[k] = (f[k] || 0) + 1; }); return Object.entries(f).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, n || 20); };
  H.csv = (name, rows) => U.download(name, '﻿' + U.csvStringify(rows), 'text/csv');
  H.dl = (name, text, type) => U.download(name, text, type || 'text/plain');
  H.mk = (col, o, label) => K.db.create(col, o, { label });
  H.toast = (m, o) => UI.toast(m, o);
  H.bar = (rows) => (K.rec && K.rec.barChart ? K.rec.barChart(rows.map(([l, v]) => ({ l, v }))) : H.kv(rows));
  H.rerender = () => { try { K.shell.render(); } catch (e) { /* ignore */ } };
  H.num = (v) => (typeof v === 'number' ? v : v === '' || v == null ? NaN : Number(String(v).replace(/[,$€£%\s]/g, '')));
  H.mean = (a) => a.reduce((x, y) => x + y, 0) / (a.length || 1);
  H.median = (a) => { const b = a.slice().sort((x, y) => x - y); const n = b.length; return !n ? 0 : n % 2 ? b[(n - 1) / 2] : (b[n / 2 - 1] + b[n / 2]) / 2; };
  H.pct = (a, p) => { const b = a.slice().sort((x, y) => x - y); if (!b.length) return 0; const i = (b.length - 1) * p, lo = Math.floor(i), hi = Math.ceil(i); return b[lo] + (b[hi] - b[lo]) * (i - lo); };
  H.sd = (a) => { const m = H.mean(a); return Math.sqrt(H.mean(a.map((x) => (x - m) * (x - m)))); };
  H.pickJson = async () => { const [f] = await U.pickFiles('.json,application/json'); if (!f) return null; try { return JSON.parse(await U.readFile(f)); } catch (e) { UI.toast('That is not valid JSON', { error: true }); return null; } };
  H.LOREM = 'Lorem ipsum dolor sit amet, consectetur adipiscing elit. Sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat. Duis aute irure dolor in reprehenderit in voluptate velit esse cillum dolore eu fugiat nulla pariatur. Excepteur sint occaecat cupidatat non proident, sunt in culpa qui officia deserunt mollit anim id est laborum.'.split(/(?<=\.)\s+/);

  /* field shorthands for forms */
  H.N = (name, label, value) => ({ name, label, type: 'number', value: value == null ? '' : value });
  H.T = (name, label, value, rows) => (rows ? { name, label, type: 'textarea', rows, value: value || '', full: true } : { name, label, type: 'text', value: value || '' });
  H.S = (name, label, options, value) => ({ name, label, type: 'select', options, value: value != null ? value : Array.isArray(options[0]) ? options[0][0] : options[0] });
  H.C = (name, label, value) => ({ name, label, type: 'checkbox', value: !!value });
  H.D = (name, label, value) => ({ name, label, type: 'date', value: value || U.today() });

  EP.def = (app, title, cats, ctx) => { EP.apps[app] = { title, cats, ctx, F: [] }; };
  EP.add = (app, cat, label, icon, run) => { const a = EP.apps[app]; a.F.push({ id: a.F.length + 1, cat, label, icon, run }); };
  /* a tool that asks for values first, then shows a result: fn(values, x) returns html, {title, html} or nothing */
  EP.ask = (app, cat, label, icon, fields, fn) => EP.add(app, cat, label, icon, async (x) => {
    let v = {};
    if (fields.length) {
      v = await UI.form({ title: label.replace(/…$/, ''), ok: 'Run', fields });
      if (!v) return;
      fields.forEach((f) => { if (f.type === 'number') v[f.name] = +v[f.name]; });
    }
    const out = await fn(v, x);
    if (out == null) return;
    if (typeof out === 'string') H.report(label.replace(/…$/, ''), out); else if (out && typeof out === 'object' && typeof out.html === 'string') H.report(out.title || label.replace(/…$/, ''), out.html);
  });
  /* add a group to an editor's Plus menu; first = true puts it at the top */
  EP.cat = (app, key, label, icon, first) => { const a = EP.apps[app]; if (a.cats.some((c) => c[0] === key)) return; if (first) a.cats.unshift([key, label, icon]); else a.cats.push([key, label, icon]); };
  EP.count = () => Object.values(EP.apps).reduce((n, a) => n + a.F.length, 0);

  const toolItems = (a, c, x) => a.F.filter((f) => f.cat === c).map((f) => ({ label: f.label, icon: f.icon, run: () => Promise.resolve().then(() => f.run(x)).catch((e) => { console.error(e); UI.toast('That did not work: ' + e.message, { error: true }); }) }));
  const menuFor = (btn, key, only) => {
    const a = EP.apps[key], x = a.ctx();
    if (only) return UI.menu(btn, toolItems(a, only, x));
    UI.menu(btn, a.cats.map(([c, label, icon]) => ({ label: label + ' (' + a.F.filter((f) => f.cat === c).length + ')', icon, run: () => setTimeout(() => UI.menu(btn, toolItems(a, c, x)), 0) })));
  };
  let queued = false;
  const inject = () => {
    queued = false;
    Object.keys(EP.apps).forEach((key) => {
      const t = document.querySelector('.view-' + key + ' .title-inp');
      const bar = t && t.closest('.toolbar');
      if (!bar || bar.querySelector('[data-pluse]')) return;
      const b = U.h('<button class="icon-btn" data-pluse title="Plus: ' + EP.apps[key].F.length + ' extra tools for ' + esc(EP.apps[key].title) + '">' + K.icon('apps') + '</button>');
      b.onclick = (e) => menuFor(e.currentTarget, key);
      const more = bar.querySelector('[data-more]');
      if (more) bar.insertBefore(b, more); else bar.appendChild(b);
      if (EP.apps[key].cats.some((c) => c[0] === 'Import')) {
        const im = U.h('<button class="icon-btn" data-pimp title="Import a Word, Excel, PowerPoint or other file">' + K.icon('upload') + '</button>');
        im.onclick = (e) => menuFor(e.currentTarget, key, 'Import');
        bar.insertBefore(im, b);
      }
    });
    /* an extra import button beside the list's own import button */
    Object.keys(EP.apps).forEach((key) => {
      if (!K.imp || !EP.apps[key].cats.some((c) => c[0] === 'Import')) return;
      const own = Array.from(document.querySelectorAll('.view-' + key + ' button[title]')).find((b) => /^import/i.test(b.title) && !b.hasAttribute('data-pimp') && !b.closest('.toolbar') );
      if (!own || own.parentElement.querySelector('[data-pimpl]')) return;
      const b = U.h('<button class="icon-btn" data-pimpl title="Import a Word, Excel, PowerPoint or other file as a new item">' + K.icon('plus') + '</button>');
      b.onclick = () => K.imp.importNew(key);
      own.after(b);
    });
  };
  const queue = () => { if (!queued) { queued = true; (window.requestAnimationFrame || setTimeout)(inject); } };
  const root = document.getElementById('view') || document.body;
  new MutationObserver(queue).observe(root, { childList: true, subtree: true });
  queue();
  EP.inject = inject;
})();
