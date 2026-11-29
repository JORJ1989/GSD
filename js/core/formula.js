/* Spreadsheet formula engine: tokenizer, parser, evaluator with dependency-safe recursion and cycle detection.
   Also exposes a safe arithmetic evaluator for the calculator. No eval/Function is used.
   Extension points used by formula-plus-*.js: F.FN (eager functions), F.LAZY (functions that receive unevaluated
   arguments), F.H (helpers), F.META (function catalogue), F.cur() (address being evaluated). */
(function () {
  'use strict';
  const F = (K.formula = {});
  const MAXROW = 5000;

  F.colName = (c) => { let s = ''; c++; while (c > 0) { const m = (c - 1) % 26; s = String.fromCharCode(65 + m) + s; c = Math.floor((c - 1) / 26); } return s; };
  F.colIndex = (s) => { let n = 0; for (const ch of s.toUpperCase()) n = n * 26 + (ch.charCodeAt(0) - 64); return n - 1; };
  F.addr = (r, c) => F.colName(c) + (r + 1);
  F.parseAddr = (a) => { const m = /^\$?([A-Za-z]{1,3})\$?(\d+)$/.exec(a); return m ? { r: +m[2] - 1, c: F.colIndex(m[1]) } : null; };

  class FErr { constructor(code) { this.code = code; } toString() { return this.code; } }
  F.Err = FErr;
  const err = (c) => new FErr(c);
  let CUR = null;
  F.cur = () => CUR;

  /* ---------- references to other tabs: Sheet2!A1, 'My tab'!A1:B4 ----------
     js/core/workbook.js supplies F.sheetResolver and F.sheetHome so the engine knows which tabs exist. */
  const PREFIX = /^(?:'((?:[^']|'')+)'|([\p{L}_][\p{L}\p{N}_.]*))!(?=\$?[A-Za-z]{1,3}\$?\d|\$?[A-Za-z]{1,3}:\$?[A-Za-z]|\$?\d+:\$?\d|#REF!)/u;
  const WORD = /[\p{L}\p{N}_.]/u;
  F.sheetPrefix = (str) => { const m = PREFIX.exec(str); return m ? { name: m[1] !== undefined ? m[1].replace(/''/g, "'") : m[2], len: m[0].length } : null; };
  /* a tab name as it must be written in a formula */
  F.quoteSheet = (name) => (/^[\p{L}_][\p{L}\p{N}_.]*$/u.test(name) && !/^([A-Za-z]{1,3}\d+|[Rr]\d*[Cc]\d*|TRUE|FALSE)$/i.test(name) ? name : "'" + String(name).replace(/'/g, "''") + "'");

  /* Walk the references of a formula. fn({ sheet, prefix, body, cell }) returns replacement text, or undefined to
     keep the reference as written. Text in quotes is left alone. */
  F.mapRefTokens = (raw, fn) => {
    if (typeof raw !== 'string' || raw[0] !== '=') return raw;
    let out = '', i = 0;
    while (i < raw.length) {
      if (raw[i] === '"') { const j = raw.indexOf('"', i + 1); const end = j < 0 ? raw.length : j + 1; out += raw.slice(i, end); i = end; continue; }
      const prev = raw[i - 1] || '';
      const pre = raw[i] === "'" || !WORD.test(prev) ? F.sheetPrefix(raw.slice(i)) : null;
      const at = i + (pre ? pre.len : 0);
      const rest = raw.slice(at);
      let m = null, cell = false;
      if (pre || !/[A-Za-z0-9_]/.test(prev)) {
        m = /^(\$?[A-Za-z]{1,3}\$?\d+)(?::(\$?[A-Za-z]{1,3}\$?\d+))?/.exec(rest);
        if (m && !m[2] && /^[A-Za-z0-9_(]/.test(rest.slice(m[0].length))) m = null;
        if (m && m[2] && /^[A-Za-z0-9_(]/.test(rest.slice(m[0].length))) m = /^(\$?[A-Za-z]{1,3}\$?\d+)/.exec(rest);
        cell = !!m;
        if (!m && pre) m = /^(?:\$?[A-Za-z]{1,3}:\$?[A-Za-z]{1,3}|\$?\d+:\$?\d+|#REF!)/.exec(rest);
      }
      if (m) {
        const prefix = pre ? raw.slice(i, at) : '';
        const res = fn({ sheet: pre ? pre.name : null, prefix, body: m[0], cell });
        out += res === undefined ? prefix + m[0] : res;
        i = at + m[0].length;
        continue;
      }
      if (pre) { out += raw.slice(i, at); i = at; continue; }
      out += raw[i++];
    }
    return out;
  };
  /* Re-map cell references with fn({ r, c }) -> { r, c } | null (null => #REF!). applies(sheetName | null) says which
     references point at the tab being changed; by default only the ones without a tab name. */
  F.remap = (raw, fn, applies) => F.mapRefTokens(raw, (t) => {
    if (!t.cell || !(applies ? applies(t.sheet) : t.sheet === null)) return undefined;
    const parts = t.body.split(':').map((part) => {
      const m = /^(\$?)([A-Za-z]{1,3})(\$?)(\d+)$/.exec(part);
      const res = fn({ r: +m[4] - 1, c: F.colIndex(m[2]) });
      return res ? m[1] + F.colName(res.c) + m[3] + (res.r + 1) : '#REF!';
    });
    if (t.sheet !== null && parts.includes('#REF!')) return t.prefix + '#REF!';
    return t.prefix + parts.join(':');
  });
  /* a tab was renamed (newName) or removed (newName = null) */
  F.renameSheet = (raw, oldName, newName) => F.mapRefTokens(raw, (t) => {
    if (t.sheet === null || t.sheet.toLowerCase() !== String(oldName).toLowerCase()) return undefined;
    return newName === null ? '#REF!' : F.quoteSheet(newName) + '!' + t.body;
  });

  function arrayConst(body) {
    const rows = [];
    let cur = [], i = 0;
    const flush = () => { rows.push(cur); cur = []; };
    while (i < body.length) {
      const c = body[i];
      if (/\s/.test(c)) { i++; continue; }
      if (c === ',') { i++; continue; }
      if (c === ';') { flush(); i++; continue; }
      if (c === '"') { let s = ''; i++; while (i < body.length && !(body[i] === '"' && body[i + 1] !== '"')) { if (body[i] === '"') { s += '"'; i += 2; continue; } s += body[i++]; } i++; cur.push(s); continue; }
      const m = /^(-?\d+\.?\d*(?:[eE][+-]?\d+)?|-?\.\d+|TRUE|FALSE|#[A-Z/0!?]+)/i.exec(body.slice(i));
      if (!m) throw err('#ERROR!');
      const t = m[1].toUpperCase();
      cur.push(t === 'TRUE' ? true : t === 'FALSE' ? false : t[0] === '#' ? err(t) : parseFloat(t));
      i += m[1].length;
    }
    if (cur.length || !rows.length) flush();
    return rows;
  }

  function matchRef(str) {
    const ref = /^(\$?[A-Za-z]{1,3}\$?\d+)(?::(\$?[A-Za-z]{1,3}\$?\d+))?/.exec(str);
    if (ref && !/^[A-Za-z_(]/.test(str.slice(ref[0].length))) return { tok: ref[2] ? { t: 'range', a: ref[1], b: ref[2] } : { t: 'ref', v: ref[1] }, len: ref[0].length };
    const colr = /^(\$?[A-Za-z]{1,3}):(\$?[A-Za-z]{1,3})(?![A-Za-z0-9_(.])/.exec(str);
    if (colr) return { tok: { t: 'range', a: colr[1].replace('$', '') + '1', b: colr[2].replace('$', '') + MAXROW }, len: colr[0].length };
    const rowr = /^\$?(\d+):\$?(\d+)(?![A-Za-z0-9_(.])/.exec(str);
    if (rowr) return { tok: { t: 'range', a: 'A' + rowr[1], b: 'ZZ' + rowr[2] }, len: rowr[0].length };
    const e = /^#(?:N\/A|NAME\?|VALUE!|REF!|DIV\/0!|NUM!|NULL!)/i.exec(str);
    if (e) return { tok: { t: 'err', v: e[0].toUpperCase() }, len: e[0].length };
    return null;
  }

  function tokenize(src) {
    const t = [];
    let i = 0;
    while (i < src.length) {
      const c = src[i];
      if (/\s/.test(c)) { i++; continue; }
      if (c === '"') {
        let s = ''; i++;
        while (i < src.length) { if (src[i] === '"') { if (src[i + 1] === '"') { s += '"'; i += 2; continue; } break; } s += src[i++]; }
        if (src[i] !== '"') throw err('#ERROR!');
        i++; t.push({ t: 'str', v: s }); continue;
      }
      if (c === '{') {
        const j = src.indexOf('}', i);
        if (j < 0) throw err('#ERROR!');
        t.push({ t: 'arr', v: arrayConst(src.slice(i + 1, j)) }); i = j + 1; continue;
      }
      if (c === "'" || /[\p{L}_]/u.test(c)) {
        const pre = F.sheetPrefix(src.slice(i));
        if (pre) {
          const hit = matchRef(src.slice(i + pre.len));
          if (!hit) throw err('#ERROR!');
          if (hit.tok.t !== 'err') hit.tok.sh = pre.name;
          t.push(hit.tok); i += pre.len + hit.len; continue;
        }
      }
      const num = /^(\d+\.?\d*(?:[eE][+-]?\d+)?|\.\d+(?:[eE][+-]?\d+)?)/.exec(src.slice(i));
      if (num && !/^\d+:\d+/.test(src.slice(i))) { t.push({ t: 'num', v: parseFloat(num[1]) }); i += num[1].length; continue; }
      const hit = matchRef(src.slice(i));
      if (hit) { t.push(hit.tok); i += hit.len; continue; }
      const id = /^[A-Za-z_][A-Za-z0-9_.]*/.exec(src.slice(i));
      if (id) { t.push({ t: 'id', v: id[0].toUpperCase() }); i += id[0].length; continue; }
      const op2 = src.slice(i, i + 2);
      if (['<=', '>=', '<>', '!=', '**'].includes(op2)) { t.push({ t: 'op', v: op2 === '!=' ? '<>' : op2 === '**' ? '^' : op2 }); i += 2; continue; }
      if ('+-*/^&=<>%(),;'.includes(c)) { t.push({ t: c === '(' || c === ')' || c === ',' || c === ';' ? c === ';' ? ',' : c : 'op', v: c }); i++; continue; }
      if (c === '!' ) { t.push({ t: 'op', v: '!' }); i++; continue; }
      throw err('#ERROR!');
    }
    return t;
  }

  // Pratt parser -> AST
  function parse(tokens) {
    let p = 0;
    const peek = () => tokens[p];
    const next = () => tokens[p++];
    const PREC = { '=': 1, '<>': 1, '<': 1, '>': 1, '<=': 1, '>=': 1, '&': 2, '+': 3, '-': 3, '*': 4, '/': 4, '^': 6 };
    function primary() {
      const tk = next();
      if (!tk) throw err('#ERROR!');
      if (tk.t === 'num') return { k: 'num', v: tk.v };
      if (tk.t === 'str') return { k: 'str', v: tk.v };
      if (tk.t === 'arr') return { k: 'arr', v: tk.v };
      if (tk.t === 'err') return { k: 'err', v: tk.v };
      if (tk.t === 'ref') return { k: 'ref', v: tk.v, sh: tk.sh };
      if (tk.t === 'range') return { k: 'range', a: tk.a, b: tk.b, sh: tk.sh };
      if (tk.t === 'op' && (tk.v === '-' || tk.v === '+')) return { k: 'neg', s: tk.v === '-', e: expr(5) };
      if (tk.t === '(') { const e = expr(0); if (!next() || tokens[p - 1].t !== ')') throw err('#ERROR!'); return e; }
      if (tk.t === 'id') {
        if (peek() && peek().t === '(') {
          next();
          const args = [];
          if (peek() && peek().t === ')') { next(); return { k: 'fn', n: tk.v, args }; }
          for (;;) {
            if (peek() && (peek().t === ',' || peek().t === ')')) args.push({ k: 'miss' }); else args.push(expr(0));
            const s = next();
            if (!s) throw err('#ERROR!');
            if (s.t === ')') break;
            if (s.t !== ',') throw err('#ERROR!');
          }
          return { k: 'fn', n: tk.v, args };
        }
        if (tk.v === 'TRUE') return { k: 'bool', v: true };
        if (tk.v === 'FALSE') return { k: 'bool', v: false };
        if (tk.v === 'PI') return { k: 'num', v: Math.PI };
        if (tk.v === 'E') return { k: 'num', v: Math.E };
        return { k: 'name', v: tk.v };
      }
      throw err('#ERROR!');
    }
    function expr(minP) {
      let left = primary();
      for (;;) {
        const tk = peek();
        if (!tk || tk.t !== 'op') break;
        if (tk.v === '%') { next(); left = { k: 'pct', e: left }; continue; }
        if (tk.v === '!') { next(); left = { k: 'fact', e: left }; continue; }
        const pr = PREC[tk.v];
        if (pr === undefined || pr < minP) break;
        next();
        const right = expr(tk.v === '^' ? pr : pr + 1);
        left = { k: 'bin', o: tk.v, l: left, r: right };
      }
      return left;
    }
    const ast = expr(0);
    if (p < tokens.length) throw err('#ERROR!');
    return ast;
  }

  const isErr = (v) => v instanceof FErr;
  const toNum = (v) => {
    if (isErr(v)) throw v;
    if (v === null || v === undefined || v === '') return 0;
    if (typeof v === 'boolean') return v ? 1 : 0;
    if (typeof v === 'number') return v;
    if (Array.isArray(v)) return toNum(v.flat(Infinity)[0]);
    const n = Number(String(v).replace(/,/g, ''));
    if (isNaN(n)) throw err('#VALUE!');
    return n;
  };
  const toStr = (v) => { if (isErr(v)) throw v; if (Array.isArray(v)) return toStr(v.flat(Infinity)[0]); if (v === null || v === undefined) return ''; if (typeof v === 'boolean') return v ? 'TRUE' : 'FALSE'; return String(v); };
  const toBool = (v) => { if (isErr(v)) throw v; if (Array.isArray(v)) return toBool(v.flat(Infinity)[0]); if (typeof v === 'string') { if (v.toUpperCase() === 'TRUE') return true; if (v.toUpperCase() === 'FALSE') return false; } return !!toNum(v); };
  const flat = (args) => args.flat(Infinity);
  const nums = (args) => flat(args).filter((v) => { if (isErr(v)) throw v; return typeof v === 'number'; });
  const fact = (n) => { n = Math.floor(n); if (n < 0) throw err('#NUM!'); let r = 1; for (let i = 2; i <= n; i++) r *= i; return r; };
  const matchCrit = (crit) => {
    const m = /^(<=|>=|<>|=|<|>)?([^]*)$/.exec(typeof crit === 'string' ? crit : String(crit));
    const op = m[1] || '=';
    const rhs = m[2];
    const rn = Number(rhs);
    const wild = /[*?~]/.test(rhs) && (op === '=' || op === '<>');
    const rx = wild ? new RegExp('^' + rhs.replace(/~([*?~])/g, '\u0001$1\u0002').replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '[^]*').replace(/\?/g, '[^]').replace(/\u0001(.)\u0002/g, (x, ch) => '\\' + ch) + '$', 'i') : null;
    return (v) => {
      if (isErr(v)) return false;
      const isN = rhs !== '' && !isNaN(rn) && typeof v === 'number';
      if (rx && typeof v === 'string') { const hit = rx.test(v); return op === '=' ? hit : !hit; }
      if (rhs === '' && op === '=') return v === '' || v == null;
      if (rhs === '' && op === '<>') return !(v === '' || v == null);
      const a = isN ? v : String(v == null ? '' : v).toLowerCase();
      const b = isN ? rn : rhs.toLowerCase();
      switch (op) { case '=': return a == b; case '<>': return a != b; case '<': return a < b; case '>': return a > b; case '<=': return a <= b; case '>=': return a >= b; }
      return false;
    };
  };
  F.matchCrit = matchCrit;

  const FN = {
    SUM: (a) => nums(a).reduce((s, x) => s + x, 0),
    AVERAGE: (a) => { const n = nums(a); if (!n.length) throw err('#DIV/0!'); return n.reduce((s, x) => s + x, 0) / n.length; },
    AVG: (a) => FN.AVERAGE(a),
    MIN: (a) => { const n = nums(a); return n.length ? Math.min(...n) : 0; },
    MAX: (a) => { const n = nums(a); return n.length ? Math.max(...n) : 0; },
    COUNT: (a) => flat(a).filter((v) => typeof v === 'number').length,
    COUNTA: (a) => flat(a).filter((v) => v !== '' && v !== null && v !== undefined).length,
    COUNTBLANK: (a) => flat(a).filter((v) => v === '' || v === null || v === undefined).length,
    MEDIAN: (a) => { const n = nums(a).sort((x, y) => x - y); if (!n.length) throw err('#NUM!'); const m = n.length >> 1; return n.length % 2 ? n[m] : (n[m - 1] + n[m]) / 2; },
    PRODUCT: (a) => nums(a).reduce((s, x) => s * x, 1),
    STDEV: (a) => { const n = nums(a); if (n.length < 2) throw err('#DIV/0!'); const m = n.reduce((s, x) => s + x, 0) / n.length; return Math.sqrt(n.reduce((s, x) => s + (x - m) ** 2, 0) / (n.length - 1)); },
    ROUND: ([x, d]) => { const f = 10 ** Math.trunc(toNum(d || 0)); return Math.round(toNum(x) * f + Math.sign(toNum(x)) * 1e-9) / f; },
    ROUNDUP: ([x, d]) => { const f = 10 ** Math.trunc(toNum(d || 0)); const v = toNum(x); return Math.sign(v) * Math.ceil(Math.abs(v) * f - 1e-9) / f; },
    ROUNDDOWN: ([x, d]) => { const f = 10 ** Math.trunc(toNum(d || 0)); const v = toNum(x); return Math.sign(v) * Math.floor(Math.abs(v) * f + 1e-9) / f; },
    INT: ([x]) => Math.floor(toNum(x)),
    ABS: ([x]) => Math.abs(toNum(x)),
    SQRT: ([x]) => { const v = toNum(x); if (v < 0) throw err('#NUM!'); return Math.sqrt(v); },
    POWER: ([x, y]) => toNum(x) ** toNum(y),
    MOD: ([x, y]) => { const d = toNum(y); if (d === 0) throw err('#DIV/0!'); const v = toNum(x); return v - d * Math.floor(v / d); },
    EXP: ([x]) => Math.exp(toNum(x)),
    LN: ([x]) => { const v = toNum(x); if (v <= 0) throw err('#NUM!'); return Math.log(v); },
    LOG: ([x, b]) => { const v = toNum(x); if (v <= 0) throw err('#NUM!'); return Math.log(v) / Math.log(b === undefined ? 10 : toNum(b)); },
    LOG10: ([x]) => FN.LOG([x]),
    SIN: ([x]) => Math.sin(toNum(x)), COS: ([x]) => Math.cos(toNum(x)), TAN: ([x]) => Math.tan(toNum(x)),
    ASIN: ([x]) => Math.asin(toNum(x)), ACOS: ([x]) => Math.acos(toNum(x)), ATAN: ([x]) => Math.atan(toNum(x)),
    RADIANS: ([x]) => toNum(x) * Math.PI / 180, DEGREES: ([x]) => toNum(x) * 180 / Math.PI,
    FACT: ([x]) => fact(toNum(x)),
    RAND: () => Math.random(),
    IF: ([c, a, b]) => (toBool(c) ? (a === undefined ? true : a) : (b === undefined ? false : b)),
    IFERROR: () => { throw new Error('lazy'); },
    AND: (a) => flat(a).every((v) => toBool(v)),
    OR: (a) => flat(a).some((v) => toBool(v)),
    NOT: ([x]) => !toBool(x),
    CONCAT: (a) => flat(a).map(toStr).join(''),
    CONCATENATE: (a) => FN.CONCAT(a),
    TEXTJOIN: ([d, skip, ...rest]) => flat(rest).map(toStr).filter((s) => !toBool(skip) || s !== '').join(toStr(d)),
    LEN: ([x]) => toStr(x).length,
    UPPER: ([x]) => toStr(x).toUpperCase(), LOWER: ([x]) => toStr(x).toLowerCase(),
    TRIM: ([x]) => toStr(x).trim().replace(/\s+/g, ' '),
    LEFT: ([x, n]) => toStr(x).slice(0, n === undefined ? 1 : toNum(n)),
    RIGHT: ([x, n]) => { const s = toStr(x); const k = n === undefined ? 1 : toNum(n); return k ? s.slice(-k) : ''; },
    MID: ([x, s, n]) => toStr(x).substr(toNum(s) - 1, toNum(n)),
    FIND: ([n, h]) => { const i = toStr(h).indexOf(toStr(n)); if (i < 0) throw err('#VALUE!'); return i + 1; },
    SUBSTITUTE: ([t, a, b]) => toStr(t).split(toStr(a)).join(toStr(b)),
    VALUE: ([x]) => toNum(x),
    TEXT: ([x, f]) => K.formula.format(toNum(x), /%/.test(toStr(f)) ? 'pct' : /0\.0/.test(toStr(f)) ? 'num2' : 'general'),
    TODAY: () => { const d = new Date(); return Math.floor((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.UTC(1899, 11, 30)) / 86400000); },
    NOW: () => { const d = new Date(); return (Date.UTC(d.getFullYear(), d.getMonth(), d.getDate(), d.getHours(), d.getMinutes(), d.getSeconds()) - Date.UTC(1899, 11, 30)) / 86400000; },
    DATE: ([y, m, d]) => (Date.UTC(toNum(y), toNum(m) - 1, toNum(d)) - Date.UTC(1899, 11, 30)) / 86400000,
    YEAR: ([s]) => new Date(Date.UTC(1899, 11, 30) + toNum(s) * 86400000).getUTCFullYear(),
    MONTH: ([s]) => new Date(Date.UTC(1899, 11, 30) + toNum(s) * 86400000).getUTCMonth() + 1,
    DAY: ([s]) => new Date(Date.UTC(1899, 11, 30) + toNum(s) * 86400000).getUTCDate(),
    SUMIF: ([range, crit, sumRange]) => { const r = flat([range]); const s = sumRange ? flat([sumRange]) : r; const f = matchCrit(crit); let t = 0; r.forEach((v, i) => { if (f(v) && typeof s[i] === 'number') t += s[i]; }); return t; },
    COUNTIF: ([range, crit]) => { const f = matchCrit(crit); return flat([range]).filter((v) => f(v)).length; },
    AVERAGEIF: ([range, crit, avgRange]) => { const r = flat([range]); const s = avgRange ? flat([avgRange]) : r; const f = matchCrit(crit); const vals = []; r.forEach((v, i) => { if (f(v) && typeof s[i] === 'number') vals.push(s[i]); }); if (!vals.length) throw err('#DIV/0!'); return vals.reduce((a, b) => a + b, 0) / vals.length; },
    VLOOKUP: ([key, table, col, approx]) => {
      if (!Array.isArray(table) || !Array.isArray(table[0])) throw err('#REF!');
      const c = toNum(col) - 1;
      if (c < 0 || c >= table[0].length) throw err('#REF!');
      const exact = approx !== undefined && !toBool(approx);
      let found = -1;
      for (let i = 0; i < table.length; i++) {
        const v = table[i][0];
        if (exact || typeof key !== 'number') { if (String(v).toLowerCase() === String(key).toLowerCase() || v === key) { found = i; break; } }
        else if (typeof v === 'number' && v <= key) found = i;
        else if (typeof v === 'number' && v > key) break;
      }
      if (found < 0) throw err('#N/A');
      return table[found][c];
    },
    INDEX: ([table, r, c]) => { if (!Array.isArray(table)) return table; const row = table[toNum(r) - 1]; if (!row) throw err('#REF!'); const v = Array.isArray(row) ? row[(c === undefined ? 1 : toNum(c)) - 1] : row; if (v === undefined) throw err('#REF!'); return v; },
    MATCH: ([key, range]) => { const i = flat([range]).findIndex((v) => String(v).toLowerCase() === String(key).toLowerCase()); if (i < 0) throw err('#N/A'); return i + 1; },
    ISNUMBER: ([x]) => typeof x === 'number', ISBLANK: ([x]) => x === '' || x == null, ISERROR: () => false, ISTEXT: ([x]) => typeof x === 'string' && x !== ''
  };
  const LAZY = {};
  F.FN = FN;
  F.LAZY = LAZY;
  F.META = {};
  F.H = { err, isErr, toNum, toStr, toBool, flat, nums, fact, matchCrit, FErr };
  F.FUNCTIONS = Object.keys(FN).sort();
  F.refreshFunctions = () => { F.FUNCTIONS = Array.from(new Set(Object.keys(FN).concat(Object.keys(LAZY)))).sort(); return F.FUNCTIONS; };

  /* element-wise operation when either side is an array (rows x cols) */
  const bcast = (l, r, f) => {
    const la = Array.isArray(l), ra = Array.isArray(r);
    if (!la && !ra) return f(l, r);
    const A = la ? l : [[l]], B = ra ? r : [[r]];
    const rows = Math.max(A.length, B.length), cols = Math.max(A[0].length, B[0].length);
    const pick = (M, i, j) => { const row = M.length === 1 ? M[0] : M[i]; if (!row) return err('#N/A'); const v = row.length === 1 ? row[0] : row[j]; return v === undefined ? err('#N/A') : v; };
    const out = [];
    for (let i = 0; i < rows; i++) { const row = []; for (let j = 0; j < cols; j++) { try { const a = pick(A, i, j), b = pick(B, i, j); row.push(f(a, b)); } catch (e) { if (isErr(e)) row.push(e); else throw e; } } out.push(row); }
    return out;
  };
  const mapArr = (v, f) => (Array.isArray(v) ? v.map((row) => row.map((x) => { try { return f(x); } catch (e) { if (isErr(e)) return e; throw e; } })) : f(v));
  F.H.bcast = bcast; F.H.mapArr = mapArr;

  /* Evaluate a sheet. cells: {A1: raw}. Returns {get(addr)-> value} with memoized values.
     homeId is the stored id of the tab being evaluated; it is only needed to follow Sheet2!A1 references and is
     worked out when omitted. Each tab touched gets its own context with its own cache and cycle detection. */
  F.evaluator = (cells, homeId) => {
    const astCache = new Map();
    const byName = new Map();
    let home = null;
    const resolveHome = () => { if (homeId === undefined) homeId = F.sheetHome ? F.sheetHome(cells) : null; return homeId; };
    const follow = (name) => {
      const key = String(name).toLowerCase();
      if (!byName.has(key)) {
        resolveHome();
        const hit = F.sheetResolver ? F.sheetResolver(homeId, name) : null;
        let target = null;
        if (hit) {
          if (hit.id === homeId) target = home;
          else { for (const c of byName.values()) if (c && c.id === hit.id) target = c; target = target || make(hit.cells, hit.id); }
        }
        byName.set(key, target);
      }
      const target = byName.get(key);
      if (!target) throw err('#REF!');
      return target.ctx;
    };
    function make(cells, id) {
    const cache = new Map();
    const visiting = new Set();
    const valueOf = (a) => {
      a = a.replace(/\$/g, '').toUpperCase();
      if (cache.has(a)) return cache.get(a);
      if (visiting.has(a)) return err('#CIRC!');
      const raw = cells[a];
      let v;
      if (raw === undefined || raw === null || raw === '') v = '';
      else if (typeof raw === 'string' && raw[0] === '=') {
        visiting.add(a);
        const prevCur = CUR; CUR = a;
        try {
          let ast = astCache.get(raw);
          if (!ast) { ast = parse(tokenize(raw.slice(1))); astCache.set(raw, ast); }
          v = ev(ast);
          if (Array.isArray(v)) v = flat([v])[0] ?? '';
          if (typeof v === 'number' && !isFinite(v)) v = err('#NUM!');
        } catch (e) { v = isErr(e) ? e : err('#ERROR!'); }
        CUR = prevCur;
        visiting.delete(a);
      } else v = literal(raw);
      cache.set(a, v);
      return v;
    };
    const range = (x, y) => {
      const p = F.parseAddr(x), q = F.parseAddr(y);
      if (!p || !q) throw err('#REF!');
      const r0 = Math.min(p.r, q.r), r1 = Math.max(p.r, q.r), c0 = Math.min(p.c, q.c), c1 = Math.max(p.c, q.c);
      if ((r1 - r0 + 1) * (c1 - c0 + 1) > 200000) throw err('#REF!');
      const out = [];
      for (let r = r0; r <= r1; r++) { const row = []; for (let c = c0; c <= c1; c++) { const v = valueOf(F.addr(r, c)); if (isErr(v) && v.code === '#CIRC!') throw v; row.push(v); } out.push(row); }
      return out;
    };
    const ctx = { valueOf, range, cells, cur: () => CUR, on: follow, tabId: () => (home && ctx === home.ctx ? resolveHome() : id) };
    const there = (n) => (n.sh === undefined ? ctx : follow(n.sh));
    function ev(n) {
      switch (n.k) {
        case 'num': case 'str': case 'bool': case 'arr': return n.v;
        case 'miss': return undefined;
        case 'err': throw err(n.v);
        case 'ref': { const v = there(n).valueOf(n.v); if (isErr(v)) throw v; return v; }
        case 'range': return there(n).range(n.a, n.b);
        case 'name': throw err('#NAME?');
        case 'neg': { const v = ev(n.e); return mapArr(v, (x) => (n.s ? -toNum(x) : toNum(x))); }
        case 'pct': return mapArr(ev(n.e), (x) => toNum(x) / 100);
        case 'fact': return mapArr(ev(n.e), (x) => fact(toNum(x)));
        case 'bin': {
          const l = ev(n.l), r = ev(n.r);
          const one = (l, r) => {
            switch (n.o) {
              case '+': return toNum(l) + toNum(r);
              case '-': return toNum(l) - toNum(r);
              case '*': return toNum(l) * toNum(r);
              case '/': { const d = toNum(r); if (d === 0) throw err('#DIV/0!'); return toNum(l) / d; }
              case '^': return toNum(l) ** toNum(r);
              case '&': return toStr(l) + toStr(r);
              default: {
                const both = typeof l === 'number' && typeof r === 'number';
                const a = both ? l : toStr(l).toLowerCase(), b = both ? r : toStr(r).toLowerCase();
                switch (n.o) { case '=': return a === b; case '<>': return a !== b; case '<': return a < b; case '>': return a > b; case '<=': return a <= b; case '>=': return a >= b; }
              }
            }
            throw err('#ERROR!');
          };
          return bcast(l, r, one);
        }
        case 'fn': {
          if (n.n === 'IFERROR') { try { const v = ev(n.args[0]); return v; } catch (e) { if (isErr(e)) return n.args[1] ? ev(n.args[1]) : ''; throw e; } }
          if (n.n === 'ISERROR') { try { ev(n.args[0]); return false; } catch (e) { if (isErr(e)) return true; throw e; } }
          if (n.n === 'IF') { const c = toBool(ev(n.args[0])); const pick = c ? n.args[1] : n.args[2]; if (!pick) return c; if (pick.k === 'miss') return 0; return ev(pick); }
          const lz = LAZY[n.n];
          if (lz) return lz(n.args, ev, ctx);
          const f = FN[n.n];
          if (!f) throw err('#NAME?');
          return f(n.args.map(ev));
        }
      }
      throw err('#ERROR!');
    }
    return { id, ctx, get: valueOf };
    }
    home = make(cells, homeId);
    return { get: home.get };
  };
  function literal(raw) {
    if (typeof raw === 'number') return raw;
    const s = String(raw);
    if (s.charCodeAt(0) === 39) return s.slice(1); /* a leading apostrophe makes the cell text, as in Excel: '007 shows 007 */
    const t = s.trim();
    if (/^[-+]?(\d+\.?\d*|\.\d+)([eE][-+]?\d+)?$/.test(t)) return parseFloat(t);
    if (/^[-+]?\d{1,3}(,\d{3})+(\.\d+)?$/.test(t)) return parseFloat(t.replace(/,/g, ''));
    if (/^[-+]?(\d+\.?\d*|\.\d+)%$/.test(t)) return parseFloat(t) / 100;
    if (/^\$-?\d+(\.\d+)?$/.test(t)) return parseFloat(t.slice(1));
    if (/^true$/i.test(t)) return true;
    if (/^false$/i.test(t)) return false;
    return s;
  }
  F.literal = literal;

  F.format = (v, fmt) => {
    if (v instanceof FErr) return v.code;
    if (typeof v === 'boolean') return v ? 'TRUE' : 'FALSE';
    if (typeof v !== 'number') return v == null ? '' : String(v);
    switch (fmt) {
      case 'num0': return v.toLocaleString(undefined, { maximumFractionDigits: 0 });
      case 'num2': { const d = K.pref ? K.pref('sheetsDecimals') : 2; return v.toLocaleString(undefined, { minimumFractionDigits: d, maximumFractionDigits: d }); }
      case 'cur': return (v < 0 ? '-' : '') + (K.pref ? K.pref('sheetsCurrency') : '$') + Math.abs(v).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
      case 'pct': return (v * 100).toLocaleString(undefined, { maximumFractionDigits: 2 }) + '%';
      case 'date': { const d = new Date(Date.UTC(1899, 11, 30) + Math.round(v * 86400000)); return d.getUTCFullYear() + '-' + String(d.getUTCMonth() + 1).padStart(2, '0') + '-' + String(d.getUTCDate()).padStart(2, '0'); }
      default: {
        if (Number.isInteger(v)) return String(v);
        const r = parseFloat(v.toPrecision(12));
        return Math.abs(r) >= 1e12 || (Math.abs(r) < 1e-6 && r !== 0) ? r.toExponential(6) : String(r);
      }
    }
  };

  /* Shift relative references in a formula by (dr, dc). Strings and tab names are left untouched. */
  F.shift = (raw, dr, dc) => F.mapRefTokens(raw, (t) => {
    if (!t.cell) return undefined;
    return t.prefix + t.body.split(':').map((part) => {
      const m = /^(\$?)([A-Za-z]{1,3})(\$?)(\d+)$/.exec(part);
      let c = F.colIndex(m[2]), r = +m[4] - 1;
      if (!m[1]) c += dc;
      if (!m[3]) r += dr;
      return c < 0 || r < 0 ? '#REF!' : m[1] + F.colName(c) + m[3] + (r + 1);
    }).join(':');
  });

  /* Calculator: evaluate an expression with scientific functions. */
  F.calc = (expr, opts = {}) => {
    const deg = opts.deg;
    let src = String(expr).replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-').replace(/π/g, 'PI').replace(/√/g, 'SQRT').replace(/\bans\b/gi, '(' + (opts.ans ?? 0) + ')');
    const ast = parse(tokenize(src));
    const trig = (f) => ([x]) => f(deg ? toNum(x) * Math.PI / 180 : toNum(x));
    const itrig = (f) => ([x]) => { const r = f(toNum(x)); return deg ? r * 180 / Math.PI : r; };
    const local = Object.assign({}, FN, { SIN: trig(Math.sin), COS: trig(Math.cos), TAN: trig(Math.tan), ASIN: itrig(Math.asin), ACOS: itrig(Math.acos), ATAN: itrig(Math.atan) });
    const ev = (n) => {
      switch (n.k) {
        case 'num': return n.v;
        case 'bool': return n.v ? 1 : 0;
        case 'neg': { const v = ev(n.e); return n.s ? -v : v; }
        case 'pct': return ev(n.e) / 100;
        case 'fact': return fact(ev(n.e));
        case 'bin': {
          const l = ev(n.l), r = ev(n.r);
          switch (n.o) { case '+': return l + r; case '-': return l - r; case '*': return l * r; case '/': if (r === 0) throw err('Division by zero'); return l / r; case '^': return l ** r; }
          throw err('Unsupported operator');
        }
        case 'fn': { const f = local[n.n]; if (!f) throw err('Unknown function ' + n.n); const v = f(n.args.map(ev)); return toNum(v); }
        case 'name': throw err('Unknown name ' + n.v);
      }
      throw err('Invalid expression');
    };
    const v = ev(ast);
    if (!isFinite(v)) throw err('Result is not finite');
    return v;
  };
})();
