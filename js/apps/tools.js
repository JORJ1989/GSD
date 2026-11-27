/* Tools: 100+ offline utilities (text, developer, math, finance, health, dates, generators, design).
   Each tool is data: {id, name, cat, desc, inputs, run(values) -> string | {html, text}} or {custom(box) -> cleanup}. */
(function () {
  'use strict';
  const U = K.util, UI = K.ui, esc = U.esc;
  const T = [];
  const add = (cat, id, name, desc, inputs, run) => T.push({ cat, id, name, desc, inputs, run });
  const custom = (cat, id, name, desc, fn) => T.push({ cat, id, name, desc, inputs: [], custom: fn });

  /* ---------- helpers ---------- */
  const txt = (n, label, v = '', o = {}) => Object.assign({ n, label, type: 'textarea', v }, o);
  const line = (n, label, v = '', o = {}) => Object.assign({ n, label, type: 'text', v }, o);
  const num = (n, label, v = 0, o = {}) => Object.assign({ n, label, type: 'number', v }, o);
  const pick = (n, label, options, v) => ({ n, label, type: 'select', options, v: v === undefined ? (Array.isArray(options[0]) ? options[0][0] : options[0]) : v });
  const chk = (n, label, v = false) => ({ n, label, type: 'checkbox', v });
  const date = (n, label, v) => ({ n, label, type: 'date', v: v || U.today() });
  const fmt = (v, d = 4) => (typeof v === 'number' && isFinite(v) ? parseFloat(v.toFixed(d)).toLocaleString(undefined, { maximumFractionDigits: d }) : String(v));
  const money = (v) => (isFinite(v) ? (K.pref('sheetsCurrency') || '$') + v.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '—');
  const kv = (rows) => ({ html: '<table class="tool-kv">' + rows.map(([k, v]) => '<tr><th>' + esc(k) + '</th><td>' + esc(v) + '</td></tr>').join('') + '</table>', text: rows.map(([k, v]) => k + ': ' + v).join('\n') });
  const lines = (s) => String(s).split(/\r?\n/);
  const words = (s) => String(s).match(/[\p{L}\p{N}'’-]+/gu) || [];
  const rnd = (n) => { const a = new Uint32Array(1); crypto.getRandomValues(a); return a[0] % n; };
  const shuffle = (arr) => { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const gcd = (a, b) => { a = Math.abs(a); b = Math.abs(b); while (b) [a, b] = [b, a % b]; return a; };
  const utf8 = (s) => new TextEncoder().encode(s);
  const b64enc = (s) => { let b = ''; utf8(s).forEach((x) => (b += String.fromCharCode(x))); return btoa(b); };
  const b64dec = (s) => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/\s/g, '').replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0)));
  const hexToRgb = (h) => { h = String(h).trim().replace(/^#/, ''); if (h.length === 3) h = h.split('').map((c) => c + c).join(''); if (!/^[0-9a-f]{6}$/i.test(h)) throw new Error('Use a hex color like #2f5bea'); return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)); };
  const rgbToHex = (r, g, b) => '#' + [r, g, b].map((x) => U.pad(Math.round(U.clamp(x, 0, 255)).toString(16))).join('');
  const rgbToHsl = (r, g, b) => { r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b); let h = 0, s2 = 0; const l = (mx + mn) / 2; if (mx !== mn) { const d = mx - mn; s2 = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn); h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; } return [Math.round(h), Math.round(s2 * 100), Math.round(l * 100)]; };
  const hslToRgb = (h, s2, l) => { s2 /= 100; l /= 100; const k = (n) => (n + h / 30) % 12; const a = s2 * Math.min(l, 1 - l); const f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1))); return [f(0) * 255, f(8) * 255, f(4) * 255]; };
  const lum = (rgb) => { const c = rgb.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
  const swatch = (hex) => '<span class="tool-sw" style="background:' + esc(hex) + '"></span>';

  /* SHA-256 (FIPS 180-4), pure JS */
  const sha256 = (msg) => {
    const K2 = [0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070, 0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2];
    const bytes = utf8(msg);
    const len = bytes.length, bitLen = len * 8;
    const total = ((len + 9 + 63) >> 6) << 6;
    const buf = new Uint8Array(total);
    buf.set(bytes); buf[len] = 0x80;
    const dv = new DataView(buf.buffer);
    dv.setUint32(total - 4, bitLen >>> 0); dv.setUint32(total - 8, Math.floor(bitLen / 2 ** 32));
    let h = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
    const w = new Uint32Array(64);
    const ror = (x, n) => (x >>> n) | (x << (32 - n));
    for (let o = 0; o < total; o += 64) {
      for (let i = 0; i < 16; i++) w[i] = dv.getUint32(o + i * 4);
      for (let i = 16; i < 64; i++) { const s0 = ror(w[i - 15], 7) ^ ror(w[i - 15], 18) ^ (w[i - 15] >>> 3); const s1 = ror(w[i - 2], 17) ^ ror(w[i - 2], 19) ^ (w[i - 2] >>> 10); w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0; }
      let [a, b, c, d, e, f, g, hh] = h;
      for (let i = 0; i < 64; i++) {
        const S1 = ror(e, 6) ^ ror(e, 11) ^ ror(e, 25), ch = (e & f) ^ (~e & g), t1 = (hh + S1 + ch + K2[i] + w[i]) >>> 0;
        const S0 = ror(a, 2) ^ ror(a, 13) ^ ror(a, 22), mj = (a & b) ^ (a & c) ^ (b & c), t2 = (S0 + mj) >>> 0;
        hh = g; g = f; f = e; e = (d + t1) >>> 0; d = c; c = b; b = a; a = (t1 + t2) >>> 0;
      }
      h = h.map((x, i) => (x + [a, b, c, d, e, f, g, hh][i]) >>> 0);
    }
    return h.map((x) => x.toString(16).padStart(8, '0')).join('');
  };
  K.sha256 = sha256;

  const LOREM = 'lorem ipsum dolor sit amet consectetur adipiscing elit sed do eiusmod tempor incididunt ut labore et dolore magna aliqua ut enim ad minim veniam quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat duis aute irure dolor in reprehenderit in voluptate velit esse cillum dolore eu fugiat nulla pariatur excepteur sint occaecat cupidatat non proident sunt in culpa qui officia deserunt mollit anim id est laborum'.split(' ');
  const WORDLIST = 'acorn amber anchor apple arrow atlas autumn badge bamboo banjo barrel basil beacon berry bison blossom breeze bridge brook cactus camel candle canyon carbon cedar cello cherry cider cinder clover cobalt comet coral cotton crane crystal daisy delta denim dune eagle echo ember fable falcon fern fiddle flint forest fossil galaxy garnet ginger glacier granite harbor hazel heron honey island ivory jade jasper juniper kayak kettle lagoon lantern lemon lilac linen lotus magnet maple marble meadow mesa mint monsoon moss nectar nickel nova oasis olive onyx orbit otter paddle pebble pepper pine planet plum pollen prairie quartz quill raven reef ribbon river robin saffron sage salmon sapphire satin sierra silver sparrow spruce summit sunset thistle thunder tiger timber topaz tulip tundra velvet violet walnut willow winter yarrow zephyr'.split(' ');
  const MORSE = { a: '.-', b: '-...', c: '-.-.', d: '-..', e: '.', f: '..-.', g: '--.', h: '....', i: '..', j: '.---', k: '-.-', l: '.-..', m: '--', n: '-.', o: '---', p: '.--.', q: '--.-', r: '.-.', s: '...', t: '-', u: '..-', v: '...-', w: '.--', x: '-..-', y: '-.--', z: '--..', 0: '-----', 1: '.----', 2: '..---', 3: '...--', 4: '....-', 5: '.....', 6: '-....', 7: '--...', 8: '---..', 9: '----.', '.': '.-.-.-', ',': '--..--', '?': '..--..', '!': '-.-.--', '/': '-..-.', '@': '.--.-.', '-': '-....-', ':': '---...', "'": '.----.', '(': '-.--.', ')': '-.--.-', '&': '.-...', '=': '-...-', '+': '.-.-.' };
  const ONES = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
  const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
  const toWords = (n) => {
    if (n < 0) return 'minus ' + toWords(-n);
    if (n < 20) return ONES[n];
    if (n < 100) return TENS[Math.floor(n / 10)] + (n % 10 ? '-' + ONES[n % 10] : '');
    if (n < 1000) return ONES[Math.floor(n / 100)] + ' hundred' + (n % 100 ? ' and ' + toWords(n % 100) : '');
    const scales = [[1e12, 'trillion'], [1e9, 'billion'], [1e6, 'million'], [1e3, 'thousand']];
    for (const [v, nm] of scales) if (n >= v) return toWords(Math.floor(n / v)) + ' ' + nm + (n % v ? (n % v < 100 ? ' and ' : ' ') + toWords(n % v) : '');
    return String(n);
  };
  const ROMAN = [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']];
  const syllables = (w) => { w = w.toLowerCase().replace(/[^a-z]/g, ''); if (w.length <= 3) return 1; w = w.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, '').replace(/^y/, ''); return Math.max(1, (w.match(/[aeiouy]{1,2}/g) || []).length); };
  const csvToRows = (s) => U.csvParse(String(s).trim());
  const diffDays = (a, b) => Math.round((U.parseYmd(b) - U.parseYmd(a)) / 86400000);
  const isoWeek = (d) => { const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())); const dn = t.getUTCDay() || 7; t.setUTCDate(t.getUTCDate() + 4 - dn); const y0 = new Date(Date.UTC(t.getUTCFullYear(), 0, 1)); return Math.ceil(((t - y0) / 86400000 + 1) / 7); };
  const tzList = () => { try { return Intl.supportedValuesOf('timeZone'); } catch (e) { return ['UTC', 'Europe/London', 'Europe/Paris', 'Europe/Berlin', 'America/New_York', 'America/Chicago', 'America/Denver', 'America/Los_Angeles', 'America/Sao_Paulo', 'Asia/Tokyo', 'Asia/Shanghai', 'Asia/Kolkata', 'Asia/Dubai', 'Asia/Singapore', 'Australia/Sydney', 'Pacific/Auckland']; } };
  const localTz = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'; } catch (e) { return 'UTC'; } };

  /* ================= TEXT ================= */
  const C1 = 'Text';
  add(C1, 'word-count', 'Word counter', 'Words, characters, sentences, paragraphs', [txt('t', 'Text', 'Paste or type text here. It counts as you type.')], (v) => {
    const t = v.t, w = words(t);
    return kv([['Words', w.length], ['Characters', t.length], ['Characters (no spaces)', t.replace(/\s/g, '').length], ['Sentences', (t.match(/[^.!?]+[.!?]+/g) || (t.trim() ? [t] : [])).length], ['Paragraphs', t.split(/\n\s*\n/).filter((p) => p.trim()).length], ['Lines', t ? lines(t).length : 0], ['Unique words', new Set(w.map((x) => x.toLowerCase())).size], ['Reading time', Math.max(1, Math.round(w.length / 220)) + ' min']]);
  });
  add(C1, 'case', 'Case converter', 'UPPER, lower, Title, camelCase, snake_case…', [txt('t', 'Text', 'Hello wonderful world'), pick('m', 'Convert to', [['upper', 'UPPER CASE'], ['lower', 'lower case'], ['title', 'Title Case'], ['sentence', 'Sentence case'], ['camel', 'camelCase'], ['pascal', 'PascalCase'], ['snake', 'snake_case'], ['kebab', 'kebab-case'], ['constant', 'CONSTANT_CASE'], ['alt', 'aLtErNaTiNg']], 'title')], (v) => {
    const t = v.t, parts = (t.match(/[\p{L}\p{N}]+/gu) || []).map((w) => w.toLowerCase());
    const cap = (w) => w.charAt(0).toUpperCase() + w.slice(1);
    return { upper: t.toUpperCase(), lower: t.toLowerCase(), title: t.toLowerCase().replace(/(^|[\s\-("'])(\p{L})/gu, (m, a, b) => a + b.toUpperCase()), sentence: t.toLowerCase().replace(/(^\s*|[.!?]\s+)(\p{L})/gu, (m, a, b) => a + b.toUpperCase()), camel: parts.map((w, i) => (i ? cap(w) : w)).join(''), pascal: parts.map(cap).join(''), snake: parts.join('_'), kebab: parts.join('-'), constant: parts.join('_').toUpperCase(), alt: Array.from(t).map((c, i) => (i % 2 ? c.toUpperCase() : c.toLowerCase())).join('') }[v.m];
  });
  add(C1, 'slugify', 'Slug generator', 'URL-friendly slug from any title', [line('t', 'Title', 'Ünïcode Title: 10 Tips & Tricks!'), pick('sep', 'Separator', ['-', '_', '.'])], (v) => v.t.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, v.sep).replace(new RegExp('^\\' + v.sep + '+|\\' + v.sep + '+$', 'g'), ''));
  add(C1, 'reverse', 'Reverse text', 'Reverse characters, words or lines', [txt('t', 'Text', 'stressed desserts'), pick('m', 'Reverse', [['chars', 'Characters'], ['words', 'Words'], ['lines', 'Lines']])], (v) => (v.m === 'chars' ? Array.from(v.t).reverse().join('') : v.m === 'words' ? v.t.split(/(\s+)/).reverse().join('') : lines(v.t).reverse().join('\n')));
  add(C1, 'sort-lines', 'Sort lines', 'Alphabetical, numeric, by length', [txt('t', 'Lines', 'banana\napple\nCherry\n10\n9'), pick('m', 'Order', [['az', 'A → Z'], ['za', 'Z → A'], ['num', 'Numeric'], ['len', 'By length']]), chk('ci', 'Ignore case', true), chk('u', 'Remove duplicates')], (v) => {
    let l = lines(v.t);
    if (v.u) { const s = new Set(); l = l.filter((x) => { const k = v.ci ? x.toLowerCase() : x; return s.has(k) ? false : s.add(k); }); }
    const cmp = { az: (a, b) => (v.ci ? a.localeCompare(b, undefined, { sensitivity: 'base' }) : a < b ? -1 : a > b ? 1 : 0), za: (a, b) => -cmp.az(a, b), num: (a, b) => (parseFloat(a) || 0) - (parseFloat(b) || 0), len: (a, b) => a.length - b.length };
    return l.sort(cmp[v.m]).join('\n');
  });
  add(C1, 'dedupe', 'Remove duplicate lines', 'Keep the first occurrence of each line', [txt('t', 'Lines', 'one\ntwo\none\nthree\ntwo'), chk('ci', 'Ignore case'), chk('tr', 'Trim before comparing', true)], (v) => { const s = new Set(); const out = lines(v.t).filter((x) => { let k = v.tr ? x.trim() : x; if (v.ci) k = k.toLowerCase(); return s.has(k) ? false : s.add(k); }); return out.join('\n'); });
  add(C1, 'whitespace', 'Clean whitespace', 'Trim lines, collapse spaces, drop empty lines', [txt('t', 'Text', '  too   many    spaces  \n\n\n  and blank lines  '), chk('trim', 'Trim each line', true), chk('collapse', 'Collapse repeated spaces', true), chk('empty', 'Remove empty lines', true), chk('tabs', 'Tabs to spaces')], (v) => { let l = lines(v.t); if (v.tabs) l = l.map((x) => x.replace(/\t/g, '  ')); if (v.collapse) l = l.map((x) => x.replace(/[ \t]{2,}/g, ' ')); if (v.trim) l = l.map((x) => x.trim()); if (v.empty) l = l.filter((x) => x.trim()); return l.join('\n'); });
  add(C1, 'replace', 'Find and replace', 'Plain text or regular expressions', [txt('t', 'Text', 'The cat sat on the mat.'), line('f', 'Find', 'at'), line('r', 'Replace with', 'og'), chk('rx', 'Regular expression'), chk('ci', 'Ignore case')], (v) => { if (!v.f) return v.t; const re = new RegExp(v.rx ? v.f : v.f.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g' + (v.ci ? 'i' : '')); const n = (v.t.match(re) || []).length; return { text: v.t.replace(re, v.r), html: '<div class="muted sm">' + n + ' replacement' + (n === 1 ? '' : 's') + '</div><pre>' + esc(v.t.replace(re, v.r)) + '</pre>' }; });
  add(C1, 'line-numbers', 'Number lines', 'Prefix each line with its number', [txt('t', 'Text', 'first\nsecond\nthird'), num('start', 'Start at', 1), line('sep', 'Separator', '. '), chk('skip', 'Skip empty lines')], (v) => { let n = v.start; return lines(v.t).map((x) => (v.skip && !x.trim() ? x : n++ + v.sep + x)).join('\n'); });
  add(C1, 'diff', 'Text diff', 'Line-by-line comparison of two texts', [txt('a', 'Original', 'apple\nbanana\ncherry\ndate'), txt('b', 'Changed', 'apple\nblueberry\ncherry\ndate\nelderberry')], (v) => {
    const a = lines(v.a), b = lines(v.b), n = a.length, m = b.length;
    const L = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
    for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = a[i] === b[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
    const out = []; let i = 0, j = 0;
    while (i < n && j < m) { if (a[i] === b[j]) { out.push([' ', a[i]]); i++; j++; } else if (L[i + 1][j] >= L[i][j + 1]) out.push(['-', a[i++]]); else out.push(['+', b[j++]]); }
    while (i < n) out.push(['-', a[i++]]); while (j < m) out.push(['+', b[j++]]);
    const ad = out.filter((x) => x[0] === '+').length, rm = out.filter((x) => x[0] === '-').length;
    return { text: out.map((x) => x[0] + ' ' + x[1]).join('\n'), html: '<div class="muted sm">+' + ad + ' added · −' + rm + ' removed</div><pre class="tool-diff">' + out.map((x) => '<span class="d' + (x[0] === '+' ? 'a' : x[0] === '-' ? 'r' : '') + '">' + esc(x[0] + ' ' + x[1]) + '</span>').join('\n') + '</pre>' };
  });
  add(C1, 'word-freq', 'Word frequency', 'Most common words', [txt('t', 'Text', 'the quick brown fox jumps over the lazy dog the end'), num('top', 'Show top', 15), chk('stop', 'Ignore common words', true)], (v) => {
    const STOP = new Set('a an and are as at be but by for from has have he her his i if in is it its of on or our she so that the their them they this to was we were what when which who will with you your'.split(' '));
    const c = {}; words(v.t).forEach((w) => { w = w.toLowerCase(); if (v.stop && STOP.has(w)) return; c[w] = (c[w] || 0) + 1; });
    const list = Object.entries(c).sort((a, b) => b[1] - a[1]).slice(0, Math.max(1, v.top));
    return kv(list.length ? list : [['(no words)', '']]);
  });
  add(C1, 'accents', 'Remove accents', 'Strip diacritics: café → cafe', [txt('t', 'Text', 'Crème brûlée à la façon de Zoë')], (v) => v.t.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ß/g, 'ss').replace(/æ/g, 'ae').replace(/ø/g, 'o').replace(/Ø/g, 'O').replace(/ł/g, 'l'));
  add(C1, 'shuffle-lines', 'Shuffle lines', 'Random order of lines', [txt('t', 'Lines', 'Ana\nBen\nChloe\nDev\nEmi')], (v) => shuffle(lines(v.t).filter((x) => x !== '')).join('\n'));
  add(C1, 'wrap', 'Wrap text', 'Hard-wrap lines at a column width', [txt('t', 'Text', LOREM.slice(0, 40).join(' ')), num('w', 'Width', 40)], (v) => lines(v.t).map((l) => { const out = []; let cur = ''; l.split(/\s+/).forEach((w) => { if ((cur + ' ' + w).trim().length > v.w && cur) { out.push(cur); cur = w; } else cur = (cur + ' ' + w).trim(); }); out.push(cur); return out.join('\n'); }).join('\n'));
  add(C1, 'emails', 'Extract emails', 'Find every email address in text', [txt('t', 'Text', 'Contact ana@example.com or support@gsd.local, cc: marcus.lee@example.org'), chk('u', 'Unique only', true)], (v) => { let l = v.t.match(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g) || []; if (v.u) l = Array.from(new Set(l.map((x) => x.toLowerCase()))); return l.join('\n') || '(none found)'; });
  add(C1, 'urls', 'Extract links', 'Find every URL in text', [txt('t', 'Text', 'See https://developer.mozilla.org/ and http://example.com/page?x=1 for details.'), chk('u', 'Unique only', true)], (v) => { let l = v.t.match(/\bhttps?:\/\/[^\s<>"')\]]+/g) || []; if (v.u) l = Array.from(new Set(l)); return l.join('\n') || '(none found)'; });
  add(C1, 'split-join', 'Split and join', 'Change delimiters: lines ↔ commas ↔ tabs', [txt('t', 'Text', 'red, green, blue'), line('from', 'Split on', ','), line('to', 'Join with (\\n = new line)', '\\n'), chk('trim', 'Trim items', true)], (v) => { const dec = (s) => s.replace(/\\n/g, '\n').replace(/\\t/g, '\t'); let parts = v.t.split(dec(v.from || '\n')); if (v.trim) parts = parts.map((x) => x.trim()).filter(Boolean); return parts.join(dec(v.to)); });
  add(C1, 'count-substr', 'Count occurrences', 'How often a word or phrase appears', [txt('t', 'Text', 'She sells sea shells by the sea shore.'), line('q', 'Find', 'sea'), chk('ci', 'Ignore case', true), chk('w', 'Whole words only')], (v) => { if (!v.q) return '0'; const re = new RegExp((v.w ? '\\b' : '') + v.q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + (v.w ? '\\b' : ''), 'g' + (v.ci ? 'i' : '')); return String((v.t.match(re) || []).length); });
  add(C1, 'readability', 'Readability score', 'Flesch reading ease and grade level', [txt('t', 'Text', 'The quick brown fox jumps over the lazy dog. Simple sentences are easier to read than long, winding, complicated ones that never seem to end.')], (v) => {
    const w = words(v.t), sents = Math.max(1, (v.t.match(/[.!?]+(\s|$)/g) || []).length), syl = w.reduce((s2, x) => s2 + syllables(x), 0);
    if (!w.length) return 'Enter some text';
    const ease = 206.835 - 1.015 * (w.length / sents) - 84.6 * (syl / w.length), grade = 0.39 * (w.length / sents) + 11.8 * (syl / w.length) - 15.59;
    return kv([['Reading ease', fmt(ease, 1) + ' (' + (ease >= 80 ? 'easy' : ease >= 60 ? 'plain' : ease >= 30 ? 'difficult' : 'very difficult') + ')'], ['Grade level', fmt(Math.max(0, grade), 1)], ['Words per sentence', fmt(w.length / sents, 1)], ['Syllables per word', fmt(syl / w.length, 2)]]);
  });
  add(C1, 'strip-html', 'Strip HTML tags', 'Plain text from HTML markup', [txt('t', 'HTML', '<h1>Title</h1><p>Some <b>bold</b> &amp; <i>italic</i> text.</p>')], (v) => { const d = new DOMParser().parseFromString(v.t, 'text/html'); d.querySelectorAll('script,style').forEach((x) => x.remove()); d.querySelectorAll('br').forEach((b) => b.replaceWith('\n')); d.querySelectorAll('p,div,h1,h2,h3,h4,li,tr').forEach((b) => b.append('\n')); return (d.body.textContent || '').replace(/\n{3,}/g, '\n\n').trim(); });

  /* ================= DEVELOPER ================= */
  const C2 = 'Developer';
  add(C2, 'base64', 'Base64', 'Encode or decode Base64 (UTF-8)', [txt('t', 'Input', 'Hello, GSD ✓'), pick('m', 'Mode', [['enc', 'Encode'], ['dec', 'Decode']])], (v) => (v.m === 'enc' ? b64enc(v.t) : b64dec(v.t)));
  add(C2, 'url-encode', 'URL encode', 'Percent-encode or decode text', [txt('t', 'Input', 'a b&c=d/é'), pick('m', 'Mode', [['enc', 'Encode component'], ['dec', 'Decode'], ['uri', 'Encode full URL']])], (v) => (v.m === 'enc' ? encodeURIComponent(v.t) : v.m === 'uri' ? encodeURI(v.t) : decodeURIComponent(v.t.replace(/\+/g, ' '))));
  add(C2, 'html-entities', 'HTML entities', 'Escape or unescape &lt; &gt; &amp;', [txt('t', 'Input', '<a href="x">Tom & Jerry</a>'), pick('m', 'Mode', [['enc', 'Escape'], ['dec', 'Unescape']])], (v) => { if (v.m === 'enc') return esc(v.t); const d = document.createElement('textarea'); d.innerHTML = v.t; return d.value; });
  add(C2, 'json', 'JSON formatter', 'Validate, pretty-print or minify JSON', [txt('t', 'JSON', '{"name":"GSD","apps":["docs","sheets"],"offline":true}', { rows: 8 }), pick('m', 'Output', [['2', 'Indent 2'], ['4', 'Indent 4'], ['tab', 'Tabs'], ['min', 'Minify']]), chk('sort', 'Sort keys')], (v) => {
    let o; try { o = JSON.parse(v.t); } catch (e) { return { html: '<div class="tool-err">Invalid JSON: ' + esc(e.message) + '</div>', text: 'Invalid JSON: ' + e.message }; }
    const sortK = (x) => (Array.isArray(x) ? x.map(sortK) : x && typeof x === 'object' ? Object.keys(x).sort().reduce((a, k) => ((a[k] = sortK(x[k])), a), {}) : x);
    if (v.sort) o = sortK(o);
    return JSON.stringify(o, null, v.m === 'min' ? 0 : v.m === 'tab' ? '\t' : +v.m);
  });
  add(C2, 'json-csv', 'JSON to CSV', 'Array of objects to CSV', [txt('t', 'JSON array', '[{"name":"Ana","role":"Design"},{"name":"Marcus","role":"Finance","city":"Portland"}]', { rows: 6 })], (v) => { const a = JSON.parse(v.t); const arr = Array.isArray(a) ? a : [a]; const cols = Array.from(new Set(arr.flatMap((o) => Object.keys(o || {})))); return U.csvStringify([cols].concat(arr.map((o) => cols.map((c) => (o[c] == null ? '' : typeof o[c] === 'object' ? JSON.stringify(o[c]) : o[c]))))); });
  add(C2, 'csv-json', 'CSV to JSON', 'CSV with a header row to JSON', [txt('t', 'CSV', 'name,role\nAna,Design\nMarcus,Finance', { rows: 6 }), chk('num', 'Convert numbers', true)], (v) => { const rows = csvToRows(v.t); const head = rows.shift() || []; return JSON.stringify(rows.filter((r) => r.some((x) => x !== '')).map((r) => head.reduce((o, h, i) => { const x = r[i] == null ? '' : r[i]; o[h] = v.num && x !== '' && !isNaN(+x) ? +x : x; return o; }, {})), null, 2); });
  add(C2, 'sha256', 'SHA-256 hash', 'Hex digest of text (computed locally)', [txt('t', 'Text', 'hello')], (v) => sha256(v.t));
  add(C2, 'crc32', 'CRC32 checksum', 'CRC-32 of UTF-8 text', [txt('t', 'Text', 'hello')], (v) => { const c = (K.exp && K.exp.crc32 ? K.exp.crc32(utf8(v.t)) : 0) >>> 0; return c.toString(16).padStart(8, '0') + '  (' + c + ')'; });
  add(C2, 'uuid', 'UUID generator', 'Random version 4 UUIDs', [num('n', 'How many', 5), chk('up', 'Uppercase'), chk('nod', 'No dashes')], (v) => Array.from({ length: U.clamp(v.n, 1, 500) }, () => { let u = crypto.randomUUID ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => { const r = rnd(16); return (c === 'x' ? r : (r & 3) | 8).toString(16); }); if (v.nod) u = u.replace(/-/g, ''); return v.up ? u.toUpperCase() : u; }).join('\n'));
  add(C2, 'regex', 'Regex tester', 'Test a regular expression and list matches', [line('re', 'Pattern', '(\\w+)@(\\w+)\\.com'), line('fl', 'Flags', 'g'), txt('t', 'Test text', 'ana@example.com, bob@test.com, nobody')], (v) => {
    let re; try { re = new RegExp(v.re, v.fl.includes('g') ? v.fl : v.fl + 'g'); } catch (e) { return { html: '<div class="tool-err">' + esc(e.message) + '</div>', text: e.message }; }
    const ms = Array.from(v.t.matchAll(re)).slice(0, 500);
    let last = 0, hl = '';
    ms.forEach((m) => { hl += esc(v.t.slice(last, m.index)) + '<mark>' + esc(m[0]) + '</mark>'; last = m.index + m[0].length; });
    hl += esc(v.t.slice(last));
    return { text: ms.map((m) => m[0]).join('\n'), html: '<div class="muted sm">' + ms.length + ' match' + (ms.length === 1 ? '' : 'es') + '</div><pre>' + hl + '</pre>' + (ms.length ? '<table class="tool-kv">' + ms.slice(0, 50).map((m, i) => '<tr><th>' + (i + 1) + ' @' + m.index + '</th><td>' + esc(m[0]) + (m.length > 1 ? ' <span class="muted">[' + m.slice(1).map((g) => esc(g == null ? '' : g)).join(', ') + ']</span>' : '') + '</td></tr>').join('') + '</table>' : '') };
  });
  add(C2, 'jwt', 'JWT decoder', 'Decode header and payload (no verification)', [txt('t', 'Token', 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkFuYSIsImlhdCI6MTUxNjIzOTAyMn0.signature')], (v) => { const p = v.t.trim().split('.'); if (p.length < 2) throw new Error('A JWT has three dot-separated parts'); const h = JSON.parse(b64dec(p[0])), b = JSON.parse(b64dec(p[1])); const times = ['iat', 'exp', 'nbf'].filter((k) => typeof b[k] === 'number').map((k) => k + ': ' + new Date(b[k] * 1000).toLocaleString()).join('\n'); return 'Header\n' + JSON.stringify(h, null, 2) + '\n\nPayload\n' + JSON.stringify(b, null, 2) + (times ? '\n\n' + times : ''); });
  add(C2, 'base-convert', 'Number base converter', 'Binary, octal, decimal, hex, any base', [line('n', 'Number', '255'), pick('from', 'From base', [['10', 'Decimal'], ['2', 'Binary'], ['8', 'Octal'], ['16', 'Hex'], ['36', 'Base 36']])], (v) => { const s = v.n.trim().replace(/^0[xbo]/i, ''); const big = BigInt.asIntN ? null : null; void big; const n = [...s.toLowerCase()].reduce((a, c) => { const d = parseInt(c, 36); if (isNaN(d) || d >= +v.from) throw new Error('Invalid digit "' + c + '" for base ' + v.from); return a * BigInt(v.from) + BigInt(d); }, 0n); return kv([['Decimal', n.toString(10)], ['Hex', n.toString(16).toUpperCase()], ['Octal', n.toString(8)], ['Binary', n.toString(2)], ['Base 36', n.toString(36)]]); });
  add(C2, 'timestamp', 'Unix timestamp', 'Convert between epoch time and dates', [line('t', 'Timestamp or date', String(Math.floor(Date.now() / 1000)))], (v) => { const s = v.t.trim(); let d; if (/^-?\d+(\.\d+)?$/.test(s)) { const n = +s; d = new Date(Math.abs(n) > 1e11 ? n : n * 1000); } else d = new Date(s); if (isNaN(d)) throw new Error('Not a recognizable date'); return kv([['Local', d.toLocaleString()], ['UTC', d.toUTCString()], ['ISO 8601', d.toISOString()], ['Seconds', Math.floor(d / 1000)], ['Milliseconds', +d], ['Relative', U.ago(+d) || 'in the future']]); });
  add(C2, 'query-string', 'Query string parser', 'Break a URL into its parts', [line('u', 'URL', 'https://example.com:8080/path/page?q=offline+apps&lang=en&tags=a&tags=b#top')], (v) => { const u = new URL(v.u.trim()); const rows = [['Protocol', u.protocol], ['Host', u.hostname], ['Port', u.port || '(default)'], ['Path', u.pathname], ['Hash', u.hash || '']]; u.searchParams.forEach((val, k) => rows.push(['?' + k, val])); return kv(rows); });
  add(C2, 'text-binary', 'Text to binary', 'Text ↔ binary, hex or decimal bytes', [txt('t', 'Input', 'Hi!'), pick('m', 'Mode', [['bin', 'Text → binary'], ['hex', 'Text → hex'], ['dec', 'Text → decimal'], ['back', 'Bytes → text']])], (v) => { if (v.m === 'back') { const parts = v.t.trim().split(/[\s,]+/).filter(Boolean); const bytes = parts.map((p) => (/^[01]{8}$/.test(p) ? parseInt(p, 2) : /^[0-9a-f]{2}$/i.test(p) && !/^\d+$/.test(p) ? parseInt(p, 16) : /^0x/i.test(p) ? parseInt(p, 16) : parseInt(p, 10))); return new TextDecoder().decode(Uint8Array.from(bytes)); } return Array.from(utf8(v.t)).map((b) => (v.m === 'bin' ? b.toString(2).padStart(8, '0') : v.m === 'hex' ? b.toString(16).padStart(2, '0') : String(b))).join(' '); });
  add(C2, 'caesar', 'Caesar / ROT13', 'Shift letters by N places', [txt('t', 'Text', 'Hello World'), num('k', 'Shift (13 = ROT13)', 13), chk('dec', 'Decode')], (v) => { const k = ((v.dec ? -v.k : v.k) % 26 + 26) % 26; return v.t.replace(/[a-z]/gi, (c) => { const b = c <= 'Z' ? 65 : 97; return String.fromCharCode(((c.charCodeAt(0) - b + k) % 26) + b); }); });
  add(C2, 'morse', 'Morse code', 'Text ↔ Morse', [txt('t', 'Input', 'SOS help'), pick('m', 'Mode', [['enc', 'Text → Morse'], ['dec', 'Morse → text']])], (v) => { if (v.m === 'enc') return v.t.toLowerCase().split('').map((c) => (c === ' ' ? '/' : MORSE[c] || '')).filter(Boolean).join(' '); const rev = Object.fromEntries(Object.entries(MORSE).map(([a, b]) => [b, a])); return v.t.trim().split(/\s*\/\s*|\s{3,}/).map((w) => w.split(/\s+/).map((c) => rev[c] || '?').join('')).join(' ').toUpperCase(); });
  add(C2, 'unicode', 'Unicode inspector', 'Code points and names of characters', [line('t', 'Characters', 'GSD ✓ é 🙂')], (v) => ({ html: '<table class="tool-kv">' + Array.from(v.t).slice(0, 200).map((c) => { const cp = c.codePointAt(0); return '<tr><th style="font-size:18px">' + esc(c === ' ' ? '␠' : c) + '</th><td>U+' + cp.toString(16).toUpperCase().padStart(4, '0') + ' · dec ' + cp + ' · UTF-8 ' + Array.from(utf8(c)).map((b) => b.toString(16).padStart(2, '0')).join(' ') + ' · &amp;#' + cp + ';</td></tr>'; }).join('') + '</table>', text: Array.from(v.t).map((c) => c + ' U+' + c.codePointAt(0).toString(16).toUpperCase().padStart(4, '0')).join('\n') }));
  add(C2, 'minify', 'CSS / JS minifier', 'Strip comments and extra whitespace', [txt('t', 'Code', '/* header */\n.btn {\n  color: red;   /* main */\n  padding: 4px 8px;\n}\n', { rows: 8 }), pick('m', 'Language', [['css', 'CSS'], ['js', 'JavaScript (basic)']])], (v) => { let s2 = v.t.replace(/\/\*[\s\S]*?\*\//g, ''); if (v.m === 'js') s2 = s2.replace(/(^|[^:\\'"])\/\/[^\n]*/g, '$1'); s2 = s2.replace(/\s+/g, ' ').replace(/\s*([{}:;,>()=+\-*/<])\s*/g, '$1').replace(/;}/g, '}').trim(); return s2; });
  add(C2, 'md-html', 'Markdown to HTML', 'Convert Markdown with the built-in renderer', [txt('t', 'Markdown', '# Title\n\nSome **bold** and _italic_ text.\n\n- one\n- two\n\n[Link](https://example.com)', { rows: 8 })], (v) => { const h = K.md.toHtml(v.t); return { text: h, html: '<pre>' + esc(h) + '</pre><div class="lp-sub">Preview</div><div class="rich tool-prev">' + U.sanitizeHtml(h) + '</div>' }; });
  add(C2, 'md-table', 'CSV to Markdown table', 'Turn CSV or tab data into a Markdown table', [txt('t', 'CSV', 'Item,Qty,Price\nApples,3,1.20\nPears,5,0.90'), pick('al', 'Align numbers', [['right', 'Right'], ['left', 'Left']])], (v) => { const rows = csvToRows(v.t.includes('\t') && !v.t.includes(',') ? v.t.replace(/\t/g, ',') : v.t); if (!rows.length) return ''; const w = rows[0].map((_, c) => Math.max(3, ...rows.map((r) => String(r[c] || '').length))); const isNum = rows[0].map((_, c) => rows.slice(1).every((r) => r[c] === undefined || r[c] === '' || !isNaN(+r[c]))); const fmtRow = (r) => '| ' + w.map((x, c) => String(r[c] || '').padEnd(x)).join(' | ') + ' |'; return [fmtRow(rows[0]), '| ' + w.map((x, c) => (isNum[c] && v.al === 'right' ? '-'.repeat(x - 1) + ':' : '-'.repeat(x))).join(' | ') + ' |'].concat(rows.slice(1).map(fmtRow)).join('\n'); });

  /* ================= MATH ================= */
  const C3 = 'Math';
  add(C3, 'percent', 'Percentage calculator', 'X% of Y, X is what % of Y, % change', [num('a', 'X', 15), num('b', 'Y', 80)], (v) => kv([[v.a + '% of ' + v.b, fmt(v.a * v.b / 100)], [v.a + ' is what % of ' + v.b, v.b ? fmt(v.a / v.b * 100) + '%' : '—'], ['Change from ' + v.a + ' to ' + v.b, v.a ? (v.b >= v.a ? '+' : '') + fmt((v.b - v.a) / Math.abs(v.a) * 100) + '%' : '—'], [v.b + ' increased by ' + v.a + '%', fmt(v.b * (1 + v.a / 100))], [v.b + ' decreased by ' + v.a + '%', fmt(v.b * (1 - v.a / 100))]]));
  add(C3, 'ratio', 'Ratio solver', 'Solve A : B = C : X', [num('a', 'A', 4), num('b', 'B', 3), num('c', 'C', 1920)], (v) => { if (!v.a) throw new Error('A cannot be zero'); const g = gcd(Math.round(v.a), Math.round(v.b)) || 1; return kv([['X', fmt(v.b * v.c / v.a)], ['Simplified A : B', Number.isInteger(v.a) && Number.isInteger(v.b) ? v.a / g + ' : ' + v.b / g : fmt(v.a / v.b) + ' : 1'], ['A / B', fmt(v.a / v.b)]]); });
  add(C3, 'quadratic', 'Quadratic equation', 'Roots of ax² + bx + c = 0', [num('a', 'a', 1), num('b', 'b', -3), num('c', 'c', 2)], (v) => { if (!v.a) { if (!v.b) throw new Error('Not an equation'); return 'Linear: x = ' + fmt(-v.c / v.b); } const d = v.b * v.b - 4 * v.a * v.c; if (d >= 0) return kv([['Discriminant', fmt(d)], ['x₁', fmt((-v.b + Math.sqrt(d)) / (2 * v.a))], ['x₂', fmt((-v.b - Math.sqrt(d)) / (2 * v.a))], ['Vertex', '(' + fmt(-v.b / (2 * v.a)) + ', ' + fmt(v.c - v.b * v.b / (4 * v.a)) + ')']]); const re = -v.b / (2 * v.a), im = Math.sqrt(-d) / (2 * v.a); return kv([['Discriminant', fmt(d)], ['x₁', fmt(re) + ' + ' + fmt(Math.abs(im)) + 'i'], ['x₂', fmt(re) + ' − ' + fmt(Math.abs(im)) + 'i']]); });
  add(C3, 'gcd-lcm', 'GCD and LCM', 'Greatest common divisor, least common multiple', [line('t', 'Numbers (comma separated)', '12, 18, 30')], (v) => { const ns = v.t.split(/[\s,;]+/).filter(Boolean).map((x) => Math.round(+x)); if (ns.some(isNaN) || !ns.length) throw new Error('Enter whole numbers'); const g = ns.reduce(gcd); const l = ns.reduce((a, b) => (a && b ? Math.abs(a * b) / gcd(a, b) : 0)); return kv([['GCD', g], ['LCM', l]]); });
  add(C3, 'prime', 'Prime factorization', 'Is it prime? Factors and divisors', [num('n', 'Number', 360)], (v) => { let n = Math.round(Math.abs(v.n)); if (n < 2) return n + ' is not prime'; if (n > 1e15) throw new Error('Number too large'); const f = {}; let m = n; for (let p = 2; p * p <= m; p++) while (m % p === 0) { f[p] = (f[p] || 0) + 1; m /= p; } if (m > 1) f[m] = (f[m] || 0) + 1; const divs = Object.entries(f).reduce((acc, [p, e]) => acc.flatMap((d) => Array.from({ length: e + 1 }, (_, i) => d * Math.pow(+p, i))), [1]).sort((a, b) => a - b); return kv([['Prime', Object.keys(f).length === 1 && Object.values(f)[0] === 1 ? 'Yes' : 'No'], ['Factorization', Object.entries(f).map(([p, e]) => p + (e > 1 ? '^' + e : '')).join(' × ')], ['Divisor count', divs.length], ['Divisors', divs.length <= 60 ? divs.join(', ') : divs.slice(0, 60).join(', ') + ' …']]); });
  add(C3, 'fraction', 'Fraction calculator', 'Simplify, convert to decimal and mixed number', [line('t', 'Fraction or decimal', '42/56')], (v) => { const s = v.t.trim(); let n, d; const m = /^(-?\d+)\s*\/\s*(-?\d+)$/.exec(s); if (m) { n = +m[1]; d = +m[2]; } else { const x = parseFloat(s); if (isNaN(x)) throw new Error('Use a/b or a decimal'); const dec = (s.split('.')[1] || '').length; d = Math.pow(10, Math.min(dec, 9)); n = Math.round(x * d); } if (!d) throw new Error('Denominator cannot be zero'); const g = gcd(n, d) || 1; n /= g; d /= g; if (d < 0) { n = -n; d = -d; } const w = Math.trunc(n / d), r = Math.abs(n % d); return kv([['Simplified', n + '/' + d], ['Decimal', fmt(n / d, 10)], ['Percent', fmt(n / d * 100, 6) + '%'], ['Mixed number', w && r ? w + ' ' + r + '/' + d : w ? String(w) : n + '/' + d]]); });
  add(C3, 'stats', 'Statistics', 'Mean, median, mode, deviation, quartiles', [txt('t', 'Numbers', '4, 8, 15, 16, 23, 42')], (v) => { const a = v.t.split(/[\s,;]+/).filter(Boolean).map(Number).filter((x) => !isNaN(x)).sort((x, y) => x - y); if (!a.length) throw new Error('Enter some numbers'); const n = a.length, sum = a.reduce((x, y) => x + y, 0), mean = sum / n; const q = (p) => { const i = (n - 1) * p, lo = Math.floor(i); return a[lo] + (a[Math.ceil(i)] - a[lo]) * (i - lo); }; const freq = {}; a.forEach((x) => (freq[x] = (freq[x] || 0) + 1)); const mx = Math.max(...Object.values(freq)); const varP = a.reduce((s2, x) => s2 + (x - mean) ** 2, 0) / n; return kv([['Count', n], ['Sum', fmt(sum)], ['Mean', fmt(mean)], ['Median', fmt(q(0.5))], ['Mode', mx > 1 ? Object.keys(freq).filter((k) => freq[k] === mx).join(', ') : 'none'], ['Min / Max', fmt(a[0]) + ' / ' + fmt(a[n - 1])], ['Range', fmt(a[n - 1] - a[0])], ['Std dev (population)', fmt(Math.sqrt(varP))], ['Std dev (sample)', n > 1 ? fmt(Math.sqrt(varP * n / (n - 1))) : '—'], ['Q1 / Q3', fmt(q(0.25)) + ' / ' + fmt(q(0.75))]]); });
  add(C3, 'roman', 'Roman numerals', 'Number ↔ Roman numeral', [line('t', 'Number or numeral', '2025')], (v) => { const s = v.t.trim().toUpperCase(); if (/^\d+$/.test(s)) { let n = +s; if (n < 1 || n > 3999) throw new Error('Use 1 to 3999'); return ROMAN.reduce((o, [val, r]) => { while (n >= val) { o += r; n -= val; } return o; }, ''); } if (!/^[MDCLXVI]+$/.test(s)) throw new Error('Not a Roman numeral'); let t = 0; for (let i = 0; i < s.length; i++) { const cv = ROMAN.find((x) => x[1] === s[i])[0], nv = i + 1 < s.length ? ROMAN.find((x) => x[1] === s[i + 1])[0] : 0; t += cv < nv ? -cv : cv; } return String(t); });
  add(C3, 'num-words', 'Number to words', 'Spell out a number in English', [num('n', 'Number', 1234567)], (v) => { const n = Math.trunc(v.n); if (Math.abs(n) >= 1e15) throw new Error('Number too large'); const frac = Math.round((Math.abs(v.n) - Math.abs(n)) * 100); return toWords(n) + (frac ? ' and ' + frac + '/100' : ''); });
  add(C3, 'sci', 'Scientific notation', 'Standard ↔ scientific and engineering', [line('t', 'Number', '0.000045678'), num('sig', 'Significant digits', 4)], (v) => { const x = +v.t.replace(/×10\^/, 'e'); if (isNaN(x)) throw new Error('Not a number'); const e = x === 0 ? 0 : Math.floor(Math.log10(Math.abs(x))); const ee = Math.floor(e / 3) * 3; return kv([['Scientific', x.toExponential(Math.max(0, v.sig - 1)).replace('e', ' × 10^')], ['Engineering', fmt(x / Math.pow(10, ee), v.sig) + ' × 10^' + ee], ['E notation', x.toExponential(Math.max(0, v.sig - 1))], ['Standard', x.toLocaleString(undefined, { maximumSignificantDigits: Math.min(21, Math.max(1, v.sig)) })]]); });
  add(C3, 'pythagoras', 'Right triangle', 'Solve sides, angles and area', [num('a', 'Side a', 3), num('b', 'Side b', 4), num('c', 'Hypotenuse c (0 = solve)', 0)], (v) => { let { a, b, c } = v; if (!c) c = Math.hypot(a, b); else if (!a) a = Math.sqrt(c * c - b * b); else if (!b) b = Math.sqrt(c * c - a * a); if (![a, b, c].every((x) => x > 0 && isFinite(x))) throw new Error('Provide two positive sides'); return kv([['a', fmt(a)], ['b', fmt(b)], ['c', fmt(c)], ['Angle A', fmt(Math.atan2(a, b) * 180 / Math.PI) + '°'], ['Angle B', fmt(Math.atan2(b, a) * 180 / Math.PI) + '°'], ['Area', fmt(a * b / 2)], ['Perimeter', fmt(a + b + c)]]); });
  add(C3, 'circle', 'Circle calculator', 'Area, circumference from radius', [num('r', 'Radius', 5)], (v) => kv([['Diameter', fmt(2 * v.r)], ['Circumference', fmt(2 * Math.PI * v.r)], ['Area', fmt(Math.PI * v.r * v.r)], ['Sphere volume', fmt(4 / 3 * Math.PI * v.r ** 3)], ['Sphere surface', fmt(4 * Math.PI * v.r * v.r)]]));
  add(C3, 'rounding', 'Rounding', 'Round to decimals, significant figures or a multiple', [num('x', 'Number', 1234.56789), num('d', 'Decimals', 2), num('sf', 'Significant figures', 3), num('m', 'Nearest multiple of', 5)], (v) => kv([['Round', v.x.toFixed(U.clamp(v.d, 0, 20))], ['Floor', String(Math.floor(v.x * 10 ** v.d) / 10 ** v.d)], ['Ceiling', String(Math.ceil(v.x * 10 ** v.d) / 10 ** v.d)], ['Significant', String(Number(v.x.toPrecision(U.clamp(v.sf, 1, 21))))], ['Nearest ' + v.m, v.m ? String(Math.round(v.x / v.m) * v.m) : '—']]));
  add(C3, 'combinatorics', 'Permutations and combinations', 'nPr, nCr and factorial', [num('n', 'n', 10), num('r', 'r', 3)], (v) => { const n = Math.round(v.n), r = Math.round(v.r); if (n < 0 || r < 0 || r > n || n > 170) throw new Error('Need 0 ≤ r ≤ n ≤ 170'); let p = 1; for (let i = 0; i < r; i++) p *= n - i; let f = 1; for (let i = 2; i <= r; i++) f *= i; let nf = 1; for (let i = 2; i <= n; i++) nf *= i; return kv([['nPr', fmt(p, 0)], ['nCr', fmt(Math.round(p / f), 0)], ['n!', n <= 20 ? String(nf) : nf.toExponential(6)], ['With repetition nʳ', fmt(Math.pow(n, r), 0)]]); });
  add(C3, 'weighted-avg', 'Weighted average', 'Values with weights (e.g. grades)', [txt('t', 'value, weight per line', '90, 30\n75, 20\n88, 50')], (v) => { let sw = 0, s2 = 0; lines(v.t).forEach((l) => { const [a, b] = l.split(/[\s,;]+/).map(Number); if (!isNaN(a) && !isNaN(b)) { s2 += a * b; sw += b; } }); if (!sw) throw new Error('Enter value, weight pairs'); return kv([['Weighted average', fmt(s2 / sw)], ['Total weight', fmt(sw)]]); });

  /* ================= FINANCE ================= */
  const C4 = 'Finance';
  add(C4, 'tip', 'Tip and bill splitter', 'Tip, total and share per person', [num('bill', 'Bill', 84.5), num('pct', 'Tip %', 18), num('people', 'People', 3), chk('round', 'Round each share up')], (v) => { const tip = v.bill * v.pct / 100, total = v.bill + tip, p = Math.max(1, Math.round(v.people)); let each = total / p; if (v.round) each = Math.ceil(each); return kv([['Tip', money(tip)], ['Total', money(total)], ['Per person', money(each)], v.round ? ['Collected', money(each * p)] : ['Tip per person', money(tip / p)]]); });
  add(C4, 'discount', 'Discount calculator', 'Sale price and savings', [num('price', 'Original price', 120), num('pct', 'Discount %', 25), num('extra', 'Extra discount %', 0)], (v) => { const p1 = v.price * (1 - v.pct / 100), p2 = p1 * (1 - v.extra / 100); return kv([['Sale price', money(p2)], ['You save', money(v.price - p2)], ['Effective discount', fmt((1 - p2 / v.price) * 100, 2) + '%']]); });
  add(C4, 'tax', 'Sales tax / VAT', 'Add or remove tax from a price', [num('amt', 'Amount', 100), num('rate', 'Tax rate %', 20), pick('m', 'Amount is', [['net', 'Before tax'], ['gross', 'Including tax']])], (v) => { const net = v.m === 'net' ? v.amt : v.amt / (1 + v.rate / 100), tax = net * v.rate / 100; return kv([['Net', money(net)], ['Tax', money(tax)], ['Gross', money(net + tax)]]); });
  add(C4, 'compound', 'Compound interest', 'Growth with regular contributions', [num('p', 'Starting amount', 10000), num('rate', 'Annual rate %', 6), num('years', 'Years', 10), num('pmt', 'Monthly contribution', 200), pick('n', 'Compounding', [['12', 'Monthly'], ['4', 'Quarterly'], ['1', 'Yearly'], ['365', 'Daily']])], (v) => { const n = +v.n, r = v.rate / 100 / n, months = v.years * 12; let bal = v.p, contrib = v.p; for (let m = 1; m <= months; m++) { bal += v.pmt; contrib += v.pmt; if (n === 12) bal *= 1 + r; else if (n === 365) bal *= Math.pow(1 + v.rate / 100 / 365, 365 / 12); else if (m % (12 / n) === 0) bal *= 1 + r; } return kv([['Final balance', money(bal)], ['Total contributed', money(contrib)], ['Interest earned', money(bal - contrib)]]); });
  add(C4, 'simple-interest', 'Simple interest', 'Interest without compounding', [num('p', 'Principal', 5000), num('rate', 'Annual rate %', 4.5), num('years', 'Years', 3)], (v) => { const i = v.p * v.rate / 100 * v.years; return kv([['Interest', money(i)], ['Total', money(v.p + i)]]); });
  add(C4, 'amortization', 'Loan amortization', 'Payment and yearly schedule', [num('p', 'Loan amount', 25000), num('rate', 'Annual rate %', 7), num('years', 'Years', 5), num('extra', 'Extra monthly payment', 0)], (v) => {
    const r = v.rate / 1200, n = Math.round(v.years * 12); if (!(v.p > 0 && n > 0)) throw new Error('Enter amount and term');
    const pmt = r ? v.p * r / (1 - Math.pow(1 + r, -n)) : v.p / n; let bal = v.p, tot = 0, months = 0; const yr = [];
    let yi = 0, yp = 0;
    while (bal > 0.005 && months < 1200) { const int = bal * r; let pr = Math.min(bal, pmt + v.extra - int); if (pr <= 0) throw new Error('Payment does not cover interest'); bal -= pr; tot += pr + int; yi += int; yp += pr; months++; if (months % 12 === 0 || bal <= 0.005) { yr.push([Math.ceil(months / 12), yp, yi, Math.max(0, bal)]); yi = 0; yp = 0; } }
    return { text: 'Monthly payment ' + money(pmt + v.extra) + ', total ' + money(tot), html: '<table class="tool-kv"><tr><th>Monthly payment</th><td>' + money(pmt + v.extra) + '</td></tr><tr><th>Total paid</th><td>' + money(tot) + '</td></tr><tr><th>Total interest</th><td>' + money(tot - v.p) + '</td></tr><tr><th>Paid off in</th><td>' + Math.floor(months / 12) + ' y ' + (months % 12) + ' m</td></tr></table><table class="tool-tbl"><tr><th>Year</th><th>Principal</th><th>Interest</th><th>Balance</th></tr>' + yr.map((y) => '<tr><td>' + y[0] + '</td><td>' + money(y[1]) + '</td><td>' + money(y[2]) + '</td><td>' + money(y[3]) + '</td></tr>').join('') + '</table>' };
  });
  add(C4, 'savings-goal', 'Savings goal', 'Monthly amount needed to reach a goal', [num('goal', 'Goal', 20000), num('have', 'Already saved', 2000), num('months', 'Months', 24), num('rate', 'Annual return %', 3)], (v) => { const r = v.rate / 1200, n = Math.max(1, v.months); const fv = v.have * Math.pow(1 + r, n); const need = r ? (v.goal - fv) * r / (Math.pow(1 + r, n) - 1) : (v.goal - fv) / n; return kv([['Save per month', money(Math.max(0, need))], ['Savings grow to', money(fv)], ['Total you put in', money(v.have + Math.max(0, need) * n)]]); });
  add(C4, 'cagr', 'ROI and CAGR', 'Return on investment and annual growth rate', [num('start', 'Starting value', 1000), num('end', 'Ending value', 1800), num('years', 'Years', 5)], (v) => kv([['ROI', fmt((v.end - v.start) / v.start * 100, 2) + '%'], ['CAGR', v.years > 0 ? fmt((Math.pow(v.end / v.start, 1 / v.years) - 1) * 100, 2) + '%' : '—'], ['Gain', money(v.end - v.start)]]));
  add(C4, 'break-even', 'Break-even point', 'Units to cover fixed costs', [num('fixed', 'Fixed costs', 12000), num('price', 'Price per unit', 50), num('cost', 'Variable cost per unit', 30)], (v) => { const m = v.price - v.cost; if (m <= 0) throw new Error('Price must exceed variable cost'); return kv([['Break-even units', fmt(Math.ceil(v.fixed / m), 0)], ['Break-even revenue', money(Math.ceil(v.fixed / m) * v.price)], ['Contribution margin', money(m) + ' (' + fmt(m / v.price * 100, 1) + '%)']]); });
  add(C4, 'inflation', 'Inflation adjuster', 'Value of money over time', [num('amt', 'Amount', 1000), num('rate', 'Average inflation %', 3), num('years', 'Years', 10)], (v) => { const f = Math.pow(1 + v.rate / 100, v.years); return kv([['Future cost of the same goods', money(v.amt * f)], ['Purchasing power in ' + v.years + ' years', money(v.amt / f)], ['Cumulative inflation', fmt((f - 1) * 100, 2) + '%']]); });
  add(C4, 'salary', 'Salary converter', 'Hourly, weekly, monthly, yearly', [num('amt', 'Amount', 30), pick('per', 'Per', [['hour', 'Hour'], ['day', 'Day'], ['week', 'Week'], ['month', 'Month'], ['year', 'Year']]), num('hours', 'Hours per week', 40), num('weeks', 'Weeks per year', 52)], (v) => { const perHour = { hour: 1, day: v.hours / 5, week: v.hours, month: v.hours * v.weeks / 12, year: v.hours * v.weeks }[v.per]; const h = v.amt / perHour; return kv([['Hourly', money(h)], ['Daily', money(h * v.hours / 5)], ['Weekly', money(h * v.hours)], ['Monthly', money(h * v.hours * v.weeks / 12)], ['Yearly', money(h * v.hours * v.weeks)]]); });
  add(C4, 'margin', 'Margin and markup', 'Price from cost, margin and markup', [num('cost', 'Cost', 40), num('price', 'Price (0 = from margin)', 0), num('margin', 'Target margin %', 35)], (v) => { const price = v.price || v.cost / (1 - v.margin / 100); const profit = price - v.cost; return kv([['Price', money(price)], ['Profit', money(profit)], ['Margin', fmt(profit / price * 100, 2) + '%'], ['Markup', fmt(profit / v.cost * 100, 2) + '%']]); });
  add(C4, 'unit-price', 'Unit price comparison', 'Which pack is the better deal?', [txt('t', 'price, quantity per line', '3.49, 500\n5.99, 1000\n12.50, 2500')], (v) => { const items = lines(v.t).map((l) => l.split(/[\s,;]+/).map(Number)).filter((x) => x.length >= 2 && x[1] > 0 && !isNaN(x[0])); if (!items.length) throw new Error('Enter price, quantity pairs'); const best = Math.min(...items.map((x) => x[0] / x[1])); return { text: items.map((x) => money(x[0]) + ' / ' + x[1] + ' = ' + fmt(x[0] / x[1], 5)).join('\n'), html: '<table class="tool-tbl"><tr><th>Price</th><th>Qty</th><th>Per unit</th><th></th></tr>' + items.map((x) => '<tr><td>' + money(x[0]) + '</td><td>' + x[1] + '</td><td>' + fmt(x[0] / x[1], 5) + '</td><td>' + (x[0] / x[1] === best ? '<b style="color:var(--ok)">Best</b>' : '+' + fmt((x[0] / x[1] / best - 1) * 100, 1) + '%') + '</td></tr>').join('') + '</table>' }; });

  /* ================= HEALTH ================= */
  const C5 = 'Health';
  const UNITSYS = pick('u', 'Units', [['metric', 'Metric (kg, cm)'], ['us', 'US (lb, in)']]);
  const toKg = (v) => (v.u === 'us' ? v.w * 0.45359237 : v.w), toCm = (v) => (v.u === 'us' ? v.h * 2.54 : v.h);
  add(C5, 'bmi', 'BMI calculator', 'Body mass index', [UNITSYS, num('w', 'Weight', 70), num('h', 'Height', 175)], (v) => { const b = toKg(v) / Math.pow(toCm(v) / 100, 2); return kv([['BMI', fmt(b, 1)], ['Category', b < 18.5 ? 'Underweight' : b < 25 ? 'Healthy range' : b < 30 ? 'Overweight' : 'Obese'], ['Healthy weight for height', fmt(18.5 * Math.pow(toCm(v) / 100, 2), 1) + '–' + fmt(24.9 * Math.pow(toCm(v) / 100, 2), 1) + ' kg']]); });
  add(C5, 'bmr', 'Calorie needs (BMR/TDEE)', 'Mifflin–St Jeor estimate', [UNITSYS, num('w', 'Weight', 70), num('h', 'Height', 175), num('age', 'Age', 35), pick('sex', 'Sex', [['m', 'Male'], ['f', 'Female']]), pick('act', 'Activity', [['1.2', 'Sedentary'], ['1.375', 'Light'], ['1.55', 'Moderate'], ['1.725', 'Very active'], ['1.9', 'Athlete']], '1.375')], (v) => { const bmr = 10 * toKg(v) + 6.25 * toCm(v) - 5 * v.age + (v.sex === 'm' ? 5 : -161); const t = bmr * +v.act; return kv([['BMR', fmt(bmr, 0) + ' kcal/day'], ['Maintenance (TDEE)', fmt(t, 0) + ' kcal/day'], ['Mild loss (−0.25 kg/wk)', fmt(t - 275, 0) + ' kcal/day'], ['Loss (−0.5 kg/wk)', fmt(t - 550, 0) + ' kcal/day'], ['Gain (+0.25 kg/wk)', fmt(t + 275, 0) + ' kcal/day']]); });
  add(C5, 'body-fat', 'Body fat (US Navy)', 'Estimate from tape measurements (cm)', [pick('sex', 'Sex', [['m', 'Male'], ['f', 'Female']]), num('h', 'Height cm', 178), num('neck', 'Neck cm', 38), num('waist', 'Waist cm', 85), num('hip', 'Hip cm (women)', 95)], (v) => { const bf = v.sex === 'm' ? 495 / (1.0324 - 0.19077 * Math.log10(v.waist - v.neck) + 0.15456 * Math.log10(v.h)) - 450 : 495 / (1.29579 - 0.35004 * Math.log10(v.waist + v.hip - v.neck) + 0.221 * Math.log10(v.h)) - 450; if (!isFinite(bf)) throw new Error('Check measurements'); return kv([['Body fat', fmt(bf, 1) + '%']]); });
  add(C5, 'water', 'Water intake', 'Daily water estimate', [UNITSYS, num('w', 'Weight', 70), num('ex', 'Exercise minutes per day', 30)], (v) => { const l = toKg(v) * 0.033 + v.ex / 30 * 0.35; return kv([['Litres per day', fmt(l, 1)], ['Glasses (250 ml)', fmt(Math.ceil(l / 0.25), 0)], ['US fl oz', fmt(l * 33.814, 0)]]); });
  add(C5, 'ideal-weight', 'Ideal weight', 'Devine, Robinson and Miller formulas', [pick('sex', 'Sex', [['m', 'Male'], ['f', 'Female']]), num('h', 'Height cm', 175)], (v) => { const inch = Math.max(0, v.h / 2.54 - 60); const m = v.sex === 'm'; return kv([['Devine', fmt((m ? 50 : 45.5) + 2.3 * inch, 1) + ' kg'], ['Robinson', fmt((m ? 52 : 49) + (m ? 1.9 : 1.7) * inch, 1) + ' kg'], ['Miller', fmt((m ? 56.2 : 53.1) + (m ? 1.41 : 1.36) * inch, 1) + ' kg']]); });
  add(C5, 'heart-zones', 'Heart rate zones', 'Training zones (Karvonen)', [num('age', 'Age', 35), num('rest', 'Resting heart rate', 60)], (v) => { const mx = 208 - 0.7 * v.age, rr = mx - v.rest; const z = [['Zone 1 · recovery', 0.5, 0.6], ['Zone 2 · endurance', 0.6, 0.7], ['Zone 3 · tempo', 0.7, 0.8], ['Zone 4 · threshold', 0.8, 0.9], ['Zone 5 · max', 0.9, 1]]; return kv([['Max heart rate', fmt(mx, 0) + ' bpm']].concat(z.map(([n, a, b]) => [n, fmt(v.rest + rr * a, 0) + '–' + fmt(v.rest + rr * b, 0) + ' bpm']))); });
  add(C5, 'pace', 'Pace calculator', 'Running or cycling pace, time and speed', [num('dist', 'Distance', 10), pick('unit', 'Unit', [['km', 'km'], ['mi', 'miles']]), line('time', 'Time (h:mm:ss)', '0:52:30')], (v) => { const p = v.time.split(':').map(Number).reverse(); const sec = (p[0] || 0) + (p[1] || 0) * 60 + (p[2] || 0) * 3600; if (!sec || !v.dist) throw new Error('Enter distance and time'); const per = sec / v.dist; const mmss = (s2) => Math.floor(s2 / 60) + ':' + U.pad(Math.round(s2 % 60)); const km = v.unit === 'km' ? v.dist : v.dist * 1.609344; return kv([['Pace', mmss(per) + ' /' + v.unit], ['Pace (other unit)', v.unit === 'km' ? mmss(per * 1.609344) + ' /mi' : mmss(per / 1.609344) + ' /km'], ['Speed', fmt(km / (sec / 3600), 2) + ' km/h · ' + fmt(km / 1.609344 / (sec / 3600), 2) + ' mph'], ['5K / 10K / Half / Marathon', [5, 10, 21.0975, 42.195].map((d) => { const t = sec / km * d; return Math.floor(t / 3600) + ':' + U.pad(Math.floor(t % 3600 / 60)) + ':' + U.pad(Math.round(t % 60)); }).join(' · ')]]); });
  add(C5, 'calories', 'Calories burned', 'Estimate from activity (MET)', [pick('act', 'Activity', [['3.5', 'Walking (moderate)'], ['8', 'Running (8 km/h)'], ['11', 'Running (12 km/h)'], ['7.5', 'Cycling (moderate)'], ['6', 'Swimming (leisure)'], ['5', 'Yoga / weights'], ['8.8', 'Jump rope'], ['3', 'Housework']]), num('w', 'Weight kg', 70), num('min', 'Minutes', 45)], (v) => kv([['Calories', fmt(+v.act * 3.5 * v.w / 200 * v.min, 0) + ' kcal']]));

  /* ================= DATE & TIME ================= */
  const C6 = 'Date and time';
  add(C6, 'date-diff', 'Date difference', 'Days, weeks, months between dates', [date('a', 'From'), date('b', 'To', U.ymd(U.addDays(new Date(), 100)))], (v) => { const a = U.parseYmd(v.a), b = U.parseYmd(v.b); if (!a || !b) throw new Error('Pick two dates'); const d = diffDays(v.a, v.b); let m = (b.getFullYear() - a.getFullYear()) * 12 + b.getMonth() - a.getMonth(); if (b.getDate() < a.getDate()) m--; return kv([['Days', d], ['Weeks', Math.floor(d / 7) + ' w ' + (d % 7) + ' d'], ['Months', m], ['Years', fmt(d / 365.2425, 2)], ['Hours', fmt(d * 24, 0)]]); });
  add(C6, 'date-add', 'Add to date', 'Add or subtract days, weeks, months, years', [date('d', 'Date'), num('n', 'Amount', 90), pick('u', 'Unit', [['d', 'Days'], ['w', 'Weeks'], ['m', 'Months'], ['y', 'Years'], ['b', 'Business days']])], (v) => { let d = U.parseYmd(v.d); const n = Math.round(v.n); if (v.u === 'd') d = U.addDays(d, n); else if (v.u === 'w') d = U.addDays(d, 7 * n); else if (v.u === 'm') d = new Date(d.getFullYear(), d.getMonth() + n, Math.min(d.getDate(), new Date(d.getFullYear(), d.getMonth() + n + 1, 0).getDate())); else if (v.u === 'y') d = new Date(d.getFullYear() + n, d.getMonth(), d.getDate()); else { let left = Math.abs(n); const s2 = Math.sign(n); while (left > 0) { d = U.addDays(d, s2); if (d.getDay() % 6 !== 0) left--; } } return U.fmtDay(d) + ' (' + U.ymd(d) + ')'; });
  add(C6, 'age', 'Age calculator', 'Exact age and next birthday', [date('b', 'Birth date', '1990-06-15'), date('on', 'On date')], (v) => { const b = U.parseYmd(v.b), o = U.parseYmd(v.on); let y = o.getFullYear() - b.getFullYear(), m = o.getMonth() - b.getMonth(), d = o.getDate() - b.getDate(); if (d < 0) { m--; d += new Date(o.getFullYear(), o.getMonth(), 0).getDate(); } if (m < 0) { y--; m += 12; } let nb = new Date(o.getFullYear(), b.getMonth(), b.getDate()); if (nb < o) nb = new Date(o.getFullYear() + 1, b.getMonth(), b.getDate()); return kv([['Age', y + ' years, ' + m + ' months, ' + d + ' days'], ['Total days', fmt(diffDays(v.b, v.on), 0)], ['Next birthday', U.fmtDay(nb) + ' (in ' + Math.round((nb - o) / 86400000) + ' days)'], ['Born on a', U.DAYS[b.getDay()]]]); });
  add(C6, 'weekday', 'Day of the week', 'Weekday, day of year, quarter', [date('d', 'Date')], (v) => { const d = U.parseYmd(v.d); const doy = diffDays(d.getFullYear() + '-01-01', v.d) + 1; return kv([['Weekday', ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][d.getDay()]], ['Day of year', doy], ['ISO week', isoWeek(d)], ['Quarter', 'Q' + (Math.floor(d.getMonth() / 3) + 1)], ['Days left in year', diffDays(v.d, d.getFullYear() + '-12-31')]]); });
  add(C6, 'week-number', 'Week number', 'ISO week dates for a year', [num('y', 'Year', new Date().getFullYear()), num('w', 'Week', isoWeek(new Date()))], (v) => { const jan4 = new Date(v.y, 0, 4); const mon = U.addDays(jan4, -((jan4.getDay() + 6) % 7) + (v.w - 1) * 7); return kv([['Week ' + v.w + ' starts', U.fmtDay(mon) + ' (' + U.ymd(mon) + ')'], ['Week ' + v.w + ' ends', U.fmtDay(U.addDays(mon, 6)) + ' (' + U.ymd(U.addDays(mon, 6)) + ')'], ['Weeks in ' + v.y, isoWeek(new Date(v.y, 11, 28))], ['Today is week', isoWeek(new Date())]]); });
  add(C6, 'timezone', 'Time zone converter', 'Convert a time between zones', [{ n: 'dt', label: 'Date and time', type: 'datetime-local', v: U.ymd(new Date()) + 'T' + U.hm(new Date()) }, { n: 'from', label: 'From zone', type: 'select', options: tzList(), v: localTz() }, { n: 'to', label: 'To zones (comma separated)', type: 'text', v: 'UTC, America/New_York, Europe/London, Asia/Tokyo' }], (v) => {
    const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(v.dt); if (!m) throw new Error('Pick a date and time');
    const asUtc = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]);
    const offset = (tz, t) => { const p = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }).formatToParts(new Date(t)).reduce((o, x) => ((o[x.type] = x.value), o), {}); return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour % 24, +p.minute, +p.second) - t; };
    let t = asUtc - offset(v.from, asUtc); t = asUtc - offset(v.from, t);
    const show = (tz) => new Intl.DateTimeFormat(undefined, { timeZone: tz, weekday: 'short', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', timeZoneName: 'short' }).format(new Date(t));
    return kv([[v.from, show(v.from)]].concat(v.to.split(',').map((z) => z.trim()).filter(Boolean).map((z) => { try { return [z, show(z)]; } catch (e) { return [z, 'Unknown zone']; } })));
  });
  add(C6, 'countdown', 'Countdown', 'Time left until a date', [{ n: 'dt', label: 'Target', type: 'datetime-local', v: (new Date().getFullYear() + 1) + '-01-01T00:00' }], (v) => { const t = new Date(v.dt) - Date.now(); if (isNaN(t)) throw new Error('Pick a date'); const a = Math.abs(t); return kv([[t >= 0 ? 'Time left' : 'Time since', Math.floor(a / 86400000) + ' d ' + Math.floor(a % 86400000 / 3600000) + ' h ' + Math.floor(a % 3600000 / 60000) + ' m'], ['Total hours', fmt(a / 3600000, 1)], ['Weeks', fmt(a / 604800000, 1)]]); });
  add(C6, 'duration-sum', 'Add up durations', 'Sum times like 1:30, 45m, 2h', [txt('t', 'One duration per line', '1:30\n45m\n2h 15m\n0:20:30')], (v) => { let s2 = 0; lines(v.t).forEach((l) => { l = l.trim(); if (!l) return; if (/^\d+(:\d+){1,2}$/.test(l)) { const p = l.split(':').map(Number); s2 += p.length === 3 ? p[0] * 3600 + p[1] * 60 + p[2] : p[0] * 3600 + p[1] * 60; } else { const h = /(\d+(?:\.\d+)?)\s*h/i.exec(l), m = /(\d+(?:\.\d+)?)\s*m(?!s)/i.exec(l), sx = /(\d+(?:\.\d+)?)\s*s/i.exec(l); s2 += (h ? +h[1] * 3600 : 0) + (m ? +m[1] * 60 : 0) + (sx ? +sx[1] : 0); if (!h && !m && !sx && !isNaN(+l)) s2 += +l * 60; } }); return kv([['Total', Math.floor(s2 / 3600) + ':' + U.pad(Math.floor(s2 % 3600 / 60)) + ':' + U.pad(Math.round(s2 % 60))], ['Hours', fmt(s2 / 3600, 2)], ['Minutes', fmt(s2 / 60, 1)]]); });
  add(C6, 'workdays', 'Working days', 'Business days between dates, minus holidays', [date('a', 'From'), date('b', 'To', U.ymd(U.addDays(new Date(), 30))), txt('hol', 'Holidays (YYYY-MM-DD per line)', '', { rows: 3 })], (v) => { const hol = new Set(lines(v.hol).map((x) => x.trim()).filter(Boolean)); let n = 0, h = 0; const a = U.parseYmd(v.a), b = U.parseYmd(v.b); for (let d = new Date(a); d <= b; d = U.addDays(d, 1)) { if (d.getDay() % 6 === 0) continue; if (hol.has(U.ymd(d))) { h++; continue; } n++; } return kv([['Working days (inclusive)', n], ['Holidays skipped', h], ['Calendar days', diffDays(v.a, v.b) + 1]]); });
  add(C6, 'leap-year', 'Leap year checker', 'Is a year a leap year?', [num('y', 'Year', new Date().getFullYear())], (v) => { const y = Math.round(v.y); const leap = (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0; let nx = y + 1; while (!((nx % 4 === 0 && nx % 100 !== 0) || nx % 400 === 0)) nx++; return kv([[String(y), leap ? 'Leap year (366 days)' : 'Not a leap year (365 days)'], ['Next leap year', nx]]); });
  custom(C6, 'timer', 'Countdown timer', 'Timer with alarm sound', (box) => timerUI(box, false));
  custom(C6, 'stopwatch', 'Stopwatch', 'Stopwatch with laps', (box) => stopwatchUI(box));
  custom(C6, 'pomodoro', 'Pomodoro', 'Focus and break cycles', (box) => timerUI(box, true));

  /* ================= GENERATORS ================= */
  const C7 = 'Generators';
  add(C7, 'password', 'Password generator', 'Strong random passwords (crypto RNG)', [num('len', 'Length', 20), chk('lo', 'Lowercase', true), chk('up', 'Uppercase', true), chk('dg', 'Digits', true), chk('sy', 'Symbols', true), chk('amb', 'Avoid look-alikes (Il1O0)'), num('n', 'How many', 5)], (v) => { let set = (v.lo ? 'abcdefghijklmnopqrstuvwxyz' : '') + (v.up ? 'ABCDEFGHIJKLMNOPQRSTUVWXYZ' : '') + (v.dg ? '0123456789' : '') + (v.sy ? '!@#$%^&*()-_=+[]{};:,.?/' : ''); if (v.amb) set = set.replace(/[Il1O0o]/g, ''); if (!set) throw new Error('Pick at least one character set'); const L = U.clamp(Math.round(v.len), 4, 256); const bits = Math.round(L * Math.log2(set.length)); return { text: Array.from({ length: U.clamp(v.n, 1, 100) }, () => Array.from({ length: L }, () => set[rnd(set.length)]).join('')).join('\n'), html: '<pre>' + esc(Array.from({ length: U.clamp(v.n, 1, 100) }, () => Array.from({ length: L }, () => set[rnd(set.length)]).join('')).join('\n')) + '</pre><div class="muted sm">About ' + bits + ' bits of entropy · ' + (bits >= 100 ? 'very strong' : bits >= 70 ? 'strong' : bits >= 50 ? 'fair' : 'weak') + '</div>' }; });
  add(C7, 'passphrase', 'Passphrase generator', 'Memorable multi-word passphrases', [num('w', 'Words', 5), line('sep', 'Separator', '-'), chk('cap', 'Capitalize'), chk('num', 'Add a number', true), num('n', 'How many', 5)], (v) => Array.from({ length: U.clamp(v.n, 1, 50) }, () => { const ws = Array.from({ length: U.clamp(v.w, 2, 12) }, () => { const w = WORDLIST[rnd(WORDLIST.length)]; return v.cap ? w[0].toUpperCase() + w.slice(1) : w; }); if (v.num) ws.push(String(rnd(100))); return ws.join(v.sep); }).join('\n'));
  add(C7, 'dice', 'Random numbers and dice', 'Integers in a range or dice notation like 3d6', [line('spec', 'Range or dice', '3d6'), num('n', 'Rolls', 5)], (v) => { const m = /^(\d*)d(\d+)([+-]\d+)?$/i.exec(v.spec.trim()); const r = /^(-?\d+)\s*(?:-|to|\.\.)\s*(-?\d+)$/i.exec(v.spec.trim()); return Array.from({ length: U.clamp(v.n, 1, 1000) }, () => { if (m) { const c = +(m[1] || 1), s2 = +m[2]; const rolls = Array.from({ length: c }, () => 1 + rnd(s2)); const tot = rolls.reduce((a, b) => a + b, 0) + (+m[3] || 0); return tot + '  [' + rolls.join(', ') + ']'; } if (r) { const a = Math.min(+r[1], +r[2]), b = Math.max(+r[1], +r[2]); return String(a + rnd(b - a + 1)); } throw new Error('Use 1-100 or 2d6+1'); }).join('\n'); });
  add(C7, 'picker', 'Random picker', 'Pick winners or decide from a list', [txt('t', 'Options (one per line)', 'Pizza\nSushi\nTacos\nCurry'), num('n', 'How many to pick', 1), chk('coin', 'Ignore list and flip a coin')], (v) => { if (v.coin) return rnd(2) ? 'Heads' : 'Tails'; const items = lines(v.t).map((x) => x.trim()).filter(Boolean); if (!items.length) throw new Error('Add some options'); return shuffle(items).slice(0, U.clamp(v.n, 1, items.length)).join('\n'); });
  add(C7, 'teams', 'Team splitter', 'Split names into random groups', [txt('t', 'Names (one per line)', 'Ana\nBen\nChloe\nDev\nEmi\nFinn\nGus\nHana'), num('g', 'Number of groups', 2)], (v) => { const names = shuffle(lines(v.t).map((x) => x.trim()).filter(Boolean)); const g = U.clamp(Math.round(v.g), 1, Math.max(1, names.length)); const out = Array.from({ length: g }, () => []); names.forEach((nm, i) => out[i % g].push(nm)); return out.map((x, i) => 'Group ' + (i + 1) + ': ' + x.join(', ')).join('\n'); });
  add(C7, 'lorem', 'Lorem ipsum', 'Placeholder paragraphs, sentences or words', [num('n', 'Amount', 3), pick('u', 'Unit', [['p', 'Paragraphs'], ['s', 'Sentences'], ['w', 'Words']]), chk('start', 'Start with "Lorem ipsum"', true)], (v) => { const sent = () => { const n = 8 + rnd(9); const ws = Array.from({ length: n }, () => LOREM[rnd(LOREM.length)]); ws[0] = ws[0][0].toUpperCase() + ws[0].slice(1); return ws.join(' ') + '.'; }; const n = U.clamp(Math.round(v.n), 1, 200); let out; if (v.u === 'w') out = Array.from({ length: n }, (_, i) => LOREM[i % LOREM.length]).join(' '); else if (v.u === 's') out = Array.from({ length: n }, sent).join(' '); else out = Array.from({ length: n }, () => Array.from({ length: 4 + rnd(3) }, sent).join(' ')).join('\n\n'); if (v.start) out = 'Lorem ipsum dolor sit amet, ' + out.charAt(0).toLowerCase() + out.slice(1); return out; });

  /* ================= DESIGN ================= */
  const C8 = 'Design';
  add(C8, 'color-convert', 'Color converter', 'HEX, RGB and HSL', [{ n: 'c', label: 'Color (hex, rgb() or hsl())', type: 'text', v: '#2f5bea' }], (v) => { const s2 = v.c.trim(); let rgb; let m; if ((m = /rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)/i.exec(s2))) rgb = [+m[1], +m[2], +m[3]]; else if ((m = /hsla?\(\s*([\d.]+)[,\s]+([\d.]+)%?[,\s]+([\d.]+)%?/i.exec(s2))) rgb = hslToRgb(+m[1], +m[2], +m[3]); else rgb = hexToRgb(s2); rgb = rgb.map(Math.round); const hx = rgbToHex(...rgb), hsl = rgbToHsl(...rgb); return { text: hx + '\nrgb(' + rgb.join(', ') + ')\nhsl(' + hsl[0] + ', ' + hsl[1] + '%, ' + hsl[2] + '%)', html: '<div class="tool-big-sw" style="background:' + hx + '"></div>' + kv([['HEX', hx], ['RGB', 'rgb(' + rgb.join(', ') + ')'], ['HSL', 'hsl(' + hsl[0] + ', ' + hsl[1] + '%, ' + hsl[2] + '%)'], ['Luminance', fmt(lum(rgb), 3)]]).html }; });
  add(C8, 'contrast', 'Contrast checker', 'WCAG contrast ratio of two colors', [{ n: 'fg', label: 'Text color', type: 'color', v: '#16181d' }, { n: 'bg', label: 'Background', type: 'color', v: '#ffffff' }], (v) => { const a = lum(hexToRgb(v.fg)), b = lum(hexToRgb(v.bg)); const r = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05); const ok = (x) => (r >= x ? 'Pass' : 'Fail'); return { text: 'Contrast ' + fmt(r, 2) + ':1', html: '<div class="tool-contrast" style="color:' + esc(v.fg) + ';background:' + esc(v.bg) + '"><b>Sample text Aa</b> small sample text</div>' + kv([['Ratio', fmt(r, 2) + ' : 1'], ['AA normal text (4.5)', ok(4.5)], ['AA large text (3)', ok(3)], ['AAA normal text (7)', ok(7)], ['AAA large text (4.5)', ok(4.5)]]).html }; });
  add(C8, 'palette', 'Palette generator', 'Tints, shades and harmonies', [{ n: 'c', label: 'Base color', type: 'color', v: '#2f5bea' }, pick('m', 'Palette', [['shades', 'Tints and shades'], ['comp', 'Complementary'], ['triad', 'Triadic'], ['analog', 'Analogous'], ['split', 'Split complementary']])], (v) => { const [h, s2, l] = rgbToHsl(...hexToRgb(v.c)); let list; if (v.m === 'shades') list = [95, 85, 72, 60, 50, 40, 30, 20, 12].map((L) => rgbToHex(...hslToRgb(h, s2, L))); else { const off = { comp: [0, 180], triad: [0, 120, 240], analog: [-30, 0, 30], split: [0, 150, 210] }[v.m]; list = off.map((o) => rgbToHex(...hslToRgb((h + o + 360) % 360, s2, l))); } return { text: list.join('\n'), html: '<div class="tool-pal">' + list.map((c) => '<div><span style="background:' + c + '"></span><code>' + c + '</code></div>').join('') + '</div>' }; });
  add(C8, 'px-rem', 'PX ↔ REM', 'Convert CSS units', [num('v', 'Value', 24), pick('u', 'From', [['px', 'px'], ['rem', 'rem'], ['pt', 'pt']]), num('base', 'Root font size (px)', 16)], (v) => { const px = v.u === 'px' ? v.v : v.u === 'rem' ? v.v * v.base : v.v * 4 / 3; return kv([['px', fmt(px, 3)], ['rem / em', fmt(px / v.base, 4)], ['pt', fmt(px * 0.75, 3)], ['% of root', fmt(px / v.base * 100, 2) + '%']]); });
  add(C8, 'aspect', 'Aspect ratio', 'Resize while keeping proportions', [num('w', 'Original width', 1920), num('h', 'Original height', 1080), num('nw', 'New width (0 = from height)', 1280), num('nh', 'New height', 0)], (v) => { if (!v.w || !v.h) throw new Error('Enter original size'); const g = gcd(Math.round(v.w), Math.round(v.h)) || 1; const nw = v.nw || (v.nh ? v.nh * v.w / v.h : v.w), nh = v.nw ? v.nw * v.h / v.w : v.nh || v.h; return kv([['Ratio', Math.round(v.w) / g + ':' + Math.round(v.h) / g + ' (' + fmt(v.w / v.h, 4) + ')'], ['New size', fmt(nw, 1) + ' × ' + fmt(nh, 1)]]); });
  add(C8, 'gradient', 'CSS gradient', 'Linear or radial gradient code', [{ n: 'a', label: 'From', type: 'color', v: '#2f5bea' }, { n: 'b', label: 'To', type: 'color', v: '#0f9d76' }, pick('t', 'Type', [['linear', 'Linear'], ['radial', 'Radial']]), num('ang', 'Angle (linear)', 135)], (v) => { const css = v.t === 'linear' ? 'linear-gradient(' + v.ang + 'deg, ' + v.a + ', ' + v.b + ')' : 'radial-gradient(circle, ' + v.a + ', ' + v.b + ')'; return { text: 'background: ' + css + ';', html: '<div class="tool-big-sw" style="background:' + esc(css) + ';height:90px"></div><pre>background: ' + esc(css) + ';</pre>' }; });

  /* ================= AUDIO ================= */
  const C9 = 'Audio';
  custom(C9, 'tone', 'Tone generator', 'Play a test tone at any frequency', (box) => toneUI(box));
  custom(C9, 'metronome', 'Metronome', 'Adjustable tempo with accents', (box) => metronomeUI(box));

  /* ---------- custom tool UIs ---------- */
  let audio = null;
  const ctx = () => { if (!audio) { const A = window.AudioContext || window.webkitAudioContext; if (!A) throw new Error('Audio is not available in this browser'); audio = new A(); } if (audio.state === 'suspended') audio.resume(); return audio; };
  const beep = (f = 880, d = 0.15, vol = 0.2) => { try { const a = ctx(); const o = a.createOscillator(), g = a.createGain(); o.frequency.value = f; g.gain.value = vol; o.connect(g).connect(a.destination); o.start(); g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + d); o.stop(a.currentTime + d + 0.02); } catch (e) { /* no audio */ } };
  const mmss = (s2) => { s2 = Math.max(0, Math.round(s2)); const h = Math.floor(s2 / 3600); return (h ? h + ':' + U.pad(Math.floor(s2 % 3600 / 60)) : Math.floor(s2 / 60)) + ':' + U.pad(s2 % 60); };
  function timerUI(box, pomo) {
    const st = { end: 0, left: pomo ? 25 * 60 : 5 * 60, phase: 'Focus', round: 1 };
    box.innerHTML = '<div class="tool-clock" data-c></div><div class="muted" data-ph style="text-align:center;min-height:20px"></div>' + (pomo ? '<div class="tool-form" style="margin-top:12px"><label class="field"><span>Focus (min)</span><input class="inp" type="number" data-f value="25"></label><label class="field"><span>Short break</span><input class="inp" type="number" data-s value="5"></label><label class="field"><span>Long break</span><input class="inp" type="number" data-l value="15"></label></div>' : '<div class="tool-form" style="margin-top:12px"><label class="field"><span>Minutes</span><input class="inp" type="number" data-m value="5" min="0"></label><label class="field"><span>Seconds</span><input class="inp" type="number" data-sx value="0" min="0" max="59"></label></div>') + '<div class="btn-row" style="justify-content:center;margin-top:12px"><button class="btn primary" data-go>Start</button><button class="btn" data-reset>Reset</button>' + (pomo ? '<button class="btn" data-skip>Skip</button>' : '') + '</div>';
    const c = box.querySelector('[data-c]'), go = box.querySelector('[data-go]'), ph = box.querySelector('[data-ph]');
    const q = (s2) => box.querySelector(s2);
    const base = () => (pomo ? { Focus: +q('[data-f]').value || 25, 'Short break': +q('[data-s]').value || 5, 'Long break': +q('[data-l]').value || 15 }[st.phase] * 60 : (+q('[data-m]').value || 0) * 60 + (+q('[data-sx]').value || 0));
    const next = () => { if (st.phase === 'Focus') { st.phase = st.round % 4 === 0 ? 'Long break' : 'Short break'; } else { st.phase = 'Focus'; st.round++; } st.left = base(); st.end = Date.now() + st.left * 1000; };
    const paint = () => {
      const left = st.end ? (st.end - Date.now()) / 1000 : st.left;
      c.textContent = mmss(Math.ceil(left));
      go.textContent = st.end ? 'Pause' : 'Start';
      ph.textContent = pomo ? st.phase + ' · round ' + st.round : '';
      if (st.end && left <= 0) { beep(880, 0.3); setTimeout(() => beep(1175, 0.3), 350); UI.toast(pomo ? st.phase + ' finished' : 'Timer finished', { ms: 6000 }); if (pomo) next(); else { st.end = 0; st.left = base(); } }
    };
    go.onclick = () => { if (st.end) { st.left = Math.max(0, (st.end - Date.now()) / 1000); st.end = 0; } else { if (!st.left) st.left = base(); st.end = Date.now() + st.left * 1000; ctx(); } paint(); };
    q('[data-reset]').onclick = () => { st.end = 0; st.phase = 'Focus'; st.round = 1; st.left = base(); paint(); };
    if (pomo) q('[data-skip]').onclick = () => { const run = !!st.end; next(); if (!run) { st.end = 0; } paint(); };
    box.addEventListener('input', () => { if (!st.end) { st.left = base(); paint(); } });
    paint();
    const t = setInterval(paint, 250);
    return () => clearInterval(t);
  }
  function stopwatchUI(box) {
    const st = { start: 0, acc: 0, laps: [] };
    box.innerHTML = '<div class="tool-clock" data-c>0:00.0</div><div class="btn-row" style="justify-content:center;margin-top:12px"><button class="btn primary" data-go>Start</button><button class="btn" data-lap>Lap</button><button class="btn" data-reset>Reset</button></div><div class="row-list" data-laps style="margin-top:12px"></div>';
    const c = box.querySelector('[data-c]'), go = box.querySelector('[data-go]');
    const el = () => st.acc + (st.start ? Date.now() - st.start : 0);
    const f = (ms) => Math.floor(ms / 60000) + ':' + U.pad(Math.floor(ms % 60000 / 1000)) + '.' + Math.floor(ms % 1000 / 100);
    const paint = () => { c.textContent = f(el()); go.textContent = st.start ? 'Pause' : 'Start'; };
    const drawLaps = () => { box.querySelector('[data-laps]').innerHTML = st.laps.map((l, i) => '<div class="r"><span class="t">Lap ' + (st.laps.length - i) + '</span><em>' + f(l.split) + ' · ' + f(l.total) + '</em></div>').join(''); };
    go.onclick = () => { if (st.start) { st.acc += Date.now() - st.start; st.start = 0; } else st.start = Date.now(); paint(); };
    box.querySelector('[data-lap]').onclick = () => { const t = el(); const prev = st.laps[0] ? st.laps[0].total : 0; st.laps.unshift({ total: t, split: t - prev }); drawLaps(); };
    box.querySelector('[data-reset]').onclick = () => { st.start = 0; st.acc = 0; st.laps = []; drawLaps(); paint(); };
    const t = setInterval(paint, 100);
    paint();
    return () => clearInterval(t);
  }
  function toneUI(box) {
    let osc = null, gain = null;
    box.innerHTML = '<div class="tool-form"><label class="field"><span>Frequency (Hz)</span><input class="inp" type="number" data-f value="440" min="20" max="20000"></label><label class="field"><span>Wave</span><select class="inp" data-w><option>sine</option><option>square</option><option>triangle</option><option>sawtooth</option></select></label><label class="field"><span>Volume</span><input type="range" data-v min="0" max="100" value="20"></label></div><input type="range" data-fr min="20" max="2000" value="440" style="width:100%;margin-top:10px" aria-label="Frequency slider"><div class="btn-row" style="justify-content:center;margin-top:12px"><button class="btn primary" data-go>Play</button><button class="btn" data-a4>A4 440</button><button class="btn" data-c4>C4 261.6</button></div>';
    const q = (s2) => box.querySelector(s2);
    const upd = () => { if (osc) { osc.frequency.value = +q('[data-f]').value || 440; osc.type = q('[data-w]').value; gain.gain.value = (+q('[data-v]').value) / 400; } };
    q('[data-go]').onclick = () => { if (osc) { osc.stop(); osc = null; q('[data-go]').textContent = 'Play'; return; } const a = ctx(); osc = a.createOscillator(); gain = a.createGain(); osc.connect(gain).connect(a.destination); upd(); osc.start(); q('[data-go]').textContent = 'Stop'; };
    q('[data-fr]').oninput = (e) => { q('[data-f]').value = e.target.value; upd(); };
    box.addEventListener('input', (e) => { if (e.target !== q('[data-fr]')) upd(); });
    box.addEventListener('change', upd);
    q('[data-a4]').onclick = () => { q('[data-f]').value = 440; upd(); };
    q('[data-c4]').onclick = () => { q('[data-f]').value = 261.63; upd(); };
    return () => { if (osc) try { osc.stop(); } catch (e) { /* ignore */ } };
  }
  function metronomeUI(box) {
    let timer = null, beat = 0;
    box.innerHTML = '<div class="tool-clock" data-bpmv>120</div><input type="range" data-bpm min="30" max="240" value="120" style="width:100%" aria-label="Tempo"><div class="tool-form" style="margin-top:10px"><label class="field"><span>Beats per bar</span><input class="inp" type="number" data-bar value="4" min="1" max="12"></label></div><div class="tool-beats" data-beats></div><div class="btn-row" style="justify-content:center;margin-top:12px"><button class="btn primary" data-go>Start</button><button class="btn" data-tap>Tap tempo</button></div>';
    const q = (s2) => box.querySelector(s2);
    const taps = [];
    const drawBeats = () => { const n = U.clamp(+q('[data-bar]').value || 4, 1, 12); q('[data-beats]').innerHTML = Array.from({ length: n }, (_, i) => '<i class="' + (timer && i === (beat - 1 + n) % n ? 'on' : '') + '"></i>').join(''); };
    const tick = () => { const n = U.clamp(+q('[data-bar]').value || 4, 1, 12); beep(beat % n === 0 ? 1500 : 1000, 0.05, 0.3); beat = (beat + 1) % n; drawBeats(); };
    const start = () => { stop(); ctx(); beat = 0; tick(); timer = setInterval(tick, 60000 / (+q('[data-bpm]').value)); q('[data-go]').textContent = 'Stop'; };
    const stop = () => { if (timer) clearInterval(timer); timer = null; q('[data-go]').textContent = 'Start'; drawBeats(); };
    q('[data-go]').onclick = () => (timer ? stop() : start());
    q('[data-bpm]').oninput = (e) => { q('[data-bpmv]').textContent = e.target.value; if (timer) start(); };
    q('[data-bar]').oninput = drawBeats;
    q('[data-tap]').onclick = () => { const t = Date.now(); taps.push(t); while (taps.length > 5) taps.shift(); if (taps.length >= 2) { const avg = (taps[taps.length - 1] - taps[0]) / (taps.length - 1); const bpm = U.clamp(Math.round(60000 / avg), 30, 240); q('[data-bpm]').value = bpm; q('[data-bpmv]').textContent = bpm; if (timer) start(); } };
    drawBeats();
    return stop;
  }

  K.TOOLS = T;
  const CATS = Array.from(new Set(T.map((t) => t.cat)));
  const st = { q: '', cat: '', vals: {} };
  const favs = () => K.db.settings.toolFavs || [];
  const recents = () => K.db.settings.toolRecent || [];
  const uses = () => K.db.settings.toolUse || {};
  const presetsOf = (id) => ((K.db.settings.toolPresets || {})[id] || []);
  const histOf = (id) => ((K.db.settings.toolHist || {})[id] || []);
  const putMap = (key, id, list) => { const all = Object.assign({}, K.db.settings[key] || {}); if (list && list.length) all[id] = list; else delete all[id]; K.db.setSetting(key, all); };
  const firstText = (t) => (t.inputs || []).find((i) => i.type === 'textarea' || i.type === 'text');

  /* Run a tool with values (also used by tests and other apps) */
  K.runTool = (id, vals) => {
    const t = T.find((x) => x.id === id);
    if (!t || !t.run) throw new Error('Unknown tool ' + id);
    const v = {};
    t.inputs.forEach((i) => { v[i.n] = vals && vals[i.n] !== undefined ? vals[i.n] : i.v; if (i.type === 'number') v[i.n] = +v[i.n] || 0; });
    const r = t.run(v);
    return typeof r === 'string' ? r : r && r.text !== undefined ? r.text : String(r);
  };

  function inputHtml(i, val) {
    const id = 'ti_' + i.n;
    if (i.type === 'textarea') return '<label class="field full" for="' + id + '"><span>' + esc(i.label) + '</span><textarea class="inp" id="' + id + '" name="' + i.n + '" rows="' + (i.rows || 5) + '" spellcheck="false">' + esc(val) + '</textarea></label>';
    if (i.type === 'select') return '<label class="field" for="' + id + '"><span>' + esc(i.label) + '</span><select class="inp" id="' + id + '" name="' + i.n + '">' + i.options.map((o) => { const ov = Array.isArray(o) ? o[0] : o, ol = Array.isArray(o) ? o[1] : o; return '<option value="' + esc(ov) + '"' + (String(ov) === String(val) ? ' selected' : '') + '>' + esc(ol) + '</option>'; }).join('') + '</select></label>';
    if (i.type === 'checkbox') return '<label class="field check"><input type="checkbox" name="' + i.n + '"' + (val ? ' checked' : '') + '><span>' + esc(i.label) + '</span></label>';
    return '<label class="field" for="' + id + '"><span>' + esc(i.label) + '</span><input class="inp" id="' + id + '" name="' + i.n + '" type="' + i.type + '" value="' + esc(val) + '"' + (i.type === 'number' ? ' step="any"' : '') + '></label>';
  }

  function toolView(box, t) {
    const saved = st.vals[t.id] || {};
    K.db.setSetting('toolUse', Object.assign({}, uses(), { [t.id]: (uses()[t.id] || 0) + 1 }));
    const fav = favs().includes(t.id);
    const el = U.h('<div class="tool-page"><div class="tool-head"><div style="flex:1;min-width:0"><h2>' + esc(t.name) + '</h2>' + (K.pref('toolsDescriptions') ? '<div class="muted sm">' + esc(t.desc) + '</div>' : '') + '</div><button class="icon-btn' + (fav ? ' on' : '') + '" data-fav title="' + (fav ? 'Remove from favorites' : 'Add to favorites') + '">' + K.icon('star') + '</button></div><div class="tool-body"></div></div>');
    box.appendChild(el);
    const body = el.querySelector('.tool-body');
    el.querySelector('[data-fav]').onclick = (e) => { const f = favs().slice(); const i = f.indexOf(t.id); if (i >= 0) f.splice(i, 1); else f.unshift(t.id); K.db.setSetting('toolFavs', f); e.currentTarget.classList.toggle('on', i < 0); drawList(); };
    K.db.setSetting('toolRecent', [t.id].concat(recents().filter((x) => x !== t.id)).slice(0, 8));
    if (t.custom) { body.classList.add('tool-custom'); return t.custom(body); }
    const form = U.h('<form class="tool-form" onsubmit="return false">' + t.inputs.map((i) => inputHtml(i, saved[i.n] !== undefined ? saved[i.n] : i.v)).join('') + '</form>');
    body.appendChild(form);
    const bar = U.h('<div class="btn-row tool-bar">' + (K.pref('toolsLive') ? '' : '<button class="btn primary" data-run>' + K.icon('play') + 'Run</button>') + '<button class="btn" data-copy>' + K.icon('copy') + 'Copy result</button><button class="btn" data-note>' + K.icon('notes') + 'Save to note</button><button class="btn" data-reset>' + K.icon('refresh') + 'Reset</button><button class="btn" data-tmore title="More: presets, history, send to another tool">' + K.icon('more') + 'More</button></div>');
    body.appendChild(bar);
    const out = U.h('<div class="tool-out" aria-live="polite"></div>');
    body.appendChild(out);
    let lastText = '';
    const read = () => { const v = {}; t.inputs.forEach((i) => { const f = form.querySelector('[name="' + i.n + '"]'); v[i.n] = i.type === 'checkbox' ? f.checked : i.type === 'number' ? (f.value === '' ? 0 : +f.value) : f.value; }); return v; };
    const run = () => {
      const v = read();
      st.vals[t.id] = v;
      try {
        const r = t.run(v);
        if (r && typeof r === 'object') { out.innerHTML = r.html; lastText = r.text != null ? r.text : out.textContent; }
        else { lastText = String(r == null ? '' : r); out.innerHTML = '<pre>' + esc(lastText) + '</pre>'; }
        out.classList.remove('err');
      } catch (e) { out.innerHTML = '<div class="tool-err">' + esc(e.message || String(e)) + '</div>'; lastText = ''; }
    };
    const live = U.debounce(run, 120);
    if (K.pref('toolsLive')) { form.addEventListener('input', live); form.addEventListener('change', run); }
    else bar.querySelector('[data-run]').onclick = run;
    form.addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); run(); } });
    bar.querySelector('[data-copy]').onclick = () => { if (!lastText) return UI.toast('Nothing to copy'); (K.copyText || ((x) => navigator.clipboard.writeText(x)))(lastText.length > 60 ? lastText : lastText); };
    bar.querySelector('[data-note]').onclick = () => { if (!lastText) return UI.toast('Nothing to save'); const n = K.db.create('notes', { title: t.name + ' · ' + U.today(), body: '```\n' + lastText + '\n```\n', tags: ['tools'] }, { label: 'Save tool result' }); UI.toast('Saved to Notes', { action: { label: 'Open', run: () => { location.hash = '#/notes/' + n.id; } } }); };
    bar.querySelector('[data-reset]').onclick = () => { delete st.vals[t.id]; K.shell.render(); };
    const setVals = (v) => { t.inputs.forEach((i) => { const f = form.querySelector('[name="' + i.n + '"]'); if (!f || v[i.n] === undefined) return; if (i.type === 'checkbox') f.checked = !!v[i.n]; else f.value = v[i.n]; }); run(); };
    const ft = firstText(t);
    const setFirst = (text) => { if (!ft) return UI.toast('This tool has no text input'); const f = form.querySelector('[name="' + ft.n + '"]'); f.value = text; run(); };
    const record = U.debounce(() => { if (!lastText) return; const h = histOf(t.id); if (h[0] && h[0].text === lastText.slice(0, 400)) return; putMap('toolHist', t.id, [{ at: Date.now(), vals: read(), text: lastText.slice(0, 400) }].concat(h).slice(0, 10)); }, 2000);
    form.addEventListener('input', record); form.addEventListener('change', record);
    const pickFromList = async (title, list, label) => {
      const body = U.h('<div class="row-list">' + list.map((x, i) => '<a href="#" data-pi="' + i + '"><span class="t">' + esc(label(x)) + '</span>' + (x.at ? '<em>' + esc(U.ago(x.at)) + '</em>' : '') + '</a>').join('') + '</div>');
      const i = await UI.modal({ title, body, actions: [{ label: 'Close', value: null }], onOpen: (bd, close) => bd.addEventListener('click', (e) => { const a = e.target.closest('[data-pi]'); if (a) { e.preventDefault(); close(+a.dataset.pi); } }) });
      return typeof i === 'number' ? list[i] : null;
    };
    bar.querySelector('[data-tmore]').onclick = (e) => UI.menu(e.currentTarget, [
      { label: 'Save inputs as preset…', icon: 'save', run: async () => { const n = await UI.prompt('Preset name', '', { title: 'Save preset', ok: 'Save' }); if (!n) return; putMap('toolPresets', t.id, presetsOf(t.id).filter((x) => x.name !== n).concat({ name: n, vals: read() })); UI.toast('Preset “' + n + '” saved'); } },
      { label: 'Load a preset' + (presetsOf(t.id).length ? ' (' + presetsOf(t.id).length + ')' : ''), icon: 'bookmarks', run: async () => { const l = presetsOf(t.id); if (!l.length) return UI.toast('No presets for this tool yet'); const x = await pickFromList('Presets', l, (p) => p.name); if (x) setVals(x.vals); } },
      { label: 'Delete a preset…', icon: 'trash', run: async () => { const l = presetsOf(t.id); if (!l.length) return UI.toast('No presets to delete'); const x = await pickFromList('Delete which preset?', l, (p) => p.name); if (x) { putMap('toolPresets', t.id, l.filter((p) => p.name !== x.name)); UI.toast('Deleted “' + x.name + '”'); } } },
      { label: 'History (last 10 results)', icon: 'clock', run: async () => { const l = histOf(t.id); if (!l.length) return UI.toast('No history yet. Results are kept a couple of seconds after you stop typing.'); const x = await pickFromList('History', l, (h) => h.text.replace(/\s+/g, ' ').slice(0, 80) || '(empty)'); if (x) setVals(x.vals); } },
      '-',
      { label: 'Use result as input', icon: 'refresh', run: () => { if (!lastText) return UI.toast('Nothing to use'); setFirst(lastText); } },
      { label: 'Send result to another tool…', icon: 'right', run: async () => {
        if (!lastText) return UI.toast('Nothing to send');
        const targets = T.filter((x) => x.id !== t.id && !x.custom && firstText(x));
        const v = await UI.form({ title: 'Send result to', ok: 'Send', fields: [{ name: 'id', label: 'Tool', type: 'select', value: targets[0].id, options: targets.map((x) => ({ value: x.id, label: x.cat + ' · ' + x.name })) }] });
        if (!v) return;
        const tg = T.find((x) => x.id === v.id); st.vals[tg.id] = Object.assign({}, st.vals[tg.id] || {}, { [firstText(tg).n]: lastText });
        location.hash = '#/tools/' + tg.id;
      } },
      { label: 'Paste clipboard into input', icon: 'clipboard', run: () => { if (!navigator.clipboard || !navigator.clipboard.readText) return UI.toast('Clipboard reading is not available here. Paste with Ctrl V.'); navigator.clipboard.readText().then(setFirst, () => UI.toast('Clipboard access was blocked. Paste with Ctrl V.')); } },
      { label: 'Download result (.txt)', icon: 'download', run: () => { if (!lastText) return UI.toast('Nothing to download'); U.download(U.safeName(t.name) + '.txt', lastText + '\n', 'text/plain'); } },
      { label: 'Copy link with these inputs', icon: 'link', run: () => { const url = location.href.split('#')[0] + '#/tools/' + t.id + '?v=' + encodeURIComponent(b64enc(JSON.stringify(read()))); K.copyText(url); } }
    ]);
    run();
    setTimeout(() => { const f = form.querySelector('textarea, input:not([type=checkbox]), select'); if (f && innerWidth > 900) f.focus(); }, 30);
    return null;
  }

  let drawList = () => {};
  K.register({
    key: 'tools', title: 'Tools', noun: 'Tool', icon: 'tools',
    docTitle: (id) => { const t = T.find((x) => x.id === id); return t ? t.name : ''; },
    render(view, r) {
      const cur = r.id && T.find((x) => x.id === r.id);
      if (cur && r.q && r.q.get('v')) { try { st.vals[cur.id] = JSON.parse(b64dec(r.q.get('v'))); } catch (e) { UI.toast('That tool link could not be read', { error: true }); } }
      const el = U.h('<div class="split tools' + (cur ? ' has-detail' : '') + '"><aside class="split-list"><div class="list-tools"><input class="inp sm" type="search" placeholder="Find a tool (' + T.length + ')" data-tq value="' + esc(st.q) + '" aria-label="Find a tool"><select class="inp sm" data-tc style="width:110px" aria-label="Category"><option value="">All</option><option value="__fav"' + (st.cat === '__fav' ? ' selected' : '') + '>★ Favorites</option>' + CATS.map((c) => '<option' + (st.cat === c ? ' selected' : '') + '>' + esc(c) + '</option>').join('') + '</select><button class="icon-btn" data-trand title="Open a random tool">' + K.icon('shuffle') + '</button></div><div class="list-body" data-tl></div></aside><section class="split-detail"></section></div>');
      view.appendChild(el);
      const list = el.querySelector('[data-tl]');
      drawList = () => {
        const q = st.q.trim();
        let items = T.filter((t) => (!st.cat || (st.cat === '__fav' ? favs().includes(t.id) : t.cat === st.cat)) && (!q || U.fuzzy(q, t.name + ' ' + t.desc + ' ' + t.cat + ' ' + t.id) > 0));
        if (q) items.sort((a, b) => U.fuzzy(q, b.name) - U.fuzzy(q, a.name));
        let h = '';
        if (!q && !st.cat && (favs().length || recents().length)) {
          const fv = favs().map((id) => T.find((x) => x.id === id)).filter(Boolean);
          if (fv.length) h += '<div class="tool-cat">★ Favorites</div>' + fv.map((t) => row(t)).join('');
          const mu = Object.entries(uses()).filter(([id, n]) => n >= 3 && !favs().includes(id)).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([id]) => T.find((x) => x.id === id)).filter(Boolean);
          if (mu.length) h += '<div class="tool-cat">Most used</div>' + mu.map((t) => row(t)).join('');
          const rc = recents().filter((id) => !favs().includes(id) && !mu.some((m) => m.id === id)).map((id) => T.find((x) => x.id === id)).filter(Boolean).slice(0, 5);
          if (rc.length) h += '<div class="tool-cat">Recent</div>' + rc.map((t) => row(t)).join('');
        }
        let lastCat = '';
        items.forEach((t) => { if (!q && t.cat !== lastCat) { h += '<div class="tool-cat">' + esc(t.cat) + ' <span class="badge">' + T.filter((x) => x.cat === t.cat).length + '</span></div>'; lastCat = t.cat; } h += row(t); });
        list.innerHTML = h || '<div class="empty sm">No tools match</div>';
      };
      const row = (t) => '<a class="list-row' + (cur && cur.id === t.id ? ' on' : '') + '" href="#/tools/' + t.id + '"><div class="lr-t">' + (favs().includes(t.id) ? K.icon('star') : '') + esc(t.name) + '</div>' + (K.pref('toolsDescriptions') ? '<div class="lr-s">' + esc(t.desc) + '</div>' : '') + '</a>';
      drawList();
      el.querySelector('[data-tq]').addEventListener('input', (e) => { st.q = e.target.value; drawList(); });
      el.querySelector('[data-tq]').addEventListener('keydown', (e) => { if (e.key === 'Enter') { const a = list.querySelector('.list-row'); if (a) location.hash = a.getAttribute('href'); } });
      el.querySelector('[data-tc]').onchange = (e) => { st.cat = e.target.value; drawList(); };
      el.querySelector('[data-trand]').onclick = () => { const pool = T.filter((x) => !cur || x.id !== cur.id); location.hash = '#/tools/' + pool[Math.floor(Math.random() * pool.length)].id; };
      const det = el.querySelector('.split-detail');
      if (cur) {
        det.appendChild(U.h('<a class="back-link" href="#/tools">' + K.icon('left') + '<span>All tools</span></a>'));
        const scroll = U.h('<div class="detail-scroll"></div>');
        det.appendChild(scroll);
        const on = list.querySelector('.on');
        if (on) on.scrollIntoView({ block: 'nearest' });
        return toolView(scroll, cur) || undefined;
      }
      det.innerHTML = '<div class="empty big">' + K.icon('tools', 'xl') + '<p>' + T.length + ' offline tools in ' + CATS.length + ' categories</p><div class="tool-cats">' + CATS.map((c) => '<button class="btn sm" data-cat="' + esc(c) + '">' + esc(c) + ' · ' + T.filter((x) => x.cat === c).length + '</button>').join('') + '</div></div>';
      det.addEventListener('click', (e) => { const b = e.target.closest('[data-cat]'); if (b) { st.cat = b.dataset.cat; el.querySelector('[data-tc]').value = st.cat; drawList(); } });
      if (innerWidth > 900) setTimeout(() => { const q = el.querySelector('[data-tq]'); if (q && !U.isTyping()) q.focus(); }, 30);
      return undefined;
    },
    onKey(e) {
      if (e.ctrlKey || e.metaKey) return;
      const k = e.key.toLowerCase();
      if (k === 'f' && !e.altKey) { const q = document.querySelector('[data-tq]'); if (q) { e.preventDefault(); q.focus(); q.select(); } return; }
      if ((k === 'j' || k === 'k') && !e.altKey) {
        const rows = U.$$('[data-tl] .list-row'); if (!rows.length) return;
        const hrefs = rows.map((a) => a.getAttribute('href')), at = hrefs.indexOf(location.hash.split('?')[0]);
        const nx = at < 0 ? 0 : U.clamp(at + (k === 'j' ? 1 : -1), 0, rows.length - 1);
        e.preventDefault(); location.hash = hrefs[nx];
      }
    },
    commands: [{ title: 'Tools: open a random tool', icon: 'shuffle', run: () => K.shell.go('tools', T[Math.floor(Math.random() * T.length)].id) }].concat(T.map((t) => ({ title: 'Tool: ' + t.name, icon: 'tools', keywords: t.desc + ' ' + t.cat, run: () => K.shell.go('tools', t.id) })))
  });
})();
