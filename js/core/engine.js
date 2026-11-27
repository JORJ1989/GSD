/* Record engine: builds full apps from a declarative definition.
   Each app gets its own collection (stored, backed up, searched and linked like the built-in apps),
   list / table / board / calendar / gallery / timeline / chart views, a detail editor with typed fields,
   filters, sorting, totals, CSV import, XLSX / PDF / CSV / DOCX export and palette commands. */
(function () {
  'use strict';
  const U = K.util, UI = K.ui, esc = U.esc;
  const E = (K.rec = { defs: {} });

  /* ---------- helpers ---------- */
  const cur = () => (K.pref && K.pref('sheetsCurrency')) || '$';
  E.money = (v) => (v === '' || v == null || isNaN(+v) ? '' : (+v < 0 ? '−' : '') + cur() + Math.abs(+v).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
  E.num = (v, d = 2) => (v === '' || v == null || isNaN(+v) ? '' : (+v).toLocaleString(undefined, { maximumFractionDigits: d }));
  E.days = (a, b) => Math.round((U.parseYmd(b) - U.parseYmd(a)) / 864e5);
  E.addDays = (s, n) => U.ymd(U.addDays(U.parseYmd(s), n));
  E.sum = (arr, fn) => arr.reduce((s, x) => s + (+fn(x) || 0), 0);
  E.opts = (f) => (f.options || []).map((o, i) => (Array.isArray(o) ? { v: o[0], l: o[1] || o[0], c: o[2] || U.colorList[i % U.colorList.length] } : { v: o, l: o, c: U.colorList[i % U.colorList.length] }));
  E.opt = (f, v) => E.opts(f).find((o) => String(o.v) === String(v));
  E.stars = (n) => '<span class="ra-stars">' + [1, 2, 3, 4, 5].map((i) => '<i class="' + (i <= n ? 'on' : '') + '">★</i>').join('') + '</span>';
  E.bar = (pct, color) => '<span class="ra-prog"><i style="width:' + U.clamp(Math.round(pct || 0), 0, 100) + '%' + (color ? ';background:' + color : '') + '"></i></span>';
  const NOEDIT = ['calc'];
  const BIG = ['md', 'code', 'lines', 'checklist', 'longtext'];
  const val = (f, it) => (f.calc ? f.calc(it) : it[f.k]);

  /* plain-text rendering (exports, search, subtitles) */
  E.text = (f, it) => {
    const v = val(f, it);
    if (v == null || v === '') return '';
    const t = f.ftype || f.type;
    if (t === 'money') return E.money(v);
    if (t === 'percent') return E.num(v, 1) + '%';
    if (t === 'progress') return Math.round(v) + '%';
    if (t === 'number') return E.num(v, f.dec != null ? f.dec : 2) + (f.unit ? ' ' + f.unit : '');
    if (t === 'date') return U.fmtDay(v);
    if (t === 'check') return v ? 'Yes' : 'No';
    if (t === 'rating') return '★'.repeat(+v || 0);
    if (t === 'select') { const o = E.opt(f, v); return o ? o.l : String(v); }
    if (t === 'multi') return (v || []).map((x) => { const o = E.opt(f, x); return o ? o.l : x; }).join(', ');
    if (t === 'ref') { const r = K.db.get(f.col, v); return r ? K.types[f.col].title(r) : ''; }
    if (t === 'checklist') return (v || []).map((c) => (c.d ? '[x] ' : '[ ] ') + c.t).join('\n');
    if (t === 'lines') return (v || []).map((r) => f.cols.map((c) => r[c.k]).filter((x) => x !== '' && x != null).join(' · ')).join('\n');
    if (t === 'duration') return E.dur(v);
    return String(v);
  };
  E.dur = (min) => { min = Math.round(+min || 0); const h = Math.floor(min / 60), m = min % 60; return h ? h + 'h ' + (m ? m + 'm' : '') : m + 'm'; };
  /* rich display */
  E.html = (f, it) => {
    const v = val(f, it);
    const t = f.ftype || f.type;
    if (v == null || v === '' || (Array.isArray(v) && !v.length)) return '<span class="muted">—</span>';
    if (t === 'select') { const o = E.opt(f, v); return '<span class="ra-pill" style="--c:' + (o ? o.c : 'var(--text-3)') + '">' + esc(o ? o.l : v) + '</span>'; }
    if (t === 'multi') return (v || []).map((x) => { const o = E.opt(f, x); return '<span class="ra-pill" style="--c:' + (o ? o.c : 'var(--text-3)') + '">' + esc(o ? o.l : x) + '</span>'; }).join(' ');
    if (t === 'rating') return E.stars(+v);
    if (t === 'progress') return E.bar(v) + ' <span class="sm">' + Math.round(v) + '%</span>';
    if (t === 'color') return '<span class="dot" style="background:' + esc(v) + '"></span> ' + esc(v);
    if (t === 'url') return '<a href="' + esc(/^[a-z]+:/i.test(v) ? v : 'https://' + v) + '" target="_blank" rel="noopener noreferrer">' + esc(v) + '</a>';
    if (t === 'email') return '<a href="mailto:' + esc(v) + '">' + esc(v) + '</a>';
    if (t === 'ref') { const r = K.db.get(f.col, v); return r ? '<a href="' + K.types[f.col].href(v) + '">' + esc(K.types[f.col].title(r) || 'Untitled') + '</a>' : '<span class="muted">—</span>'; }
    if (t === 'date' && f.due) { const d = E.days(U.today(), v); return '<span class="' + (d < 0 ? 'ra-over' : d <= (f.due === true ? 7 : f.due) ? 'ra-soon' : '') + '">' + esc(U.fmtDay(v)) + '</span>'; }
    if (t === 'check') return v ? '✓' : '';
    return esc(E.text(f, it));
  };

  /* ---------- field inputs ---------- */
  const inputHtml = (f, it) => {
    const v = it[f.k];
    const id = 'rf_' + f.k;
    const lab = '<span>' + esc(f.label) + (f.help ? ' <em class="muted sm">' + esc(f.help) + '</em>' : '') + '</span>';
    const t = f.type;
    if (f.calc) return '<div class="field"><span>' + esc(f.label) + '</span><div class="ra-calc" data-calc="' + f.k + '">' + E.html(f, it) + '</div></div>';
    if (t === 'select') return '<label class="field" for="' + id + '">' + lab + '<select class="inp" id="' + id + '" data-k="' + f.k + '"><option value="">—</option>' + E.opts(f).map((o) => '<option value="' + esc(o.v) + '"' + (String(o.v) === String(v) ? ' selected' : '') + '>' + esc(o.l) + '</option>').join('') + '</select></label>';
    if (t === 'ref') return '<label class="field" for="' + id + '">' + lab + '<div class="ra-ref"><select class="inp" id="' + id + '" data-k="' + f.k + '"><option value="">—</option>' + K.db.all(f.col).sort((a, b) => (K.types[f.col].title(a) || '').localeCompare(K.types[f.col].title(b) || '')).filter((x) => x.id !== it.id).map((x) => '<option value="' + x.id + '"' + (x.id === v ? ' selected' : '') + '>' + esc(K.types[f.col].title(x) || 'Untitled') + '</option>').join('') + '</select>' + (v && K.db.get(f.col, v) ? '<a class="icon-btn sm" href="' + K.types[f.col].href(v) + '" title="Open">' + K.icon('external') + '</a>' : '') + '</div></label>';
    if (t === 'multi') return '<div class="field">' + lab + '<div class="ra-multi" data-k="' + f.k + '">' + E.opts(f).map((o) => '<button type="button" class="ra-pill' + ((v || []).includes(o.v) ? ' on' : '') + '" style="--c:' + o.c + '" data-v="' + esc(o.v) + '">' + esc(o.l) + '</button>').join('') + '</div></div>';
    if (t === 'rating') return '<div class="field">' + lab + '<div class="ra-rate" data-k="' + f.k + '">' + [1, 2, 3, 4, 5].map((i) => '<button type="button" data-v="' + i + '" class="' + (i <= (+v || 0) ? 'on' : '') + '" title="' + i + '">★</button>').join('') + '</div></div>';
    if (t === 'check') return '<label class="field ra-chk"><input type="checkbox" data-k="' + f.k + '"' + (v ? ' checked' : '') + '><span>' + esc(f.label) + '</span></label>';
    if (t === 'progress') return '<label class="field" for="' + id + '">' + lab + '<div class="ra-range"><input type="range" min="0" max="100" step="5" id="' + id + '" data-k="' + f.k + '" value="' + (+v || 0) + '"><b>' + (+v || 0) + '%</b></div></label>';
    if (t === 'md' || t === 'longtext') return '<div class="field full ra-md" data-mdf="' + f.k + '">' + lab.replace('</span>', '') + ' <span class="seg sm ra-mdseg"><button type="button" data-mdm="w" class="on">Write</button><button type="button" data-mdm="p">Preview</button></span></span><textarea class="inp" rows="' + (f.rows || 6) + '" data-k="' + f.k + '" placeholder="' + esc(f.placeholder || (t === 'md' ? 'Markdown supported' : '')) + '">' + esc(v || '') + '</textarea><div class="rich ra-prev" hidden></div></div>';
    if (t === 'code') return '<div class="field full">' + lab + '<textarea class="inp ra-code" rows="' + (f.rows || 12) + '" spellcheck="false" data-k="' + f.k + '">' + esc(v || '') + '</textarea></div>';
    if (t === 'checklist') return '<div class="field full">' + lab + '<div class="ra-cl" data-cl="' + f.k + '"></div></div>';
    if (t === 'lines') return '<div class="field full">' + lab + '<div class="ra-lines" data-ln="' + f.k + '"></div></div>';
    const typ = { number: 'number', money: 'number', percent: 'number', duration: 'number', date: 'date', time: 'time', color: 'color', url: 'url', email: 'email', phone: 'tel' }[t] || 'text';
    const link = v && t === 'url' ? '<a class="icon-btn sm" target="_blank" rel="noopener noreferrer" href="' + esc(/^[a-z]+:/i.test(v) ? v : 'https://' + v) + '" title="Open link">' + K.icon('external') + '</a>' : v && t === 'email' ? '<a class="icon-btn sm" href="mailto:' + esc(v) + '" title="Email">' + K.icon('mail') + '</a>' : v && t === 'phone' ? '<a class="icon-btn sm" href="tel:' + esc(String(v).replace(/[^\d+]/g, '')) + '" title="Call">' + K.icon('phone') + '</a>' : '';
    const inp = '<input class="inp" id="' + id + '" type="' + typ + '" data-k="' + f.k + '" value="' + esc(v == null ? '' : v) + '"' + (typ === 'number' ? ' step="' + (f.step || 'any') + '"' + (f.min != null ? ' min="' + f.min + '"' : '') + (f.max != null ? ' max="' + f.max + '"' : '') : '') + (f.placeholder ? ' placeholder="' + esc(f.placeholder) + '"' : '') + '>';
    return '<label class="field' + (f.full ? ' full' : '') + '" for="' + id + '">' + lab + (link ? '<div class="ra-ref">' + inp + link + '</div>' : inp) + '</label>';
  };
  const readInput = (f, el) => {
    const t = f.type;
    if (t === 'check') return el.checked;
    if (['number', 'money', 'percent', 'duration', 'progress'].includes(t)) return el.value === '' ? '' : +el.value;
    return el.value;
  };

  /* checklist and line-item editors */
  function checklistEditor(box, f, it, save) {
    let items = U.clone(it[f.k] || []);
    const draw = () => {
      const done = items.filter((c) => c.d).length;
      box.innerHTML = (items.length ? '<div class="ra-clhead">' + E.bar(items.length ? (done / items.length) * 100 : 0) + '<span class="sm muted">' + done + ' / ' + items.length + '</span>' + (done ? '<button type="button" class="link-btn sm" data-clclear>Clear done</button>' : '') + '</div>' : '') +
        items.map((c, i) => '<div class="ra-clrow' + (c.d ? ' done' : '') + '" data-i="' + i + '"><input type="checkbox"' + (c.d ? ' checked' : '') + ' aria-label="Done"><input class="inp sm" value="' + esc(c.t) + '" aria-label="Item"><button type="button" class="icon-btn sm" data-del title="Remove">' + K.icon('close') + '</button></div>').join('') +
        '<input class="inp sm ra-cladd" placeholder="Add item and press Enter">';
    };
    const commit = () => save(U.clone(items));
    box.addEventListener('change', (e) => {
      const row = e.target.closest('.ra-clrow'); if (!row) return;
      const i = +row.dataset.i;
      if (e.target.type === 'checkbox') { items[i].d = e.target.checked; commit(); draw(); } else { items[i].t = e.target.value; commit(); }
    });
    box.addEventListener('click', (e) => {
      if (e.target.closest('[data-del]')) { items.splice(+e.target.closest('.ra-clrow').dataset.i, 1); commit(); draw(); }
      if (e.target.closest('[data-clclear]')) { items = items.filter((c) => !c.d); commit(); draw(); }
    });
    box.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && e.target.classList.contains('ra-cladd') && e.target.value.trim()) {
        e.preventDefault();
        e.target.value.split(/\n|;/).map((s) => s.trim()).filter(Boolean).forEach((t) => items.push({ t, d: false }));
        commit(); draw(); box.querySelector('.ra-cladd').focus();
      }
    });
    draw();
  }
  function linesEditor(box, f, it, save) {
    let rows = U.clone(it[f.k] || []);
    const cell = (c, r, i) => {
      const v = r[c.k] == null ? '' : r[c.k];
      if (c.calc) return '<td class="num" data-lc="' + c.k + '">' + esc(c.type === 'money' ? E.money(c.calc(r)) : E.num(c.calc(r))) + '</td>';
      if (c.type === 'select') return '<td><select class="inp sm" data-c="' + c.k + '">' + ['<option value=""></option>'].concat((c.options || []).map((o) => '<option' + (o === v ? ' selected' : '') + '>' + esc(o) + '</option>')).join('') + '</select></td>';
      if (c.type === 'check') return '<td><input type="checkbox" data-c="' + c.k + '"' + (v ? ' checked' : '') + '></td>';
      const typ = { number: 'number', money: 'number', date: 'date', time: 'time', color: 'color' }[c.type] || 'text';
      return '<td><input class="inp sm' + (typ === 'number' ? ' num' : '') + '" type="' + typ + '"' + (typ === 'number' ? ' step="any"' : '') + ' data-c="' + c.k + '" value="' + esc(v) + '" aria-label="' + esc(c.label) + '"></td>';
    };
    const draw = () => {
      box.innerHTML = '<div class="ra-lwrap"><table class="ra-ltable"><thead><tr>' + f.cols.map((c) => '<th' + (c.w ? ' style="width:' + c.w + '"' : '') + '>' + esc(c.label) + '</th>').join('') + '<th style="width:30px"></th></tr></thead><tbody>' +
        rows.map((r, i) => '<tr data-i="' + i + '">' + f.cols.map((c) => cell(c, r, i)).join('') + '<td><button type="button" class="icon-btn sm" data-del title="Remove row">' + K.icon('close') + '</button></td></tr>').join('') +
        '</tbody></table></div><div class="ra-lfoot"><button type="button" class="btn sm" data-add>' + K.icon('plus') + (f.addLabel || 'Add row') + '</button><span class="ra-ltot" data-lt></span></div>';
      tot();
    };
    const tot = () => { const t = box.querySelector('[data-lt]'); if (t && f.total) t.innerHTML = f.total(rows, K.db.get(it._col, it.id) || it); };
    const commit = () => { save(U.clone(rows)); tot(); };
    box.addEventListener('input', (e) => {
      const tr = e.target.closest('tr[data-i]'); if (!tr || !e.target.dataset.c) return;
      const c = f.cols.find((x) => x.k === e.target.dataset.c);
      const r = rows[+tr.dataset.i];
      r[c.k] = c.type === 'check' ? e.target.checked : ['number', 'money'].includes(c.type) ? (e.target.value === '' ? '' : +e.target.value) : e.target.value;
      f.cols.filter((x) => x.calc).forEach((x) => { const td = tr.querySelector('[data-lc="' + x.k + '"]'); if (td) td.textContent = x.type === 'money' ? E.money(x.calc(r)) : E.num(x.calc(r)); });
      commit();
    });
    box.addEventListener('change', (e) => { if (e.target.type === 'checkbox' || e.target.tagName === 'SELECT') e.target.dispatchEvent(new Event('input', { bubbles: true })); });
    box.addEventListener('click', (e) => {
      if (e.target.closest('[data-add]')) { const r = {}; f.cols.forEach((c) => { if (!c.calc) r[c.k] = typeof c.def === 'function' ? c.def(rows) : c.def != null ? c.def : ''; }); rows.push(r); commit(); draw(); const last = box.querySelector('tbody tr:last-child input, tbody tr:last-child select'); if (last) last.focus(); }
      if (e.target.closest('[data-del]')) { rows.splice(+e.target.closest('tr').dataset.i, 1); commit(); draw(); }
    });
    draw();
  }

  /* ---------- markdown / table export of items ---------- */
  E.itemMd = (def, it) => {
    const simple = def.fields.filter((f) => !BIG.includes(f.type) && val(f, it) !== '' && val(f, it) != null && !(Array.isArray(val(f, it)) && !val(f, it).length));
    let md = '# ' + (it.title || 'Untitled') + '\n\n';
    if (simple.length) md += '| Field | Value |\n| --- | --- |\n' + simple.map((f) => '| ' + f.label + ' | ' + E.text(f, it).replace(/\|/g, '/').replace(/\n/g, ' ') + ' |').join('\n') + '\n\n';
    def.fields.filter((f) => BIG.includes(f.type) && it[f.k] && (!Array.isArray(it[f.k]) || it[f.k].length)).forEach((f) => {
      md += '## ' + f.label + '\n\n';
      if (f.type === 'checklist') md += it[f.k].map((c) => '- [' + (c.d ? 'x' : ' ') + '] ' + c.t).join('\n') + '\n\n';
      else if (f.type === 'lines') md += '| ' + f.cols.map((c) => c.label).join(' | ') + ' |\n|' + f.cols.map(() => ' --- |').join('') + '\n' + it[f.k].map((r) => '| ' + f.cols.map((c) => { const v = c.calc ? c.calc(r) : r[c.k]; return String(c.type === 'money' ? E.money(v) : c.type === 'check' ? (v ? '✓' : '') : v == null ? '' : v).replace(/\|/g, '/'); }).join(' | ') + ' |').join('\n') + (f.total ? '\n\n' + U.stripHtml(f.total(it[f.k], it)) : '') + '\n\n';
      else if (f.type === 'code') md += '```\n' + it[f.k] + '\n```\n\n';
      else md += it[f.k] + '\n\n';
    });
    if ((it.tags || []).length) md += 'Tags: ' + it.tags.map((t) => '#' + t).join(' ') + '\n';
    return md;
  };
  E.tableCols = (def) => def.fields.filter((f) => f.table !== false && !BIG.includes(f.type));
  E.rows = (def, items) => [[def.titleLabel || 'Title'].concat(E.tableCols(def).map((f) => f.label), ['Tags'])].concat(items.map((it) => [it.title || ''].concat(E.tableCols(def).map((f) => { const v = val(f, it); const t = f.ftype || f.type; return ['number', 'money', 'percent', 'duration', 'progress', 'rating'].includes(t) && v !== '' && v != null && !isNaN(+v) ? +v : E.text(f, it); }), [(it.tags || []).join(' ')])));

  /* ---------- charts (SVG) ---------- */
  E.lineChart = (series, { h = 220, money: isMoney } = {}) => {
    const pts = series.flatMap((s) => s.points);
    if (!pts.length) return '<div class="empty sm">Not enough data to chart yet</div>';
    const W = 720, H = h, L = 54, R = 12, T = 12, B = 28;
    const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
    let x0 = Math.min(...xs), x1 = Math.max(...xs); if (x0 === x1) { x0 -= 864e5; x1 += 864e5; }
    let y0 = Math.min(0, ...ys), y1 = Math.max(...ys); if (y0 === y1) y1 = y0 + 1;
    const X = (x) => L + ((x - x0) / (x1 - x0)) * (W - L - R), Y = (y) => T + (1 - (y - y0) / (y1 - y0)) * (H - T - B);
    const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => y0 + t * (y1 - y0));
    const fy = (v) => (isMoney ? E.money(v).replace(/\.\d+$/, '') : E.num(v, 1));
    let svg = '<svg viewBox="0 0 ' + W + ' ' + H + '" class="ra-chart" role="img">';
    ticks.forEach((v) => { svg += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + Y(v) + '" y2="' + Y(v) + '" class="g"/><text x="' + (L - 6) + '" y="' + (Y(v) + 4) + '" text-anchor="end">' + esc(fy(v)) + '</text>'; });
    [x0, (x0 + x1) / 2, x1].forEach((x, i) => { svg += '<text x="' + X(x) + '" y="' + (H - 8) + '" text-anchor="' + ['start', 'middle', 'end'][i] + '">' + esc(U.fmtDay(U.ymd(new Date(x)))) + '</text>'; });
    series.forEach((s, i) => {
      const c = s.color || U.colorList[i % U.colorList.length];
      const p = s.points.slice().sort((a, b) => a[0] - b[0]);
      svg += '<polyline fill="none" stroke="' + c + '" stroke-width="2" points="' + p.map((q) => X(q[0]).toFixed(1) + ',' + Y(q[1]).toFixed(1)).join(' ') + '"/>' + p.map((q) => '<circle cx="' + X(q[0]).toFixed(1) + '" cy="' + Y(q[1]).toFixed(1) + '" r="3" fill="' + c + '"><title>' + esc(s.name + ': ' + fy(q[1]) + ' · ' + U.fmtDay(U.ymd(new Date(q[0])))) + '</title></circle>').join('');
    });
    svg += '</svg>';
    const legend = series.length > 1 ? '<div class="ra-legend">' + series.map((s, i) => '<span><i style="background:' + (s.color || U.colorList[i % U.colorList.length]) + '"></i>' + esc(s.name) + '</span>').join('') + '</div>' : '';
    return svg + legend;
  };
  E.barChart = (bars, { money: isMoney, max } = {}) => {
    if (!bars.length) return '<div class="empty sm">Nothing to chart yet</div>';
    const m = max || Math.max(1, ...bars.map((b) => Math.abs(b.v)), ...bars.map((b) => b.target || 0));
    return '<div class="ra-bars">' + bars.map((b, i) => '<div class="ra-barrow"><span class="l" title="' + esc(b.l) + '">' + esc(b.l) + '</span><span class="t"><i style="width:' + Math.max(0.5, (Math.abs(b.v) / m) * 100) + '%;background:' + (b.c || U.colorList[i % U.colorList.length]) + '"></i>' + (b.target ? '<em style="left:' + Math.min(100, (b.target / m) * 100) + '%" title="Target"></em>' : '') + '</span><span class="v">' + esc(isMoney ? E.money(b.v) : E.num(b.v)) + (b.target ? ' <span class="muted">/ ' + esc(isMoney ? E.money(b.target) : E.num(b.target)) + '</span>' : '') + '</span></div>').join('') + '</div>';
  };

  /* ---------- the app factory ---------- */
  E.define = (def) => {
    const col = (def.col = def.col || def.key);
    const plural = def.plural || (/[^aeiou]y$/i.test(def.noun) ? def.noun.slice(0, -1) + 'ies' : /(s|x|ch|sh)$/i.test(def.noun) ? def.noun + 'es' : def.noun + 's');
    def.plural = plural;
    E.defs[def.key] = def;
    K.db.addCol(col);
    def.fields = def.fields || [];
    def.fields.forEach((f) => { if (f.calc && !f.ftype) f.ftype = f.type || 'text'; });
    const F = (k) => def.fields.find((f) => f.k === k);
    const boardF = def.board && F(def.board);
    const dateF = def.date && F(def.date);
    const textOf = (it) => def.fields.filter((f) => !f.calc && ['text', 'md', 'longtext', 'code', 'email', 'phone', 'url', 'select', 'multi', 'checklist', 'lines', 'ref'].includes(f.type)).map((f) => E.text(f, it)).join(' ');
    K.type(col, { label: def.noun, icon: def.icon, app: def.key, title: (it) => it.title, text: (it) => (def.text ? def.text(it) + ' ' : '') + textOf(it) });

    const viewsAll = { list: ['List', 'list'], table: ['Table', 'table'], board: ['Board', 'board'], calendar: ['Calendar', 'calendar'], gallery: ['Gallery', 'grid'], timeline: ['Timeline', 'chart'], chart: ['Chart', 'chart'] };
    const views = def.views || ['list', 'table'].concat(def.board ? ['board'] : [], def.date ? ['calendar'] : [], def.chart ? ['chart'] : []);
    const lsKey = 'gsd-view-' + def.key;
    const st = { q: '', f: {}, tag: '', sort: def.sort || '-updated', month: null, editId: null, editAt: 0, group: '', sel: new Set(), kb: -1 };
    try { st.group = localStorage.getItem(lsKey + '-group') || ''; } catch (e) { /* ignore */ }
    try { st.view = localStorage.getItem(lsKey) || def.defaultView || views[0]; } catch (e) { st.view = views[0]; }
    if (!views.includes(st.view) && !(def.custom || {})[st.view]) st.view = def.defaultView || views[0];

    const api = {
      def, col, st,
      all: () => K.db.all(col),
      get: (id) => K.db.get(col, id),
      update: (id, patch, label) => { st.editId = id; st.editAt = Date.now(); return K.db.update(col, id, patch, { coalesce: true, label: label || 'Edit ' + def.noun.toLowerCase() }); },
      create: (patch = {}, open = true) => {
        const base = { title: '' };
        def.fields.forEach((f) => { if (f.calc) return; const d = typeof f.def === 'function' ? f.def() : f.def; if (d !== undefined) base[f.k] = U.clone(d); });
        const it = K.db.create(col, Object.assign(base, def.init ? def.init() : {}, patch), { label: 'New ' + def.noun.toLowerCase() });
        if (open) { st.focusTitle = !patch.title; location.hash = '#/' + def.key + '/' + it.id; }
        return it;
      },
      open: (id) => { location.hash = '#/' + def.key + '/' + id; },
      render: () => K.shell.render(),
      F
    };
    def.api = api;

    const sorters = () => {
      const out = [['-updated', 'Recently edited'], ['-created', 'Newest'], ['title', 'Title A–Z']];
      def.fields.filter((f) => ['date', 'number', 'money', 'percent', 'rating', 'select', 'progress', 'duration'].includes(f.ftype || f.type)).forEach((f) => { out.push([f.k, f.label + ' ↑'], ['-' + f.k, f.label + ' ↓']); });
      return out;
    };
    const filterFields = () => (def.filters || def.fields.filter((f) => f.type === 'select' && !f.calc).map((f) => f.k)).map(F).filter(Boolean);
    const items = () => {
      let a = K.db.all(col);
      if (def.hide) a = a.filter((it) => !def.hide(it));
      filterFields().forEach((f) => { const v = st.f[f.k]; if (v) a = a.filter((it) => String(it[f.k] || '') === (v === '__none' ? '' : v)); });
      if (st.tag) a = a.filter((it) => (it.tags || []).includes(st.tag));
      if (st.q) a = a.filter((it) => U.fuzzy(st.q, (it.title || '') + ' ' + (it.tags || []).join(' ') + ' ' + K.types[col].text(it)));
      const desc = st.sort[0] === '-', k = st.sort.replace(/^-/, '');
      const f = F(k);
      const key = (it) => { let v = k === 'title' ? (it.title || '').toLowerCase() : f ? val(f, it) : it[k]; if (f && f.type === 'select') { const i = E.opts(f).findIndex((o) => o.v === v); v = i < 0 ? 999 : i; } return v; };
      a.sort((x, y) => { const p = key(x), q = key(y); const e1 = p === '' || p == null, e2 = q === '' || q == null; if (e1 !== e2) return e1 ? 1 : -1; return (p < q ? -1 : p > q ? 1 : 0) * (desc ? -1 : 1); });
      return a;
    };
    api.items = items;

    /* ---- shared upgrades: grouping, saved views, templates, bulk edit, inline edit ---- */
    const groupFields = () => def.fields.filter((f) => ['select', 'check', 'ref', 'date', 'rating'].includes(f.ftype || f.type) && !(f.calc && (f.ftype || f.type) === 'ref'));
    const groupKey = (f, it) => { const v = val(f, it); const t = f.ftype || f.type; if (t === 'date') return v ? String(v).slice(0, 7) : ''; if (t === 'check') return v ? 'yes' : 'no'; return v == null ? '' : String(v); };
    const groupLabel = (f, k) => { const t = f.ftype || f.type; if (k === '') return 'No ' + f.label.toLowerCase(); if (t === 'date') { const [y, m] = k.split('-'); return U.MONTHS[+m - 1] + ' ' + y; } if (t === 'check') return (k === 'yes' ? '✓ ' : '✗ ') + f.label; if (t === 'select') { const o = E.opt(f, k); return o ? o.l : k; } if (t === 'rating') return '★'.repeat(+k || 0) || 'Unrated'; if (t === 'ref') return E.text(f, { [f.k]: k }) || 'Unknown'; return k; };
    const groupsOf = (list) => { const f = st.group && F(st.group); if (!f) return null; const m = new Map(); list.forEach((it) => { const k = groupKey(f, it); if (!m.has(k)) m.set(k, []); m.get(k).push(it); }); const t = f.ftype || f.type; const order = t === 'select' ? E.opts(f).map((o) => String(o.v)) : null; return Array.from(m.entries()).sort((a, b) => { if (a[0] === '' || b[0] === '') return a[0] === '' ? 1 : -1; if (order) return order.indexOf(a[0]) - order.indexOf(b[0]); return a[0] < b[0] ? (t === 'date' || t === 'rating' ? 1 : -1) : (t === 'date' || t === 'rating' ? -1 : 1); }).map(([k, its]) => ({ k, label: groupLabel(f, k), items: its })); };
    api.groupsOf = groupsOf;
    const setGroup = (g) => { st.group = g; try { localStorage.setItem(lsKey + '-group', g); } catch (e) { /* ignore */ } };
    const savedViews = () => ((K.db.settings.recViews || {})[def.key] || []);
    const saveViews = (l) => { const all = Object.assign({}, K.db.settings.recViews || {}); all[def.key] = l; K.db.setSetting('recViews', all); };
    const viewsMenu = (btn) => UI.menu(btn, savedViews().map((v) => ({ label: v.name, icon: 'bookmarks', run: () => { Object.assign(st, { view: v.view, q: v.q || '', f: U.clone(v.f || {}), tag: v.tag || '', sort: v.sort || st.sort }); setGroup(v.group || ''); try { localStorage.setItem(lsKey, st.view); } catch (e) { /* ignore */ } location.hash = '#/' + def.key; K.shell.render(); UI.toast('View: ' + v.name, { ms: 1200 }); } })).concat(savedViews().length ? ['-'] : [], [
      { label: 'Save current view…', icon: 'plus', run: async () => { const n = await UI.prompt('Name this view', '', { title: 'Save view', ok: 'Save' }); if (!n) return; saveViews(savedViews().filter((v) => v.name !== n).concat({ name: n, view: st.view, q: st.q, f: U.clone(st.f), tag: st.tag, sort: st.sort, group: st.group })); UI.toast('Saved view “' + n + '”'); K.shell.render(); } },
      ...(savedViews().length ? [{ label: 'Delete a saved view…', icon: 'trash', run: async () => { const v = await UI.form({ title: 'Delete saved view', ok: 'Delete', fields: [{ name: 'n', label: 'View', type: 'select', options: savedViews().map((x) => x.name) }] }); if (v) { saveViews(savedViews().filter((x) => x.name !== v.n)); K.shell.render(); } } }] : [])
    ]));
    const userTemplates = () => ((K.db.settings.recTemplates || {})[def.key] || []);
    const allTemplates = () => (def.templates || []).map((t) => Object.assign({ builtIn: true }, t)).concat(userTemplates());
    api.templates = allTemplates;
    const STRIP = ['id', 'created', 'updated', 'pinned', 'folderId', 'deleted', '_sample'];
    const saveTemplate = async (it) => { const n = await UI.prompt('Template name', it.title || def.noun, { title: 'Save as template', ok: 'Save' }); if (!n) return; const data = U.clone(it); STRIP.forEach((k) => delete data[k]); const all = Object.assign({}, K.db.settings.recTemplates || {}); all[def.key] = userTemplates().filter((t) => t.name !== n).concat({ name: n, data }); K.db.setSetting('recTemplates', all); UI.toast('Template “' + n + '” saved'); };
    const fromTemplate = async (name) => {
      const ts = allTemplates(); if (!ts.length) return UI.toast('No templates yet. Open an item and choose ⋯ → Save as template.');
      let t = name ? ts.find((x) => x.name === name) : null;
      if (!t) { const v = await UI.form({ title: 'New ' + def.noun.toLowerCase() + ' from template', ok: 'Create', fields: [{ name: 't', label: 'Template', type: 'select', options: ts.map((x) => ({ value: x.name, label: x.name + (x.builtIn ? '' : ' (yours)') })) }] }); if (!v) return; t = ts.find((x) => x.name === v.t); }
      if (!t) return; const data = U.clone(typeof t.data === 'function' ? t.data() : t.data); return api.create(data, true);
    };
    api.fromTemplate = fromTemplate;
    const delTemplate = async () => { const u = userTemplates(); if (!u.length) return UI.toast('You have no saved templates'); const v = await UI.form({ title: 'Delete template', ok: 'Delete', fields: [{ name: 't', label: 'Template', type: 'select', options: u.map((x) => x.name) }] }); if (!v) return; const all = Object.assign({}, K.db.settings.recTemplates || {}); all[def.key] = u.filter((x) => x.name !== v.t); K.db.setSetting('recTemplates', all); };
    const editable = (f) => !f.calc && ['text', 'number', 'money', 'percent', 'duration', 'progress', 'date', 'time', 'select', 'email', 'phone', 'url', 'check', 'rating'].includes(f.type);
    const bulkSet = async (f) => {
      const ids = Array.from(st.sel); if (!ids.length) return;
      let v;
      if (f.type === 'check') { const r = await UI.form({ title: 'Set ' + f.label + ' on ' + ids.length + ' items', ok: 'Apply', fields: [{ name: 'v', label: f.label, type: 'checkbox', value: true }] }); if (!r) return; v = r.v; }
      else if (f.type === 'select') { const r = await UI.form({ title: 'Set ' + f.label + ' on ' + ids.length + ' items', ok: 'Apply', fields: [{ name: 'v', label: f.label, type: 'select', options: [{ value: '', label: '(empty)' }].concat(E.opts(f).map((o) => ({ value: o.v, label: o.l }))) }] }); if (!r) return; v = r.v; }
      else { const r = await UI.form({ title: 'Set ' + f.label + ' on ' + ids.length + ' items', ok: 'Apply', fields: [{ name: 'v', label: f.label, type: { number: 'number', money: 'number', percent: 'number', duration: 'number', progress: 'number', rating: 'number', date: 'date', time: 'time' }[f.type] || 'text', step: 'any' }] }); if (!r) return; v = r.v; }
      K.db.batch('Set ' + f.label.toLowerCase(), () => ids.forEach((id) => K.db.update(col, id, { [f.k]: v })));
      UI.toast(f.label + ' set on ' + ids.length + ' ' + (ids.length === 1 ? def.noun.toLowerCase() : plural.toLowerCase()));
    };
    const bulkMenu = (btn) => UI.menu(btn, def.fields.filter(editable).filter((f) => !['text', 'email', 'phone', 'url'].includes(f.type) || f.list).map((f) => ({ label: 'Set ' + f.label + '…', icon: 'edit', run: () => bulkSet(f) })));
    const bulkBar = () => '<div class="ra-bulk"><b>' + st.sel.size + ' selected</b><button class="btn sm" data-bset>' + K.icon('edit') + 'Set field</button><button class="btn sm" data-btag>' + K.icon('tag') + 'Add tag</button><button class="btn sm" data-bdup>' + K.icon('copy') + 'Duplicate</button><button class="btn sm" data-bexp>' + K.icon('download') + 'Export</button><button class="btn sm danger" data-bdel>' + K.icon('trash') + 'Delete</button><button class="link-btn" data-bclr>Clear selection</button></div>';
    const bindBulk = (box) => {
      const q = (s2) => box.querySelector(s2);
      if (!q('.ra-bulk')) return;
      q('[data-bset]').onclick = (e) => bulkMenu(e.currentTarget);
      q('[data-btag]').onclick = async () => { const t = await UI.prompt('Tag to add', '', { title: 'Add tag to ' + st.sel.size + ' items', ok: 'Add' }); if (!t) return; const tags = UI.parseTags(t); K.db.batch('Add tag', () => Array.from(st.sel).forEach((id) => { const it = K.db.get(col, id); if (it) K.db.update(col, id, { tags: Array.from(new Set((it.tags || []).concat(tags))) }); })); };
      q('[data-bdup]').onclick = () => { const ids = Array.from(st.sel); K.db.batch('Duplicate', () => ids.forEach((id) => K.db.duplicate(col, id))); st.sel.clear(); UI.toast(ids.length + ' duplicated'); K.shell.render(); };
      q('[data-bexp]').onclick = () => { const rows = E.rows(def, items().filter((it) => st.sel.has(it.id))); K.exp.tableExport(def.title + ' (selection)', rows, 'xlsx'); };
      q('[data-bdel]').onclick = async () => { const ids = Array.from(st.sel); if (!(await UI.confirm('Delete ' + ids.length + ' ' + (ids.length === 1 ? def.noun.toLowerCase() : plural.toLowerCase()) + '? You can undo this.', { ok: 'Delete', danger: true }))) return; K.db.batch('Delete ' + ids.length, () => ids.forEach((id) => K.db.remove(col, id))); st.sel.clear(); UI.toast(ids.length + ' deleted · Ctrl Z to undo'); K.shell.render(); };
      q('[data-bclr]').onclick = () => { st.sel.clear(); K.shell.render(); };
    };
    const inlineEdit = (td, it, f) => {
      if (td.querySelector('input,select')) return;
      const v = it[f.k] == null ? '' : it[f.k];
      let html;
      if (f.type === 'select') html = '<select class="inp sm">' + ['<option value=""></option>'].concat(E.opts(f).map((o) => '<option value="' + esc(o.v) + '"' + (String(o.v) === String(v) ? ' selected' : '') + '>' + esc(o.l) + '</option>')).join('') + '</select>';
      else if (f.type === 'check') { api.update(it.id, { [f.k]: !v }, 'Edit ' + f.label.toLowerCase()); return; }
      else { const typ = { number: 'number', money: 'number', percent: 'number', duration: 'number', progress: 'number', rating: 'number', date: 'date', time: 'time', email: 'email', url: 'url', phone: 'tel' }[f.type] || 'text'; html = '<input class="inp sm" type="' + typ + '"' + (typ === 'number' ? ' step="any"' : '') + ' value="' + esc(v) + '">'; }
      td.innerHTML = html; td.classList.add('ra-editing');
      const inp = td.firstChild; inp.focus(); if (inp.select) try { inp.select(); } catch (e) { /* ignore */ }
      let done = false;
      const commit = (save) => { if (done) return; done = true; if (save) { let nv = inp.value; if (['number', 'money', 'percent', 'duration', 'progress', 'rating'].includes(f.type)) nv = nv === '' ? '' : +nv; if (String(nv) !== String(v)) { K.db.update(col, it.id, { [f.k]: nv }, { label: 'Edit ' + f.label.toLowerCase() }); return; } } K.shell.render(); };
      inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); commit(true); } else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); commit(false); } });
      inp.addEventListener('blur', () => commit(true));
      if (f.type === 'select') inp.addEventListener('change', () => commit(true));
    };
    api.inlineEdit = inlineEdit;
    const colorOf = (it) => { if (def.color) return def.color(it); const cf = def.fields.find((f) => f.type === 'color'); if (cf && it[cf.k]) return it[cf.k]; if (boardF) { const o = E.opt(boardF, it[boardF.k]); if (o) return o.c; } return ''; };
    const subtitle = (it) => (def.subtitle ? def.subtitle(it) : def.fields.filter((f) => f.list).map((f) => E.text(f, it)).filter(Boolean).join(' · '));
    const badge = (it) => (def.badge ? def.badge(it) : boardF && it[boardF.k] ? E.html(boardF, it) : '');
    api.colorOf = colorOf; api.subtitle = subtitle;

    /* summary */
    const summary = (list) => {
      if (def.summary) return def.summary(list, api);
      const out = [[list.length, list.length === 1 ? def.noun : def.plural || def.title]];
      def.fields.filter((f) => f.sum).forEach((f) => out.push([(f.ftype || f.type) === 'money' ? E.money(E.sum(list, (it) => val(f, it))) : E.num(E.sum(list, (it) => val(f, it))) + (f.unit ? ' ' + f.unit : ''), f.sumLabel || 'total ' + f.label.toLowerCase()]));
      return out;
    };

    /* app-specific insights line (def.insights returns [label, value] pairs) */
    const insightsHtml = (list) => {
      if (!def.insights || !list.length || K.db.settings.hideInsights) return '';
      let out = [];
      try { out = (def.insights(list, api) || []).filter((x) => x && x[1] !== '' && x[1] != null); } catch (e) { console.warn('insights', def.key, e); }
      return out.length ? '<div class="ra-insights" aria-label="Insights">' + out.map(([l, v]) => '<span class="ra-ii">' + esc(l) + ': <b>' + esc(String(v)) + '</b></span>').join('') + '</div>' : '';
    };
    api.insights = (list) => (def.insights ? def.insights(list || items(), api) : []);

    /* exports */
    const exportAll = (fmt) => {
      const list = items();
      if (!list.length) return UI.toast('Nothing to export');
      const rows = E.rows(def, list);
      if (fmt === 'csv') return U.download(U.safeName(def.title) + '.csv', '﻿' + U.csvStringify(rows), 'text/csv');
      K.exp.tableExport(def.title, rows, fmt);
    };
    const importCsv = async () => {
      const [file] = await U.pickFiles('.csv,text/csv'); if (!file) return;
      const rows = U.csvParse(await U.readFile(file));
      if (rows.length < 2) return UI.toast('No rows found', { error: true });
      const head = rows[0].map((h) => String(h).trim().toLowerCase());
      const ti = Math.max(0, head.findIndex((h) => h === 'title' || h === 'name' || h === (def.titleLabel || '').toLowerCase()));
      const map = def.fields.filter((f) => !f.calc && !BIG.includes(f.type) || f.type === 'md' || f.type === 'longtext').map((f) => [f, head.findIndex((h) => h === f.label.toLowerCase() || h === f.k.toLowerCase())]).filter(([, i]) => i >= 0);
      const tagI = head.indexOf('tags');
      let n = 0;
      K.db.batch('Import ' + def.title, () => rows.slice(1).forEach((r) => {
        if (!r.some((c) => String(c).trim())) return;
        const it = { title: String(r[ti] || '').trim() };
        map.forEach(([f, i]) => {
          let v = r[i]; if (v === '' || v == null) return;
          const t = f.type;
          if (['number', 'money', 'percent', 'duration', 'progress', 'rating'].includes(t)) v = parseFloat(String(v).replace(/[^\d.\-]/g, '')) || 0;
          else if (t === 'check') v = /^(1|y|yes|true|x|✓)$/i.test(String(v).trim());
          else if (t === 'select') { const o = E.opts(f).find((o) => String(o.v).toLowerCase() === String(v).toLowerCase() || String(o.l).toLowerCase() === String(v).toLowerCase()); v = o ? o.v : v; }
          else if (t === 'multi') v = String(v).split(/[,;]/).map((s) => s.trim()).filter(Boolean);
          else if (t === 'date') { const d = new Date(v); v = /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : isNaN(d) ? '' : U.ymd(d); }
          else if (t === 'ref') { const m = K.db.all(f.col).find((x) => (K.types[f.col].title(x) || '').toLowerCase() === String(v).toLowerCase()); v = m ? m.id : ''; }
          it[f.k] = v;
        });
        if (tagI >= 0 && r[tagI]) it.tags = UI.parseTags(r[tagI]);
        K.db.create(col, it); n++;
      }));
      UI.toast('Imported ' + n + ' ' + (n === 1 ? def.noun.toLowerCase() : plural.toLowerCase()));
    };
    const addSamples = () => {
      if (!def.samples) return;
      K.db.batch('Add sample ' + def.title.toLowerCase(), () => { K.db._sampleTag = true; try { def.samples(api).forEach((s) => K.db.create(col, s)); } finally { K.db._sampleTag = false; } });
      UI.toast('Sample ' + plural.toLowerCase() + ' added');
    };
    api.exportAll = exportAll;
    const moreMenu = (btn) => UI.menu(btn, [
      { label: 'Export as Excel (.xlsx)', icon: 'download', run: () => exportAll('xlsx') },
      { label: 'Export as PDF', icon: 'download', run: () => exportAll('pdf') },
      { label: 'Export as CSV', icon: 'download', run: () => exportAll('csv') },
      { label: 'Import CSV…', icon: 'upload', run: importCsv },
      { label: 'New from template…', icon: 'copy', run: () => fromTemplate() },
      ...(userTemplates().length ? [{ label: 'Delete a template…', icon: 'trash', run: delTemplate }] : []),
      ...(def.samples ? [{ label: 'Add sample ' + plural.toLowerCase(), icon: 'plus', run: addSamples }] : []),
      ...(def.menu ? def.menu(api) : []),
      '-',
      { label: 'Print', icon: 'print', run: () => window.print() }
    ]);

    /* ---------- detail ---------- */
    function detail(det, it) {
      const el = U.h('<div class="detail-scroll"><div class="ra-detail"><div class="ra-dhead">' + (colorOf(it) ? '<span class="ra-dot" style="background:' + esc(colorOf(it)) + '"></span>' : '<span class="ra-dicon">' + K.icon(def.icon) + '</span>') + '<input class="title-inp" data-title value="' + esc(it.title || '') + '" placeholder="' + esc(def.titleLabel || def.noun + ' title') + '" aria-label="Title"><div class="btn-row ra-quick"></div><button class="icon-btn" data-more title="More">' + K.icon('more') + '</button></div><div class="ra-top"></div><div class="form-grid ra-fields"></div><div class="ra-big"></div><div class="ra-extra"></div><div class="ra-meta"><label class="field"><span>Tags</span></label><div class="muted sm" data-meta></div></div></div></div>');
      det.appendChild(el);
      const box = el.querySelector('.ra-detail');
      const fieldsBox = el.querySelector('.ra-fields'), big = el.querySelector('.ra-big');
      const vis = def.fields.filter((f) => !f.when || f.when(it));
      fieldsBox.innerHTML = vis.filter((f) => !BIG.includes(f.type)).map((f) => inputHtml(f, it)).join('');
      big.innerHTML = vis.filter((f) => BIG.includes(f.type)).map((f) => inputHtml(f, it)).join('');
      el.querySelector('[data-meta]').textContent = 'Created ' + U.ago(it.created) + ' · edited ' + U.ago(it.updated);
      el.querySelector('.ra-meta .field').appendChild(UI.tagInput(it.tags, (tags) => api.update(it.id, { tags }, 'Tags')));
      const refreshCalc = () => { const now = api.get(it.id); if (!now) return; box.querySelectorAll('[data-calc]').forEach((c) => { const f = F(c.dataset.calc); c.innerHTML = E.html(f, now); }); if (def.onEdit) def.onEdit(box, now, api); };
      const save = (k, v) => { api.update(it.id, { [k]: v }); refreshCalc(); };
      el.querySelector('[data-title]').addEventListener('input', U.debounce((e) => { api.update(it.id, { title: e.target.value }, 'Rename'); }, 250));
      if (st.focusTitle) { st.focusTitle = false; setTimeout(() => { const t = el.querySelector('[data-title]'); if (t) t.focus(); }, 30); }
      const deb = {};
      box.addEventListener('input', (e) => {
        const k = e.target.dataset.k; if (!k) return;
        const f = F(k);
        if (f.type === 'progress') e.target.nextElementSibling.textContent = e.target.value + '%';
        clearTimeout(deb[k]); deb[k] = setTimeout(() => save(k, readInput(f, e.target)), ['text', 'md', 'longtext', 'code', 'number', 'money', 'percent', 'duration', 'url', 'email', 'phone'].includes(f.type) ? 300 : 0);
      });
      box.addEventListener('change', (e) => { const k = e.target.dataset.k; if (!k) return; const f = F(k); if (['select', 'ref', 'check', 'date', 'time', 'color'].includes(f.type)) { clearTimeout(deb[k]); save(k, readInput(f, e.target)); if (f.type === 'ref' || f.rerender) K.shell.render(); } });
      box.addEventListener('click', (e) => {
        const m = e.target.closest('.ra-multi [data-v]');
        if (m) { const k = m.parentElement.dataset.k; const cur2 = (api.get(it.id)[k] || []).slice(); const v = m.dataset.v; const i = cur2.indexOf(v); if (i >= 0) cur2.splice(i, 1); else cur2.push(v); m.classList.toggle('on'); save(k, cur2); }
        const r = e.target.closest('.ra-rate [data-v]');
        if (r) { const k = r.parentElement.dataset.k; const v = +r.dataset.v === (+api.get(it.id)[k] || 0) ? 0 : +r.dataset.v; r.parentElement.querySelectorAll('button').forEach((b) => b.classList.toggle('on', +b.dataset.v <= v)); save(k, v); }
        const wc = e.target.closest('.ra-prev [data-create]');
        if (wc) { e.preventDefault(); if (def.wiki) { const n = api.create({ title: wc.dataset.create }, false); api.open(n.id); } else { const n = K.db.create('notes', { title: wc.dataset.create, body: '' }); location.hash = '#/notes/' + n.id; } return; }
        const md = e.target.closest('[data-mdm]');
        if (md) { const w = md.closest('.ra-md'); const ta = w.querySelector('textarea'), pv = w.querySelector('.ra-prev'); w.querySelectorAll('[data-mdm]').forEach((b) => b.classList.toggle('on', b === md)); const p = md.dataset.mdm === 'p'; if (p) pv.innerHTML = K.md.toHtml(ta.value || '*Nothing yet*', { wiki: K.wikiHtml || ((t) => esc(t)) }); ta.hidden = p; pv.hidden = !p; }
      });
      box.addEventListener('keydown', (e) => { if (e.key === 'Tab' && e.target.classList.contains('ra-code')) { e.preventDefault(); const t = e.target, s = t.selectionStart; t.setRangeText('  ', s, t.selectionEnd, 'end'); t.dispatchEvent(new Event('input', { bubbles: true })); } });
      box.querySelectorAll('[data-cl]').forEach((b) => checklistEditor(b, F(b.dataset.cl), it, (v) => save(b.dataset.cl, v)));
      box.querySelectorAll('[data-ln]').forEach((b) => linesEditor(b, F(b.dataset.ln), Object.assign({ _col: col }, it), (v) => save(b.dataset.ln, v)));
      vis.filter((f) => f.preview && it[f.k]).forEach((f) => { const b = box.querySelector('[data-mdf="' + f.k + '"] [data-mdm="p"]'); if (b) b.click(); });
      const quick = el.querySelector('.ra-quick');
      (def.quick ? def.quick(it, api) : []).forEach((a) => { const b = U.h('<button class="btn sm' + (a.primary ? ' primary' : '') + '">' + (a.icon ? K.icon(a.icon) : '') + esc(a.label) + '</button>'); b.onclick = () => a.run(api.get(it.id) || it); quick.appendChild(b); });
      el.querySelector('[data-more]').onclick = (e) => UI.menu(e.currentTarget, UI.itemMenu(col, it, [
        ...(def.actions ? def.actions(it, api) : []),
        { label: 'Save as template', icon: 'copy', run: () => saveTemplate(api.get(it.id) || it) },
        { label: 'Export as Word (.docx)', icon: 'download', run: () => K.exp.mdExport(it.title || def.noun, E.itemMd(def, api.get(it.id)), 'docx') },
        { label: 'Export as PDF', icon: 'download', run: () => K.exp.mdExport(it.title || def.noun, E.itemMd(def, api.get(it.id)), 'pdf') },
        { label: 'Copy as Markdown', icon: 'copy', run: () => (K.copyText ? K.copyText(E.itemMd(def, api.get(it.id))) : navigator.clipboard.writeText(E.itemMd(def, api.get(it.id)))) }
      ]));
      if (def.detailTop) def.detailTop(el.querySelector('.ra-top'), it, api);
      if (def.detail) def.detail(el.querySelector('.ra-extra'), it, api);
      if (def.onEdit) def.onEdit(box, it, api);
      det.appendChild(UI.linksPanel(col, it.id));
    }

    /* ---------- views ---------- */
    const rowHtml = (it) => { const c = colorOf(it); const b = badge(it); return '<div class="lr-t">' + (c ? '<span class="dot" style="background:' + esc(c) + '"></span>' : '') + '<span style="overflow:hidden;text-overflow:ellipsis">' + esc(it.title || 'Untitled') + '</span>' + (it.pinned ? K.icon('pin') : '') + '</div>' + (subtitle(it) || b ? '<div class="lr-s ra-lrs"><span>' + esc(subtitle(it)) + '</span>' + (b ? '<span class="ra-b">' + b + '</span>' : '') + '</div>' : ''); };
    const openAttr = (it) => 'href="#/' + def.key + '/' + it.id + '"';
    const V = {};
    V.table = (box, list) => {
      const cols = E.tableCols(def);
      const sk = st.sort.replace(/^-/, ''), desc = st.sort[0] === '-';
      const th = (k, l, num) => '<th data-sort="' + k + '" class="' + (num ? 'num ' : '') + (sk === k ? 'on' : '') + '">' + esc(l) + (sk === k ? (desc ? ' ↓' : ' ↑') : '') + '</th>';
      const isNum = (f) => ['number', 'money', 'percent', 'duration'].includes(f.ftype || f.type);
      const totOf = (l) => cols.map((f) => (f.sum ? ((f.ftype || f.type) === 'money' ? E.money(E.sum(l, (it) => val(f, it))) : E.num(E.sum(l, (it) => val(f, it)))) : ''));
      const tot = totOf(list);
      const ids = new Set(list.map((x) => x.id)); Array.from(st.sel).forEach((id) => { if (!ids.has(id)) st.sel.delete(id); });
      const row = (it) => '<tr data-id="' + it.id + '"' + (st.sel.has(it.id) ? ' class="sel"' : '') + '><td class="ra-ck"><input type="checkbox" data-ck="' + it.id + '"' + (st.sel.has(it.id) ? ' checked' : '') + ' aria-label="Select"></td><td class="t"><a ' + openAttr(it) + '>' + (colorOf(it) ? '<span class="dot" style="background:' + esc(colorOf(it)) + '"></span> ' : '') + esc(it.title || 'Untitled') + '</a></td>' + cols.map((f) => '<td class="' + (isNum(f) ? 'num' : '') + (editable(f) ? ' ra-ed' : '') + '" data-k="' + f.k + '"' + (editable(f) ? ' title="Double-click to edit"' : '') + '>' + E.html(f, it) + '</td>').join('') + '</tr>';
      const groups = groupsOf(list);
      const bodyRows = groups ? groups.map((g) => { const t = totOf(g.items); return '<tr class="ra-grow"><td></td><td><b>' + esc(g.label) + '</b> <span class="badge">' + g.items.length + '</span></td>' + t.map((x) => '<td class="num">' + esc(x) + '</td>').join('') + '</tr>' + g.items.map(row).join(''); }).join('') : list.map(row).join('');
      box.innerHTML = (st.sel.size ? bulkBar() : '') + '<div class="ra-tablewrap" tabindex="0" aria-label="' + esc(def.title) + ' table. J and K to move, Enter to open, X to select"><table class="ra-table"><thead><tr><th class="ra-ck"><input type="checkbox" data-ckall' + (list.length && list.every((x) => st.sel.has(x.id)) ? ' checked' : '') + ' aria-label="Select all"></th>' + th('title', def.titleLabel || 'Title') + cols.map((f) => th(f.k, f.label, isNum(f))).join('') + '</tr></thead><tbody>' + bodyRows +
        '</tbody>' + (tot.some(Boolean) ? '<tfoot><tr><td></td><td>Total</td>' + tot.map((t) => '<td class="num">' + esc(t) + '</td>').join('') + '</tr></tfoot>' : '') + '</table></div>';
      bindBulk(box);
      box.querySelector('thead').onclick = (e) => { if (e.target.closest('[data-ckall]')) return; const t = e.target.closest('[data-sort]'); if (!t) return; const k = t.dataset.sort; st.sort = st.sort === k ? '-' + k : k; K.shell.render(); };
      box.querySelector('[data-ckall]').onchange = (e) => { list.forEach((x) => (e.target.checked ? st.sel.add(x.id) : st.sel.delete(x.id))); K.shell.render(); };
      const tb = box.querySelector('tbody');
      tb.onchange = (e) => { const c = e.target.closest('[data-ck]'); if (!c) return; if (c.checked) st.sel.add(c.dataset.ck); else st.sel.delete(c.dataset.ck); K.shell.render(); };
      tb.onclick = (e) => { if (e.target.closest('a,input,select,.ra-ck,.ra-editing')) return; const tr = e.target.closest('tr[data-id]'); if (!tr) return; if (e.target.closest('.ra-ed')) { clearTimeout(tb._t); tb._t = setTimeout(() => api.open(tr.dataset.id), 260); return; } api.open(tr.dataset.id); };
      tb.ondblclick = (e) => { const td = e.target.closest('td.ra-ed'); if (!td) return; clearTimeout(tb._t); const tr = td.closest('tr[data-id]'); const it = K.db.get(col, tr.dataset.id); const f = F(td.dataset.k); if (it && f) inlineEdit(td, it, f); };
      const wrap = box.querySelector('.ra-tablewrap');
      const rows = () => Array.from(tb.querySelectorAll('tr[data-id]'));
      const mark = () => { rows().forEach((r, i) => r.classList.toggle('kb', i === st.kb)); const r = rows()[st.kb]; if (r) r.scrollIntoView({ block: 'nearest' }); };
      if (st.kb >= 0) mark();
      wrap.addEventListener('keydown', (e) => {
        if (e.target.closest('input,select,textarea')) return;
        const n = rows().length; if (!n) return;
        if (e.key === 'j' || e.key === 'ArrowDown') { e.preventDefault(); st.kb = Math.min(n - 1, st.kb + 1); mark(); }
        else if (e.key === 'k' || e.key === 'ArrowUp') { e.preventDefault(); st.kb = Math.max(0, st.kb - 1); mark(); }
        else if (e.key === 'Enter' && rows()[st.kb]) { e.preventDefault(); api.open(rows()[st.kb].dataset.id); }
        else if ((e.key === 'x' || e.key === ' ') && rows()[st.kb]) { e.preventDefault(); const id = rows()[st.kb].dataset.id; if (st.sel.has(id)) st.sel.delete(id); else st.sel.add(id); K.shell.render(); const w = document.querySelector('.ra-tablewrap'); if (w) w.focus(); }
      });
    };
    V.board = (box, list) => {
      const f = boardF;
      const cols = E.opts(f).concat(list.some((it) => !it[f.k] || !E.opt(f, it[f.k])) ? [{ v: '', l: 'No ' + f.label.toLowerCase(), c: 'var(--text-3)' }] : []);
      const amt = def.amount && F(def.amount);
      box.innerHTML = '<div class="ra-board">' + cols.map((c) => { const its = list.filter((it) => (c.v === '' ? !it[f.k] || !E.opt(f, it[f.k]) : String(it[f.k]) === String(c.v))); return '<div class="ra-bcol" data-v="' + esc(c.v) + '"><div class="ra-bhead"><span class="dot" style="background:' + c.c + '"></span><b>' + esc(c.l) + '</b><span class="badge">' + its.length + '</span>' + (amt ? '<span class="muted sm">' + esc(E.money(E.sum(its, (it) => val(amt, it)))) + '</span>' : '') + '<button class="icon-btn sm" data-addv="' + esc(c.v) + '" title="Add">' + K.icon('plus') + '</button></div><div class="ra-bbody">' + its.map((it) => '<a class="ra-card" draggable="true" data-id="' + it.id + '" ' + openAttr(it) + '><b>' + esc(it.title || 'Untitled') + '</b>' + (subtitle(it) ? '<span class="sm muted">' + esc(subtitle(it)) + '</span>' : '') + (def.cardExtra ? def.cardExtra(it) : '') + '</a>').join('') + '</div></div>'; }).join('') + '</div>';
      let drag = null;
      box.addEventListener('dragstart', (e) => { const c = e.target.closest('.ra-card'); if (c) { drag = c.dataset.id; e.dataTransfer.setData('text/plain', drag); e.dataTransfer.effectAllowed = 'move'; } });
      box.addEventListener('dragover', (e) => { const c = e.target.closest('.ra-bcol'); if (c && drag) { e.preventDefault(); box.querySelectorAll('.ra-bcol').forEach((x) => x.classList.toggle('drop', x === c)); } });
      box.addEventListener('drop', (e) => { const c = e.target.closest('.ra-bcol'); if (c && drag) { e.preventDefault(); const patch = { [f.k]: c.dataset.v }; if (def.onMove) Object.assign(patch, def.onMove(api.get(drag), c.dataset.v) || {}); K.db.update(col, drag, patch, { label: 'Move ' + def.noun.toLowerCase() }); drag = null; } });
      box.addEventListener('dragend', () => { drag = null; box.querySelectorAll('.drop').forEach((x) => x.classList.remove('drop')); });
      box.addEventListener('click', (e) => { const a = e.target.closest('[data-addv]'); if (a) { e.preventDefault(); api.create({ [f.k]: a.dataset.addv }); } });
    };
    V.calendar = (box, list) => {
      const f = dateF;
      const m0 = st.month ? U.parseYmd(st.month) : new Date(); m0.setDate(1);
      const ws = (K.db.settings.weekStart != null ? +K.db.settings.weekStart : 1);
      const start = U.startOfWeek(m0, ws);
      const by = {}; list.forEach((it) => { const d = val(f, it); if (d) (by[d] = by[d] || []).push(it); });
      const span = def.end && F(def.end);
      if (span) list.forEach((it) => { const a = it[f.k], b = it[span.k]; if (a && b && b > a) { let d = E.addDays(a, 1), n = 0; while (d <= b && n++ < 62) { (by[d] = by[d] || []).push(it); d = E.addDays(d, 1); } } });
      let cells = '';
      for (let i = 0; i < 42; i++) {
        const d = U.addDays(start, i), ds = U.ymd(d), its = by[ds] || [];
        cells += '<div class="ra-cday' + (d.getMonth() !== m0.getMonth() ? ' out' : '') + (ds === U.today() ? ' today' : '') + '" data-d="' + ds + '"><span class="n">' + d.getDate() + '</span>' + its.slice(0, 4).map((it) => '<a class="ra-cev" ' + openAttr(it) + ' style="--c:' + (colorOf(it) || 'var(--accent)') + '" title="' + esc(it.title) + '">' + esc(def.calLabel ? def.calLabel(it) : it.title || 'Untitled') + '</a>').join('') + (its.length > 4 ? '<span class="sm muted">+' + (its.length - 4) + ' more</span>' : '') + '</div>';
      }
      const dows = Array.from({ length: 7 }, (_, i) => U.DAYS[(i + ws) % 7]);
      box.innerHTML = '<div class="ra-cal"><div class="ra-calbar"><button class="icon-btn" data-m="-1" title="Previous month">' + K.icon('left') + '</button><b>' + U.MONTHS[m0.getMonth()] + ' ' + m0.getFullYear() + '</b><button class="icon-btn" data-m="1" title="Next month">' + K.icon('right') + '</button><button class="btn sm" data-m="0">Today</button><span class="muted sm">Double-click a day to add</span></div><div class="ra-cgrid">' + dows.map((d) => '<div class="ra-cdow">' + d + '</div>').join('') + cells + '</div></div>';
      box.querySelector('.ra-calbar').onclick = (e) => { const b = e.target.closest('[data-m]'); if (!b) return; const n = +b.dataset.m; const d = n ? new Date(m0.getFullYear(), m0.getMonth() + n, 1) : new Date(); st.month = U.ymd(d); K.shell.render(); };
      box.querySelector('.ra-cgrid').ondblclick = (e) => { const c = e.target.closest('.ra-cday'); if (c && !e.target.closest('a')) api.create({ [f.k]: c.dataset.d }); };
    };
    V.gallery = (box, list) => {
      const cols = def.fields.filter((f) => f.card);
      const card = (it) => '<a class="ra-gcard" ' + openAttr(it) + '><span class="ra-gcover" style="background:' + esc(colorOf(it) || 'var(--surface-3)') + '">' + (def.cover ? def.cover(it) : K.icon(def.icon, 'xl')) + '</span><span class="ra-gbody"><b>' + esc(it.title || 'Untitled') + '</b>' + (subtitle(it) ? '<span class="sm muted">' + esc(subtitle(it)) + '</span>' : '') + cols.map((f) => '<span class="sm">' + E.html(f, it) + '</span>').join('') + '</span></a>';
      const groups = groupsOf(list);
      box.innerHTML = groups ? groups.map((g) => '<h3 class="ra-ghead">' + esc(g.label) + ' <span class="badge">' + g.items.length + '</span></h3><div class="ra-gallery">' + g.items.map(card).join('') + '</div>').join('') : '<div class="ra-gallery">' + list.map(card).join('') + '</div>';
    };
    V.timeline = (box, list) => {
      const s = dateF, e = def.end && F(def.end);
      const its = list.filter((it) => it[s.k]);
      if (!its.length) { box.innerHTML = '<div class="empty">Give items a ' + esc(s.label.toLowerCase()) + ' to see them on the timeline</div>'; return; }
      const a = its.map((it) => it[s.k]).concat(U.today()).sort()[0];
      const b = its.map((it) => (e && it[e.k]) || it[s.k]).concat(U.today()).sort().pop();
      const t0 = U.parseYmd(a).getTime(), t1 = Math.max(U.parseYmd(b).getTime() + 864e5, t0 + 864e5 * 14);
      const pct = (d) => ((U.parseYmd(d).getTime() - t0) / (t1 - t0)) * 100;
      let axis = ''; const md = new Date(U.parseYmd(a)); md.setDate(1);
      while (md.getTime() <= t1) { const p = pct(U.ymd(md)); if (p >= 0) axis += '<span style="left:' + p + '%">' + U.MONTHS[md.getMonth()].slice(0, 3) + ' ' + String(md.getFullYear()).slice(2) + '</span>'; md.setMonth(md.getMonth() + 1); }
      box.innerHTML = '<div class="ra-tl"><div class="ra-tlaxis"><div></div><div class="ax">' + axis + '<i class="now" style="left:' + pct(U.today()) + '%"></i></div></div>' + its.map((it) => { const st2 = it[s.k], en = (e && it[e.k] && it[e.k] >= st2 ? it[e.k] : st2); const l = pct(st2), w = Math.max(0.8, ((U.parseYmd(en).getTime() + 864e5 - U.parseYmd(st2).getTime()) / (t1 - t0)) * 100); return '<div class="ra-tlrow"><a class="lbl" ' + openAttr(it) + '>' + esc(it.title || 'Untitled') + '</a><div class="trk"><a class="bar" ' + openAttr(it) + ' style="left:' + l + '%;width:' + w + '%;background:' + esc(colorOf(it) || 'var(--accent)') + '" title="' + esc(U.fmtDay(st2) + (en !== st2 ? ' → ' + U.fmtDay(en) : '')) + '">' + (def.barLabel ? esc(def.barLabel(it)) : '') + '</a><i class="now" style="left:' + pct(U.today()) + '%"></i></div></div>'; }).join('') + '</div>';
    };
    V.chart = (box, list) => {
      const specs = [].concat(def.chart);
      box.innerHTML = specs.map((c, i) => '<div class="card ra-chartcard"><div class="card-head"><h3>' + esc(c.title || 'Chart') + '</h3></div><div class="card-body" data-ch="' + i + '"></div></div>').join('');
      specs.forEach((c, i) => {
        const b = box.querySelector('[data-ch="' + i + '"]');
        if (c.render) { b.innerHTML = c.render(list, api); return; }
        if (c.type === 'line') {
          const ser = c.y.map((k, j) => ({ name: F(k) ? F(k).label : k, color: U.colorList[j], points: list.filter((it) => it[c.x] && it[k] !== '' && it[k] != null && !isNaN(+val(F(k) || { k }, it))).map((it) => [U.parseYmd(it[c.x]).getTime(), +val(F(k) || { k }, it)]) }));
          b.innerHTML = E.lineChart(ser, { money: c.money });
        } else {
          const by = {}; const bf = F(c.by);
          list.forEach((it) => { const kk = bf ? E.text(bf, it) || 'None' : 'All'; by[kk] = (by[kk] || 0) + (c.sum ? +val(F(c.sum), it) || 0 : 1); });
          b.innerHTML = E.barChart(Object.entries(by).sort((x, y) => y[1] - x[1]).map(([l, v]) => ({ l, v, c: bf && bf.type === 'select' ? (E.opts(bf).find((o) => o.l === l) || {}).c : null })), { money: c.money });
        }
      });
    };
    api.V = V; api.rowHtml = rowHtml;

    /* ---------- render ---------- */
    const render = (view, r) => {
      const custom = def.custom || {};
      const vlist = views.map((v) => (custom[v] ? [v, custom[v].label, custom[v].icon || 'grid'] : [v].concat(viewsAll[v])));
      const mode = r.id ? 'list' : st.view;
      const list = items();
      const all = K.db.all(col);
      const tags = Array.from(new Set(all.flatMap((it) => it.tags || []))).sort();
      if (st.tag && !tags.includes(st.tag)) st.tag = '';
      const el = U.h('<div class="ra ra-app-' + def.key + '"><div class="ra-bar">' +
        (vlist.length > 1 ? '<div class="seg sm ra-views">' + vlist.map(([v, l, ic]) => '<button data-view="' + v + '" class="' + (mode === v ? 'on' : '') + '" title="' + esc(l) + '">' + K.icon(ic) + '<span>' + esc(l) + '</span></button>').join('') + '</div>' : '') +
        '<input class="inp sm ra-q" type="search" placeholder="Search ' + esc(plural.toLowerCase()) + '" value="' + esc(st.q) + '" aria-label="Search">' +
        filterFields().map((f) => '<select class="inp sm ra-f" data-f="' + f.k + '" aria-label="' + esc(f.label) + '"><option value="">' + esc(f.label) + ': all</option>' + E.opts(f).map((o) => '<option value="' + esc(o.v) + '"' + (st.f[f.k] === String(o.v) ? ' selected' : '') + '>' + esc(o.l) + '</option>').join('') + '</select>').join('') +
        (tags.length ? '<select class="inp sm ra-f" data-tag aria-label="Tag"><option value="">All tags</option>' + tags.map((t) => '<option' + (st.tag === t ? ' selected' : '') + '>' + esc(t) + '</option>').join('') + '</select>' : '') +
        '<select class="inp sm ra-f" data-sort aria-label="Sort">' + sorters().map(([v, l]) => '<option value="' + v + '"' + (st.sort === v ? ' selected' : '') + '>' + esc(l) + '</option>').join('') + '</select>' +
        (['table', 'gallery'].includes(mode) && groupFields().length ? '<select class="inp sm ra-f" data-group aria-label="Group by"><option value="">No grouping</option>' + groupFields().map((f) => '<option value="' + f.k + '"' + (st.group === f.k ? ' selected' : '') + '>Group: ' + esc(f.label) + '</option>').join('') + '</select>' : '') +
        '<button class="btn sm" data-sviews title="Saved views">' + K.icon('bookmarks') + '<span>Views' + (savedViews().length ? ' (' + savedViews().length + ')' : '') + '</span></button>' +
        '<span class="grow"></span><button class="btn sm primary" data-new>' + K.icon('plus') + '<span>New ' + esc(def.noun.toLowerCase()) + '</span></button><button class="icon-btn" data-more title="Import, export, print">' + K.icon('more') + '</button></div>' +
        '<div class="ra-sum">' + summary(list).map(([v, l]) => '<span><b>' + v + '</b> ' + esc(l) + '</span>').join('') + (list.length !== all.length ? '<span class="muted">filtered from ' + all.length + ' · <button class="link-btn" data-clear>clear</button></span>' : '') + '</div>' +
        insightsHtml(list) +
        '<div class="ra-body' + (mode === 'list' ? ' split-host' : '') + '"></div></div>');
      view.appendChild(el);
      const body = el.querySelector('.ra-body');
      el.querySelector('.ra-q').addEventListener('input', U.debounce((e) => { st.q = e.target.value; rerenderKeepFocus(); }, 200));
      el.querySelectorAll('[data-f]').forEach((s) => (s.onchange = () => { st.f[s.dataset.f] = s.value; K.shell.render(); }));
      if (el.querySelector('[data-tag]')) el.querySelector('[data-tag]').onchange = (e) => { st.tag = e.target.value; K.shell.render(); };
      el.querySelector('[data-sort]').onchange = (e) => { st.sort = e.target.value; K.shell.render(); };
      if (el.querySelector('[data-group]')) el.querySelector('[data-group]').onchange = (e) => { setGroup(e.target.value); K.shell.render(); };
      el.querySelector('[data-sviews]').onclick = (e) => viewsMenu(e.currentTarget);
      el.querySelector('[data-new]').onclick = () => (def.create ? def.create(api) : api.create());
      el.querySelector('[data-more]').onclick = (e) => moreMenu(e.currentTarget);
      if (el.querySelector('[data-clear]')) el.querySelector('[data-clear]').onclick = () => { st.q = ''; st.f = {}; st.tag = ''; K.shell.render(); };
      el.querySelectorAll('[data-view]').forEach((b) => (b.onclick = () => { st.view = b.dataset.view; try { localStorage.setItem(lsKey, st.view); } catch (x) { /* ignore */ } if (r.id) location.hash = '#/' + def.key; else K.shell.render(); }));
      if (!all.length && !r.id) {
        body.innerHTML = '<div class="empty big">' + K.icon(def.icon, 'xl') + '<p><b>' + esc(def.title) + '</b></p><p class="muted">' + esc(def.desc || '') + '</p><div class="btn-row" style="justify-content:center"><button class="btn primary" data-new2>' + K.icon('plus') + 'New ' + esc(def.noun.toLowerCase()) + '</button>' + (def.samples ? '<button class="btn" data-samp>Add sample ' + esc(plural.toLowerCase()) + '</button>' : '') + (allTemplates().length ? '<button class="btn" data-tpl>From template</button>' : '') + '<button class="btn" data-imp>' + K.icon('upload') + 'Import CSV</button></div></div>';
        body.querySelector('[data-new2]').onclick = () => (def.create ? def.create(api) : api.create());
        if (body.querySelector('[data-samp]')) body.querySelector('[data-samp]').onclick = addSamples;
        if (body.querySelector('[data-tpl]')) body.querySelector('[data-tpl]').onclick = () => fromTemplate();
        body.querySelector('[data-imp]').onclick = importCsv;
        return;
      }
      if (r.id && def.wideDetail) {
        const it = K.db.get(col, r.id);
        body.classList.add('ra-widehost');
        body.appendChild(U.h('<a class="back-link ra-back" href="#/' + def.key + '">' + K.icon('left') + '<span>All ' + esc(plural.toLowerCase()) + '</span></a>'));
        if (it) detail(body, it); else body.appendChild(U.h('<div class="empty">Item not found</div>'));
        return;
      }
      if (mode === 'list') {
        UI._filters[def.key] = '';
        const ctx = UI.listDetail(body, { app: def.key, col, id: r.id, items: () => list, row: rowHtml, detail: (det, it) => detail(det, it), empty: 'No matches', placeholder: 'Select ' + (/^[aeiou]/i.test(def.noun) ? 'an ' : 'a ') + def.noun.toLowerCase() });
        ctx.el.querySelector('.list-tools').classList.add('ra-hidetools');
        api.ctx = ctx;
        return;
      }
      if (custom[mode]) return custom[mode].render(body, list, api);
      V[mode](body, list);
    };
    const rerenderKeepFocus = () => { K.shell.render(); const q = document.querySelector('.ra-q'); if (q) { q.focus(); q.setSelectionRange(q.value.length, q.value.length); } };

    K.register({
      key: def.key, title: def.title, noun: def.noun, icon: def.icon, group: def.group, desc: def.desc, rec: true,
      create: () => (def.create ? def.create(api) : api.create()),
      docTitle: (id) => { const it = K.db.get(col, id); return it ? it.title || 'Untitled' : ''; },
      render,
      onChange(ev) {
        const r = K.shell.route;
        if (ev.col === col && ev.type === 'update' && ev.id === st.editId && r.id === ev.id && Date.now() - st.editAt < 2000) {
          const it = K.db.get(col, ev.id);
          const row = document.querySelector('.list-row[data-id="' + ev.id + '"]');
          if (row && it) row.innerHTML = rowHtml(it);
          const sum = document.querySelector('.ra-sum');
          if (sum) { const list = items(); const all = K.db.all(col); sum.innerHTML = summary(list).map(([v, l]) => '<span><b>' + v + '</b> ' + esc(l) + '</span>').join('') + (list.length !== all.length ? '<span class="muted">filtered from ' + all.length + '</span>' : ''); }
          if (def.liveTitle !== false) document.title = (it && it.title ? it.title : 'Untitled') + ' · ' + def.title + ' · GSD';
          return;
        }
        K.shell.render();
      },
      onKey: def.onKey,
      commands: [
        { title: 'New ' + def.noun.toLowerCase(), icon: def.icon, run: () => { location.hash = '#/' + def.key; setTimeout(() => (def.create ? def.create(api) : api.create()), 0); } },
        { title: 'Open ' + def.title, icon: def.icon, run: () => { location.hash = '#/' + def.key; } },
        { title: def.title + ': new from template', icon: 'copy', run: () => { location.hash = '#/' + def.key; setTimeout(() => fromTemplate(), 0); } },
        { title: 'Export ' + def.title.toLowerCase() + ' as Excel (.xlsx)', icon: 'download', run: () => exportAll('xlsx') },
        { title: 'Export ' + def.title.toLowerCase() + ' as PDF', icon: 'download', run: () => exportAll('pdf') }
      ].concat(def.commands ? def.commands(api) : [])
    });
    return api;
  };

  /* Ref fields create relations both ways (shown in each item's Linked panel). */
  const baseRel = K.relations;
  K.relations = (col, id) => {
    const out = new Set(baseRel(col, id));
    const it = K.db.get(col, id);
    if (!it) return Array.from(out);
    Object.values(E.defs).forEach((d) => d.fields.filter((f) => f.type === 'ref').forEach((f) => {
      if (d.col === col && it[f.k] && K.db.get(f.col, it[f.k])) out.add(f.col + ':' + it[f.k]);
      if (f.col === col) K.db.all(d.col).forEach((x) => { if (x[f.k] === id && !(d.col === col && x.id === id)) out.add(d.col + ':' + x.id); });
    }));
    K.db.linksOf(col + ':' + id).forEach((r) => out.delete(r));
    return Array.from(out).filter((r) => K.types[K.db.parseRef(r).col]);
  };

  /* Seed sample content for every engine app (first launch only). */
  E.seedAll = () => Object.values(E.defs).forEach((d) => { if (d.samples && !K.db.count(d.col)) d.samples(d.api).forEach((s) => K.db.create(d.col, s, { silent: true })); });
})();
