/* Formula library, part A: math, trigonometry, statistics, probability distributions and regression.
   Registers functions on K.formula.FN (eager) with a catalogue entry in K.formula.META for the Insert function browser. */
(function () {
  'use strict';
  const F = K.formula, H = F.H, FN = F.FN, LAZY = F.LAZY;
  const { err, toNum, toStr, toBool, flat, nums, isErr, mapArr, bcast } = H;
  const D = (cat, syn, fn) => { const n = syn.slice(0, syn.indexOf('(')).toUpperCase(); FN[n] = fn; F.META[n] = { cat, syn }; };
  const L = (cat, syn, fn) => { const n = syn.slice(0, syn.indexOf('(')).toUpperCase(); LAZY[n] = fn; F.META[n] = { cat, syn }; };
  const alias = (cat, syn, to) => { const n = syn.slice(0, syn.indexOf('(')).toUpperCase(); FN[n] = FN[to]; F.META[n] = { cat, syn }; };
  const num = (x) => toNum(x);
  const opt = (x, d) => (x === undefined || x === '' ? d : toNum(x));
  const ok = (v) => { if (typeof v === 'number' && !isFinite(v)) throw err('#NUM!'); return v; };
  H.opt = opt;
  /* element-wise wrapper: scalar function applied across array arguments too */
  const E1 = (f) => ([x]) => mapArr(x, (v) => ok(f(num(v))));
  const E2 = (f) => ([x, y]) => bcast(x, y, (a, b) => ok(f(num(a), num(b))));
  const sum = (a) => a.reduce((s, x) => s + x, 0);
  const mean = (a) => sum(a) / a.length;
  const numsA = (args) => flat(args).filter((v) => { if (isErr(v)) throw v; return v !== '' && v != null; }).map((v) => (typeof v === 'number' ? v : typeof v === 'boolean' ? (v ? 1 : 0) : 0));
  const pairs = (a, b) => { const x = flat([a]), y = flat([b]); if (x.length !== y.length) throw err('#N/A'); const px = [], py = []; for (let i = 0; i < x.length; i++) if (typeof x[i] === 'number' && typeof y[i] === 'number') { px.push(x[i]); py.push(y[i]); } if (!px.length) throw err('#DIV/0!'); return [px, py]; };
  const sorted = (a) => nums([a]).sort((x, y) => x - y);
  const vari = (a, pop) => { if (a.length < (pop ? 1 : 2)) throw err('#DIV/0!'); const m = mean(a); return a.reduce((s, x) => s + (x - m) ** 2, 0) / (a.length - (pop ? 0 : 1)); };
  H.sum = sum; H.mean = mean; H.sorted = sorted; H.vari = vari; H.numsA = numsA; H.pairs = pairs;

  /* ---------- special functions ---------- */
  const LG = [76.18009172947146, -86.50532032941677, 24.01409824083091, -1.231739572450155, 0.1208650973866179e-2, -0.5395239384953e-5];
  const gammaln = (x) => {
    if (x <= 0) throw err('#NUM!');
    if (x < 0.5) return Math.log(Math.PI / Math.sin(Math.PI * x)) - gammaln(1 - x);
    x -= 1;
    const g = 7, c = [0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];
    let a = c[0];
    const t = x + g + 0.5;
    for (let i = 1; i < g + 2; i++) a += c[i] / (x + i);
    return 0.5 * Math.log(2 * Math.PI) + (x + 0.5) * Math.log(t) - t + Math.log(a);
  };
  const gammaFn = (x) => {
    if (x === Math.floor(x)) { if (x <= 0) throw err('#NUM!'); if (x < 171) { let r = 1; for (let i = 2; i < x; i++) r *= i; return r; } }
    if (x < 0.5) return Math.PI / (Math.sin(Math.PI * x) * gammaFn(1 - x));
    return Math.exp(gammaln(x));
  };
  /* regularized lower incomplete gamma P(a, x) */
  const gammaP = (a, x) => {
    if (x <= 0) return 0;
    if (x < a + 1) {
      let ap = a, del = 1 / a, s = del;
      for (let n = 0; n < 1000; n++) { ap += 1; del *= x / ap; s += del; if (Math.abs(del) < Math.abs(s) * 1e-16) break; }
      return s * Math.exp(-x + a * Math.log(x) - gammaln(a));
    }
    let b = x + 1 - a, c = 1 / 1e-300, d = 1 / b, h = d;
    for (let i = 1; i < 1000; i++) { const an = -i * (i - a); b += 2; d = an * d + b; if (Math.abs(d) < 1e-300) d = 1e-300; c = b + an / c; if (Math.abs(c) < 1e-300) c = 1e-300; d = 1 / d; const del = d * c; h *= del; if (Math.abs(del - 1) < 1e-16) break; }
    return 1 - Math.exp(-x + a * Math.log(x) - gammaln(a)) * h;
  };
  const erf = (x) => (x === 0 ? 0 : (x > 0 ? 1 : -1) * gammaP(0.5, x * x));
  const erfc = (x) => (x >= 0 ? 1 - gammaP(0.5, x * x) : 1 + gammaP(0.5, x * x));
  const ncdf = (z) => 0.5 * erfc(-z / Math.SQRT2);
  const npdf = (z) => Math.exp(-z * z / 2) / Math.sqrt(2 * Math.PI);
  const ninv = (p) => {
    if (p <= 0 || p >= 1) throw err('#NUM!');
    const a = [-3.969683028665376e+01, 2.209460984245205e+02, -2.759285104469687e+02, 1.383577518672690e+02, -3.066479806614716e+01, 2.506628277459239e+00];
    const b = [-5.447609879822406e+01, 1.615858368580409e+02, -1.556989798598866e+02, 6.680131188771972e+01, -1.328068155288572e+01];
    const c = [-7.784894002430293e-03, -3.223964580411365e-01, -2.400758277161838e+00, -2.549732539343734e+00, 4.374664141464968e+00, 2.938163982698783e+00];
    const d = [7.784695709041462e-03, 3.224671290700398e-01, 2.445134137142996e+00, 3.754408661907416e+00];
    let x;
    if (p < 0.02425) { const q = Math.sqrt(-2 * Math.log(p)); x = (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1); }
    else if (p > 1 - 0.02425) { const q = Math.sqrt(-2 * Math.log(1 - p)); x = -(((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1); }
    else { const q = p - 0.5, r = q * q; x = (((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1); }
    for (let i = 0; i < 2; i++) { const e = ncdf(x) - p, u = e * Math.sqrt(2 * Math.PI) * Math.exp(x * x / 2); x -= u / (1 + x * u / 2); }
    return x;
  };
  const betacf = (a, b, x) => {
    let qab = a + b, qap = a + 1, qam = a - 1, c = 1, d = 1 - qab * x / qap;
    if (Math.abs(d) < 1e-300) d = 1e-300; d = 1 / d; let h = d;
    for (let m = 1; m <= 1000; m++) {
      const m2 = 2 * m; let aa = m * (b - m) * x / ((qam + m2) * (a + m2));
      d = 1 + aa * d; if (Math.abs(d) < 1e-300) d = 1e-300; c = 1 + aa / c; if (Math.abs(c) < 1e-300) c = 1e-300; d = 1 / d; h *= d * c;
      aa = -(a + m) * (qab + m) * x / ((a + m2) * (qap + m2));
      d = 1 + aa * d; if (Math.abs(d) < 1e-300) d = 1e-300; c = 1 + aa / c; if (Math.abs(c) < 1e-300) c = 1e-300; d = 1 / d;
      const del = d * c; h *= del; if (Math.abs(del - 1) < 1e-15) break;
    }
    return h;
  };
  const betaI = (x, a, b) => {
    if (x <= 0) return 0; if (x >= 1) return 1;
    const bt = Math.exp(gammaln(a + b) - gammaln(a) - gammaln(b) + a * Math.log(x) + b * Math.log(1 - x));
    return x < (a + 1) / (a + b + 2) ? bt * betacf(a, b, x) / a : 1 - bt * betacf(b, a, 1 - x) / b;
  };
  const tcdf = (t, df) => { const x = df / (df + t * t), p = 0.5 * betaI(x, df / 2, 0.5); return t > 0 ? 1 - p : p; };
  const fcdf = (x, d1, d2) => (x <= 0 ? 0 : betaI(d1 * x / (d1 * x + d2), d1 / 2, d2 / 2));
  const bisect = (cdf, p, lo, hi) => {
    for (let i = 0; i < 400 && hi > lo; i++) { const mid = (lo + hi) / 2; if (cdf(mid) < p) lo = mid; else hi = mid; if (Math.abs(hi - lo) <= 1e-14 * Math.max(1, Math.abs(mid))) break; }
    return (lo + hi) / 2;
  };
  const upper = (cdf, p, start) => { let hi = start || 1; while (cdf(hi) < p && hi < 1e15) hi *= 2; return hi; };
  const comb = (n, k) => { if (k < 0 || k > n) return 0; k = Math.min(k, n - k); let r = 1; for (let i = 1; i <= k; i++) r = r * (n - k + i) / i; return Math.round(r) === r || r > 1e15 ? Math.round(r) : r; };
  const lcomb = (n, k) => gammaln(n + 1) - gammaln(k + 1) - gammaln(n - k + 1);
  const binomPmf = (k, n, p) => (p === 0 ? (k === 0 ? 1 : 0) : p === 1 ? (k === n ? 1 : 0) : Math.exp(lcomb(n, k) + k * Math.log(p) + (n - k) * Math.log(1 - p)));
  const binomCdf = (k, n, p) => { let s = 0; for (let i = 0; i <= k; i++) s += binomPmf(i, n, p); return Math.min(1, s); };
  const poisPmf = (k, m) => Math.exp(-m + k * Math.log(m) - gammaln(k + 1));
  H.dist = { gammaln, gammaFn, gammaP, erf, erfc, ncdf, ninv, betaI, tcdf, fcdf, comb, binomPmf, bisect };

  /* ---------- math ---------- */
  const G = 'Math & Trig';
  D(G, 'PI()', () => Math.PI);
  D(G, 'SIGN(number)', E1(Math.sign));
  D(G, 'SINH(number)', E1(Math.sinh)); D(G, 'COSH(number)', E1(Math.cosh)); D(G, 'TANH(number)', E1(Math.tanh));
  D(G, 'ASINH(number)', E1(Math.asinh)); D(G, 'ACOSH(number)', E1((x) => { if (x < 1) throw err('#NUM!'); return Math.acosh(x); })); D(G, 'ATANH(number)', E1((x) => { if (Math.abs(x) >= 1) throw err('#NUM!'); return Math.atanh(x); }));
  D(G, 'ATAN2(x_num, y_num)', ([x, y]) => { const a = num(x), b = num(y); if (a === 0 && b === 0) throw err('#DIV/0!'); return Math.atan2(b, a); });
  D(G, 'SEC(number)', E1((x) => 1 / Math.cos(x))); D(G, 'CSC(number)', E1((x) => 1 / Math.sin(x))); D(G, 'COT(number)', E1((x) => 1 / Math.tan(x)));
  D(G, 'SECH(number)', E1((x) => 1 / Math.cosh(x))); D(G, 'CSCH(number)', E1((x) => 1 / Math.sinh(x))); D(G, 'COTH(number)', E1((x) => 1 / Math.tanh(x)));
  D(G, 'ACOT(number)', E1((x) => Math.PI / 2 - Math.atan(x))); D(G, 'ACOTH(number)', E1((x) => { if (Math.abs(x) <= 1) throw err('#NUM!'); return 0.5 * Math.log((x + 1) / (x - 1)); }));
  D(G, 'SQRTPI(number)', E1((x) => { if (x < 0) throw err('#NUM!'); return Math.sqrt(x * Math.PI); }));
  D(G, 'LOG10(number)', E1((x) => { if (x <= 0) throw err('#NUM!'); return Math.log10(x); }));
  D(G, 'TRUNC(number, [num_digits])', ([x, d]) => { const f = 10 ** Math.trunc(opt(d, 0)); return mapArr(x, (v) => Math.trunc(num(v) * f) / f); });
  D(G, 'EVEN(number)', E1((x) => (x < 0 ? -1 : 1) * 2 * Math.ceil(Math.abs(x) / 2)));
  D(G, 'ODD(number)', E1((x) => { const a = Math.abs(x); let r = 2 * Math.ceil((a - 1) / 2) + 1; if (a === 0) r = 1; return x < 0 ? -r : r; }));
  const ceilTo = (x, s) => (s === 0 ? 0 : Math.ceil(x / s - 1e-12) * s);
  D(G, 'CEILING(number, significance)', ([x, s]) => { const a = num(x), b = num(s); if (b === 0) return 0; if (a > 0 && b < 0) throw err('#NUM!'); return Math.ceil(a / b - 1e-12) * b; });
  D(G, 'CEILING.MATH(number, [significance], [mode])', ([x, s, m]) => { const a = num(x), b = Math.abs(opt(s, 1)); if (b === 0) return 0; if (a >= 0 || !opt(m, 0)) return Math.ceil(a / b - 1e-12) * b; return -Math.ceil(-a / b - 1e-12) * b; });
  D(G, 'CEILING.PRECISE(number, [significance])', ([x, s]) => { const a = num(x), b = Math.abs(opt(s, 1)); return b === 0 ? 0 : ceilTo(a, b); });
  alias(G, 'ISO.CEILING(number, [significance])', 'CEILING.PRECISE');
  D(G, 'FLOOR(number, significance)', ([x, s]) => { const a = num(x), b = num(s); if (b === 0) throw err('#DIV/0!'); if (a > 0 && b < 0) throw err('#NUM!'); return Math.floor(a / b + 1e-12) * b; });
  D(G, 'FLOOR.MATH(number, [significance], [mode])', ([x, s, m]) => { const a = num(x), b = Math.abs(opt(s, 1)); if (b === 0) return 0; if (a >= 0 || !opt(m, 0)) return Math.floor(a / b + 1e-12) * b; return -Math.floor(-a / b + 1e-12) * b; });
  D(G, 'FLOOR.PRECISE(number, [significance])', ([x, s]) => { const a = num(x), b = Math.abs(opt(s, 1)); return b === 0 ? 0 : Math.floor(a / b + 1e-12) * b; });
  D(G, 'MROUND(number, multiple)', ([x, m]) => { const a = num(x), b = num(m); if (b === 0) return 0; if (a * b < 0) throw err('#NUM!'); return Math.round(a / b + Math.sign(a) * 1e-12) * b; });
  D(G, 'QUOTIENT(numerator, denominator)', ([a, b]) => { const d = num(b); if (d === 0) throw err('#DIV/0!'); return Math.trunc(num(a) / d); });
  const gcd2 = (a, b) => { a = Math.abs(Math.trunc(a)); b = Math.abs(Math.trunc(b)); while (b) { [a, b] = [b, a % b]; } return a; };
  D(G, 'GCD(number1, [number2], ...)', (a) => { const n = flat(a).map(num); if (n.some((x) => x < 0)) throw err('#NUM!'); return n.reduce(gcd2, 0); });
  D(G, 'LCM(number1, [number2], ...)', (a) => { const n = flat(a).map(num); if (n.some((x) => x < 0)) throw err('#NUM!'); return n.reduce((l, x) => (l === 0 || x === 0 ? 0 : Math.abs(l * Math.trunc(x)) / gcd2(l, x)), 1); });
  D(G, 'COMBIN(number, number_chosen)', ([n, k]) => { n = Math.trunc(num(n)); k = Math.trunc(num(k)); if (n < 0 || k < 0 || k > n) throw err('#NUM!'); return comb(n, k); });
  D(G, 'COMBINA(number, number_chosen)', ([n, k]) => { n = Math.trunc(num(n)); k = Math.trunc(num(k)); if (n < 0 || k < 0) throw err('#NUM!'); if (n === 0) return k === 0 ? 1 : 0; return comb(n + k - 1, k); });
  D(G, 'PERMUT(number, number_chosen)', ([n, k]) => { n = Math.trunc(num(n)); k = Math.trunc(num(k)); if (n < 0 || k < 0 || k > n) throw err('#NUM!'); let r = 1; for (let i = 0; i < k; i++) r *= n - i; return r; });
  D(G, 'PERMUTATIONA(number, number_chosen)', ([n, k]) => { n = num(n); k = num(k); if (n < 0 || k < 0) throw err('#NUM!'); return Math.trunc(n) ** Math.trunc(k); });
  D(G, 'FACTDOUBLE(number)', E1((x) => { x = Math.trunc(x); if (x < -1) throw err('#NUM!'); let r = 1; for (let i = x; i > 1; i -= 2) r *= i; return r; }));
  D(G, 'MULTINOMIAL(number1, [number2], ...)', (a) => { const n = flat(a).map((x) => Math.trunc(num(x))); if (n.some((x) => x < 0)) throw err('#NUM!'); const tot = sum(n); let r = H.fact(tot); n.forEach((x) => { r /= H.fact(x); }); return Math.round(r); });
  D(G, 'RANDBETWEEN(bottom, top)', ([a, b]) => { const lo = Math.ceil(num(a)), hi = Math.floor(num(b)); if (lo > hi) throw err('#NUM!'); return lo + Math.floor(Math.random() * (hi - lo + 1)); });
  D(G, 'SUMSQ(number1, [number2], ...)', (a) => nums(a).reduce((s, x) => s + x * x, 0));
  const xy = (f) => ([a, b]) => { const A = flat([a]), B = flat([b]); if (A.length !== B.length) throw err('#N/A'); let s = 0; for (let i = 0; i < A.length; i++) if (typeof A[i] === 'number' && typeof B[i] === 'number') s += f(A[i], B[i]); return s; };
  D(G, 'SUMX2MY2(array_x, array_y)', xy((x, y) => x * x - y * y)); D(G, 'SUMX2PY2(array_x, array_y)', xy((x, y) => x * x + y * y)); D(G, 'SUMXMY2(array_x, array_y)', xy((x, y) => (x - y) ** 2));
  D(G, 'SUMPRODUCT(array1, [array2], ...)', (a) => {
    const arrs = a.map((x) => flat([x])); const n = arrs[0].length;
    if (arrs.some((x) => x.length !== n)) throw err('#VALUE!');
    let s = 0; for (let i = 0; i < n; i++) { let p = 1; for (const x of arrs) { const v = x[i]; if (isErr(v)) throw v; p *= typeof v === 'number' ? v : typeof v === 'boolean' ? (v ? 1 : 0) : 0; } s += p; } return s;
  });
  D(G, 'SERIESSUM(x, n, m, coefficients)', ([x, n, m, c]) => flat([c]).reduce((s, a, i) => s + num(a) * num(x) ** (num(n) + i * num(m)), 0));
  D(G, 'ROMAN(number, [form])', ([x]) => { let n = Math.trunc(num(x)); if (n < 0 || n > 3999) throw err('#VALUE!'); if (n === 0) return ''; const m = [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']]; let r = ''; m.forEach(([v, s]) => { while (n >= v) { r += s; n -= v; } }); return r; });
  D(G, 'ARABIC(text)', ([t]) => { const s = toStr(t).toUpperCase().trim(); if (s === '') return 0; if (!/^-?[MDCLXVI]+$/.test(s)) throw err('#VALUE!'); const v = { I: 1, V: 5, X: 10, L: 50, C: 100, D: 500, M: 1000 }; const neg = s[0] === '-'; const r = (neg ? s.slice(1) : s); let tot = 0; for (let i = 0; i < r.length; i++) { const c = v[r[i]], nx = v[r[i + 1]] || 0; tot += c < nx ? -c : c; } return neg ? -tot : tot; });
  D(G, 'BASE(number, radix, [min_length])', ([x, r, m]) => { const n = Math.trunc(num(x)), b = Math.trunc(num(r)); if (n < 0 || b < 2 || b > 36) throw err('#NUM!'); return n.toString(b).toUpperCase().padStart(opt(m, 0), '0'); });
  D(G, 'DECIMAL(text, radix)', ([t, r]) => { const b = Math.trunc(num(r)); if (b < 2 || b > 36) throw err('#NUM!'); const s = toStr(t).trim(); const v = parseInt(s, b); if (s === '' || isNaN(v) || !new RegExp('^[0-9a-z]+$', 'i').test(s)) throw err('#NUM!'); return v; });
  D(G, 'N(value)', ([x]) => (typeof x === 'number' ? x : typeof x === 'boolean' ? (x ? 1 : 0) : 0));

  /* matrices */
  const mat = (m) => { if (!Array.isArray(m)) return [[num(m)]]; return m.map((r) => r.map((v) => num(v))); };
  D(G, 'MMULT(array1, array2)', ([a, b]) => { const A = mat(a), B = mat(b); if (A[0].length !== B.length) throw err('#VALUE!'); return A.map((r) => B[0].map((_, j) => sum(r.map((v, k) => v * B[k][j])))); });
  const det = (M) => { const n = M.length; const m = M.map((r) => r.slice()); let d = 1; for (let i = 0; i < n; i++) { let p = i; for (let r = i + 1; r < n; r++) if (Math.abs(m[r][i]) > Math.abs(m[p][i])) p = r; if (Math.abs(m[p][i]) < 1e-300) return 0; if (p !== i) { [m[p], m[i]] = [m[i], m[p]]; d = -d; } d *= m[i][i]; for (let r = i + 1; r < n; r++) { const f = m[r][i] / m[i][i]; for (let c = i; c < n; c++) m[r][c] -= f * m[i][c]; } } return d; };
  D(G, 'MDETERM(array)', ([a]) => { const M = mat(a); if (M.length !== M[0].length) throw err('#VALUE!'); return det(M); });
  D(G, 'MINVERSE(array)', ([a]) => { const M = mat(a), n = M.length; if (n !== M[0].length) throw err('#VALUE!'); const m = M.map((r, i) => r.concat(r.map((_, j) => (i === j ? 1 : 0)))); for (let i = 0; i < n; i++) { let p = i; for (let r = i + 1; r < n; r++) if (Math.abs(m[r][i]) > Math.abs(m[p][i])) p = r; if (Math.abs(m[p][i]) < 1e-12) throw err('#NUM!'); [m[p], m[i]] = [m[i], m[p]]; const d = m[i][i]; for (let c = 0; c < 2 * n; c++) m[i][c] /= d; for (let r = 0; r < n; r++) if (r !== i) { const f = m[r][i]; for (let c = 0; c < 2 * n; c++) m[r][c] -= f * m[i][c]; } } return m.map((r) => r.slice(n)); });
  D(G, 'MUNIT(dimension)', ([n]) => { const k = Math.trunc(num(n)); if (k < 1) throw err('#VALUE!'); return Array.from({ length: k }, (_, i) => Array.from({ length: k }, (_, j) => (i === j ? 1 : 0))); });

  /* conditional aggregates over several criteria */
  const multi = (args, from) => { const out = []; for (let i = from; i + 1 < args.length; i += 2) out.push([flat([args[i]]), matchCrit(args[i + 1])]); return out; };
  const matchCrit = H.matchCrit;
  const hits = (conds, n) => { const ix = []; for (let i = 0; i < n; i++) if (conds.every(([r, f]) => f(r[i]))) ix.push(i); return ix; };
  D(G, 'SUMIFS(sum_range, criteria_range1, criteria1, ...)', (a) => { const s = flat([a[0]]), c = multi(a, 1); if (c.some(([r]) => r.length !== s.length)) throw err('#VALUE!'); return sum(hits(c, s.length).map((i) => (typeof s[i] === 'number' ? s[i] : 0))); });
  D(G, 'COUNTIFS(criteria_range1, criteria1, ...)', (a) => { const c = multi(a, 0); if (c.some(([r]) => r.length !== c[0][0].length)) throw err('#VALUE!'); return hits(c, c[0][0].length).length; });
  D(G, 'AVERAGEIFS(average_range, criteria_range1, criteria1, ...)', (a) => { const s = flat([a[0]]), v = hits(multi(a, 1), s.length).map((i) => s[i]).filter((x) => typeof x === 'number'); if (!v.length) throw err('#DIV/0!'); return mean(v); });
  D(G, 'MAXIFS(max_range, criteria_range1, criteria1, ...)', (a) => { const s = flat([a[0]]), v = hits(multi(a, 1), s.length).map((i) => s[i]).filter((x) => typeof x === 'number'); return v.length ? Math.max(...v) : 0; });
  D(G, 'MINIFS(min_range, criteria_range1, criteria1, ...)', (a) => { const s = flat([a[0]]), v = hits(multi(a, 1), s.length).map((i) => s[i]).filter((x) => typeof x === 'number'); return v.length ? Math.min(...v) : 0; });
  D('Statistical', 'COUNTBLANK(range)', ([r]) => flat([r]).filter((v) => v === '' || v == null).length);

  /* SUBTOTAL and AGGREGATE */
  const agg = (code, vals, k, a) => {
    const n = vals.filter((v) => typeof v === 'number');
    switch (code) {
      case 1: if (!n.length) throw err('#DIV/0!'); return mean(n);
      case 2: return n.length;
      case 3: return vals.filter((v) => v !== '' && v != null).length;
      case 4: return n.length ? Math.max(...n) : 0;
      case 5: return n.length ? Math.min(...n) : 0;
      case 6: return n.reduce((s, x) => s * x, 1);
      case 7: return Math.sqrt(vari(n, false));
      case 8: return Math.sqrt(vari(n, true));
      case 9: return sum(n);
      case 10: return vari(n, false);
      case 11: return vari(n, true);
      case 12: return FN.MEDIAN([n]);
      case 13: return FN['MODE.SNGL']([n]);
      case 14: return FN.LARGE([n, k]);
      case 15: return FN.SMALL([n, k]);
      case 16: return FN['PERCENTILE.INC']([n, k]);
      case 17: return FN['QUARTILE.INC']([n, k]);
      case 18: return FN['PERCENTILE.EXC']([n, k]);
      case 19: return FN['QUARTILE.EXC']([n, k]);
      default: throw err('#VALUE!');
    }
  };
  D(G, 'SUBTOTAL(function_num, ref1, [ref2], ...)', ([f, ...r]) => { let c = Math.trunc(num(f)); if (c > 100) c -= 100; if (c < 1 || c > 11) throw err('#VALUE!'); return agg(c, flat(r).filter((v) => { if (isErr(v)) throw v; return true; })); });
  D(G, 'AGGREGATE(function_num, options, ref1, [ref2], ...)', ([f, o, ...r]) => { const c = Math.trunc(num(f)), op = Math.trunc(num(o)); const skipErr = [2, 3, 6, 7].includes(op); let vals = flat(r); if (skipErr) vals = vals.filter((v) => !isErr(v)); else vals.forEach((v) => { if (isErr(v)) throw v; }); if (c >= 14) { const k = vals.pop(); return agg(c, vals, k); } return agg(c, vals); });

  /* ---------- statistics ---------- */
  const S = 'Statistical';
  D(S, 'AVERAGEA(value1, [value2], ...)', (a) => { const n = numsA(a); if (!n.length) throw err('#DIV/0!'); return mean(n); });
  D(S, 'MAXA(value1, [value2], ...)', (a) => { const n = numsA(a); return n.length ? Math.max(...n) : 0; });
  D(S, 'MINA(value1, [value2], ...)', (a) => { const n = numsA(a); return n.length ? Math.min(...n) : 0; });
  D(S, 'AVEDEV(number1, [number2], ...)', (a) => { const n = nums(a); if (!n.length) throw err('#NUM!'); const m = mean(n); return mean(n.map((x) => Math.abs(x - m))); });
  D(S, 'DEVSQ(number1, [number2], ...)', (a) => { const n = nums(a); if (!n.length) throw err('#NUM!'); const m = mean(n); return sum(n.map((x) => (x - m) ** 2)); });
  D(S, 'GEOMEAN(number1, [number2], ...)', (a) => { const n = nums(a); if (!n.length || n.some((x) => x <= 0)) throw err('#NUM!'); return Math.exp(mean(n.map(Math.log))); });
  D(S, 'HARMEAN(number1, [number2], ...)', (a) => { const n = nums(a); if (!n.length || n.some((x) => x <= 0)) throw err('#NUM!'); return n.length / sum(n.map((x) => 1 / x)); });
  D(S, 'TRIMMEAN(array, percent)', ([a, p]) => { const n = sorted(a), pc = num(p); if (pc < 0 || pc >= 1 || !n.length) throw err('#NUM!'); const k = Math.floor(n.length * pc / 2); return mean(n.slice(k, n.length - k)); });
  D(S, 'STDEV.S(number1, [number2], ...)', (a) => Math.sqrt(vari(nums(a), false))); alias(S, 'STDEV(number1, [number2], ...)', 'STDEV.S');
  D(S, 'STDEV.P(number1, [number2], ...)', (a) => Math.sqrt(vari(nums(a), true))); alias(S, 'STDEVP(number1, [number2], ...)', 'STDEV.P');
  D(S, 'STDEVA(value1, [value2], ...)', (a) => Math.sqrt(vari(numsA(a), false))); D(S, 'STDEVPA(value1, [value2], ...)', (a) => Math.sqrt(vari(numsA(a), true)));
  D(S, 'VAR.S(number1, [number2], ...)', (a) => vari(nums(a), false)); alias(S, 'VAR(number1, [number2], ...)', 'VAR.S');
  D(S, 'VAR.P(number1, [number2], ...)', (a) => vari(nums(a), true)); alias(S, 'VARP(number1, [number2], ...)', 'VAR.P');
  D(S, 'VARA(value1, [value2], ...)', (a) => vari(numsA(a), false)); D(S, 'VARPA(value1, [value2], ...)', (a) => vari(numsA(a), true));
  D(S, 'LARGE(array, k)', ([a, k]) => { const n = sorted(a), i = Math.trunc(num(k)); if (i < 1 || i > n.length) throw err('#NUM!'); return n[n.length - i]; });
  D(S, 'SMALL(array, k)', ([a, k]) => { const n = sorted(a), i = Math.trunc(num(k)); if (i < 1 || i > n.length) throw err('#NUM!'); return n[i - 1]; });
  const pinc = (n, k) => { if (!n.length || k < 0 || k > 1) throw err('#NUM!'); const pos = k * (n.length - 1), lo = Math.floor(pos); return lo + 1 < n.length ? n[lo] + (pos - lo) * (n[lo + 1] - n[lo]) : n[lo]; };
  const pexc = (n, k) => { const N = n.length; if (!N || k <= 0 || k >= 1 || k < 1 / (N + 1) || k > N / (N + 1)) throw err('#NUM!'); const pos = k * (N + 1) - 1, lo = Math.floor(pos); return lo < 0 ? n[0] : lo + 1 < N ? n[lo] + (pos - lo) * (n[lo + 1] - n[lo]) : n[N - 1]; };
  D(S, 'PERCENTILE.INC(array, k)', ([a, k]) => pinc(sorted(a), num(k))); alias(S, 'PERCENTILE(array, k)', 'PERCENTILE.INC');
  D(S, 'PERCENTILE.EXC(array, k)', ([a, k]) => pexc(sorted(a), num(k)));
  const qk = (q) => { q = Math.trunc(num(q)); if (q < 0 || q > 4) throw err('#NUM!'); return q / 4; };
  D(S, 'QUARTILE.INC(array, quart)', ([a, q]) => pinc(sorted(a), qk(q))); alias(S, 'QUARTILE(array, quart)', 'QUARTILE.INC');
  D(S, 'QUARTILE.EXC(array, quart)', ([a, q]) => pexc(sorted(a), qk(q)));
  const rank = (avg) => ([x, r, o]) => { const v = num(x), n = nums([r]); const asc = opt(o, 0) !== 0; const less = n.filter((y) => (asc ? y < v : y > v)).length, eq = n.filter((y) => y === v).length; if (!eq) throw err('#N/A'); return avg ? less + (eq + 1) / 2 : less + 1; };
  D(S, 'RANK.EQ(number, ref, [order])', rank(false)); alias(S, 'RANK(number, ref, [order])', 'RANK.EQ'); D(S, 'RANK.AVG(number, ref, [order])', rank(true));
  const prank = (exc) => ([a, x, sg]) => { const n = sorted(a), v = num(x), N = n.length, sig = Math.trunc(opt(sg, 3)); if (!N) throw err('#N/A'); let r; if (!exc) { if (v < n[0] || v > n[N - 1]) throw err('#N/A'); let i = n.findIndex((y) => y >= v); if (n[i] === v) { r = N === 1 ? 1 : i / (N - 1); } else r = (i - 1 + (v - n[i - 1]) / (n[i] - n[i - 1])) / (N - 1); } else { if (v < n[0] || v > n[N - 1]) throw err('#N/A'); let i = n.findIndex((y) => y >= v); if (n[i] === v) r = (i + 1) / (N + 1); else r = (i + (v - n[i - 1]) / (n[i] - n[i - 1])) / (N + 1); } const f = 10 ** sig; return Math.floor(r * f + 1e-9) / f; };
  D(S, 'PERCENTRANK.INC(array, x, [significance])', prank(false)); alias(S, 'PERCENTRANK(array, x, [significance])', 'PERCENTRANK.INC'); D(S, 'PERCENTRANK.EXC(array, x, [significance])', prank(true));
  const modes = (a) => { const n = flat(a).filter((v) => typeof v === 'number'); const c = new Map(); n.forEach((v) => c.set(v, (c.get(v) || 0) + 1)); const mx = Math.max(0, ...c.values()); if (mx < 2) throw err('#N/A'); return n.filter((v, i) => c.get(v) === mx && n.indexOf(v) === i); };
  D(S, 'MODE.SNGL(number1, [number2], ...)', (a) => modes(a)[0]); alias(S, 'MODE(number1, [number2], ...)', 'MODE.SNGL');
  D(S, 'MODE.MULT(number1, [number2], ...)', (a) => modes(a).map((v) => [v]));
  D(S, 'FREQUENCY(data_array, bins_array)', ([d, b]) => { const data = nums([d]), bins = nums([b]).sort((x, y) => x - y); const out = bins.map(() => 0); let over = 0; data.forEach((v) => { const i = bins.findIndex((t) => v <= t); if (i < 0) over++; else out[i]++; }); return out.concat([over]).map((x) => [x]); });
  D(S, 'KURT(number1, [number2], ...)', (a) => { const n = nums(a), N = n.length; if (N < 4) throw err('#DIV/0!'); const m = mean(n), s = Math.sqrt(vari(n, false)); if (s === 0) throw err('#DIV/0!'); return N * (N + 1) / ((N - 1) * (N - 2) * (N - 3)) * sum(n.map((x) => ((x - m) / s) ** 4)) - 3 * (N - 1) ** 2 / ((N - 2) * (N - 3)); });
  D(S, 'SKEW(number1, [number2], ...)', (a) => { const n = nums(a), N = n.length; if (N < 3) throw err('#DIV/0!'); const m = mean(n), s = Math.sqrt(vari(n, false)); if (s === 0) throw err('#DIV/0!'); return N / ((N - 1) * (N - 2)) * sum(n.map((x) => ((x - m) / s) ** 3)); });
  D(S, 'SKEW.P(number1, [number2], ...)', (a) => { const n = nums(a), N = n.length; if (N < 1) throw err('#DIV/0!'); const m = mean(n), s = Math.sqrt(vari(n, true)); if (s === 0) throw err('#DIV/0!'); return sum(n.map((x) => ((x - m) / s) ** 3)) / N; });
  D(S, 'STANDARDIZE(x, mean, standard_dev)', ([x, m, s]) => { if (num(s) <= 0) throw err('#NUM!'); return (num(x) - num(m)) / num(s); });
  D(S, 'FISHER(x)', E1((x) => { if (Math.abs(x) >= 1) throw err('#NUM!'); return Math.atanh(x); })); D(S, 'FISHERINV(y)', E1(Math.tanh));
  D(S, 'GAUSS(z)', E1((z) => ncdf(z) - 0.5)); D(S, 'PHI(x)', E1(npdf));
  D(S, 'PROB(x_range, prob_range, lower_limit, [upper_limit])', ([x, p, lo, hi]) => { const X = flat([x]), P = flat([p]); if (X.length !== P.length) throw err('#N/A'); if (Math.abs(sum(P.map(num)) - 1) > 1e-9 || P.some((v) => num(v) < 0 || num(v) > 1)) throw err('#NUM!'); const a = num(lo), b = hi === undefined ? a : num(hi); let s = 0; X.forEach((v, i) => { if (num(v) >= a && num(v) <= b) s += num(P[i]); }); return s; });
  D(S, 'CORREL(array1, array2)', ([a, b]) => { const [x, y] = pairs(a, b), mx = mean(x), my = mean(y); const sxy = sum(x.map((v, i) => (v - mx) * (y[i] - my))), sxx = sum(x.map((v) => (v - mx) ** 2)), syy = sum(y.map((v) => (v - my) ** 2)); if (!sxx || !syy) throw err('#DIV/0!'); return sxy / Math.sqrt(sxx * syy); });
  alias(S, 'PEARSON(array1, array2)', 'CORREL');
  D(S, 'RSQ(known_y_s, known_x_s)', ([y, x]) => FN.CORREL([y, x]) ** 2);
  D(S, 'COVARIANCE.P(array1, array2)', ([a, b]) => { const [x, y] = pairs(a, b), mx = mean(x), my = mean(y); return sum(x.map((v, i) => (v - mx) * (y[i] - my))) / x.length; }); alias(S, 'COVAR(array1, array2)', 'COVARIANCE.P');
  D(S, 'COVARIANCE.S(array1, array2)', ([a, b]) => { const [x, y] = pairs(a, b); if (x.length < 2) throw err('#DIV/0!'); const mx = mean(x), my = mean(y); return sum(x.map((v, i) => (v - mx) * (y[i] - my))) / (x.length - 1); });
  const reg = (y, x) => { const [Y, X] = pairs(y, x), n = X.length, mx = mean(X), my = mean(Y); const sxx = sum(X.map((v) => (v - mx) ** 2)); if (!sxx) throw err('#DIV/0!'); const b = sum(X.map((v, i) => (v - mx) * (Y[i] - my))) / sxx; return { b, a: my - b * mx, X, Y, n, mx, my, sxx }; };
  D(S, 'SLOPE(known_y_s, known_x_s)', ([y, x]) => reg(y, x).b);
  D(S, 'INTERCEPT(known_y_s, known_x_s)', ([y, x]) => reg(y, x).a);
  D(S, 'STEYX(known_y_s, known_x_s)', ([y, x]) => { const r = reg(y, x); if (r.n < 3) throw err('#DIV/0!'); return Math.sqrt(sum(r.Y.map((v, i) => (v - r.a - r.b * r.X[i]) ** 2)) / (r.n - 2)); });
  D(S, 'FORECAST.LINEAR(x, known_y_s, known_x_s)', ([x, y, kx]) => { const r = reg(y, kx); return r.a + r.b * num(x); }); alias(S, 'FORECAST(x, known_y_s, known_x_s)', 'FORECAST.LINEAR');
  D(S, 'TREND(known_y_s, [known_x_s], [new_x_s], [const])', ([y, x, nx]) => { const Y = flat([y]); const X = x === undefined ? Y.map((_, i) => i + 1) : x; const r = reg(Y, X); const t = nx === undefined ? r.X : flat([nx]).map(num); return t.map((v) => [r.a + r.b * v]); });
  D(S, 'LINEST(known_y_s, [known_x_s], [const], [stats])', ([y, x]) => { const Y = flat([y]); const r = reg(Y, x === undefined ? Y.map((_, i) => i + 1) : x); return [[r.b, r.a]]; });
  const lreg = (y, x) => { const Y = flat([y]).map(num); if (Y.some((v) => v <= 0)) throw err('#NUM!'); return reg(Y.map(Math.log), x === undefined ? Y.map((_, i) => i + 1) : x); };
  D(S, 'GROWTH(known_y_s, [known_x_s], [new_x_s], [const])', ([y, x, nx]) => { const r = lreg(y, x); const t = nx === undefined ? r.X : flat([nx]).map(num); return t.map((v) => [Math.exp(r.a + r.b * v)]); });
  D(S, 'LOGEST(known_y_s, [known_x_s], [const], [stats])', ([y, x]) => { const r = lreg(y, x); return [[Math.exp(r.b), Math.exp(r.a)]]; });

  /* ---------- probability distributions ---------- */
  const P = 'Statistical';
  const pr = (p) => { if (p < 0 || p > 1) throw err('#NUM!'); return p; };
  D(P, 'NORM.S.DIST(z, cumulative)', ([z, c]) => mapArr(z, (v) => (toBool(c) ? ncdf(num(v)) : npdf(num(v)))));
  D(P, 'NORM.DIST(x, mean, standard_dev, cumulative)', ([x, m, s, c]) => { const sd = num(s); if (sd <= 0) throw err('#NUM!'); const z = (num(x) - num(m)) / sd; return toBool(c) ? ncdf(z) : npdf(z) / sd; });
  D(P, 'NORM.S.INV(probability)', E1((p) => ninv(p)));
  D(P, 'NORM.INV(probability, mean, standard_dev)', ([p, m, s]) => { if (num(s) <= 0) throw err('#NUM!'); return num(m) + num(s) * ninv(num(p)); });
  alias(P, 'NORMSDIST(z)', 'NORM.S.DIST'); FN.NORMSDIST = ([z]) => mapArr(z, (v) => ncdf(num(v))); alias(P, 'NORMDIST(x, mean, standard_dev, cumulative)', 'NORM.DIST'); alias(P, 'NORMSINV(probability)', 'NORM.S.INV'); alias(P, 'NORMINV(probability, mean, standard_dev)', 'NORM.INV');
  D(P, 'BINOM.DIST(number_s, trials, probability_s, cumulative)', ([k, n, p, c]) => { k = Math.trunc(num(k)); n = Math.trunc(num(n)); const q = pr(num(p)); if (k < 0 || k > n) throw err('#NUM!'); return toBool(c) ? binomCdf(k, n, q) : binomPmf(k, n, q); }); alias(P, 'BINOMDIST(number_s, trials, probability_s, cumulative)', 'BINOM.DIST');
  D(P, 'BINOM.DIST.RANGE(trials, probability_s, number_s, [number_s2])', ([n, p, a, b]) => { n = Math.trunc(num(n)); const q = pr(num(p)), lo = Math.trunc(num(a)), hi = b === undefined ? lo : Math.trunc(num(b)); if (lo < 0 || hi > n || lo > hi) throw err('#NUM!'); let s = 0; for (let i = lo; i <= hi; i++) s += binomPmf(i, n, q); return s; });
  D(P, 'BINOM.INV(trials, probability_s, alpha)', ([n, p, a]) => { n = Math.trunc(num(n)); const q = pr(num(p)), al = num(a); if (al <= 0 || al >= 1) throw err('#NUM!'); let s = 0; for (let k = 0; k <= n; k++) { s += binomPmf(k, n, q); if (s >= al - 1e-12) return k; } return n; }); alias(P, 'CRITBINOM(trials, probability_s, alpha)', 'BINOM.INV');
  D(P, 'NEGBINOM.DIST(number_f, number_s, probability_s, cumulative)', ([f, s, p, c]) => { f = Math.trunc(num(f)); s = Math.trunc(num(s)); const q = num(p); if (f < 0 || s < 1 || q <= 0 || q > 1) throw err('#NUM!'); const pmf = (x) => Math.exp(lcomb(x + s - 1, x) + s * Math.log(q) + x * Math.log(1 - q)); if (!toBool(c)) return pmf(f); let t = 0; for (let i = 0; i <= f; i++) t += pmf(i); return t; }); alias(P, 'NEGBINOMDIST(number_f, number_s, probability_s)', 'NEGBINOM.DIST'); FN.NEGBINOMDIST = ([f, s, p]) => FN['NEGBINOM.DIST']([f, s, p, false]);
  D(P, 'HYPGEOM.DIST(sample_s, number_sample, population_s, number_pop, cumulative)', ([x, n, K_, N, c]) => { x = Math.trunc(num(x)); n = Math.trunc(num(n)); K_ = Math.trunc(num(K_)); N = Math.trunc(num(N)); if (n > N || K_ > N || x > n || x > K_ || x < Math.max(0, n - N + K_)) throw err('#NUM!'); const pmf = (i) => Math.exp(lcomb(K_, i) + lcomb(N - K_, n - i) - lcomb(N, n)); if (!toBool(c)) return pmf(x); let t = 0; for (let i = Math.max(0, n - N + K_); i <= x; i++) t += pmf(i); return t; }); FN.HYPGEOMDIST = ([x, n, K_, N]) => FN['HYPGEOM.DIST']([x, n, K_, N, false]); F.META.HYPGEOMDIST = { cat: P, syn: 'HYPGEOMDIST(sample_s, number_sample, population_s, number_pop)' };
  D(P, 'POISSON.DIST(x, mean, cumulative)', ([x, m, c]) => { x = Math.trunc(num(x)); const mu = num(m); if (x < 0 || mu < 0) throw err('#NUM!'); if (mu === 0) return toBool(c) ? 1 : (x === 0 ? 1 : 0); if (!toBool(c)) return poisPmf(x, mu); let t = 0; for (let i = 0; i <= x; i++) t += poisPmf(i, mu); return Math.min(1, t); }); alias(P, 'POISSON(x, mean, cumulative)', 'POISSON.DIST');
  D(P, 'EXPON.DIST(x, lambda, cumulative)', ([x, l, c]) => { const v = num(x), la = num(l); if (v < 0 || la <= 0) throw err('#NUM!'); return toBool(c) ? 1 - Math.exp(-la * v) : la * Math.exp(-la * v); }); alias(P, 'EXPONDIST(x, lambda, cumulative)', 'EXPON.DIST');
  D(P, 'GAMMA.DIST(x, alpha, beta, cumulative)', ([x, a, b, c]) => { const v = num(x), al = num(a), be = num(b); if (v < 0 || al <= 0 || be <= 0) throw err('#NUM!'); return toBool(c) ? gammaP(al, v / be) : Math.exp((al - 1) * Math.log(v) - v / be - gammaln(al) - al * Math.log(be)); }); alias(P, 'GAMMADIST(x, alpha, beta, cumulative)', 'GAMMA.DIST');
  D(P, 'GAMMA.INV(probability, alpha, beta)', ([p, a, b]) => { const q = num(p), al = num(a), be = num(b); if (q < 0 || q >= 1 || al <= 0 || be <= 0) throw err('#NUM!'); if (q === 0) return 0; const f = (x) => gammaP(al, x); return be * bisect(f, q, 0, upper(f, q, al + 1)); }); alias(P, 'GAMMAINV(probability, alpha, beta)', 'GAMMA.INV');
  D(P, 'GAMMA(number)', ([x]) => { const v = num(x); if (v <= 0 && v === Math.floor(v)) throw err('#NUM!'); return gammaFn(v); });
  D(P, 'GAMMALN(x)', ([x]) => gammaln(num(x))); alias(P, 'GAMMALN.PRECISE(x)', 'GAMMALN');
  D(P, 'BETA.DIST(x, alpha, beta, cumulative, [A], [B])', ([x, a, b, c, A, B]) => { const lo = opt(A, 0), hi = opt(B, 1), al = num(a), be = num(b); const v = (num(x) - lo) / (hi - lo); if (al <= 0 || be <= 0 || v < 0 || v > 1) throw err('#NUM!'); return toBool(c) ? betaI(v, al, be) : Math.exp(gammaln(al + be) - gammaln(al) - gammaln(be) + (al - 1) * Math.log(v) + (be - 1) * Math.log(1 - v)) / (hi - lo); });
  FN.BETADIST = ([x, a, b, A, B]) => FN['BETA.DIST']([x, a, b, true, A, B]); F.META.BETADIST = { cat: P, syn: 'BETADIST(x, alpha, beta, [A], [B])' };
  D(P, 'BETA.INV(probability, alpha, beta, [A], [B])', ([p, a, b, A, B]) => { const q = num(p), al = num(a), be = num(b), lo = opt(A, 0), hi = opt(B, 1); if (q <= 0 || q >= 1 || al <= 0 || be <= 0) throw err('#NUM!'); return lo + (hi - lo) * bisect((x) => betaI(x, al, be), q, 0, 1); }); alias(P, 'BETAINV(probability, alpha, beta, [A], [B])', 'BETA.INV');
  D(P, 'CHISQ.DIST(x, deg_freedom, cumulative)', ([x, d, c]) => { const v = num(x), k = Math.trunc(num(d)); if (v < 0 || k < 1) throw err('#NUM!'); return toBool(c) ? gammaP(k / 2, v / 2) : (v === 0 ? (k === 2 ? 0.5 : k < 2 ? Infinity : 0) : Math.exp((k / 2 - 1) * Math.log(v) - v / 2 - (k / 2) * Math.log(2) - gammaln(k / 2))); });
  D(P, 'CHISQ.DIST.RT(x, deg_freedom)', ([x, d]) => { const v = num(x), k = Math.trunc(num(d)); if (v < 0 || k < 1) throw err('#NUM!'); return 1 - gammaP(k / 2, v / 2); }); alias(P, 'CHIDIST(x, deg_freedom)', 'CHISQ.DIST.RT');
  D(P, 'CHISQ.INV(probability, deg_freedom)', ([p, d]) => { const q = num(p), k = Math.trunc(num(d)); if (q < 0 || q >= 1 || k < 1) throw err('#NUM!'); const f = (x) => gammaP(k / 2, x / 2); return bisect(f, q, 0, upper(f, q, k + 1)); });
  D(P, 'CHISQ.INV.RT(probability, deg_freedom)', ([p, d]) => FN['CHISQ.INV']([1 - num(p), d])); alias(P, 'CHIINV(probability, deg_freedom)', 'CHISQ.INV.RT');
  const chiTest = ([a, e]) => { const A = flat([a]), E = flat([e]); if (A.length !== E.length) throw err('#N/A'); const dims = Array.isArray(a) ? [a.length, a[0].length] : [1, A.length]; const df = dims[0] === 1 || dims[1] === 1 ? Math.max(1, A.length - 1) : (dims[0] - 1) * (dims[1] - 1); let x2 = 0; A.forEach((o, i) => { x2 += (num(o) - num(E[i])) ** 2 / num(E[i]); }); return 1 - gammaP(df / 2, x2 / 2); };
  D(P, 'CHISQ.TEST(actual_range, expected_range)', chiTest); alias(P, 'CHITEST(actual_range, expected_range)', 'CHISQ.TEST');
  D(P, 'T.DIST(x, deg_freedom, cumulative)', ([x, d, c]) => { const t = num(x), k = Math.trunc(num(d)); if (k < 1) throw err('#NUM!'); return toBool(c) ? tcdf(t, k) : Math.exp(gammaln((k + 1) / 2) - gammaln(k / 2)) / Math.sqrt(k * Math.PI) * (1 + t * t / k) ** (-(k + 1) / 2); });
  D(P, 'T.DIST.2T(x, deg_freedom)', ([x, d]) => { const t = num(x), k = Math.trunc(num(d)); if (t < 0 || k < 1) throw err('#NUM!'); return 2 * (1 - tcdf(t, k)); });
  D(P, 'T.DIST.RT(x, deg_freedom)', ([x, d]) => { const k = Math.trunc(num(d)); if (k < 1) throw err('#NUM!'); return 1 - tcdf(num(x), k); });
  FN.TDIST = ([x, d, t]) => { const tails = Math.trunc(num(t)); if (num(x) < 0 || (tails !== 1 && tails !== 2)) throw err('#NUM!'); return tails === 1 ? FN['T.DIST.RT']([x, d]) : FN['T.DIST.2T']([x, d]); }; F.META.TDIST = { cat: P, syn: 'TDIST(x, deg_freedom, tails)' };
  D(P, 'T.INV(probability, deg_freedom)', ([p, d]) => { const q = num(p), k = Math.trunc(num(d)); if (q <= 0 || q >= 1 || k < 1) throw err('#NUM!'); if (q === 0.5) return 0; const f = (t) => tcdf(t, k); if (q > 0.5) return bisect(f, q, 0, upper(f, q, 4)); return -bisect(f, 1 - q, 0, upper(f, 1 - q, 4)); });
  D(P, 'T.INV.2T(probability, deg_freedom)', ([p, d]) => { const q = num(p); if (q <= 0 || q > 1) throw err('#NUM!'); return FN['T.INV']([1 - q / 2, d]); }); alias(P, 'TINV(probability, deg_freedom)', 'T.INV.2T');
  D(P, 'F.DIST(x, deg_freedom1, deg_freedom2, cumulative)', ([x, a, b, c]) => { const v = num(x), d1 = Math.trunc(num(a)), d2 = Math.trunc(num(b)); if (v < 0 || d1 < 1 || d2 < 1) throw err('#NUM!'); return toBool(c) ? fcdf(v, d1, d2) : Math.exp(0.5 * (d1 * Math.log(d1 * v) + d2 * Math.log(d2) - (d1 + d2) * Math.log(d1 * v + d2)) - Math.log(v) - (gammaln(d1 / 2) + gammaln(d2 / 2) - gammaln((d1 + d2) / 2))); });
  D(P, 'F.DIST.RT(x, deg_freedom1, deg_freedom2)', ([x, a, b]) => 1 - FN['F.DIST']([x, a, b, true])); alias(P, 'FDIST(x, deg_freedom1, deg_freedom2)', 'F.DIST.RT');
  D(P, 'F.INV(probability, deg_freedom1, deg_freedom2)', ([p, a, b]) => { const q = num(p), d1 = Math.trunc(num(a)), d2 = Math.trunc(num(b)); if (q < 0 || q >= 1 || d1 < 1 || d2 < 1) throw err('#NUM!'); const f = (x) => fcdf(x, d1, d2); return bisect(f, q, 0, upper(f, q, 4)); });
  D(P, 'F.INV.RT(probability, deg_freedom1, deg_freedom2)', ([p, a, b]) => FN['F.INV']([1 - num(p), a, b])); alias(P, 'FINV(probability, deg_freedom1, deg_freedom2)', 'F.INV.RT');
  D(P, 'F.TEST(array1, array2)', ([a, b]) => { const x = nums([a]), y = nums([b]); if (x.length < 2 || y.length < 2) throw err('#DIV/0!'); const v1 = vari(x, false), v2 = vari(y, false); if (!v1 || !v2) throw err('#DIV/0!'); const f = v1 / v2, d1 = x.length - 1, d2 = y.length - 1; const p = fcdf(f, d1, d2); return 2 * Math.min(p, 1 - p); }); alias(P, 'FTEST(array1, array2)', 'F.TEST');
  D(P, 'T.TEST(array1, array2, tails, type)', ([a, b, t, ty]) => { const tails = Math.trunc(num(t)), type = Math.trunc(num(ty)); let x, y; if (type === 1) [x, y] = pairs(a, b); else { x = nums([a]); y = nums([b]); } if (x.length < 2 || (type !== 1 && y.length < 2)) throw err('#DIV/0!'); let tt, df; if (type === 1) { const d = x.map((v, i) => v - y[i]); const m = mean(d), s = Math.sqrt(vari(d, false)); if (!s) throw err('#DIV/0!'); tt = m / (s / Math.sqrt(d.length)); df = d.length - 1; } else if (type === 2) { const n1 = x.length, n2 = y.length; const sp = ((n1 - 1) * vari(x, false) + (n2 - 1) * vari(y, false)) / (n1 + n2 - 2); tt = (mean(x) - mean(y)) / Math.sqrt(sp * (1 / n1 + 1 / n2)); df = n1 + n2 - 2; } else { const v1 = vari(x, false) / x.length, v2 = vari(y, false) / y.length; tt = (mean(x) - mean(y)) / Math.sqrt(v1 + v2); df = (v1 + v2) ** 2 / (v1 ** 2 / (x.length - 1) + v2 ** 2 / (y.length - 1)); } const tail = 1 - tcdf(Math.abs(tt), df); return tails === 1 ? tail : 2 * tail; }); alias(P, 'TTEST(array1, array2, tails, type)', 'T.TEST');
  D(P, 'Z.TEST(array, x, [sigma])', ([a, x, s]) => { const n = nums([a]); const sd = s === undefined ? Math.sqrt(vari(n, false)) : num(s); return 1 - ncdf((mean(n) - num(x)) / (sd / Math.sqrt(n.length))); }); alias(P, 'ZTEST(array, x, [sigma])', 'Z.TEST');
  D(P, 'CONFIDENCE.NORM(alpha, standard_dev, size)', ([a, s, n]) => { const al = num(a), sd = num(s), N = Math.trunc(num(n)); if (al <= 0 || al >= 1 || sd <= 0 || N < 1) throw err('#NUM!'); return -ninv(al / 2) * sd / Math.sqrt(N); }); alias(P, 'CONFIDENCE(alpha, standard_dev, size)', 'CONFIDENCE.NORM');
  D(P, 'CONFIDENCE.T(alpha, standard_dev, size)', ([a, s, n]) => { const al = num(a), sd = num(s), N = Math.trunc(num(n)); if (al <= 0 || al >= 1 || sd <= 0 || N < 1) throw err('#NUM!'); if (N === 1) throw err('#DIV/0!'); return FN['T.INV.2T']([al, N - 1]) * sd / Math.sqrt(N); });
  D(P, 'LOGNORM.DIST(x, mean, standard_dev, cumulative)', ([x, m, s, c]) => { const v = num(x), sd = num(s); if (v <= 0 || sd <= 0) throw err('#NUM!'); const z = (Math.log(v) - num(m)) / sd; return toBool(c) ? ncdf(z) : npdf(z) / (v * sd); });
  FN.LOGNORMDIST = ([x, m, s]) => FN['LOGNORM.DIST']([x, m, s, true]); F.META.LOGNORMDIST = { cat: P, syn: 'LOGNORMDIST(x, mean, standard_dev)' };
  D(P, 'LOGNORM.INV(probability, mean, standard_dev)', ([p, m, s]) => { if (num(s) <= 0) throw err('#NUM!'); return Math.exp(num(m) + num(s) * ninv(num(p))); }); alias(P, 'LOGINV(probability, mean, standard_dev)', 'LOGNORM.INV');
  D(P, 'WEIBULL.DIST(x, alpha, beta, cumulative)', ([x, a, b, c]) => { const v = num(x), al = num(a), be = num(b); if (v < 0 || al <= 0 || be <= 0) throw err('#NUM!'); return toBool(c) ? 1 - Math.exp(-((v / be) ** al)) : al / be ** al * v ** (al - 1) * Math.exp(-((v / be) ** al)); }); alias(P, 'WEIBULL(x, alpha, beta, cumulative)', 'WEIBULL.DIST');
  D('Engineering', 'ERF(lower_limit, [upper_limit])', ([a, b]) => (b === undefined ? erf(num(a)) : erf(num(b)) - erf(num(a)))); alias('Engineering', 'ERF.PRECISE(x)', 'ERF');
  D('Engineering', 'ERFC(x)', ([x]) => erfc(num(x))); alias('Engineering', 'ERFC.PRECISE(x)', 'ERFC');
  F.refreshFunctions();
})();
