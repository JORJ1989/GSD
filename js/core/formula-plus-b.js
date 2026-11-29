/* Formula library, part B: text (including a full TEXT() number and date formatter), date and time, logical and information functions. */
(function () {
  'use strict';
  const F = K.formula, H = F.H, FN = F.FN, LAZY = F.LAZY;
  const { err, toNum, toStr, toBool, flat, isErr, mapArr } = H;
  const D = (cat, syn, fn) => { const n = syn.slice(0, syn.indexOf('(')).toUpperCase(); FN[n] = fn; F.META[n] = { cat, syn }; };
  const L = (cat, syn, fn) => { const n = syn.slice(0, syn.indexOf('(')).toUpperCase(); LAZY[n] = fn; F.META[n] = { cat, syn }; };
  const alias = (cat, syn, to) => { const n = syn.slice(0, syn.indexOf('(')).toUpperCase(); FN[n] = FN[to]; F.META[n] = { cat, syn }; };
  const num = toNum, opt = (x, d) => (x === undefined || x === '' ? d : toNum(x));
  const pad2 = (n) => (n < 10 ? '0' : '') + n;
  const group = (s) => s.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const fixed = (n, dec, commas) => { const a = Math.abs(n); let s = (Math.round(a * 10 ** Math.max(dec, 0) + 1e-9) / 10 ** Math.max(dec, 0)).toFixed(Math.max(dec, 0)); if (dec < 0) s = String(Math.round(a / 10 ** -dec) * 10 ** -dec); if (commas) { const p = s.split('.'); s = group(p[0]) + (p[1] ? '.' + p[1] : ''); } return (n < 0 && Number(s) !== 0 ? '-' : '') + s; };
  H.fixed = fixed;

  /* ---------- dates ---------- */
  const EPOCH = Date.UTC(1899, 11, 30);
  const toDate = (n) => new Date(EPOCH + Math.round(n * 86400000));
  const serial = (y, m, d) => (Date.UTC(y, m - 1, d) - EPOCH) / 86400000;
  const dparts = (n) => { const d = toDate(Math.floor(n)); return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate(), w: d.getUTCDay() }; };
  const isLeap = (y) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
  const dim = (y, m) => [31, isLeap(y) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1];
  H.date = { toDate, serial, dparts, isLeap, dim };
  const MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const DOW = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const parseDateText = (s) => {
    s = s.trim();
    let m = /^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T ](\d{1,2}):(\d{2})(?::(\d{2}))?)?$/.exec(s);
    if (m) return serial(+m[1], +m[2], +m[3]) + (m[4] ? (+m[4] * 3600 + +m[5] * 60 + +(m[6] || 0)) / 86400 : 0);
    m = /^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/.exec(s);
    if (m) { let y = +m[3]; if (y < 100) y += y < 30 ? 2000 : 1900; return serial(y, +m[1], +m[2]); }
    m = /^(\d{1,2})[ -]([A-Za-z]{3,9})[ -,]*(\d{2,4})$/.exec(s);
    if (m) { const mi = MON.findIndex((x) => x.slice(0, 3).toLowerCase() === m[2].slice(0, 3).toLowerCase()); if (mi >= 0) { let y = +m[3]; if (y < 100) y += y < 30 ? 2000 : 1900; return serial(y, mi + 1, +m[1]); } }
    m = /^([A-Za-z]{3,9})\.? (\d{1,2}),? (\d{4})$/.exec(s);
    if (m) { const mi = MON.findIndex((x) => x.slice(0, 3).toLowerCase() === m[1].slice(0, 3).toLowerCase()); if (mi >= 0) return serial(+m[3], mi + 1, +m[2]); }
    return null;
  };
  const parseTimeText = (s) => { const m = /^(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(AM|PM)?$/i.exec(s.trim()); if (!m) return null; let h = +m[1]; if (m[4]) { h = h % 12 + (m[4].toUpperCase() === 'PM' ? 12 : 0); } return (h * 3600 + +m[2] * 60 + +(m[3] || 0)) / 86400; };
  const dateArg = (v) => { if (typeof v === 'string' && v.trim() !== '' && isNaN(Number(v))) { const d = parseDateText(v); if (d === null) throw err('#VALUE!'); return d; } return num(v); };
  H.dateArg = dateArg;
  const T = 'Date & Time';
  D(T, 'DATEVALUE(date_text)', ([t]) => { const d = parseDateText(toStr(t)); if (d === null) throw err('#VALUE!'); return Math.floor(d); });
  D(T, 'TIMEVALUE(time_text)', ([t]) => { const s = toStr(t), d = parseTimeText(s); if (d !== null) return d; const dt = parseDateText(s); if (dt === null) throw err('#VALUE!'); return dt - Math.floor(dt); });
  D(T, 'TIME(hour, minute, second)', ([h, m, s]) => { const t = (Math.trunc(num(h)) * 3600 + Math.trunc(num(m)) * 60 + Math.trunc(num(s))) / 86400; if (t < 0) throw err('#NUM!'); return t - Math.floor(t); });
  D(T, 'HOUR(serial_number)', ([x]) => { const n = dateArg(x), f = n - Math.floor(n); return Math.floor(Math.round(f * 86400) / 3600) % 24; });
  D(T, 'MINUTE(serial_number)', ([x]) => { const n = dateArg(x), s = Math.round((n - Math.floor(n)) * 86400); return Math.floor(s / 60) % 60; });
  D(T, 'SECOND(serial_number)', ([x]) => { const n = dateArg(x), s = Math.round((n - Math.floor(n)) * 86400); return s % 60; });
  D(T, 'YEAR(serial_number)', ([x]) => dparts(dateArg(x)).y); D(T, 'MONTH(serial_number)', ([x]) => dparts(dateArg(x)).m); D(T, 'DAY(serial_number)', ([x]) => dparts(dateArg(x)).d);
  D(T, 'DAYS(end_date, start_date)', ([e, s]) => Math.floor(dateArg(e)) - Math.floor(dateArg(s)));
  const wd = (w, t) => { if (t === 1) return w + 1; if (t === 2) return (w + 6) % 7 + 1; if (t === 3) return (w + 6) % 7; if (t >= 11 && t <= 17) return (w - (t - 10) % 7 + 7) % 7 + 1; throw err('#NUM!'); };
  D(T, 'WEEKDAY(serial_number, [return_type])', ([x, t]) => wd(dparts(dateArg(x)).w, Math.trunc(opt(t, 1))));
  const isoWeek = (n) => { const d = toDate(Math.floor(n)); const day = (d.getUTCDay() + 6) % 7; d.setUTCDate(d.getUTCDate() - day + 3); const first = new Date(Date.UTC(d.getUTCFullYear(), 0, 4)); return 1 + Math.round(((d - first) / 86400000 - 3 + ((first.getUTCDay() + 6) % 7)) / 7); };
  D(T, 'ISOWEEKNUM(date)', ([x]) => isoWeek(dateArg(x)));
  D(T, 'WEEKNUM(serial_number, [return_type])', ([x, t]) => { const n = dateArg(x), rt = Math.trunc(opt(t, 1)); if (rt === 21) return isoWeek(n); const startDow = rt === 1 ? 0 : rt === 2 ? 1 : rt >= 11 && rt <= 17 ? (rt - 10) % 7 : -1; if (startDow < 0) throw err('#NUM!'); const p = dparts(n), jan1 = serial(p.y, 1, 1), j = dparts(jan1).w, off = (j - startDow + 7) % 7; return Math.floor((Math.floor(n) - jan1 + off) / 7) + 1; });
  const addMonths = (n, k) => { const p = dparts(n); let tot = p.y * 12 + (p.m - 1) + k; const y = Math.floor(tot / 12), m = tot % 12 + 1; return { y, m, d: Math.min(p.d, dim(y, m)) }; };
  D(T, 'EDATE(start_date, months)', ([s, m]) => { const r = addMonths(dateArg(s), Math.trunc(num(m))); return serial(r.y, r.m, r.d); });
  D(T, 'EOMONTH(start_date, months)', ([s, m]) => { const r = addMonths(dateArg(s), Math.trunc(num(m))); return serial(r.y, r.m, dim(r.y, r.m)); });
  const d360 = (a, b, euro) => { const p = dparts(a), q = dparts(b); let d1 = p.d, d2 = q.d; if (euro) { if (d1 === 31) d1 = 30; if (d2 === 31) d2 = 30; } else { const lastFeb = (x) => x.m === 2 && x.d === dim(x.y, 2); if (lastFeb(p) && lastFeb(q)) d2 = 30; if (lastFeb(p)) d1 = 30; if (d2 === 31 && d1 >= 30) d2 = 30; if (d1 === 31) d1 = 30; } return (q.y - p.y) * 360 + (q.m - p.m) * 30 + (d2 - d1); };
  D(T, 'DAYS360(start_date, end_date, [method])', ([a, b, m]) => d360(Math.floor(dateArg(a)), Math.floor(dateArg(b)), toBool(m === undefined ? false : m)));
  D(T, 'YEARFRAC(start_date, end_date, [basis])', ([a, b, bs]) => { let s = Math.floor(dateArg(a)), e = Math.floor(dateArg(b)); if (s > e) [s, e] = [e, s]; const basis = Math.trunc(opt(bs, 0)); switch (basis) { case 0: return d360(s, e, false) / 360; case 4: return d360(s, e, true) / 360; case 2: return (e - s) / 360; case 3: return (e - s) / 365; case 1: { const p = dparts(s), q = dparts(e); if (p.y === q.y) return (e - s) / (isLeap(p.y) ? 366 : 365); let tot = 0, yrs = 0; for (let y = p.y; y <= q.y; y++) { tot += isLeap(y) ? 366 : 365; yrs++; } return (e - s) / (tot / yrs); } default: throw err('#NUM!'); } });
  D(T, 'DATEDIF(start_date, end_date, unit)', ([a, b, u]) => { const s = Math.floor(dateArg(a)), e = Math.floor(dateArg(b)); if (s > e) throw err('#NUM!'); const p = dparts(s), q = dparts(e); let months = (q.y - p.y) * 12 + q.m - p.m - (q.d < p.d ? 1 : 0); switch (toStr(u).toUpperCase()) { case 'Y': return Math.floor(months / 12); case 'M': return months; case 'D': return e - s; case 'MD': { let m = q.m, y = q.y; let d = q.d - p.d; if (d < 0) { m--; if (m < 1) { m = 12; y--; } d += dim(y, m); } return d; } case 'YM': return ((months % 12) + 12) % 12; case 'YD': { let y = q.y; let ann = serial(y, p.m, Math.min(p.d, dim(y, p.m))); if (ann > e) { y--; ann = serial(y, p.m, Math.min(p.d, dim(y, p.m))); } return e - ann; } default: throw err('#NUM!'); } });
  const wkMask = (w) => { if (w === undefined || w === '') return [0, 0, 0, 0, 0, 1, 1]; if (typeof w === 'string' && /^[01]{7}$/.test(w)) return w.split('').map(Number); const t = Math.trunc(num(w)); const map = { 1: [5, 6], 2: [6, 0], 3: [0, 1], 4: [1, 2], 5: [2, 3], 6: [3, 4], 7: [4, 5], 11: [6], 12: [0], 13: [1], 14: [2], 15: [3], 16: [4], 17: [5] }; if (!map[t]) throw err('#NUM!'); const m = [0, 0, 0, 0, 0, 0, 0]; map[t].forEach((i) => { m[i] = 1; }); return m; };
  const holSet = (h) => new Set(h === undefined ? [] : flat([h]).filter((v) => v !== '' && v != null).map((v) => Math.floor(dateArg(v))));
  const isOff = (n, mask, hol) => mask[(dparts(n).w + 6) % 7] === 1 || hol.has(n);
  const netdays = (a, b, w, h) => { let s = Math.floor(dateArg(a)), e = Math.floor(dateArg(b)); const mask = wkMask(w), hol = holSet(h); const sign = s > e ? -1 : 1; if (sign < 0) [s, e] = [e, s]; if (e - s > 366000) throw err('#NUM!'); let c = 0; for (let d = s; d <= e; d++) if (!isOff(d, mask, hol)) c++; return sign * c; };
  D(T, 'NETWORKDAYS(start_date, end_date, [holidays])', ([a, b, h]) => netdays(a, b, undefined, h));
  D(T, 'NETWORKDAYS.INTL(start_date, end_date, [weekend], [holidays])', ([a, b, w, h]) => netdays(a, b, w, h));
  const workday = (a, n, w, h) => { let d = Math.floor(dateArg(a)), k = Math.trunc(num(n)); const mask = wkMask(w), hol = holSet(h); if (mask.every((x) => x === 1)) throw err('#VALUE!'); const step = k < 0 ? -1 : 1; k = Math.abs(k); let guard = 0; while (k > 0 && guard++ < 400000) { d += step; if (!isOff(d, mask, hol)) k--; } return d; };
  D(T, 'WORKDAY(start_date, days, [holidays])', ([a, n, h]) => workday(a, n, undefined, h));
  D(T, 'WORKDAY.INTL(start_date, days, [weekend], [holidays])', ([a, n, w, h]) => workday(a, n, w, h));
  D(T, 'TODAY()', FN.TODAY); D(T, 'NOW()', FN.NOW);
  D(T, 'DATE(year, month, day)', ([y, m, d]) => { let yy = Math.trunc(num(y)); const mm = Math.trunc(num(m)), dd = Math.trunc(num(d)); if (yy < 0 || yy > 9999) throw err('#NUM!'); if (yy < 1900) yy += 1900; return (Date.UTC(yy, mm - 1, dd) - EPOCH) / 86400000; });

  /* ---------- TEXT(): number and date formatting ---------- */
  const unq = (f) => f.replace(/"[^"]*"/g, '').replace(/\\./g, '').replace(/\[[^\]]*\]/g, (m) => (/^\[(h+|m+|s+)\]$/i.test(m) ? m : ''));
  const fmtDate = (n, f) => {
    const toks = f.match(/\[h+\]|\[m+\]|\[s+\]|yyyy|yy|mmmmm|mmmm|mmm|mm|m|dddd|ddd|dd|d|hh|h|ss|s|AM\/PM|am\/pm|A\/P|a\/p|\.0+|"[^"]*"|\\.|_.|\*.|./gi) || [];
    const p = dparts(n), secTot = Math.round((n - Math.floor(n)) * 86400), hh = Math.floor(secTot / 3600) % 24, mi = Math.floor(secTot / 60) % 60, ss = secTot % 60;
    const ampm = toks.some((t) => /^(AM\/PM|A\/P)$/i.test(t));
    const kind = toks.map((t) => t.toLowerCase());
    let out = '';
    toks.forEach((t, i) => {
      const k = t.toLowerCase();
      const prevH = (() => { for (let j = i - 1; j >= 0; j--) { if (/^(h|hh|\[h+\])$/.test(kind[j])) return true; if (/^(d|dd|ddd|dddd|m|mm|mmm|mmmm|yy|yyyy|s|ss)$/.test(kind[j])) return false; } return false; })();
      const nextS = (() => { for (let j = i + 1; j < toks.length; j++) { if (/^(s|ss|\[s+\])$/.test(kind[j])) return true; if (/^(h|hh|d|dd|ddd|dddd|m|mm|mmm|mmmm|yy|yyyy)$/.test(kind[j])) return false; } return false; })();
      const minute = (k === 'm' || k === 'mm') && (prevH || nextS);
      switch (true) {
        case k === 'yyyy': out += String(p.y).padStart(4, '0'); break;
        case k === 'yy': out += pad2(p.y % 100); break;
        case k === 'mmmmm': out += MON[p.m - 1][0]; break;
        case k === 'mmmm': out += MON[p.m - 1]; break;
        case k === 'mmm': out += MON[p.m - 1].slice(0, 3); break;
        case k === 'mm': out += minute ? pad2(mi) : pad2(p.m); break;
        case k === 'm': out += minute ? mi : p.m; break;
        case k === 'dddd': out += DOW[p.w]; break;
        case k === 'ddd': out += DOW[p.w].slice(0, 3); break;
        case k === 'dd': out += pad2(p.d); break;
        case k === 'd': out += p.d; break;
        case k === 'hh': out += pad2(ampm ? (hh % 12 || 12) : hh); break;
        case k === 'h': out += ampm ? (hh % 12 || 12) : hh; break;
        case k === 'ss': out += pad2(ss); break;
        case k === 's': out += ss; break;
        case k === 'am/pm': out += hh < 12 ? (t === 'am/pm' ? 'am' : 'AM') : (t === 'am/pm' ? 'pm' : 'PM'); break;
        case k === 'a/p': out += hh < 12 ? (t === 'a/p' ? 'a' : 'A') : (t === 'a/p' ? 'p' : 'P'); break;
        case /^\[h+\]$/.test(k): out += String(Math.floor(n * 24)).padStart(k.length - 2, '0'); break;
        case /^\[m+\]$/.test(k): out += String(Math.floor(n * 1440)).padStart(k.length - 2, '0'); break;
        case /^\[s+\]$/.test(k): out += String(Math.floor(n * 86400)).padStart(k.length - 2, '0'); break;
        case /^\.0+$/.test(k): out += '.' + String(Math.floor(((n * 86400) % 1) * 10 ** (k.length - 1) + 1e-6)).padStart(k.length - 1, '0'); break;
        case k[0] === '"': out += t.slice(1, -1); break;
        case k[0] === '\\' || k[0] === '_': out += k[0] === '_' ? ' ' : t[1]; break;
        case k[0] === '*': break;
        default: out += t;
      }
    });
    return out;
  };
  const fmtNumber = (v, f) => {
    /* scientific */
    const sci = /E([+-])(0+)/i.exec(f);
    let neg = v < 0; v = Math.abs(v);
    const tokens = []; // {lit:string} | {ph:'0'|'#'|'?'} | {dot:true} | {comma:true}
    let pct = 0;
    for (let i = 0; i < f.length; i++) {
      const c = f[i];
      if (c === '"') { const j = f.indexOf('"', i + 1); tokens.push({ lit: f.slice(i + 1, j < 0 ? f.length : j) }); i = j < 0 ? f.length : j; }
      else if (c === '\\') { tokens.push({ lit: f[i + 1] || '' }); i++; }
      else if (c === '_') { tokens.push({ lit: ' ' }); i++; }
      else if (c === '*') { i++; }
      else if (c === '[') { const j = f.indexOf(']', i); i = j < 0 ? f.length : j; }
      else if (c === '0' || c === '#' || c === '?') tokens.push({ ph: c });
      else if (c === '.') tokens.push({ dot: true });
      else if (c === ',') tokens.push({ comma: true });
      else if (c === '%') { pct++; tokens.push({ lit: '%' }); }
      else if ((c === 'E' || c === 'e') && sci && f.slice(i).startsWith(sci[0].slice(0, 0) + sci[0])) { tokens.push({ exp: sci[1], n: sci[2].length }); i += sci[0].length - 1; }
      else tokens.push({ lit: c });
    }
    v *= 100 ** pct;
    const firstPh = tokens.findIndex((t) => t.ph || t.dot), lastPh = (() => { for (let i = tokens.length - 1; i >= 0; i--) if (tokens[i].ph || tokens[i].dot) return i; return -1; })();
    if (firstPh < 0) { return (neg ? '-' : '') + tokens.map((t) => t.lit || '').join(''); }
    /* trailing commas scale by 1000 */
    let end = lastPh; let scale = 0; for (let i = end + 1; i < tokens.length && tokens[i].comma; i++) { scale++; }
    if (scale) { v /= 1000 ** scale; tokens.splice(end + 1, scale); }
    const dotAt = tokens.findIndex((t) => t.dot);
    const expAt = tokens.findIndex((t) => t.exp);
    const intTok = tokens.slice(firstPh, dotAt >= 0 ? dotAt : (expAt >= 0 ? expAt : lastPh + 1)).filter((t) => t.ph || t.comma);
    const decTok = dotAt >= 0 ? tokens.slice(dotAt + 1, expAt >= 0 ? expAt : lastPh + 1).filter((t) => t.ph) : [];
    const thousands = intTok.some((t) => t.comma);
    const intPh = intTok.filter((t) => t.ph);
    let exp = 0;
    if (expAt >= 0) { const intDigits = Math.max(1, intPh.length); if (v !== 0) exp = Math.floor(Math.log10(v)) - (intDigits - 1); v = v / 10 ** exp; }
    const dec = decTok.length;
    let s = (Math.round(v * 10 ** dec + 1e-9 * (v >= 1 ? 1 : 0)) / 10 ** dec).toFixed(dec);
    if (Number(s) === 0) neg = false;
    let [ip, dp = ''] = s.split('.');
    if (ip === '0' && !intPh.some((t) => t.ph === '0')) ip = '';
    const minInt = intPh.filter((t) => t.ph === '0').length;
    ip = ip.padStart(minInt, '0');
    const qs = intPh.filter((t) => t.ph === '?').length; if (qs && ip.length < intPh.length) ip = ip.padStart(Math.min(intPh.length, ip.length + qs), ' ');
    if (thousands) ip = ip.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    let decOut = '';
    for (let i = 0; i < dec; i++) { const ph = decTok[i].ph, ch = dp[i] || '0'; if (ph === '0') decOut += ch; else if (ph === '#') { if (dp.slice(i).replace(/0+$/, '') !== '') decOut += ch; } else { decOut += dp.slice(i).replace(/0+$/, '') !== '' ? ch : ' '; } }
    let body = ip + (dotAt >= 0 && (decOut.trim() !== '' || decTok.some((t) => t.ph === '0')) ? '.' + decOut : (dotAt >= 0 && decOut ? '.' + decOut : ''));
    if (dotAt >= 0 && decOut === '' ) body = ip + (decTok.length && decTok.every((t) => t.ph !== '0') ? '' : '');
    const expStr = expAt >= 0 ? 'E' + (tokens[expAt].exp === '-' ? (exp < 0 ? '-' : '') : (exp < 0 ? '-' : '+')) + String(Math.abs(exp)).padStart(tokens[expAt].n, '0') : '';
    const pre = tokens.slice(0, firstPh).map((t) => t.lit || '').join(''), post = tokens.slice(lastPh + 1).filter((t) => !t.exp).map((t) => t.lit || '').join('');
    return (neg ? '-' : '') + pre + body + expStr + post;
  };
  const fmtText = (v, fmt) => {
    if (fmt === '' ) return '';
    const secs = [];
    { let cur = '', q = false; for (const c of fmt) { if (c === '"') q = !q; if (c === ';' && !q) { secs.push(cur); cur = ''; } else cur += c; } secs.push(cur); }
    if (typeof v === 'string') { const sec = secs[3] !== undefined ? secs[3] : null; return sec === null ? v : sec.replace(/"([^"]*)"|@|\\(.)/g, (m, q, e) => (m === '@' ? v : q !== undefined ? q : e)); }
    let sec = secs[0], x = v;
    const cond = /^\[([<>=]+)(-?[\d.]+)\]/.exec(secs[0]);
    if (secs.length > 1) { if (v < 0) { sec = secs[1]; x = Math.abs(v); } else if (v === 0 && secs[2] !== undefined) sec = secs[2]; if (cond) { /* conditional sections are rare: treat as plain */ sec = secs[0]; } }
    sec = sec.replace(/\[(?:Black|Blue|Cyan|Green|Magenta|Red|White|Yellow|Color\d+)\]/gi, '').replace(/^\[[<>=]+-?[\d.]+\]/, '');
    if (/^\s*general\s*$/i.test(sec)) return F.format(x);
    if (/^General/i.test(sec)) return F.format(x) + sec.slice(7).replace(/"/g, '');
    const un = unq(sec);
    if (/[ymdhs]/i.test(un.replace(/E[+-]/gi, ''))) return fmtDate(x, sec);
    return fmtNumber(secs.length > 1 && v < 0 ? x : v, sec);
  };
  H.fmtText = fmtText;
  const X = 'Text';
  D(X, 'TEXT(value, format_text)', ([v, f]) => { if (isErr(v)) throw v; const val = typeof v === 'string' && v !== '' && !isNaN(Number(v)) ? Number(v) : v; return fmtText(typeof val === 'boolean' ? (val ? 'TRUE' : 'FALSE') : val === '' || val == null ? '' : val, toStr(f)); });

  /* ---------- text functions ---------- */
  D(X, 'ASC(text)', ([t]) => toStr(t)); D(X, 'JIS(text)', ([t]) => toStr(t));
  D(X, 'CHAR(number)', ([n]) => { const c = Math.trunc(num(n)); if (c < 1 || c > 255) throw err('#VALUE!'); return String.fromCharCode(c); });
  D(X, 'CLEAN(text)', ([t]) => toStr(t).replace(/[\u0000-\u001f]/g, ''));
  D(X, 'CODE(text)', ([t]) => { const s = toStr(t); if (!s) throw err('#VALUE!'); return s.charCodeAt(0); });
  D(X, 'UNICODE(text)', ([t]) => { const s = toStr(t); if (!s) throw err('#VALUE!'); return s.codePointAt(0); });
  D(X, 'UNICHAR(number)', ([n]) => { const c = Math.trunc(num(n)); if (c < 1 || c > 0x10ffff || (c >= 0xd800 && c < 0xe000)) throw err('#VALUE!'); return String.fromCodePoint(c); });
  D(X, 'DOLLAR(number, [decimals])', ([n, d]) => { const v = num(n), s = fixed(Math.abs(v), Math.trunc(opt(d, 2)), true); return v < 0 && Number(s.replace(/,/g, '')) !== 0 ? '($' + s + ')' : '$' + s; });
  D(X, 'FIXED(number, [decimals], [no_commas])', ([n, d, nc]) => fixed(num(n), Math.trunc(opt(d, 2)), !(nc !== undefined && toBool(nc))));
  D(X, 'EXACT(text1, text2)', ([a, b]) => toStr(a) === toStr(b));
  D(X, 'LEN(text)', ([t]) => toStr(t).length); alias(X, 'LENB(text)', 'LEN');
  D(X, 'LEFT(text, [num_chars])', ([t, n]) => { const k = opt(n, 1); if (k < 0) throw err('#VALUE!'); return toStr(t).slice(0, Math.trunc(k)); }); alias(X, 'LEFTB(text, [num_bytes])', 'LEFT');
  D(X, 'RIGHT(text, [num_chars])', ([t, n]) => { const s = toStr(t), k = Math.trunc(opt(n, 1)); if (k < 0) throw err('#VALUE!'); return k ? s.slice(-k) : ''; }); alias(X, 'RIGHTB(text, [num_bytes])', 'RIGHT');
  D(X, 'MID(text, start_num, num_chars)', ([t, s, n]) => { const st = Math.trunc(num(s)), k = Math.trunc(num(n)); if (st < 1 || k < 0) throw err('#VALUE!'); return toStr(t).substr(st - 1, k); }); alias(X, 'MIDB(text, start_num, num_bytes)', 'MID');
  D(X, 'LOWER(text)', ([t]) => toStr(t).toLowerCase()); D(X, 'UPPER(text)', ([t]) => toStr(t).toUpperCase());
  D(X, 'PROPER(text)', ([t]) => toStr(t).toLowerCase().replace(/(^|[^a-zÀ-ɏ])([a-zÀ-ɏ])/g, (m, a, b) => a + b.toUpperCase()));
  D(X, 'TRIM(text)', ([t]) => toStr(t).replace(/^ +| +$/g, '').replace(/ {2,}/g, ' '));
  D(X, 'REPT(text, number_times)', ([t, n]) => { const k = Math.trunc(num(n)); if (k < 0) throw err('#VALUE!'); if (toStr(t).length * k > 32767) throw err('#VALUE!'); return toStr(t).repeat(k); });
  D(X, 'REPLACE(old_text, start_num, num_chars, new_text)', ([o, s, n, t]) => { const a = toStr(o), st = Math.trunc(num(s)), k = Math.trunc(num(n)); if (st < 1 || k < 0) throw err('#VALUE!'); return a.slice(0, st - 1) + toStr(t) + a.slice(st - 1 + k); }); alias(X, 'REPLACEB(old_text, start_num, num_bytes, new_text)', 'REPLACE');
  D(X, 'FIND(find_text, within_text, [start_num])', ([f, w, s]) => { const st = Math.trunc(opt(s, 1)); if (st < 1) throw err('#VALUE!'); const i = toStr(w).indexOf(toStr(f), st - 1); if (i < 0) throw err('#VALUE!'); return i + 1; }); alias(X, 'FINDB(find_text, within_text, [start_num])', 'FIND');
  const wildRx = (p) => new RegExp(p.replace(/~([*?~])/g, '\u0001$1\u0002').replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '[^]*').replace(/\?/g, '[^]').replace(/\u0001(.)\u0002/g, (m, c) => '\\' + c), 'i');
  H.wildRx = wildRx;
  D(X, 'SEARCH(find_text, within_text, [start_num])', ([f, w, s]) => { const st = Math.trunc(opt(s, 1)); const txt = toStr(w); if (st < 1 || st > txt.length + 1) throw err('#VALUE!'); const m = wildRx(toStr(f)).exec(txt.slice(st - 1)); if (!m) throw err('#VALUE!'); return m.index + st; }); alias(X, 'SEARCHB(find_text, within_text, [start_num])', 'SEARCH');
  D(X, 'SUBSTITUTE(text, old_text, new_text, [instance_num])', ([t, a, b, n]) => { const s = toStr(t), o = toStr(a), r = toStr(b); if (o === '') return s; if (n === undefined) return s.split(o).join(r); const k = Math.trunc(num(n)); if (k < 1) throw err('#VALUE!'); let idx = -1, c = 0, from = 0; while (c < k) { idx = s.indexOf(o, from); if (idx < 0) return s; c++; from = idx + o.length; } return s.slice(0, idx) + r + s.slice(idx + o.length); });
  D(X, 'T(value)', ([v]) => (typeof v === 'string' ? v : ''));
  const parseNum = (s, dec, grp) => { let t = s.replace(/\s/g, ''); if (grp) t = t.split(grp).join(''); if (dec && dec !== '.') t = t.split(dec).join('.'); let pct = 0; while (t.endsWith('%')) { pct++; t = t.slice(0, -1); } if (t === '') return 0; if (!/^[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/i.test(t)) return NaN; return parseFloat(t) / 100 ** pct; };
  D(X, 'NUMBERVALUE(text, [decimal_separator], [group_separator])', ([t, d, g]) => { const n = parseNum(toStr(t), d === undefined ? '.' : toStr(d), g === undefined ? ',' : toStr(g)); if (isNaN(n)) throw err('#VALUE!'); return n; });
  D(X, 'VALUE(text)', ([t]) => { if (typeof t === 'number') return t; const s = toStr(t).trim(); let neg = false, u = s; if (/^\(.*\)$/.test(u)) { neg = true; u = u.slice(1, -1); } u = u.replace(/^[-+]?\$|^\$/, (m) => (m[0] === '-' ? '-' : '')).replace(/,/g, ''); const n = parseNum(u, '.', ''); if (!isNaN(n) && u !== '') return neg ? -n : n; if (s === '') return 0; const d = parseDateText(s); if (d !== null) return d; const tm = parseTimeText(s); if (tm !== null) return tm; throw err('#VALUE!'); });
  D(X, 'VALUETOTEXT(value, [format])', ([v, f]) => (typeof v === 'string' && opt(f, 0) === 1 ? '"' + v + '"' : toStr(v)));
  D(X, 'ARRAYTOTEXT(array, [format])', ([a]) => flat([a]).map(toStr).join(', '));
  const af = (v) => v === undefined || v === '' ? undefined : v;
  const splitOn = (s, delims, ci) => { const ds = flat([delims]).map(toStr).filter((x) => x !== ''); if (!ds.length) return [s]; const rx = new RegExp(ds.map((d) => d.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|'), ci ? 'gi' : 'g'); return s.split(rx); };
  D(X, 'TEXTSPLIT(text, col_delimiter, [row_delimiter], [ignore_empty], [match_mode], [pad_with])', ([t, c, r, ig, mm, pw]) => { const s = toStr(t), ci = opt(mm, 0) === 1, ign = ig !== undefined && toBool(ig); const rows = af(r) !== undefined ? splitOn(s, r, ci) : [s]; let out = rows.map((rw) => { let cols = af(c) !== undefined ? splitOn(rw, c, ci) : [rw]; if (ign) cols = cols.filter((x) => x !== ''); return cols; }); if (ign) out = out.filter((x) => x.length); const w = Math.max(...out.map((x) => x.length)); return out.map((x) => x.concat(Array(w - x.length).fill(pw === undefined ? err('#N/A') : pw))); });
  const tfind = (s, delim, inst, ci, fromEnd) => { const d = toStr(delim); const hay = ci ? s.toLowerCase() : s, nd = ci ? d.toLowerCase() : d; const pos = []; if (nd === '') return null; let i = 0; while ((i = hay.indexOf(nd, i)) >= 0) { pos.push(i); i += nd.length; } if (!pos.length) return null; const k = Math.abs(inst); if (k === 0 || k > pos.length) return null; const at = inst > 0 ? pos[k - 1] : pos[pos.length - k]; return { at, len: nd.length }; };
  D(X, 'TEXTBEFORE(text, delimiter, [instance_num], [match_mode], [match_end], [if_not_found])', ([t, d, n, mm, me, nf]) => { const s = toStr(t), inst = Math.trunc(opt(n, 1)); if (inst === 0) throw err('#VALUE!'); if (toStr(d) === '') return inst > 0 ? '' : s; const f = tfind(s, d, inst, opt(mm, 0) === 1); if (!f) { if (me !== undefined && opt(me, 0) === 1) return s; if (nf !== undefined) return nf; throw err('#N/A'); } return s.slice(0, f.at); });
  D(X, 'TEXTAFTER(text, delimiter, [instance_num], [match_mode], [match_end], [if_not_found])', ([t, d, n, mm, me, nf]) => { const s = toStr(t), inst = Math.trunc(opt(n, 1)); if (inst === 0) throw err('#VALUE!'); if (toStr(d) === '') return inst > 0 ? s : ''; const f = tfind(s, d, inst, opt(mm, 0) === 1); if (!f) { if (me !== undefined && opt(me, 0) === 1) return ''; if (nf !== undefined) return nf; throw err('#N/A'); } return s.slice(f.at + f.len); });
  const rx = (p, ci) => { try { return new RegExp(toStr(p), ci ? 'i' : ''); } catch (e) { throw err('#VALUE!'); } };
  D(X, 'REGEXTEST(text, pattern, [case_sensitivity])', ([t, p, c]) => rx(p, opt(c, 0) === 1).test(toStr(t)));
  D(X, 'REGEXEXTRACT(text, pattern, [return_mode], [case_sensitivity])', ([t, p, m, c]) => { const mode = opt(m, 0), s = toStr(t); if (mode === 1) { const all = s.match(new RegExp(toStr(p), 'g' + (opt(c, 0) === 1 ? 'i' : ''))); if (!all) throw err('#N/A'); return all.map((x) => [x]); } const r = rx(p, opt(c, 0) === 1).exec(s); if (!r) throw err('#N/A'); if (mode === 2) return [r.slice(1).map((x) => (x === undefined ? '' : x))]; return r[0]; });
  D(X, 'REGEXREPLACE(text, pattern, replacement, [occurrence], [case_sensitivity])', ([t, p, r, o, c]) => { const flags = (opt(o, 0) === 0 ? 'g' : '') + (opt(c, 0) === 1 ? 'i' : ''); let re; try { re = new RegExp(toStr(p), flags); } catch (e) { throw err('#VALUE!'); } const occ = opt(o, 0); if (occ > 0) { let n = 0; return toStr(t).replace(new RegExp(toStr(p), 'g' + (opt(c, 0) === 1 ? 'i' : '')), (m) => (++n === occ ? toStr(r) : m)); } return toStr(t).replace(re, toStr(r)); });
  D(X, 'CONCAT(text1, [text2], ...)', FN.CONCAT); D(X, 'CONCATENATE(text1, [text2], ...)', FN.CONCATENATE);
  D(X, 'TEXTJOIN(delimiter, ignore_empty, text1, ...)', FN.TEXTJOIN);
  D(X, 'BAHTTEXT(number)', ([n]) => '฿' + fixed(num(n), 2, true));
  D(X, 'PHONETIC(reference)', ([t]) => toStr(t));

  /* ---------- logical ---------- */
  const LG = 'Logical';
  D(LG, 'TRUE()', () => true); D(LG, 'FALSE()', () => false);
  D(LG, 'XOR(logical1, [logical2], ...)', (a) => flat(a).filter((v) => toBool(v)).length % 2 === 1);
  D(LG, 'AND(logical1, [logical2], ...)', FN.AND); D(LG, 'OR(logical1, [logical2], ...)', FN.OR); D(LG, 'NOT(logical)', FN.NOT);
  F.META.IF = { cat: LG, syn: 'IF(logical_test, [value_if_true], [value_if_false])' }; F.META.IFERROR = { cat: LG, syn: 'IFERROR(value, value_if_error)' };
  const catchErr = (f, ev, node) => { try { return { v: ev(node) }; } catch (e) { if (isErr(e)) return { e }; throw e; } };
  L(LG, 'IFNA(value, value_if_na)', (a, ev) => { const r = catchErr(null, ev, a[0]); if (r.e) { if (r.e.code === '#N/A') return ev(a[1]); throw r.e; } return r.v; });
  L(LG, 'IFS(logical_test1, value_if_true1, ...)', (a, ev) => { for (let i = 0; i + 1 < a.length; i += 2) if (toBool(ev(a[i]))) return ev(a[i + 1]); throw err('#N/A'); });
  L(LG, 'SWITCH(expression, value1, result1, ..., [default])', (a, ev) => { const x = ev(a[0]); const eq = (p, q) => (typeof p === 'number' && typeof q === 'number' ? p === q : toStr(p).toLowerCase() === toStr(q).toLowerCase()); let i = 1; for (; i + 1 < a.length; i += 2) if (eq(x, ev(a[i]))) return ev(a[i + 1]); if (i < a.length) return ev(a[i]); throw err('#N/A'); });
  L(LG, 'CHOOSE(index_num, value1, [value2], ...)', (a, ev) => { const i = Math.trunc(num(ev(a[0]))); if (i < 1 || i >= a.length) throw err('#VALUE!'); return ev(a[i]); });

  /* ---------- information ---------- */
  const I = 'Information';
  L(I, 'ISERR(value)', (a, ev) => { const r = catchErr(null, ev, a[0]); return !!r.e && r.e.code !== '#N/A'; });
  L(I, 'ISNA(value)', (a, ev) => { const r = catchErr(null, ev, a[0]); return !!r.e && r.e.code === '#N/A'; });
  L(I, 'ISERROR(value)', (a, ev) => !!catchErr(null, ev, a[0]).e);
  L(I, 'ERROR.TYPE(error_val)', (a, ev) => { const r = catchErr(null, ev, a[0]); if (!r.e) throw err('#N/A'); const m = { '#NULL!': 1, '#DIV/0!': 2, '#VALUE!': 3, '#REF!': 4, '#NAME?': 5, '#NUM!': 6, '#N/A': 7 }; if (!m[r.e.code]) throw err('#N/A'); return m[r.e.code]; });
  D(I, 'NA()', () => { throw err('#N/A'); });
  D(I, 'ISNUMBER(value)', ([x]) => typeof x === 'number'); D(I, 'ISBLANK(value)', ([x]) => x === '' || x == null); D(I, 'ISTEXT(value)', ([x]) => typeof x === 'string' && x !== '');
  D(I, 'ISNONTEXT(value)', ([x]) => !(typeof x === 'string' && x !== '')); D(I, 'ISLOGICAL(value)', ([x]) => typeof x === 'boolean');
  D(I, 'ISEVEN(number)', ([x]) => Math.trunc(Math.abs(num(x))) % 2 === 0); D(I, 'ISODD(number)', ([x]) => Math.trunc(Math.abs(num(x))) % 2 === 1);
  D(I, 'TYPE(value)', ([x]) => (typeof x === 'number' ? 1 : typeof x === 'boolean' ? 4 : Array.isArray(x) ? 64 : isErr(x) ? 16 : 2));
  D(I, 'SHEET([value])', () => 1); D(I, 'SHEETS([reference])', () => 1);
  L(I, 'ISREF(value)', (a) => !!a[0] && (a[0].k === 'ref' || a[0].k === 'range'));
  L(I, 'ISFORMULA(reference)', (a, ev, c) => { if (!a[0] || a[0].k !== 'ref') throw err('#VALUE!'); const raw = (a[0].sh === undefined ? c : c.on(a[0].sh)).cells[a[0].v.replace(/\$/g, '').toUpperCase()]; return typeof raw === 'string' && raw[0] === '='; });
  L(I, 'FORMULATEXT(reference)', (a, ev, c) => { if (!a[0] || a[0].k !== 'ref') throw err('#VALUE!'); const raw = (a[0].sh === undefined ? c : c.on(a[0].sh)).cells[a[0].v.replace(/\$/g, '').toUpperCase()]; if (typeof raw !== 'string' || raw[0] !== '=') throw err('#N/A'); return raw; });
  L(I, 'ROW([reference])', (a, ev, c) => { if (!a.length || a[0].k === 'miss') { const p = F.parseAddr(c.cur()); return p.r + 1; } if (a[0].k === 'ref') return F.parseAddr(a[0].v).r + 1; if (a[0].k === 'range') { const p = F.parseAddr(a[0].a), q = F.parseAddr(a[0].b); const r0 = Math.min(p.r, q.r), r1 = Math.max(p.r, q.r); return Array.from({ length: r1 - r0 + 1 }, (_, i) => [r0 + i + 1]); } throw err('#VALUE!'); });
  L(I, 'COLUMN([reference])', (a, ev, c) => { if (!a.length || a[0].k === 'miss') return F.parseAddr(c.cur()).c + 1; if (a[0].k === 'ref') return F.parseAddr(a[0].v).c + 1; if (a[0].k === 'range') { const p = F.parseAddr(a[0].a), q = F.parseAddr(a[0].b); const c0 = Math.min(p.c, q.c), c1 = Math.max(p.c, q.c); return [Array.from({ length: c1 - c0 + 1 }, (_, i) => c0 + i + 1)]; } throw err('#VALUE!'); });
  L(I, 'ROWS(array)', (a, ev) => { const v = ev(a[0]); return Array.isArray(v) ? v.length : 1; });
  L(I, 'COLUMNS(array)', (a, ev) => { const v = ev(a[0]); return Array.isArray(v) ? v[0].length : 1; });
  F.refreshFunctions();
})();
