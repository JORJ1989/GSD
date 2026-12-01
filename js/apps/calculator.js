/* Calculator: scientific expression calculator with history tape, unit converter, date calculator, loan calculator. */
(function () {
  'use strict';
  const U = K.util, UI = K.ui, esc = U.esc, F = K.formula;

  const UNITS = {
    Length: { m: 1, km: 1000, cm: 0.01, mm: 0.001, mi: 1609.344, yd: 0.9144, ft: 0.3048, in: 0.0254, nmi: 1852, ly: 9.4607304725808e15, au: 1.495978707e11, mil: 0.0000254 },
    Mass: { kg: 1, g: 0.001, mg: 1e-6, t: 1000, lb: 0.45359237, oz: 0.028349523125, st: 6.35029318, ct: 0.0002, 'US ton': 907.18474 },
    Volume: { L: 1, mL: 0.001, 'm³': 1000, gal: 3.785411784, qt: 0.946352946, pt: 0.473176473, cup: 0.2365882365, 'fl oz': 0.0295735295625, tbsp: 0.01478676478125, tsp: 0.00492892159375, 'imp gal': 4.54609 },
    Area: { 'm²': 1, 'km²': 1e6, 'cm²': 1e-4, ha: 1e4, acre: 4046.8564224, 'ft²': 0.09290304, 'mi²': 2589988.110336, 'in²': 0.00064516, 'yd²': 0.83612736 },
    Speed: { 'm/s': 1, 'km/h': 1 / 3.6, mph: 0.44704, knot: 0.514444444, 'ft/s': 0.3048 },
    Time: { s: 1, ms: 0.001, min: 60, h: 3600, day: 86400, week: 604800, year: 31557600 },
    Data: { B: 1, KB: 1e3, MB: 1e6, GB: 1e9, TB: 1e12, KiB: 1024, MiB: 1048576, GiB: 1073741824, bit: 0.125 },
    Temperature: { '°C': 'c', '°F': 'f', K: 'k' },
    Energy: { J: 1, kJ: 1000, cal: 4.184, kcal: 4184, Wh: 3600, kWh: 3.6e6 },
    Pressure: { Pa: 1, kPa: 1000, bar: 1e5, atm: 101325, psi: 6894.757293168, mmHg: 133.322387415 },
    Angle: { '°': 1, rad: 180 / Math.PI, grad: 0.9, turn: 360, arcmin: 1 / 60, arcsec: 1 / 3600 },
    Power: { W: 1, kW: 1000, MW: 1e6, hp: 745.699872, 'BTU/h': 0.29307107, 'kcal/h': 1.163 },
    Frequency: { Hz: 1, kHz: 1e3, MHz: 1e6, GHz: 1e9, rpm: 1 / 60 }
  };
  const convTemp = (v, a, b) => { const c = a === '°C' ? v : a === '°F' ? (v - 32) * 5 / 9 : v - 273.15; return b === '°C' ? c : b === '°F' ? c * 9 / 5 + 32 : c + 273.15; };
  K.convert = (cat, v, a, b) => (cat === 'Temperature' ? convTemp(v, a, b) : (v * UNITS[cat][a]) / UNITS[cat][b]);

  const st = { tab: 'calc', expr: '', cat: (K.db.settings && K.db.settings.calcCat) || 'Length', mem: 0, hi: -1 };
  if (!UNITS[st.cat]) st.cat = 'Length';
  /* Result display honoring precision and thousands-separator preferences */
  const fmtR = (v) => {
    if (typeof v !== 'number') return F.format(v);
    if (!isFinite(v)) return String(v);
    const r = parseFloat(v.toPrecision(K.pref('calcPrecision')));
    if (Math.abs(r) >= 1e15 || (Math.abs(r) < 1e-9 && r !== 0)) return r.toExponential(Math.min(10, K.pref('calcPrecision') - 1));
    return K.pref('calcThousands') ? r.toLocaleString(undefined, { maximumFractionDigits: 15 }) : String(r);
  };
  const bases = (v) => (typeof v === 'number' && Number.isInteger(v) && Math.abs(v) < 2 ** 53 && v !== 0 ? 'HEX ' + (v < 0 ? '-' : '') + Math.abs(v).toString(16).toUpperCase() + ' · OCT ' + (v < 0 ? '-' : '') + Math.abs(v).toString(8) + ' · BIN ' + (v < 0 ? '-' : '') + Math.abs(v).toString(2) : '');
  const KEYS = [
    ['sin(', 'fn'], ['cos(', 'fn'], ['tan(', 'fn'], ['(', 'fn'], [')', 'fn'],
    ['ln(', 'fn'], ['log(', 'fn'], ['√(', 'fn'], ['^', 'op'], ['!', 'fn'],
    ['7'], ['8'], ['9'], ['÷', 'op'], ['C', 'fn'],
    ['4'], ['5'], ['6'], ['×', 'op'], ['⌫', 'fn'],
    ['1'], ['2'], ['3'], ['−', 'op'], ['ans', 'fn'],
    ['0'], ['.'], ['π', 'fn'], ['+', 'op'], ['=', 'eq']
  ];

  function calcTab(box) {
    const deg = K.db.settings.calcMode !== 'rad';
    const el = U.h(`<div class="calc-wrap">
      <div class="calc">
        <div class="calc-disp"><input data-expr value="${esc(st.expr)}" placeholder="0" aria-label="Expression" autocomplete="off"><div class="res" data-res>&nbsp;</div><div class="bases" data-bases></div></div>
        <div class="toolbar" style="padding:6px 10px;min-height:0"><div class="seg sm"><button data-mode="deg" class="${deg ? 'on' : ''}">DEG</button><button data-mode="rad" class="${!deg ? 'on' : ''}">RAD</button></div>
          <div class="seg sm" data-memk><button data-m="mc" title="Clear memory">MC</button><button data-m="mr" title="Recall memory">MR</button><button data-m="m+" title="Add result to memory">M+</button><button data-m="m-" title="Subtract result from memory">M−</button></div><span class="muted sm" data-memv>${st.mem ? 'M = ' + esc(fmtR(st.mem)) : ''}</span><span class="grow"></span><button class="btn sm ghost" data-copy title="Copy result">${K.icon('copy')}Copy</button></div>
        <div class="calc-keys">${KEYS.map(([k, c]) => '<button class="' + (c || '') + '" data-k="' + esc(k) + '">' + esc(k.length > 1 ? k.replace(/\($/, '') : k) + '</button>').join('')}</div>
      </div>
      <div class="card"><div class="card-head"><h3>History</h3><button class="btn sm ghost" data-hnote title="Save history to a note">${K.icon('notes')}</button><button class="btn sm ghost" data-hcsv title="Export history CSV">${K.icon('download')}</button><button class="btn sm ghost" data-clear>Clear</button></div><div class="card-body calc-tape" data-tape></div></div>
    </div>`);
    box.appendChild(el);
    const inp = el.querySelector('[data-expr]'), res = el.querySelector('[data-res]'), tape = el.querySelector('[data-tape]');
    const hist = () => K.db.settings.calcHistory || [];
    const ans = () => (hist()[0] ? hist()[0].r : 0);
    const preview = () => {
      st.expr = inp.value;
      if (!inp.value.trim()) { res.innerHTML = '&nbsp;'; res.classList.remove('err'); return; }
      try { const v = F.calc(inp.value, { deg: K.db.settings.calcMode !== 'rad', ans: ans() }); res.textContent = '= ' + fmtR(v); el.querySelector('[data-bases]').textContent = bases(v); res.classList.remove('err'); } catch (e) { res.innerHTML = '&nbsp;'; el.querySelector('[data-bases]').textContent = ''; }
    };
    const evaluate = () => {
      if (!inp.value.trim()) return;
      try {
        const r = F.calc(inp.value, { deg: K.db.settings.calcMode !== 'rad', ans: ans() });
        const h = [{ e: inp.value, r }].concat(hist()).slice(0, K.pref('calcHistoryMax'));
        K.db.setSetting('calcHistory', h);
        res.textContent = fmtR(r);
        el.querySelector('[data-bases]').textContent = bases(r);
        res.classList.remove('err');
        inp.value = String(parseFloat(r.toPrecision(K.pref('calcPrecision'))));
        st.expr = inp.value;
        drawTape();
      } catch (e) { res.textContent = e instanceof F.Err ? (e.code.startsWith('#') ? 'Invalid expression' : e.code) : 'Invalid expression'; res.classList.add('err'); }
    };
    const drawTape = () => { tape.innerHTML = hist().length ? hist().map((h, i) => '<div class="tape-row" data-h="' + i + '"><small>' + esc(h.e) + '</small>' + esc(fmtR(h.r)) + '</div>').join('') : '<div class="muted sm">Calculations appear here. Click one to reuse it.</div>'; };
    drawTape();
    const insert = (s) => { const a = inp.selectionStart ?? inp.value.length, b = inp.selectionEnd ?? inp.value.length; inp.value = inp.value.slice(0, a) + s + inp.value.slice(b); inp.focus(); inp.setSelectionRange(a + s.length, a + s.length); preview(); };
    el.querySelector('.calc-keys').addEventListener('click', (e) => {
      const b = e.target.closest('[data-k]'); if (!b) return;
      const k = b.dataset.k;
      if (k === '=') evaluate();
      else if (k === 'C') { inp.value = ''; preview(); inp.focus(); }
      else if (k === '⌫') { const a = inp.selectionStart ?? inp.value.length; if (a > 0) { inp.value = inp.value.slice(0, a - 1) + inp.value.slice(a); inp.setSelectionRange(a - 1, a - 1); } inp.focus(); preview(); }
      else if (k === '√(') insert('sqrt(');
      else insert(k);
    });
    inp.addEventListener('input', preview);
    inp.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === '=') { e.preventDefault(); evaluate(); } if (e.key === 'Escape') { inp.value = ''; st.hi = -1; preview(); }
      if ((e.key === 'ArrowUp' || e.key === 'ArrowDown') && hist().length && (!inp.value || st.hi >= 0)) { e.preventDefault(); st.hi = U.clamp(st.hi + (e.key === 'ArrowUp' ? 1 : -1), -1, hist().length - 1); inp.value = st.hi < 0 ? '' : hist()[st.hi].e; preview(); }
      if (e.key.length === 1 && !e.ctrlKey && !e.metaKey) st.hi = -1; });
    tape.addEventListener('click', (e) => { const r = e.target.closest('[data-h]'); if (r) { if (e.shiftKey) insert(String(hist()[+r.dataset.h].r)); else inp.value = hist()[+r.dataset.h].e; inp.focus(); preview(); } });
    el.querySelector('[data-clear]').onclick = () => { K.db.setSetting('calcHistory', []); drawTape(); };
    el.querySelector('[data-hcsv]').onclick = () => U.download('calculator-history.csv', U.csvStringify([['Expression', 'Result']].concat(hist().map((h) => [h.e, h.r]))), 'text/csv');
    el.querySelector('[data-hnote]').onclick = () => { if (!hist().length) return UI.toast('History is empty'); const n = K.db.create('notes', { title: 'Calculations ' + U.today(), body: hist().slice().reverse().map((h) => '- `' + h.e + '` = **' + fmtR(h.r) + '**').join('\n') }, { label: 'Save calculations' }); UI.toast('Saved to note', { action: { label: 'Open', run: () => { location.hash = '#/notes/' + n.id; } } }); };
    const hb = U.h('<button class="btn sm ghost" title="Copy history as text">' + K.icon('copy') + '</button>');
    el.querySelector('[data-hcsv]').after(hb);
    hb.onclick = () => { if (!hist().length) return UI.toast('History is empty'); K.copyText(hist().slice().reverse().map((h) => h.e + ' = ' + fmtR(h.r)).join('\n')); };
    const memv = el.querySelector('[data-memv]');
    el.querySelector('[data-memk]').addEventListener('click', (e) => {
      const b = e.target.closest('[data-m]'); if (!b) return;
      const cur = () => { try { return F.calc(inp.value || '0', { deg: K.db.settings.calcMode !== 'rad', ans: ans() }); } catch (x) { return NaN; } };
      const m = b.dataset.m;
      if (m === 'mc') st.mem = 0;
      else if (m === 'mr') { insert(String(st.mem)); }
      else { const v = cur(); if (typeof v !== 'number' || isNaN(v)) return UI.toast('Nothing to store'); st.mem += m === 'm+' ? v : -v; }
      memv.textContent = st.mem ? 'M = ' + fmtR(st.mem) : '';
      inp.focus();
    });
    el.querySelector('[data-copy]').onclick = () => { const t = res.textContent.replace(/^=\s*/, '').trim(); if (navigator.clipboard && t) navigator.clipboard.writeText(t).then(() => UI.toast('Copied ' + t, { ms: 1200 }), () => {}); };
    el.querySelectorAll('[data-mode]').forEach((b) => (b.onclick = () => { K.db.setSetting('calcMode', b.dataset.mode); U.$$('[data-mode]', el).forEach((x) => x.classList.toggle('on', x === b)); preview(); }));
    preview();
    setTimeout(() => inp.focus(), 20);
  }

  function convTab(box) {
    const units = Object.keys(UNITS[st.cat]);
    const el = U.h(`<div class="page" style="max-width:640px"><div class="card"><div class="card-head"><h3>Unit converter</h3></div><div class="card-body">
      <label class="field" style="margin-bottom:12px"><span>Category</span><select class="inp" data-cat>${Object.keys(UNITS).map((c) => '<option' + (c === st.cat ? ' selected' : '') + '>' + c + '</option>').join('')}</select></label>
      <div class="conv-row"><input class="inp" data-a type="number" value="1" step="any" aria-label="From value"><select class="inp" data-ua>${units.map((u, i) => '<option' + (i === 0 ? ' selected' : '') + '>' + esc(u) + '</option>').join('')}</select></div>
      <div style="display:flex;justify-content:center;margin:-4px 0 6px"><button class="icon-btn" data-swap title="Swap units">${K.icon('sort')}</button></div>
      <div class="conv-row"><input class="inp" data-b type="number" step="any" aria-label="To value"><select class="inp" data-ub>${units.map((u, i) => '<option' + (i === 1 ? ' selected' : '') + '>' + esc(u) + '</option>').join('')}</select></div>
      <div style="display:flex;justify-content:flex-end;margin-top:8px"><button class="btn sm" data-ccopy>${K.icon('copy')}Copy result</button></div>
      <div class="muted sm" data-all style="margin-top:12px;line-height:1.8"></div>
    </div></div></div>`);
    box.appendChild(el);
    const a = el.querySelector('[data-a]'), b = el.querySelector('[data-b]'), ua = el.querySelector('[data-ua]'), ub = el.querySelector('[data-ub]');
    const fmt = (v) => (isFinite(v) ? parseFloat(v.toPrecision(10)).toString() : '');
    const fromA = () => { const v = parseFloat(a.value); b.value = isNaN(v) ? '' : fmt(K.convert(st.cat, v, ua.value, ub.value)); all(); };
    const fromB = () => { const v = parseFloat(b.value); a.value = isNaN(v) ? '' : fmt(K.convert(st.cat, v, ub.value, ua.value)); all(); };
    const all = () => { const v = parseFloat(a.value); el.querySelector('[data-all]').innerHTML = isNaN(v) ? '' : Object.keys(UNITS[st.cat]).filter((u) => u !== ua.value).map((u) => '<b>' + esc(fmt(K.convert(st.cat, v, ua.value, u))) + '</b> ' + esc(u)).join(' · '); };
    a.addEventListener('input', fromA); b.addEventListener('input', fromB);
    ua.addEventListener('change', fromA); ub.addEventListener('change', fromA);
    el.querySelector('[data-cat]').onchange = (e) => { st.cat = e.target.value; K.db.setSetting('calcCat', st.cat); K.shell.render(); };
    el.querySelector('[data-swap]').onclick = () => { const x = ua.value; ua.value = ub.value; ub.value = x; fromA(); };
    const ca = U.h('<button class="btn sm" style="margin-right:6px">' + K.icon('copy') + 'Copy all</button>'); el.querySelector('[data-ccopy]').before(ca);
    ca.onclick = () => { const v = parseFloat(a.value); if (isNaN(v)) return; K.copyText(Object.keys(UNITS[st.cat]).map((u) => fmt(K.convert(st.cat, v, ua.value, u)) + ' ' + u).join('\n')); };
    el.querySelector('[data-ccopy]').onclick = () => { if (b.value === '') return; K.copyText(a.value + ' ' + ua.value + ' = ' + b.value + ' ' + ub.value); };
    fromA();
  }

  function dateTab(box) {
    const el = U.h(`<div class="page" style="max-width:640px">
      <div class="card" style="margin-bottom:14px"><div class="card-head"><h3>Days between dates</h3></div><div class="card-body">
        <div class="conv-row"><input class="inp" type="date" data-d1 value="${U.today()}"><input class="inp" type="date" data-d2 value="${U.ymd(U.addDays(new Date(), 30))}"></div>
        <label class="field check"><input type="checkbox" data-biz><span>Count weekdays only</span></label>
        <div data-dres style="font-size:18px;font-weight:600;margin-top:10px"></div>
      </div></div>
      <div class="card" style="margin-bottom:14px"><div class="card-head"><h3>Time between two times</h3></div><div class="card-body">
        <div class="conv-row"><input class="inp" type="time" data-t1 value="09:00"><input class="inp" type="time" data-t2 value="17:30"><input class="inp" type="number" data-tbrk value="30" min="0" aria-label="Break minutes" title="Break (minutes)"></div>
        <div data-tres style="font-size:18px;font-weight:600;margin-top:4px"></div>
      </div></div>
      <div class="card" style="margin-bottom:14px"><div class="card-head"><h3>Add or subtract days</h3></div><div class="card-body">
        <div class="conv-row"><input class="inp" type="date" data-d3 value="${U.today()}"><input class="inp" type="number" data-n value="14" aria-label="Days"></div>
        <div data-ares style="font-size:18px;font-weight:600;margin-top:4px"></div>
      </div></div>
      <div class="card" style="margin-bottom:14px"><div class="card-head"><h3>Percentages</h3></div><div class="card-body">
        <div class="conv-row"><input class="inp" type="number" step="any" data-pa value="15" aria-label="Percent"><span style="align-self:center">% of</span><input class="inp" type="number" step="any" data-pb value="80" aria-label="Value"></div>
        <div data-pres style="font-size:16px;font-weight:600;margin:4px 0 12px"></div>
        <div class="conv-row"><input class="inp" type="number" step="any" data-pc value="80" aria-label="From"><span style="align-self:center">to</span><input class="inp" type="number" step="any" data-pd value="100" aria-label="To"></div>
        <div data-pchg style="font-size:16px;font-weight:600;margin-top:4px"></div>
      </div></div>
      <div class="card"><div class="card-head"><h3>Loan / mortgage payment</h3></div><div class="card-body">
        <div class="form-grid">
          ${UI.fieldHtml({ name: 'p', label: 'Principal', type: 'number', value: 250000 })}
          ${UI.fieldHtml({ name: 'r', label: 'Annual rate %', type: 'number', value: 5.5, step: 'any' })}
          ${UI.fieldHtml({ name: 'y', label: 'Years', type: 'number', value: 30 })}
        </div>
        <div data-lres style="font-size:16px;font-weight:600;margin-top:12px;line-height:1.6"></div>
      </div></div>
    </div>`);
    box.appendChild(el);
    const q = (s) => el.querySelector(s);
    const diff = () => {
      const a = U.parseYmd(q('[data-d1]').value), b = U.parseYmd(q('[data-d2]').value);
      if (!a || !b) return (q('[data-dres]').textContent = '');
      let n = Math.round((b - a) / 86400000);
      if (q('[data-biz]').checked) { let c = 0; const s = n >= 0 ? 1 : -1; for (let d = new Date(a); s > 0 ? d < b : d > b; d = U.addDays(d, s)) { if (d.getDay() % 6 !== 0) c += s; } n = c; }
      const w = Math.floor(Math.abs(n) / 7), r = Math.abs(n) % 7;
      q('[data-dres]').textContent = n + ' days' + (q('[data-biz]').checked ? ' (weekdays)' : Math.abs(n) >= 7 ? ' · ' + w + ' weeks ' + r + ' days' : '');
    };
    const tdiff = () => { const [h1, m1] = (q('[data-t1]').value || '0:0').split(':').map(Number), [h2, m2] = (q('[data-t2]').value || '0:0').split(':').map(Number); let m = h2 * 60 + m2 - (h1 * 60 + m1); if (m < 0) m += 1440; m = Math.max(0, m - (+q('[data-tbrk]').value || 0)); q('[data-tres]').textContent = Math.floor(m / 60) + ' h ' + (m % 60) + ' min (' + (Math.round((m / 60) * 100) / 100) + ' h' + (+q('[data-tbrk]').value ? ', after break' : '') + ')'; };
    const add = () => { const a = U.parseYmd(q('[data-d3]').value); const n = parseInt(q('[data-n]').value, 10); q('[data-ares]').textContent = a && !isNaN(n) ? U.fmtDay(U.addDays(a, n)) + ' (' + U.ymd(U.addDays(a, n)) + ')' : ''; };
    const loan = () => {
      const P = +q('[name=p]').value, r = +q('[name=r]').value / 1200, n = +q('[name=y]').value * 12;
      if (!(P > 0) || !(n > 0)) return (q('[data-lres]').textContent = '');
      const m = r ? (P * r) / (1 - Math.pow(1 + r, -n)) : P / n;
      q('[data-lres]').innerHTML = 'Monthly payment: ' + F.format(m, 'cur') + '<br><span class="muted sm" style="font-weight:400">Total paid ' + F.format(m * n, 'cur') + ' · Interest ' + F.format(m * n - P, 'cur') + '</span>';
    };
    const pct = () => {
      const a = +q('[data-pa]').value, b = +q('[data-pb]').value, c = +q('[data-pc]').value, d = +q('[data-pd]').value;
      q('[data-pres]').textContent = isFinite(a * b) ? a + '% of ' + b + ' = ' + fmtR(a * b / 100) : '';
      q('[data-pchg]').textContent = c ? 'Change ' + (d - c >= 0 ? '+' : '') + fmtR((d - c) / Math.abs(c) * 100) + '% (' + (d - c >= 0 ? '+' : '') + fmtR(d - c) + ')' : '';
    };
    el.addEventListener('input', () => { diff(); add(); loan(); pct(); tdiff(); });
    el.addEventListener('change', () => { diff(); add(); loan(); pct(); tdiff(); });
    diff(); add(); loan(); pct(); tdiff();
  }

  function everydayTab(box) {
    const money = (v) => F.format(v, 'cur');
    const card = (title, inner, out) => '<div class="card" style="margin-bottom:14px"><div class="card-head"><h3>' + title + '</h3></div><div class="card-body"><div class="form-grid">' + inner + '</div><div data-' + out + ' style="font-size:16px;font-weight:600;margin-top:10px;line-height:1.6"></div></div></div>';
    const n = (name, label, value, step) => UI.fieldHtml({ name, label, type: 'number', value, step: step || 'any' });
    const el = U.h('<div class="page" style="max-width:640px">' +
      card('Tip and bill split', n('bill', 'Bill', 84.5) + n('tip', 'Tip %', 12) + n('ppl', 'People', 3, 1), 'tipres') +
      card('Discount and sales tax', n('price', 'Price', 120) + n('disc', 'Discount %', 25) + n('tax', 'Tax %', 8), 'discres') +
      card('Savings growth (compound interest)', n('start', 'Starting amount', 1000) + n('monthly', 'Monthly deposit', 200) + n('rate', 'Annual return %', 5) + n('years', 'Years', 10, 1), 'growres') +
      card('Which is cheaper? (unit price)', n('pa', 'Price A', 3.49) + n('qa', 'Size A', 500) + n('pb', 'Price B', 5.99) + n('qb', 'Size B', 1000), 'unitres') +
      card('Fuel cost for a trip', n('dist', 'Distance (km)', 250) + n('cons', 'Use (L or kWh per 100 km)', 6.5) + n('fprice', 'Price per L or kWh', 1.75) + n('fppl', 'Split between', 1, 1), 'fuelres') +
      card('Age and next birthday', UI.fieldHtml({ name: 'born', label: 'Date of birth', type: 'date', value: '1990-06-15' }), 'ageres') +
      '</div>');
    box.appendChild(el);
    const v = (k) => +el.querySelector('[name=' + k + ']').value || 0;
    const set = (k, h) => { el.querySelector('[data-' + k + ']').innerHTML = h; };
    const calc = () => {
      const tip = v('bill') * v('tip') / 100, tot = v('bill') + tip, ppl = Math.max(1, Math.round(v('ppl')));
      set('tipres', 'Tip ' + money(tip) + ' · Total ' + money(tot) + '<br>Each pays ' + money(tot / ppl) + (ppl > 1 ? ' <span class="muted sm">(round up: ' + money(Math.ceil(tot / ppl)) + ')</span>' : ''));
      const after = v('price') * (1 - v('disc') / 100), withTax = after * (1 + v('tax') / 100);
      set('discres', 'You save ' + money(v('price') - after) + ' · Price ' + money(after) + '<br>With tax ' + money(withTax));
      const r = v('rate') / 1200, m = Math.round(v('years') * 12); let bal = v('start'); for (let i = 0; i < m; i++) bal = bal * (1 + r) + v('monthly');
      const paid = v('start') + v('monthly') * m;
      set('growres', 'After ' + v('years') + ' years: ' + money(bal) + '<br><span class="muted sm" style="font-weight:400">You put in ' + money(paid) + ' · growth ' + money(bal - paid) + '</span>');
      const ua = v('qa') ? v('pa') / v('qa') : Infinity, ub = v('qb') ? v('pb') / v('qb') : Infinity;
      set('unitres', isFinite(ua) && isFinite(ub) ? (ua === ub ? 'Same price per unit' : (ua < ub ? 'A' : 'B') + ' is cheaper by ' + fmtR(Math.abs(ua - ub) / Math.max(ua, ub) * 100) + '%') + '<br><span class="muted sm" style="font-weight:400">A ' + money(ua * 100) + ' per 100 · B ' + money(ub * 100) + ' per 100</span>' : '');
      const cost = v('dist') / 100 * v('cons') * v('fprice'), fp = Math.max(1, Math.round(v('fppl')));
      set('fuelres', 'Trip cost ' + money(cost) + (fp > 1 ? ' · each ' + money(cost / fp) : '') + '<br><span class="muted sm" style="font-weight:400">Return trip ' + money(cost * 2) + '</span>');
      const b = U.parseYmd(el.querySelector('[name=born]').value);
      if (b) { const now = new Date(); let y = now.getFullYear() - b.getFullYear(); let nb = new Date(now.getFullYear(), b.getMonth(), b.getDate()); if (nb < new Date(now.getFullYear(), now.getMonth(), now.getDate())) { nb = new Date(now.getFullYear() + 1, b.getMonth(), b.getDate()); } if (now < new Date(now.getFullYear(), b.getMonth(), b.getDate())) y--; const days = Math.round((nb - new Date(now.getFullYear(), now.getMonth(), now.getDate())) / 864e5); const lived = Math.floor((now - b) / 864e5); set('ageres', y + ' years old · ' + lived.toLocaleString() + ' days<br>Next birthday ' + (days === 0 ? 'today 🎉' : 'in ' + days + ' days (' + U.DAYS[nb.getDay()] + ')')); } else set('ageres', '');
    };
    el.addEventListener('input', calc); calc();
  }

  K.register({
    key: 'calculator', title: 'Calculator', icon: 'calculator', manualRefresh: true,
    render(view) {
      const wrap = U.h('<div><div class="toolbar"><div class="seg"><button data-t="calc">Calculator</button><button data-t="conv">Converter</button><button data-t="date">Dates &amp; loans</button><button data-t="every">Everyday</button></div></div><div data-body></div></div>');
      view.appendChild(wrap);
      U.$$('[data-t]', wrap).forEach((b) => { b.classList.toggle('on', b.dataset.t === st.tab); b.onclick = () => { st.tab = b.dataset.t; K.shell.render(); }; });
      const body = wrap.querySelector('[data-body]');
      if (st.tab === 'conv') convTab(body); else if (st.tab === 'date') dateTab(body); else if (st.tab === 'every') everydayTab(body); else calcTab(body);
    },
    onChange() {}
  });
})();
