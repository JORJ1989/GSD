/* Sheets: grid spreadsheet with formulas, formatting, sorting, row/column ops, charts, CSV import/export. */
(function () {
  'use strict';
  const U = K.util, UI = K.ui, esc = U.esc, F = K.formula;

  K.type('sheets', {
    label: 'Spreadsheet', icon: 'sheets', app: 'sheets', title: (s) => s.title,
    text: (s) => Object.values(s.cells || {}).filter((v) => typeof v === 'string' && v[0] !== '=').slice(0, 400).join(' ')
  });

  const blank = () => ({ title: 'Untitled spreadsheet', cells: {}, fmt: {}, colW: {}, rows: K.pref('sheetsRows'), cols: K.pref('sheetsCols') });
  const CW = () => K.pref('sheetsColWidth');
  const FILLS = ['', '#fff3c4', '#d9f2e4', '#dbe7ff', '#fde2e1', '#ece3ff', '#e9ecef'];
  const create = (init) => {
    const s = K.db.create('sheets', Object.assign(blank(), init || {}), { label: 'New spreadsheet' });
    location.hash = '#/sheets/' + s.id;
    return s;
  };

  const importCsv = async () => {
    const [f] = await U.pickFiles('.csv,.tsv,.txt,text/csv');
    if (!f) return;
    const rows = U.csvParse(await U.readFile(f));
    const cells = {};
    rows.forEach((r, ri) => r.forEach((v, ci) => { if (v !== '') cells[F.addr(ri, ci)] = v; }));
    const maxC = Math.max(0, ...rows.map((r) => r.length));
    create({ title: f.name.replace(/\.[^.]+$/, ''), cells, rows: Math.max(100, rows.length + 20), cols: Math.max(26, maxC + 2) });
    UI.toast('Imported ' + rows.length + ' rows');
  };
  const exportCsv = (s, values) => {
    let maxR = -1, maxC = -1;
    Object.keys(s.cells).forEach((a) => { const p = F.parseAddr(a); if (p) { maxR = Math.max(maxR, p.r); maxC = Math.max(maxC, p.c); } });
    const ev = F.evaluator(s.cells);
    const rows = [];
    for (let r = 0; r <= maxR; r++) { const row = []; for (let c = 0; c <= maxC; c++) { const a = F.addr(r, c); row.push(values ? F.format(ev.get(a), (s.fmt[a] || {}).nf) : s.cells[a] ?? ''); } rows.push(row); }
    U.download(U.safeName(s.title) + '.csv', '﻿' + U.csvStringify(rows), 'text/csv');
  };

  /* Re-map references in a formula with fn({r,c}) -> {r,c} | null (null => #REF!); see F.remap */
  const mapRefs = (raw, fn, applies) => F.remap(raw, fn, applies);

  const sel = {}; // selection per sheet id (survives re-render)

  function detail(det, s0, ctx) {
    const id = s0.id;
    const S = () => K.db.get('sheets', id);
    const B = K.book;
    const rootId = B.root(s0).id;
    const R = () => K.db.get('sheets', rootId);
    lastBook[id] = rootId;
    let s = U.clone(S());
    const st = sel[id] || (sel[id] = { r: 0, c: 0, r2: 0, c2: 0 });
    const el = U.h(`<div style="display:flex;flex-direction:column;flex:1;min-height:0">
      <div class="toolbar">
        <input class="title-inp" value="${esc(R().title)}" aria-label="Title">
        <button class="fmt-btn" data-f="b" title="Bold (Ctrl+B)"><b>B</b></button>
        <button class="fmt-btn" data-f="it" title="Italic (Ctrl+I)"><i>I</i></button>
        <button class="fmt-btn" data-al="al" title="Align left">⯇</button>
        <button class="fmt-btn" data-al="ac" title="Center">≡</button>
        <button class="fmt-btn" data-al="ar" title="Align right">⯈</button>
        <button class="fmt-btn" data-fill title="Fill color">${K.icon('edit')}</button>
        <select class="inp sm" data-nf style="width:110px" title="Number format"><option value="">General</option><option value="num0">1,234</option><option value="num2">1,234.${'0'.repeat(K.pref('sheetsDecimals')) || '0'}</option><option value="cur">${esc(K.pref('sheetsCurrency'))}1,234.00</option><option value="pct">Percent</option><option value="date">Date</option></select>
        <span class="sep"></span>
        <button class="icon-btn" data-sort="asc" title="Sort selection ascending">${K.icon('sort')}</button>
        <button class="icon-btn" data-chart title="Chart from selection">${K.icon('chart')}</button>
        <button class="icon-btn" data-rows title="Rows and columns">${K.icon('table')}</button>
        <button class="icon-btn${s0.freeze ? ' on' : ''}" data-freeze title="Freeze first row">${K.icon('pin')}</button>
        <button class="icon-btn" data-sfind title="Find (Ctrl+F)">${K.icon('search')}</button>
        <button class="icon-btn" data-sum title="AutoSum (Alt+=)">Σ</button>
        <button class="icon-btn" data-data title="Data tools">${K.icon('filter')}</button>
        <span class="grow"></span>
        <button class="icon-btn" data-more title="More">${K.icon('more')}</button>
      </div>
      <div class="sheet-bar"><input class="inp sm cell-name" data-name aria-label="Cell"><span class="fx">fx</span><input class="inp sm formula" data-fx aria-label="Formula" placeholder="Value or =formula"></div>
      <div class="grid-wrap" tabindex="0"></div>
      <div class="sheet-tabs"><button class="icon-btn" data-tab-add title="Add tab">${K.icon('plus')}</button><div class="st-list" role="tablist"></div></div>
      <div class="sheet-foot"><span data-stat></span></div>
    </div>`);
    det.appendChild(el);
    det.appendChild(UI.linksPanel('sheets', rootId));
    if (!K.pref('sheetsShowStats')) el.querySelector('.sheet-foot').hidden = true;
    const wrap = el.querySelector('.grid-wrap');
    const fx = el.querySelector('[data-fx]'), nameBox = el.querySelector('[data-name]');
    const title = el.querySelector('.title-inp');
    title.addEventListener('input', U.debounce(() => { K.db.update('sheets', rootId, { title: title.value }, { silent: true, coalesce: 'title', label: 'Rename' }); ctx.refreshList(); }, 300));

    let ev = F.evaluator(s.cells, id);
    const tds = [];
    const build = () => {
      const colW = s.colW || {};
      let total = 46;
      for (let c = 0; c < s.cols; c++) total += colW[c] || CW();
      let h = '<table class="grid' + (K.pref('sheetsGridlines') ? '' : ' nolines') + (s.freeze ? ' freeze1' : '') + '" style="width:' + total + 'px;font-size:' + K.pref('sheetsFontSize') + 'px"><colgroup><col style="width:46px">';
      for (let c = 0; c < s.cols; c++) h += '<col style="width:' + (colW[c] || CW()) + 'px">';
      h += '</colgroup><thead><tr><th class="corner"></th>';
      for (let c = 0; c < s.cols; c++) h += '<th data-ch="' + c + '">' + F.colName(c) + '<span class="col-rs" data-rs="' + c + '"></span></th>';
      h += '</tr></thead><tbody>';
      for (let r = 0; r < s.rows; r++) {
        h += '<tr><th class="rh" data-rh="' + r + '">' + (r + 1) + '</th>';
        for (let c = 0; c < s.cols; c++) h += '<td data-r="' + r + '" data-c="' + c + '"></td>';
        h += '</tr>';
      }
      wrap.innerHTML = h + '</tbody></table>';
      tds.length = 0;
      U.$$('td', wrap).forEach((td) => { const r = +td.dataset.r; (tds[r] || (tds[r] = []))[+td.dataset.c] = td; });
      paintAll();
      paintSel();
    };
    const paintCell = (r, c) => {
      const td = tds[r] && tds[r][c];
      if (!td || td.classList.contains('editing')) return;
      const a = F.addr(r, c);
      const v = s.cells[a] !== undefined ? ev.get(a) : '';
      const f = (s.fmt && s.fmt[a]) || {};
      td.textContent = F.format(v, f.nf);
      td.className = (typeof v === 'number' ? 'num' : '') + (v instanceof F.Err ? ' err' : '') + (f.b ? ' b' : '') + (f.it ? ' it' : '') + (f.al ? ' ' + f.al : '');
      const cf = f.bg ? '' : condBg(r, c, v);
      td.style.background = f.bg || cf || '';
      if (f.bg || cf) td.style.color = '#16181d'; else td.style.color = '';
      const note = s.notes && s.notes[a];
      if (note) td.classList.add('has-note');
      if (v instanceof F.Err) td.title = { '#DIV/0!': 'Division by zero', '#NAME?': 'Unknown function or name', '#REF!': 'Invalid reference', '#CIRC!': 'Circular reference', '#VALUE!': 'Wrong value type', '#N/A': 'Value not found', '#NUM!': 'Invalid number', '#ERROR!': 'Formula syntax error' }[v.code] || '';
      else if (note) td.title = note;
      else td.removeAttribute('title');
    };
    const inRange = (rg, r, c) => { const [a, b] = String(rg || '').toUpperCase().split(':'); const p = F.parseAddr(a || ''), q = b ? F.parseAddr(b) : p; return !!p && !!q && r >= Math.min(p.r, q.r) && r <= Math.max(p.r, q.r) && c >= Math.min(p.c, q.c) && c <= Math.max(p.c, q.c); };
    const condBg = (r, c, v) => {
      for (const rule of (s.cond || [])) {
        if (!inRange(rule.range, r, c)) continue;
        const n = typeof v === 'number' ? v : parseFloat(v), x = parseFloat(rule.val), sv = String(v ?? '').toLowerCase(), rv = String(rule.val ?? '').toLowerCase();
        const hit = rule.op === 'gt' ? !isNaN(n) && v !== '' && n > x : rule.op === 'lt' ? !isNaN(n) && v !== '' && n < x : rule.op === 'eq' ? sv === rv : rule.op === 'ne' ? sv !== rv : rule.op === 'contains' ? !!rv && sv.includes(rv) : rule.op === 'empty' ? v === '' || v == null : rule.op === 'err' ? v instanceof F.Err : false;
        if (hit) return rule.bg;
      }
      return '';
    };
    const paintAll = () => { ev = F.evaluator(s.cells, id); for (let r = 0; r < s.rows; r++) for (let c = 0; c < s.cols; c++) paintCell(r, c); stats(); };
    const rng = () => ({ r0: Math.min(st.r, st.r2), r1: Math.max(st.r, st.r2), c0: Math.min(st.c, st.c2), c1: Math.max(st.c, st.c2) });
    const paintSel = () => {
      U.$$('td.sel, td.cur', wrap).forEach((t) => t.classList.remove('sel', 'cur'));
      U.$$('th.hsel', wrap).forEach((t) => t.classList.remove('hsel'));
      const g = rng();
      for (let r = g.r0; r <= g.r1; r++) for (let c = g.c0; c <= g.c1; c++) if (tds[r] && tds[r][c]) tds[r][c].classList.add('sel');
      const cur = tds[st.r2] && tds[st.r2][st.c2];
      if (cur) cur.classList.add('cur');
      for (let c = g.c0; c <= g.c1; c++) { const th = wrap.querySelector('[data-ch="' + c + '"]'); if (th) th.classList.add('hsel'); }
      for (let r = g.r0; r <= g.r1; r++) { const th = wrap.querySelector('[data-rh="' + r + '"]'); if (th) th.classList.add('hsel'); }
      const a = F.addr(st.r2, st.c2);
      nameBox.value = g.r0 === g.r1 && g.c0 === g.c1 ? a : F.addr(g.r0, g.c0) + ':' + F.addr(g.r1, g.c1);
      if (document.activeElement !== fx) fx.value = s.cells[a] ?? '';
      const f = (s.fmt && s.fmt[a]) || {};
      el.querySelector('[data-f="b"]').classList.toggle('on', !!f.b);
      el.querySelector('[data-f="it"]').classList.toggle('on', !!f.it);
      U.$$('[data-al]', el).forEach((b) => b.classList.toggle('on', f.al === b.dataset.al));
      el.querySelector('[data-nf]').value = f.nf || '';
      stats();
    };
    const scrollTo = (r, c) => {
      const td = tds[r] && tds[r][c];
      if (!td) return;
      const wr = wrap.getBoundingClientRect(), tr = td.getBoundingClientRect();
      if (tr.left < wr.left + 46) wrap.scrollLeft -= wr.left + 46 - tr.left;
      else if (tr.right > wr.right - 12) wrap.scrollLeft += tr.right - wr.right + 12;
      if (tr.top < wr.top + 25) wrap.scrollTop -= wr.top + 25 - tr.top;
      else if (tr.bottom > wr.bottom - 12) wrap.scrollTop += tr.bottom - wr.bottom + 12;
    };
    const stats = () => {
      const g = rng();
      const vals = [];
      let n = 0;
      for (let r = g.r0; r <= g.r1; r++) for (let c = g.c0; c <= g.c1; c++) { const a = F.addr(r, c); if (s.cells[a] === undefined) continue; n++; const v = ev.get(a); if (typeof v === 'number') vals.push(v); }
      const sum = vals.reduce((a, b) => a + b, 0);
      el.querySelector('[data-stat]').textContent = (g.r0 !== g.r1 || g.c0 !== g.c1) ? 'Count ' + n + (vals.length ? ' · Sum ' + F.format(sum) + ' · Avg ' + F.format(sum / vals.length) + ' · Min ' + F.format(Math.min(...vals)) + ' · Max ' + F.format(Math.max(...vals)) : '') : '';
    };

    /* commit changes */
    const commit = (label, changes, fmtChanges) => {
      const cells = Object.assign({}, s.cells);
      Object.entries(changes || {}).forEach(([a, v]) => { if (v === '' || v == null) delete cells[a]; else cells[a] = v; });
      const fmt = Object.assign({}, s.fmt);
      Object.entries(fmtChanges || {}).forEach(([a, f]) => { if (!f || !Object.keys(f).some((k) => f[k])) delete fmt[a]; else fmt[a] = f; });
      K.db.update('sheets', id, { cells, fmt }, { silent: true, label });
      s = U.clone(S());
      paintAll();
      paintSel();
    };
    const setCell = (r, c, raw) => commit('Edit cell', { [F.addr(r, c)]: raw });

    /* editing */
    let editing = null;
    const startEdit = (initial) => {
      const td = tds[st.r2][st.c2];
      if (!td) return;
      const a = F.addr(st.r2, st.c2);
      editing = { r: st.r2, c: st.c2, td };
      td.classList.add('editing');
      td.innerHTML = '';
      const inp = document.createElement('input');
      inp.value = initial !== undefined ? initial : s.cells[a] ?? '';
      td.appendChild(inp);
      inp.focus();
      inp.setSelectionRange(inp.value.length, inp.value.length);
      inp.addEventListener('input', () => { fx.value = inp.value; });
      inp.addEventListener('keydown', (e) => {
        if (['Enter', 'Tab', 'Escape', 'ArrowUp', 'ArrowDown'].includes(e.key)) e.stopPropagation();
        if (e.key === 'Enter') { e.preventDefault(); endEdit(true); enterMove(e.shiftKey ? -1 : 1); }
        else if (e.key === 'Tab') { e.preventDefault(); endEdit(true); move(0, e.shiftKey ? -1 : 1); }
        else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); endEdit(false); }
        else if ((e.key === 'ArrowUp' || e.key === 'ArrowDown') && initial !== undefined) { e.preventDefault(); endEdit(true); move(e.key === 'ArrowUp' ? -1 : 1, 0); }
      });
      inp.addEventListener('blur', () => { if (editing && editing.td === td) endEdit(true, true); });
    };
    const endEdit = (save, fromBlur) => {
      if (!editing) return;
      const { r, c, td } = editing;
      const inp = td.querySelector('input');
      const v = inp ? inp.value : '';
      editing = null;
      td.classList.remove('editing');
      td.innerHTML = '';
      if (save && v !== (s.cells[F.addr(r, c)] ?? '')) setCell(r, c, v);
      else paintCell(r, c);
      if (!fromBlur) wrap.focus({ preventScroll: true });
    };
    const enterMove = (d) => { const dir = K.pref('sheetsEnterDir'); if (dir === 'right') move(0, d); else if (dir === 'down') move(d, 0); };
    const move = (dr, dc, extend) => {
      const nr = U.clamp(st.r2 + dr, 0, s.rows - 1), nc = U.clamp(st.c2 + dc, 0, s.cols - 1);
      st.r2 = nr; st.c2 = nc;
      if (!extend) { st.r = nr; st.c = nc; }
      paintSel();
      scrollTo(nr, nc);
    };

    /* mouse */
    let dragging = false;
    wrap.addEventListener('mousedown', (e) => {
      const rs = e.target.closest('[data-rs]');
      if (rs) { e.preventDefault(); resizeCol(e, +rs.dataset.rs); return; }
      const td = e.target.closest('td[data-r]');
      const ch = e.target.closest('th[data-ch]');
      const rh = e.target.closest('th[data-rh]');
      if (editing && td && td === editing.td) return;
      if (editing) endEdit(true);
      if (td) {
        const r = +td.dataset.r, c = +td.dataset.c;
        if (e.shiftKey) { st.r2 = r; st.c2 = c; } else { st.r = st.r2 = r; st.c = st.c2 = c; }
        dragging = true;
      } else if (ch) { const c = +ch.dataset.ch; st.r = 0; st.r2 = s.rows - 1; st.c = e.shiftKey ? st.c : c; st.c2 = c; }
      else if (rh) { const r = +rh.dataset.rh; st.c = 0; st.c2 = s.cols - 1; st.r = e.shiftKey ? st.r : r; st.r2 = r; }
      else return;
      e.preventDefault();
      wrap.focus({ preventScroll: true });
      paintSel();
    });
    wrap.addEventListener('mouseover', (e) => {
      if (!dragging) return;
      const td = e.target.closest('td[data-r]');
      if (td) { st.r2 = +td.dataset.r; st.c2 = +td.dataset.c; paintSel(); }
    });
    const up = () => { dragging = false; };
    document.addEventListener('mouseup', up);
    wrap.addEventListener('dblclick', (e) => { if (e.target.closest('td[data-r]')) startEdit(); });

    const resizeCol = (e, c) => {
      const startX = e.clientX;
      const col = wrap.querySelectorAll('col')[c + 1];
      const startW = parseInt(col.style.width, 10) || 100;
      const table = wrap.querySelector('table.grid');
      const startT = parseInt(table.style.width, 10);
      const mv = (ev2) => { const w = Math.max(30, startW + ev2.clientX - startX); col.style.width = w + 'px'; table.style.width = (startT + w - startW) + 'px'; };
      const done = () => {
        document.removeEventListener('mousemove', mv);
        document.removeEventListener('mouseup', done);
        const w = parseInt(col.style.width, 10);
        K.db.update('sheets', id, { colW: Object.assign({}, s.colW, { [c]: w }) }, { silent: true, label: 'Resize column' });
        s = U.clone(S());
      };
      document.addEventListener('mousemove', mv);
      document.addEventListener('mouseup', done);
    };

    /* keyboard */
    wrap.addEventListener('keydown', (e) => {
      if (editing) return;
      const mod = e.ctrlKey || e.metaKey;
      const k = e.key;
      const arrows = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };
      if (e.altKey && (k === 'PageUp' || k === 'PageDown')) { e.preventDefault(); const list = B.tabs(id), t = list[list.findIndex((x) => x.id === id) + (k === 'PageUp' ? -1 : 1)]; if (t) openTab(t.id); return; }
      if (arrows[k]) {
        e.preventDefault();
        let [dr, dc] = arrows[k];
        if (mod) { dr *= 1000; dc *= 1000; }
        move(dr, dc, e.shiftKey);
        return;
      }
      if (k === 'Enter') { e.preventDefault(); startEdit(); return; }
      if (k === 'F2' && e.shiftKey) { e.preventDefault(); editNote(); return; }
      if (k === 'F2') { e.preventDefault(); startEdit(); return; }
      if (e.altKey && (k === '=' || k === '+')) { e.preventDefault(); autoSum(); return; }
      if (k === 'Tab') { e.preventDefault(); move(0, e.shiftKey ? -1 : 1); return; }
      if (k === 'Home') { e.preventDefault(); move(0, -1000, e.shiftKey); return; }
      if (k === 'Delete' || k === 'Backspace') { e.preventDefault(); clearRange(); return; }
      if (mod && k.toLowerCase() === 'a') { e.preventDefault(); st.r = 0; st.c = 0; st.r2 = s.rows - 1; st.c2 = s.cols - 1; paintSel(); return; }
      if (mod && k.toLowerCase() === 'b') { e.preventDefault(); toggleFmt('b'); return; }
      if (mod && k.toLowerCase() === 'i') { e.preventDefault(); toggleFmt('it'); return; }
      if (mod && k.toLowerCase() === 'd') { e.preventDefault(); fillDown(); return; }
      if (mod && k.toLowerCase() === 'r') { e.preventDefault(); fillRight(); return; }
      if (mod && k.toLowerCase() === 'f') { e.preventDefault(); findCell(); return; }
      if (mod && k === ';') { e.preventDefault(); setCell(st.r2, st.c2, U.today()); return; }
      if (!mod && !e.altKey && k.length === 1) { e.preventDefault(); startEdit(k); }
    });
    const clearRange = () => {
      const g = rng(), ch = {};
      for (let r = g.r0; r <= g.r1; r++) for (let c = g.c0; c <= g.c1; c++) { const a = F.addr(r, c); if (s.cells[a] !== undefined) ch[a] = ''; }
      if (Object.keys(ch).length) commit('Clear cells', ch);
    };
    const fillDown = () => {
      const g = rng();
      if (g.r0 === g.r1) return;
      const ch = {};
      for (let c = g.c0; c <= g.c1; c++) { const src = s.cells[F.addr(g.r0, c)]; for (let r = g.r0 + 1; r <= g.r1; r++) ch[F.addr(r, c)] = src === undefined ? '' : F.shift(src, r - g.r0, 0); }
      commit('Fill down', ch, Object.fromEntries(Object.keys(ch).map((a) => [a, s.fmt[F.addr(g.r0, F.parseAddr(a).c)]])));
    };
    const fillRight = () => {
      const g = rng();
      if (g.c0 === g.c1) return;
      const ch = {}, fc = {};
      for (let r = g.r0; r <= g.r1; r++) { const a0 = F.addr(r, g.c0), src = s.cells[a0]; for (let c = g.c0 + 1; c <= g.c1; c++) { ch[F.addr(r, c)] = src === undefined ? '' : F.shift(src, 0, c - g.c0); fc[F.addr(r, c)] = s.fmt[a0]; } }
      commit('Fill right', ch, fc);
    };
    let lastFind = '';
    const findCell = async () => {
      const q = await UI.prompt('Find in sheet', lastFind, { ok: 'Find' });
      if (!q) return;
      lastFind = q;
      const ql = q.toLowerCase();
      const hits = Object.keys(s.cells).map((a) => F.parseAddr(a)).filter((p) => p && (String(s.cells[F.addr(p.r, p.c)]).toLowerCase().includes(ql) || F.format(ev.get(F.addr(p.r, p.c))).toLowerCase().includes(ql))).sort((a, b) => a.r - b.r || a.c - b.c);
      if (!hits.length) { UI.toast('No cells match "' + q + '"'); return; }
      const nxt = hits.find((p) => p.r > st.r2 || (p.r === st.r2 && p.c > st.c2)) || hits[0];
      st.r = st.r2 = nxt.r; st.c = st.c2 = nxt.c;
      paintSel(); scrollTo(nxt.r, nxt.c); wrap.focus();
      UI.toast(hits.length + ' match' + (hits.length === 1 ? '' : 'es') + ' · ' + F.addr(nxt.r, nxt.c), { ms: 1500 });
    };
    const toggleFmt = (key) => {
      const g = rng(), a0 = F.addr(st.r2, st.c2);
      const on = !((s.fmt[a0] || {})[key]);
      const fc = {};
      for (let r = g.r0; r <= g.r1; r++) for (let c = g.c0; c <= g.c1; c++) { const a = F.addr(r, c); fc[a] = Object.assign({}, s.fmt[a], { [key]: on }); }
      commit('Format', null, fc);
    };
    const setFmt = (key, val) => {
      const g = rng(), fc = {};
      for (let r = g.r0; r <= g.r1; r++) for (let c = g.c0; c <= g.c1; c++) { const a = F.addr(r, c); fc[a] = Object.assign({}, s.fmt[a], { [key]: val }); }
      commit('Format', null, fc);
    };

    /* clipboard */
    const onCopy = (e, cut) => {
      if (document.activeElement !== wrap) return;
      const g = rng(), rows = [];
      for (let r = g.r0; r <= g.r1; r++) { const row = []; for (let c = g.c0; c <= g.c1; c++) row.push(F.format(ev.get(F.addr(r, c)), (s.fmt[F.addr(r, c)] || {}).nf)); rows.push(row.join('\t')); }
      e.clipboardData.setData('text/plain', rows.join('\n'));
      const raw = [];
      for (let r = g.r0; r <= g.r1; r++) { const row = []; for (let c = g.c0; c <= g.c1; c++) row.push(s.cells[F.addr(r, c)] ?? ''); raw.push(row); }
      e.clipboardData.setData('application/x-gsd-cells', JSON.stringify({ r0: g.r0, c0: g.c0, raw }));
      sheetClip = { r0: g.r0, c0: g.c0, raw, text: rows.join('\n') };
      e.preventDefault();
      if (cut) clearRange();
    };
    const onPaste = (e) => {
      if (document.activeElement !== wrap) return;
      e.preventDefault();
      let data = null;
      try { data = JSON.parse(e.clipboardData.getData('application/x-gsd-cells') || 'null'); } catch (x) { data = null; }
      const text = e.clipboardData.getData('text/plain');
      if (!data && sheetClip && sheetClip.text === text.replace(/\r/g, '')) data = sheetClip;
      const ch = {};
      if (data) {
        data.raw.forEach((row, i) => row.forEach((v, j) => { const r = st.r + i, c = st.c + j; if (r < s.rows && c < s.cols) ch[F.addr(r, c)] = F.shift(v, r - (data.r0 + i), c - (data.c0 + j)); }));
      } else {
        const rows = U.csvParse(text.replace(/\r?\n$/, ''), '\t');
        rows.forEach((row, i) => row.forEach((v, j) => { const r = st.r + i, c = st.c + j; if (r < s.rows && c < s.cols) ch[F.addr(r, c)] = v; }));
      }
      if (Object.keys(ch).length) commit('Paste', ch);
    };
    const copyH = (e) => onCopy(e, false), cutH = (e) => onCopy(e, true);
    document.addEventListener('copy', copyH);
    document.addEventListener('cut', cutH);
    document.addEventListener('paste', onPaste);

    /* formula bar */
    fx.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); setCell(st.r2, st.c2, fx.value); wrap.focus(); move(1, 0); }
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); fx.value = s.cells[F.addr(st.r2, st.c2)] ?? ''; wrap.focus(); }
    });
    fx.addEventListener('blur', () => { const a = F.addr(st.r2, st.c2); if (fx.value !== (s.cells[a] ?? '')) setCell(st.r2, st.c2, fx.value); });
    nameBox.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter') return;
      e.preventDefault();
      const [a, b] = nameBox.value.trim().split(':');
      const p = F.parseAddr(a || ''), q = b ? F.parseAddr(b) : p;
      if (!p || !q) return UI.toast('Invalid cell reference', { error: true });
      st.r = U.clamp(p.r, 0, s.rows - 1); st.c = U.clamp(p.c, 0, s.cols - 1); st.r2 = U.clamp(q.r, 0, s.rows - 1); st.c2 = U.clamp(q.c, 0, s.cols - 1);
      paintSel(); scrollTo(st.r2, st.c2); wrap.focus();
    });

    /* toolbar */
    el.querySelector('[data-f="b"]').onclick = () => toggleFmt('b');
    el.querySelector('[data-f="it"]').onclick = () => toggleFmt('it');
    U.$$('[data-al]', el).forEach((b) => (b.onclick = () => setFmt('al', (s.fmt[F.addr(st.r2, st.c2)] || {}).al === b.dataset.al ? '' : b.dataset.al)));
    el.querySelector('[data-nf]').onchange = (e) => { setFmt('nf', e.target.value); wrap.focus(); };
    el.querySelector('[data-fill]').onclick = (e) => UI.menu(e.currentTarget, FILLS.map((c) => ({ label: c ? c : 'No fill', icon: c ? 'check' : 'close', run: () => setFmt('bg', c) })));
    el.querySelector('[data-freeze]').onclick = (e) => { const v = !S().freeze; K.db.update('sheets', id, { freeze: v }, { silent: true, label: 'Freeze row' }); s = U.clone(S()); e.currentTarget.classList.toggle('on', v); wrap.querySelector('table').classList.toggle('freeze1', v); };
    el.querySelector('[data-sfind]').onclick = findCell;
    const sortRange = (dir) => {
      const g = rng();
      if (g.r0 === g.r1) { // expand to used rows when a single cell is selected
        let maxR = 0; Object.keys(s.cells).forEach((a) => { const p = F.parseAddr(a); if (p) maxR = Math.max(maxR, p.r); });
        g.r0 = 0; g.r1 = maxR;
        let maxC = 0; Object.keys(s.cells).forEach((a) => { const p = F.parseAddr(a); if (p) maxC = Math.max(maxC, p.c); });
        g.c0 = 0; g.c1 = maxC;
      }
      const key = st.c2;
      const rows = [];
      for (let r = g.r0; r <= g.r1; r++) { const raw = [], fm = []; for (let c = g.c0; c <= g.c1; c++) { raw.push(s.cells[F.addr(r, c)]); fm.push(s.fmt[F.addr(r, c)]); } rows.push({ r, raw, fm, v: ev.get(F.addr(r, U.clamp(key, g.c0, g.c1))) }); }
      const cmp = (a, b) => {
        const x = a.v, y = b.v;
        const ex = x === '' || x == null, ey = y === '' || y == null;
        if (ex && ey) return 0; if (ex) return 1; if (ey) return -1;
        const n = typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), undefined, { numeric: true });
        return dir === 'asc' ? n : -n;
      };
      rows.sort(cmp);
      const ch = {}, fc = {};
      rows.forEach((row, i) => row.raw.forEach((v, j) => { const a = F.addr(g.r0 + i, g.c0 + j); ch[a] = v === undefined ? '' : F.shift(v, g.r0 + i - row.r, 0); fc[a] = row.fm[j]; }));
      commit('Sort', ch, fc);
    };
    el.querySelector('[data-sort]').onclick = (e) => UI.menu(e.currentTarget, [
      { label: 'Sort A → Z (by current column)', icon: 'sort', run: () => sortRange('asc') },
      { label: 'Sort Z → A (by current column)', icon: 'sort', run: () => sortRange('desc') }
    ]);

    /* row / column structure ops (adjust formulas) */
    const restructure = (label, mapAddr) => {
      const cells = {}, fmt = {};
      const remap = (p) => mapAddr(p.r, p.c);
      const mine = B.selfRefs(id);
      Object.entries(s.cells).forEach(([a, v]) => { const p = F.parseAddr(a); const n = remap(p); if (n) cells[F.addr(n.r, n.c)] = mapRefs(v, remap, mine); });
      Object.entries(s.fmt).forEach(([a, v]) => { const p = F.parseAddr(a); const n = remap(p); if (n) fmt[F.addr(n.r, n.c)] = v; });
      return { cells, fmt, remap };
    };
    const structOp = (op) => {
      const g = rng();
      let res, extra = {};
      if (op === 'insRow') res = restructure('Insert row', (r, c) => ({ r: r >= g.r0 ? r + 1 : r, c }));
      if (op === 'delRow') { const n = g.r1 - g.r0 + 1; res = restructure('Delete row', (r, c) => (r >= g.r0 && r <= g.r1 ? null : { r: r > g.r1 ? r - n : r, c })); }
      if (op === 'insCol') res = restructure('Insert column', (r, c) => ({ r, c: c >= g.c0 ? c + 1 : c }));
      if (op === 'delCol') { const n = g.c1 - g.c0 + 1; res = restructure('Delete column', (r, c) => (c >= g.c0 && c <= g.c1 ? null : { r, c: c > g.c1 ? c - n : c })); }
      if (op === 'addRows') { extra.rows = s.rows + 50; res = { cells: s.cells, fmt: s.fmt }; }
      if (op === 'addCols') { extra.cols = Math.min(s.cols + 5, 702); res = { cells: s.cells, fmt: s.fmt }; }
      if (op === 'insRow' || op === 'insCol') { extra[op === 'insRow' ? 'rows' : 'cols'] = s[op === 'insRow' ? 'rows' : 'cols'] + 1; }
      const label = { insRow: 'Insert row', delRow: 'Delete rows', insCol: 'Insert column', delCol: 'Delete columns', addRows: 'Add rows', addCols: 'Add columns' }[op];
      K.db.batch(label, () => {
        K.db.update('sheets', id, Object.assign({ cells: res.cells, fmt: res.fmt }, extra), { silent: true, label });
        if (res.remap) B.remapRefs(id, res.remap);
      });
      s = U.clone(S());
      build();
    };
    el.querySelector('[data-rows]').onclick = (e) => UI.menu(e.currentTarget, [
      { label: 'Insert row above', icon: 'plus', run: () => structOp('insRow') },
      { label: 'Delete selected rows', icon: 'minus', run: () => structOp('delRow') },
      { label: 'Insert column left', icon: 'plus', run: () => structOp('insCol') },
      { label: 'Delete selected columns', icon: 'minus', run: () => structOp('delCol') },
      '-',
      { label: 'Add 50 rows', icon: 'down', run: () => structOp('addRows') },
      { label: 'Add 5 columns', icon: 'right', run: () => structOp('addCols') }
    ]);
    el.querySelector('[data-chart]').onclick = () => chart();
    el.querySelector('[data-more]').onclick = (e) => UI.menu(e.currentTarget, UI.itemMenu('sheets', R(), [
      '-',
      { label: 'Export as Excel (.xlsx)', icon: 'download', run: () => K.exp.sheetXlsx(S()) },
      { label: 'Export as PDF', icon: 'download', run: () => K.exp.sheetPdf(S()) },
      { label: 'Export CSV (values)', icon: 'download', run: () => exportCsv(S(), true) },
      { label: 'Export CSV (raw formulas)', icon: 'download', run: () => exportCsv(S(), false) },
      { label: 'Function reference', icon: 'hash', run: () => UI.modal({ title: 'Functions', wide: true, body: '<p class="muted">Start a cell with = to enter a formula. Operators: + - * / ^ & % and comparisons = &lt;&gt; &lt; &gt; &lt;= &gt;=. Ranges like A1:B10. Use $ to fix a row or column when copying.</p><p style="font-family:var(--mono);font-size:12px;line-height:1.9">' + F.FUNCTIONS.join(' · ') + '</p>' }) }
    ]));

    /* data tools */
    const usedRange = () => { let r1 = 0, c1 = 0; Object.keys(s.cells).forEach((a) => { const p = F.parseAddr(a); if (p) { r1 = Math.max(r1, p.r); c1 = Math.max(c1, p.c); } }); return { r0: 0, c0: 0, r1, c1 }; };
    const workRange = () => { const g = rng(); return g.r0 === g.r1 && g.c0 === g.c1 ? usedRange() : g; };
    const rangeName = (g) => F.addr(g.r0, g.c0) + ':' + F.addr(g.r1, g.c1);
    const autoSum = () => {
      const g = rng();
      if (g.r0 === g.r1 && g.c0 === g.c1) {
        let r = g.r0 - 1; while (r >= 0 && typeof ev.get(F.addr(r, g.c0)) === 'number') r--;
        if (r === g.r0 - 1) return UI.toast('No numbers directly above this cell');
        setCell(g.r0, g.c0, '=SUM(' + F.addr(r + 1, g.c0) + ':' + F.addr(g.r0 - 1, g.c0) + ')'); return;
      }
      if (g.r1 + 1 >= s.rows) return UI.toast('No room below the selection');
      const ch = {}; for (let c = g.c0; c <= g.c1; c++) ch[F.addr(g.r1 + 1, c)] = '=SUM(' + F.addr(g.r0, c) + ':' + F.addr(g.r1, c) + ')';
      commit('AutoSum', ch);
    };
    const editNote = async () => {
      const a = F.addr(st.r2, st.c2), cur = (s.notes || {})[a] || '';
      const v = await UI.form({ title: 'Note on ' + a, ok: 'Save', fields: [{ name: 'n', label: 'Note (blank removes it)', type: 'textarea', value: cur }] });
      if (!v) return;
      const notes = Object.assign({}, s.notes); if (v.n.trim()) notes[a] = v.n.trim(); else delete notes[a];
      K.db.update('sheets', id, { notes }, { silent: true, label: 'Cell note' }); s = U.clone(S()); paintAll(); paintSel();
    };
    const OPS = [{ value: 'gt', label: 'Greater than' }, { value: 'lt', label: 'Less than' }, { value: 'eq', label: 'Equal to' }, { value: 'ne', label: 'Not equal to' }, { value: 'contains', label: 'Text contains' }, { value: 'empty', label: 'Is empty' }, { value: 'err', label: 'Is an error' }];
    const addCond = async () => {
      const v = await UI.form({ title: 'Conditional formatting', ok: 'Add rule', fields: [{ name: 'range', label: 'Range', value: rangeName(workRange()) }, { name: 'op', label: 'Highlight when the value is', type: 'select', options: OPS, value: 'gt' }, { name: 'val', label: 'Value', value: '0' }, { name: 'bg', label: 'Colour', type: 'select', options: FILLS.filter(Boolean).map((c) => ({ value: c, label: { '#fff3c4': 'Yellow', '#d9f2e4': 'Green', '#dbe7ff': 'Blue', '#fde2e1': 'Red', '#ece3ff': 'Purple', '#e9ecef': 'Grey' }[c] || c })), value: '#fde2e1' }], validate: (o) => { const [a, b] = o.range.toUpperCase().split(':'); return F.parseAddr(a || '') && (!b || F.parseAddr(b)) ? '' : 'Enter a range like A1:C20'; } });
      if (!v) return;
      K.db.update('sheets', id, { cond: (s.cond || []).concat({ range: v.range.toUpperCase(), op: v.op, val: v.val, bg: v.bg }) }, { silent: true, label: 'Conditional format' }); s = U.clone(S()); paintAll();
      UI.toast('Rule added for ' + v.range.toUpperCase());
    };
    const replaceAll = async () => {
      const g = rng(), whole = g.r0 === g.r1 && g.c0 === g.c1;
      const v = await UI.form({ title: 'Find and replace', ok: 'Replace all', fields: [{ name: 'f', label: 'Find', value: lastFind }, { name: 'r', label: 'Replace with', value: '' }, { name: 'mc', label: 'Match case', type: 'checkbox', value: false }, { name: 'ff', label: 'Also inside formulas', type: 'checkbox', value: false }], validate: (o) => o.f ? '' : 'Enter text to find' });
      if (!v) return;
      const rx = new RegExp(v.f.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), v.mc ? 'g' : 'gi'); let n = 0; const ch = {};
      Object.entries(s.cells).forEach(([a, raw]) => { const p = F.parseAddr(a); if (!whole && !inRange(rangeName(g), p.r, p.c)) return; const str = String(raw); if (str[0] === '=' && !v.ff) return; const out = str.replace(rx, () => { n++; return v.r; }); if (out !== str) ch[a] = out; });
      if (!n) return UI.toast('No matches for "' + v.f + '"');
      commit('Replace all', ch); UI.toast('Replaced ' + n + ' match' + (n === 1 ? '' : 'es'));
    };
    const dedupe = () => {
      const g = workRange(), rows = [], seen = new Set(); let removed = 0;
      for (let r = g.r0; r <= g.r1; r++) { const raw = [], fm = []; for (let c = g.c0; c <= g.c1; c++) { raw.push(s.cells[F.addr(r, c)]); fm.push(s.fmt[F.addr(r, c)]); } const key = raw.map((x, i) => F.format(ev.get(F.addr(r, g.c0 + i)))).join('\u0001'); if (raw.every((x) => x === undefined)) { rows.push({ r, raw, fm }); continue; } if (seen.has(key)) { removed++; continue; } seen.add(key); rows.push({ r, raw, fm }); }
      if (!removed) return UI.toast('No duplicate rows in ' + rangeName(g));
      const ch = {}, fc = {};
      for (let r = g.r0; r <= g.r1; r++) for (let c = g.c0; c <= g.c1; c++) { ch[F.addr(r, c)] = ''; fc[F.addr(r, c)] = null; }
      rows.forEach((row, i) => row.raw.forEach((v, j) => { const a = F.addr(g.r0 + i, g.c0 + j); ch[a] = v === undefined ? '' : F.shift(v, g.r0 + i - row.r, 0); fc[a] = row.fm[j]; }));
      commit('Remove duplicates', ch, fc); UI.toast('Removed ' + removed + ' duplicate row' + (removed === 1 ? '' : 's'));
    };
    const transpose = () => {
      const g = rng();
      if (g.r0 === g.r1 && g.c0 === g.c1) return UI.toast('Select a range to transpose');
      const h = g.r1 - g.r0, w = g.c1 - g.c0;
      if (g.r0 + w >= s.rows || g.c0 + h >= s.cols) return UI.toast('Not enough room to transpose here');
      const ch = {}, fc = {};
      for (let r = g.r0; r <= g.r1; r++) for (let c = g.c0; c <= g.c1; c++) { ch[F.addr(r, c)] = ''; fc[F.addr(r, c)] = null; }
      for (let r = g.r0; r <= g.r1; r++) for (let c = g.c0; c <= g.c1; c++) { const a = F.addr(g.r0 + (c - g.c0), g.c0 + (r - g.r0)); const raw = s.cells[F.addr(r, c)]; ch[a] = raw === undefined ? '' : String(raw)[0] === '=' ? F.format(ev.get(F.addr(r, c))) : raw; fc[a] = s.fmt[F.addr(r, c)]; }
      st.r2 = g.r0 + w; st.c2 = g.c0 + h; st.r = g.r0; st.c = g.c0;
      commit('Transpose', ch, fc);
    };
    const autofit = () => {
      const g = workRange(), cv = document.createElement('canvas').getContext('2d');
      cv.font = K.pref('sheetsFontSize') + 'px ' + getComputedStyle(document.body).fontFamily;
      const colW = Object.assign({}, s.colW);
      for (let c = g.c0; c <= g.c1; c++) { let w = cv.measureText(F.colName(c)).width; for (let r = 0; r < s.rows; r++) { const a = F.addr(r, c); if (s.cells[a] === undefined) continue; w = Math.max(w, cv.measureText(F.format(ev.get(a), (s.fmt[a] || {}).nf)).width * ((s.fmt[a] || {}).b ? 1.1 : 1)); } colW[c] = Math.round(U.clamp(w + 18, 40, 480)); }
      K.db.update('sheets', id, { colW }, { silent: true, label: 'Auto-fit columns' }); s = U.clone(S()); build();
    };
    const textToCols = async () => {
      const g = rng();
      const v = await UI.form({ title: 'Split text into columns', ok: 'Split', fields: [{ name: 'd', label: 'Separator', type: 'select', value: ',', options: [{ value: ',', label: 'Comma' }, { value: ';', label: 'Semicolon' }, { value: '\t', label: 'Tab' }, { value: ' ', label: 'Space' }, { value: '|', label: 'Pipe' }, { value: '-', label: 'Dash' }] }] });
      if (!v) return;
      const ch = {}; let n = 0;
      const r0 = g.r0 === g.r1 ? 0 : g.r0, r1 = g.r0 === g.r1 ? usedRange().r1 : g.r1;
      for (let r = r0; r <= r1; r++) { const raw = s.cells[F.addr(r, g.c0)]; if (raw === undefined || String(raw)[0] === '=') continue; const parts = String(raw).split(v.d).map((x) => x.trim()); if (parts.length < 2) continue; n++; parts.forEach((x, j) => { if (g.c0 + j < s.cols) ch[F.addr(r, g.c0 + j)] = x; }); }
      if (!n) return UI.toast('Nothing to split in column ' + F.colName(g.c0));
      commit('Split text', ch); UI.toast('Split ' + n + ' cell' + (n === 1 ? '' : 's'));
    };
    const fillSeries = async () => {
      const g = rng(), first = ev.get(F.addr(g.r0, g.c0));
      const down = g.r1 > g.r0 || g.c1 === g.c0;
      const v = await UI.form({ title: 'Fill series', ok: 'Fill', fields: [{ name: 'start', label: 'Start', type: 'number', value: typeof first === 'number' ? first : 1 }, { name: 'step', label: 'Step', type: 'number', value: 1 }, { name: 'n', label: 'How many cells', type: 'number', value: down ? Math.max(10, g.r1 - g.r0 + 1) : g.c1 - g.c0 + 1 }] });
      if (!v) return;
      const ch = {}, n = U.clamp(+v.n || 1, 1, 5000);
      for (let i = 0; i < n; i++) { const r = down ? g.r0 + i : g.r0, c = down ? g.c0 : g.c0 + i; if (r < s.rows && c < s.cols) ch[F.addr(r, c)] = String(Math.round(((+v.start || 0) + i * (+v.step || 0)) * 1e9) / 1e9); }
      commit('Fill series', ch);
    };
    const cleanText = (fn, label) => {
      const g = workRange(), ch = {};
      for (let r = g.r0; r <= g.r1; r++) for (let c = g.c0; c <= g.c1; c++) { const a = F.addr(r, c), raw = s.cells[a]; if (raw === undefined || String(raw)[0] === '=') continue; const out = fn(String(raw)); if (out !== raw) ch[a] = out; }
      if (!Object.keys(ch).length) return UI.toast('Nothing to change');
      commit(label, ch); UI.toast(label + ': ' + Object.keys(ch).length + ' cell' + (Object.keys(ch).length === 1 ? '' : 's'));
    };
    el.querySelector('[data-sum]').onclick = autoSum;
    el.querySelector('[data-data]').onclick = (e) => UI.menu(e.currentTarget, [
      { label: 'Conditional formatting…', icon: 'palette', run: addCond },
      { label: 'Clear conditional formatting' + ((s.cond || []).length ? ' (' + s.cond.length + ')' : ''), icon: 'eraser', run: () => { K.db.update('sheets', id, { cond: [] }, { silent: true, label: 'Clear rules' }); s = U.clone(S()); paintAll(); } },
      { label: 'Note on this cell… (Shift F2)', icon: 'notes', run: editNote },
      { label: 'Find and replace…', icon: 'search', run: replaceAll },
      '-',
      { label: 'Remove duplicate rows', icon: 'filter', run: dedupe },
      { label: 'Transpose selection', icon: 'refresh', run: transpose },
      { label: 'Split text into columns…', icon: 'table', run: textToCols },
      { label: 'Fill series…', icon: 'down', run: fillSeries },
      { label: 'Auto-fit column widths', icon: 'expand', run: autofit },
      '-',
      { label: 'Trim spaces', icon: 'eraser', run: () => cleanText((x) => x.replace(/\s+/g, ' ').trim(), 'Trim spaces') },
      { label: 'UPPER CASE', run: () => cleanText((x) => x.toUpperCase(), 'Upper case') },
      { label: 'lower case', run: () => cleanText((x) => x.toLowerCase(), 'Lower case') },
      { label: 'Proper Case', run: () => cleanText((x) => x.toLowerCase().replace(/(^|[\s\-'(])(\p{L})/gu, (m, a, b) => a + b.toUpperCase()), 'Proper case') }
    ]);

    /* charts from selection */
    const chart = () => {
      const g = rng();
      if (g.r1 - g.r0 < 1 && g.c1 - g.c0 < 1) return UI.toast('Select a range with labels in the first column and numbers next to it');
      const labels = [], series = [];
      const headerRow = typeof ev.get(F.addr(g.r0, g.c0 + 1 > g.c1 ? g.c0 : g.c0 + 1)) !== 'number';
      const multiCol = g.c1 > g.c0;
      const startR = headerRow ? g.r0 + 1 : g.r0;
      const valueCols = multiCol ? Array.from({ length: g.c1 - g.c0 }, (_, i) => g.c0 + 1 + i) : [g.c0];
      valueCols.forEach((c) => series.push({ name: headerRow ? F.format(ev.get(F.addr(g.r0, c))) : F.colName(c), vals: [] }));
      for (let r = startR; r <= g.r1; r++) {
        labels.push(multiCol ? F.format(ev.get(F.addr(r, g.c0))) : String(r + 1));
        valueCols.forEach((c, i) => { const v = ev.get(F.addr(r, c)); series[i].vals.push(typeof v === 'number' ? v : 0); });
      }
      const body = U.h('<div><div class="btn-row" style="margin-bottom:10px"><div class="seg sm"><button data-t="bar" class="on">Bar</button><button data-t="line">Line</button><button data-t="pie">Pie</button></div></div><div class="chart-box"></div></div>');
      const box = body.querySelector('.chart-box');
      const draw = (type) => { box.innerHTML = svgChart(type, labels, series); U.$$('[data-t]', body).forEach((b) => b.classList.toggle('on', b.dataset.t === type)); };
      body.addEventListener('click', (e) => { const b = e.target.closest('[data-t]'); if (b) draw(b.dataset.t); });
      draw('bar');
      UI.modal({ title: 'Chart', wide: true, body, actions: [{ label: 'Download SVG', onClick: () => { U.download(U.safeName(s.title) + '-chart.svg', box.innerHTML, 'image/svg+xml'); return false; } }, { label: 'Close', primary: true }] });
    };

    /* tabs */
    const openTab = (tid) => { if (tid !== id) location.hash = '#/sheets/' + tid; };
    const renameTab = async (tid) => {
      const t = K.db.get('sheets', tid);
      const v = await UI.prompt('Rename tab', B.name(t), { ok: 'Rename' });
      if (v === null || v === undefined || v === false) return;
      const problem = B.rename(tid, v);
      if (problem) UI.toast(problem, { error: true });
      else K.shell.render();
    };
    const deleteTab = async (tid) => {
      const t = K.db.get('sheets', tid), name = B.name(t);
      if (B.tabs(t).length < 2) return UI.toast('A spreadsheet needs at least one tab');
      if (K.pref('confirmDelete') && !(await UI.confirm('Delete the tab "' + name + '" and everything on it?', { title: 'Delete tab', ok: 'Delete', danger: true }))) return;
      const next = B.removeTab(tid);
      const show = tid === id || !K.db.get('sheets', id) ? next : id;
      if (show === K.shell.route.id) K.shell.render(); else location.hash = '#/sheets/' + show;
      UI.toast('Tab "' + name + '" deleted', { action: { label: 'Undo', run: () => K.shell.undo() } });
    };
    const tabMenu = (anchor, tid) => {
      const list = B.tabs(tid), i = list.findIndex((t) => t.id === tid);
      const items = [
        { label: 'Rename tab…', icon: 'edit', run: () => renameTab(tid) },
        { label: 'Duplicate tab', icon: 'copy', run: () => { const c = B.duplicateTab(tid); if (c) location.hash = '#/sheets/' + c.id; } }
      ];
      if (i > 0) items.push({ label: 'Move left', icon: 'left', run: () => { B.move(tid, -1); drawTabs(); } });
      if (i < list.length - 1) items.push({ label: 'Move right', icon: 'right', run: () => { B.move(tid, 1); drawTabs(); } });
      if (list.length > 1) items.push('-', { label: 'Delete tab', icon: 'trash', danger: true, run: () => deleteTab(tid) });
      UI.menu(anchor, items);
    };
    const tabList = el.querySelector('.st-list');
    const drawTabs = () => {
      tabList.innerHTML = B.tabs(id).map((t) => '<span class="st-tab' + (t.id === id ? ' on' : '') + '"><button class="st-name" role="tab" aria-selected="' + (t.id === id) + '" data-tab="' + t.id + '">' + esc(B.name(t)) + '</button>' + (t.id === id ? '<button class="st-more" data-tab-menu="' + t.id + '" title="Tab options" aria-label="Tab options">▾</button>' : '') + '</span>').join('');
      const on = tabList.querySelector('.st-tab.on');
      if (on) tabList.scrollLeft = Math.max(0, on.offsetLeft - tabList.offsetLeft - 40);
    };
    tabList.addEventListener('click', (e) => {
      const more = e.target.closest('[data-tab-menu]');
      if (more) { tabMenu(more, more.dataset.tabMenu); return; }
      const t = e.target.closest('[data-tab]');
      if (t) openTab(t.dataset.tab);
    });
    tabList.addEventListener('dblclick', (e) => { const t = e.target.closest('[data-tab]'); if (t) renameTab(t.dataset.tab); });
    tabList.addEventListener('contextmenu', (e) => { const t = e.target.closest('[data-tab]'); if (t) { e.preventDefault(); tabMenu(t, t.dataset.tab); } });
    el.querySelector('[data-tab-add]').onclick = () => { const t = B.add(id); location.hash = '#/sheets/' + t.id; };

    wrap.addEventListener('focus', () => {}, { once: true });
    drawTabs();
    build();
    setTimeout(() => { scrollTo(st.r2, st.c2); wrap.focus({ preventScroll: true }); }, 0);
    return () => {
      if (editing) endEdit(true, true);
      document.removeEventListener('copy', copyH);
      document.removeEventListener('cut', cutH);
      document.removeEventListener('paste', onPaste);
      document.removeEventListener('mouseup', up);
    };
  }
  let sheetClip = null;
  const lastBook = {}; // tab id -> spreadsheet id, so undoing "add tab" lands back on the spreadsheet

  const PAL = ['#2f5bea', '#0f9d76', '#d97706', '#dc2626', '#7c3aed', '#0891b2', '#db2777', '#4b5563'];
  function svgChart(type, labels, series) {
    const W = 760, H = 380, P = { l: 56, r: 16, t: 20, b: 56 };
    const iw = W - P.l - P.r, ih = H - P.t - P.b;
    const txt = (x, y, s, a = 'middle', extra = '') => '<text x="' + x + '" y="' + y + '" text-anchor="' + a + '" font-size="11" fill="#6b7280" font-family="sans-serif" ' + extra + '>' + esc(s) + '</text>';
    let out = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + W + ' ' + H + '"><rect width="' + W + '" height="' + H + '" fill="#fff"/>';
    if (type === 'pie') {
      const vals = series[0].vals.map((v) => Math.max(0, v));
      const tot = vals.reduce((a, b) => a + b, 0) || 1;
      let ang = -Math.PI / 2;
      const cx = 200, cy = H / 2, R = 150;
      vals.forEach((v, i) => {
        const a2 = ang + (v / tot) * Math.PI * 2;
        const large = a2 - ang > Math.PI ? 1 : 0;
        const p = (a) => (cx + R * Math.cos(a)).toFixed(1) + ' ' + (cy + R * Math.sin(a)).toFixed(1);
        out += vals.length === 1 ? '<circle cx="' + cx + '" cy="' + cy + '" r="' + R + '" fill="' + PAL[0] + '"/>' : '<path d="M' + cx + ' ' + cy + ' L' + p(ang) + ' A' + R + ' ' + R + ' 0 ' + large + ' 1 ' + p(a2) + 'Z" fill="' + PAL[i % PAL.length] + '" stroke="#fff" stroke-width="2"/>';
        ang = a2;
      });
      labels.forEach((l, i) => { out += '<rect x="400" y="' + (40 + i * 22) + '" width="12" height="12" fill="' + PAL[i % PAL.length] + '"/>' + txt(420, 50 + i * 22, l + ' — ' + F.format(vals[i]) + ' (' + ((vals[i] / tot) * 100).toFixed(1) + '%)', 'start', 'font-size="13" fill="#16181d"'); });
      return out + '</svg>';
    }
    const all = series.flatMap((s) => s.vals);
    let max = Math.max(0, ...all), min = Math.min(0, ...all);
    if (max === min) max = min + 1;
    const step = niceStep((max - min) / 5);
    max = Math.ceil(max / step) * step; min = Math.floor(min / step) * step;
    const y = (v) => P.t + ih - ((v - min) / (max - min)) * ih;
    for (let v = min; v <= max + 1e-9; v += step) out += '<line x1="' + P.l + '" x2="' + (W - P.r) + '" y1="' + y(v) + '" y2="' + y(v) + '" stroke="#e5e7eb"/>' + txt(P.l - 6, y(v) + 4, F.format(+v.toPrecision(10)), 'end');
    const n = labels.length, bw = iw / Math.max(1, n);
    labels.forEach((l, i) => { if (n <= 24 || i % Math.ceil(n / 24) === 0) out += txt(P.l + bw * i + bw / 2, H - P.b + 16, String(l).slice(0, 12)); });
    if (type === 'bar') {
      const gw = bw * 0.8 / series.length;
      series.forEach((s, si) => s.vals.forEach((v, i) => { const x = P.l + bw * i + bw * 0.1 + gw * si; out += '<rect x="' + x.toFixed(1) + '" y="' + Math.min(y(v), y(0)).toFixed(1) + '" width="' + Math.max(1, gw - 2).toFixed(1) + '" height="' + Math.abs(y(v) - y(0)).toFixed(1) + '" fill="' + PAL[si % PAL.length] + '"><title>' + esc(labels[i] + ': ' + v) + '</title></rect>'; }));
    } else {
      series.forEach((s, si) => {
        const pts = s.vals.map((v, i) => (P.l + bw * i + bw / 2).toFixed(1) + ',' + y(v).toFixed(1));
        out += '<polyline fill="none" stroke="' + PAL[si % PAL.length] + '" stroke-width="2.5" points="' + pts.join(' ') + '"/>';
        pts.forEach((p) => { const [x, yy] = p.split(','); out += '<circle cx="' + x + '" cy="' + yy + '" r="3" fill="' + PAL[si % PAL.length] + '"/>'; });
      });
    }
    out += '<line x1="' + P.l + '" x2="' + (W - P.r) + '" y1="' + y(0) + '" y2="' + y(0) + '" stroke="#9ca3af"/>';
    if (series.length > 1 || series[0].name) series.forEach((s, i) => { out += '<rect x="' + (P.l + i * 130) + '" y="' + (H - 22) + '" width="10" height="10" fill="' + PAL[i % PAL.length] + '"/>' + txt(P.l + i * 130 + 14, H - 13, s.name, 'start'); });
    return out + '</svg>';
  }
  function niceStep(x) { const p = 10 ** Math.floor(Math.log10(x || 1)); const f = x / p; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p; }

  K.register({
    key: 'sheets', title: 'Sheets', noun: 'Spreadsheet', icon: 'sheets', create: () => create(),
    render(view, r) {
      let cleanup;
      const B = K.book;
      const tab = r.id ? K.db.get('sheets', r.id) : null;
      if (r.id && !tab && lastBook[r.id] && lastBook[r.id] !== r.id && K.db.get('sheets', lastBook[r.id])) { location.replace('#/sheets/' + lastBook[r.id]); return () => {}; }
      UI.listDetail(view, {
        app: 'sheets', col: 'sheets', id: tab ? B.root(tab).id : r.id, empty: 'No spreadsheets',
        items: () => {
          /* one row per spreadsheet, newest edit on any of its tabs first */
          const all = K.db.all('sheets'), last = new Map();
          all.forEach((s) => { const k = B.isTab(s) ? s.book : s.id; last.set(k, Math.max(last.get(k) || 0, s.updated)); });
          return all.filter((s) => !B.isTab(s)).sort((a, b) => last.get(b.id) - last.get(a.id));
        },
        extraText: (s) => B.tabs(s).slice(1).map((t) => B.name(t) + ' ' + K.types.sheets.text(t)).join(' '),
        row: (s) => { const tabs = B.tabs(s), cells = tabs.reduce((n, t) => n + Object.keys(t.cells || {}).length, 0); return '<div class="lr-t">' + (s.pinned ? K.icon('pin') : '') + esc(s.title || 'Untitled') + '</div><div class="lr-s">' + U.ago(B.updated(s)) + ' · ' + (tabs.length > 1 ? tabs.length + ' tabs · ' : '') + cells + ' cells ' + UI.tagsHtml(s.tags) + '</div>'; },
        listTools: (box) => { const b = U.h('<button class="icon-btn" title="Import CSV">' + K.icon('upload') + '</button>'); b.onclick = importCsv; box.appendChild(b); },
        detail: (det, s, ctx) => { cleanup = detail(det, tab || s, ctx); }
      });
      return () => cleanup && cleanup();
    },
    docTitle: (id) => { const x = K.db.get('sheets', id); return x ? x.title || 'Untitled' : ''; },
    commands: [
      { title: 'Import CSV as spreadsheet', icon: 'upload', run: importCsv },
      { title: 'Export spreadsheet as Excel (.xlsx)', icon: 'download', when: () => K.shell.route.app === 'sheets' && K.db.get('sheets', K.shell.route.id), run: () => K.exp.sheetXlsx(K.db.get('sheets', K.shell.route.id)) },
      { title: 'Export spreadsheet as PDF', icon: 'download', when: () => K.shell.route.app === 'sheets' && K.db.get('sheets', K.shell.route.id), run: () => K.exp.sheetPdf(K.db.get('sheets', K.shell.route.id)) }
    ]
  });
  K.apps.sheets.svgChart = svgChart;
  K.apps.sheets.mapRefs = mapRefs;
})();
