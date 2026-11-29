/* Sheets Power (formulas): a formula parser that keeps source positions, plain-English explanation (3), unit tracking (4),
   hard-coded number detector (17), formula block library (2), formula linter (21), what-if probe (22),
   assumptions and source register (23), formula search by meaning (24), reference rename across sheets (25). */
(function () {
  'use strict';
  const PW = K.power; if (!PW) return;
  const U = K.util, UI = K.ui, F = K.formula, esc = U.esc, fld = PW.fld;
  const sheetNow = () => { const sid = PW.sid(); return { sid, s: PW.ensure(sid) }; };
  const need = () => { const o = sheetNow(); if (!o.s) UI.toast('Open a spreadsheet first', { error: true }); return o.s ? o : null; };
  const isF = (raw) => typeof raw === 'string' && raw[0] === '=';
  const norm = (a) => String(a).replace(/\$/g, '').toUpperCase();

  /* ---------- parser with positions ---------- */
  PW.tok = (raw) => {
    const src = raw, t = []; let i = src[0] === '=' ? 1 : 0;
    while (i < src.length) {
      const c = src[i]; if (/\s/.test(c)) { i++; continue; }
      const st = i, rest = src.slice(i);
      if (c === '"') { let j = i + 1; while (j < src.length) { if (src[j] === '"') { if (src[j + 1] === '"') { j += 2; continue; } break; } j++; } if (src[j] !== '"') throw new Error('Unclosed text'); t.push({ t: 'str', s: st, e: j + 1, v: src.slice(i + 1, j).replace(/""/g, '"') }); i = j + 1; continue; }
      if (c === '{') { const j = src.indexOf('}', i); if (j < 0) throw new Error('Unclosed {'); t.push({ t: 'arr', s: st, e: j + 1 }); i = j + 1; continue; }
      /* a reference into another tab (Sheet2!A1) is one opaque value: it is not a cell of this tab */
      const pre = F.sheetPrefix(rest);
      if (pre) { const body = /^(?:\$?[A-Za-z]{1,3}\$?\d+(?::\$?[A-Za-z]{1,3}\$?\d+)?|\$?[A-Za-z]{1,3}:\$?[A-Za-z]{1,3}|\$?\d+:\$?\d+|#REF!)/.exec(rest.slice(pre.len)); const len = pre.len + (body ? body[0].length : 0); t.push({ t: 'xref', s: st, e: st + len, v: rest.slice(0, len) }); i += len; continue; }
      let m = /^(\d+\.?\d*(?:[eE][+-]?\d+)?|\.\d+(?:[eE][+-]?\d+)?)/.exec(rest);
      if (m && !/^\d+:\d+/.test(rest)) { t.push({ t: 'num', s: st, e: st + m[0].length, v: parseFloat(m[1]) }); i += m[0].length; continue; }
      m = /^(\$?[A-Za-z]{1,3}\$?\d+)(?::(\$?[A-Za-z]{1,3}\$?\d+))?/.exec(rest);
      if (m && !/^[A-Za-z_(]/.test(rest.slice(m[0].length))) { t.push(m[2] ? { t: 'range', s: st, e: st + m[0].length, a: m[1], b: m[2] } : { t: 'ref', s: st, e: st + m[0].length, v: m[1] }); i += m[0].length; continue; }
      m = /^(\$?[A-Za-z]{1,3}):(\$?[A-Za-z]{1,3})(?![A-Za-z0-9_(.])/.exec(rest);
      if (m) { t.push({ t: 'range', s: st, e: st + m[0].length, a: m[1].replace('$', '') + '1', b: m[2].replace('$', '') + '5000', col: true }); i += m[0].length; continue; }
      m = /^#(?:N\/A|NAME\?|VALUE!|REF!|DIV\/0!|NUM!|NULL!)/i.exec(rest);
      if (m) { t.push({ t: 'err', s: st, e: st + m[0].length, v: m[0].toUpperCase() }); i += m[0].length; continue; }
      m = /^[A-Za-z_][A-Za-z0-9_.]*/.exec(rest);
      if (m) { t.push({ t: 'id', s: st, e: st + m[0].length, v: m[0].toUpperCase() }); i += m[0].length; continue; }
      const op2 = src.slice(i, i + 2);
      if (['<=', '>=', '<>', '!=', '**'].includes(op2)) { t.push({ t: 'op', s: st, e: st + 2, v: op2 === '!=' ? '<>' : op2 === '**' ? '^' : op2 }); i += 2; continue; }
      if ('+-*/^&=<>%(),;!'.includes(c)) { t.push({ t: c === '(' || c === ')' ? c : c === ',' || c === ';' ? ',' : 'op', s: st, e: st + 1, v: c }); i++; continue; }
      throw new Error('Unexpected “' + c + '”');
    }
    return t;
  };
  PW.parseF = (raw) => {
    const tk = PW.tok(raw); let p = 0;
    const peek = () => tk[p], next = () => tk[p++];
    const PREC = { '=': 1, '<>': 1, '<': 1, '>': 1, '<=': 1, '>=': 1, '&': 2, '+': 3, '-': 3, '*': 4, '/': 4, '^': 6 };
    const prim = () => {
      const t = next(); if (!t) throw new Error('Formula ends too early');
      if (t.t === 'num') return { k: 'num', v: t.v, s: t.s, e: t.e };
      if (t.t === 'str') return { k: 'str', v: t.v, s: t.s, e: t.e };
      if (t.t === 'arr') return { k: 'arr', s: t.s, e: t.e };
      if (t.t === 'err') return { k: 'err', v: t.v, s: t.s, e: t.e };
      if (t.t === 'ref') return { k: 'ref', v: t.v, s: t.s, e: t.e };
      if (t.t === 'xref') return { k: 'xref', v: t.v, s: t.s, e: t.e };
      if (t.t === 'range') return { k: 'range', a: t.a, b: t.b, s: t.s, e: t.e, col: t.col };
      if (t.t === 'op' && (t.v === '-' || t.v === '+')) { const x = expr(5); return { k: 'neg', neg: t.v === '-', x, s: t.s, e: x.e }; }
      if (t.t === '(') { const x = expr(0); const c = next(); if (!c || c.t !== ')') throw new Error('Missing )'); return { k: 'grp', x, s: t.s, e: c.e }; }
      if (t.t === 'id') {
        if (peek() && peek().t === '(') {
          next(); const args = []; let end;
          if (peek() && peek().t === ')') { end = next().e; return { k: 'fn', n: t.v, args, s: t.s, e: end }; }
          for (;;) { if (peek() && (peek().t === ',' || peek().t === ')')) args.push({ k: 'miss', s: peek().s, e: peek().s }); else args.push(expr(0)); const sp = next(); if (!sp) throw new Error('Missing )'); if (sp.t === ')') { end = sp.e; break; } if (sp.t !== ',') throw new Error('Unexpected text'); }
          return { k: 'fn', n: t.v, args, s: t.s, e: end };
        }
        if (t.v === 'TRUE' || t.v === 'FALSE') return { k: 'bool', v: t.v === 'TRUE', s: t.s, e: t.e };
        if (t.v === 'PI') return { k: 'num', v: Math.PI, s: t.s, e: t.e, named: true };
        return { k: 'name', v: t.v, s: t.s, e: t.e };
      }
      throw new Error('Unexpected “' + (t.v || t.t) + '”');
    };
    const expr = (minP) => {
      let l = prim();
      for (;;) {
        const t = peek(); if (!t || t.t !== 'op') break;
        if (t.v === '%') { next(); l = { k: 'pct', x: l, s: l.s, e: t.e }; continue; }
        if (t.v === '!') { next(); l = { k: 'fact', x: l, s: l.s, e: t.e }; continue; }
        const pr = PREC[t.v]; if (pr === undefined || pr < minP) break;
        next(); const r = expr(t.v === '^' ? pr : pr + 1); l = { k: 'bin', o: t.v, l, r, s: l.s, e: r.e };
      }
      return l;
    };
    const ast = expr(0); if (p < tk.length) throw new Error('Unexpected text after the formula'); return ast;
  };
  PW.walk = (n, fn, parent, idx) => {
    if (!n) return; if (fn(n, parent, idx) === false) return;
    if (n.k === 'bin') { PW.walk(n.l, fn, n, 'l'); PW.walk(n.r, fn, n, 'r'); } else if (n.k === 'fn') n.args.forEach((a, i) => PW.walk(a, fn, n, i)); else if (n.x) PW.walk(n.x, fn, n, 'x');
  };
  PW.refsOf = (raw) => { const out = []; let ast; try { ast = PW.parseF(raw); } catch (e) { return out; } PW.walk(ast, (n) => { if (n.k === 'ref') out.push({ a: norm(n.v), s: n.s, e: n.e, text: n.v, g: null }); else if (n.k === 'range') { const g = PW.parseRange(n.a + ':' + n.b); out.push({ a: norm(n.a) + ':' + norm(n.b), s: n.s, e: n.e, text: raw.slice(n.s, n.e), g, col: n.col }); } }); return out; };
  /* evaluate an expression (or a slice of a formula) against a set of cells */
  PW.evalExpr = (cells, expr, over) => { const k = 'ZZZ4999'; const c = Object.assign({}, cells, over || {}); c[k] = '=' + String(expr).replace(/^=/, ''); try { return F.evaluator(c).get(k); } catch (e) { return new F.Err('#ERROR!'); } };
  PW.relForm = (raw, r, c) => { let refs; try { refs = PW.refsOf(raw); } catch (e) { return raw; } let out = raw; refs.slice().sort((x, y) => y.s - x.s).forEach((x) => { const conv = (a) => { const m = /^(\$?)([A-Za-z]{1,3})(\$?)(\d+)$/.exec(a); if (!m) return a; const cc = F.colIndex(m[2]), rr = +m[4] - 1; return (m[3] ? 'R' + (rr + 1) : 'R[' + (rr - r) + ']') + (m[1] ? 'C' + (cc + 1) : 'C[' + (cc - c) + ']'); }; const parts = x.text.split(':').map(conv).join(':'); out = out.slice(0, x.s) + parts + out.slice(x.e); }); return out; };

  /* ---------- 3. Plain-English explanation ---------- */
  const VERB = { SUM: 'adds up', AVERAGE: 'averages', AVG: 'averages', MEDIAN: 'finds the middle value of', MIN: 'finds the smallest of', MAX: 'finds the largest of', COUNT: 'counts the numbers in', COUNTA: 'counts the filled cells in', COUNTBLANK: 'counts the empty cells in', ROUND: 'rounds', ROUNDUP: 'rounds up', ROUNDDOWN: 'rounds down', ABS: 'takes the absolute value of', SQRT: 'takes the square root of', INT: 'drops the decimals of', UPPER: 'makes upper case', LOWER: 'makes lower case', PROPER: 'capitalises each word of', TRIM: 'removes extra spaces from', LEN: 'counts the characters of', STDEV: 'finds the standard deviation of', PRODUCT: 'multiplies together', TEXT: 'formats', VALUE: 'turns into a number', LEFT: 'takes the first characters of', RIGHT: 'takes the last characters of', MID: 'takes the middle characters of', TODAY: 'gives today’s date', NOW: 'gives the current date and time', YEAR: 'takes the year of', MONTH: 'takes the month of', DAY: 'takes the day of' };
  const short = (v, n) => { v = String(v == null ? '' : v); return v.length > (n || 40) ? v.slice(0, n || 40) + '…' : v; };
  const argName = (fn, i) => { const m = F.META && F.META[fn]; if (!m || !m.syn) return null; const parts = m.syn.slice(m.syn.indexOf('(') + 1, m.syn.lastIndexOf(')')).split(',').map((x) => x.replace(/[[\]\s.]/g, '')); return parts[i] || null; };
  PW.explain = (raw, cells) => {
    const ast = PW.parseF(raw), steps = [], inputs = [], seen = new Set();
    const val = (n) => { const v = PW.evalExpr(cells, raw.slice(n.s, n.e)); return v instanceof F.Err ? v.code : Array.isArray(v) ? 'a list' : PW.fmtVal(v); };
    const say = (n) => {
      switch (n.k) {
        case 'num': return String(n.v); case 'str': return '“' + n.v + '”'; case 'bool': return n.v ? 'TRUE' : 'FALSE';
        case 'xref': return n.v; case 'ref': return 'the value in ' + norm(n.v); case 'range': return 'the cells ' + norm(n.a) + ' to ' + norm(n.b);
        case 'grp': return say(n.x); case 'neg': return (n.neg ? 'minus ' : '') + say(n.x); case 'pct': return say(n.x) + ' percent'; case 'fact': return say(n.x) + ' factorial'; case 'miss': return 'nothing';
        case 'bin': { const wr = (x) => (x.k === 'fn' || x.k === 'bin' ? '(' + say(x) + ')' : say(x)); const L = wr(n.l), R = wr(n.r); return ({ '+': L + ' plus ' + R, '-': L + ' minus ' + R, '*': L + ' times ' + R, '/': L + ' divided by ' + R, '^': L + ' to the power of ' + R, '&': L + ' joined to ' + R, '=': L + ' equals ' + R, '<>': L + ' differs from ' + R, '<': L + ' is below ' + R, '>': L + ' is above ' + R, '<=': L + ' is at most ' + R, '>=': L + ' is at least ' + R })[n.o] || L + ' ' + n.o + ' ' + R; }
        case 'fn': {
          const a = n.args.map(say), N = n.n;
          if (N === 'IF') return 'if ' + a[0] + ', then ' + (a[1] || 'TRUE') + ', otherwise ' + (a[2] || 'FALSE');
          if (N === 'IFERROR') return a[0] + ', or ' + a[1] + ' if that is an error';
          if (N === 'VLOOKUP') return 'looks up ' + a[0] + ' in the first column of ' + a[1] + ' and returns the value from column ' + a[2] + (a[3] && /FALSE|0/.test(raw.slice(n.args[3].s, n.args[3].e)) ? ' (exact match only)' : '');
          if (N === 'XLOOKUP') return 'finds ' + a[0] + ' in ' + a[1] + ' and returns the matching item of ' + a[2];
          if (N === 'INDEX') return 'picks an item from ' + a[0] + ' by position (' + a.slice(1).join(', ') + ')';
          if (N === 'MATCH') return 'finds the position of ' + a[0] + ' in ' + a[1];
          if (N === 'SUMIF') return 'adds up ' + (a[2] || a[0]) + ' where ' + a[0] + ' matches ' + a[1];
          if (N === 'SUMIFS') return 'adds up ' + a[0] + ' where every condition matches (' + a.slice(1).join(', ') + ')';
          if (N === 'COUNTIF') return 'counts the cells in ' + a[0] + ' that match ' + a[1];
          if (N === 'COUNTIFS') return 'counts the rows where every condition matches (' + a.join(', ') + ')';
          if (N === 'AVERAGEIF') return 'averages ' + (a[2] || a[0]) + ' where ' + a[0] + ' matches ' + a[1];
          if (N === 'AND') return 'all of these are true: ' + a.join('; '); if (N === 'OR') return 'at least one of these is true: ' + a.join('; '); if (N === 'NOT') return 'the opposite of ' + a[0];
          if (N === 'CONCAT' || N === 'CONCATENATE') return 'joins ' + a.join(', '); if (N === 'TEXTJOIN') return 'joins ' + a.slice(2).join(', ') + ' with ' + a[0];
          if (N === 'DATEDIF') return 'the whole ' + ({ Y: 'years', M: 'months', D: 'days' }[(raw.slice(n.args[2].s, n.args[2].e).replace(/"/g, '').toUpperCase())] || 'units') + ' between ' + a[0] + ' and ' + a[1];
          if (N === 'PMT') return 'the regular payment on a loan of ' + a[2] + ' at ' + a[0] + ' per period over ' + a[1] + ' periods';
          if (VERB[N]) return VERB[N] + (a.length ? ' ' + a.join(' and ') : '') + (['ROUND', 'ROUNDUP', 'ROUNDDOWN'].includes(N) && a[1] ? ' to ' + a[1] + ' decimals' : '');
          const m = F.META && F.META[N];
          return 'uses ' + N + (m && m.syn ? ' (' + m.syn + ')' : '') + ' on ' + (a.length ? a.map((x, i) => (argName(N, i) ? argName(N, i) + ' = ' : '') + x).join('; ') : 'nothing');
        }
        default: return raw.slice(n.s, n.e);
      }
    };
    PW.walk(ast, (n) => { if (n.k === 'ref' || (n.k === 'range' && !seen.has(n.a))) { const key = n.k === 'ref' ? norm(n.v) : norm(n.a) + ':' + norm(n.b); if (!seen.has(key)) { seen.add(key); inputs.push({ key, ref: n }); } } });
    const post = (n) => { if (n.k === 'bin') { post(n.l); post(n.r); } else if (n.k === 'fn') n.args.forEach(post); else if (n.x) post(n.x); if (['bin', 'fn', 'neg', 'pct', 'fact'].includes(n.k)) steps.push({ src: raw.slice(n.s, n.e), val: val(n), text: say(n) }); };
    post(ast);
    const ins = inputs.map((x) => { if (x.ref.k === 'ref') { const raw2 = cells[x.key]; return { key: x.key, text: PW.fmtVal(PW.evalExpr(cells, x.key)) + (isF(raw2) ? '   (a formula: ' + raw2 + ')' : '') }; } const g = PW.parseRange(x.key); const vals = []; if (g && (g.r1 - g.r0 + 1) * (g.c1 - g.c0 + 1) <= 5000) for (let r = g.r0; r <= g.r1; r++) for (let c = g.c0; c <= g.c1; c++) { const v = PW.evalExpr(cells, F.addr(r, c)); if (v !== '' && v != null) vals.push(v); } const nn = vals.filter((v) => typeof v === 'number'); return { key: x.key, text: vals.length + ' filled cells' + (nn.length ? ', ' + nn.length + ' numbers, sum ' + PW.fmtVal(nn.reduce((s, v) => s + v, 0)) : '') }; });
    return { sentence: 'This cell ' + say(ast).replace(/^the value in /, 'shows the value in ').replace(/^(?!shows)/, 'works out: ') + '.', steps, inputs: ins, result: val(ast) };
  };
  PW.feature({ n: 3, group: 'Formulas and logic', title: 'Plain-English formula explanation', desc: 'Click a cell and get a step-by-step walkthrough, with the current value of every nested part.', open: () => {
    const o = need(); if (!o) return; const cur = PW.cur(), a = cur ? F.addr(cur.r, cur.c) : 'A1', raw = o.s.cells[a];
    if (!isF(raw)) return UI.toast(a + ' does not hold a formula', { error: true });
    let ex; try { ex = PW.explain(raw, o.s.cells); } catch (e) { return UI.toast('Could not read the formula: ' + e.message, { error: true }); }
    PW.dlg('Explain ' + a, '<div class="pw-mono">' + esc(raw) + '</div><p><b>' + esc(ex.sentence) + '</b></p><p>Result: <b>' + esc(ex.result) + '</b></p><h4>Inputs</h4>' + PW.table(['Cell', 'Value'], ex.inputs.map((x) => [{ html: '<a data-goto="' + x.key.split(':')[0] + '">' + x.key + '</a>' }, x.text])) + '<h4>Step by step (innermost first)</h4>' + PW.table(['#', 'Part', 'Value', 'In words'], ex.steps.map((s, i) => [i + 1, { html: '<span class="pw-mono">' + esc(short(s.src, 50)) + '</span>' }, s.val, s.text])), [{ label: 'Copy as text', onClick: () => { K.copyText(ex.sentence + '\n' + ex.steps.map((s, i) => (i + 1) + '. ' + s.src + ' = ' + s.val + ' (' + s.text + ')').join('\n')); UI.toast('Copied'); return false; } }, { label: 'Close', primary: true }]);
  } });

  /* ---------- 4. Units ---------- */
  const UT = { m: [1, { L: 1 }], cm: [0.01, { L: 1 }], mm: [0.001, { L: 1 }], km: [1000, { L: 1 }], ft: [0.3048, { L: 1 }], in: [0.0254, { L: 1 }], mi: [1609.344, { L: 1 }], yd: [0.9144, { L: 1 }], s: [1, { T: 1 }], ms: [0.001, { T: 1 }], min: [60, { T: 1 }], h: [3600, { T: 1 }], hr: [3600, { T: 1 }], day: [86400, { T: 1 }], wk: [604800, { T: 1 }], yr: [31557600, { T: 1 }], kg: [1, { M: 1 }], g: [0.001, { M: 1 }], mg: [1e-6, { M: 1 }], lb: [0.45359237, { M: 1 }], oz: [0.028349523, { M: 1 }], t: [1000, { M: 1 }], l: [1, { V: 1 }], ml: [0.001, { V: 1 }], '%': [0.01, {}], count: [1, {}], pcs: [1, {}], units: [1, {}] };
  PW.unit = (str) => {
    str = String(str || '').trim(); if (!str) return null; let f = 1; const d = {};
    const [num, ...den] = str.split('/');
    const apply = (part, sg) => part.split('*').map((x) => x.trim()).filter(Boolean).forEach((tok) => { const m = /^([^^]+)(?:\^(-?\d+))?$/.exec(tok); if (!m) return; const nm = m[1].trim(), ex = (m[2] ? +m[2] : 1) * sg, def = UT[nm] || UT[nm.toLowerCase()] || [1, { [nm.toUpperCase()]: 1 }]; f *= Math.pow(def[0], ex); Object.keys(def[1]).forEach((k) => { d[k] = (d[k] || 0) + def[1][k] * ex; if (!d[k]) delete d[k]; }); });
    apply(num, 1); den.forEach((p) => apply(p, -1)); return { str, f, d };
  };
  const dkey = (u) => JSON.stringify(Object.keys(u.d).sort().map((k) => [k, u.d[k]]));
  const DN = { L: 'length', T: 'time', M: 'mass', V: 'volume' };
  const dname = (u) => { const k = Object.keys(u.d); return k.length ? k.map((x) => (DN[x] || x) + (u.d[x] !== 1 ? '^' + u.d[x] : '')).join('·') : 'a plain number'; };
  PW.unitMap = (s) => { const m = {}; (s.units || []).forEach((x) => { const g = PW.parseRange(x.range), u = PW.unit(x.unit); if (!g || !u) return; for (let r = g.r0; r <= g.r1 && r < 5000; r++) for (let c = g.c0; c <= g.c1; c++) m[F.addr(r, c)] = u; }); return m; };
  PW.unitCheck = (s) => {
    const dec = PW.unitMap(s), issues = [], memo = {}, cells = s.cells, LIT = { lit: true, f: 1, d: {}, str: '' };
    const same = (x, y) => dkey(x) === dkey(y);
    const infer = (n, depth, at) => {
      switch (n.k) {
        case 'num': return LIT; case 'grp': case 'neg': case 'fact': return infer(n.x, depth, at); case 'pct': return infer(n.x, depth, at);
        case 'ref': { const a = norm(n.v); if (dec[a]) return dec[a]; return fromFormula(a, depth); }
        case 'range': { const g = PW.parseRange(n.a + ':' + n.b); for (let r = g.r0; r <= g.r1 && r < g.r0 + 200; r++) for (let c = g.c0; c <= g.c1; c++) { const a = F.addr(r, c); if (dec[a]) return dec[a]; } return null; }
        case 'bin': {
          const L = infer(n.l, depth, at), R = infer(n.r, depth, at), op = n.o;
          if (op === '+' || op === '-') { if (L && R && !L.lit && !R.lit) { if (!same(L, R)) issues.push({ a: at, level: 'warn', msg: 'adds or subtracts ' + dname(L) + ' (' + L.str + ') and ' + dname(R) + ' (' + R.str + ')' }); else if (Math.abs(L.f - R.f) > 1e-12 * Math.max(L.f, R.f)) issues.push({ a: at, level: 'info', msg: 'mixes ' + L.str + ' and ' + R.str + ' without converting' }); } return L && !L.lit ? L : R || L; }
          if (op === '*' || op === '/') { if (!L || !R) return L || R; if (L.lit && R.lit) return L; if (R.lit) return L; if (L.lit) return op === '*' ? R : { f: 1 / R.f, d: Object.fromEntries(Object.keys(R.d).map((k) => [k, -R.d[k]])), str: '1/' + R.str }; const sg = op === '*' ? 1 : -1, d = Object.assign({}, L.d); Object.keys(R.d).forEach((k) => { d[k] = (d[k] || 0) + sg * R.d[k]; if (!d[k]) delete d[k]; }); return { f: op === '*' ? L.f * R.f : L.f / R.f, d, str: L.str + (op === '*' ? '*' : '/') + R.str }; }
          if (op === '^') { if (L && !L.lit && n.r.k === 'num' && Number.isInteger(n.r.v)) { const d = {}; Object.keys(L.d).forEach((k) => { d[k] = L.d[k] * n.r.v; }); return { f: Math.pow(L.f, n.r.v), d, str: L.str + '^' + n.r.v }; } return null; }
          return null;
        }
        case 'fn': {
          const N = n.n, AG = ['SUM', 'AVERAGE', 'MIN', 'MAX', 'MEDIAN', 'SUBTOTAL', 'AVG'];
          if (AG.includes(N)) { let first = null; n.args.forEach((a) => { const us = []; if (a.k === 'range') { const g = PW.parseRange(a.a + ':' + a.b); for (let r = g.r0; r <= g.r1 && r < g.r0 + 500; r++) for (let c = g.c0; c <= g.c1; c++) { const u = dec[F.addr(r, c)]; if (u) us.push(u); } } else { const u = infer(a, depth, at); if (u && !u.lit) us.push(u); } us.forEach((u) => { if (!first) first = u; else if (!same(first, u)) issues.push({ a: at, level: 'warn', msg: N + ' combines ' + dname(first) + ' (' + first.str + ') with ' + dname(u) + ' (' + u.str + ')' }); else if (Math.abs(first.f - u.f) > 1e-12 * Math.max(first.f, u.f)) issues.push({ a: at, level: 'info', msg: N + ' mixes ' + first.str + ' and ' + u.str }); }); }); return first; }
          if (['COUNT', 'COUNTA', 'COUNTIF', 'COUNTIFS', 'COUNTBLANK', 'ROW', 'COLUMN'].includes(N)) return { f: 1, d: {}, str: 'count' };
          if (['ROUND', 'ROUNDUP', 'ROUNDDOWN', 'ABS', 'INT', 'CEILING', 'FLOOR', 'TRUNC'].includes(N)) return n.args[0] ? infer(n.args[0], depth, at) : null;
          if (N === 'IF' || N === 'IFERROR') { const a = n.args[N === 'IF' ? 1 : 0] ? infer(n.args[N === 'IF' ? 1 : 0], depth, at) : null, b = n.args[N === 'IF' ? 2 : 1] ? infer(n.args[N === 'IF' ? 2 : 1], depth, at) : null; if (a && b && !a.lit && !b.lit && !same(a, b)) issues.push({ a: at, level: 'warn', msg: N + ' returns ' + dname(a) + ' in one branch and ' + dname(b) + ' in the other' }); return a && !a.lit ? a : b; }
          return null;
        }
        default: return null;
      }
    };
    const fromFormula = (a, depth) => { if (memo[a] !== undefined) return memo[a]; const raw = cells[a]; if (!isF(raw) || depth > 25) return null; memo[a] = null; let ast; try { ast = PW.parseF(raw); } catch (e) { return null; } memo[a] = infer(ast, depth + 1, a); return memo[a]; };
    Object.keys(cells).forEach((a) => {
      if (!isF(cells[a])) return; const own = dec[a]; let ast; try { ast = PW.parseF(cells[a]); } catch (e) { return; }
      const u = infer(ast, 0, a);
      if (own && u && !u.lit) { if (!same(own, u)) issues.push({ a, level: 'warn', msg: 'is marked ' + own.str + ' (' + dname(own) + ') but the formula gives ' + dname(u) + (u.str ? ' (' + u.str + ')' : '') }); else if (Math.abs(own.f - u.f) > 1e-9 * Math.max(own.f, u.f)) issues.push({ a, level: 'warn', msg: 'is marked ' + own.str + ' but the inputs are in ' + u.str + ': a conversion factor of ' + PW.fmtVal(u.f / own.f) + ' is missing' }); }
    });
    const uniq = new Set(); return issues.filter((i) => { const k = i.a + i.msg; if (uniq.has(k)) return false; uniq.add(k); return true; });
  };
  const unitDialog = () => {
    const o = need(); if (!o) return; const sid = o.sid;
    const body = U.h('<div class="pw-b"></div>');
    const draw = () => {
      const S = PW.sheet(sid), us = S.units || [], iss = PW.unitCheck(S);
      body.innerHTML = '<p class="muted">Mark ranges with a unit (m, km, ft, s, h, kg, lb, USD, EUR, %, m/s, kg*m/s^2 …; any other word becomes its own unit, for example “widgets”). Formulas are then checked: adding metres to seconds, or a total marked “kg” built from “g” inputs, is flagged.</p>' + (us.length ? PW.table(['Range', 'Unit', 'Meaning', ''], us.map((x, i) => [x.range, x.unit, dname(PW.unit(x.unit) || { d: {} }), { html: '<button class="btn small" data-act="del" data-i="' + i + '">Remove</button>' }])) : '<p class="muted">No units set.</p>') + '<div class="pw-row"><button class="btn small" data-act="add">Set a unit…</button><button class="btn small" data-act="auto">Read units from headers like “Price (USD)”</button><button class="btn small" data-act="conv">Convert numbers to another unit…</button></div><h4>Checks (' + iss.length + ')</h4>' + (iss.length ? PW.table(['Cell', 'Level', 'Problem'], iss.slice(0, 200).map((x) => [{ html: '<a data-goto="' + x.a + '">' + x.a + '</a>' }, { html: '<span class="' + (x.level === 'warn' ? 'pw-bad' : 'pw-warn') + '">' + x.level + '</span>' }, x.msg])) : '<p class="pw-ok">No unit problems found.</p>');
    };
    body.addEventListener('click', async (e) => {
      const act = e.target.dataset.act; if (!act) return; const S = PW.sheet(sid), us = (S.units || []).slice(), save = () => { PW.patchSheet(sid, { units: us }, 'Units'); draw(); };
      if (act === 'del') { us.splice(+e.target.dataset.i, 1); return save(); }
      if (act === 'add') { const sel = PW.sel(); const v = await PW.ask('Set a unit', [fld.text('r', 'Range', sel ? PW.rangeText(sel) : ''), fld.text('u', 'Unit (m, km, kg, USD, m/s …)')]); if (!v || !PW.parseRange(v.r) || !v.u.trim()) return; const i = us.findIndex((x) => x.range === v.r.toUpperCase()); const item = { range: v.r.toUpperCase().replace(/\s/g, ''), unit: v.u.trim() }; if (i >= 0) us[i] = item; else us.push(item); return save(); }
      if (act === 'auto') { const used = PW.used(S.cells); if (!used) return; let n = 0; for (let c = 0; c <= used.c1; c++) { const h = String(S.cells[F.addr(0, c)] || ''), m = /[([]\s*([^)\]]+?)\s*[)\]]\s*$/.exec(h); if (m && PW.unit(m[1])) { const rg = F.addr(1, c) + ':' + F.addr(Math.max(1, used.r1), c); const i = us.findIndex((x) => x.range === rg); const item = { range: rg, unit: m[1] }; if (i >= 0) us[i] = item; else us.push(item); n++; } } UI.toast(n + ' column' + (n === 1 ? '' : 's') + ' marked'); return save(); }
      if (act === 'conv') { const sel = PW.sel(); const v = await PW.ask('Convert numbers', [fld.text('r', 'Range of typed numbers', sel ? PW.rangeText(sel) : ''), fld.text('from', 'From unit'), fld.text('to', 'To unit')]); if (!v) return; const g = PW.parseRange(v.r), a = PW.unit(v.from), b = PW.unit(v.to); if (!g || !a || !b) return UI.toast('Check the range and units', { error: true }); if (dkey(a) !== dkey(b)) return UI.toast('Those units measure different things (' + dname(a) + ' vs ' + dname(b) + ')', { error: true }); const k = a.f / b.f, patch = {}; for (let r = g.r0; r <= g.r1; r++) for (let c = g.c0; c <= g.c1; c++) { const ad = F.addr(r, c), raw = S.cells[ad]; if (PW.isNum(raw)) patch[ad] = String(Math.round(parseFloat(raw) * k * 1e10) / 1e10); } PW.write(sid, patch, 'Convert ' + v.from + ' to ' + v.to, { extra: { units: (() => { const l = us.filter((x) => x.range !== PW.rangeText(g)); l.push({ range: PW.rangeText(g), unit: v.to }); return l; })() } }); UI.toast(Object.keys(patch).length + ' numbers converted'); return draw(); }
    });
    draw(); PW.dlg('Units', body, [{ label: 'Close', primary: true }]);
  };
  PW.feature({ n: 4, group: 'Formulas and logic', title: 'Automatic unit tracking', desc: 'Give ranges units (m, kg, USD, m/s). Formulas that add metres to seconds, or mislabel a result, are flagged.', open: unitDialog });

  /* ---------- 17. Hard-coded numbers ---------- */
  const POSARG = { ROUND: [1], ROUNDUP: [1], ROUNDDOWN: [1], VLOOKUP: [2, 3], HLOOKUP: [2, 3], INDEX: [1, 2], MATCH: [2], LEFT: [1], RIGHT: [1], MID: [1, 2], OFFSET: [1, 2, 3, 4], LARGE: [1], SMALL: [1], RANK: [2], TEXTJOIN: [1], SUBTOTAL: [0], CHOOSE: [0], COLUMN: [0], ROW: [0], DATE: [0, 1, 2], DATEDIF: [], SUMIF: [], REPT: [1], PERCENTILE: [1], QUARTILE: [1], FIND: [2], SEARCH: [2], SUBSTITUTE: [3], IFERROR: [], IF: [] };
  PW.hardcodes = (s, ignore) => {
    const ig = new Set((ignore || []).map(Number)), out = [];
    Object.keys(s.cells).forEach((a) => { const raw = s.cells[a]; if (!isF(raw)) return; let ast; try { ast = PW.parseF(raw); } catch (e) { return; } PW.walk(ast, (n, parent, idx) => { if (n.k !== 'num' || n.named || ig.has(n.v)) return; if (parent && parent.k === 'fn' && (POSARG[parent.n] || []).includes(idx)) return; if (parent && parent.k === 'neg' && ig.has(-n.v)) return; if (parent && parent.k === 'pct') { /* keep */ } out.push({ a, v: n.v, s: n.s, e: n.e, raw, ctx: parent && parent.k === 'fn' ? parent.n : parent && parent.k === 'bin' ? raw.slice(parent.s, parent.e) : '' }); }); });
    return out;
  };
  const hardDialog = () => {
    const o = need(); if (!o) return; const sid = o.sid, body = U.h('<div class="pw-b"></div>');
    let ign = PW.lsGet('hc.ignore', [0, 1, 2, 100, 12, 10, 0.5, 365, 7, 24, 60]); let sel = new Set();
    const draw = () => {
      const S = PW.sheet(sid), hc = PW.hardcodes(S, ign);
      body.innerHTML = '<p class="muted">Numbers typed inside formulas hide assumptions. Tick the ones to move into a labelled Assumptions block; each formula then points to that cell. Numbers that are normally fine (listed below) and position arguments such as the decimals of ROUND are skipped.</p><div class="pw-row"><label>Ignore these numbers <input type="text" data-ign value="' + esc(ign.join(', ')) + '" size="30"></label></div>' +
        (hc.length ? PW.table(['', 'Cell', 'Number', 'Context', 'Formula'], hc.slice(0, 300).map((x, i) => [{ html: '<input type="checkbox" data-k="' + x.a + '|' + x.s + '"' + (sel.has(x.a + '|' + x.s) ? ' checked' : '') + '>' }, { html: '<a data-goto="' + x.a + '">' + x.a + '</a>' }, String(x.v), x.ctx, { html: '<span class="pw-mono">' + esc(short(x.raw, 70)) + '</span>' }])) + (hc.length > 300 ? '<p class="muted">First 300 of ' + hc.length + '.</p>' : '') + '<div class="pw-row"><button class="btn small" data-act="all">Tick all</button><button class="btn small" data-act="none">Tick none</button><button class="btn small" data-act="move">Move the ticked numbers to assumptions…</button></div>' : '<p class="pw-ok">No hard-coded numbers found.</p>');
      body._hc = hc;
    };
    body.addEventListener('change', (e) => { if (e.target.dataset.ign !== undefined) { ign = e.target.value.split(/[,;\s]+/).map(Number).filter((x) => !isNaN(x)); PW.lsSet('hc.ignore', ign); return draw(); } const k = e.target.dataset.k; if (k) { if (e.target.checked) sel.add(k); else sel.delete(k); } });
    body.addEventListener('click', async (e) => {
      const act = e.target.dataset.act; if (!act) return; const hc = body._hc || [];
      if (act === 'all') { hc.forEach((x) => sel.add(x.a + '|' + x.s)); return draw(); } if (act === 'none') { sel = new Set(); return draw(); }
      if (act === 'move') {
        const S = PW.sheet(sid), chosen = hc.filter((x) => sel.has(x.a + '|' + x.s)); if (!chosen.length) return UI.toast('Tick some numbers first', { error: true });
        const vals = Array.from(new Set(chosen.map((x) => x.v)));
        const v = await PW.ask('Name the assumptions', vals.slice(0, 20).map((x, i) => fld.text('n' + i, 'Label for ' + x, 'Assumption ' + x)));
        if (!v) return; const labels = {}; vals.slice(0, 20).forEach((x, i) => { labels[x] = v['n' + i] || 'Assumption ' + x; });
        const used = PW.used(S.cells) || { r1: 0, c1: 0 }; const blk = Object.assign({}, S.assump || {}); let colL = blk.col != null ? blk.col : Math.min(700, used.c1 + 2); const rows = Object.assign({}, blk.rows || {}); let nextRow = Math.max(1, ...Object.values(rows).map((x) => x + 1), 1);
        const patch = {}; if (blk.col == null) { patch[F.addr(0, colL)] = 'Assumptions'; patch[F.addr(0, colL + 1)] = 'Value'; }
        const refFor = (x) => { const k = String(x); if (rows[k] === undefined) { rows[k] = nextRow++; patch[F.addr(rows[k], colL)] = labels[x] || 'Assumption ' + x; patch[F.addr(rows[k], colL + 1)] = String(x); } return '$' + F.colName(colL + 1) + '$' + (rows[k] + 1); };
        const byCell = {}; chosen.filter((x) => labels[x.v] !== undefined).forEach((x) => { (byCell[x.a] = byCell[x.a] || []).push(x); });
        Object.keys(byCell).forEach((a) => { let f = S.cells[a]; byCell[a].sort((x, y) => y.s - x.s).forEach((x) => { f = f.slice(0, x.s) + refFor(x.v) + f.slice(x.e); }); patch[a] = f; });
        PW.write(sid, patch, 'Move numbers to assumptions', { extra: { assump: { col: colL, rows } }, fmt: blk.col == null ? { [F.addr(0, colL)]: { b: true, bg: '#dbe4f5' }, [F.addr(0, colL + 1)]: { b: true, bg: '#dbe4f5' } } : undefined }); UI.toast(Object.keys(byCell).length + ' formulas now use the assumptions block'); sel = new Set(); draw();
      }
    });
    draw(); PW.dlg('Hard-coded numbers in formulas', body, [{ label: 'Close', primary: true }]);
  };
  PW.feature({ n: 17, group: 'Usability and safety', title: 'Hard-coded number detector', desc: 'Finds constants buried in formulas (=A1*1.0825) and moves them into a labelled assumptions block.', open: hardDialog });

  /* ---------- 2. Formula block library ---------- */
  const STARTER = [
    ['Percent change', '=({new}-{old})/{old}', 'Change from an old to a new value as a fraction', 'growth,percent'], ['CAGR', '=({end}/{start})^(1/{years})-1', 'Compound annual growth rate', 'growth,finance'], ['Margin', '=({revenue}-{cost})/{revenue}', 'Profit margin as a fraction of revenue', 'finance'], ['Price with tax', '=ROUND({price}*(1+{rate}),2)', 'Adds a tax or markup rate and rounds to cents', 'finance'], ['Share of total', '={part}/SUM({range})', 'What fraction of the total one item is', 'percent'], ['Running total', '=SUM({first}:{current})', 'Cumulative sum down a column', 'totals'], ['Safe divide', '=IF({den}=0,0,{num}/{den})', 'Division that returns 0 instead of an error', 'logic'], ['Weighted average', '=SUMPRODUCT({values},{weights})/SUM({weights})', 'Average where each item counts by its weight', 'stats'], ['Age in years', '=DATEDIF({birth},TODAY(),"Y")', 'Whole years since a date', 'dates'], ['Clean name', '=TRIM(PROPER({text}))', 'Trims spaces and capitalises words', 'text'], ['Lookup with default', '=IFERROR(VLOOKUP({key},{table},{col},FALSE),{default})', 'Exact lookup that falls back to a default', 'lookup'], ['Compound growth', '={start}*(1+{rate})^{periods}', 'Value after growing at a rate for some periods', 'finance'], ['Loan payment', '=PMT({rate}/12,{years}*12,-{amount})', 'Monthly payment on a loan', 'finance']
  ];
  const libGet = () => { let l = PW.lsGet('lib', null); if (!l) { l = STARTER.map((x) => ({ id: U.uid(), name: x[0], desc: x[2], tags: x[3], v: 1, versions: [{ v: 1, tpl: x[1], t: Date.now(), by: 'GSD', note: 'Starter block' }] })); PW.lsSet('lib', l); } return l; };
  const params = (tpl) => Array.from(new Set((tpl.match(/\{(\w+)\}/g) || []).map((x) => x.slice(1, -1))));
  PW.libFill = (tpl, vals) => tpl.replace(/\{(\w+)\}/g, (m, k) => (vals[k] !== undefined && vals[k] !== '' ? vals[k] : m));
  const libDialog = () => {
    const o = need(); if (!o) return; const sid = o.sid, body = U.h('<div class="pw-b"></div>'); let q = '', pick = null;
    const draw = () => {
      const lib = libGet(), words = q.toLowerCase().split(/\s+/).filter(Boolean), list = lib.filter((b) => words.every((w) => (b.name + ' ' + b.desc + ' ' + b.tags + ' ' + b.versions[b.versions.length - 1].tpl).toLowerCase().includes(w)));
      const sel = lib.find((b) => b.id === pick);
      body.innerHTML = '<div class="pw-row"><input type="text" data-q value="' + esc(q) + '" placeholder="Search ' + lib.length + ' blocks (growth, tax, lookup…)" size="34"><button class="btn small" data-act="new">New block…</button><button class="btn small" data-act="export">Export library</button><button class="btn small" data-act="import">Import library…</button></div><div class="pw-grid">' + list.map((b) => '<div class="pw-card" style="' + (b.id === pick ? 'outline:2px solid var(--accent,#2f5bea)' : '') + '"><b>' + esc(b.name) + ' <span class="muted">v' + b.v + '</span></b><span class="muted">' + esc(b.desc) + '</span><span class="pw-mono">' + esc(b.versions[b.versions.length - 1].tpl) + '</span><span><button class="btn small" data-act="sel" data-id="' + b.id + '">Choose</button></span></div>').join('') + '</div>' +
        (sel ? '<h4>' + esc(sel.name) + '</h4><div class="pw-row"><button class="btn small" data-act="insert" data-id="' + sel.id + '">Insert into the current cell…</button><button class="btn small" data-act="edit" data-id="' + sel.id + '">Edit (saves a new version)…</button><button class="btn small" data-act="del" data-id="' + sel.id + '">Delete</button></div><p class="muted">Versions:</p>' + PW.table(['Version', 'When', 'Who', 'Note', 'Formula', ''], sel.versions.slice().reverse().map((v) => ['v' + v.v, PW.when(v.t), v.by, v.note || '', { html: '<span class="pw-mono">' + esc(v.tpl) + '</span>' }, { html: '<button class="btn small" data-act="insertv" data-id="' + sel.id + '" data-v="' + v.v + '">Insert this version</button>' }])) : '');
      const qi = body.querySelector('[data-q]'); if (qi && document.activeElement === document.body) { /* keep */ }
    };
    const insert = async (b, ver) => { const v = b.versions.find((x) => x.v === ver) || b.versions[b.versions.length - 1], ps = params(v.tpl), cur = PW.cur(), a = cur ? F.addr(cur.r, cur.c) : 'A1'; const vals = ps.length ? await PW.ask('Fill in “' + b.name + '”', ps.map((p) => fld.text(p, p + ' (a cell like B2, a range, or a number)'))) : {}; if (!vals) return; const f = PW.libFill(v.tpl, vals); if (/\{\w+\}/.test(f)) return UI.toast('Some placeholders are still empty', { error: true }); PW.write(sid, { [a]: f }, 'Insert formula block ' + b.name); UI.toast('Inserted into ' + a); };
    body.addEventListener('input', (e) => { if (e.target.dataset.q !== undefined) { q = e.target.value; const pos = e.target.selectionStart; draw(); const n = body.querySelector('[data-q]'); n.focus(); n.setSelectionRange(pos, pos); } });
    body.addEventListener('click', async (e) => {
      const act = e.target.dataset.act; if (!act) return; const lib = libGet(), b = lib.find((x) => x.id === e.target.dataset.id), save = () => { PW.lsSet('lib', lib); draw(); };
      if (act === 'sel') { pick = b.id; return draw(); }
      if (act === 'insert') return insert(b); if (act === 'insertv') return insert(b, +e.target.dataset.v);
      if (act === 'del') { if (await UI.confirm('Delete “' + b.name + '” and all its versions?')) { lib.splice(lib.indexOf(b), 1); pick = null; save(); } return; }
      if (act === 'new' || act === 'edit') { const cur = b && b.versions[b.versions.length - 1]; const v = await PW.ask(act === 'new' ? 'New formula block' : 'Edit “' + b.name + '”', [fld.text('name', 'Name', b ? b.name : ''), fld.text('desc', 'What it does', b ? b.desc : ''), fld.text('tags', 'Tags (comma separated)', b ? b.tags : ''), fld.text('tpl', 'Formula with {placeholders}', cur ? cur.tpl : '=SUM({range})'), fld.text('note', 'Note for this version', '')]); if (!v || !v.name.trim() || v.tpl[0] !== '=') return v && UI.toast('A formula must start with =', { error: true }); const by = PW.lsGet('author', 'Me'); if (act === 'edit') { if (v.tpl !== cur.tpl) b.versions.push({ v: b.v + 1, tpl: v.tpl, t: Date.now(), by, note: v.note }); b.v = b.versions[b.versions.length - 1].v; Object.assign(b, { name: v.name, desc: v.desc, tags: v.tags }); } else { const ex = lib.find((x) => x.name.toLowerCase() === v.name.trim().toLowerCase()); if (ex) { ex.versions.push({ v: ex.v + 1, tpl: v.tpl, t: Date.now(), by, note: v.note }); ex.v++; pick = ex.id; } else { const nb = { id: U.uid(), name: v.name.trim(), desc: v.desc, tags: v.tags, v: 1, versions: [{ v: 1, tpl: v.tpl, t: Date.now(), by, note: v.note || 'First version' }] }; lib.push(nb); pick = nb.id; } } return save(); }
      if (act === 'export') { U.download('formula-library.json', JSON.stringify({ gsdFormulaLibrary: 1, blocks: lib }, null, 1), 'application/json'); return; }
      if (act === 'import') { const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.json'; inp.onchange = async () => { try { const d = JSON.parse(await inp.files[0].text()); if (!d.gsdFormulaLibrary || !Array.isArray(d.blocks)) throw new Error('Not a GSD formula library file'); let add = 0, upd = 0; d.blocks.forEach((nb) => { const ex = lib.find((x) => x.name.toLowerCase() === nb.name.toLowerCase()); if (!ex) { lib.push(Object.assign({}, nb, { id: U.uid() })); add++; } else { nb.versions.forEach((v) => { if (!ex.versions.some((y) => y.tpl === v.tpl)) { ex.versions.push(Object.assign({}, v, { v: ex.v + 1 })); ex.v++; upd++; } }); } }); UI.toast(add + ' blocks added, ' + upd + ' new versions merged'); save(); } catch (er) { UI.toast(er.message, { error: true }); } }; inp.click(); }
    });
    draw(); PW.dlg('Formula block library', body, [{ label: 'Close', primary: true }]);
  };
  PW.feature({ n: 2, group: 'Formulas and logic', title: 'Formula block library', desc: 'Named, searchable, versioned formula blocks with placeholders. Insert, edit as new versions, and share the library as a file.', open: libDialog });

  /* ---------- 21. Linter ---------- */
  const VOL = ['NOW', 'TODAY', 'RAND', 'RANDBETWEEN', 'OFFSET', 'INDIRECT'];
  PW.lint = (s) => {
    const out = [], cells = s.cells, forms = {}, ev = F.evaluator(cells);
    Object.keys(cells).forEach((a) => { if (isF(cells[a])) { const p = F.parseAddr(a); if (p) forms[a] = { r: p.r, c: p.c, rel: PW.relForm(cells[a], p.r, p.c) }; } });
    const at = (r, c) => forms[F.addr(r, c)], rawAt = (r, c) => cells[F.addr(r, c)];
    Object.keys(forms).forEach((a) => {
      const f = forms[a];
      [[1, 0, 'above and below'], [0, 1, 'left and right']].forEach(([dr, dc, w]) => { const A = at(f.r - dr, f.c - dc), B = at(f.r + dr, f.c + dc); if (A && B && A.rel === B.rel && A.rel !== f.rel) out.push({ a, level: 'warn', rule: 'inconsistent', msg: 'differs from the formulas ' + w + ' it, which agree with each other' }); });
      let refs = PW.refsOf(cells[a]);
      refs.forEach((x) => { if (x.g) { const g = x.g; for (const d of [[g.r1 + 1, g.c0, g.c1], [g.r0 - 1, g.c0, g.c1]]) { /* only the end below */ break; } const below = g.r1 + 1; if (g.c0 === g.c1 && below < 5000 && !(f.c === g.c0 && f.r >= g.r0 && f.r <= below)) { const raw = rawAt(below, g.c0); if (raw !== undefined && !isF(raw) && PW.isNum(raw) && g.r1 - g.r0 >= 2) out.push({ a, level: 'warn', rule: 'short range', msg: x.text + ' stops at row ' + (g.r1 + 1) + ' but ' + F.addr(below, g.c0) + ' also holds a number' }); } } else { const p = F.parseAddr(x.a); if (p && x.a !== a && cells[x.a] === undefined && !x.col) out.push({ a, level: 'info', rule: 'empty reference', msg: 'refers to the empty cell ' + x.a }); } });
      let ast; try { ast = PW.parseF(cells[a]); } catch (e) { out.push({ a, level: 'warn', rule: 'syntax', msg: 'cannot be read: ' + e.message }); return; }
      PW.walk(ast, (n) => { if (n.k === 'fn' && VOL.includes(n.n)) out.push({ a, level: 'info', rule: 'volatile', msg: n.n + ' recalculates every time anything changes' + (['NOW', 'TODAY'].includes(n.n) ? ' and makes results depend on the day you open the file' : '') }); if (n.k === 'ref' && /^\$[A-Za-z]+\d+$|^[A-Za-z]+\$\d+$/.test(n.v)) out.push({ a, level: 'info', rule: 'mixed reference', msg: 'uses the half-anchored reference ' + n.v + ' (check it is meant)' }); });
      const v = ev.get(a); if (v instanceof F.Err) out.push({ a, level: 'warn', rule: 'error', msg: 'shows ' + v.code });
    });
    /* typed over a formula */
    Object.keys(cells).forEach((a) => { if (isF(cells[a])) return; const p = F.parseAddr(a); if (!p || !PW.isNum(cells[a])) return; [[1, 0], [0, 1]].forEach(([dr, dc]) => { const A = at(p.r - dr, p.c - dc), B = at(p.r + dr, p.c + dc); if (A && B && A.rel === B.rel) out.push({ a, level: 'warn', rule: 'typed over', msg: 'is a typed number among formulas that follow a pattern (' + (dr ? 'column' : 'row') + ')' }); }); });
    const seen = new Set(); return out.filter((x) => { const k = x.a + x.rule + x.msg; if (seen.has(k)) return false; seen.add(k); return true; });
  };
  PW.feature({ n: 21, group: 'Formulas and logic (set 2)', title: 'Formula linter', desc: 'Inconsistent formulas in a column or row, ranges that stop one row short, typed-over formulas, volatile functions, half-anchored references and errors.', open: () => {
    const o = need(); if (!o) return; const r = PW.lint(o.s), by = {}; r.forEach((x) => { by[x.rule] = (by[x.rule] || 0) + 1; });
    PW.dlg('Formula linter (' + r.length + ' findings)', '<p class="muted">' + (Object.keys(by).map((k) => k + ': ' + by[k]).join(' · ') || 'Nothing to report.') + '</p>' + (r.length ? PW.table(['Cell', 'Level', 'Rule', 'Finding'], r.slice(0, 400).map((x) => [{ html: '<a data-goto="' + x.a + '">' + x.a + '</a>' }, { html: '<span class="' + (x.level === 'warn' ? 'pw-bad' : 'pw-warn') + '">' + x.level + '</span>' }, x.rule, x.msg])) : '<p class="pw-ok">No findings.</p>'));
  } });

  /* ---------- 22. What-if probe ---------- */
  PW.feature({ n: 22, group: 'Formulas and logic (set 2)', title: 'What-if probe', desc: 'Pick a formula cell, change any input in a popup and see the result and the effect of each input, without touching the sheet.', open: () => {
    const o = need(); if (!o) return; const cur = PW.cur(), a = cur ? F.addr(cur.r, cur.c) : 'A1', raw = o.s.cells[a]; if (!isF(raw)) return UI.toast(a + ' does not hold a formula', { error: true });
    const refs = PW.refsOf(raw), inputs = []; const seen = new Set(); refs.forEach((x) => { if (x.g) { if ((x.g.r1 - x.g.r0 + 1) * (x.g.c1 - x.g.c0 + 1) > 24) return; for (let r = x.g.r0; r <= x.g.r1; r++) for (let c = x.g.c0; c <= x.g.c1; c++) { const k = F.addr(r, c); if (!seen.has(k)) { seen.add(k); inputs.push(k); } } } else if (!seen.has(x.a)) { seen.add(x.a); inputs.push(x.a); } });
    const body = U.h('<div class="pw-b"></div>'), over = {};
    const calc = () => PW.evalExpr(o.s.cells, raw, over);
    const draw = () => { const base = PW.evalExpr(o.s.cells, raw), now = calc(); const sens = inputs.filter((k) => typeof PW.evalExpr(o.s.cells, k) === 'number' && !isF(o.s.cells[k])).map((k) => { const v = PW.evalExpr(o.s.cells, k), up = PW.evalExpr(o.s.cells, raw, { [k]: String(v * 1.1) }), dn = PW.evalExpr(o.s.cells, raw, { [k]: String(v * 0.9) }); return { k, d: typeof up === 'number' && typeof base === 'number' ? up - base : NaN, dn: typeof dn === 'number' && typeof base === 'number' ? dn - base : NaN }; }).filter((x) => !isNaN(x.d)).sort((x, y) => Math.abs(y.d) - Math.abs(x.d));
      body.innerHTML = '<div class="pw-mono">' + esc(raw) + '</div><p>Current result: <b>' + esc(PW.fmtVal(base)) + '</b> · With your changes: <b>' + esc(PW.fmtVal(now)) + '</b>' + (typeof base === 'number' && typeof now === 'number' ? ' (' + (now - base >= 0 ? '+' : '') + PW.fmtVal(Math.round((now - base) * 1e9) / 1e9) + ')' : '') + '</p><h4>Inputs (type a different value or formula)</h4>' + PW.table(['Cell', 'Now', 'Try'], inputs.map((k) => [{ html: '<a data-goto="' + k + '">' + k + '</a>' }, PW.fmtVal(PW.evalExpr(o.s.cells, k)), { html: '<input type="text" data-k="' + k + '" value="' + esc(over[k] !== undefined ? over[k] : o.s.cells[k] || '') + '" size="12">' }])) + '<h4>Which input matters most (±10%)</h4>' + (sens.length ? PW.table(['Input', 'If +10%', 'If −10%'], sens.slice(0, 12).map((x) => [x.k, PW.fmtVal(Math.round(x.d * 1e6) / 1e6), PW.fmtVal(Math.round(x.dn * 1e6) / 1e6)])) : '<p class="muted">No typed numeric inputs.</p>'); };
    body.addEventListener('change', (e) => { const k = e.target.dataset.k; if (!k) return; const v = e.target.value.trim(); if (v === '' || v === String(o.s.cells[k] || '')) delete over[k]; else over[k] = v; draw(); });
    draw(); PW.dlg('What if… ' + a, body, [{ label: 'Close', primary: true }]);
  } });

  /* ---------- 23. Assumptions and source register ---------- */
  PW.feature({ n: 23, group: 'Formulas and logic (set 2)', title: 'Assumption and source register', desc: 'Give input cells a source, owner and last-verified date; stale or unsourced inputs are flagged.', open: () => {
    const o = need(); if (!o) return; const sid = o.sid, body = U.h('<div class="pw-b"></div>'); let stale = PW.lsGet('stale.days', 90), only = false, filt = '';
    const draw = () => {
      const S = PW.sheet(sid), meta = S.meta || {}, rows = [];
      Object.keys(S.cells).forEach((a) => { if (isF(S.cells[a]) || !PW.isNum(S.cells[a])) return; const p = F.parseAddr(a); if (!p) return; const m = meta[a] || {}; let lab = ''; for (let c = p.c - 1; c >= 0 && !lab; c--) { const t = S.cells[F.addr(p.r, c)]; if (t !== undefined && !PW.isNum(t) && !isF(t)) lab = t; } if (!lab && p.r > 0) { const t = S.cells[F.addr(0, p.c)]; if (t !== undefined && !PW.isNum(t)) lab = t; } const age = m.verified ? Math.floor((Date.now() - Date.parse(m.verified)) / 86400000) : null; const status = !m.source && !m.owner && !m.verified ? 'no source' : age == null ? 'never verified' : age > stale ? 'stale (' + age + ' days)' : 'ok'; rows.push({ a, lab, v: S.cells[a], m, status }); });
      const shown = rows.filter((x) => (!only || x.status !== 'ok') && (!filt || (x.a + x.lab + (x.m.source || '') + (x.m.owner || '')).toLowerCase().includes(filt.toLowerCase())));
      const bad = rows.filter((x) => x.status !== 'ok').length;
      body.innerHTML = '<div class="pw-row"><label>Stale after <input type="text" data-stale value="' + stale + '" size="3"> days</label><label><input type="checkbox" data-only' + (only ? ' checked' : '') + '> Only inputs that need attention</label><input type="text" data-filt value="' + esc(filt) + '" placeholder="filter" size="14"><span class="muted">' + bad + ' of ' + rows.length + ' typed numbers need attention</span></div>' + PW.table(['Cell', 'Label', 'Value', 'Source', 'Owner', 'Verified', 'Status', ''], shown.slice(0, 300).map((x) => [{ html: '<a data-goto="' + x.a + '">' + x.a + '</a>' }, x.lab, x.v, x.m.source || '', x.m.owner || '', x.m.verified || '', { html: '<span class="' + (x.status === 'ok' ? 'pw-ok' : 'pw-bad') + '">' + x.status + '</span>' }, { html: '<button class="btn small" data-act="edit" data-a="' + x.a + '">Edit</button> <button class="btn small" data-act="ver" data-a="' + x.a + '">Verified today</button>' }])) + '<div class="pw-row"><button class="btn small" data-act="verall">Mark all shown as verified today</button><button class="btn small" data-act="csv">Export CSV</button></div>';
      body._shown = shown;
    };
    body.addEventListener('change', (e) => { if (e.target.dataset.stale !== undefined) { stale = Math.max(1, parseInt(e.target.value, 10) || 90); PW.lsSet('stale.days', stale); } else if (e.target.dataset.only !== undefined) only = e.target.checked; else if (e.target.dataset.filt !== undefined) filt = e.target.value; draw(); });
    body.addEventListener('click', async (e) => {
      const act = e.target.dataset.act; if (!act) return; const S = PW.sheet(sid), meta = Object.assign({}, S.meta || {}), today = new Date().toISOString().slice(0, 10), save = () => { PW.patchSheet(sid, { meta }, 'Assumption register'); draw(); };
      if (act === 'ver') { const a = e.target.dataset.a; meta[a] = Object.assign({}, meta[a], { verified: today }); return save(); }
      if (act === 'verall') { (body._shown || []).forEach((x) => { meta[x.a] = Object.assign({}, meta[x.a], { verified: today }); }); return save(); }
      if (act === 'edit') { const a = e.target.dataset.a, m = meta[a] || {}; const v = await PW.ask('Details for ' + a, [fld.text('source', 'Source (document, person, link)', m.source), fld.text('owner', 'Owner', m.owner), fld.text('verified', 'Last verified (YYYY-MM-DD)', m.verified || today), fld.text('note', 'Note', m.note)]); if (!v) return; meta[a] = { source: v.source, owner: v.owner, verified: v.verified, note: v.note }; return save(); }
      if (act === 'csv') { const lines = [['Cell', 'Label', 'Value', 'Source', 'Owner', 'Verified', 'Status']].concat((body._shown || []).map((x) => [x.a, x.lab, x.v, x.m.source || '', x.m.owner || '', x.m.verified || '', x.status])); U.download('assumptions.csv', '﻿' + U.csvStringify(lines.map((r) => r.map(String))), 'text/csv'); }
    });
    draw(); PW.dlg('Assumption and source register', body, [{ label: 'Close', primary: true }]);
  } });

  /* ---------- 24. Formula search by meaning ---------- */
  const TAGS = { growth: ['growth', 'percent change', 'change', 'increase', 'rate of change', 'yoy', 'growth rate'], share: ['share', 'percent of total', 'proportion', 'percentage', 'fraction of total', 'mix'], total: ['total', 'sum', 'add up', 'subtotal', 'adds'], average: ['average', 'mean', 'median', 'typical'], count: ['count', 'how many', 'number of'], extreme: ['maximum', 'minimum', 'largest', 'smallest', 'highest', 'lowest', 'top'], margin: ['margin', 'profit', 'markup', 'profit ratio'], difference: ['difference', 'variance', 'delta', 'gap', 'minus'], product: ['multiply', 'times', 'quantity times price', 'extended price', 'line total', 'product'], cagr: ['cagr', 'compound', 'compounded', 'annualized'], running: ['running total', 'cumulative', 'cumulative sum', 'year to date', 'ytd'], moving: ['moving average', 'rolling'], lookup: ['lookup', 'look up', 'find', 'match', 'fetch'], logic: ['if', 'condition', 'conditional', 'when', 'flag', 'check'], rounding: ['round', 'rounding', 'decimals'], dates: ['date', 'age', 'days between', 'duration', 'deadline', 'tenure'], text: ['text', 'join', 'combine', 'concatenate', 'name', 'clean'], rank: ['rank', 'ranking', 'percentile', 'position'], spread: ['standard deviation', 'variance', 'spread', 'volatility'], rate: ['tax', 'rate applied', 'commission', 'fee'], discount: ['discount', 'markdown', 'price reduction'], finance: ['loan', 'payment', 'npv', 'irr', 'interest', 'future value', 'present value'], ratio: ['ratio', 'per', 'divided', 'efficiency'] };
  PW.classify = (raw) => {
    let ast; try { ast = PW.parseF(raw); } catch (e) { return []; } const tags = new Set(), txt = (n) => raw.slice(n.s, n.e).replace(/\$/g, '').replace(/\s/g, '').toUpperCase(), un = (n) => (n.k === 'grp' ? un(n.x) : n);
    PW.walk(ast, (n) => {
      if (n.k === 'bin') {
        const L = un(n.l), R = un(n.r);
        if (n.o === '/') { tags.add('ratio'); if (L.k === 'bin' && L.o === '-' && txt(L.r) === txt(R)) tags.add('growth'); if (L.k === 'bin' && L.o === '-' && txt(L.l) === txt(R)) tags.add('margin'); if (R.k === 'fn' && /^SUM/.test(R.n)) tags.add('share'); if (R.k === 'ref' && /^\$[A-Za-z]+\$\d+$/.test(raw.slice(R.s, R.e))) tags.add('share'); }
        if (n.o === '-' && L.k === 'bin' && L.o === '/' && R.k === 'num' && R.v === 1) tags.add('growth');
        if (n.o === '-' && (L.k === 'ref' || R.k === 'ref')) tags.add('difference');
        if (n.o === '*') { if (L.k === 'ref' && R.k === 'ref') tags.add('product'); if ((L.k === 'ref' && R.k === 'num') || (L.k === 'num' && R.k === 'ref')) tags.add('rate'); if (n.r.k === 'grp' && R.k === 'bin' && R.o === '-' && R.l.k === 'num' && R.l.v === 1) tags.add('discount'); if (n.r.k === 'grp' && R.k === 'bin' && R.o === '+' && R.l.k === 'num' && R.l.v === 1) tags.add('rate'); }
        if (n.o === '^' && n.r.k === 'grp' && /^1\/|\/1$/.test(raw.slice(R.s, R.e).replace(/\s/g, ''))) tags.add('cagr');
        if (n.o === '&') tags.add('text');
      }
      if (n.k === 'fn') { const N = n.n;
        if (/^SUM|^SUBTOTAL|^SUMPRODUCT/.test(N)) { tags.add('total'); const a = n.args[0]; if (a && a.k === 'range') { const as = raw.slice(a.s, a.e).split(':'); if (/^\$[A-Za-z]+\$\d+$/.test(as[0]) && !/\$/.test(as[1].replace(/^[A-Za-z]+/, '').replace(/\d+/, ''))) tags.add('running'); } }
        if (/^AVERAGE|^MEDIAN|^MODE/.test(N)) { tags.add('average'); const a = n.args[0]; if (a && a.k === 'range' && !/\$/.test(raw.slice(a.s, a.e))) tags.add('moving'); }
        if (/^COUNT/.test(N)) tags.add('count'); if (/^(MAX|MIN|LARGE|SMALL)/.test(N)) tags.add('extreme'); if (/^(VLOOKUP|HLOOKUP|XLOOKUP|LOOKUP|MATCH|INDEX)$/.test(N)) tags.add('lookup'); if (/^(IF|IFS|SWITCH|IFERROR|AND|OR)$/.test(N)) tags.add('logic'); if (/^ROUND|^CEILING|^FLOOR|^TRUNC|^INT$/.test(N)) tags.add('rounding'); if (/^(DATEDIF|EDATE|EOMONTH|YEARFRAC|TODAY|NOW|NETWORKDAYS|WORKDAY|DATE|DAYS|YEAR|MONTH|DAY)$/.test(N)) tags.add('dates'); if (/^(CONCAT|CONCATENATE|TEXTJOIN|LEFT|RIGHT|MID|TRIM|PROPER|UPPER|LOWER|SUBSTITUTE|TEXT)$/.test(N)) tags.add('text'); if (/^(RANK|PERCENTILE|PERCENTRANK|QUARTILE)/.test(N)) tags.add('rank'); if (/^(STDEV|VAR)/.test(N)) tags.add('spread'); if (/^(PMT|IPMT|PPMT|FV|PV|NPV|IRR|XIRR|RATE|NPER)$/.test(N)) tags.add('finance');
      }
    });
    return Array.from(tags);
  };
  PW.feature({ n: 24, group: 'Formulas and logic (set 2)', title: 'Formula search by meaning', desc: 'Find formulas by what they compute (growth rate, share of total, running total, margin, lookup…), not by their text.', open: async () => {
    const o = need(); if (!o) return; const v = await PW.ask('Search formulas by meaning', [fld.text('q', 'What are you looking for? (e.g. growth rate, margin, running total)')]); if (!v || !v.q.trim()) return;
    const q = v.q.toLowerCase(), want = Object.keys(TAGS).filter((t) => t === q || TAGS[t].some((w) => q.includes(w) || w.includes(q)));
    const rows = []; Object.keys(o.s.cells).forEach((a) => { const raw = o.s.cells[a]; if (!isF(raw)) return; const tg = PW.classify(raw); const hit = want.some((t) => tg.includes(t)) || raw.toLowerCase().includes(q); if (hit) rows.push({ a, raw, tg }); });
    PW.dlg('Formulas matching “' + v.q + '”', '<p class="muted">Meanings searched: ' + (want.join(', ') || 'none recognised, so plain text search was used') + '. Available meanings: ' + Object.keys(TAGS).join(', ') + '.</p>' + (rows.length ? PW.table(['Cell', 'Formula', 'Looks like'], rows.slice(0, 300).map((x) => [{ html: '<a data-goto="' + x.a + '">' + x.a + '</a>' }, { html: '<span class="pw-mono">' + esc(short(x.raw, 80)) + '</span>' }, x.tg.join(', ')])) : '<p>No formulas match.</p>'));
  } });

  /* ---------- 25. Rename references across sheets ---------- */
  PW.remapRef = (text, mapFn) => { const m = /^(\$?)([A-Za-z]{1,3})(\$?)(\d+)$/.exec(text); if (!m) return text; const res = mapFn({ r: +m[4] - 1, c: F.colIndex(m[2]) }); return res ? m[1] + F.colName(res.c) + m[3] + (res.r + 1) : '#REF!'; };
  PW.rewrite = (raw, mapFn) => { let refs; try { refs = PW.refsOf(raw); } catch (e) { return raw; } let out = raw; refs.slice().sort((x, y) => y.s - x.s).forEach((x) => { const parts = x.text.split(':').map((p) => (/^[A-Za-z]+\d+$|^\$/.test(p) ? PW.remapRef(p, mapFn) : p)); out = out.slice(0, x.s) + parts.join(':') + out.slice(x.e); }); return out; };
  PW.feature({ n: 25, group: 'Formulas and logic (set 2)', title: 'Rename references everywhere', desc: 'Point every formula (and test, table and pivot setting) at a new column, row or cell, with a before/after preview.', open: async () => {
    const o = need(); if (!o) return; const sheets = K.db.all('sheets');
    const v = await PW.ask('Rename references', [fld.sel('scope', 'Where', PW.opt([['this', 'This sheet'], ['all', 'All sheets']])), fld.sel('kind', 'What moves', PW.opt([['col', 'A column (letter) → another column'], ['cell', 'One cell → another cell'], ['row', 'A row number → another row']])), fld.text('from', 'From (e.g. C, B7, 12)'), fld.text('to', 'To (e.g. F, D2, 15)')]); if (!v) return;
    let fn; const f = v.from.trim().toUpperCase(), t = v.to.trim().toUpperCase();
    if (v.kind === 'col') { if (!/^[A-Z]{1,3}$/.test(f) || !/^[A-Z]{1,3}$/.test(t)) return UI.toast('Use column letters such as C and F', { error: true }); const fc = F.colIndex(f), tc = F.colIndex(t); fn = (p) => (p.c === fc ? { r: p.r, c: tc } : p); }
    else if (v.kind === 'row') { const fr = parseInt(f, 10) - 1, tr = parseInt(t, 10) - 1; if (isNaN(fr) || isNaN(tr)) return UI.toast('Use row numbers', { error: true }); fn = (p) => (p.r === fr ? { r: tr, c: p.c } : p); }
    else { const pf = F.parseAddr(f), pt = F.parseAddr(t); if (!pf || !pt) return UI.toast('Use cell addresses such as B7', { error: true }); fn = (p) => (p.r === pf.r && p.c === pf.c ? pt : p); }
    const targets = v.scope === 'all' ? sheets : [o.s], changes = [];
    targets.forEach((s) => Object.keys(s.cells).forEach((a) => { const raw = s.cells[a]; if (!isF(raw)) return; const nf = PW.rewrite(raw, fn); if (nf !== raw) changes.push({ s, a, from: raw, to: nf }); }));
    if (!changes.length) return UI.toast('No formula refers to that');
    PW.dlg('Preview: ' + changes.length + ' formulas change', PW.table(['Sheet', 'Cell', 'Before', 'After'], changes.slice(0, 300).map((x) => [x.s.title || 'Untitled', x.a, { html: '<span class="pw-mono">' + esc(short(x.from, 60)) + '</span>' }, { html: '<span class="pw-mono">' + esc(short(x.to, 60)) + '</span>' }])), [{ label: 'Cancel' }, { label: 'Apply to ' + changes.length + ' formulas', primary: true, onClick: () => { const by = {}; changes.forEach((c) => { (by[c.s.id] = by[c.s.id] || {})[c.a] = c.to; }); Object.keys(by).forEach((id) => PW.write(id, by[id], 'Rename references ' + v.from + ' to ' + v.to, { note: 'rename refs' })); UI.toast(changes.length + ' formulas updated'); } }]);
  } });
})();
