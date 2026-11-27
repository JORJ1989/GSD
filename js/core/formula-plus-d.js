/* Formula library, part D: financial and engineering functions. */
(function () {
  'use strict';
  const F = K.formula, H = F.H, FN = F.FN;
  const { err, toNum: num, toStr, toBool, flat } = H;
  const D = (cat, syn, fn) => { const n = syn.slice(0, syn.indexOf('(')).toUpperCase(); FN[n] = fn; F.META[n] = { cat, syn }; };
  const o = (x, d) => (x === undefined || x === '' ? d : num(x));
  const Fi = 'Financial', En = 'Engineering';
  const chk = (v) => { if (!isFinite(v)) throw err('#NUM!'); return v; };
  /* annuity core: pv*(1+r)^n + pmt*(1+r*t)*((1+r)^n-1)/r + fv = 0 */
  const fvf = (r, n, pmt, pv, t) => (r === 0 ? -(pv + pmt * n) : -(pv * (1 + r) ** n + pmt * (1 + r * t) * ((1 + r) ** n - 1) / r));
  const pmtf = (r, n, pv, fv, t) => (r === 0 ? -(pv + fv) / n : -(fv + pv * (1 + r) ** n) * r / ((1 + r * t) * ((1 + r) ** n - 1)));
  D(Fi, 'FV(rate, nper, pmt, [pv], [type])', ([r, n, p, pv, t]) => chk(fvf(num(r), num(n), num(p), o(pv, 0), o(t, 0) ? 1 : 0)));
  D(Fi, 'PV(rate, nper, pmt, [fv], [type])', ([r, n, p, fv, t]) => { r = num(r); n = num(n); p = num(p); const f = o(fv, 0), ty = o(t, 0) ? 1 : 0; return chk(r === 0 ? -(f + p * n) : -(f + p * (1 + r * ty) * ((1 + r) ** n - 1) / r) / (1 + r) ** n); });
  D(Fi, 'PMT(rate, nper, pv, [fv], [type])', ([r, n, pv, fv, t]) => chk(pmtf(num(r), num(n), num(pv), o(fv, 0), o(t, 0) ? 1 : 0)));
  D(Fi, 'NPER(rate, pmt, pv, [fv], [type])', ([r, p, pv, fv, t]) => { r = num(r); p = num(p); pv = num(pv); const f = o(fv, 0), ty = o(t, 0) ? 1 : 0; if (r === 0) { if (p === 0) throw err('#NUM!'); return -(pv + f) / p; } const k = p * (1 + r * ty) / r; return chk(Math.log((k - f) / (pv + k)) / Math.log(1 + r)); });
  /* clean implementation (replaces the experimental helpers above) */
  const ipp = (r, per, n, pv, fv, t) => {
    const pm = pmtf(r, n, pv, fv, t); let b = pv, interest = 0;
    for (let i = 1; i <= per; i++) {
      if (t) { if (i === 1) { interest = 0; b += pm; } else { interest = b * r; b = b + interest + pm; } }
      else { interest = b * r; b = b + interest + pm; }
    }
    return { pm, interest: -interest };
  };
  const split = (r, per, n, pv, fv, t) => { const { pm, interest } = ipp(r, per, n, pv, fv, t); return { ipmt: interest, ppmt: pm - interest }; };
  const chkPer = (per, n) => { if (per < 1 || per > n) throw err('#NUM!'); };
  D(Fi, 'IPMT(rate, per, nper, pv, [fv], [type])', ([r, p, n, pv, fv, t]) => { r = num(r); p = Math.trunc(num(p)); n = num(n); chkPer(p, n); return chk(split(r, p, n, num(pv), o(fv, 0), o(t, 0) ? 1 : 0).ipmt); });
  D(Fi, 'PPMT(rate, per, nper, pv, [fv], [type])', ([r, p, n, pv, fv, t]) => { r = num(r); p = Math.trunc(num(p)); n = num(n); chkPer(p, n); return chk(split(r, p, n, num(pv), o(fv, 0), o(t, 0) ? 1 : 0).ppmt); });
  const cum = (key) => ([r, n, pv, s, e, t]) => { r = num(r); n = num(n); pv = num(pv); s = Math.trunc(num(s)); e = Math.trunc(num(e)); if (r <= 0 || n <= 0 || pv <= 0 || s < 1 || e < s || e > n) throw err('#NUM!'); const ty = num(t) ? 1 : 0; let tot = 0; for (let i = s; i <= e; i++) tot += split(r, i, n, pv, 0, ty)[key]; return tot; };
  D(Fi, 'CUMIPMT(rate, nper, pv, start_period, end_period, type)', cum('ipmt'));
  D(Fi, 'CUMPRINC(rate, nper, pv, start_period, end_period, type)', cum('ppmt'));
  D(Fi, 'ISPMT(rate, per, nper, pv)', ([r, p, n, pv]) => { r = num(r); p = num(p); n = num(n); pv = num(pv); return -pv * r * (1 - p / n) * 1; });
  const solve = (f, g0) => { let x = g0; for (let i = 0; i < 100; i++) { const y = f(x), h = 1e-7 * Math.max(1, Math.abs(x)), d = (f(x + h) - y) / h; if (!isFinite(d) || d === 0) break; const nx = x - y / d; if (Math.abs(nx - x) < 1e-12) return nx; x = nx; } if (Math.abs(f(x)) < 1e-7) return x; /* bisection fallback */ let lo = -0.9999, hi = 10, flo = f(lo), fhi = f(hi); if (flo * fhi > 0) throw err('#NUM!'); for (let i = 0; i < 300; i++) { const m = (lo + hi) / 2, fm = f(m); if (flo * fm <= 0) { hi = m; fhi = fm; } else { lo = m; flo = fm; } } return (lo + hi) / 2; };
  D(Fi, 'RATE(nper, pmt, pv, [fv], [type], [guess])', ([n, p, pv, fv, t, g]) => { n = num(n); p = num(p); pv = num(pv); const f = o(fv, 0), ty = o(t, 0) ? 1 : 0; return chk(solve((r) => (r === 0 ? pv + p * n + f : pv * (1 + r) ** n + p * (1 + r * ty) * ((1 + r) ** n - 1) / r + f), o(g, 0.1))); });
  const nums = (a) => flat(a).filter((x) => typeof x === 'number');
  D(Fi, 'NPV(rate, value1, ...)', ([r, ...v]) => { r = num(r); return nums(v).reduce((s, x, i) => s + x / (1 + r) ** (i + 1), 0); });
  const irr = (vals, g) => { if (!vals.some((x) => x > 0) || !vals.some((x) => x < 0)) throw err('#NUM!'); return solve((r) => vals.reduce((s, x, i) => s + x / (1 + r) ** i, 0), g); };
  D(Fi, 'IRR(values, [guess])', ([v, g]) => chk(irr(nums([v]), o(g, 0.1))));
  D(Fi, 'MIRR(values, finance_rate, reinvest_rate)', ([v, fr, rr]) => { const x = nums([v]), n = x.length; fr = num(fr); rr = num(rr); const pos = x.reduce((s, c, i) => s + (c > 0 ? c * (1 + rr) ** (n - 1 - i) : 0), 0), neg = x.reduce((s, c, i) => s + (c < 0 ? c / (1 + fr) ** i : 0), 0); if (!pos || !neg) throw err('#DIV/0!'); return (pos / -neg) ** (1 / (n - 1)) - 1; });
  const pairsXD = (v, d) => { const a = nums([v]), b = flat([d]).map((x) => { if (typeof x === 'number') return x; const t = F.FN.DATEVALUE ? F.FN.DATEVALUE([x]) : NaN; return t; }); if (a.length !== b.length) throw err('#NUM!'); return { a, b: b.map(Math.floor) }; };
  D(Fi, 'XNPV(rate, values, dates)', ([r, v, d]) => { r = num(r); const { a, b } = pairsXD(v, d); return a.reduce((s, x, i) => s + x / (1 + r) ** ((b[i] - b[0]) / 365), 0); });
  D(Fi, 'XIRR(values, dates, [guess])', ([v, d, g]) => { const { a, b } = pairsXD(v, d); if (!a.some((x) => x > 0) || !a.some((x) => x < 0)) throw err('#NUM!'); return chk(solve((r) => a.reduce((s, x, i) => s + x / (1 + r) ** ((b[i] - b[0]) / 365), 0), o(g, 0.1))); });
  D(Fi, 'EFFECT(nominal_rate, npery)', ([r, n]) => { n = Math.trunc(num(n)); r = num(r); if (r <= 0 || n < 1) throw err('#NUM!'); return (1 + r / n) ** n - 1; });
  D(Fi, 'NOMINAL(effect_rate, npery)', ([r, n]) => { n = Math.trunc(num(n)); r = num(r); if (r <= 0 || n < 1) throw err('#NUM!'); return n * ((1 + r) ** (1 / n) - 1); });
  D(Fi, 'RRI(nper, pv, fv)', ([n, pv, fv]) => { n = num(n); if (n <= 0) throw err('#NUM!'); return chk((num(fv) / num(pv)) ** (1 / n) - 1); });
  D(Fi, 'PDURATION(rate, pv, fv)', ([r, pv, fv]) => { r = num(r); if (r <= 0 || num(pv) <= 0 || num(fv) <= 0) throw err('#NUM!'); return Math.log(num(fv) / num(pv)) / Math.log(1 + r); });
  D(Fi, 'FVSCHEDULE(principal, schedule)', ([p, s]) => flat([s]).reduce((a, r) => a * (1 + num(r)), num(p)));
  D(Fi, 'SLN(cost, salvage, life)', ([c, s, l]) => { if (num(l) === 0) throw err('#DIV/0!'); return (num(c) - num(s)) / num(l); });
  D(Fi, 'SYD(cost, salvage, life, per)', ([c, s, l, p]) => { l = num(l); p = num(p); if (l <= 0 || p < 1 || p > l) throw err('#NUM!'); return (num(c) - num(s)) * (l - p + 1) * 2 / (l * (l + 1)); });
  D(Fi, 'DB(cost, salvage, life, period, [month])', ([c, s, l, p, m]) => { c = num(c); s = num(s); l = num(l); p = Math.trunc(num(p)); m = o(m, 12); if (c <= 0 || l <= 0 || p < 1 || m < 1 || m > 12 || p > l + (m < 12 ? 1 : 0)) throw err('#NUM!'); const rate = Math.round((1 - (s / c) ** (1 / l)) * 1000) / 1000; let tot = c * rate * m / 12, dep = tot; for (let i = 2; i <= p; i++) { dep = i === l + 1 ? (c - tot) * rate * (12 - m) / 12 : (c - tot) * rate; tot += dep; } return dep; });
  D(Fi, 'DDB(cost, salvage, life, period, [factor])', ([c, s, l, p, f]) => { c = num(c); s = num(s); l = num(l); p = num(p); f = o(f, 2); if (c < 0 || s < 0 || l <= 0 || p < 1 || p > l || f <= 0) throw err('#NUM!'); let book = c, dep = 0; for (let i = 1; i <= p; i++) { dep = Math.min(book * f / l, Math.max(0, book - s)); book -= dep; } return dep; });
  D(Fi, 'VDB(cost, salvage, life, start_period, end_period, [factor], [no_switch])', ([c, s, l, a, b, f, ns]) => { c = num(c); s = num(s); l = num(l); a = num(a); b = num(b); f = o(f, 2); const noSw = ns !== undefined && toBool(ns); if (c < 0 || s < 0 || l <= 0 || a < 0 || b < a || b > l) throw err('#NUM!'); let book = c, tot = 0; for (let i = 0; i < Math.ceil(b); i++) { let dd = Math.min(book * f / l, Math.max(0, book - s)); if (!noSw) { const sl = (book - s) / (l - i); if (sl > dd) dd = Math.min(sl, Math.max(0, book - s)); } const lo = Math.max(a, i), hi = Math.min(b, i + 1); if (hi > lo) tot += dd * (hi - lo); book -= dd; } return tot; });
  D(Fi, 'DOLLARDE(fractional_dollar, fraction)', ([d, f]) => { f = Math.trunc(num(f)); d = num(d); if (f < 0) throw err('#NUM!'); if (f === 0) throw err('#DIV/0!'); const w = Math.trunc(d), fr = Math.abs(d - w) * 10 ** Math.ceil(Math.log10(f)); return w + Math.sign(d || 1) * fr / f; });
  D(Fi, 'DOLLARFR(decimal_dollar, fraction)', ([d, f]) => { f = Math.trunc(num(f)); d = num(d); if (f < 0) throw err('#NUM!'); if (f === 0) throw err('#DIV/0!'); const w = Math.trunc(d), fr = Math.abs(d - w); return w + Math.sign(d || 1) * fr * f / 10 ** Math.ceil(Math.log10(f)); });
  D(Fi, 'TBILLEQ(settlement, maturity, discount)', ([s, m, d]) => { const days = num(m) - num(s); if (days <= 0 || days > 365 || num(d) <= 0) throw err('#NUM!'); return 365 * num(d) / (360 - num(d) * days); });
  D(Fi, 'TBILLPRICE(settlement, maturity, discount)', ([s, m, d]) => { const days = num(m) - num(s); if (days <= 0 || days > 365 || num(d) <= 0) throw err('#NUM!'); return 100 * (1 - num(d) * days / 360); });
  D(Fi, 'TBILLYIELD(settlement, maturity, pr)', ([s, m, p]) => { const days = num(m) - num(s); if (days <= 0 || days > 365 || num(p) <= 0) throw err('#NUM!'); return (100 - num(p)) / num(p) * 360 / days; });

  /* ---------- engineering ---------- */
  const bin = (name, from, to, bits) => D(En, name + '(number, [places])', ([x, pl]) => {
    let s = toStr(x).trim().toUpperCase(); if (typeof x === 'number') s = String(Math.trunc(x));
    const digs = '0123456789ABCDEF'.slice(0, from); const ng = from === 10 && s[0] === '-'; if (ng) s = s.slice(1); if (!s || s.length > 12 || [...s].some((c) => !digs.includes(c))) throw err('#NUM!'); if (from !== 10 && s.length > 10) throw err('#NUM!');
    let v = parseInt(s, from); if (ng) v = -v; const lim = 2 ** (bits || 40); if (from !== 10 && s.length === 10 && v >= lim / 2) v -= lim;
    if (to === 10) return v; const neg = v < 0; if (neg && pl !== undefined) throw err('#NUM!');
    if (v > (to === 2 ? 511 : to === 8 ? 536870911 : 549755813887) || v < -(to === 2 ? 512 : to === 8 ? 536870912 : 549755813888)) throw err('#NUM!');
    let r = (neg ? v + lim : v).toString(to).toUpperCase(); if (pl !== undefined) { const p = Math.trunc(num(pl)); if (p < r.length || p > 10) throw err('#NUM!'); r = r.padStart(p, '0'); } return r;
  });
  [['BIN2DEC', 2, 10], ['BIN2OCT', 2, 8], ['BIN2HEX', 2, 16], ['OCT2DEC', 8, 10], ['OCT2BIN', 8, 2], ['OCT2HEX', 8, 16], ['HEX2DEC', 16, 10], ['HEX2BIN', 16, 2], ['HEX2OCT', 16, 8], ['DEC2BIN', 10, 2], ['DEC2OCT', 10, 8], ['DEC2HEX', 10, 16]].forEach(([n, f, t]) => bin(n, f, t, f === 2 ? 10 : f === 8 ? 30 : f === 16 ? 40 : t === 2 ? 10 : t === 8 ? 30 : 40));
  const bitop = (name, f) => D(En, name + '(number1, number2)', ([a, b]) => { a = num(a); b = num(b); if (a < 0 || b < 0 || a !== Math.trunc(a) || b !== Math.trunc(b) || a >= 2 ** 48 || b >= 2 ** 48) throw err('#NUM!'); return Number(f(BigInt(a), BigInt(b))); });
  bitop('BITAND', (a, b) => a & b); bitop('BITOR', (a, b) => a | b); bitop('BITXOR', (a, b) => a ^ b);
  const shift = (name, sign) => D(En, name + '(number, shift_amount)', ([a, s]) => { a = num(a); s = Math.trunc(num(s)); if (a < 0 || a !== Math.trunc(a) || a >= 2 ** 48 || Math.abs(s) > 53) throw err('#NUM!'); const k = BigInt(Math.abs(s)); const left = (sign > 0) === (s >= 0); const r = left ? BigInt(a) << k : BigInt(a) >> k; if (r >= 2n ** 48n) throw err('#NUM!'); return Number(r); });
  shift('BITLSHIFT', 1); shift('BITRSHIFT', -1);
  D(En, 'DELTA(number1, [number2])', ([a, b]) => (num(a) === o(b, 0) ? 1 : 0));
  D(En, 'GESTEP(number, [step])', ([a, b]) => (num(a) >= o(b, 0) ? 1 : 0));
  /* unit conversion */
  const U = { // base-unit tables: factor to base
    weight: { g: 1, sg: 14593.9029372064, lbm: 453.59237, u: 1.66053906660e-24, ozm: 28.349523125, grain: 0.06479891, cwt: 45359.237, shweight: 45359.237, uk_cwt: 50802.34544, lcwt: 50802.34544, stone: 6350.29318, ton: 907184.74, brton: 1016046.9088, LTON: 1016046.9088, kg: 1000 },
    distance: { m: 1, mi: 1609.344, Nmi: 1852, in: 0.0254, ft: 0.3048, yd: 0.9144, ang: 1e-10, ell: 1.143, ly: 9.4607304725808e15, parsec: 3.08567758149137e16, pc: 3.08567758149137e16, Pica: 0.0254 / 6, pica: 0.0254 / 6, survey_mi: 1609.3472186944 },
    time: { yr: 31557600, day: 86400, d: 86400, hr: 3600, mn: 60, min: 60, sec: 1, s: 1 },
    pressure: { Pa: 1, p: 1, atm: 101325, at: 101325, mmHg: 133.322, psi: 6894.757293168, Torr: 133.322368421053 },
    force: { N: 1, dyn: 1e-5, dy: 1e-5, lbf: 4.4482216152605, pond: 0.00980665 },
    energy: { J: 1, e: 1e-7, c: 4.184, cal: 4.1868, eV: 1.602176634e-19, ev: 1.602176634e-19, HPh: 2684519.5376954, hh: 2684519.5376954, Wh: 3600, wh: 3600, flb: 0.0421401100938048, BTU: 1055.05585262, btu: 1055.05585262 },
    power: { W: 1, w: 1, HP: 745.69987158227, h: 745.69987158227, PS: 735.49875 },
    magnetism: { T: 1, ga: 1e-4 },
    volume: { l: 1e-3, L: 1e-3, lt: 1e-3, 'm3': 1, tsp: 4.92892159375e-6, tbs: 1.478676478125e-5, oz: 2.95735295625e-5, cup: 2.365882365e-4, pt: 4.73176473e-4, us_pt: 4.73176473e-4, qt: 9.46352946e-4, gal: 3.785411784e-3, uk_pt: 5.6826125e-4, ang3: 1e-30, ly3: 8.46786664623715e47, barrel: 0.158987294928, bushel: 0.03523907016688, regton: 2.8316846592, GRT: 2.8316846592, Schooner: 4.25e-4, Middy: 2.85e-4, Glass: 2.5e-4, Sixpack: 2.5e-4, Humpen: 5e-4, ft3: 0.028316846592, in3: 1.6387064e-5, yd3: 0.764554857984, mi3: 4168181825.44058, Nmi3: 6.352182208e9, MTON: 1.13267386368, tspm: 5e-6, tspm2: 5e-6 },
    area: { 'm2': 1, ha: 10000, ar: 100, ang2: 1e-20, ft2: 0.09290304, in2: 6.4516e-4, yd2: 0.83612736, mi2: 2589988.110336, Nmi2: 3429904, acre: 4046.8564224, uk_acre: 4046.8564224, us_acre: 4046.87260987425, Morgen: 2500, ly2: 8.95054210748189e31, Pica2: 1.24344444444444e-7, pica2: 1.24344444444444e-7 },
    information: { bit: 1, byte: 8 },
    speed: { 'm/s': 1, 'm/sec': 1, 'm/h': 1 / 3600, 'm/hr': 1 / 3600, mph: 0.44704, kn: 0.514444444444444, admkn: 0.514773333333333, wahr: 0.514444444444444 },
  };
  const prefixes = { Y: 1e24, Z: 1e21, E: 1e18, P: 1e15, T: 1e12, G: 1e9, M: 1e6, k: 1e3, h: 1e2, da: 10, e: 10, d: 0.1, c: 0.01, m: 1e-3, u: 1e-6, n: 1e-9, p: 1e-12, f: 1e-15, a: 1e-18, z: 1e-21, y: 1e-24 };
  const binPre = { Yi: 2 ** 80, Zi: 2 ** 70, Ei: 2 ** 60, Pi: 2 ** 50, Ti: 2 ** 40, Gi: 2 ** 30, Mi: 2 ** 20, ki: 2 ** 10 };
  const metricOk = new Set(['g', 'm', 'sec', 's', 'Pa', 'p', 'N', 'dyn', 'dy', 'pond', 'J', 'e', 'c', 'cal', 'eV', 'ev', 'Wh', 'wh', 'W', 'w', 'T', 'ga', 'l', 'L', 'lt', 'm3', 'ang', 'pc', 'parsec', 'bit', 'byte', 'u', 'atm', 'at', 'ar', 'ha', 'mn', 'min', 'yr', 'd', 'hr', 'day', 'ang3', 'ang2', 'm2', 'Torr', 'mmHg']);
  const findUnit = (u) => {
    for (const cat in U) { if (u in U[cat]) return { cat, f: U[cat][u] }; }
    for (const cat in U) for (const p in binPre) { if (cat === 'information' && u.startsWith(p) && (u.slice(p.length) in U[cat])) return { cat, f: binPre[p] * U[cat][u.slice(p.length)] }; }
    for (const cat in U) for (const p of Object.keys(prefixes).sort((a, b) => b.length - a.length)) { if (u.startsWith(p) && u.length > p.length) { const b = u.slice(p.length); if (b in U[cat] && metricOk.has(b)) return { cat, f: prefixes[p] * U[cat][b] }; } }
    return null;
  };
  const temp = { C: [(x) => x, (x) => x], cel: [(x) => x, (x) => x], F: [(x) => (x - 32) * 5 / 9, (c) => c * 9 / 5 + 32], fah: [(x) => (x - 32) * 5 / 9, (c) => c * 9 / 5 + 32], K: [(x) => x - 273.15, (c) => c + 273.15], kel: [(x) => x - 273.15, (c) => c + 273.15], Rank: [(x) => (x - 491.67) * 5 / 9, (c) => c * 9 / 5 + 491.67], Reau: [(x) => x * 5 / 4, (c) => c * 4 / 5] };
  D(En, 'CONVERT(number, from_unit, to_unit)', ([x, a, b]) => { x = num(x); a = toStr(a); b = toStr(b); if (a in temp && b in temp) return temp[b][1](temp[a][0](x)); const A = findUnit(a), B = findUnit(b); if (!A || !B || A.cat !== B.cat) throw err('#N/A'); return x * A.f / B.f; });
  /* complex numbers */
  const parseC2 = (v) => { if (typeof v === 'number') return { re: v, im: 0, s: 'i' }; const s = toStr(v).replace(/\s+/g, ''); const m = /^([+-]?(?:\d+\.?\d*|\.\d+)(?:E[+-]?\d+)?)?(?:([+-]|[+-]?(?:\d+\.?\d*|\.\d+)(?:E[+-]?\d+)?)([ij]))?$/i.exec(s); if (!m || (m[1] === undefined && m[2] === undefined)) { const m2 = /^([+-]?)([ij])$/i.exec(s); if (m2) return { re: 0, im: m2[1] === '-' ? -1 : 1, s: m2[2] }; throw err('#NUM!'); } const im = m[2] === undefined ? 0 : m[2] === '+' ? 1 : m[2] === '-' ? -1 : parseFloat(m[2]); return { re: m[1] === undefined ? 0 : parseFloat(m[1]), im, s: m[3] || 'i' }; };
  const fmtC = (re, im, s) => { const r = (x) => String(Math.round(x * 1e15) / 1e15); re = Math.abs(re) < 1e-15 ? 0 : re; im = Math.abs(im) < 1e-15 ? 0 : im; if (im === 0) return r(re); const is = im === 1 ? '' : im === -1 ? '-' : r(im); return (re === 0 ? '' : r(re) + (im > 0 ? '+' : '')) + is + (s || 'i'); };
  const cx = (name, f, n) => D(En, name + '(' + (n === 2 ? 'inumber1, inumber2' : 'inumber') + ')', (a) => { const x = parseC2(a[0]), y = n === 2 ? parseC2(a[1]) : null; const r = f(x, y); return typeof r === 'number' ? r : fmtC(r[0], r[1], x.s); });
  const polar = (z) => ({ r: Math.hypot(z.re, z.im), t: Math.atan2(z.im, z.re) });
  const cexp = (z) => [Math.exp(z.re) * Math.cos(z.im), Math.exp(z.re) * Math.sin(z.im)];
  const cln = (z) => { const p = polar(z); return [Math.log(p.r), p.t]; };
  const cmul = (a, b) => [a.re * b.re - a.im * b.im, a.re * b.im + a.im * b.re];
  D(En, 'COMPLEX(real_num, i_num, [suffix])', ([r, i, s]) => { s = s === undefined ? 'i' : toStr(s); if (s !== 'i' && s !== 'j') throw err('#VALUE!'); return fmtC(num(r), num(i), s); });
  cx('IMREAL', (z) => z.re); cx('IMAGINARY', (z) => z.im); cx('IMABS', (z) => Math.hypot(z.re, z.im)); cx('IMARGUMENT', (z) => { if (!z.re && !z.im) throw err('#DIV/0!'); return Math.atan2(z.im, z.re); });
  cx('IMCONJUGATE', (z) => [z.re, -z.im]); cx('IMSUM', (a, b) => [a.re + b.re, a.im + b.im], 2); cx('IMSUB', (a, b) => [a.re - b.re, a.im - b.im], 2); cx('IMPRODUCT', (a, b) => cmul(a, b), 2);
  cx('IMDIV', (a, b) => { const d = b.re * b.re + b.im * b.im; if (!d) throw err('#NUM!'); return [(a.re * b.re + a.im * b.im) / d, (a.im * b.re - a.re * b.im) / d]; }, 2);
  cx('IMEXP', cexp); cx('IMLN', cln); cx('IMLOG10', (z) => { const l = cln(z); return [l[0] / Math.LN10, l[1] / Math.LN10]; }); cx('IMLOG2', (z) => { const l = cln(z); return [l[0] / Math.LN2, l[1] / Math.LN2]; });
  cx('IMSQRT', (z) => { const p = polar(z), r = Math.sqrt(p.r); return [r * Math.cos(p.t / 2), r * Math.sin(p.t / 2)]; });
  cx('IMSIN', (z) => [Math.sin(z.re) * Math.cosh(z.im), Math.cos(z.re) * Math.sinh(z.im)]); cx('IMCOS', (z) => [Math.cos(z.re) * Math.cosh(z.im), -Math.sin(z.re) * Math.sinh(z.im)]);
  cx('IMTAN', (z) => { const s = [Math.sin(z.re) * Math.cosh(z.im), Math.cos(z.re) * Math.sinh(z.im)], c = [Math.cos(z.re) * Math.cosh(z.im), -Math.sin(z.re) * Math.sinh(z.im)]; const d = c[0] * c[0] + c[1] * c[1]; return [(s[0] * c[0] + s[1] * c[1]) / d, (s[1] * c[0] - s[0] * c[1]) / d]; });
  cx('IMSINH', (z) => [Math.sinh(z.re) * Math.cos(z.im), Math.cosh(z.re) * Math.sin(z.im)]); cx('IMCOSH', (z) => [Math.cosh(z.re) * Math.cos(z.im), Math.sinh(z.re) * Math.sin(z.im)]);
  D(En, 'IMPOWER(inumber, number)', ([a, n]) => { const z = parseC2(a), p = polar(z); n = num(n); if (!p.r) return n > 0 ? '0' : (() => { throw err('#NUM!'); })(); const r = p.r ** n, t = p.t * n; return fmtC(r * Math.cos(t), r * Math.sin(t), z.s); });
  D(En, 'IMSUM(inumber1, ...)', (as) => { const zs = flat(as).map(parseC2); return fmtC(zs.reduce((s, z) => s + z.re, 0), zs.reduce((s, z) => s + z.im, 0), zs[0].s); });
  D(En, 'IMPRODUCT(inumber1, ...)', (as) => { const zs = flat(as).map(parseC2); let p = { re: 1, im: 0 }; zs.forEach((z) => { const r = cmul(p, z); p = { re: r[0], im: r[1] }; }); return fmtC(p.re, p.im, zs[0].s); });
  /* syntax lines for the functions that existed before the library (they are registered in formula.js) */
  const base = { 'Math & Trig': ['ABS(number)', 'ACOS(number)', 'ASIN(number)', 'ATAN(number)', 'COS(number)', 'DEGREES(angle)', 'EXP(number)', 'FACT(number)', 'INT(number)', 'LN(number)', 'LOG(number, [base])', 'MOD(number, divisor)', 'POWER(number, power)', 'PRODUCT(number1, ...)', 'RADIANS(angle)', 'RAND()', 'ROUND(number, num_digits)', 'ROUNDDOWN(number, num_digits)', 'ROUNDUP(number, num_digits)', 'SIN(number)', 'SQRT(number)', 'SUM(number1, ...)', 'SUMIF(range, criteria, [sum_range])', 'TAN(number)'], Statistical: ['AVERAGE(number1, ...)', 'AVERAGEIF(range, criteria, [average_range])', 'AVG(number1, ...)', 'COUNT(value1, ...)', 'COUNTA(value1, ...)', 'COUNTIF(range, criteria)', 'MAX(number1, ...)', 'MEDIAN(number1, ...)', 'MIN(number1, ...)'] };
  Object.keys(base).forEach((cat) => base[cat].forEach((syn) => { const n = syn.slice(0, syn.indexOf('(')); if (FN[n] && !F.META[n]) F.META[n] = { cat, syn }; }));
  F.FUNCTIONS.concat(Object.keys(FN), Object.keys(F.LAZY)).forEach((n) => { if (!F.META[n]) F.META[n] = { cat: 'Other', syn: n + '(...)' }; });
  F.refreshFunctions();
})();
