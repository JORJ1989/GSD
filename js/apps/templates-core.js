/* Templates: a gallery of ready-made, formatted starting points for Docs, Sheets and Slides (100 each).
   templates-docs.js and templates-sheets.js register into K.tpl; this file builds the gallery and creates the item.
   Open it from File > New from template, the Beyond tab, or the palette ("Docs: New from template", "Sheets: New from template").
   Load after beyond-slides.js and before the two data files. */
(function () {
  'use strict';
  const RB = K.ribbon, gx = K.gx, U = K.util, esc = U.esc;
  const tpl = (K.tpl = { docs: [], sheets: [], slides: [] });
  const toast = (t, o) => (gx ? gx.toast(t, o) : K.ui.toast(t, o));

  tpl.add = (kind, t) => { t.kind = kind; tpl[kind].push(t); };
  const COL = { docs: 'docs', sheets: 'sheets', slides: 'decks' };

  /* ---- create the real item ---- */
  tpl.create = (kind, t) => {
    const item = kind === 'docs' ? { title: t.name, html: t.html() } : kind === 'slides' ? (() => { const d = t.deck(); return { title: t.name, theme: d.theme, accent: d.accent, slides: d.slides, minutes: d.minutes || 0 }; })() : (() => { const b = t.build(); return { title: t.name, cells: b.cells, fmt: b.fmt, colW: b.colW, rows: b.rows, cols: b.cols }; })();
    const made = K.db.create(COL[kind], item), id = made && (made.id || made);
    if (!id) throw new Error('the new item could not be created');
    location.hash = '#/' + kind + '/' + id;
    return id;
  };

  /* ---- preview ---- */
  const previewSheet = (b) => {
    const F = K.formula, ev = F && F.evaluator ? F.evaluator(b.cells) : null, R = Math.min(b.used.r + 1, 16), C = Math.min(b.used.c + 1, 8); let h = '<table style="border-collapse:collapse;font-size:11px">';
    for (let r = 0; r < R; r++) { h += '<tr>'; for (let c = 0; c < C; c++) { const a = F.addr(r, c), f = b.fmt[a] || {}, raw = b.cells[a]; let v = raw == null ? '' : raw; if (ev && raw != null) { try { v = F.format(ev.get(a), f.nf); } catch (e) { /* ignore */ } } h += '<td style="border:1px solid #d6d9de;padding:2px 6px;white-space:nowrap;' + (f.b ? 'font-weight:700;' : '') + (f.it ? 'font-style:italic;' : '') + (f.bg ? 'background:' + f.bg + ';' : '') + (f.fc ? 'color:' + f.fc + ';' : '') + (f.al === 'ar' ? 'text-align:right;' : f.al === 'ac' ? 'text-align:center;' : '') + '">' + esc(String(v)) + '</td>'; } h += '</tr>'; }
    return h + '</table>' + (b.used.r + 1 > R || b.used.c + 1 > C ? '<p class="gx-muted">Preview shows the top-left corner.</p>' : '');
  };

  const previewDeck = (d) => '<p class="gx-muted">' + d.slides.length + ' slides, ' + esc(d.theme) + ' theme</p><div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(180px,1fr));gap:8px">' + d.slides.map((s, i) => { const dark = d.theme === 'dark' || d.theme === 'accent', bg = s.bg || (d.theme === 'dark' ? '#16181d' : d.theme === 'accent' ? d.accent : d.theme === 'paper' ? '#f4ecd8' : '#fff'), fg = s.bg ? (/^#(0|1)/.test(s.bg) ? '#fff' : '#16181d') : dark ? '#fff' : '#16181d'; return '<div style="aspect-ratio:16/9;overflow:hidden;border:1px solid #cfd3d9;padding:8px;font-size:10px;background:' + bg + ';color:' + fg + '"><b style="font-size:' + (s.layout === 'title' || s.layout === 'section' ? 13 : 11) + 'px;color:' + (dark || s.bg ? fg : d.accent) + '">' + esc(s.title || '') + '</b><div style="white-space:pre-line;margin-top:3px">' + esc((s.body || '').slice(0, 110)) + '</div><div style="opacity:.5;margin-top:2px">' + (i + 1) + '</div></div>'; }).join('') + '</div>';

  /* ---- gallery ---- */
  tpl.gallery = (kind) => {
    const list = tpl[kind]; if (!list.length) return toast('No ' + kind + ' templates are loaded');
    const cats = ['All'].concat([...new Set(list.map((t) => t.cat))]);
    const body = U.h('<div style="display:grid;grid-template-columns:260px 1fr;gap:12px;min-height:340px"><div><input data-q placeholder="Search ' + list.length + ' templates" style="width:100%;margin-bottom:6px"><select data-cat style="width:100%;margin-bottom:6px">' + cats.map((c) => '<option>' + esc(c) + '</option>').join('') + '</select><div data-list style="max-height:46vh;overflow:auto"></div></div><div data-prev style="max-height:56vh;overflow:auto;border:1px solid var(--line);padding:10px;background:var(--surface)"><p class="gx-muted">Pick a template to preview it.</p></div></div>');
    let sel = null, d = null;
    const draw = () => {
      const q = body.querySelector('[data-q]').value.trim().toLowerCase(), c = body.querySelector('[data-cat]').value;
      const rows = list.filter((t) => (c === 'All' || t.cat === c) && (!q || (t.name + ' ' + t.desc + ' ' + t.cat).toLowerCase().includes(q)));
      body.querySelector('[data-list]').innerHTML = rows.length ? rows.map((t) => '<button class="btn' + (t === sel ? ' primary' : '') + '" data-i="' + list.indexOf(t) + '" style="display:block;width:100%;text-align:left;margin:0 0 3px;white-space:normal"><b>' + esc(t.name) + '</b><br><span style="font-size:11px;opacity:.75">' + esc(t.cat) + '</span></button>').join('') : '<p class="gx-muted">Nothing matches.</p>';
      body.querySelectorAll('[data-i]').forEach((b) => { b.onclick = () => { sel = list[+b.dataset.i]; show(); draw(); }; });
    };
    const show = () => {
      const p = body.querySelector('[data-prev]');
      try { p.innerHTML = '<h3 style="margin:0 0 4px">' + esc(sel.name) + '</h3><p class="gx-muted">' + esc(sel.desc) + '</p><hr>' + (kind === 'docs' ? '<div style="background:#fff;color:#16181d;padding:14px;border:1px solid #e3e5e8">' + sel.html() + '</div>' : kind === 'slides' ? previewDeck(sel.deck()) : previewSheet(sel.build())); } catch (e) { p.textContent = 'Preview failed: ' + e.message; }
    };
    body.querySelector('[data-q]').oninput = draw; body.querySelector('[data-cat]').onchange = draw; draw();
    d = gx.dlg(kind === 'docs' ? 'New document from a template' : kind === 'slides' ? 'New presentation from a template' : 'New spreadsheet from a template', body, [{ label: 'Cancel' }, { label: 'Use this template', primary: true, run: () => { if (!sel) { toast('Pick a template first'); return false; } try { tpl.create(kind, sel); toast('Created “' + sel.name + '”', { ms: 2500 }); } catch (e) { toast('Could not create it: ' + e.message, { error: true }); return false; } } }], { wide: true });
  };

  /* ---- entry points ---- */
  const open = (kind) => () => tpl.gallery(kind);
  if (RB && RB.defs) {
    ['docs', 'sheets', 'slides'].forEach((k) => {
      const def = RB.defs[k]; if (!def) return;
      const f0 = def.file;
      def.file = () => [{ label: 'New from template…', icon: 'copy', run: open(k) }, '-'].concat(f0 ? f0() : []);
      const tab = def.tabs.find((t) => t.id === 'beyond');
      if (tab) { const g0 = tab.groups; tab.groups = () => g0().concat(RB.api.grp('Templates', RB.api.L('Templates', '▤', open(k), { title: 'New ' + (k === 'docs' ? 'document' : k === 'slides' ? 'presentation' : 'spreadsheet') + ' from the template gallery' }))); }
    });
  }
  if (gx) [['docs', 'Docs', 'edit'], ['sheets', 'Sheets', 'table'], ['slides', 'Slides', 'play']].forEach(([k, n, icon]) => gx.cmd({ title: n + ': New from template', icon, group: n, run: open(k) }));
})();
