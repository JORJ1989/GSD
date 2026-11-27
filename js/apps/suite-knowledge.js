/* Knowledge and creative apps: wiki, snippets, forms, databases, whiteboard, mind maps, citations, flashcards, courses. */
(function () {
  'use strict';
  const U = K.util, UI = K.ui, esc = U.esc, E = K.rec;
  const d = (n) => E.addDays(U.today(), n);
  const G = 'Knowledge';
  const copy = (t) => (K.copyText ? K.copyText(t) : navigator.clipboard.writeText(t).then(() => UI.toast('Copied')));
  const svgToPng = (svg, name, w, h) => {
    const img = new Image();
    img.onload = () => { const c = document.createElement('canvas'); c.width = w * 2; c.height = h * 2; const x = c.getContext('2d'); x.fillStyle = getComputedStyle(document.body).getPropertyValue('--surface') || '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height); c.toBlob((b) => U.download(name + '.png', b, 'image/png')); };
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  };

  /* ---------- Wiki ---------- */
  const depth = (it, n = 0) => { const p = it.parent && K.db.get('wiki', it.parent); return p && n < 20 ? depth(p, n + 1) : n; };
  const crumbs = (it) => { const out = []; let p = it.parent && K.db.get('wiki', it.parent); let n = 0; while (p && n++ < 20) { out.unshift(p); p = p.parent && K.db.get('wiki', p.parent); } return out; };
  const treeOrder = (list) => { const ids = new Set(list.map((x) => x.id)); const kids = {}; list.forEach((x) => { const p = x.parent && ids.has(x.parent) ? x.parent : ''; (kids[p] = kids[p] || []).push(x); }); const out = []; const walk = (p, n) => (kids[p] || []).sort((a, b) => (a.title || '').localeCompare(b.title || '')).forEach((x) => { if (out.length > 5000) return; out.push([x, n]); walk(x.id, n + 1); }); walk('', 0); return out; };
  E.define({
    key: 'wiki', title: 'Wiki', noun: 'Page', icon: 'book', group: G, wiki: true, desc: 'A knowledge base of nested pages written in Markdown, with [[wiki links]] and backlinks.',
    views: ['tree', 'list', 'table'], defaultView: 'tree', sort: 'title', titleLabel: 'Page title',
    fields: [
      { k: 'parent', label: 'Parent page', type: 'ref', col: 'wiki', table: true },
      { k: 'status', label: 'Status', type: 'select', def: 'draft', options: [['draft', 'Draft', '#d97706'], ['published', 'Published', '#0f9d76'], ['outdated', 'Needs update', '#dc2626']] },
      { k: 'owner', label: 'Owner', type: 'text' },
      { k: 'body', label: 'Content', type: 'md', rows: 18, preview: true, placeholder: 'Write in Markdown. Link pages with [[Page title]].' }
    ],
    subtitle: (it) => crumbs(it).map((p) => p.title).join(' / '),
    detailTop: (box, it, api) => {
      const kids = K.db.all('wiki').filter((x) => x.parent === it.id);
      const c = crumbs(it);
      box.innerHTML = (c.length ? '<div class="sm muted ra-crumbs">' + c.map((p) => '<a href="#/wiki/' + p.id + '">' + esc(p.title || 'Untitled') + '</a>').join(' / ') + ' /</div>' : '') + (kids.length ? '<div class="ra-kids"><span class="muted sm">Subpages:</span> ' + kids.map((k) => '<a class="chip" href="#/wiki/' + k.id + '">' + K.icon('book') + '<span>' + esc(k.title || 'Untitled') + '</span></a>').join('') + '</div>' : '');
    },
    quick: (it, api) => [{ label: 'Add subpage', icon: 'plus', run: (x) => api.create({ parent: x.id }) }],
    custom: {
      tree: {
        label: 'Pages', icon: 'list',
        render(box, list, api) {
          const rows = list.length === K.db.count('wiki') ? treeOrder(list) : list.map((x) => [x, 0]);
          box.innerHTML = '<div class="page"><div class="ra-tree">' + rows.map(([x, n]) => '<a class="ra-trow" href="#/wiki/' + x.id + '" style="padding-left:' + (12 + n * 22) + 'px">' + K.icon(n ? 'file' : 'book') + '<b>' + esc(x.title || 'Untitled') + '</b><span class="muted sm">' + esc(U.snippet ? (x.body || '').replace(/[#*_`>\[\]]/g, '').slice(0, 90) : '') + '</span>' + E.html(E.defs.wiki.fields[1], x) + '</a>').join('') + '</div></div>';
        }
      }
    },
    samples: () => {
      const a = U.uid(), b = U.uid();
      return [
        { id: a, title: 'Team handbook', status: 'published', body: '# Team handbook\n\nHow we work. Start with [[Onboarding]] and the [[Website relaunch]] project.\n\n## Principles\n- Write things down\n- Default to async\n- Ship small' },
        { id: b, title: 'Onboarding', parent: a, status: 'published', body: '## First week\n- [ ] Laptop and accounts\n- [ ] Meet the team\n- [ ] Read the [[Team handbook]]' },
        { title: 'Release process', parent: a, status: 'draft', body: '1. Freeze\n2. Test\n3. Release notes\n4. Ship' }
      ];
    }
  });

  /* ---------- Snippets ---------- */
  const LANGS = [['js', 'JavaScript'], ['ts', 'TypeScript'], ['py', 'Python'], ['html', 'HTML'], ['css', 'CSS'], ['sql', 'SQL'], ['sh', 'Shell'], ['json', 'JSON'], ['md', 'Markdown'], ['go', 'Go'], ['rs', 'Rust'], ['java', 'Java'], ['cs', 'C#'], ['php', 'PHP'], ['rb', 'Ruby'], ['txt', 'Text']];
  E.define({
    key: 'snippets', title: 'Snippets', noun: 'Snippet', icon: 'code', group: G, desc: 'Save reusable code and text snippets by language, then copy or download them.',
    views: ['list', 'table', 'gallery'], filters: ['lang'],
    fields: [
      { k: 'lang', label: 'Language', type: 'select', def: 'js', options: LANGS, list: true },
      { k: 'desc', label: 'Description', type: 'text', full: true, list: true },
      { k: 'code', label: 'Code', type: 'code', rows: 16 },
      { k: 'lines', label: 'Lines', type: 'number', calc: (it) => (it.code ? it.code.split('\n').length : 0), dec: 0 }
    ],
    quick: () => [{ label: 'Copy', icon: 'copy', primary: true, run: (x) => copy(x.code || '') }, { label: 'Download', icon: 'download', run: (x) => U.download(U.safeName(x.title || 'snippet') + '.' + (x.lang || 'txt'), x.code || '') }],
    cover: (it) => '<code>' + esc((it.code || '').split('\n').slice(0, 4).join('\n')) + '</code>',
    samples: () => [
      { title: 'Debounce', lang: 'js', desc: 'Delay a function until input stops', code: 'const debounce = (fn, ms) => {\n  let t;\n  return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); };\n};' },
      { title: 'Find large files', lang: 'sh', desc: 'Top 20 biggest files under the current folder', code: 'find . -type f -exec du -h {} + | sort -rh | head -20' },
      { title: 'Monthly totals', lang: 'sql', code: "SELECT date_trunc('month', created_at) AS m, SUM(total)\nFROM orders\nGROUP BY 1\nORDER BY 1;" }
    ]
  });

  /* ---------- Forms & surveys ---------- */
  const QTYPES = ['Short text', 'Long text', 'Number', 'Choice', 'Checkboxes', 'Yes/No', 'Rating', 'Date'];
  const qopts = (q) => String(q.opts || '').split(',').map((s) => s.trim()).filter(Boolean);
  const fillForm = async (f, api) => {
    const qs = (f.questions || []).filter((q) => q.q);
    if (!qs.length) return UI.toast('Add questions first');
    const body = '<form class="ra-fill">' + (f.intro ? '<div class="rich">' + K.md.toHtml(f.intro) + '</div>' : '') + qs.map((q, i) => {
      const n = 'q' + i, lab = '<span>' + esc(q.q) + (q.req ? ' <b style="color:var(--danger)">*</b>' : '') + '</span>';
      if (q.type === 'Long text') return '<label class="field">' + lab + '<textarea class="inp" rows="3" name="' + n + '"></textarea></label>';
      if (q.type === 'Choice') return '<div class="field">' + lab + qopts(q).map((o) => '<label class="ra-opt"><input type="radio" name="' + n + '" value="' + esc(o) + '"> ' + esc(o) + '</label>').join('') + '</div>';
      if (q.type === 'Checkboxes') return '<div class="field">' + lab + qopts(q).map((o) => '<label class="ra-opt"><input type="checkbox" name="' + n + '" value="' + esc(o) + '"> ' + esc(o) + '</label>').join('') + '</div>';
      if (q.type === 'Yes/No') return '<div class="field">' + lab + '<label class="ra-opt"><input type="radio" name="' + n + '" value="Yes"> Yes</label><label class="ra-opt"><input type="radio" name="' + n + '" value="No"> No</label></div>';
      if (q.type === 'Rating') return '<div class="field">' + lab + '<div class="ra-opt">' + [1, 2, 3, 4, 5].map((r) => '<label><input type="radio" name="' + n + '" value="' + r + '"> ' + r + '</label>').join(' ') + '</div></div>';
      return '<label class="field">' + lab + '<input class="inp" name="' + n + '" type="' + (q.type === 'Number' ? 'number' : q.type === 'Date' ? 'date' : 'text') + '"></label>';
    }).join('') + '</form>';
    const res = await UI.modal({
      title: f.title || 'Form', body, wide: true,
      actions: [{ label: 'Cancel', value: null }, { label: 'Submit response', primary: true, onClick: (b) => {
        const fm = b.querySelector('form'); const a = {}; let missing = '';
        qs.forEach((q, i) => { const n = 'q' + i; let v; if (q.type === 'Checkboxes') v = Array.from(fm.querySelectorAll('[name="' + n + '"]:checked')).map((x) => x.value); else { const el = fm.querySelector('[name="' + n + '"]:checked') || fm.querySelector('[name="' + n + '"]:not([type=radio])'); v = el ? el.value : ''; } if (q.req && (!v || (Array.isArray(v) && !v.length)) && !missing) missing = q.q; a[q.q] = v; });
        if (missing) { UI.toast('Please answer: ' + missing, { error: true }); return false; }
        return a;
      } }]
    });
    if (!res) return;
    const cur = api.get(f.id);
    api.update(f.id, { responses: (cur.responses || []).concat([{ at: Date.now(), a: res }]) }, 'Add response');
    UI.toast('Response saved');
    K.shell.render();
  };
  E.define({
    key: 'forms', title: 'Forms', noun: 'Form', icon: 'form', group: G, desc: 'Build forms and surveys, collect responses offline and see the results.',
    views: ['list', 'table'], board: 'status',
    fields: [
      { k: 'status', label: 'Status', type: 'select', def: 'open', options: [['draft', 'Draft', '#64748b'], ['open', 'Collecting', '#0f9d76'], ['closed', 'Closed', '#94a3b8']] },
      { k: 'count', label: 'Responses', type: 'number', dec: 0, calc: (it) => (it.responses || []).length, list: true },
      { k: 'intro', label: 'Introduction', type: 'md', rows: 2 },
      { k: 'questions', label: 'Questions', type: 'lines', addLabel: 'Add question', def: [{ q: '', type: 'Short text', opts: '', req: false }], cols: [{ k: 'q', label: 'Question' }, { k: 'type', label: 'Type', type: 'select', options: QTYPES, w: '140px', def: 'Short text' }, { k: 'opts', label: 'Options (comma separated)', w: '30%' }, { k: 'req', label: 'Required', type: 'check', w: '80px', def: false }] }
    ],
    quick: (it, api) => [{ label: 'Fill in', icon: 'edit', primary: true, run: (x) => fillForm(x, api) }],
    detail: (box, it, api) => {
      const rs = it.responses || [];
      const qs = (it.questions || []).filter((q) => q.q);
      const res = qs.map((q) => {
        const vals = rs.map((r) => r.a[q.q]).filter((v) => v !== '' && v != null && !(Array.isArray(v) && !v.length));
        let h;
        if (['Choice', 'Checkboxes', 'Yes/No'].includes(q.type)) { const c = {}; vals.forEach((v) => [].concat(v).forEach((x) => (c[x] = (c[x] || 0) + 1))); h = E.barChart((q.type === 'Yes/No' ? ['Yes', 'No'] : qopts(q)).map((o) => ({ l: o, v: c[o] || 0 }))); }
        else if (q.type === 'Number' || q.type === 'Rating') h = vals.length ? '<div class="ra-sum"><span><b>' + E.num(E.sum(vals, Number) / vals.length, 2) + '</b> average</span><span><b>' + Math.min(...vals.map(Number)) + '</b> min</span><span><b>' + Math.max(...vals.map(Number)) + '</b> max</span></div>' : '';
        else h = '<ul class="ra-answers">' + vals.slice(-8).reverse().map((v) => '<li>' + esc(v) + '</li>').join('') + '</ul>';
        return '<div class="ra-qres"><b>' + esc(q.q) + '</b> <span class="muted sm">' + vals.length + ' answers</span>' + (h || '<div class="muted sm">No answers yet</div>') + '</div>';
      }).join('');
      box.innerHTML = '<div class="card"><div class="card-head"><h3>Results · ' + rs.length + ' responses</h3>' + (rs.length ? '<button class="btn sm" data-x="xlsx">' + K.icon('download') + 'Excel</button><button class="btn sm" data-x="csv">CSV</button><button class="btn sm" data-clear>Clear</button>' : '') + '</div><div class="card-body">' + (rs.length ? res : '<div class="muted sm">Click <b>Fill in</b> to record a response.</div>') + '</div></div>';
      box.onclick = async (e) => {
        const x = e.target.closest('[data-x]');
        if (x) { const rows = [['Submitted'].concat(qs.map((q) => q.q))].concat(rs.map((r) => [new Date(r.at).toLocaleString()].concat(qs.map((q) => [].concat(r.a[q.q] == null ? '' : r.a[q.q]).join('; '))))); if (x.dataset.x === 'csv') U.download(U.safeName(it.title) + '-responses.csv', '﻿' + U.csvStringify(rows), 'text/csv'); else K.exp.tableExport((it.title || 'Form') + ' responses', rows, 'xlsx'); }
        if (e.target.closest('[data-clear]') && (await UI.confirm('Delete all ' + rs.length + ' responses?', { ok: 'Delete', danger: true }))) { api.update(it.id, { responses: [] }, 'Clear responses'); K.shell.render(); }
      };
    },
    samples: () => [{ title: 'Event feedback', status: 'open', intro: 'Thanks for coming! Two minutes, tops.', questions: [{ q: 'How would you rate the event?', type: 'Rating', opts: '', req: true }, { q: 'Which session did you like most?', type: 'Choice', opts: 'Keynote, Workshop, Panel', req: false }, { q: 'Would you come again?', type: 'Yes/No', opts: '', req: false }, { q: 'Anything we should improve?', type: 'Long text', opts: '', req: false }], responses: [{ at: Date.now() - 864e5, a: { 'How would you rate the event?': '5', 'Which session did you like most?': 'Workshop', 'Would you come again?': 'Yes', 'Anything we should improve?': 'More coffee' } }, { at: Date.now() - 3600e3, a: { 'How would you rate the event?': '4', 'Which session did you like most?': 'Keynote', 'Would you come again?': 'Yes', 'Anything we should improve?': '' } }] }]
  });

  /* ---------- Databases (custom tables) ---------- */
  const CTYPES = ['Text', 'Number', 'Money', 'Date', 'Checkbox', 'Choice', 'Link'];
  E.define({
    key: 'databases', title: 'Databases', noun: 'Database', icon: 'database', group: G, wideDetail: true, desc: 'Design your own tables with typed columns, then sort, total, import and export them.',
    views: ['list', 'table'],
    fields: [
      { k: 'desc', label: 'Description', type: 'text', full: true, list: true },
      { k: 'nrows', label: 'Rows', type: 'number', dec: 0, calc: (it) => (it.rows || []).length },
      { k: 'columns', label: 'Columns', type: 'lines', addLabel: 'Add column', def: [{ name: 'Name', type: 'Text', opts: '' }, { name: 'Notes', type: 'Text', opts: '' }], cols: [{ k: 'name', label: 'Column name' }, { k: 'type', label: 'Type', type: 'select', options: CTYPES, w: '130px', def: 'Text' }, { k: 'opts', label: 'Choices (comma separated)', w: '35%' }] }
    ],
    detail: (box, it, api) => {
      const st = { sort: null, dir: 1 };
      const cols = () => (api.get(it.id).columns || []).filter((c) => c.name);
      const draw = () => {
        const x = api.get(it.id); const C = cols(); let rows = (x.rows || []).map((r, i) => [r, i]);
        if (st.sort != null && C[st.sort]) { const c = C[st.sort]; rows.sort((a, b) => { const p = a[0][c.name], q = b[0][c.name]; return (['Number', 'Money'].includes(c.type) ? (+p || 0) - (+q || 0) : String(p || '').localeCompare(String(q || ''))) * st.dir; }); }
        const cell = (c, r, i) => {
          const v = r[c.name] == null ? '' : r[c.name];
          if (c.type === 'Checkbox') return '<td><input type="checkbox" data-r="' + i + '" data-c="' + esc(c.name) + '"' + (v ? ' checked' : '') + '></td>';
          if (c.type === 'Choice') return '<td><select class="inp sm" data-r="' + i + '" data-c="' + esc(c.name) + '"><option></option>' + String(c.opts || '').split(',').map((o) => o.trim()).filter(Boolean).map((o) => '<option' + (o === v ? ' selected' : '') + '>' + esc(o) + '</option>').join('') + '</select></td>';
          return '<td><input class="inp sm' + (['Number', 'Money'].includes(c.type) ? ' num' : '') + '" type="' + ({ Number: 'number', Money: 'number', Date: 'date', Link: 'url' }[c.type] || 'text') + '" step="any" data-r="' + i + '" data-c="' + esc(c.name) + '" value="' + esc(v) + '"></td>';
        };
        const tot = C.map((c) => (['Number', 'Money'].includes(c.type) ? (c.type === 'Money' ? E.money : E.num)(E.sum(x.rows || [], (r) => r[c.name])) : ''));
        box.innerHTML = '<div class="card"><div class="card-head"><h3>Data · ' + (x.rows || []).length + ' rows</h3><button class="btn sm" data-addr>' + K.icon('plus') + 'Row</button><button class="btn sm" data-imp>' + K.icon('upload') + 'CSV</button><button class="btn sm" data-x="xlsx">' + K.icon('download') + 'Excel</button><button class="btn sm" data-x="pdf">PDF</button><button class="btn sm" data-x="csv">CSV</button></div><div class="ra-lwrap"><table class="ra-ltable ra-db"><thead><tr>' + C.map((c, i) => '<th data-s="' + i + '">' + esc(c.name) + (st.sort === i ? (st.dir > 0 ? ' ↑' : ' ↓') : '') + '</th>').join('') + '<th style="width:30px"></th></tr></thead><tbody>' +
          rows.map(([r, i]) => '<tr>' + C.map((c) => cell(c, r, i)).join('') + '<td><button class="icon-btn sm" data-delr="' + i + '" title="Delete row">' + K.icon('close') + '</button></td></tr>').join('') + '</tbody>' + (tot.some(Boolean) ? '<tfoot><tr>' + tot.map((t) => '<td class="num">' + esc(t) + '</td>').join('') + '<td></td></tr></tfoot>' : '') + '</table>' + (!C.length ? '<div class="empty sm">Add columns above to start</div>' : '') + '</div></div>';
      };
      const setRows = (rows) => api.update(it.id, { rows }, 'Edit table');
      box.addEventListener('input', U.debounce((e) => { const t = e.target; if (t.dataset.r == null) return; const rows = U.clone(api.get(it.id).rows || []); const c = cols().find((x) => x.name === t.dataset.c); rows[+t.dataset.r][t.dataset.c] = t.type === 'checkbox' ? t.checked : ['Number', 'Money'].includes(c.type) ? (t.value === '' ? '' : +t.value) : t.value; setRows(rows); }, 250));
      box.addEventListener('change', (e) => { if (e.target.type === 'checkbox' || e.target.tagName === 'SELECT') e.target.dispatchEvent(new Event('input', { bubbles: true })); });
      box.addEventListener('click', async (e) => {
        const x = api.get(it.id);
        if (e.target.closest('[data-addr]')) { setRows((x.rows || []).concat([{}])); draw(); const ins = box.querySelectorAll('tbody tr:last-child input'); if (ins[0]) ins[0].focus(); }
        const dr = e.target.closest('[data-delr]'); if (dr) { const rows = U.clone(x.rows || []); rows.splice(+dr.dataset.delr, 1); setRows(rows); draw(); }
        const s = e.target.closest('[data-s]'); if (s) { const i = +s.dataset.s; st.dir = st.sort === i ? -st.dir : 1; st.sort = i; draw(); }
        const ex = e.target.closest('[data-x]'); if (ex) { const C = cols(); const rows = [C.map((c) => c.name)].concat((x.rows || []).map((r) => C.map((c) => (c.type === 'Checkbox' ? (r[c.name] ? 'Yes' : 'No') : r[c.name] == null ? '' : r[c.name])))); if (ex.dataset.x === 'csv') U.download(U.safeName(x.title) + '.csv', '﻿' + U.csvStringify(rows), 'text/csv'); else K.exp.tableExport(x.title || 'Database', rows, ex.dataset.x); }
        if (e.target.closest('[data-imp]')) {
          const [f] = await U.pickFiles('.csv,text/csv'); if (!f) return;
          const rows = U.csvParse(await U.readFile(f)); if (rows.length < 1) return;
          const head = rows[0].map((h) => String(h).trim()).filter(Boolean);
          const C = (x.columns || []).filter((c) => c.name).slice();
          head.forEach((h) => { if (!C.some((c) => c.name === h)) C.push({ name: h, type: rows.slice(1, 20).every((r) => r[head.indexOf(h)] === '' || !isNaN(+r[head.indexOf(h)])) ? 'Number' : 'Text', opts: '' }); });
          const data = (x.rows || []).concat(rows.slice(1).filter((r) => r.some((v) => String(v).trim())).map((r) => { const o = {}; head.forEach((h, i) => { const c = C.find((cc) => cc.name === h); o[h] = c && ['Number', 'Money'].includes(c.type) && r[i] !== '' ? +r[i] : r[i]; }); return o; }));
          api.update(it.id, { columns: C, rows: data }, 'Import CSV'); UI.toast('Imported ' + (rows.length - 1) + ' rows'); K.shell.render();
        }
      });
      draw();
    },
    onEdit: (box, it) => { const t = box.querySelector('.ra-db'); if (t && JSON.stringify((it.columns || []).map((c) => [c.name, c.type, c.opts])) !== box.dataset.cols) { box.dataset.cols = JSON.stringify((it.columns || []).map((c) => [c.name, c.type, c.opts])); if (box.dataset.ready) K.shell.render(); } box.dataset.ready = '1'; },
    samples: () => [{ title: 'Reading log 2026', desc: 'Pages read per book', columns: [{ name: 'Book', type: 'Text', opts: '' }, { name: 'Pages', type: 'Number', opts: '' }, { name: 'Finished', type: 'Date', opts: '' }, { name: 'Genre', type: 'Choice', opts: 'Fiction, Non-fiction, Poetry' }, { name: 'Loved it', type: 'Checkbox', opts: '' }], rows: [{ Book: 'The Left Hand of Darkness', Pages: 304, Finished: d(-40), Genre: 'Fiction', 'Loved it': true }, { Book: 'Deep Work', Pages: 296, Finished: d(-12), Genre: 'Non-fiction', 'Loved it': false }] }]
  });

  /* ---------- Whiteboard ---------- */
  const WB_W = 1600, WB_H = 1000;
  const COLORS = ['#16181d', '#2f5bea', '#dc2626', '#0f9d76', '#d97706', '#7c3aed', '#ffffff'];
  const NOTE = '#fde68a';
  const shapeSvg = (s, i, sel) => {
    const a = ' data-i="' + i + '"' + (sel ? ' class="sel"' : '');
    const st = ' stroke="' + esc(s.c || '#16181d') + '" stroke-width="' + (s.w || 3) + '" fill="none"';
    if (s.t === 'pen') return '<polyline' + a + st + ' stroke-linecap="round" stroke-linejoin="round" points="' + (s.pts || []).map((p) => p.join(',')).join(' ') + '"/>';
    const x = Math.min(s.x, s.x + s.w2), y = Math.min(s.y, s.y + s.h2), w = Math.abs(s.w2), h = Math.abs(s.h2);
    if (s.t === 'rect') return '<rect' + a + st + ' x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '"' + (s.fill ? ' fill="' + esc(s.fill) + '"' : '') + '/>';
    if (s.t === 'ellipse') return '<ellipse' + a + st + ' cx="' + (x + w / 2) + '" cy="' + (y + h / 2) + '" rx="' + w / 2 + '" ry="' + h / 2 + '"/>';
    if (s.t === 'line' || s.t === 'arrow') return '<line' + a + st + ' x1="' + s.x + '" y1="' + s.y + '" x2="' + (s.x + s.w2) + '" y2="' + (s.y + s.h2) + '"' + (s.t === 'arrow' ? ' marker-end="url(#wbArrow)"' : '') + '/>';
    if (s.t === 'text') return '<text' + a + ' x="' + s.x + '" y="' + s.y + '" fill="' + esc(s.c || '#16181d') + '" font-size="' + (s.size || 28) + '" font-family="system-ui,sans-serif">' + esc(s.txt || '') + '</text>';
    if (s.t === 'note') return '<g' + a + '><rect x="' + s.x + '" y="' + s.y + '" width="200" height="140" fill="' + NOTE + '" stroke="#d6b94b"/><foreignObject x="' + (s.x + 10) + '" y="' + (s.y + 8) + '" width="180" height="124"><div xmlns="http://www.w3.org/1999/xhtml" style="font:22px/1.25 system-ui,sans-serif;color:#3b2f00;overflow:hidden;height:124px;word-wrap:break-word">' + esc(s.txt || '') + '</div></foreignObject></g>';
    return '';
  };
  const bbox = (s) => { if (s.t === 'pen') { const xs = s.pts.map((p) => p[0]), ys = s.pts.map((p) => p[1]); return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]; } if (s.t === 'note') return [s.x, s.y, s.x + 200, s.y + 140]; if (s.t === 'text') return [s.x, s.y - (s.size || 28), s.x + (s.txt || '').length * (s.size || 28) * 0.55, s.y + 6]; return [Math.min(s.x, s.x + s.w2), Math.min(s.y, s.y + s.h2), Math.max(s.x, s.x + s.w2), Math.max(s.y, s.y + s.h2)]; };
  const wbSvg = (shapes, sel, bg) => '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + WB_W + ' ' + WB_H + '" width="' + WB_W + '" height="' + WB_H + '"><defs><marker id="wbArrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="context-stroke"/></marker><pattern id="wbGrid" width="40" height="40" patternUnits="userSpaceOnUse"><path d="M40 0H0V40" fill="none" stroke="rgba(120,130,150,.18)"/></pattern></defs>' + (bg ? '<rect width="100%" height="100%" fill="' + bg + '"/>' : '<rect width="100%" height="100%" fill="url(#wbGrid)"/>') + shapes.map((s, i) => shapeSvg(s, i, sel === i)).join('') + '</svg>';
  E.define({
    key: 'whiteboard', title: 'Whiteboard', noun: 'Board', icon: 'pen', group: G, desc: 'Sketch, draw shapes and arrows, add sticky notes and text, and export as PNG or SVG.',
    views: ['gallery', 'list', 'table'], defaultView: 'gallery', wideDetail: true,
    fields: [{ k: 'desc', label: 'Description', type: 'text', full: true, list: true }, { k: 'count', label: 'Shapes', type: 'number', dec: 0, calc: (it) => (it.shapes || []).length }],
    cover: (it) => '<span class="ra-wbthumb">' + wbSvg(it.shapes || [], -1, '#fff').replace('<svg ', '<svg preserveAspectRatio="xMidYMid meet" style="width:100%;height:100%" ') + '</span>',
    init: () => ({ shapes: [] }),
    detail: (box, it, api) => {
      const st = { tool: 'pen', color: COLORS[0], w: 3, sel: -1, shapes: U.clone(api.get(it.id).shapes || []), drawing: null, drag: null };
      box.innerHTML = '<div class="ra-wb"><div class="ra-wbbar"><div class="seg sm" data-tools>' + [['select', 'Select'], ['pen', 'Pen'], ['line', 'Line'], ['arrow', 'Arrow'], ['rect', 'Box'], ['ellipse', 'Ellipse'], ['text', 'Text'], ['note', 'Sticky']].map(([t, l]) => '<button data-t="' + t + '">' + l + '</button>').join('') + '</div><span class="ra-wbcol">' + COLORS.map((c) => '<button data-c="' + c + '" style="background:' + c + '" title="' + c + '"></button>').join('') + '</span><select class="inp sm" data-w style="width:76px" aria-label="Stroke width"><option value="2">Thin</option><option value="3" selected>Medium</option><option value="6">Thick</option></select><span class="grow"></span><button class="btn sm" data-del>' + K.icon('trash') + 'Delete</button><button class="btn sm" data-undo>' + K.icon('undo') + '</button><button class="btn sm" data-clear>Clear</button><button class="btn sm" data-png>PNG</button><button class="btn sm" data-svg>SVG</button></div><div class="ra-wbstage" tabindex="0"></div><div class="muted sm">Tip: choose Select to move or delete shapes. Double-click text or a sticky note to edit it.</div></div>';
      const stage = box.querySelector('.ra-wbstage');
      const draw = () => { stage.innerHTML = wbSvg(st.shapes, st.sel); box.querySelectorAll('[data-t]').forEach((b) => b.classList.toggle('on', b.dataset.t === st.tool)); box.querySelectorAll('[data-c]').forEach((b) => b.classList.toggle('on', b.dataset.c === st.color)); stage.style.cursor = st.tool === 'select' ? 'default' : 'crosshair'; };
      const hist = [];
      const commit = () => { hist.push(U.clone(api.get(it.id).shapes || [])); if (hist.length > 50) hist.shift(); api.update(it.id, { shapes: U.clone(st.shapes) }, 'Draw'); };
      const pt = (e) => { const svg = stage.querySelector('svg'); const r = svg.getBoundingClientRect(); return [Math.round(((e.clientX - r.left) / r.width) * WB_W), Math.round(((e.clientY - r.top) / r.height) * WB_H)]; };
      const hit = (p) => { for (let i = st.shapes.length - 1; i >= 0; i--) { const b = bbox(st.shapes[i]); if (p[0] >= b[0] - 8 && p[0] <= b[2] + 8 && p[1] >= b[1] - 8 && p[1] <= b[3] + 8) return i; } return -1; };
      stage.addEventListener('pointerdown', async (e) => {
        const p = pt(e);
        if (st.tool === 'select') { st.sel = hit(p); if (st.sel >= 0) { st.drag = { p, orig: U.clone(st.shapes[st.sel]) }; stage.setPointerCapture(e.pointerId); } draw(); return; }
        if (st.tool === 'text' || st.tool === 'note') { const txt = await UI.prompt(st.tool === 'note' ? 'Sticky note text' : 'Text', ''); if (txt) { st.shapes.push({ t: st.tool, x: p[0], y: st.tool === 'note' ? p[1] : p[1], txt, c: st.color, size: 28 }); commit(); draw(); } return; }
        stage.setPointerCapture(e.pointerId);
        st.drawing = st.tool === 'pen' ? { t: 'pen', pts: [p], c: st.color, w: st.w } : { t: st.tool, x: p[0], y: p[1], w2: 0, h2: 0, c: st.color, w: st.w };
        st.shapes.push(st.drawing); draw();
      });
      stage.addEventListener('pointermove', (e) => {
        if (st.drag) { const p = pt(e), dx = p[0] - st.drag.p[0], dy = p[1] - st.drag.p[1], o = st.drag.orig, s = st.shapes[st.sel]; if (s.t === 'pen') s.pts = o.pts.map((q) => [q[0] + dx, q[1] + dy]); else { s.x = o.x + dx; s.y = o.y + dy; } draw(); return; }
        if (!st.drawing) return;
        const p = pt(e);
        if (st.drawing.t === 'pen') { const l = st.drawing.pts[st.drawing.pts.length - 1]; if (Math.abs(l[0] - p[0]) + Math.abs(l[1] - p[1]) > 2) st.drawing.pts.push(p); } else { st.drawing.w2 = p[0] - st.drawing.x; st.drawing.h2 = p[1] - st.drawing.y; if (e.shiftKey && st.drawing.t !== 'line' && st.drawing.t !== 'arrow') st.drawing.h2 = Math.sign(st.drawing.h2 || 1) * Math.abs(st.drawing.w2); }
        draw();
      });
      const end = () => { if (st.drag) { st.drag = null; commit(); } if (st.drawing) { const s = st.drawing; st.drawing = null; if ((s.t === 'pen' && s.pts.length < 2) || (s.t !== 'pen' && Math.abs(s.w2) + Math.abs(s.h2) < 4)) st.shapes.pop(); else commit(); draw(); } };
      stage.addEventListener('pointerup', end); stage.addEventListener('pointercancel', end);
      stage.addEventListener('dblclick', async (e) => { const i = hit(pt(e)); const s = st.shapes[i]; if (s && (s.t === 'text' || s.t === 'note')) { const t = await UI.prompt('Edit text', s.txt); if (t != null) { s.txt = t; commit(); draw(); } } });
      stage.addEventListener('keydown', (e) => { if ((e.key === 'Delete' || e.key === 'Backspace') && st.sel >= 0) { e.preventDefault(); st.shapes.splice(st.sel, 1); st.sel = -1; commit(); draw(); } });
      box.querySelector('.ra-wbbar').addEventListener('click', async (e) => {
        const t = e.target.closest('[data-t]'); if (t) { st.tool = t.dataset.t; st.sel = -1; draw(); }
        const c = e.target.closest('[data-c]'); if (c) { st.color = c.dataset.c; if (st.sel >= 0) { st.shapes[st.sel].c = st.color; commit(); } draw(); }
        if (e.target.closest('[data-del]') && st.sel >= 0) { st.shapes.splice(st.sel, 1); st.sel = -1; commit(); draw(); }
        if (e.target.closest('[data-undo]') && hist.length) { st.shapes = hist.pop(); st.sel = -1; api.update(it.id, { shapes: U.clone(st.shapes) }, 'Undo drawing'); draw(); }
        if (e.target.closest('[data-clear]') && st.shapes.length && (await UI.confirm('Clear the whole board?', { ok: 'Clear', danger: true }))) { st.shapes = []; st.sel = -1; commit(); draw(); }
        if (e.target.closest('[data-svg]')) U.download(U.safeName(it.title || 'whiteboard') + '.svg', wbSvg(st.shapes, -1, '#ffffff'), 'image/svg+xml');
        if (e.target.closest('[data-png]')) svgToPng(wbSvg(st.shapes, -1, '#ffffff'), U.safeName(it.title || 'whiteboard'), WB_W, WB_H);
      });
      box.querySelector('[data-w]').onchange = (e) => { st.w = +e.target.value; if (st.sel >= 0) { st.shapes[st.sel].w = st.w; commit(); draw(); } };
      draw();
    },
    samples: () => [{ title: 'Launch brainstorm', desc: 'Ideas from the kickoff', shapes: [{ t: 'note', x: 120, y: 120, txt: 'Blog post + newsletter' }, { t: 'note', x: 380, y: 160, txt: 'Customer webinar' }, { t: 'note', x: 640, y: 110, txt: 'Partner bundle' }, { t: 'rect', x: 980, y: 120, w2: 420, h2: 260, c: '#2f5bea', w: 3 }, { t: 'text', x: 1010, y: 175, txt: 'Launch week', c: '#2f5bea', size: 34 }, { t: 'arrow', x: 860, y: 190, w2: 110, h2: 0, c: '#16181d', w: 3 }] }]
  });

  /* ---------- Mind maps ---------- */
  const mmLayout = (root) => {
    const nodes = []; let row = 0;
    const walk = (n, depth, path) => { const me = { n, depth, path, kids: [] }; nodes.push(me); if (!(n.c || []).length || n.fold) { me.y = row++; } else { me.kids = n.c.map((c, i) => walk(c, depth + 1, path.concat(i))); me.y = (me.kids[0].y + me.kids[me.kids.length - 1].y) / 2; } return me; };
    walk(root, 0, []);
    return { nodes, rows: Math.max(1, row) };
  };
  const mmSvg = (root, selKey, forExport) => {
    const { nodes, rows } = mmLayout(root);
    const CW = 210, RH = 46, PAD = 20;
    const maxD = Math.max(...nodes.map((n) => n.depth));
    const W = (maxD + 1) * CW + PAD * 2, H = rows * RH + PAD * 2;
    const X = (n) => PAD + n.depth * CW, Y = (n) => PAD + n.y * RH + RH / 2;
    const tw = (n) => Math.min(180, 16 + String(n.n.t || '').length * 7.4);
    const cols = U.colorList;
    let s = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + W + ' ' + H + '" width="' + W + '" height="' + H + '" class="ra-mmsvg">' + (forExport ? '<rect width="100%" height="100%" fill="#fff"/>' : '');
    nodes.forEach((n) => n.kids.forEach((k) => { const x1 = X(n) + tw(n), y1 = Y(n), x2 = X(k), y2 = Y(k); s += '<path d="M' + x1 + ' ' + y1 + ' C' + (x1 + 30) + ' ' + y1 + ' ' + (x2 - 30) + ' ' + y2 + ' ' + x2 + ' ' + y2 + '" fill="none" stroke="' + cols[(k.path[0] || 0) % cols.length] + '" stroke-width="2"/>'; }));
    nodes.forEach((n) => { const key = n.path.join('.'); const c = n.depth ? cols[n.path[0] % cols.length] : '#16181d'; const t = String(n.n.t || '').length > 24 ? String(n.n.t).slice(0, 23) + '…' : n.n.t || ''; s += '<g data-p="' + key + '" class="mmn' + (key === selKey ? ' sel' : '') + '"><rect x="' + X(n) + '" y="' + (Y(n) - 15) + '" width="' + tw(n) + '" height="30" fill="' + (n.depth ? '#fff' : c) + '" stroke="' + c + '" stroke-width="' + (key === selKey ? 3 : 1.5) + '"/><text x="' + (X(n) + 8) + '" y="' + (Y(n) + 5) + '" font-size="13" font-family="system-ui,sans-serif" fill="' + (n.depth ? '#16181d' : '#fff') + '"' + (n.depth ? '' : ' font-weight="600"') + '>' + esc(t) + (n.n.fold && (n.n.c || []).length ? ' ▸' + n.n.c.length : '') + '</text><title>' + esc(n.n.t || '') + '</title></g>'; });
    return { svg: s + '</svg>', W, H };
  };
  const mmMd = (n, depth = 0) => (depth ? '  '.repeat(depth - 1) + '- ' + n.t + '\n' : '# ' + n.t + '\n\n') + (n.c || []).map((c) => mmMd(c, depth + 1)).join('');
  E.define({
    key: 'mindmaps', title: 'Mind Maps', noun: 'Mind map', icon: 'mindmap', group: G, wideDetail: true, desc: 'Brainstorm with keyboard-driven mind maps. Export as PNG, SVG, Markdown or a note.',
    views: ['gallery', 'list', 'table'], defaultView: 'gallery',
    fields: [{ k: 'nodes', label: 'Ideas', type: 'number', dec: 0, calc: (it) => { let n = 0; const w = (x) => { n++; (x.c || []).forEach(w); }; if (it.root) w(it.root); return n; } }],
    init: () => ({ root: { t: 'Central idea', c: [] } }),
    cover: (it) => '<span class="ra-wbthumb">' + mmSvg(it.root || { t: it.title }, '', true).svg.replace('<svg ', '<svg preserveAspectRatio="xMidYMid meet" style="width:100%;height:100%" ') + '</span>',
    detail: (box, it, api) => {
      const st = { root: U.clone(api.get(it.id).root || { t: it.title || 'Central idea', c: [] }), sel: '' };
      const get = (key) => { if (key === '') return st.root; return key.split('.').reduce((n, i) => (n && n.c ? n.c[+i] : null), st.root); };
      const parentKey = (key) => (key.includes('.') ? key.slice(0, key.lastIndexOf('.')) : '');
      box.innerHTML = '<div class="ra-mm"><div class="ra-wbbar"><button class="btn sm" data-a="child">' + K.icon('plus') + 'Child <kbd>Tab</kbd></button><button class="btn sm" data-a="sib">Sibling <kbd>Enter</kbd></button><button class="btn sm" data-a="ren">Rename <kbd>F2</kbd></button><button class="btn sm" data-a="fold">Fold <kbd>Space</kbd></button><button class="btn sm" data-a="del">' + K.icon('trash') + 'Delete</button><span class="grow"></span><button class="btn sm" data-a="note">To note</button><button class="btn sm" data-a="md">Markdown</button><button class="btn sm" data-a="png">PNG</button><button class="btn sm" data-a="svg">SVG</button></div><div class="ra-mmstage" tabindex="0" aria-label="Mind map. Arrow keys move, Tab adds a child, Enter adds a sibling."></div></div>';
      const stage = box.querySelector('.ra-mmstage');
      const draw = () => { stage.innerHTML = mmSvg(st.root, st.sel).svg; };
      const save = () => api.update(it.id, { root: U.clone(st.root) }, 'Edit mind map');
      const add = async (sib) => {
        const pk = sib ? parentKey(st.sel) : st.sel; if (sib && st.sel === '') return add(false);
        const p = get(pk); const t = await UI.prompt(sib ? 'New idea' : 'New sub-idea', ''); if (!t) return stage.focus();
        p.c = p.c || []; p.fold = false;
        const i = sib ? +st.sel.split('.').pop() + 1 : p.c.length; p.c.splice(i, 0, { t, c: [] }); st.sel = (pk === '' ? '' : pk + '.') + i; save(); draw(); stage.focus();
      };
      const act = async (a) => {
        const n = get(st.sel);
        if (a === 'child') return add(false);
        if (a === 'sib') return add(true);
        if (a === 'ren') { const t = await UI.prompt('Rename', n.t); if (t) { n.t = t; save(); draw(); } return stage.focus(); }
        if (a === 'fold') { n.fold = !n.fold; save(); draw(); return; }
        if (a === 'del') { if (st.sel === '') return UI.toast('The central idea cannot be deleted'); const pk = parentKey(st.sel); get(pk).c.splice(+st.sel.split('.').pop(), 1); st.sel = pk; save(); draw(); return; }
        if (a === 'md') return U.download(U.safeName(it.title || 'mind map') + '.md', mmMd(st.root));
        if (a === 'note') { const nn = K.db.create('notes', { title: it.title || st.root.t, body: mmMd(st.root).replace(/^# .*\n\n/, '') }); K.db.link('mindmaps:' + it.id, 'notes:' + nn.id); UI.toast('Saved as a note and linked'); return; }
        const out = mmSvg(st.root, '', true);
        if (a === 'svg') U.download(U.safeName(it.title || 'mind map') + '.svg', out.svg, 'image/svg+xml');
        if (a === 'png') svgToPng(out.svg, U.safeName(it.title || 'mind map'), out.W, out.H);
      };
      box.querySelector('.ra-wbbar').onclick = (e) => { const b = e.target.closest('[data-a]'); if (b) act(b.dataset.a); };
      stage.addEventListener('click', (e) => { const g = e.target.closest('[data-p]'); if (g) { st.sel = g.dataset.p; draw(); stage.focus(); } });
      stage.addEventListener('dblclick', (e) => { if (e.target.closest('[data-p]')) act('ren'); });
      stage.addEventListener('keydown', (e) => {
        const k = e.key; const map = { Tab: 'child', Enter: 'sib', F2: 'ren', ' ': 'fold', Delete: 'del' };
        if (map[k]) { e.preventDefault(); return act(map[k]); }
        const n = get(st.sel);
        if (k === 'ArrowRight' && (n.c || []).length && !n.fold) { st.sel = (st.sel === '' ? '' : st.sel + '.') + '0'; }
        else if (k === 'ArrowLeft' && st.sel !== '') st.sel = parentKey(st.sel);
        else if ((k === 'ArrowDown' || k === 'ArrowUp') && st.sel !== '') { const pk = parentKey(st.sel), i = +st.sel.split('.').pop(), sibs = get(pk).c; const j = U.clamp(i + (k === 'ArrowDown' ? 1 : -1), 0, sibs.length - 1); st.sel = (pk === '' ? '' : pk + '.') + j; }
        else return;
        e.preventDefault(); draw();
      });
      draw();
    },
    onEdit: (box, it) => { if (it.root && it.title && it.root.t === 'Central idea') { it.root.t = it.title; } },
    samples: () => [{ title: 'Product launch', root: { t: 'Product launch', c: [{ t: 'Marketing', c: [{ t: 'Blog post', c: [] }, { t: 'Newsletter', c: [] }, { t: 'Social', c: [] }] }, { t: 'Product', c: [{ t: 'Beta feedback', c: [] }, { t: 'Docs', c: [] }] }, { t: 'Sales', c: [{ t: 'Pricing page', c: [] }, { t: 'Demo script', c: [] }] }, { t: 'Support', c: [{ t: 'FAQ', c: [] }] }] } }]
  });

  /* ---------- Citations ---------- */
  const authorsList = (s) => String(s || '').split(/;|\n/).map((a) => a.trim()).filter(Boolean).map((a) => { const p = a.includes(',') ? a.split(',').map((x) => x.trim()) : [a.split(' ').slice(-1)[0], a.split(' ').slice(0, -1).join(' ')]; return { last: p[0], first: p[1] || '' }; });
  const ini = (f) => f.split(/[\s-]+/).filter(Boolean).map((x) => x[0].toUpperCase() + '.').join(' ');
  const apa = (it) => {
    const au = authorsList(it.authors); const names = au.map((a) => a.last + (a.first ? ', ' + ini(a.first) : ''));
    const auS = names.length > 1 ? names.slice(0, -1).join(', ') + ', & ' + names[names.length - 1] : names[0] || '';
    const yr = '(' + (it.year || 'n.d.') + ').';
    if (it.kind === 'Article') return [auS, yr, (it.title || '') + '.', it.container ? '*' + it.container + '*' + (it.volume ? ', *' + it.volume + '*' : '') + (it.issue ? '(' + it.issue + ')' : '') + (it.pages ? ', ' + it.pages : '') + '.' : '', it.doi ? 'https://doi.org/' + it.doi.replace(/^https?:\/\/doi.org\//, '') : it.url || ''].filter(Boolean).join(' ');
    if (it.kind === 'Website') return [auS || it.container, yr, '*' + (it.title || '') + '*.', it.container && auS ? it.container + '.' : '', it.url || ''].filter(Boolean).join(' ');
    return [auS, yr, '*' + (it.title || '') + '*.', it.publisher ? it.publisher + '.' : '', it.doi ? 'https://doi.org/' + it.doi : it.url || ''].filter(Boolean).join(' ');
  };
  const mla = (it) => {
    const au = authorsList(it.authors); const a = au.length ? au[0].last + (au[0].first ? ', ' + au[0].first : '') + (au.length === 2 ? ', and ' + au[1].first + ' ' + au[1].last : au.length > 2 ? ', et al' : '') + '.' : '';
    if (it.kind === 'Article') return [a, '"' + (it.title || '') + '."', it.container ? '*' + it.container + '*,' : '', it.volume ? 'vol. ' + it.volume + ',' : '', it.issue ? 'no. ' + it.issue + ',' : '', (it.year || '') + (it.pages ? ', pp. ' + it.pages : '') + '.'].filter(Boolean).join(' ');
    return [a, '*' + (it.title || '') + '*.', it.publisher || it.container ? (it.publisher || it.container) + ',' : '', (it.year || '') + '.', it.url && it.kind === 'Website' ? it.url + '.' : ''].filter(Boolean).join(' ');
  };
  const bibtex = (it) => { const au = authorsList(it.authors); const key = ((au[0] && au[0].last) || 'ref').replace(/\W/g, '') + (it.year || ''); const t = { Article: 'article', Book: 'book', Website: 'misc', Report: 'techreport', Thesis: 'phdthesis' }[it.kind] || 'misc'; const f = [['author', au.map((a) => a.last + ', ' + a.first).join(' and ')], ['title', it.title], ['journal', it.kind === 'Article' ? it.container : ''], ['publisher', it.publisher], ['year', it.year], ['volume', it.volume], ['number', it.issue], ['pages', it.pages], ['doi', it.doi], ['url', it.url]].filter((x) => x[1]); return '@' + t + '{' + key + ',\n' + f.map((x) => '  ' + x[0] + ' = {' + x[1] + '}').join(',\n') + '\n}'; };
  const plain = (s) => s.replace(/\*/g, '');
  E.define({
    key: 'citations', title: 'Citations', noun: 'Source', icon: 'quote', group: G, desc: 'A reference library that formats APA and MLA citations and exports bibliographies.',
    views: ['list', 'table'], sort: 'authors', titleLabel: 'Title of the work',
    fields: [
      { k: 'kind', label: 'Type', type: 'select', def: 'Book', options: ['Book', 'Article', 'Website', 'Report', 'Thesis'] },
      { k: 'authors', label: 'Authors (Last, First; …)', type: 'text', full: true, list: true },
      { k: 'year', label: 'Year', type: 'text', list: true },
      { k: 'container', label: 'Journal or website', type: 'text' },
      { k: 'publisher', label: 'Publisher', type: 'text' },
      { k: 'volume', label: 'Volume', type: 'text' }, { k: 'issue', label: 'Issue', type: 'text' }, { k: 'pages', label: 'Pages', type: 'text' },
      { k: 'doi', label: 'DOI', type: 'text' }, { k: 'url', label: 'URL', type: 'url' },
      { k: 'status', label: 'Reading status', type: 'select', options: [['unread', 'To read', '#64748b'], ['reading', 'Reading', '#2f5bea'], ['read', 'Read', '#0f9d76']] },
      { k: 'notes', label: 'Notes and quotes', type: 'md', rows: 5 }
    ],
    detailTop: (box, it) => { box.innerHTML = '<div class="ra-cite"><div><span class="muted sm">APA</span><div class="rich">' + K.md.toHtml(apa(it)) + '</div></div><div><span class="muted sm">MLA</span><div class="rich">' + K.md.toHtml(mla(it)) + '</div></div></div>'; },
    onEdit: (box, it) => { const t = box.querySelector('.ra-cite'); if (t) { const r = t.querySelectorAll('.rich'); r[0].innerHTML = K.md.toHtml(apa(it)); r[1].innerHTML = K.md.toHtml(mla(it)); } },
    quick: () => [{ label: 'Copy APA', icon: 'copy', run: (x) => copy(plain(apa(x))) }, { label: 'Copy MLA', icon: 'copy', run: (x) => copy(plain(mla(x))) }],
    actions: (it) => [{ label: 'Copy BibTeX', icon: 'code', run: () => copy(bibtex(K.db.get('citations', it.id))) }],
    menu: (api) => {
      const sorted = () => api.items().slice().sort((a, b) => apa(a).localeCompare(apa(b)));
      return [{ label: 'Bibliography (APA) as Word', icon: 'download', run: () => K.exp.mdExport('Bibliography', '# References\n\n' + sorted().map((x) => apa(x)).join('\n\n'), 'docx') }, { label: 'Bibliography (APA) as PDF', icon: 'download', run: () => K.exp.mdExport('Bibliography', '# References\n\n' + sorted().map((x) => apa(x)).join('\n\n'), 'pdf') }, { label: 'Bibliography (MLA) as Word', icon: 'download', run: () => K.exp.mdExport('Works Cited', '# Works Cited\n\n' + api.items().slice().sort((a, b) => mla(a).localeCompare(mla(b))).map((x) => mla(x)).join('\n\n'), 'docx') }, { label: 'Export BibTeX (.bib)', icon: 'download', run: () => U.download('references.bib', api.items().map(bibtex).join('\n\n')) }];
    },
    commands: (api) => [{ title: 'Export bibliography (APA) as Word', icon: 'download', run: () => K.exp.mdExport('Bibliography', '# References\n\n' + api.items().map((x) => apa(x)).sort().join('\n\n'), 'docx') }],
    samples: () => [
      { title: 'Thinking, fast and slow', kind: 'Book', authors: 'Kahneman, Daniel', year: '2011', publisher: 'Farrar, Straus and Giroux', status: 'read' },
      { title: 'Attention is all you need', kind: 'Article', authors: 'Vaswani, Ashish; Shazeer, Noam; Parmar, Niki', year: '2017', container: 'Advances in Neural Information Processing Systems', volume: '30', pages: '5998–6008', status: 'reading' }
    ]
  });

  /* ---------- Flashcards ---------- */
  const isDue = (c) => !c.due || c.due <= U.today();
  const study = async (deck, api) => {
    const cards = (deck.cards || []).map((c, i) => [c, i]).filter(([c]) => c.front && isDue(c));
    if (!cards.length) return UI.toast('Nothing due. Come back tomorrow!');
    for (let i = cards.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [cards[i], cards[j]] = [cards[j], cards[i]]; }
    let k = 0, done = 0;
    await UI.modal({
      title: 'Study · ' + (deck.title || 'Deck'), wide: true,
      body: '<div class="ra-study"><div class="ra-sprog muted sm"></div><div class="ra-card-face front"></div><div class="ra-card-face back" hidden></div><div class="btn-row ra-sbtns"></div></div>',
      actions: [{ label: 'Done', value: true }],
      onOpen: (b, close) => {
        const show = () => {
          if (k >= cards.length) { b.querySelector('.ra-study').innerHTML = '<div class="empty"><p><b>Session complete.</b> ' + done + ' card' + (done === 1 ? '' : 's') + ' reviewed.</p></div>'; return; }
          const [c] = cards[k];
          b.querySelector('.ra-sprog').textContent = 'Card ' + (k + 1) + ' of ' + cards.length;
          b.querySelector('.front').innerHTML = K.md.toHtml(c.front);
          const back = b.querySelector('.back'); back.innerHTML = K.md.toHtml(c.back || ''); back.hidden = true;
          b.querySelector('.ra-sbtns').innerHTML = '<button class="btn primary" data-show>Show answer <kbd>Space</kbd></button>';
        };
        const grade = (g) => {
          const [c, idx] = cards[k];
          const ease = Math.max(1.3, (+c.ease || 2.5) + [-0.3, -0.15, 0, 0.15][g]);
          const reps = g === 0 ? 0 : (+c.reps || 0) + 1;
          const iv = g === 0 ? 0 : reps === 1 ? (g === 1 ? 1 : g === 3 ? 4 : 1) : reps === 2 ? (g === 1 ? 3 : 6) : Math.round((+c.int || 1) * ease * (g === 1 ? 0.8 : g === 3 ? 1.3 : 1));
          const all = U.clone(api.get(deck.id).cards || []);
          Object.assign(all[idx], { ease: +ease.toFixed(2), reps, int: iv, due: E.addDays(U.today(), iv) });
          api.update(deck.id, { cards: all }, 'Study');
          if (g === 0) cards.push(cards[k]); else done++;
          k++; show();
        };
        b.addEventListener('click', (e) => {
          if (e.target.closest('[data-show]')) { b.querySelector('.back').hidden = false; b.querySelector('.ra-sbtns').innerHTML = ['Again', 'Hard', 'Good', 'Easy'].map((l, i) => '<button class="btn' + (i === 2 ? ' primary' : '') + '" data-g="' + i + '">' + l + ' <kbd>' + (i + 1) + '</kbd></button>').join(''); }
          const g = e.target.closest('[data-g]'); if (g) grade(+g.dataset.g);
        });
        b.addEventListener('keydown', (e) => { if (e.key === ' ' && b.querySelector('[data-show]')) { e.preventDefault(); b.querySelector('[data-show]').click(); } else if (/^[1-4]$/.test(e.key) && b.querySelector('[data-g]')) grade(+e.key - 1); });
        b.tabIndex = 0; setTimeout(() => b.focus(), 30);
        show();
      }
    });
    K.shell.render();
  };
  E.define({
    key: 'flashcards', title: 'Flashcards', noun: 'Deck', icon: 'cards', group: G, desc: 'Flashcard decks with spaced-repetition study sessions.',
    views: ['gallery', 'list', 'table'], defaultView: 'gallery', sort: '-due',
    fields: [
      { k: 'subject', label: 'Subject', type: 'text', list: true },
      { k: 'n', label: 'Cards', type: 'number', dec: 0, calc: (it) => (it.cards || []).filter((c) => c.front).length, card: true },
      { k: 'due', label: 'Due today', type: 'number', dec: 0, calc: (it) => (it.cards || []).filter((c) => c.front && isDue(c)).length, card: true },
      { k: 'cards', label: 'Cards', type: 'lines', addLabel: 'Add card', cols: [{ k: 'front', label: 'Front (question)' }, { k: 'back', label: 'Back (answer)' }, { k: 'due', label: 'Next review', type: 'date', w: '140px' }] }
    ],
    quick: (it, api) => [{ label: 'Study', icon: 'play', primary: true, run: (x) => study(x, api) }],
    badge: (it) => { const n = (it.cards || []).filter((c) => c.front && isDue(c)).length; return n ? '<span class="ra-pill" style="--c:#2f5bea">' + n + ' due</span>' : ''; },
    summary: (l) => [[l.length, 'decks'], [E.sum(l, (x) => (x.cards || []).filter((c) => c.front).length), 'cards'], [E.sum(l, (x) => (x.cards || []).filter((c) => c.front && isDue(c)).length), 'due today']],
    samples: () => [{ title: 'Spanish basics', subject: 'Languages', cards: [{ front: 'Hello', back: 'Hola' }, { front: 'Thank you', back: 'Gracias' }, { front: 'Good morning', back: 'Buenos días' }, { front: 'See you later', back: 'Hasta luego' }] }, { title: 'Capital cities', subject: 'Geography', cards: [{ front: 'Australia', back: 'Canberra' }, { front: 'Canada', back: 'Ottawa' }, { front: 'Kenya', back: 'Nairobi' }] }]
  });

  /* ---------- Courses ---------- */
  const lessonPct = (it) => { const l = (it.lessons || []).filter((x) => x.t); return l.length ? (l.filter((x) => x.d).length / l.length) * 100 : 0; };
  E.define({
    key: 'courses', title: 'Courses', noun: 'Course', icon: 'school', group: G, desc: 'Track courses, lessons, deadlines and certificates.',
    board: 'status', date: 'target', views: ['list', 'board', 'table', 'calendar'],
    fields: [
      { k: 'provider', label: 'Provider', type: 'text', list: true },
      { k: 'status', label: 'Status', type: 'select', def: 'planned', options: [['planned', 'Planned', '#64748b'], ['active', 'In progress', '#2f5bea'], ['done', 'Completed', '#0f9d76'], ['dropped', 'Dropped', '#94a3b8']] },
      { k: 'progress', label: 'Progress', type: 'progress', calc: lessonPct },
      { k: 'start', label: 'Started', type: 'date' },
      { k: 'target', label: 'Finish by', type: 'date', due: 7 },
      { k: 'hours', label: 'Hours spent', type: 'number', sum: true },
      { k: 'cost', label: 'Cost', type: 'money', sum: true },
      { k: 'url', label: 'Course link', type: 'url' },
      { k: 'cert', label: 'Certificate earned', type: 'check' },
      { k: 'lessons', label: 'Lessons', type: 'checklist', def: [] },
      { k: 'notes', label: 'Notes', type: 'md', rows: 5 }
    ],
    cardExtra: (it) => E.bar(lessonPct(it)),
    samples: () => [{ title: 'Intro to data analysis', provider: 'Open University', status: 'active', start: d(-14), target: d(30), hours: 6, lessons: [{ t: 'Spreadsheets refresher', d: true }, { t: 'Descriptive statistics', d: true }, { t: 'Charts that work', d: false }, { t: 'Final project', d: false }] }]
  });
})();
