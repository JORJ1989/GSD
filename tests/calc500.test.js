/* Calculator 500 tools: engine and known-value checks. Runs in plain Node, no browser and no app needed.
   It loads the four tool files against a minimal K, runs every tool with its defaults, then checks about 110 known answers.
   Run: node tests/calc500.test.js */
'use strict';
const fs = require('fs'), path = require('path');
global.document = undefined;
global.location = { hash: '' };
global.K = { util: { esc: (s) => s, h: () => null }, db: { settings: {} } };
['core', 'a', 'b', 'c'].forEach((f) => (0, eval)(fs.readFileSync(path.join(__dirname, '..', 'js', 'apps', 'calc500-' + f + '.js'), 'utf8')));
const C = K.calc500;
let pass = 0, fail = 0;
const ok = (n, c, d) => { if (c) { pass++; console.log('PASS ' + n); } else { fail++; console.log('FAIL ' + n + (d ? ' :: ' + d : '')); } };
const run = (name, v) => { const t = C.byName[name]; if (!t) throw new Error('no tool ' + name); return C.run(t, v || {}); };
const num = (name, v) => run(name, v).num;
const row = (name, v, label) => { const r = run(name, v); const x = r.rows.find((a) => a[0] === label); if (!x) throw new Error('no row ' + label + ' in ' + name); return x[2] != null ? x[2] : x[1]; };
const text = (name, v) => { const r = run(name, v); return r.text || r.rows.map((x) => x[1]).join(' | '); };
const near = (a, b, tol) => Math.abs(a - b) <= (tol == null ? 1e-6 : tol) * Math.max(1, Math.abs(b));

/* ---- registry shape ---- */
ok('exactly 500 tools', C.tools.length === 500, String(C.tools.length));
ok('12 categories', C.cats.length === 12, C.cats.join());
ok('names are unique', new Set(C.tools.map((t) => t.name)).size === 500);
ok('every tool has a name, a category and a function', C.tools.every((t) => t.name && t.cat && typeof t.fn === 'function'));
const bad = [];
C.tools.forEach((t) => { try { const r = C.run(t, C.defaults(t)); const s = r.rows ? JSON.stringify(r.rows) : r.text; if (!s || s === '[]' || /NaN|undefined|Infinity|\[object/.test(s)) bad.push(t.name); } catch (e) { bad.push(t.name + ' (' + e.message + ')'); } });
ok('all 500 tools run with their default values and give a clean result', bad.length === 0, bad.slice(0, 5).join('; '));
ok('every tool has at least one input or is a constant', C.tools.every((t) => t.args.length || t.cat === 'Constants'));
ok('no tool uses eval or new Function', !/\beval\s*\(|new Function\s*\(/.test(['core', 'a', 'b', 'c'].map((f) => fs.readFileSync(path.join(__dirname, '..', 'js', 'apps', 'calc500-' + f + '.js'), 'utf8')).join('')));

/* ---- input handling ---- */
let err = ''; try { run('Circle from radius', { r: 'abc' }); } catch (e) { err = e.message; }
ok('bad number gives a clear message', /Enter a number for Radius/.test(err), err);
err = ''; try { run('Mean, median and mode', { l: '1, x, 3' }); } catch (e) { err = e.message; }
ok('bad list gives a clear message', /Enter numbers for Numbers/.test(err), err);
ok('lists accept commas, spaces and new lines', row('Mean, median and mode', { l: '1 2\n3,4;5' }, 'Mean') === 3);
ok('defaults are used for missing values', near(row('Circle from radius', {}, 'Area'), Math.PI * 25));

/* ---- constants ---- */
ok('constant: speed of light', row('Speed of light in vacuum (c)', {}, 'Value') === 299792458);
ok('constant: golden ratio', near(num('Golden ratio (φ)'), 1.6180339887));
ok('constant: 60 constants', C.tools.filter((t) => t.cat === 'Constants').length === 60);

/* ---- maths ---- */
ok('nth root of 81, 4', near(num('Nth root', { x: 81, n: 4 }), 3));
ok('log base 3 of 81', near(num('Logarithm to any base', { x: 81, b: 3 }), 4));
ok('round to 2 significant figures', num('Round to significant figures', { x: 123456, s: 2 }) === 120000);
ok('modulo is positive', num('Modulo (always positive)', { a: -7, b: 3 }) === 2);
ok('percent change 80 to 100', near(num('Percent change', { a: 80, b: 100 }), 25));
ok('decimal 0.375 to fraction', text('Decimal to fraction', { x: 0.375 }) === '3/8');
ok('simplify 18/48', text('Simplify a fraction', { n: 18, d: 48 }) === '3/8');
ok('mixed number 23/5', text('Fraction to mixed number', { n: 23, d: 5 }) === '4 3/5');
ok('add 1/3 and 2/5', /^11\/15/.test(text('Add two fractions', { a: 1, b: 3, c: 2, d: 5 })));
ok('proportion 3/4 = 9/x', num('Solve a proportion', { a: 3, b: 4, c: 9 }) === 12);
ok('scientific notation', /1\.23456789 × 10\^5/.test(text('Scientific notation', { x: 123456.789 })));
ok('quadratic roots', row('Quadratic equation roots', { a: 1, b: -3, c: 2 }, 'x₁') === 2 && row('Quadratic equation roots', { a: 1, b: -3, c: 2 }, 'x₂') === 1);
ok('quadratic with complex roots', /i/.test(text('Quadratic equation roots', { a: 1, b: 2, c: 5 })));
ok('two linear equations', row('Solve two linear equations', { a: 2, b: 1, c: 5, d: 1, e: -1, f: 1 }, 'x') === 2);
ok('determinant 3x3', num('Determinant 3×3', { m: '2,0,1,1,3,2,1,1,1' }) === 2 * (3 - 2) - 0 + 1 * (1 - 3));
ok('complex product (3+4i)(1-2i) = 11 - 2i', /11 .* 2i/.test(row('Complex number arithmetic', { a: 3, b: 4, c: 1, d: -2 }, 'Product')));
ok('geometric mean 2,8,4 = 4', near(num('Geometric mean', { l: '2,8,4' }), 4));
ok('arithmetic sequence 10th term', row('Arithmetic sequence', { a: 3, d: 4, n: 10 }, 'Nth term') === 39);
ok('geometric series to infinity', row('Geometric sequence', { a: 2, r: 0.5, n: 5 }, 'Sum to infinity') === 4);
ok('polynomial 2x^3-3x^2+5 at 2', num('Evaluate a polynomial', { c: '2,-3,0,5', x: 2 }) === 9);
ok('derivative of x^3-4x+2... at 3', num('Derivative of a polynomial at a point', { c: '1,0,-4,2', x: 3 }) === 23);
ok('integral of 3x^2+2x+1 from 0 to 2', num('Definite integral of a polynomial', { c: '3,2,1', a: 0, b: 2 }) === 14);
ok('dot product', num('Dot product', { a: '1,2,3', b: '4,5,6' }) === 32);
ok('cross product x cross y = z', row('Cross product (3D)', { a: '1,0,0', b: '0,1,0' }, 'z') === 1);
ok('angle between vectors', near(num('Angle between two vectors', { a: '1,0', b: '1,1' }), 45));
ok('3D distance', num('Distance between two points (2D or 3D)', { a: '0,0,0', b: '1,2,2' }) === 3);
ok('doubling time at 7%', near(num('Doubling time', { r: 7 }), 10.2448, 1e-4));

/* ---- numbers ---- */
ok('7919 is prime', num('Is it prime?', { n: 7919 }) === null && text('Is it prime?', { n: 7919 }) === 'Yes');
ok('next prime after 100', num('Next prime', { n: 100 }) === 101);
ok('100th prime', num('Nth prime', { n: 100 }) === 541);
ok('168 primes below 1000', num('Count primes up to n', { n: 1000 }) === 168);
ok('factorization of 360', text('Prime factorization', { n: 360 }) === '2^3 × 3^2 × 5');
ok('totient of 36', num('Euler totient', { n: 36 }) === 12);
ok('gcd of a list', num('Greatest common divisor of a list', { l: '48,180,300' }) === 12);
ok('lcm of a list', num('Least common multiple of a list', { l: '4,6,10' }) === 60);
ok('28 is perfect', /Perfect/.test(text('Perfect, abundant or deficient', { n: 28 })));
ok('30th Fibonacci', num('Fibonacci number', { n: 30 }) === 832040);
ok('10th Lucas', num('Lucas number', { n: 10 }) === 123);
ok('144 is Fibonacci', text('Is it a Fibonacci number?', { n: 144 }) === 'Yes');
ok('Catalan 8', num('Catalan number', { n: 8 }) === 1430);
ok('10!', num('Factorial', { n: 10 }) === 3628800);
ok('9!!', num('Double factorial', { n: 9 }) === 945);
ok('derangements of 6', num('Derangements (subfactorial)', { n: 6 }) === 265);
ok('52 choose 5', num('Combinations (nCr)', { n: 52, k: 5 }) === 2598960);
ok('10 P 3', num('Permutations (nPr)', { n: 10, k: 3 }) === 720);
ok('stars and bars', num('Combinations with repetition', { n: 5, k: 3 }) === 35);
ok('MISSISSIPPI arrangements', num('Arrangements with repeated items', { w: 'MISSISSIPPI' }) === 34650);
ok('Stirling 7,3', num('Stirling number (second kind)', { n: 7, k: 3 }) === 301);
ok('Bell 8', num('Bell number', { n: 8 }) === 4140);
ok('partitions of 20', num('Integer partitions', { n: 20 }) === 627);
ok('Collatz 27', num('Collatz steps', { n: 27 }) === 111);
ok('digital root 987654', row('Digital root and digit sum', { n: 987654 }, 'Digital root') === 3);
ok('modular exponent 7^128 mod 13', num('Modular exponent', { b: 7, e: 128, m: 13 }) === Number((7n ** 128n) % 13n));
ok('modular inverse 3 mod 11', num('Modular inverse', { a: 3, m: 11 }) === 4);
ok('Bezout 240,46', row('Extended Euclid (Bezout)', { a: 240, b: 46 }, 'gcd') === 2);
ok('Chinese remainder', num('Chinese remainder (two congruences)', { a1: 2, m1: 3, a2: 3, m2: 5 }) === 8);
ok('Pascal row 8', text('Pascal’s triangle row', { n: 8 }) === '1, 8, 28, 56, 70, 56, 28, 8, 1');
ok('Josephus 41,3', num('Josephus survivor', { n: 41, k: 3 }) === 31);
ok('153 is an Armstrong number', text('Armstrong number check', { n: 153 }) === 'Yes');
ok('19 is happy', text('Happy number check', { n: 19 }) === 'Yes');
ok('ff hex to binary', /^11111111/.test(text('Convert a number between bases', { s: 'ff', f: 16, t: 2 })));

/* ---- statistics ---- */
const L = '12,15,11,18,20,15,14';
ok('mean', row('Mean, median and mode', { l: L }, 'Mean') === 15);
ok('median', row('Mean, median and mode', { l: L }, 'Median') === 15);
ok('mode', String(row('Mean, median and mode', { l: L }, 'Mode')) === '15');
ok('sample variance 10', near(row('Variance (sample and population)', { l: L }, 'Sample'), 10));
ok('sample sd', near(row('Standard deviation (sample and population)', { l: L }, 'Sample'), Math.sqrt(10)));
ok('quartiles', row('Quartiles and IQR', { l: L }, 'Q1') === 13 && row('Quartiles and IQR', { l: L }, 'Q3') === 16.5);
ok('z-score', num('Z-score', { x: 75, m: 70, s: 5 }) === 1);
ok('weighted mean', near(num('Weighted mean', { x: '80,90,70', w: '3,5,2' }), 83));
ok('linear regression slope and r', near(row('Linear regression', { x: '1,2,3,4,5', y: '2,4,5,4,5' }, 'Slope'), 0.6) && near(row('Linear regression', { x: '1,2,3,4,5', y: '2,4,5,4,5' }, 'Correlation r'), 0.7746, 1e-4));
ok('normal cdf at 1.96', near(row('Normal distribution probability', { x: 1.96, m: 0, s: 1 }, 'P(X ≤ x)'), 0.97500, 1e-4));
ok('normal between -1 and 1', near(num('Probability between two values (normal)', { a: -1, b: 1, m: 0, s: 1 }), 0.6827, 1e-3));
ok('inverse normal of 0.975', near(num('Inverse normal (value for a probability)', { p: 0.975, m: 0, s: 1 }), 1.95996, 1e-4));
ok('binomial 10,3,0.5', near(row('Binomial probability', { n: 10, k: 3, p: 0.5 }, 'P(X = k)'), 0.1171875));
ok('Poisson k=3 rate 2.5', near(row('Poisson probability', { k: 3, m: 2.5 }, 'P(X = k)'), 0.213763, 1e-5));
ok('hypergeometric', near(num('Hypergeometric probability', { N: 50, K: 10, n: 5, k: 2 }), 0.2098, 1e-3));
ok('confidence interval for a mean', near(row('Confidence interval for a mean', { m: 50, s: 8, n: 64, c: 95 }, 'Margin of error'), 1.96));
ok('sample size for a proportion', num('Sample size for a proportion', { e: 3, c: 95, p: 50 }) === 1068);
ok('Bayes: 1% prior, 90% sensitivity, 5% false positive', near(row('Bayes’ theorem', { pa: 1, pb: 90, pn: 5 }, 'P(A given B) %'), 15.3846, 1e-4));
ok('two dice make 7 in 6 ways', row('Dice sum probability', { d: 2, t: 7, f: 6 }, 'Ways') === 6);
ok('birthday paradox at 23', near(num('Birthday paradox', { n: 23 }), 50.7297, 1e-3));
ok('coupon collector n=10', near(num('Coupon collector', { n: 10 }), 29.2897, 1e-3));
ok('chi-square', near(row('Chi-square statistic', { o: '18,22,30,30', e: '25,25,25,25' }, 'Chi-square'), 4.32));

/* ---- geometry ---- */
ok('circle area', near(row('Circle from radius', { r: 5 }, 'Area'), 78.5398, 1e-5));
ok('Heron 7,8,9', near(row('Triangle from three sides (Heron)', { a: 7, b: 8, c: 9 }, 'Area'), Math.sqrt(720)));
ok('triangle angles sum to 180', near(row('Triangle angles from three sides', { a: 7, b: 8, c: 9 }, 'Angle A') + row('Triangle angles from three sides', { a: 7, b: 8, c: 9 }, 'Angle B') + row('Triangle angles from three sides', { a: 7, b: 8, c: 9 }, 'Angle C'), 180));
ok('right triangle 3-4-5', row('Right triangle solver', { a: 3, b: 4 }, 'Hypotenuse') === 5);
ok('shoelace area of 4 by 3 rectangle', num('Polygon area from coordinates', { x: '0,4,4,0', y: '0,0,3,3' }) === 12);
ok('regular hexagon side 4', near(row('Regular polygon', { n: 6, s: 4 }, 'Area'), 41.5692, 1e-5));
ok('octagon interior angle', row('Polygon angles and diagonals', { n: 8 }, 'Interior angle') === 135);
ok('sphere volume', near(row('Sphere', { r: 5 }, 'Volume'), 523.5988, 1e-5));
ok('cylinder volume', near(row('Cylinder', { r: 3, h: 10 }, 'Volume'), 282.7433, 1e-5));
ok('cone frustum volume', near(row('Cone frustum', { R: 6, r: 3, h: 8 }, 'Volume'), 527.7876, 1e-5));
ok('cuboid diagonal', near(row('Cuboid (box)', { l: 5, w: 4, h: 3 }, 'Space diagonal'), Math.sqrt(50)));
ok('circle through (0,0),(4,0),(0,3) has radius 2.5', row('Circle through three points', { x1: 0, y1: 0, x2: 4, y2: 0, x3: 0, y3: 3 }, 'Radius') === 2.5);
ok('great-circle New York to London', near(row('Great-circle distance', {}, 'Kilometres'), 5570, 0.01));
ok('half-full horizontal tank', near(row('Partly filled horizontal tank', { r: 1, l: 3, d: 1 }, 'Percent full'), 50, 1e-6));

/* ---- physics and science ---- */
ok('free fall from 45 m takes about 3.03 s', near(row('Free fall', { h: 45 }, 'Fall time (s)'), 3.0289, 1e-3));
ok('projectile range at 45 degrees', near(row('Projectile motion', { v: 30, a: 45, h: 0 }, 'Range'), 91.77, 1e-3));
ok('escape velocity of Earth', near(num('Escape velocity'), 11186, 2e-3));
ok('low Earth orbit period about 92 minutes', near(row('Orbital speed and period', {}, 'Period (minutes)'), 92.4, 0.01));
ok('Ohm 12 V over 40 ohm', near(row('Ohm’s law', { v: 12, r: 40 }, 'Current (A)'), 0.3));
ok('resistors in parallel', near(row('Resistors in series and parallel', { r: '100,100' }, 'Parallel'), 50));
ok('time dilation at 0.8c', near(row('Time dilation', { v: 0.8, t: 10 }, 'Lorentz factor'), 1.66667, 1e-5));
ok('photon at 550 nm is about 2.25 eV', near(row('Photon energy', { w: 550 }, 'Electron volts'), 2.2543, 1e-3));
ok('pendulum 1 m is about 2.006 s', near(num('Pendulum period', { l: 1 }), 2.0064, 1e-3));
ok('Carnot efficiency', num('Carnot efficiency', { h: 600, c: 300 }) === 50);
ok('molar mass of Ca(OH)2', near(row('Molar mass of a formula', { f: 'Ca(OH)2' }, 'Molar mass (g/mol)'), 74.092, 1e-5));
ok('molar mass of water', near(row('Molar mass of a formula', { f: 'H2O' }, 'Molar mass (g/mol)'), 18.015, 1e-5));
ok('molar mass of glucose', near(row('Molar mass of a formula', { f: 'C6H12O6' }, 'Molar mass (g/mol)'), 180.156, 1e-4));
err = ''; try { run('Molar mass of a formula', { f: 'Xx2' }); } catch (e) { err = e.message; }
ok('unknown element is reported', /Unknown element/.test(err), err);
ok('pH of 1e-4', row('pH from hydrogen ion concentration', { h: 0.0001 }, 'pH') === 4);
ok('dilution C1V1=C2V2', row('Dilution (C1V1 = C2V2)', { c1: 12, c2: 1, v2: 500 }, 'Stock to take') === 500 / 12);
ok('half-life: one half-life leaves half', near(row('Radioactive decay', { n: 1000, h: 8, t: 8 }, 'Remaining'), 500));

/* ---- finance ---- */
ok('loan payment 250k at 6.5% for 30 years', near(row('Loan payment', { p: 250000, r: 6.5, y: 30 }, 'Monthly payment'), 1580.17, 1e-4));
ok('compound interest', near(row('Compound interest', { p: 5000, r: 4.5, t: 10, n: 12 }, 'Final amount'), 5000 * (1 + 0.045 / 12) ** 120));
ok('CAGR', near(num('Compound annual growth rate (CAGR)', { a: 10000, b: 18500, t: 6 }), 10.798, 1e-3));
ok('effective annual rate of 6% monthly', near(num('APR to effective annual rate', { r: 6, n: 12 }), 6.1678, 1e-4));
ok('NPV', near(num('Net present value', { r: 8, c: '-10000,3000,4000,5000,3000' }), [-10000, 3000, 4000, 5000, 3000].reduce((s, x, i) => s + x / 1.08 ** i, 0), 1e-9));
ok('IRR makes NPV zero', (() => { const r = num('Internal rate of return', { c: '-10000,3000,4000,5000,3000' }) / 100; return Math.abs([-10000, 3000, 4000, 5000, 3000].reduce((s, x, i) => s + x / (1 + r) ** i, 0)) < 0.01; })());
ok('break-even units', row('Break-even units', { f: 12000, p: 25, c: 10 }, 'Units') === 800);
ok('markup and margin', row('Markup and margin', { c: 60, p: 80 }, 'Margin %') === 25);
ok('two discounts', near(row('Sale price after discounts', { p: 120, d: 30, e: 10 }, 'Final price'), 75.6));
ok('tip and split', near(row('Tip and split the bill', { b: 80, t: 20, n: 4 }, 'Each pays'), 24));
ok('bond at a higher yield is cheaper than par', num('Bond price', { f: 1000, c: 5, y: 6, n: 10 }) < 1000);
ok('credit card payoff rejects a payment below the interest', (() => { try { run('Credit card payoff time', { b: 4000, a: 21, p: 50 }); return false; } catch (e) { return /interest/.test(e.message); } })());
ok('extra payments shorten the loan', row('Payoff time with extra payments', { p: 250000, r: 6.5, y: 30, x: 300 }, 'Months to pay off') < 360);

/* ---- dates and time ---- */
ok('27 Nov 2026 is a Friday', text('Weekday of a date', { d: '2026-11-27' }) === 'Friday');
ok('ISO week 48', row('Day of the year and week number', { d: '2026-11-27' }, 'ISO week') === 48);
ok('day of year 331', row('Day of the year and week number', { d: '2026-11-27' }, 'Day of year') === 331);
ok('90 days after 27 Nov 2026', /^2027-02-25/.test(text('Add days to a date', { d: '2026-11-27', n: 90 })));
ok('add one month to 31 Jan clamps to 28 Feb', /^2027-02-28/.test(text('Add months to a date', { d: '2027-01-31', n: 1 })));
ok('358 days from 1 Jan to 25 Dec', row('Days between two dates', { a: '2026-01-01', b: '2026-12-25' }, 'Days') === 358);
ok('age in years, months, days', text('Years, months and days between', { a: '1990-05-17', b: '2026-11-27' }) === '36 years, 6 months, 10 days');
ok('weekdays in November 2026 up to the 27th', num('Weekdays between two dates', { a: '2026-11-02', b: '2026-11-27' }) === 20);
ok('add 10 working days', /^2026-12-11/.test(text('Add working days', { d: '2026-11-27', n: 10 })));
ok('Sundays in 2026', num('Count a weekday in a range', { a: '2026-01-01', b: '2026-12-31', w: 'Sunday' }) === 52);
ok('2028 is a leap year', row('Leap year check', { y: 2028 }, 'Leap year') === 'Yes' && text('Leap year check', { y: 2028 }).startsWith('Yes'));
ok('days in February 2028', num('Days in a month', { y: 2028, m: 2 }) === 29);
ok('4th Thursday of November 2026 (US Thanksgiving)', text('Nth weekday of a month', { y: 2026, m: 11, w: 'Thursday', n: 4 }) === '2026-11-26');
ok('Easter 2027', text('Easter Sunday', { y: 2027 }) === '2027-03-28');
ok('Easter 2026', text('Easter Sunday', { y: 2026 }) === '2026-04-05');
ok('Julian day of 2000-01-01', num('Julian day number', { d: '2000-01-01' }) === 2451544.5);
ok('Unix time', num('Unix timestamp from a date', { d: '2026-11-27', t: '00:00:00' }) === Date.UTC(2026, 10, 27) / 1000);
ok('date from a Unix timestamp', /2027-01-15 08:00:00 UTC/.test(text('Date from a Unix timestamp', { s: 1800000000 })));
ok('time past midnight', /^01:35/.test(text('Add hours and minutes to a time', { t: '23:45', h: 1, m: 50 })));
ok('overnight duration', row('Time between two clock times', { a: '22:30', b: '06:15' }, 'Minutes') === 465);
ok('decimal hours', text('Decimal hours to hours and minutes', { h: 7.75 }) === '7 h 45 min');
ok('pace of 10 km in 52:30', row('Pace and speed', { d: 10, m: 52, s: 30 }, 'Pace per km') === '5:15');

/* ---- code and colour ---- */
ok('255 in hex', row('Decimal to binary, octal, hex', { n: 255 }, 'Hex') === 'FF');
ok('two’s complement of -42 in 8 bits', row('Two’s complement', { n: -42, b: '8' }, 'Binary') === '11010110');
ok('bitwise 12 and 10', row('Bitwise operations', { a: 12, b: 10 }, 'A AND B') === 8 && row('Bitwise operations', { a: 12, b: 10 }, 'A XOR B') === 6);
ok('set bits in 255', num('Count the set bits', { n: 255 }) === 8);
ok('subnet 192.168.10.77/26', row('Subnet from CIDR', { ip: '192.168.10.77', c: 26 }, 'Network') === '192.168.10.64' && row('Subnet from CIDR', { ip: '192.168.10.77', c: 26 }, 'Broadcast') === '192.168.10.127' && row('Subnet from CIDR', { ip: '192.168.10.77', c: 26 }, 'Usable hosts') === 62);
ok('mask 255.255.248.0 is /21', text('Subnet mask to prefix length', { m: '255.255.248.0' }) === '/21');
ok('10.0.0.1 as a number', num('IPv4 address to a number', { ip: '10.0.0.1' }) === 167772161);
ok('hex colour to RGB', row('Hex colour to RGB and HSL', { c: '#2f5bea' }, 'RGB') === '47, 91, 234');
ok('RGB to hex', text('RGB to hex', { r: 47, g: 91, b: 234 }) === '#2F5BEA');
ok('contrast of near-black on white is above 17', row('Colour contrast ratio', { a: '#111318', b: '#ffffff' }, 'Ratio') > 17);
ok('black on white is 21', row('Colour contrast ratio', { a: '#000', b: '#fff' }, 'Ratio') === 21);
ok('Base64 encode', text('Base64 encode', { t: 'Hello, world' }) === 'SGVsbG8sIHdvcmxk');
ok('Base64 round trip with accents', text('Base64 decode', { t: text('Base64 encode', { t: 'café ✓' }) }) === 'café ✓');
ok('text to binary and back', text('Binary to text', { b: text('Text to binary', { t: 'Hi!' }) }) === 'Hi!');
ok('percent-encode round trip', text('Decode a percent-encoded string', { t: text('Percent-encode for a URL', { t: 'a b&c=d/e' }) }) === 'a b&c=d/e');
ok('Luhn check', /Valid/.test(text('Luhn check (card numbers)', { n: '4539578763621486' })) && /not match/.test(text('Luhn check (card numbers)', { n: '4539578763621487' })));
ok('ISBN-13 check', /Valid ISBN-13/.test(text('ISBN check', { n: '978-0-306-40615-7' })));
ok('float32 breakdown of -6.25', row('32-bit float breakdown', { x: -6.25 }, 'Hex') === '0xC0C80000');
ok('file size units', row('Human-readable file size', { b: 1048576 }, 'Binary') === '1 MiB');
ok('dice rolls stay in range', (() => { for (let i = 0; i < 200; i++) { const t = row('Roll dice', { n: 2, s: 6 }, 'Total'); if (t < 2 || t > 12) return false; } return true; })());
ok('text statistics counts words', row('Text statistics', { t: 'one two three' }, 'Words') === 3);

/* ---- everyday ---- */
ok('BMI', near(row('Body mass index', { w: 70, h: 175 }, 'BMI'), 22.857, 1e-4));
ok('BMR for a 35-year-old man', row('Basal metabolic rate', { w: 70, h: 175, a: 35, s: 'Male' }, 'BMR (kcal/day)') === 1623.75);
ok('heart rate max', row('Heart rate zones', { a: 40 }, 'Estimated max') === 180);
ok('due date 280 days on', text('Pregnancy due date', { d: '2026-09-01' }) === '2027-06-08');
ok('fuel economy 32 mpg', near(row('Fuel economy: mpg and L/100 km', { m: 32 }, 'L/100 km'), 7.3505, 1e-3));
ok('paint for a room', near(row('Paint needed for a room', {}, 'Litres'), 7.4, 1e-9));
ok('best unit price picks the cheapest', row('Best unit price', { p: '3.49,5.99,8.5', q: '500,900,1500' }, 'Cheapest is option') === 3);
ok('screen PPI of 2560x1440 at 27 inches', near(row('Screen size and pixel density', {}, 'PPI'), 108.79, 1e-3));
ok('dew point', near(num('Dew point', { t: 25, h: 60 }), 16.69, 1e-3));

/* ---- extra conversions ---- */
ok('100 N·m in lbf·ft', near(row('Torque converter', { x: 100, u: 'N·m' }, 'lbf·ft'), 73.7562, 1e-4));
ok('1 hp in watts', near(row('Power converter', { x: 1, u: 'hp (mechanical)' }, 'W'), 745.69987, 1e-5));
ok('12 pt is 16 px', near(row('Typography converter', { x: 12, u: 'pt' }, 'px'), 16));
ok('100 Mbit/s is 12.5 MB/s', near(row('Data rate converter', { x: 100, u: 'Mbit/s' }, 'MB/s'), 12.5));
ok('1 US cup is about 236.6 ml', near(row('Cooking volume converter', { x: 1, u: 'cup (US)' }, 'ml'), 236.588, 1e-4));
ok('180 C is gas mark 4', row('Oven temperature', { c: 180 }, 'Gas mark (nearest)') === 4);
ok('DMS to decimal', near(num('Degrees, minutes, seconds to decimal', { d: 40, m: 26, s: 46 }), 40.446111, 1e-6));
ok('decimal to DMS', /^40° 26′ 46\.\d+″$/.test(text('Decimal degrees to degrees, minutes, seconds', { x: 40.446195 })));
ok('Beaufort 40 km/h', row('Wind speed and Beaufort scale', { x: 40 }, 'Beaufort') === 6);

/* ---- panel (needs the browser; covered by the stub page test) ---- */
console.log((fail ? 'FAILED' : 'OK') + ': ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
