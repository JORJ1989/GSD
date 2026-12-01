/* Tools robust pass: ten more small tools, added to the same list as the built-in ones (K.TOOLS). */
(function () {
  'use strict';
  const U = K.util, esc = U.esc, T = K.TOOLS;
  if (!Array.isArray(T)) return;
  const kv = (rows) => ({ html: '<table class="tool-kv">' + rows.map(([k, v]) => '<tr><th>' + esc(k) + '</th><td>' + esc(v) + '</td></tr>').join('') + '</table>', text: rows.map(([k, v]) => k + ': ' + v).join('\n') });
  const txt = (n, label, v = '') => ({ n, label, type: 'textarea', v });
  const line = (n, label, v = '') => ({ n, label, type: 'text', v });
  const num = (n, label, v = 0) => ({ n, label, type: 'number', v });
  const fmt = (v, d = 2) => (isFinite(v) ? parseFloat(v.toFixed(d)).toLocaleString(undefined, { maximumFractionDigits: d }) : '—');
  const money = (v) => (isFinite(v) ? (K.pref('sheetsCurrency') || '$') + v.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '—');
  const add = (cat, id, name, desc, inputs, run) => { if (!T.some((t) => t.id === id)) T.push({ cat, id, name, desc, inputs, run }); };
  const R = (K.toolsRobust = {});

  add('Text', 'reading-time', 'Reading and speaking time', 'How long a text takes to read or say aloud', [txt('t', 'Text', 'Paste your article or speech here.')], (v) => {
    const w = (String(v.t).match(/[\p{L}\p{N}'’-]+/gu) || []).length;
    const m = (n) => (w ? (n < 1 ? Math.round(n * 60) + ' sec' : Math.floor(n) + ' min ' + Math.round((n % 1) * 60) + ' sec') : '—');
    return kv([['Words', w], ['Silent reading (238 wpm)', m(w / 238)], ['Speaking (130 wpm)', m(w / 130)], ['Slow speech (100 wpm)', m(w / 100)]]);
  });
  R.numbersIn = (s) => (String(s).match(/-?\d[\d,]*(?:\.\d+)?/g) || []).map((x) => parseFloat(x.replace(/,/g, ''))).filter((x) => isFinite(x));
  add('Text', 'extract-numbers', 'Extract numbers', 'Pull every number out of a text and add them up', [txt('t', 'Text', 'Rent 1,200.50 paid on the 3rd, utilities 84, refund -20.')], (v) => {
    const n = R.numbersIn(v.t); if (!n.length) return { text: 'No numbers found', html: '<div class="muted">No numbers found</div>' };
    const sum = n.reduce((a, b) => a + b, 0);
    const r = kv([['Count', n.length], ['Sum', fmt(sum, 6)], ['Average', fmt(sum / n.length, 6)], ['Smallest', fmt(Math.min.apply(null, n), 6)], ['Largest', fmt(Math.max.apply(null, n), 6)]]);
    r.text += '\n\n' + n.join('\n'); r.html += '<pre class="tool-pre">' + esc(n.join('\n')) + '</pre>'; return r;
  });
  R.repeats = (s) => { const out = []; const re = /\b([\p{L}']+)\s+\1\b/giu; let m; while ((m = re.exec(s))) out.push(m[1].toLowerCase()); return out; };
  add('Text', 'repeated-words', 'Repeated words finder', 'Catches typos like "the the"', [txt('t', 'Text', 'This is is a test of the the checker.')], (v) => {
    const r = R.repeats(v.t); return r.length ? kv([['Found', r.length]].concat(r.map((w, i) => ['#' + (i + 1), w + ' ' + w]))) : { text: 'No repeated words', html: '<div class="muted">No repeated words found</div>' };
  });
  add('Developer', 'chmod', 'Unix permissions (chmod)', 'Octal to rwx and back', [line('o', 'Octal mode', '755')], (v) => {
    const o = String(v.o).trim(); if (!/^[0-7]{3,4}$/.test(o)) return { text: 'Enter 3 or 4 octal digits, such as 644', html: '<div class="muted">Enter 3 or 4 octal digits, such as 644</div>' };
    const sym = (n) => (n & 4 ? 'r' : '-') + (n & 2 ? 'w' : '-') + (n & 1 ? 'x' : '-');
    const d = o.slice(-3).split('').map(Number);
    return kv([['Symbolic', d.map(sym).join('')], ['Owner', sym(d[0])], ['Group', sym(d[1])], ['Everyone', sym(d[2])], ['Command', 'chmod ' + o + ' file']]);
  });
  const HTTP = { 200: 'OK', 201: 'Created', 204: 'No Content', 301: 'Moved Permanently', 302: 'Found', 304: 'Not Modified', 400: 'Bad Request', 401: 'Unauthorized', 403: 'Forbidden', 404: 'Not Found', 405: 'Method Not Allowed', 408: 'Request Timeout', 409: 'Conflict', 410: 'Gone', 418: "I'm a teapot", 422: 'Unprocessable Content', 429: 'Too Many Requests', 500: 'Internal Server Error', 501: 'Not Implemented', 502: 'Bad Gateway', 503: 'Service Unavailable', 504: 'Gateway Timeout' };
  R.http = (q) => { q = String(q).trim().toLowerCase(); return Object.keys(HTTP).filter((k) => !q || k.startsWith(q) || HTTP[k].toLowerCase().includes(q)).map((k) => [k, HTTP[k]]); };
  add('Developer', 'http-status', 'HTTP status codes', 'Search by number or name', [line('q', 'Code or words', '40')], (v) => { const r = R.http(v.q); return r.length ? kv(r) : { text: 'No match', html: '<div class="muted">No match</div>' }; });
  add('Finance', 'rule-72', 'Rule of 72', 'Years to double your money at a given rate', [num('r', 'Annual return %', 6)], (v) => {
    if (!(v.r > 0)) return { text: 'Enter a rate above 0', html: '<div class="muted">Enter a rate above 0</div>' };
    return kv([['Rule of 72 estimate', fmt(72 / v.r, 1) + ' years'], ['Exact', fmt(Math.log(2) / Math.log(1 + v.r / 100), 2) + ' years']]);
  });
  R.payoff = (bal, rate, pay, extra) => { const r = rate / 1200; let m = 0, tot = 0, b = bal; const p = pay + extra; if (p <= b * r) return null; while (b > 0.005 && m < 1200) { const i = b * r; const x = Math.min(b + i, p); tot += i; b = b + i - x; m++; } return { months: m, interest: tot }; };
  add('Finance', 'loan-extra', 'Loan payoff with extra payments', 'How much time and interest extra payments save', [num('b', 'Balance', 10000), num('r', 'Annual rate %', 7), num('p', 'Monthly payment', 250), num('e', 'Extra per month', 50)], (v) => {
    const a = R.payoff(v.b, v.r, v.p, 0), b = R.payoff(v.b, v.r, v.p, v.e);
    if (!a || !b) return { text: 'The payment must be larger than the monthly interest', html: '<div class="muted">The payment must be larger than the monthly interest</div>' };
    const yr = (m) => Math.floor(m / 12) + ' y ' + (m % 12) + ' m';
    return kv([['Without extra', yr(a.months) + ' · interest ' + money(a.interest)], ['With extra', yr(b.months) + ' · interest ' + money(b.interest)], ['Time saved', yr(a.months - b.months)], ['Interest saved', money(a.interest - b.interest)]]);
  });
  R.timeDiff = (a, b) => { const p = (t) => { const m = /^(\d{1,2}):(\d{2})$/.exec(String(t).trim()); return m ? +m[1] * 60 + +m[2] : null; }; const x = p(a), y = p(b); if (x == null || y == null || x > 1439 || y > 1439) return null; let d = y - x; if (d < 0) d += 1440; return d; };
  add('Date and time', 'time-diff', 'Time between two clock times', 'Hours and minutes from one time to another (past midnight is handled)', [line('a', 'Start (hh:mm)', '09:15'), line('b', 'End (hh:mm)', '17:40')], (v) => {
    const d = R.timeDiff(v.a, v.b); if (d == null) return { text: 'Use 24-hour times like 08:30', html: '<div class="muted">Use 24-hour times like 08:30</div>' };
    return kv([['Duration', Math.floor(d / 60) + ' h ' + (d % 60) + ' min'], ['Decimal hours', fmt(d / 60, 2)], ['Minutes', d]]);
  });
  R.sleepTimes = (wake) => { const m = /^(\d{1,2}):(\d{2})$/.exec(String(wake).trim()); if (!m) return null; const w = +m[1] * 60 + +m[2]; return [6, 5, 4, 3].map((c) => { let t = w - c * 90 - 15; t = ((t % 1440) + 1440) % 1440; return [c + ' cycles (' + c * 1.5 + ' h)', U.pad(Math.floor(t / 60)) + ':' + U.pad(t % 60)]; }); };
  add('Health', 'sleep-cycles', 'Sleep cycle calculator', 'Bedtimes that let you wake between 90-minute cycles', [line('w', 'Wake-up time (hh:mm)', '07:00')], (v) => { const r = R.sleepTimes(v.w); return r ? kv([['Fall asleep by', '(allows 15 min to drift off)']].concat(r)) : { text: 'Use a time like 06:45', html: '<div class="muted">Use a time like 06:45</div>' }; });
  R.mix = (hex, to, p) => { const h = (x) => { x = x.replace('#', ''); if (x.length === 3) x = x.split('').map((c) => c + c).join(''); return [0, 2, 4].map((i) => parseInt(x.slice(i, i + 2), 16)); }; const a = h(hex), b = h(to); return '#' + a.map((c, i) => U.pad(Math.round(c + (b[i] - c) * p).toString(16))).join(''); };
  add('Design', 'tints-shades', 'Tints and shades', 'Nine lighter and darker steps of one color', [line('c', 'Color (hex)', '#2f5bea')], (v) => {
    if (!/^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.test(String(v.c).trim())) return { text: 'Enter a hex color like #2f5bea', html: '<div class="muted">Enter a hex color like #2f5bea</div>' };
    const c = (String(v.c).trim().startsWith('#') ? '' : '#') + String(v.c).trim(); const steps = [0.8, 0.6, 0.4, 0.2].map((p) => R.mix(c, '#ffffff', p)).concat([c], [0.2, 0.4, 0.6, 0.8].map((p) => R.mix(c, '#000000', p)));
    return { text: steps.join('\n'), html: '<div style="display:flex;flex-wrap:wrap;gap:8px">' + steps.map((s) => '<div style="text-align:center;font:12px var(--mono)"><div style="width:56px;height:40px;border-radius:6px;background:' + esc(s) + '"></div>' + esc(s) + '</div>').join('') + '</div>' };
  });
})();
