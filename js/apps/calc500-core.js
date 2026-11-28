/* Calculator: 500 extra tools. This file is the engine and the panel; calc500-a/b/c.js register the tools.
   A tool is add(category, name, spec, fn). spec is a semicolon list of  key[type]:Label=default
     type: none = number, * = list of numbers, $ = text, @ = pick one (default holds options split by |)
   fn(values) returns a number, text, yes/no, a list of numbers, a list of [label, value] pairs or an object.
   No eval and no new Function: every tool is a real function, so the strict CSP is fine.
   The panel appears at the bottom of the Calculator tab. Results can be put into the expression field or added to history.
   Load after calculator.js and misc-plus.js. */
(function () {
  'use strict';
  const U = K.util, esc = U.esc;
  const C = (K.calc500 = { tools: [], cats: [], byName: {} });
  const h = (C.h = {});

  /* ---------- helpers shared by the tool files ---------- */
  h.PI = Math.PI;
  h.rad = (d) => (d * Math.PI) / 180;
  h.deg = (r) => (r * 180) / Math.PI;
  h.sum = (a) => a.reduce((x, y) => x + y, 0);
  h.mean = (a) => h.sum(a) / a.length;
  h.sorted = (a) => a.slice().sort((x, y) => x - y);
  h.median = (a) => { const s = h.sorted(a), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
  h.variance = (a, pop) => { const m = h.mean(a); return h.sum(a.map((x) => (x - m) * (x - m))) / (a.length - (pop ? 0 : 1)); };
  h.sd = (a, pop) => Math.sqrt(h.variance(a, pop));
  h.quantile = (a, q) => { const s = h.sorted(a), p = (s.length - 1) * q, lo = Math.floor(p), hi = Math.ceil(p); return s[lo] + (s[hi] - s[lo]) * (p - lo); };
  h.mode = (a) => { const m = new Map(); a.forEach((x) => m.set(x, (m.get(x) || 0) + 1)); const top = Math.max(...m.values()); return [...m].filter((e) => e[1] === top).map((e) => e[0]); };
  h.gcd = (a, b) => { a = Math.abs(Math.round(a)); b = Math.abs(Math.round(b)); while (b) { [a, b] = [b, a % b]; } return a; };
  h.lcm = (a, b) => (a && b ? Math.abs(a * b) / h.gcd(a, b) : 0);
  h.isPrime = (n) => { n = Math.round(n); if (n < 2) return false; if (n < 4) return true; if (n % 2 === 0 || n % 3 === 0) return false; for (let i = 5; i * i <= n; i += 6) if (n % i === 0 || n % (i + 2) === 0) return false; return true; };
  h.factor = (n) => { n = Math.round(Math.abs(n)); const f = []; for (let p = 2; p * p <= n; p++) while (n % p === 0) { f.push(p); n /= p; } if (n > 1) f.push(n); return f; };
  h.divisors = (n) => { n = Math.round(Math.abs(n)); const d = []; for (let i = 1; i * i <= n; i++) if (n % i === 0) { d.push(i); if (i !== n / i) d.push(n / i); } return h.sorted(d); };
  h.fact = (n) => { n = Math.round(n); if (n < 0 || n > 170) throw new Error('Use a whole number from 0 to 170'); let r = 1; for (let i = 2; i <= n; i++) r *= i; return r; };
  h.nCr = (n, k) => { n = Math.round(n); k = Math.round(k); if (k < 0 || k > n) return 0; k = Math.min(k, n - k); let r = 1; for (let i = 1; i <= k; i++) r = (r * (n - k + i)) / i; return Math.round(r); };
  h.nPr = (n, k) => { n = Math.round(n); k = Math.round(k); if (k < 0 || k > n) return 0; let r = 1; for (let i = 0; i < k; i++) r *= n - i; return r; };
  h.fib = (n) => { n = Math.round(n); let a = 0, b = 1; for (let i = 0; i < n; i++) [a, b] = [b, a + b]; return a; };
  h.round = (x, d) => { const m = Math.pow(10, d == null ? 10 : d); return Math.round(x * m) / m; };
  h.clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
  h.erf = (x) => { const t = 1 / (1 + 0.3275911 * Math.abs(x)); const y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x); return x >= 0 ? y : -y; };
  h.ncdf = (z) => 0.5 * (1 + h.erf(z / Math.SQRT2));
  h.lgamma = (x) => { const c = [76.18009172947146, -86.50532032941677, 24.01409824083091, -1.231739572450155, 0.1208650973866179e-2, -0.5395239384953e-5]; let y = x, t = x + 5.5; t -= (x + 0.5) * Math.log(t); let s = 1.000000000190015; for (let j = 0; j < 6; j++) s += c[j] / ++y; return -t + Math.log((2.5066282746310005 * s) / x); };
  h.gamma = (x) => (x > 0 ? Math.exp(h.lgamma(x)) : NaN);
  h.daysIn = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate();
  h.leap = (y) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
  h.D = (s) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s).trim()); if (!m) throw new Error('Use a date like 2026-11-27'); return Date.UTC(+m[1], +m[2] - 1, +m[3]); };
  h.iso = (t) => new Date(t).toISOString().slice(0, 10);
  h.DAY = 86400000;
  h.pad = (n, w) => String(n).padStart(w || 2, '0');

  /* ---------- registry ---------- */
  const SPEC = /^([A-Za-z0-9_]+)([*$@]?):(.*?)([*$@]?)(?:=(.*))?$/;
  C.add = (cat, name, spec, fn, note) => {
    if (C.byName[name]) throw new Error('duplicate calculator tool: ' + name);
    const args = (spec || '').split(';').map((s) => s.trim()).filter(Boolean).map((s) => {
      const m = SPEC.exec(s); if (!m) throw new Error('bad spec for ' + name + ': ' + s);
      const a = { key: m[1], type: m[2] || m[4], label: m[3].trim(), def: m[5] == null ? '' : m[5] };
      if (a.type === '@') { a.options = a.def.split('|'); a.def = a.options[0]; }
      return a;
    });
    const t = { id: C.tools.length, cat, name, args, fn, note: note || '' };
    C.tools.push(t); C.byName[name] = t; if (!C.cats.includes(cat)) C.cats.push(cat);
    return t;
  };
  C.parseList = (s) => String(s).split(/[\s,;]+/).filter(Boolean).map(Number);
  C.defaults = (t) => { const o = {}; t.args.forEach((a) => { o[a.key] = a.def; }); return o; };
  C.coerce = (t, raw) => {
    const v = {};
    t.args.forEach((a) => {
      const r = raw[a.key] != null ? raw[a.key] : a.def;
      if (a.type === '$' || a.type === '@') v[a.key] = String(r);
      else if (a.type === '*') { const l = C.parseList(r); if (!l.length || l.some((x) => !isFinite(x))) throw new Error('Enter numbers for ' + a.label + ', separated by commas'); v[a.key] = l; }
      else { const n = Number(String(r).trim()); if (String(r).trim() === '' || !isFinite(n)) throw new Error('Enter a number for ' + a.label); v[a.key] = n; }
    });
    return v;
  };
  C.fmt = (n) => { if (typeof n !== 'number') return String(n); if (!isFinite(n)) return String(n); if (n !== 0 && (Math.abs(n) < 1e-9 || Math.abs(n) >= 1e15)) return n.toExponential(8).replace(/\.?0+e/, 'e'); return String(parseFloat(n.toPrecision(12))); };
  /* run: returns { rows:[[label,value]], num:number|null, text } */
  C.run = (t, raw) => {
    const v = C.coerce(t, raw || {});
    const r = t.fn(v);
    const cell = (x) => (typeof x === 'number' ? C.fmt(x) : typeof x === 'boolean' ? (x ? 'Yes' : 'No') : Array.isArray(x) ? x.map(cell).join(', ') : String(x));
    if (typeof r === 'number') { if (isNaN(r)) throw new Error('No result for these values'); return { num: r, text: C.fmt(r), rows: null }; }
    if (typeof r === 'boolean') return { num: null, text: r ? 'Yes' : 'No', rows: null };
    if (typeof r === 'string') return { num: null, text: r, rows: null };
    if (Array.isArray(r) && r.length && r.every((x) => Array.isArray(x) && x.length === 2 && typeof x[0] === 'string')) return { num: typeof r[0][1] === 'number' ? r[0][1] : null, text: '', rows: r.map((x) => [x[0], cell(x[1]), typeof x[1] === 'number' ? x[1] : null]) };
    if (Array.isArray(r)) return { num: null, text: r.map(cell).join(', '), rows: null };
    if (r && typeof r === 'object') { const e = Object.entries(r); return { num: typeof e[0][1] === 'number' ? e[0][1] : null, text: '', rows: e.map(([k, x]) => [k, cell(x), typeof x === 'number' ? x : null]) }; }
    throw new Error('No result');
  };

  /* ---------- panel ---------- */
  const st = { q: '', cat: 'All', id: -1, vals: {}, last: null };
  const store = () => { const s = K.db.settings.calc500 || {}; return { fav: s.fav || [], recent: s.recent || [] }; };
  const save = (o) => { try { K.db.setSetting('calc500', o); } catch (e) { /* ignore */ } };
  const hist = () => K.db.settings.calcHistory || [];
  C.store = store;

  function list(root) {
    const s = store(), q = st.q.trim().toLowerCase();
    let ts = C.tools;
    if (st.cat === 'Favorites') ts = ts.filter((t) => s.fav.includes(t.name));
    else if (st.cat === 'Recent') ts = s.recent.map((n) => C.byName[n]).filter(Boolean);
    else if (st.cat !== 'All') ts = ts.filter((t) => t.cat === st.cat);
    if (q) ts = ts.filter((t) => (t.name + ' ' + t.cat + ' ' + t.args.map((a) => a.label).join(' ')).toLowerCase().includes(q));
    const box = root.querySelector('[data-cxlist]');
    box.innerHTML = ts.length ? ts.slice(0, 150).map((t) => '<button class="btn sm ghost" style="display:block;width:100%;text-align:left;padding:4px 8px;' + (t.id === st.id ? 'background:var(--accent-soft,#e8f0ff)' : '') + '" data-cxid="' + t.id + '">' + (s.fav.includes(t.name) ? '★ ' : '') + esc(t.name) + ' <span class="muted sm">' + esc(t.cat) + '</span></button>').join('') + (ts.length > 150 ? '<div class="muted sm" style="padding:6px 8px">' + (ts.length - 150) + ' more. Type to narrow the list.</div>' : '') : '<div class="muted sm" style="padding:8px">Nothing matches.</div>';
    root.querySelector('[data-cxcount]').textContent = ts.length + ' of ' + C.tools.length;
  }
  function detail(root) {
    const box = root.querySelector('[data-cxdet]'), t = C.tools[st.id], s = store();
    if (!t) { box.innerHTML = '<div class="muted sm">Pick a tool from the list. Every tool has sensible starting values, so you can press Calculate straight away.</div>'; return; }
    st.vals = st.vals && st.vals._id === t.id ? st.vals : Object.assign(C.defaults(t), { _id: t.id });
    box.innerHTML = '<div style="display:flex;gap:6px;align-items:center;margin-bottom:6px"><b>' + esc(t.name) + '</b><span class="muted sm">' + esc(t.cat) + '</span><span class="grow" style="flex:1"></span><button class="btn sm ghost" data-cxfav title="Favorite">' + (s.fav.includes(t.name) ? '★' : '☆') + '</button></div>' +
      (t.note ? '<div class="muted sm" style="margin-bottom:6px">' + esc(t.note) + '</div>' : '') +
      t.args.map((a) => '<label style="display:block;margin-bottom:6px"><span class="muted sm">' + esc(a.label) + '</span><br>' + (a.type === '@' ? '<select data-cxarg="' + a.key + '">' + a.options.map((o) => '<option' + (String(st.vals[a.key]) === o ? ' selected' : '') + '>' + esc(o) + '</option>').join('') + '</select>' : '<input data-cxarg="' + a.key + '" value="' + esc(st.vals[a.key]) + '" style="width:100%" autocomplete="off">') + '</label>').join('') +
      '<div style="display:flex;gap:6px;flex-wrap:wrap"><button class="btn sm primary" data-cxgo>Calculate</button><button class="btn sm" data-cxuse disabled>Use in calculator</button><button class="btn sm" data-cxhist disabled>Add to history</button><button class="btn sm ghost" data-cxcopy disabled>Copy</button></div><div data-cxout style="margin-top:8px" aria-live="polite"></div>';
    calc(root, true);
  }
  function calc(root, quiet) {
    const t = C.tools[st.id]; if (!t) return;
    const out = root.querySelector('[data-cxout]'), set = (x, v) => { const b = root.querySelector(x); if (b) b.disabled = !v; };
    root.querySelectorAll('[data-cxarg]').forEach((e) => { st.vals[e.dataset.cxarg] = e.value; });
    try {
      const r = C.run(t, st.vals); st.last = { t, r };
      out.innerHTML = r.rows ? '<table style="border-collapse:collapse;width:100%">' + r.rows.map((x) => '<tr><td class="muted sm" style="padding:2px 8px 2px 0">' + esc(x[0]) + '</td><td style="font-weight:600;word-break:break-word">' + esc(x[1]) + '</td></tr>').join('') + '</table>' : '<div style="font-size:1.25em;font-weight:600;word-break:break-word" data-cxres>' + esc(r.text) + '</div>';
      set('[data-cxuse]', r.num != null); set('[data-cxhist]', r.num != null); set('[data-cxcopy]', true);
      if (!quiet) { const s = store(); s.recent = [t.name].concat(s.recent.filter((n) => n !== t.name)).slice(0, 25); save(s); }
    } catch (e) { st.last = null; out.innerHTML = '<div style="color:var(--danger,#dc2626)">' + esc(e && e.message ? e.message : 'Could not calculate') + '</div>'; set('[data-cxuse]', false); set('[data-cxhist]', false); set('[data-cxcopy]', false); }
  }
  const textOf = (l) => (l.r.rows ? l.r.rows.map((x) => x[0] + ': ' + x[1]).join('\n') : l.r.text);
  C.mount = (host) => {
    if (!host || host.querySelector('[data-cx500]')) return;
    const cats = ['All', 'Favorites', 'Recent'].concat(C.cats);
    const root = U.h('<div class="card" data-cx500 style="margin-top:14px;grid-column:1/-1;box-sizing:border-box;min-width:0"><div class="card-head"><h3>' + C.tools.length + ' more tools</h3><span class="muted sm" data-cxcount></span><span class="grow" style="flex:1"></span></div><div class="card-body"><div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:8px"><input data-cxq placeholder="Search tools: area, mortgage, prime, bmi, kelvin…" aria-label="Search tools" style="flex:1;min-width:180px" autocomplete="off"><select data-cxcat aria-label="Category">' + cats.map((c) => '<option>' + esc(c) + '</option>').join('') + '</select></div><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,220px),1fr));gap:12px"><div data-cxlist style="max-height:300px;overflow:auto;border:1px solid var(--line,#ddd);border-radius:8px"></div><div data-cxdet></div></div></div></div>');
    host.appendChild(root);
    root.querySelector('[data-cxcat]').value = st.cat; root.querySelector('[data-cxq]').value = st.q;
    root.querySelector('[data-cxq]').addEventListener('input', (e) => { st.q = e.target.value; list(root); });
    root.querySelector('[data-cxcat]').addEventListener('change', (e) => { st.cat = e.target.value; list(root); });
    root.addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.cxid != null) { st.id = +b.dataset.cxid; st.vals = {}; list(root); detail(root); return; }
      if (b.hasAttribute('data-cxgo')) return calc(root);
      const t = C.tools[st.id];
      if (b.hasAttribute('data-cxfav') && t) { const s = store(); s.fav = s.fav.includes(t.name) ? s.fav.filter((n) => n !== t.name) : s.fav.concat(t.name); save(s); b.textContent = s.fav.includes(t.name) ? '★' : '☆'; list(root); return; }
      if (!st.last) return;
      if (b.hasAttribute('data-cxuse')) { const inp = document.querySelector('input[data-expr]'); if (inp && st.last.r.num != null) { inp.value = String(parseFloat(st.last.r.num.toPrecision(12))); inp.dispatchEvent(new Event('input', { bubbles: true })); inp.focus(); K.ui.toast('Placed in the calculator'); } }
      if (b.hasAttribute('data-cxhist') && st.last.r.num != null) { const args = st.last.t.args.map((a) => st.vals[a.key]).join(', '); const hh = [{ e: st.last.t.name + '(' + args + ')', r: st.last.r.num }].concat(hist()).slice(0, K.pref ? K.pref('calcHistoryMax') || 100 : 100); K.db.setSetting('calcHistory', hh); K.ui.toast('Added to history'); try { K.shell.render(); } catch (x) { /* ignore */ } }
      if (b.hasAttribute('data-cxcopy')) { const tx = textOf(st.last); try { navigator.clipboard.writeText(tx).then(() => K.ui.toast('Copied'), () => K.ui.toast('Copy was blocked')); } catch (x) { K.ui.toast('Copy was blocked'); } }
    });
    root.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.matches('[data-cxarg]')) { e.preventDefault(); calc(root); } });
    list(root); detail(root);
  };
  C.open = () => { try { if (location.hash !== '#/calculator') location.hash = '#/calculator'; } catch (e) { /* ignore */ } setTimeout(() => { const el = document.querySelector('[data-cx500]'); if (el && el.scrollIntoView) el.scrollIntoView({ block: 'start' }); const q = document.querySelector('[data-cxq]'); if (q) q.focus(); }, 250); };

  /* ---------- hook into the calculator view ---------- */
  const scan = () => { const w = document.querySelector('#view .calc-wrap'); if (w && C.tools.length) C.mount(w); };
  C.scan = scan;
  if (typeof document !== 'undefined' && typeof MutationObserver !== 'undefined') {
    let q = 0; const queue = () => { clearTimeout(q); q = setTimeout(scan, 40); };
    new MutationObserver(queue).observe(document.getElementById('view') || document.body, { childList: true, subtree: true });
    setTimeout(scan, 300);
  }
  if (K.gx && K.gx.cmd) K.gx.cmd({ title: 'Calculator: open the extra tools', icon: 'calc', group: 'Calculator', run: C.open });
})();
