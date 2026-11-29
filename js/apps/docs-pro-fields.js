/* GSD Docs Pro: fields, content controls and forms, macros, add-ins.
   Fields: { PAGE }, { NUMPAGES }, { DATE \@ "d MMMM yyyy" }, { IF … }, { = SUM(ABOVE) \# "#,##0.00" }, { SEQ Figure },
   { REF bookmark }, { PAGEREF … }, { SET }, { ASK }, { FILLIN }, { DOCPROPERTY }, nested fields and the \* \# \@ switches.
   F9 updates, Alt+F9 shows codes, Ctrl+F11 locks, Ctrl+Shift+F9 unlinks.
   Content controls: plain and rich text, check box, combo box, drop-down list, date picker, picture, repeating section,
   with titles, tags, placeholders, locking, design mode, and export or import of the form data.
   Macros: GSD's security policy forbids running arbitrary code, so macros are written in a small, safe macro language
   (type, find, replace, style, run a menu command, loops over paragraphs, conditions, variables) and can be recorded.
   Add-ins: packages of macros and reusable snippets, installed from a file. */
(function () {
  'use strict';
  const DP = K.dp, U = K.util, UI = K.ui, esc = U.esc;
  const FD = (DP.fields = {});
  const ed = () => DP.ed();

  DP.css('dp-fields-css', `
.doc-editor .dp-fld { background: color-mix(in srgb, #9aa4b8 18%, transparent); border-radius: 2px; }
.doc-editor .dp-fld[data-lock] { background: color-mix(in srgb, #e0a800 18%, transparent); }
.doc-editor.dp-codes .dp-fld, .doc-editor .dp-fld[data-show-code] { font-size: 0; }
.doc-editor.dp-codes .dp-fld::before, .doc-editor .dp-fld[data-show-code]::before { content: '{ ' attr(data-field) ' }'; font-size: 12px; font-family: ui-monospace, monospace; color: #444; }
@media print { .doc-editor .dp-fld, .doc-editor .cc { background: none !important; outline: 0 !important; } .doc-editor .cc-add { display: none; } }
.doc-editor .cc { outline: 1px dotted color-mix(in srgb, #2f5bea 55%, transparent); outline-offset: 1px; border-radius: 2px; }
.doc-editor .cc[data-empty] { color: #7b8190; }
.doc-editor .cc.ff { background: #e9e9e9; outline: 0; }
.doc-editor .cc-check, .doc-editor .cc-drop, .doc-editor .cc-date, .doc-editor .cc-pic { cursor: pointer; user-select: none; }
.doc-editor .cc-drop::after, .doc-editor .cc-combo::after { content: ' ▾'; font-size: .8em; color: #2f5bea; }
.doc-editor .cc-date::after { content: ' 📅'; font-size: .8em; }
.doc-editor div.cc { display: block; padding: 2px 4px; margin: 4px 0; }
.doc-editor .cc-rep > .cc-item { border-left: 2px solid color-mix(in srgb, #2f5bea 35%, transparent); padding-left: 6px; margin: 4px 0; }
.doc-editor .cc-add { display: inline-block; margin: 2px 0; font-size: 12px; color: #2f5bea; cursor: pointer; border: 1px dashed #93a4d4; border-radius: 4px; padding: 0 6px; user-select: none; }
.doc-editor.cc-design .cc[data-title]::before { content: attr(data-title); font-size: 10px; background: #2f5bea; color: #fff; padding: 0 4px; border-radius: 3px 3px 0 0; margin-right: 3px; vertical-align: top; }
.dp-mac-ed { width: 100%; min-height: 260px; font-family: ui-monospace, monospace; font-size: 12.5px; tab-size: 2; }
.dp-mac-help { font-size: 12px; max-height: 260px; overflow: auto; } .dp-mac-help code { background: var(--surface-2, #f3f4f7); padding: 0 3px; border-radius: 3px; }
`);

  /* ======================================================================
     FIELD CODES
     ====================================================================== */
  /* split a field code into words, keeping "quoted strings" and switches */
  FD.tokens = (code) => { const out = []; const re = /"((?:[^"\\]|\\.)*)"|(\\[*#@!a-zA-Z]+)|([^\s"]+)/g; let m; while ((m = re.exec(code))) out.push(m[1] != null ? { s: m[1].replace(/\\"/g, '"'), q: 1 } : m[2] ? { s: m[2], sw: 1 } : { s: m[3] }); return out; };
  const switches = (toks) => { const sw = {}; const rest = []; for (let i = 0; i < toks.length; i++) { const t = toks[i]; if (t.sw) { const k = t.s.slice(1); const n = toks[i + 1]; if (/^[*#@]$/.test(k) || /^[a-z]$/i.test(k)) { if (n && !n.sw && (k === '*' || k === '#' || k === '@' || /^[rsdfcp]$/i.test(k))) { (sw[k] = sw[k] || []).push(n.s); i++; } else (sw[k] = sw[k] || []).push(true); } else sw[k] = [true]; } else rest.push(t); } return { sw, rest }; };

  /* ---------- formatting switches ---------- */
  const ROMAN = (n) => { n = Math.floor(n); if (n <= 0 || n > 3999) return String(n); const m = [[1000, 'm'], [900, 'cm'], [500, 'd'], [400, 'cd'], [100, 'c'], [90, 'xc'], [50, 'l'], [40, 'xl'], [10, 'x'], [9, 'ix'], [5, 'v'], [4, 'iv'], [1, 'i']]; let s = ''; for (const [v, r] of m) while (n >= v) { s += r; n -= v; } return s; };
  const ALPHA = (n) => { n = Math.floor(n); if (n <= 0) return String(n); const c = String.fromCharCode(97 + ((n - 1) % 26)); return c.repeat(Math.floor((n - 1) / 26) + 1); };
  const ONES = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ');
  const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
  const card = (n) => { n = Math.floor(Math.abs(n)); if (n < 20) return ONES[n]; if (n < 100) return TENS[Math.floor(n / 10)] + (n % 10 ? '-' + ONES[n % 10] : ''); if (n < 1000) return ONES[Math.floor(n / 100)] + ' hundred' + (n % 100 ? ' ' + card(n % 100) : ''); for (const [v, w] of [[1e9, 'billion'], [1e6, 'million'], [1e3, 'thousand']]) if (n >= v) return card(Math.floor(n / v)) + ' ' + w + (n % v ? ' ' + card(n % v) : ''); return String(n); };
  const ordWord = (n) => { const c = card(n); const irr = { one: 'first', two: 'second', three: 'third', five: 'fifth', eight: 'eighth', nine: 'ninth', twelve: 'twelfth' }; const m = /([a-z]+)$/.exec(c); const last = m[1]; return c.slice(0, -last.length) + (irr[last] || (last.endsWith('y') ? last.slice(0, -1) + 'ieth' : last + 'th')); };
  const ordinal = (n) => { n = Math.floor(n); const s = ['th', 'st', 'nd', 'rd'], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); };
  FD.fmtGeneral = (v, f) => {
    const n = parseFloat(v); const k = String(f);
    switch (k) {
      case 'Upper': return String(v).toUpperCase();
      case 'Lower': return String(v).toLowerCase();
      case 'Caps': return String(v).replace(/\b\p{L}/gu, (c) => c.toUpperCase());
      case 'FirstCap': return String(v).replace(/\p{L}/u, (c) => c.toUpperCase());
      case 'roman': return isNaN(n) ? v : ROMAN(n);
      case 'Roman': case 'ROMAN': return isNaN(n) ? v : ROMAN(n).toUpperCase();
      case 'alphabetic': return isNaN(n) ? v : ALPHA(n);
      case 'ALPHABETIC': case 'Alphabetic': return isNaN(n) ? v : ALPHA(n).toUpperCase();
      case 'Arabic': return isNaN(n) ? v : String(Math.floor(n));
      case 'CardText': return isNaN(n) ? v : card(n);
      case 'OrdText': return isNaN(n) ? v : ordWord(n);
      case 'Ordinal': return isNaN(n) ? v : ordinal(n);
      case 'Hex': return isNaN(n) ? v : Math.floor(n).toString(16).toUpperCase();
      case 'DollarText': { if (isNaN(n)) return v; const c = Math.round((n - Math.floor(n)) * 100); return card(Math.floor(n)) + ' and ' + String(c).padStart(2, '0') + '/100'; }
      default: return v;
    }
  };
  /* numeric picture: # 0 , . with literal prefix and suffix, and an optional ;negative part */
  FD.fmtNumber = (v, pic) => {
    let n = parseFloat(v); if (isNaN(n)) return v;
    const parts = String(pic).split(';'); let p = parts[0];
    if (n < 0 && parts[1]) { p = parts[1]; n = -n; } else if (n === 0 && parts[2]) p = parts[2];
    const m = /[#0][#0,]*(\.[#0x]+)?/.exec(p); if (!m) return String(n);
    const pre = p.slice(0, m.index).replace(/'/g, ''), post = p.slice(m.index + m[0].length).replace(/'/g, '');
    const dec = m[1] ? m[1].length - 1 : 0, group = m[0].includes(',');
    const minInt = (m[0].split('.')[0].match(/0/g) || []).length;
    let s = Math.abs(n).toFixed(dec); let [i, f] = s.split('.'); i = i.padStart(minInt, '0'); if (group) i = i.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    if (m[1] && /^\.#+$/.test(m[1]) && f) f = f.replace(/0+$/, '');
    return (n < 0 ? '-' : '') + pre + i + (f ? '.' + f : '') + post;
  };
  const MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const DAY = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  FD.fmtDate = (d, pic) => {
    if (!(d instanceof Date) || isNaN(d)) return '';
    if (!pic) return d.toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' });
    const h12 = /am\/pm/i.test(pic);
    return String(pic).replace(/'([^']*)'|dddd|ddd|dd|d|MMMM|MMM|MM|M|yyyy|yy|HH|H|hh|h|mm|m|ss|s|AM\/PM|am\/pm/g, (t, lit) => {
      if (lit != null) return lit;
      const H = d.getHours();
      switch (t) {
        case 'dddd': return DAY[d.getDay()]; case 'ddd': return DAY[d.getDay()].slice(0, 3); case 'dd': return String(d.getDate()).padStart(2, '0'); case 'd': return String(d.getDate());
        case 'MMMM': return MON[d.getMonth()]; case 'MMM': return MON[d.getMonth()].slice(0, 3); case 'MM': return String(d.getMonth() + 1).padStart(2, '0'); case 'M': return String(d.getMonth() + 1);
        case 'yyyy': return String(d.getFullYear()); case 'yy': return String(d.getFullYear()).slice(2);
        case 'HH': return String(H).padStart(2, '0'); case 'H': return String(H);
        case 'hh': return String(h12 ? (H % 12 || 12) : H).padStart(2, '0'); case 'h': return String(h12 ? (H % 12 || 12) : H);
        case 'mm': return String(d.getMinutes()).padStart(2, '0'); case 'm': return String(d.getMinutes());
        case 'ss': return String(d.getSeconds()).padStart(2, '0'); case 's': return String(d.getSeconds());
        case 'AM/PM': return H < 12 ? 'AM' : 'PM'; case 'am/pm': return H < 12 ? 'am' : 'pm';
        default: return t;
      }
    });
  };

  /* ---------- expressions: = fields, IF, and the macro language share this ---------- */
  const colNum = (s) => s.split('').reduce((a, c) => a * 26 + c.charCodeAt(0) - 64, 0);
  FD.expr = (src, env = {}) => {
    const s = String(src); let i = 0;
    const ws = () => { while (/\s/.test(s[i] || '')) i++; };
    const tableOf = () => env.node && env.node.closest && env.node.closest('table');
    const cellGrid = () => { const t = tableOf(); if (!t) return null; return Array.from(t.rows).map((r) => Array.from(r.cells)); };
    const num = (txt) => { const m = /-?[\d,]*\.?\d+/.exec(String(txt).replace(/[^\d.,\-]/g, (c) => (c === ' ' ? '' : ' '))); return m ? parseFloat(m[0].replace(/,/g, '')) : NaN; };
    const dirVals = (dir) => {
      const cell = env.node && env.node.closest && env.node.closest('td,th'); const g = cellGrid(); if (!cell || !g) return [];
      const r = g.findIndex((row) => row.includes(cell)), c = g[r].indexOf(cell); const out = [];
      const take = (x) => { const v = num(x.textContent); if (!isNaN(v)) out.push(v); };
      if (dir === 'ABOVE') for (let k = r - 1; k >= 0; k--) { if (g[k][c]) take(g[k][c]); }
      if (dir === 'BELOW') for (let k = r + 1; k < g.length; k++) { if (g[k][c]) take(g[k][c]); }
      if (dir === 'LEFT') for (let k = c - 1; k >= 0; k--) take(g[r][k]);
      if (dir === 'RIGHT') for (let k = c + 1; k < g[r].length; k++) take(g[r][k]);
      return out;
    };
    const cellRef = (ref) => { const g = cellGrid(); if (!g) return []; const one = (a) => { const m = /^([A-Z]+)(\d+)$/.exec(a); return m ? [parseInt(m[2], 10) - 1, colNum(m[1]) - 1] : null; }; const [a, b] = ref.split(':').map(one); if (!a) return []; const e2 = b || a; const out = []; for (let r = Math.min(a[0], e2[0]); r <= Math.max(a[0], e2[0]); r++) for (let c = Math.min(a[1], e2[1]); c <= Math.max(a[1], e2[1]); c++) { const x = g[r] && g[r][c]; if (x) { const v = num(x.textContent); if (!isNaN(v)) out.push(v); } } return out; };
    const varOf = (name) => { if (env.vars && Object.prototype.hasOwnProperty.call(env.vars, name)) return env.vars[name]; const bm = ed() && ed().querySelector('#bm-' + CSS.escape(name)); if (bm) { const t = FD.bookmarkText(bm); const n = num(t); return isNaN(n) ? t : n; } return env.strict ? (() => { throw new Error('Unknown name: ' + name); })() : 0; };
    const FN = {
      SUM: (a) => a.flat().reduce((x, y) => x + (+y || 0), 0), AVERAGE: (a) => { const f = a.flat(); return f.length ? FN.SUM(f) / f.length : 0; }, COUNT: (a) => a.flat().length,
      MAX: (a) => Math.max(...a.flat()), MIN: (a) => Math.min(...a.flat()), PRODUCT: (a) => a.flat().reduce((x, y) => x * y, 1),
      ABS: (a) => Math.abs(a[0]), INT: (a) => Math.trunc(a[0]), ROUND: (a) => { const p = Math.pow(10, a[1] || 0); return Math.round(a[0] * p) / p; }, MOD: (a) => a[0] % a[1], SIGN: (a) => Math.sign(a[0]),
      AND: (a) => (a.every(Boolean) ? 1 : 0), OR: (a) => (a.some(Boolean) ? 1 : 0), NOT: (a) => (a[0] ? 0 : 1), IF: (a) => (a[0] ? a[1] : a[2]), TRUE: () => 1, FALSE: () => 0,
      DEFINED: (a) => (a[0] !== undefined ? 1 : 0), LEN: (a) => String(a[0]).length, UPPER: (a) => String(a[0]).toUpperCase(), LOWER: (a) => String(a[0]).toLowerCase(),
    };
    const primary = () => {
      ws(); const c = s[i];
      if (c === '(') { i++; const v = cmp(); ws(); if (s[i] === ')') i++; return v; }
      if (c === '-') { i++; return -primary(); }
      if (c === '+') { i++; return primary(); }
      if (c === '"') { let j = i + 1, out = ''; while (j < s.length && s[j] !== '"') { if (s[j] === '\\' && s[j + 1]) j++; out += s[j++]; } i = j + 1; return out; }
      let m = /^\d[\d,]*\.?\d*(?:[eE][-+]?\d+)?%?|^\.\d+%?/.exec(s.slice(i));
      if (m) { i += m[0].length; let v = parseFloat(m[0].replace(/,/g, '')); if (m[0].endsWith('%')) v /= 100; return v; }
      m = /^[A-Za-z_$][\w.$]*(?::[A-Z]+\d+)?/.exec(s.slice(i));
      if (m) {
        const name = m[0]; i += name.length; ws();
        const up = name.toUpperCase();
        if (s[i] === '(' && FN[up]) { i++; const args = []; ws(); if (s[i] !== ')') { for (;;) { ws(); const w = /^(ABOVE|BELOW|LEFT|RIGHT)\b/.exec(s.slice(i)); if (w) { i += w[0].length; args.push(dirVals(w[1])); } else { const rr = /^[A-Z]+\d+(?::[A-Z]+\d+)?(?=\s*[,)])/.exec(s.slice(i)); if (rr && cellGrid()) { i += rr[0].length; args.push(cellRef(rr[0])); } else args.push(cmp()); } ws(); if (s[i] === ',' || s[i] === ';') { i++; continue; } break; } } ws(); if (s[i] === ')') i++; return FN[up](args.map((a) => (Array.isArray(a) ? a : a))); }
        if (/^[A-Z]+\d+(:[A-Z]+\d+)?$/.test(name) && cellGrid()) { const v = cellRef(name); return name.includes(':') ? v : v[0] || 0; }
        if (up === 'TRUE') return 1; if (up === 'FALSE') return 0;
        return varOf(name.replace(/^\$/, ''));
      }
      throw new Error('Syntax error in expression');
    };
    const pow = () => { let v = primary(); ws(); while (s[i] === '^') { i++; v = Math.pow(v, primary()); ws(); } return v; };
    const mul = () => { let v = pow(); for (;;) { ws(); const c = s[i]; if (c === '*' || c === '/') { i++; const r = pow(); v = c === '*' ? v * r : v / r; } else return v; } };
    const add = () => { let v = mul(); for (;;) { ws(); const c = s[i]; if (c === '+' || c === '-') { i++; const r = mul(); v = c === '+' && (typeof v === 'string' || typeof r === 'string') ? String(v) + String(r) : c === '+' ? v + r : v - r; } else if (c === '&') { i++; v = String(v) + String(mul()); } else return v; } };
    const cmp = () => { let v = add(); ws(); const m = /^(<=|>=|<>|!=|==|=|<|>)/.exec(s.slice(i)); if (!m) return v; i += m[0].length; const r = add(); switch (m[1]) { case '<=': return v <= r ? 1 : 0; case '>=': return v >= r ? 1 : 0; case '<>': case '!=': return v != r ? 1 : 0; case '<': return v < r ? 1 : 0; case '>': return v > r ? 1 : 0; default: return v == r ? 1 : 0; } }; // eslint-disable-line eqeqeq
    const v = cmp(); ws(); if (i < s.length) throw new Error('Unexpected “' + s.slice(i, i + 10) + '”');
    return v;
  };
  FD.bookmarkText = (bm) => { if (bm.textContent) return bm.textContent; const blk = DP.blockOf(bm) || bm.parentElement; if (!blk) return ''; const r = document.createRange(); r.setStartAfter(bm); r.setEndAfter(blk.lastChild || blk); const t = r.toString(); return (t.match(/^\s*\S+(?:\s+\S+){0,6}/) || [''])[0].trim(); };
  const wild = (a, b) => { if (!/[*?]/.test(b)) return a === b; const re = new RegExp('^' + b.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.') + '$', 'i'); return re.test(a); };

  /* ---------- evaluate one field ---------- */
  const LEGACY = { date: 'DATE', time: 'TIME', title: 'TITLE', words: 'NUMWORDS', page: 'PAGE', file: 'FILENAME', author: 'AUTHOR' };
  FD.pageOf = (node) => { const L = DP.layout; if (!L || !node || !node.getBoundingClientRect) return null; const pages = L.pages(); if (!pages.length) return null; const e = ed(); const y = node.getBoundingClientRect().top - e.getBoundingClientRect().top; let p = pages[0]; for (const q of pages) if (q.top <= y + 1) p = q; return p; };
  FD.evaluate = async (code, node, ctx = {}) => {
    code = String(code).trim(); if (LEGACY[code]) code = LEGACY[code];
    /* nested fields: evaluate the innermost { … } first */
    let guard = 0;
    while (/\{[^{}]*\}/.test(code) && guard++ < 30) { const m = /\{([^{}]*)\}/.exec(code); const v = await FD.evaluate(m[1], node, ctx); code = code.slice(0, m.index) + (v === '' || isNaN(+v) ? '"' + v.replace(/"/g, '\\"') + '"' : v) + code.slice(m.index + m[0].length); }
    const vars = (ctx.vars = ctx.vars || {});
    const first = /^\s*(=|[A-Za-z]+)/.exec(code); if (!first) return '';
    const name = first[1].toUpperCase();
    const body = code.slice(first[0].length);
    const { sw, rest } = switches(FD.tokens(body));
    const arg = (k) => (rest[k] ? rest[k].s : '');
    const d = DP.doc() || {};
    let v = '';
    const L = DP.layout;
    switch (name) {
      case '=': { const exprText = body.replace(/\\[#*@][\s]*("[^"]*"|\S+)/g, '').trim(); try { v = FD.expr(exprText, { node, vars }); } catch (e) { return '!Syntax Error, ' + e.message; } if (sw['#']) return FD.fmtNumber(v, sw['#'][0]); if (typeof v === 'number') v = Math.round(v * 1e10) / 1e10; break; }
      case 'IF': {
        /* IF expr op expr "true" "false"; the comparison may be inside one token */
        const toks = rest.map((t) => (t.q ? '"' + t.s.replace(/"/g, '\\"') + '"' : t.s));
        const opIdx = toks.findIndex((t) => /^(=|<>|<|>|<=|>=)$/.test(t));
        let cond;
        if (opIdx > 0) {
          const a = rest[0].q ? rest[0].s : (() => { try { return FD.expr(toks.slice(0, opIdx).join(' '), { node, vars, strict: true }); } catch (e) { return toks.slice(0, opIdx).join(' '); } })();
          const bTok = rest[opIdx + 1]; const b = bTok.q ? bTok.s : (() => { try { return FD.expr(bTok.s, { node, vars, strict: true }); } catch (e) { return bTok.s; } })();
          const op = toks[opIdx]; const na = parseFloat(a), nb = parseFloat(b); const numeric = !isNaN(na) && !isNaN(nb) && String(a).trim() !== '' && String(b).trim() !== '';
          cond = op === '=' ? (numeric ? na === nb : wild(String(a), String(b))) : op === '<>' ? (numeric ? na !== nb : !wild(String(a), String(b))) : op === '<' ? (numeric ? na < nb : a < b) : op === '>' ? (numeric ? na > nb : a > b) : op === '<=' ? (numeric ? na <= nb : a <= b) : (numeric ? na >= nb : a >= b);
          v = cond ? arg(opIdx + 2) : arg(opIdx + 3);
        } else { try { cond = !!FD.expr(toks[0] || '0', { node, vars }); } catch (e) { cond = false; } v = cond ? arg(1) : arg(2); }
        break;
      }
      case 'PAGE': { const p = ctx.page || FD.pageOf(node); v = p ? String(p.num || p.i + 1) : '1'; if (p && L && !sw['*']) v = L.fmtNum(p.num || p.i + 1, p.fmt); break; }
      case 'NUMPAGES': v = String(L ? Math.max(1, L.pages().length) : 1); break;
      case 'SECTIONPAGES': case 'SECTION': v = (L && L.fieldValue(name, ctx.page || FD.pageOf(node))) || '1'; break;
      case 'DATE': case 'TIME': case 'CREATEDATE': case 'SAVEDATE': case 'PRINTDATE': {
        const when = name === 'CREATEDATE' ? new Date(d.created || d.createdAt || Date.now()) : name === 'SAVEDATE' ? new Date(d.updated || d.updatedAt || Date.now()) : name === 'PRINTDATE' ? (d.printed ? new Date(d.printed) : null) : new Date();
        if (!when) { v = '0/0/0000'; break; }
        v = FD.fmtDate(when, sw['@'] ? sw['@'][0] : name === 'TIME' ? 'h:mm am/pm' : null); break;
      }
      case 'TITLE': v = d.title || 'Untitled'; break;
      case 'FILENAME': v = DP.safeName(d.title || 'Untitled') + '.docx'; break;
      case 'AUTHOR': case 'USERNAME': v = (d.props && d.props.author) || DP.user().name; break;
      case 'USERINITIALS': v = DP.user().initials; break;
      case 'NUMWORDS': v = String(DP.wordsOf(ed().innerText).length); break;
      case 'NUMCHARS': v = String(ed().innerText.replace(/\s/g, '').length); break;
      case 'SUBJECT': case 'KEYWORDS': case 'COMMENTS': v = (d.props && d.props[name.toLowerCase()]) || ''; break;
      case 'DOCPROPERTY': { const k = arg(0); const map = { Title: d.title, Author: (d.props && d.props.author) || DP.user().name, Words: String(DP.wordsOf(ed().innerText).length), Pages: String(L ? L.pages().length : 1), Characters: String(ed().innerText.replace(/\s/g, '').length), Paragraphs: String(ed().querySelectorAll('p,li,h1,h2,h3,h4,h5,h6').length), Company: d.props && d.props.company }; v = map[k] != null ? map[k] : (d.props && d.props[k]) || ''; break; }
      case 'SEQ': { const id = arg(0) || 'Seq'; const seq = (ctx.seq = ctx.seq || {}); if (sw.r) seq[id] = parseInt(sw.r[0], 10) || 1; else if (!sw.c) seq[id] = (seq[id] || 0) + 1; v = String(seq[id] || 0); if (sw.h) v = ''; break; }
      case 'REF': { const bmN = arg(0); if (vars[bmN] != null) { v = String(vars[bmN]); break; } const bm = ed().querySelector('#bm-' + CSS.escape(bmN)) || ed().querySelector('#' + CSS.escape(bmN)); v = bm ? FD.bookmarkText(bm) : 'Error! Reference source not found.'; if (sw.h === undefined && sw.n) v = (v.match(/^\s*[\d.]+/) || [v])[0]; break; }
      case 'PAGEREF': { const bm = ed().querySelector('#bm-' + CSS.escape(arg(0))) || ed().querySelector('#' + CSS.escape(arg(0))); const p = bm && FD.pageOf(bm); v = p ? String(p.num || p.i + 1) : 'Error! Bookmark not defined.'; break; }
      case 'SET': { vars[arg(0)] = arg(1); v = ''; break; }
      case 'ASK': { if (ctx.noPrompt) { v = ''; break; } const ans = await UI.prompt(arg(1) || 'Value for ' + arg(0), sw.d ? sw.d[0] : vars[arg(0)] || ''); if (ans != null) vars[arg(0)] = ans; v = ''; break; }
      case 'FILLIN': { if (ctx.noPrompt) return node ? node.textContent : ''; const ans = await UI.prompt(arg(0) || 'Fill in', sw.d ? sw.d[0] : node ? node.textContent : ''); v = ans == null ? (node ? node.textContent : '') : ans; break; }
      case 'QUOTE': v = rest.map((t) => t.s).join(' '); break;
      case 'SYMBOL': { const n = parseInt(arg(0), sw.h ? 16 : 10); v = isNaN(n) ? '' : String.fromCodePoint(n); break; }
      case 'HYPERLINK': v = sw.o ? sw.o[0] : arg(0); break;
      case 'MERGEFIELD': v = (ctx.record && ctx.record[arg(0)] != null) ? String(ctx.record[arg(0)]) : '«' + arg(0) + '»'; break;
      case 'STYLEREF': v = (L && L.fieldValue('STYLEREF', ctx.page || FD.pageOf(node), arg(0))) || ''; break;
      default: return node ? node.textContent : 'Error! Unknown field: ' + name;
    }
    if (sw['*']) sw['*'].forEach((f) => { if (f !== 'MERGEFORMAT' && f !== 'CHARFORMAT') v = FD.fmtGeneral(v, f); });
    if (sw['#'] && name !== '=') v = FD.fmtNumber(v, sw['#'][0]);
    return String(v == null ? '' : v);
  };

  /* ---------- update, show codes, lock, unlink ---------- */
  FD.all = () => Array.from(ed().querySelectorAll('[data-field]')).filter((f) => !f.closest('.dp-pages'));
  FD.inSelection = () => { const s = getSelection(); if (!s.rangeCount) return []; const r = s.getRangeAt(0); const all = FD.all(); const hit = all.filter((f) => r.intersectsNode(f)); if (hit.length) return hit; const a = s.anchorNode && (s.anchorNode.nodeType === 1 ? s.anchorNode : s.anchorNode.parentElement); const f = a && a.closest('[data-field]'); return f ? [f] : []; };
  FD.update = async (list, opts = {}) => {
    const fields = list || FD.all(); if (!fields.length) { if (!opts.quiet) UI.toast('No fields to update'); return 0; }
    /* SEQ and SET need document order, so the whole document is walked and only the chosen fields are written */
    const ctx = { vars: {}, seq: {}, noPrompt: !!opts.noPrompt };
    let n = 0;
    for (const f of FD.all()) {
      const code = f.dataset.field; const want = fields.includes(f);
      const v = await FD.evaluate(code, f, want && !f.dataset.lock ? ctx : Object.assign(ctx, { noPrompt: true }));
      ctx.noPrompt = !!opts.noPrompt;
      if (!want || f.dataset.lock) continue;
      if (f.textContent !== v) { f.textContent = v; n++; }
      if (!f.classList.contains('dp-fld')) f.classList.add('dp-fld');
      f.setAttribute('contenteditable', 'false');
    }
    if (n) DP.fire();
    if (!opts.quiet) UI.toast(n ? n + ' field' + (n > 1 ? 's' : '') + ' updated' : 'Fields are up to date');
    return n;
  };
  FD.toggleCodes = (one) => { if (one) { const f = FD.inSelection(); if (!f.length) return FD.toggleCodes(); f.forEach((x) => x.toggleAttribute('data-show-code')); return; } ed().classList.toggle('dp-codes'); };
  FD.lock = (on) => { const f = FD.inSelection(); if (!f.length) return UI.toast('Put the cursor in a field'); f.forEach((x) => (on ? x.setAttribute('data-lock', '1') : x.removeAttribute('data-lock'))); DP.fire(); UI.toast(on ? 'Field locked' : 'Field unlocked'); };
  FD.unlink = () => { const f = FD.inSelection(); if (!f.length) return UI.toast('Put the cursor in a field or select some'); f.forEach((x) => x.replaceWith(document.createTextNode(x.textContent))); DP.fire(); };
  FD.markup = (code, text) => '<span class="dp-fld" contenteditable="false" data-field="' + esc(code) + '">' + esc(text == null ? '' : text) + '</span>';
  FD.insertCode = async (code) => { DP.restore(); const r = getSelection().rangeCount ? getSelection().getRangeAt(0) : null; const probe = r ? (r.startContainer.nodeType === 1 ? r.startContainer : r.startContainer.parentElement) : null; const v = await FD.evaluate(code, probe, { vars: {}, seq: {} }); const html = FD.markup(code, v); if (DP.obj && DP.obj.put) DP.obj.put(html); else DP.insertHtml(html); if (/^\s*SEQ\b/i.test(code)) await FD.update(null, { quiet: true, noPrompt: true }); };
  FD.CATALOG = [
    ['PAGE', 'Page number', ''], ['NUMPAGES', 'Number of pages', ''], ['SECTIONPAGES', 'Pages in this section', ''], ['SECTION', 'Section number', ''],
    ['DATE', 'Today’s date', '\\@ "d MMMM yyyy"'], ['TIME', 'The time', '\\@ "h:mm am/pm"'], ['CREATEDATE', 'Date created', '\\@ "d MMM yyyy"'], ['SAVEDATE', 'Date last saved', '\\@ "d MMM yyyy"'], ['PRINTDATE', 'Date last printed', ''],
    ['TITLE', 'Document title', ''], ['AUTHOR', 'Author', ''], ['FILENAME', 'File name', ''], ['USERNAME', 'Your name', ''], ['USERINITIALS', 'Your initials', ''], ['NUMWORDS', 'Word count', ''], ['NUMCHARS', 'Character count', ''], ['DOCPROPERTY', 'A document property', 'Company'],
    ['=', 'Formula (=SUM(ABOVE), =A1*B2, bookmarks…)', 'SUM(ABOVE) \\# "#,##0.00"'], ['IF', 'Show one text or another', '{ NUMPAGES } > 1 "Several pages" "One page"'],
    ['SEQ', 'Numbering sequence (figures, tables…)', 'Figure \\* ARABIC'], ['REF', 'Text of a bookmark', 'bookmark1'], ['PAGEREF', 'Page of a bookmark', 'bookmark1'],
    ['SET', 'Set a value for later fields', 'Price 25'], ['ASK', 'Ask for a value when updated', 'Name "What is the client’s name?"'], ['FILLIN', 'Ask for text when updated', '"Type the subject"'],
    ['QUOTE', 'Literal text', '"Hello"'], ['SYMBOL', 'Character by code', '9733'], ['STYLEREF', 'Nearest heading text (headers)', 'h1'], ['HYPERLINK', 'Link text', '"https://example.com"'], ['MERGEFIELD', 'Mail merge field', 'FirstName'],
  ];
  FD.dialog = async (field) => {
    const body = U.h('<div style="width:620px"><div style="display:flex;gap:10px"><select class="inp" size="14" style="width:220px" data-n>' + FD.CATALOG.map((c, i) => '<option value="' + i + '">' + (c[0] === '=' ? '= (Formula)' : c[0]) + '</option>').join('') + '</select><div style="flex:1"><div class="dp-muted" data-desc></div><label class="dp-field"><span>Field code</span><input class="inp" data-code style="font-family:ui-monospace,monospace"></label><div class="dp-muted">Switches: <code>\\* Upper</code> <code>\\* roman</code> <code>\\* CardText</code> <code>\\* Ordinal</code> · <code>\\# "#,##0.00"</code> · <code>\\@ "dddd d MMMM yyyy"</code>. Fields can be nested with { }.</div><label class="dp-field" style="margin-top:8px"><span>Result</span><div data-res style="padding:6px;border:1px solid var(--line,#ddd);border-radius:4px;min-height:22px"></div></label><label><input type="checkbox" data-lock> Lock (don’t change on update)</label></div></div></div>');
    const sel = body.querySelector('[data-n]'), code = body.querySelector('[data-code]'), res = body.querySelector('[data-res]');
    const show = U.debounce(async () => { try { res.textContent = await FD.evaluate(code.value, field || null, { vars: {}, seq: {}, noPrompt: true }); } catch (e) { res.textContent = e.message; } }, 150);
    sel.onchange = () => { const c = FD.CATALOG[+sel.value]; body.querySelector('[data-desc]').textContent = c[1]; code.value = (c[0] === '=' ? '= ' : c[0] + ' ') + c[2]; show(); };
    code.oninput = show;
    if (field) { code.value = field.dataset.field; body.querySelector('[data-lock]').checked = !!field.dataset.lock; const k = FD.CATALOG.findIndex((c) => code.value.trim().toUpperCase().startsWith(c[0] === '=' ? '=' : c[0] + ' ') || code.value.trim().toUpperCase() === c[0]); if (k >= 0) sel.value = String(k); show(); } else { sel.value = '4'; sel.onchange(); }
    const ok = await DP.dlg(field ? 'Edit field' : 'Insert field', body, [{ label: 'Cancel', value: false }, { label: field ? 'Update' : 'Insert', primary: true, value: true }]);
    if (!ok || !code.value.trim()) return;
    if (field) { field.dataset.field = code.value.trim(); if (body.querySelector('[data-lock]').checked) field.setAttribute('data-lock', '1'); else field.removeAttribute('data-lock'); await FD.update([field], { quiet: true }); DP.fire(); }
    else { await FD.insertCode(code.value.trim()); if (body.querySelector('[data-lock]').checked) { const f = FD.all().pop(); if (f) f.setAttribute('data-lock', '1'); } }
  };
  /* headers and footers: everything the layout module does not know goes through this engine */
  if (DP.layout && DP.layout.fieldValue) {
    const base = DP.layout.fieldValue;
    DP.layout.fieldValue = (name, p, arg) => { const v = base(name, p, arg); if (v != null) return v; return FD.syncValue(name + (arg ? ' ' + arg : ''), p); };
  }
  /* synchronous subset for headers (no prompts) */
  FD.syncValue = (code, p) => {
    const m = /^\s*(=|[A-Za-z]+)/.exec(code); if (!m) return null; const name = m[1].toUpperCase(); const { sw, rest } = switches(FD.tokens(code.slice(m[0].length)));
    let v = null; const d = DP.doc() || {};
    if (name === '=') { try { v = FD.expr(code.slice(m[0].length).replace(/\\[#*@][\s]*("[^"]*"|\S+)/g, ''), {}); if (sw['#']) v = FD.fmtNumber(v, sw['#'][0]); } catch (e) { v = '!Syntax Error'; } }
    else if (/^(CREATEDATE|SAVEDATE)$/.test(name)) v = FD.fmtDate(new Date(name === 'CREATEDATE' ? d.created || Date.now() : d.updated || Date.now()), sw['@'] && sw['@'][0]);
    else if (name === 'QUOTE') v = rest.map((t) => t.s).join(' ');
    else if (name === 'NUMWORDS') v = String(DP.wordsOf(ed().innerText).length);
    else if (name === 'USERNAME') v = DP.user().name;
    else if (name === 'DOCPROPERTY') v = (d.props && d.props[rest[0] && rest[0].s]) || '';
    if (v != null && sw['*']) sw['*'].forEach((f) => { v = FD.fmtGeneral(v, f); });
    return v == null ? null : String(v);
  };
  /* update fields before printing (setting) */
  if (DP.layout && DP.layout.print) { const pr = DP.layout.print; DP.layout.print = async (o) => { if (DP.get('updateFieldsOnPrint', true)) { await FD.update(null, { quiet: true, noPrompt: true }); DP.patch({ printed: DP.now() }); } return pr(o); }; }

  /* ======================================================================
     CONTENT CONTROLS AND FORMS
     ====================================================================== */
  const CC = (DP.cc = {});
  CC.TYPES = { text: 'Plain text', rich: 'Rich text', check: 'Check box', combo: 'Combo box', drop: 'Drop-down list', date: 'Date picker', pic: 'Picture', rep: 'Repeating section' };
  const ccData = (el) => DP.jsonAttr(el, 'data-cc', {});
  CC.markup = (o) => {
    const d = Object.assign({ type: 'text', title: '', tag: '', ph: 'Click or tap here to enter text.' }, o);
    const attrs = (cls, ce) => ' class="cc cc-' + d.type + (d.legacy ? ' ff' : '') + (cls || '') + '" data-cc="' + esc(JSON.stringify(d)) + '"' + (d.title ? ' data-title="' + esc(d.title) + '"' : '') + (ce != null ? ' contenteditable="' + ce + '"' : '');
    switch (d.type) {
      case 'check': return '<span' + attrs('', 'false') + ' role="checkbox" aria-checked="' + (d.checked ? 'true' : 'false') + '">' + (d.checked ? d.on || '☒' : d.off || '☐') + '</span>';
      case 'drop': return '<span' + attrs('', 'false') + (d.value ? '' : ' data-empty="1"') + '>' + esc(d.value || 'Choose an item.') + '</span>';
      case 'combo': return '<span' + attrs() + (d.value ? '' : ' data-empty="1"') + '>' + esc(d.value || 'Choose an item.') + '</span>';
      case 'date': return '<span' + attrs('', 'false') + (d.value ? '' : ' data-empty="1"') + '>' + esc(d.value ? FD.fmtDate(new Date(d.value + 'T00:00'), d.fmt || 'd MMMM yyyy') : 'Click to enter a date.') + '</span>';
      case 'pic': return '<span' + attrs('', 'false') + ' data-empty="1" style="display:inline-block;min-width:120px;min-height:90px;border:1px dashed #93a4d4;text-align:center;line-height:90px">🖼 Picture</span>';
      case 'rich': return '<div' + attrs() + ' data-empty="1"><p>' + esc(d.ph) + '</p></div>';
      case 'rep': return '<div' + attrs() + '><div class="cc-item"><p>Item</p></div></div>';
      default: return '<span' + attrs() + ' data-empty="1">' + esc(d.ph) + '</span>';
    }
  };
  CC.insert = async (type, preset) => {
    let o = preset;
    if (!o) {
      const f = [{ name: 'title', label: 'Title (shown in design mode)', type: 'text', value: '' }, { name: 'tag', label: 'Tag (name used in exported data)', type: 'text', value: '' }];
      if (type === 'text' || type === 'rich') f.push({ name: 'ph', label: 'Placeholder text', type: 'text', value: 'Click or tap here to enter text.' });
      if (type === 'drop' || type === 'combo') f.push({ name: 'items', label: 'Items (one per line)', type: 'textarea', rows: 5, value: 'Option 1\nOption 2\nOption 3' });
      if (type === 'date') f.push({ name: 'fmt', label: 'Date format', type: 'select', value: 'd MMMM yyyy', options: ['d MMMM yyyy', 'dd/MM/yyyy', 'MM/dd/yyyy', 'yyyy-MM-dd', 'dddd, d MMMM yyyy', 'd MMM yy'] });
      if (type === 'check') f.push({ name: 'checked', label: 'Checked', type: 'checkbox', value: false });
      f.push({ name: 'lock', label: 'Content control cannot be deleted', type: 'checkbox', value: false });
      o = await DP.form('Insert ' + CC.TYPES[type].toLowerCase(), f, 'Insert'); if (!o) return;
      o.type = type; if (o.items != null) o.items = String(o.items).split(/\n/).map((x) => x.trim()).filter(Boolean);
    }
    const html = CC.markup(Object.assign({ type }, o));
    DP.restore(); if (DP.obj && DP.obj.put) DP.obj.put(html + (/^(rich|rep)$/.test(type) ? '' : '\u00a0')); else DP.insertHtml(html + '&nbsp;');
    DP.fire(); CC.decorate();
  };
  CC.set = (el, patch) => { const d = Object.assign(ccData(el), patch); DP.setJson(el, 'data-cc', d); return d; };
  CC.value = (el) => { const d = ccData(el); if (d.type === 'check') return !!d.checked; if (d.type === 'date') return d.value || ''; if (d.type === 'pic') { const i = el.querySelector('img'); return i ? i.src : ''; } if (d.type === 'rep') return Array.from(el.querySelectorAll(':scope > .cc-item')).map((it) => it.innerText.trim()); if (el.dataset.empty) return ''; return d.type === 'rich' ? el.innerHTML : el.textContent.trim(); };
  CC.setValue = (el, v) => {
    const d = ccData(el);
    if (d.type === 'check') { const on = v === true || v === 'true' || v === 1 || v === '1' || v === 'yes'; CC.set(el, { checked: on }); el.textContent = on ? d.on || '☒' : d.off || '☐'; el.setAttribute('aria-checked', on ? 'true' : 'false'); return; }
    if (d.type === 'date') { CC.set(el, { value: v || '' }); el.textContent = v ? FD.fmtDate(new Date(v + 'T00:00'), d.fmt || 'd MMMM yyyy') : 'Click to enter a date.'; el.toggleAttribute('data-empty', !v); return; }
    if (d.type === 'pic') { if (v) { el.innerHTML = '<img src="' + esc(v) + '" alt="' + esc(d.title || 'Picture') + '" style="max-width:240px">'; el.removeAttribute('data-empty'); el.removeAttribute('style'); } return; }
    if (d.type === 'rep') { const items = Array.isArray(v) ? v : [v]; const first = el.querySelector(':scope > .cc-item'); el.querySelectorAll(':scope > .cc-item').forEach((x) => x.remove()); items.forEach((t) => { const it = first ? first.cloneNode(true) : U.h('<div class="cc-item"><p></p></div>'); it.innerHTML = '<p>' + esc(t) + '</p>'; el.insertBefore(it, el.querySelector(':scope > .cc-add')); }); return; }
    if (d.type === 'drop' || d.type === 'combo') CC.set(el, { value: v || '' });
    if (!v) { el.textContent = d.type === 'drop' || d.type === 'combo' ? 'Choose an item.' : d.ph || ''; el.setAttribute('data-empty', '1'); }
    else { if (d.type === 'rich') el.innerHTML = U.sanitizeHtml(String(v)); else el.textContent = String(v); el.removeAttribute('data-empty'); }
  };
  CC.all = () => Array.from(ed().querySelectorAll('.cc[data-cc]'));
  CC.key = (el, i) => { const d = ccData(el); return d.tag || d.title || 'field' + (i + 1); };
  CC.data = () => { const o = {}; CC.all().forEach((el, i) => { let k = CC.key(el, i); while (k in o) k += '_'; o[k] = CC.value(el); }); return o; };
  CC.exportData = async () => {
    const data = CC.data(); if (!Object.keys(data).length) return UI.toast('This document has no form fields');
    const r = await DP.form('Export form data', [{ name: 'f', label: 'Format', type: 'select', value: 'csv', options: [{ value: 'csv', label: 'CSV (one row)' }, { value: 'json', label: 'JSON' }] }], 'Export'); if (!r) return;
    const name = DP.safeName((DP.doc() || {}).title || 'form') + '-data';
    if (r.f === 'json') DP.download(name + '.json', JSON.stringify(data, null, 2), 'application/json');
    else { const q = (v) => '"' + String(Array.isArray(v) ? v.join('; ') : v).replace(/"/g, '""') + '"'; DP.download(name + '.csv', Object.keys(data).map(q).join(',') + '\r\n' + Object.values(data).map(q).join(',') + '\r\n', 'text/csv'); }
  };
  CC.importData = async () => {
    const f = await DP.pickFile('.json,.csv'); if (!f) return; const t = await f.text(); let data = {};
    if (/\.json$/i.test(f.name)) data = JSON.parse(t); else { const rows = t.trim().split(/\r?\n/).map((l) => (l.match(/("([^"]|"")*"|[^,]*)(,|$)/g) || []).map((c) => c.replace(/,$/, '').replace(/^"|"$/g, '').replace(/""/g, '"'))); (rows[0] || []).forEach((k, i) => { if (k) data[k] = (rows[1] || [])[i]; }); }
    let n = 0; CC.all().forEach((el, i) => { const k = CC.key(el, i); if (k in data) { CC.setValue(el, data[k]); n++; } });
    DP.fire(); UI.toast(n + ' field' + (n === 1 ? '' : 's') + ' filled');
  };
  CC.props = async (el) => {
    const d = ccData(el);
    const f = [{ name: 'title', label: 'Title', type: 'text', value: d.title || '' }, { name: 'tag', label: 'Tag', type: 'text', value: d.tag || '' }];
    if (d.type === 'text' || d.type === 'rich') f.push({ name: 'ph', label: 'Placeholder', type: 'text', value: d.ph || '' });
    if (d.type === 'drop' || d.type === 'combo') f.push({ name: 'items', label: 'Items (one per line)', type: 'textarea', rows: 5, value: (d.items || []).join('\n') });
    if (d.type === 'date') f.push({ name: 'fmt', label: 'Date format', type: 'text', value: d.fmt || 'd MMMM yyyy' });
    if (d.type === 'check') f.push({ name: 'on', label: 'Checked symbol', type: 'text', value: d.on || '☒' }, { name: 'off', label: 'Unchecked symbol', type: 'text', value: d.off || '☐' });
    f.push({ name: 'lock', label: 'Cannot be deleted', type: 'checkbox', value: !!d.lock }, { name: 'fixed', label: 'Contents cannot be edited', type: 'checkbox', value: !!d.fixed });
    const r = await DP.form('Content control properties', f, 'OK'); if (!r) return;
    if (r.items != null) r.items = String(r.items).split(/\n/).map((x) => x.trim()).filter(Boolean);
    const nd = CC.set(el, r); if (nd.title) el.dataset.title = nd.title; else delete el.dataset.title;
    if (nd.fixed) el.setAttribute('contenteditable', 'false'); else if (/^(text|rich|combo|rep)$/.test(nd.type)) el.removeAttribute('contenteditable');
    if (nd.type === 'check') CC.setValue(el, !!nd.checked); if (nd.type === 'date') CC.setValue(el, nd.value);
    if (el.dataset.empty && (nd.type === 'text' || nd.type === 'rich')) el.textContent = nd.ph || '';
    DP.fire();
  };
  CC.remove = (el) => { if (ccData(el).lock) return UI.toast('This content control cannot be deleted. Turn that off in its properties.'); el.replaceWith(...(el.dataset.empty ? [] : Array.from(el.childNodes))); DP.fire(); };
  /* repeating sections get an “add item” button that is never saved */
  CC.decorate = () => { const e = ed(); if (!e) return; e.querySelectorAll('.cc-rep').forEach((r) => { if (!r.querySelector(':scope > .cc-add')) r.appendChild(U.h('<span class="cc-add" contenteditable="false" data-dpt="1">＋ Add item</span>')); }); };
  CC.click = async (el, ev) => {
    const d = ccData(el);
    if (d.fixed) return;
    if (d.type === 'check') { CC.setValue(el, !d.checked); DP.fire(); return; }
    if (d.type === 'drop' || d.type === 'combo') { if (d.type === 'combo' && !(ev && ev.offsetX > el.offsetWidth - 16)) return; UI.menu(el, (d.items || []).map((it) => ({ label: (it === d.value ? '● ' : '') + it, run: () => { CC.setValue(el, it); DP.fire(); } }))); return; }
    if (d.type === 'date') { const r = await DP.form(d.title || 'Pick a date', [{ name: 'v', label: 'Date', type: 'date', value: d.value || new Date().toISOString().slice(0, 10) }], 'OK'); if (r) { CC.setValue(el, r.v); DP.fire(); } return; }
    if (d.type === 'pic') { const f = await DP.pickFile('image/*'); if (!f) return; CC.setValue(el, await DP.fileToDataUrl(f)); DP.fire(); }
  };
  DP.onEditor((e) => {
    CC.decorate();
    e.addEventListener('click', (ev) => {
      const add = ev.target.closest('.cc-add'); if (add) { ev.preventDefault(); const rep = add.parentElement; const items = rep.querySelectorAll(':scope > .cc-item'); const last = items[items.length - 1]; const c = last ? last.cloneNode(true) : U.h('<div class="cc-item"><p></p></div>'); c.querySelectorAll('.cc').forEach((x) => CC.setValue(x, '')); rep.insertBefore(c, add); DP.fire(); return; }
      const cc = ev.target.closest('.cc[data-cc]'); if (cc && e.contains(cc)) CC.click(cc, ev);
      const f = ev.target.closest('[data-field]'); if (f && ev.detail === 2 && e.contains(f)) FD.dialog(f);
    });
    /* placeholders: clear on first typing, come back when emptied */
    e.addEventListener('beforeinput', (ev) => {
      const s = getSelection(); const a = s.anchorNode && (s.anchorNode.nodeType === 1 ? s.anchorNode : s.anchorNode.parentElement);
      const cc = a && a.closest('.cc[data-empty]');
      if (cc && /^insert/.test(ev.inputType) && !/^(drop|date|pic|check)$/.test(ccData(cc).type)) { if (ccData(cc).type === 'rich') cc.innerHTML = '<p><br></p>'; else cc.textContent = '\u200b'; cc.removeAttribute('data-empty'); const r = document.createRange(); const tn = cc.querySelector('p') || cc; r.selectNodeContents(tn); r.collapse(false); s.removeAllRanges(); s.addRange(r); }
      /* locked controls cannot be deleted */
      if (/^delete/.test(ev.inputType) && s.rangeCount) { const r = s.getRangeAt(0); const locked = Array.from(e.querySelectorAll('.cc[data-cc]')).find((c) => ccData(c).lock && r.intersectsNode(c) && !c.contains(r.startContainer) ); if (locked) { ev.preventDefault(); UI.toast('A content control here cannot be deleted'); } }
    }, true);
    e.addEventListener('input', () => { e.querySelectorAll('.cc[data-cc]:not([data-empty])').forEach((c) => { const d = ccData(c); if (/^(text|combo)$/.test(d.type) && !c.textContent.replace(/\u200b/g, '').trim() && document.activeElement !== c && !c.contains(getSelection().anchorNode)) { c.textContent = d.type === 'combo' ? 'Choose an item.' : d.ph || ''; c.setAttribute('data-empty', '1'); } else if (/^(text|combo)$/.test(d.type) && c.textContent.includes('\u200b') && c.textContent.length > 1) { const s = getSelection(); const keep = s.anchorNode && c.contains(s.anchorNode) ? s.anchorOffset : null; DP.textNodes(c).forEach((t) => { const i = t.data.indexOf('\u200b'); if (i >= 0) { t.deleteData(i, 1); if (keep != null && t === s.anchorNode && keep > i) { const r = document.createRange(); r.setStart(t, keep - 1); r.collapse(true); s.removeAllRanges(); s.addRange(r); } } }); } if (d.type === 'combo' && !c.dataset.empty) CC.set(c, { value: c.textContent.trim() }); }); });
    e.addEventListener('contextmenu', (ev) => { const cc = ev.target.closest('.cc[data-cc]'); if (!cc || !e.contains(cc)) return; ev.preventDefault(); UI.menu({ getBoundingClientRect: () => ({ left: ev.clientX, top: ev.clientY, right: ev.clientX, bottom: ev.clientY, width: 0, height: 0 }) }, [{ label: 'Properties…', run: () => CC.props(cc) }, { label: 'Clear', run: () => { CC.setValue(cc, ''); DP.fire(); } }, { label: 'Remove content control', run: () => CC.remove(cc) }]); });
  });
  CC.design = () => { const on = ed().classList.toggle('cc-design'); UI.toast(on ? 'Design mode: titles are shown' : 'Design mode off'); };
  CC.fillMode = () => { if (DP.rx) { const r = DP.rx.state(); if (r && r.mode === 'forms') return DP.rx.stop(); DP.patch({ restrict: { mode: 'forms', salt: '', hash: '' } }, 'Restrict to filling in forms'); DP.rx.paint(); UI.toast('Only the form fields can be changed now'); } };

  /* ======================================================================
     MACROS: a small safe language, a recorder and a manager
     ====================================================================== */
  const MC = (DP.macro = {});
  MC.HELP = [
    ['type "text"', 'Type text at the cursor ($name and ${name} insert variables)'], ['enter / tab / backspace / delete', 'Press that key'], ['key left|right|up|down|home|end [shift]', 'Move the cursor (with shift: extend the selection)'],
    ['select all | none | paragraph | word', 'Change the selection'], ['goto start | end | bookmark "name"', 'Move the cursor'],
    ['bold / italic / underline / strike', 'Toggle formatting'], ['command name [value]', 'Any editing command, e.g. command justifyCenter, command foreColor #c00'], ['style "Heading 1"', 'Paragraph style: Normal, Heading 1–6, Quote, Code'],
    ['font "Georgia" / size 14 / color "#c00" / highlight "yellow"', 'Character format of the selection'], ['align left|center|right|justify', 'Paragraph alignment'],
    ['find "text" [case] [word] [regex]', 'Select the next match; sets found'], ['replace "a" with "b" [all] [case] [word] [regex]', 'Replace the next match or all matches'],
    ['insert html "<b>x</b>" / insert field "DATE" / insert equation "x^2"', 'Insert content'], ['run "Plus menu command"', 'Run any command from the Docs Plus menu by its name'],
    ['set n = n + 1 / set name = "text"', 'Variables (numbers, text, expressions)'], ['ask name "Prompt"', 'Ask for a value'], ['message "text"', 'Show a message'],
    ['repeat 3 { … } / repeat while found "x" { … }', 'Loops'], ['if found "x" { … } else { … } / if n > 2 { … }', 'Conditions'], ['for each paragraph [matching /re/] [style "Heading 1"] { … }', 'Repeat for paragraphs (each one is selected in turn); also for each table, for each picture'],
    ['call "Macro name"', 'Run another macro'], ['wait 200', 'Pause in milliseconds'], ['stop', 'End the macro'], ['# comment', 'Ignored'],
  ];
  /* parse into a tree of statements */
  MC.parse = (src) => {
    const lines = String(src).split(/\r?\n/); let i = 0;
    const block = (top) => { const out = []; while (i < lines.length) { let l = lines[i].trim(); const no = i + 1; i++; if (!l || l.startsWith('#') || l.startsWith('//')) continue; if (l === '}') { if (top) throw new Error('Line ' + no + ': unexpected }'); return out; } let els = false; if (/^}\s*else\s*{$/.test(l)) { if (top) throw new Error('Line ' + no + ': else without if'); i--; lines[i] = 'else {'; return out; } const opens = /\{\s*$/.test(l); if (opens) l = l.replace(/\{\s*$/, '').trim(); const st = { line: no, text: l }; if (opens) { st.body = block(false); if (i < lines.length && /^else\s*\{$/.test(lines[i].trim())) { i++; st.else = block(false); } } void els; out.push(st); } if (!top) throw new Error('Missing } at the end'); return out; };
    return block(true);
  };
  const words = (t) => { const out = []; const re = /"((?:[^"\\]|\\.)*)"|\/((?:[^/\\]|\\.)+)\/([gimsuy]*)|(\S+)/g; let m; while ((m = re.exec(t))) out.push(m[1] != null ? { q: m[1].replace(/\\"/g, '"').replace(/\\n/g, '\n') } : m[2] != null ? { re: new RegExp(m[2], m[3]) } : { w: m[4] }); return out; };
  MC.STYLES = { normal: 'p', paragraph: 'p', 'heading 1': 'h1', 'heading 2': 'h2', 'heading 3': 'h3', 'heading 4': 'h4', 'heading 5': 'h5', 'heading 6': 'h6', title: 'h1', quote: 'blockquote', code: 'pre' };
  MC.run = async (src, opts = {}) => {
    const prog = typeof src === 'string' ? MC.parse(src) : src;
    const st = opts.state || { vars: Object.assign({}, opts.vars || {}), found: false, steps: 0, depth: 0 };
    const e = ed(); if (!e) throw new Error('Open a document first');
    const exec = (c, v) => document.execCommand(c, false, v);
    const interp = (s) => String(s).replace(/\$\{(\w+)\}|\$(\w+)/g, (m, a, b) => { const k = a || b; return st.vars[k] != null ? st.vars[k] : m; });
    const sel = () => getSelection();
    const focus = () => { if (!e.contains(sel().anchorNode)) DP.restore(); };
    const cond = (t) => { const w = words(t); if (w[0] && w[0].w === 'found') return find(w.slice(1), true); if (w[0] && w[0].w === 'not' && w[1] && w[1].w === 'found') return !find(w.slice(2), true); return !!FD.expr(t.replace(/\$(\w+)/g, '$1'), { vars: st.vars }); };
    const find = (w, select) => {
      const what = w[0]; if (!what) return false; const flags = w.slice(1).map((x) => x.w);
      const re = what.re || new RegExp((flags.includes('regex') ? interp(what.q) : interp(what.q).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).replace(/^/, flags.includes('word') ? '\\b' : '') + (flags.includes('word') ? '\\b' : ''), flags.includes('case') ? 'g' : 'gi');
      focus(); const s = sel(); const start = s.rangeCount ? s.getRangeAt(0) : null;
      const nodes = DP.textNodes(e).filter((n) => !n.parentElement.closest('.dp-gap,[data-dpt],.tc-del'));
      const pass = (fromStart) => { for (const n of nodes) { if (!fromStart && start) { const pos = start.comparePoint(n, n.length); if (pos < 0 || (n === start.endContainer && n.length <= start.endOffset)) continue; } re.lastIndex = !fromStart && start && n === start.endContainer ? start.endOffset : 0; const m = re.exec(n.data); if (m && m[0].length) { if (select) { const r = document.createRange(); r.setStart(n, m.index); r.setEnd(n, m.index + m[0].length); s.removeAllRanges(); s.addRange(r); } return true; } } return false; };
      const ok = pass(false) || (opts.wrap !== false && pass(true)); st.found = ok; return ok;
    };
    const replaceAll = (w) => {
      const a = w[0], b = w.find((x, k) => k > 1 && w[k - 1].w === 'with'); const flags = w.map((x) => x.w).filter(Boolean);
      const re = a.re ? new RegExp(a.re.source, a.re.flags.includes('g') ? a.re.flags : a.re.flags + 'g') : new RegExp((flags.includes('word') ? '\\b' : '') + (flags.includes('regex') ? interp(a.q) : interp(a.q).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')) + (flags.includes('word') ? '\\b' : ''), flags.includes('case') ? 'g' : 'gi');
      const rep = b ? interp(b.q) : '';
      if (!flags.includes('all')) { if (find([a.re ? { re: a.re } : a].concat(flags.filter((f) => /case|word|regex/.test(f)).map((f) => ({ w: f }))), true)) { exec('insertText', rep); return 1; } return 0; }
      let n = 0; if (DP.tc && DP.tc.on && DP.tc.on()) { focus(); const s = sel(); const r0 = document.createRange(); r0.setStart(e, 0); r0.collapse(true); s.removeAllRanges(); s.addRange(r0); let guard = 0; while (find([a.re ? { re: a.re } : a].concat(flags.filter((f) => /case|word|regex/.test(f)).map((f) => ({ w: f }))), true) && guard++ < 5000) { exec('insertText', rep); n++; } return n; }
      DP.textNodes(e).forEach((t) => { if (t.parentElement.closest('.dp-fld,.eq,[data-dpt]')) return; const hits = []; re.lastIndex = 0; let m; while ((m = re.exec(t.data))) { if (!m[0].length) { re.lastIndex++; continue; } hits.push([m.index, m[0].length]); } for (let k = hits.length - 1; k >= 0; k--) { t.replaceData(hits[k][0], hits[k][1], rep); n++; } });
      st.found = n > 0; DP.fire(); return n;
    };
    const selectNode = (node, contents) => { const r = document.createRange(); if (contents) r.selectNodeContents(node); else r.selectNode(node); sel().removeAllRanges(); sel().addRange(r); };
    const blocks = (w) => { let list = Array.from(e.querySelectorAll('p,h1,h2,h3,h4,h5,h6,li,blockquote,pre,div')).filter((b) => !b.closest('.dp-pages,[data-dpt]') && !b.querySelector('p,li,div,h1,h2,h3,h4,h5,h6,blockquote,pre,table') && (b.tagName !== 'DIV' || b.textContent.trim())); for (let k = 0; k < w.length; k++) { if (w[k].w === 'matching' && w[k + 1]) { const re = w[k + 1].re || new RegExp(w[k + 1].q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'); list = list.filter((b) => re.test(b.textContent)); } if (w[k].w === 'style' && w[k + 1]) { const tag = MC.STYLES[String(w[k + 1].q || w[k + 1].w).toLowerCase()]; if (tag) list = list.filter((b) => b.tagName.toLowerCase() === tag); } } return list; };
    const statements = async (list) => {
      for (const s of list) {
        if (++st.steps > (opts.maxSteps || 20000)) throw new Error('The macro ran too long and was stopped');
        const t = s.text; const w = words(t); const k = (w[0] && w[0].w || '').toLowerCase(); const q = (n) => (w[n] ? interp(w[n].q != null ? w[n].q : w[n].w) : '');
        try {
          switch (k) {
            case 'type': focus(); exec('insertText', q(1)); break;
            case 'enter': focus(); exec('insertParagraph'); break;
            case 'tab': focus(); exec('insertText', '\t'); break;
            case 'backspace': focus(); exec('delete'); break;
            case 'delete': focus(); exec('forwardDelete'); break;
            case 'key': { focus(); const dir = q(1).toLowerCase(); const ext = w.some((x) => x.w === 'shift') ? 'extend' : 'move'; const map = { left: ['backward', 'character'], right: ['forward', 'character'], up: ['backward', 'line'], down: ['forward', 'line'], home: ['backward', 'lineboundary'], end: ['forward', 'lineboundary'], wordleft: ['backward', 'word'], wordright: ['forward', 'word'] }[dir]; if (!map) throw new Error('Unknown key ' + dir); sel().modify(ext, map[0], map[1]); break; }
            case 'select': { focus(); const what = q(1).toLowerCase(); if (what === 'all') selectNode(e, true); else if (what === 'none') sel().collapseToEnd(); else if (what === 'paragraph') { const b = DP.blockOf(sel().anchorNode); if (b) selectNode(b, true); } else if (what === 'word') { sel().modify('move', 'backward', 'word'); sel().modify('extend', 'forward', 'word'); } break; }
            case 'goto': { focus(); const where = q(1).toLowerCase(); const r = document.createRange(); if (where === 'start') { r.setStart(e, 0); } else if (where === 'end') { r.selectNodeContents(e); r.collapse(false); } else if (where === 'bookmark') { const bm = e.querySelector('#bm-' + CSS.escape(q(2))); if (!bm) throw new Error('No bookmark ' + q(2)); r.setStartAfter(bm); } r.collapse(where !== 'end'); sel().removeAllRanges(); sel().addRange(r); break; }
            case 'bold': case 'italic': case 'underline': focus(); exec(k); break;
            case 'strike': focus(); exec('strikeThrough'); break;
            case 'command': focus(); exec(q(1), w[2] ? q(2) : undefined); break;
            case 'style': { focus(); const tag = MC.STYLES[q(1).toLowerCase()]; if (!tag) throw new Error('Unknown style ' + q(1)); exec('formatBlock', tag); break; }
            case 'align': focus(); exec('justify' + { left: 'Left', center: 'Center', centre: 'Center', right: 'Right', justify: 'Full' }[q(1).toLowerCase()]); break;
            case 'font': focus(); exec('fontName', q(1)); break;
            case 'size': { focus(); const r = sel().rangeCount && sel().getRangeAt(0); if (r && !r.collapsed) { const sp = document.createElement('span'); sp.style.fontSize = (+q(1) || 12) + 'pt'; sp.appendChild(r.extractContents()); r.insertNode(sp); selectNode(sp, true); } break; }
            case 'color': focus(); exec('foreColor', q(1)); break;
            case 'highlight': focus(); exec('hiliteColor', q(1)); break;
            case 'find': find(w.slice(1), true); break;
            case 'replace': st.vars.replaced = replaceAll(w.slice(1)); break;
            case 'insert': { focus(); const what = q(1).toLowerCase(); if (what === 'html') { if (DP.obj && DP.obj.put) DP.obj.put(q(2)); else DP.insertHtml(U.sanitizeHtml(q(2))); } else if (what === 'field') await FD.insertCode(q(2)); else if (what === 'equation' && DP.math) await DP.math.insert(q(2)); else if (what === 'text') exec('insertText', q(2)); else throw new Error('insert html, field, equation or text'); break; }
            case 'run': { const name = q(1).toLowerCase(); const a = K.edPlus && K.edPlus.apps.docs; const f = a && (a.F.find((x) => x.label.toLowerCase().replace(/…$/, '') === name.replace(/…$/, '')) || a.F.find((x) => x.label.toLowerCase().startsWith(name))); if (!f) throw new Error('No command called “' + q(1) + '”'); focus(); await f.run(a.ctx()); break; }
            case 'set': { const m = /^set\s+\$?(\w+)\s*=\s*(.*)$/i.exec(t); if (!m) throw new Error('Use: set name = value'); const rhs = interp(m[2]); let v; try { v = FD.expr(rhs.replace(/\$(\w+)/g, '$1'), { vars: st.vars, strict: true }); } catch (er) { v = rhs.replace(/^"|"$/g, ''); } st.vars[m[1]] = v; break; }
            case 'ask': { const v = await UI.prompt(q(2) || 'Value for ' + q(1), st.vars[q(1)] != null ? String(st.vars[q(1)]) : ''); if (v == null) return 'stop'; st.vars[q(1)] = isNaN(+v) || v.trim() === '' ? v : +v; break; }
            case 'message': UI.toast(q(1)); break;
            case 'wait': await new Promise((r) => setTimeout(r, Math.min(10000, +q(1) || 0))); break;
            case 'stop': return 'stop';
            case 'call': { const m = MC.find(q(1)); if (!m) throw new Error('No macro called “' + q(1) + '”'); if (st.depth > 20) throw new Error('Too many nested calls'); st.depth++; const r = await statements(MC.parse(m.src)); st.depth--; if (r === 'stop') return 'stop'; break; }
            case 'repeat': { if (!s.body) throw new Error('repeat needs { … }'); if (w[1] && w[1].w === 'while') { let g = 0; while (cond(t.replace(/^repeat\s+while\s+/i, '')) && g++ < 5000) { if ((await statements(s.body)) === 'stop') return 'stop'; } } else { const n = Math.min(10000, Math.floor(FD.expr(q(1).replace(/\$(\w+)/g, '$1'), { vars: st.vars }))); for (let c = 0; c < n; c++) { st.vars.i = c + 1; if ((await statements(s.body)) === 'stop') return 'stop'; } } break; }
            case 'if': { if (!s.body) throw new Error('if needs { … }'); const r = cond(t.replace(/^if\s+/i, '')) ? await statements(s.body) : s.else ? await statements(s.else) : null; if (r === 'stop') return 'stop'; break; }
            case 'for': { if (!s.body) throw new Error('for needs { … }'); const kind = (w[2] && w[2].w || '').toLowerCase(); const list2 = kind.startsWith('paragraph') ? blocks(w.slice(3)) : kind.startsWith('table') ? Array.from(e.querySelectorAll('table')) : kind.startsWith('picture') || kind.startsWith('image') ? Array.from(e.querySelectorAll('img')) : null; if (!list2) throw new Error('for each paragraph, table or picture'); let c = 0; for (const node of list2) { if (!node.isConnected) continue; st.vars.i = ++c; st.vars.text = node.textContent; selectNode(node, node.tagName !== 'IMG'); if ((await statements(s.body)) === 'stop') return 'stop'; } if (sel().rangeCount) sel().collapseToEnd(); break; }
            default: throw new Error('Unknown instruction “' + k + '”');
          }
        } catch (er) { if (/^Line \d+/.test(er.message)) throw er; throw new Error('Line ' + s.line + ': ' + er.message); }
      }
      return null;
    };
    DP.restore();
    await statements(prog);
    DP.fire();
    return st;
  };
  /* storage: document macros travel with the document; global ones live in settings; add-ins bring their own */
  MC.docList = () => DP.meta('macros', []) || [];
  MC.globalList = () => DP.get('macros', []) || [];
  MC.addinList = () => (DP.get('addins', []) || []).filter((a) => a.on !== false).flatMap((a) => (a.macros || []).map((m) => Object.assign({ scope: 'addin', addin: a.name }, m)));
  MC.list = () => MC.docList().map((m) => Object.assign({ scope: 'doc' }, m)).concat(MC.globalList().map((m) => Object.assign({ scope: 'global' }, m)), MC.addinList());
  MC.find = (name) => MC.list().find((m) => m.name.toLowerCase() === String(name).toLowerCase());
  MC.save = (m, scope) => {
    const strip = (x) => ({ name: x.name, src: x.src, key: x.key || '', desc: x.desc || '' });
    if (scope === 'doc') { const l = MC.docList().filter((x) => x.name !== m.name); l.push(strip(m)); DP.patch({ macros: l }, 'Macro'); }
    else { const l = MC.globalList().filter((x) => x.name !== m.name); l.push(strip(m)); DP.set('macros', l); }
    MC.bindKeys();
  };
  MC.remove = (name, scope) => { if (scope === 'doc') DP.patch({ macros: MC.docList().filter((x) => x.name !== name) }, 'Delete macro'); else DP.set('macros', MC.globalList().filter((x) => x.name !== name)); MC.bindKeys(); };
  /* macros stored in a document only run after the user has trusted that document */
  MC.trusted = () => { const id = DP.id(); return !!(DP.get('macroTrust', {}) || {})[id]; };
  MC.trust = async () => { if (MC.trusted()) return true; const ok = await UI.confirm('This document contains macros. Macros in GSD can only edit this document (they cannot read files, reach the internet or run code), but they can change or delete its text. Enable macros for this document?', { title: 'Enable macros?', ok: 'Enable macros' }); if (ok) { const t = Object.assign({}, DP.get('macroTrust', {})); t[DP.id()] = true; DP.set('macroTrust', t); } return ok; };
  MC.exec = async (m) => {
    if (m.scope === 'doc' && !(await MC.trust())) return;
    try { const label = 'Macro: ' + m.name; if (DP.mut) await DP.mut(label, () => MC.run(m.src)); else await MC.run(m.src); } catch (er) { UI.toast('Macro “' + m.name + '” stopped. ' + er.message, { error: true }); }
  };
  MC.bindKeys = () => { MC.list().forEach((m) => { if (m.key) DP.key(m.key.toLowerCase(), () => MC.exec(MC.find(m.name) || m)); }); };
  /* ---------- recorder ---------- */
  const REC = (MC.rec = { on: false, lines: [] });
  const recLine = (l) => { if (!REC.on) return; const last = REC.lines[REC.lines.length - 1]; const mt = /^type "(.*)"$/.exec(l), lt = last && /^type "(.*)"$/.exec(last); if (mt && lt) REC.lines[REC.lines.length - 1] = 'type "' + lt[1] + mt[1] + '"'; else REC.lines.push(l); DP.banner('rec', '⏺ <b>Recording a macro</b> · ' + REC.lines.length + ' step' + (REC.lines.length === 1 ? '' : 's'), [{ label: 'Stop recording', primary: true, run: () => REC.stop() }, { label: 'Cancel', run: () => REC.stop(true) }]); };
  const qs = (s) => '"' + String(s).replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, '\\n') + '"';
  REC.start = () => {
    REC.on = true; REC.lines = []; recLine('# recorded ' + new Date().toLocaleString()); REC.lines.length = 0; recLine('# recorded ' + new Date().toLocaleString());
    /* wrap Plus menu commands once so their use is recorded */
    const a = K.edPlus && K.edPlus.apps.docs; if (a) a.F.forEach((f) => { if (f._rec) return; const orig = f.run; f.run = (x) => { if (REC.on && !REC.inner) recLine('run ' + qs(f.label.replace(/…$/, ''))); REC.inner = (REC.inner || 0) + 1; try { return orig(x); } finally { REC.inner--; } }; f._rec = true; });
    UI.toast('Recording. Type, format and use menu commands, then press Stop recording.');
  };
  REC.stop = async (cancel) => {
    REC.on = false; DP.banner('rec', null); if (cancel || REC.lines.length < 2) { if (!cancel) UI.toast('Nothing was recorded'); return; }
    const r = await DP.form('Save recorded macro', [{ name: 'name', label: 'Macro name', type: 'text', value: 'Macro' + (MC.list().length + 1) }, { name: 'key', label: 'Shortcut (optional, e.g. ctrl+alt+1)', type: 'text', value: '' }, { name: 'scope', label: 'Store macro in', type: 'select', value: 'global', options: [{ value: 'global', label: 'All documents (on this device)' }, { value: 'doc', label: 'This document only' }] }], 'Save');
    if (!r || !r.name.trim()) return;
    MC.save({ name: r.name.trim(), key: r.key.trim(), src: REC.lines.join('\n') }, r.scope); if (r.scope === 'doc') { const t = Object.assign({}, DP.get('macroTrust', {})); t[DP.id()] = true; DP.set('macroTrust', t); }
    UI.toast('Macro saved'); MC.pane();
  };
  DP.execHook((cmd, val) => {
    if (!REC.on || REC.inner || MC.running) return undefined;
    const c = cmd.toLowerCase();
    if (c === 'inserttext' || c === 'inserthtml' || c === 'delete' || c === 'forwarddelete' || c === 'insertparagraph') return undefined; /* typing is recorded from input events */
    if (/^(bold|italic|underline)$/.test(c)) recLine(c); else if (c === 'strikethrough') recLine('strike'); else if (c === 'formatblock') { const tag = String(val).replace(/[<>]/g, '').toLowerCase(); const name = Object.keys(MC.STYLES).find((k) => MC.STYLES[k] === tag); recLine('style ' + qs(name ? name.replace(/\b\w/g, (x) => x.toUpperCase()) : 'Normal')); } else recLine('command ' + cmd + (val != null && val !== '' ? ' ' + qs(val) : ''));
    return undefined;
  });
  DP.onEditor((e) => {
    e.addEventListener('beforeinput', (ev) => { if (!REC.on || MC.running) return; const t = ev.inputType; if (t === 'insertText' && ev.data) recLine('type ' + qs(ev.data)); else if (/^format(Bold|Italic|Underline|StrikeThrough)$/.test(t)) recLine({ formatBold: 'bold', formatItalic: 'italic', formatUnderline: 'underline', formatStrikeThrough: 'strike' }[t]); else if (t === 'insertParagraph') recLine('enter'); else if (t === 'deleteContentBackward') recLine('backspace'); else if (t === 'deleteContentForward') recLine('delete'); else if (t === 'insertFromPaste') recLine('# (paste is not recorded)'); });
    e.addEventListener('keydown', (ev) => { if (!REC.on || MC.running) return; const k = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', Home: 'home', End: 'end' }[ev.key]; if (k) recLine('key ' + ((ev.ctrlKey || ev.altKey) && (k === 'left' || k === 'right') ? 'word' + k : k) + (ev.shiftKey ? ' shift' : '')); if (ev.key === 'Tab' && !ev.ctrlKey) recLine('tab'); });
    /* AutoOpen runs when a trusted document opens */
    setTimeout(() => { const m = MC.docList().find((x) => /^autoopen$/i.test(x.name)); if (m && MC.trusted()) MC.exec(Object.assign({ scope: 'doc' }, m)); else if (MC.docList().length && !MC.trusted()) DP.banner('macros', '⚠️ This document contains macros. They are disabled.', [{ label: 'Enable macros', run: async () => { if (await MC.trust()) DP.banner('macros', null); } }]); }, 300);
  });
  /* ---------- editor and manager ---------- */
  MC.edit = async (m, scope) => {
    m = m || { name: 'Macro' + (MC.list().length + 1), src: '# Your macro\nselect all\nreplace "  " with " " all\nmessage "Done"\n', key: '' };
    const body = U.h('<div style="display:flex;gap:12px;width:860px"><div style="flex:1.3"><div class="dp-sugg"><label>Name <input class="inp" data-name value="' + esc(m.name) + '"></label><label>Shortcut <input class="inp" data-key style="width:110px" placeholder="ctrl+alt+1" value="' + esc(m.key || '') + '"></label><label>Store in <select class="inp" data-scope><option value="global"' + (scope !== 'doc' ? ' selected' : '') + '>All documents</option><option value="doc"' + (scope === 'doc' ? ' selected' : '') + '>This document</option></select></label></div><textarea class="inp dp-mac-ed" spellcheck="false"></textarea><div class="dp-muted" data-msg></div></div><div class="dp-mac-help" style="flex:1"><b>Macro language</b>' + MC.HELP.map((h) => '<div style="margin:4px 0"><code>' + esc(h[0]) + '</code><br>' + esc(h[1]) + '</div>').join('') + '</div></div>');
    const ta = body.querySelector('textarea'); ta.value = m.src;
    ta.addEventListener('keydown', (ev) => { if (ev.key === 'Tab') { ev.preventDefault(); const a = ta.selectionStart; ta.value = ta.value.slice(0, a) + '  ' + ta.value.slice(ta.selectionEnd); ta.setSelectionRange(a + 2, a + 2); } });
    const check = () => { try { MC.parse(ta.value); body.querySelector('[data-msg]').textContent = '✓ No syntax errors'; return true; } catch (er) { body.querySelector('[data-msg]').textContent = '✗ ' + er.message; return false; } };
    ta.oninput = U.debounce(check, 300); check();
    const act = await DP.dlg('Macro editor', body, [{ label: 'Cancel', value: false }, { label: 'Save and run', value: 'run' }, { label: 'Save', primary: true, value: true }]);
    if (!act) return;
    if (!check()) return UI.toast('Fix the error first', { error: true });
    const nm = { name: body.querySelector('[data-name]').value.trim() || m.name, src: ta.value, key: body.querySelector('[data-key]').value.trim() };
    const sc = body.querySelector('[data-scope]').value;
    if (m.name !== nm.name && scope) MC.remove(m.name, scope);
    MC.save(nm, sc);
    if (sc === 'doc') { const t = Object.assign({}, DP.get('macroTrust', {})); t[DP.id()] = true; DP.set('macroTrust', t); }
    if (act === 'run') await MC.exec(Object.assign({ scope: sc }, nm));
    DP.refreshPane('macros');
  };
  MC.pane = () => DP.pane('macros', 'Macros', (b) => {
    const list = MC.list();
    const top = U.h('<div class="dp-sugg"></div>');
    const btn = (l, f, p) => { const x = U.h('<button class="btn sm' + (p ? ' primary' : '') + '">' + esc(l) + '</button>'); x.onclick = f; return x; };
    top.append(btn('New…', () => MC.edit(null, 'global'), true), btn(REC.on ? 'Stop recording' : 'Record…', () => (REC.on ? REC.stop() : REC.start())), btn('Import…', MC.importFile), btn('Export…', MC.exportFile));
    b.appendChild(top);
    if (!list.length) b.appendChild(U.h('<p class="dp-muted">No macros yet. Record one, or write one in the macro language (it can type, find and replace, apply styles, loop over paragraphs and run any Plus menu command).</p>'));
    list.forEach((m) => {
      const row = U.h('<div style="border:1px solid var(--line,#ddd);border-radius:6px;padding:6px 8px;margin:6px 0"><div style="display:flex;gap:6px;align-items:center"><b style="flex:1">' + esc(m.name) + '</b><span class="dp-muted">' + esc(m.scope === 'doc' ? 'This document' : m.scope === 'addin' ? 'Add-in: ' + m.addin : 'All documents') + (m.key ? ' · ' + esc(m.key) : '') + '</span></div><div class="dp-sugg" style="margin-top:4px"></div></div>');
      const acts = row.querySelector('.dp-sugg');
      acts.append(btn('Run', () => MC.exec(m), true));
      if (m.scope !== 'addin') acts.append(btn('Edit', () => MC.edit(m, m.scope)), btn('Delete', async () => { if (await UI.confirm('Delete the macro “' + m.name + '”?', { ok: 'Delete' })) { MC.remove(m.name, m.scope); DP.refreshPane('macros'); } }));
      b.appendChild(row);
    });
    b.appendChild(U.h('<p class="dp-muted" style="margin-top:10px">VBA macros in .docm files cannot run in GSD: it has no VBA engine and runs no code from documents. Name a macro <b>AutoOpen</b> to run it when its document opens.</p>'));
  });
  MC.exportFile = () => { const l = MC.list().filter((m) => m.scope !== 'addin'); if (!l.length) return UI.toast('No macros to export'); DP.download('gsd-macros.json', JSON.stringify({ gsdMacros: 1, macros: l.map((m) => ({ name: m.name, src: m.src, key: m.key || '' })) }, null, 2), 'application/json'); };
  MC.importFile = async () => { const f = await DP.pickFile('.json,.txt,.gsdmacro'); if (!f) return; const t = await f.text(); let ms = []; try { const j = JSON.parse(t); ms = j.macros || [j]; } catch (e) { ms = [{ name: f.name.replace(/\.\w+$/, ''), src: t }]; } let n = 0; ms.forEach((m) => { if (m && m.name && typeof m.src === 'string') { try { MC.parse(m.src); MC.save(m, 'global'); n++; } catch (er) { UI.toast(m.name + ': ' + er.message, { error: true }); } } }); UI.toast(n + ' macro' + (n === 1 ? '' : 's') + ' imported'); DP.refreshPane('macros'); };

  /* ======================================================================
     ADD-INS: packages of macros and snippets
     ====================================================================== */
  const AD = (DP.addins = {});
  AD.list = () => DP.get('addins', []) || [];
  AD.install = async () => {
    const f = await DP.pickFile('.json,.gsdaddin'); if (!f) return;
    let a; try { a = JSON.parse(await f.text()); } catch (e) { return UI.toast('That is not a GSD add-in file', { error: true }); }
    if (!a || !a.name || (!Array.isArray(a.macros) && !Array.isArray(a.snippets))) return UI.toast('A GSD add-in needs a name and macros or snippets', { error: true });
    for (const m of a.macros || []) { try { MC.parse(m.src); } catch (er) { return UI.toast('Add-in macro “' + m.name + '”: ' + er.message, { error: true }); } }
    const ok = await UI.confirm('Install “' + a.name + '”' + (a.version ? ' ' + a.version : '') + '? It adds ' + (a.macros || []).length + ' macro(s) and ' + (a.snippets || []).length + ' snippet(s). Add-in macros can only edit the open document.', { title: 'Install add-in', ok: 'Install' }); if (!ok) return;
    const clean = { name: String(a.name), version: String(a.version || ''), author: String(a.author || ''), desc: String(a.description || ''), on: true, macros: (a.macros || []).map((m) => ({ name: String(m.name), src: String(m.src), key: String(m.key || '') })), snippets: (a.snippets || []).map((s) => ({ name: String(s.name), html: U.sanitizeHtml(String(s.html || '')) })) };
    DP.set('addins', AD.list().filter((x) => x.name !== clean.name).concat([clean])); MC.bindKeys(); UI.toast('Add-in installed'); AD.pane();
  };
  AD.pane = () => DP.pane('addins', 'Add-ins', (b) => {
    const top = U.h('<div class="dp-sugg"></div>'); const inst = U.h('<button class="btn sm primary">Install from file…</button>'); inst.onclick = AD.install; const tpl = U.h('<button class="btn sm">Get the add-in template</button>'); tpl.onclick = () => DP.download('my-addin.gsdaddin', JSON.stringify({ name: 'My add-in', version: '1.0', author: DP.user().name, description: 'What it does', macros: [{ name: 'Tidy spaces', key: '', src: 'replace "  " with " " all\nmessage "Spaces tidied"' }], snippets: [{ name: 'Signature block', html: '<p>Kind regards,</p><p><b>Name</b><br>Title</p>' }] }, null, 2), 'application/json'); top.append(inst, tpl); b.appendChild(top);
    const l = AD.list(); if (!l.length) b.appendChild(U.h('<p class="dp-muted">No add-ins installed. A GSD add-in is a file with macros and reusable snippets.</p>'));
    l.forEach((a) => {
      const row = U.h('<div style="border:1px solid var(--line,#ddd);border-radius:6px;padding:6px 8px;margin:6px 0"><div style="display:flex;gap:6px;align-items:center"><b style="flex:1">' + esc(a.name) + ' <span class="dp-muted">' + esc(a.version) + '</span></b><label><input type="checkbox"' + (a.on !== false ? ' checked' : '') + '> On</label></div><div class="dp-muted">' + esc(a.desc || '') + '</div><div class="dp-sugg" style="margin-top:4px"></div></div>');
      row.querySelector('input').onchange = (ev) => { DP.set('addins', AD.list().map((x) => (x.name === a.name ? Object.assign({}, x, { on: ev.target.checked }) : x))); DP.refreshPane('addins'); };
      const acts = row.querySelector('.dp-sugg');
      if (a.on !== false) { (a.macros || []).forEach((m) => { const x = U.h('<button class="btn sm">▶ ' + esc(m.name) + '</button>'); x.onclick = () => MC.exec(Object.assign({ scope: 'addin' }, m)); acts.appendChild(x); }); (a.snippets || []).forEach((s) => { const x = U.h('<button class="btn sm">＋ ' + esc(s.name) + '</button>'); x.onclick = () => { DP.restore(); if (DP.obj && DP.obj.put) DP.obj.put(s.html); else DP.insertHtml(s.html); }; acts.appendChild(x); }); }
      const rm = U.h('<button class="btn sm">Remove</button>'); rm.onclick = async () => { if (await UI.confirm('Remove the add-in “' + a.name + '”?', { ok: 'Remove' })) { DP.set('addins', AD.list().filter((x) => x.name !== a.name)); DP.refreshPane('addins'); } }; acts.appendChild(rm);
      b.appendChild(row);
    });
    b.appendChild(U.h('<p class="dp-muted" style="margin-top:10px">Office Store add-ins are web apps that need an internet connection, so they cannot run in GSD.</p>'));
  });

  /* ---------- keys and registrations ---------- */
  DP.key('f9', () => FD.update(FD.inSelection().length ? FD.inSelection() : null));
  DP.key('alt+f9', () => FD.toggleCodes());
  DP.key('shift+f9', () => FD.toggleCodes(true));
  DP.key('ctrl+f9', () => FD.dialog());
  DP.key('ctrl+f11', () => FD.lock(true));
  DP.key('ctrl+shift+f11', () => FD.lock(false));
  DP.key('ctrl+shift+f9', () => FD.unlink());
  DP.key('alt+f8', () => MC.pane());
  DP.onEditor(() => MC.bindKeys());

  DP.cat('fields', 'Fields, forms and macros', 'form');
  DP.feature('fields', 'Insert field… (Ctrl+F9)', 'hash', () => FD.dialog());
  DP.feature('fields', 'Update fields (F9)', 'refresh', () => FD.update(FD.inSelection().length ? FD.inSelection() : null));
  DP.feature('fields', 'Update all fields', 'refresh', () => FD.update(null));
  DP.feature('fields', 'Show field codes (Alt+F9)', 'code', () => FD.toggleCodes());
  DP.feature('fields', 'Lock field (Ctrl+F11)', 'lock', () => FD.lock(true));
  DP.feature('fields', 'Unlock field', 'lock', () => FD.lock(false));
  DP.feature('fields', 'Unlink fields (turn into text)', 'link', () => FD.unlink());
  DP.feature('fields', 'Update fields before printing: on/off', 'print', () => { const v = !DP.get('updateFieldsOnPrint', true); DP.set('updateFieldsOnPrint', v); UI.toast(v ? 'Fields update before printing' : 'Fields are printed as they are'); });
  Object.keys(CC.TYPES).forEach((k) => DP.feature('fields', 'Content control: ' + CC.TYPES[k].toLowerCase() + '…', 'form', () => CC.insert(k)));
  DP.feature('fields', 'Legacy form text field', 'form', () => CC.insert('text', { legacy: true, ph: '\u2002\u2002\u2002\u2002\u2002' }));
  DP.feature('fields', 'Legacy form check box', 'check', () => CC.insert('check', { legacy: true }));
  DP.feature('fields', 'Legacy form drop-down…', 'form', async () => { const r = await DP.form('Drop-down form field', [{ name: 'items', label: 'Items (one per line)', type: 'textarea', rows: 5, value: 'Yes\nNo' }], 'Insert'); if (r) CC.insert('drop', { legacy: true, items: r.items.split(/\n/).map((x) => x.trim()).filter(Boolean) }); });
  DP.feature('fields', 'Design mode (show control titles)', 'eye', () => CC.design());
  DP.feature('fields', 'Content control properties…', 'settings', () => { const s = getSelection(); const a = s.anchorNode && (s.anchorNode.nodeType === 1 ? s.anchorNode : s.anchorNode.parentElement); const c = a && a.closest('.cc[data-cc]'); c ? CC.props(c) : UI.toast('Put the cursor in a content control'); });
  DP.feature('fields', 'Restrict editing to filling in forms (on/off)', 'shield', () => CC.fillMode());
  DP.feature('fields', 'Export form data…', 'download', () => CC.exportData());
  DP.feature('fields', 'Fill form from data file…', 'upload', () => CC.importData());
  DP.feature('fields', 'Macros (Alt+F8)', 'code', () => MC.pane());
  DP.feature('fields', 'Record macro…', 'play', () => (REC.on ? REC.stop() : REC.start()));
  DP.feature('fields', 'New macro…', 'code', () => MC.edit(null, 'global'));
  DP.feature('fields', 'Add-ins', 'apps', () => AD.pane());
})();
