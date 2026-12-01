/* GSD Docs Pro: proofing and language.
   Spelling (own dictionary, no network), grammar and style rules, thesaurus, dictionary,
   AutoCorrect and AutoFormat as you type, translation, accessibility checker, dictation,
   Read Aloud, Immersive Reader and an on-device AI assistant.
   Features marked "on-device" use the browser's built-in APIs when present and say so when not. */
(function () {
  'use strict';
  const DP = K.dp, U = K.util, UI = K.ui, esc = U.esc;
  const HL = typeof CSS !== 'undefined' && CSS.highlights && typeof Highlight !== 'undefined';

  /* ---------- small key-value store for large data (imported thesaurus, dictionary) ---------- */
  const idb = () => new Promise((res, rej) => { const r = indexedDB.open('gsd-docs-pro', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
  DP.store = {
    get: async (k) => { const db = await idb(); return new Promise((res) => { const q = db.transaction('kv').objectStore('kv').get(k); q.onsuccess = () => res(q.result); q.onerror = () => res(undefined); }); },
    set: async (k, v) => { const db = await idb(); return new Promise((res, rej) => { const t = db.transaction('kv', 'readwrite'); t.objectStore('kv').put(v, k); t.oncomplete = () => res(); t.onerror = () => rej(t.error); }); },
    del: async (k) => { const db = await idb(); return new Promise((res) => { const t = db.transaction('kv', 'readwrite'); t.objectStore('kv').delete(k); t.oncomplete = () => res(); }); },
  };

  DP.css('dp-proof-css', `
::highlight(dp-spell) { text-decoration: underline wavy #d32f2f; text-decoration-skip-ink: none; text-underline-offset: 3px; }
::highlight(dp-grammar) { text-decoration: underline double #1a56db; text-underline-offset: 3px; }
::highlight(dp-style) { text-decoration: underline dotted #7c3aed; text-underline-offset: 3px; }
::highlight(dp-read) { background: #ffe066; color: #000; }
::highlight(dp-cur) { background: rgba(26,86,219,.18); }
.dp-sugg { display: flex; flex-wrap: wrap; gap: 4px; margin: 6px 0; }
.dp-ctx { font-size: 13px; line-height: 1.5; background: var(--bg-2, #f6f7f9); border-radius: 6px; padding: 6px 8px; margin: 6px 0; }
.dp-ctx b { color: #d32f2f; }
.dp-ai-out { white-space: pre-wrap; font-size: 13px; line-height: 1.5; background: var(--bg-2, #f6f7f9); border-radius: 6px; padding: 8px; margin: 8px 0; max-height: 320px; overflow: auto; }
.dp-dict-int { color: var(--text-3, #888); font-style: italic; }
.dp-readbar { position: sticky; top: 0; z-index: 5; display: flex; gap: 6px; align-items: center; padding: 6px 10px; background: var(--bg-1, #fff); border-bottom: 1px solid var(--line, #ddd); font-size: 12px; }
.dp-ir { position: fixed; inset: 0; z-index: 9000; display: flex; flex-direction: column; background: #fbf6e9; color: #222; }
.dp-ir.th-dark { background: #1d1f23; color: #e8e8e8; } .dp-ir.th-sepia { background: #f4ecd8; color: #5b4636; } .dp-ir.th-blue { background: #e7f0fb; color: #10243d; } .dp-ir.th-white { background: #fff; color: #111; }
.dp-ir-bar { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; padding: 8px 16px; border-bottom: 1px solid rgba(0,0,0,.12); font-size: 13px; background: rgba(255,255,255,.4); }
.dp-ir-bar select, .dp-ir-bar input { font: inherit; }
.dp-ir-scroll { flex: 1; overflow: auto; position: relative; }
.dp-ir-text { max-width: var(--ir-w, 46em); margin: 0 auto; padding: 40px 24px 50vh; font-size: var(--ir-size, 26px); line-height: var(--ir-lh, 1.9); letter-spacing: var(--ir-ls, .02em); word-spacing: var(--ir-ws, .12em); font-family: var(--ir-font, Verdana, sans-serif); }
.dp-ir-text img { max-width: 100%; }
.dp-ir-text .syl { border-right: 2px dotted currentColor; opacity: .55; margin: 0 1px; }
.dp-ir-text .pos-n { color: #b00060; } .dp-ir-text .pos-v { color: #1b7f3b; } .dp-ir-text .pos-a { color: #1a56db; } .dp-ir-text .pos-d { color: #b26b00; }
.dp-ir-focus { position: fixed; left: 0; right: 0; pointer-events: none; box-shadow: 0 0 0 100vmax rgba(0,0,0,.55); border-radius: 4px; display: none; }
.dp-dict-live { color: var(--text-3); font-style: italic; }
`);

  /* ======================================================================
     SPELLING
     ====================================================================== */
  const SP = DP.spell = {};
  let words = null, loading = null;
  const cache = new Map();
  const opts = () => Object.assign({ live: true, grammar: true, style: false, ignoreUpper: true, ignoreDigits: true, ignoreUrls: true, autocorrect: true, autoformat: true, capSentence: true, capDays: true, twoCaps: true, capsLock: true }, DP.get('proof') || {});
  SP.opts = opts;
  const userDict = () => new Set((DP.get('userDict') || []).map((w) => w.toLowerCase()));
  const ignored = new Set();
  SP.load = () => {
    if (words) return Promise.resolve(words);
    if (loading) return loading;
    loading = (async () => {
      if (!K.dpWords) await DP.loadScript('js/data/dp-words-en.js');
      const text = await DP.gunzip(K.dpWords);
      words = new Set(text.split('\n'));
      K.dpWords = null; /* free the compressed copy */
      return words;
    })();
    return loading;
  };
  SP.ready = () => !!words;
  const norm = (w) => w.replace(/[’‘]/g, "'");
  /* is this word spelled correctly? */
  SP.known = (raw) => {
    const w = norm(raw).replace(/^'+|'+$/g, '');
    if (!w || !words) return true;
    if (cache.has(w)) return cache.get(w);
    const o = opts(), lo = w.toLowerCase();
    let ok = words.has(w) || ignored.has(lo) || userDict().has(lo);
    if (!ok && /^[A-Z][a-z']*$/.test(w)) ok = words.has(lo);
    if (!ok && /^[A-Z]+$/.test(w)) ok = (o.ignoreUpper && w.length > 1) || words.has(lo) || words.has(w[0] + lo.slice(1));
    if (!ok && /'s$/i.test(w)) ok = SP.known(w.slice(0, -2));
    if (!ok && /s'$/i.test(w)) ok = SP.known(w.slice(0, -1));
    if (!ok && w.includes('-')) ok = w.split('-').every((p) => !p || SP.known(p));
    if (!ok && /^(re|un|non|pre|co|over|under|anti|sub|super|semi|multi|self|mis|out)[a-z]{3,}$/i.test(w)) { const m = lo.match(/^(re|un|non|pre|co|over|under|anti|sub|super|semi|multi|self|mis|out)(.*)$/); ok = words.has(m[2]); }
    if (cache.size > 20000) cache.clear();
    cache.set(w, ok);
    return ok;
  };
  const ALPHA = "abcdefghijklmnopqrstuvwxyz'";
  const edits1 = (w) => {
    const out = new Set();
    for (let i = 0; i <= w.length; i++) {
      const a = w.slice(0, i), b = w.slice(i);
      if (b) out.add(a + b.slice(1));
      if (b.length > 1) out.add(a + b[1] + b[0] + b.slice(2));
      for (const c of ALPHA) { if (b) out.add(a + c + b.slice(1)); out.add(a + c + b); }
    }
    for (let i = 1; i < w.length; i++) out.add(w.slice(0, i) + ' ' + w.slice(i));
    return out;
  };
  const COMMON = new Set('the be to of and a in that have it for not on with he as you do at this but his by from they we say her she or an will my one all would there their what so up out if about who get which go me when make can like time no just him know take people into year your good some could them see other than then now look only come its over think also back after use two how our work first well way even new want because any these give day most us'.split(' '));
  SP.suggest = (raw, max = 7) => {
    const w = norm(raw), lo = w.toLowerCase();
    if (!words) return [];
    const ok = (x) => x.includes(' ') ? x.split(' ').every((p) => words.has(p)) : words.has(x);
    const score = new Map();
    const e1 = edits1(lo);
    e1.forEach((x) => { if (x !== lo && ok(x)) score.set(x, 1); });
    if (score.size < max && lo.length <= 12) {
      e1.forEach((y) => { if (y.includes(' ')) return; edits1(y).forEach((x) => { if (!score.has(x) && x !== lo && !x.includes(' ') && words.has(x)) score.set(x, 2); }); });
    }
    const rank = (x) => score.get(x) * 10 + (x[0] === lo[0] ? 0 : 3) + Math.abs(x.length - lo.length) + (COMMON.has(x) ? -2 : 0) + (x.includes(' ') ? 2 : 0);
    let list = Array.from(score.keys()).sort((a, b) => rank(a) - rank(b) || a.localeCompare(b)).slice(0, max);
    /* match the case of the original */
    if (/^[A-Z][^A-Z]*$/.test(w)) list = list.map((x) => x[0].toUpperCase() + x.slice(1));
    else if (/^[A-Z]+$/.test(w) && w.length > 1) list = list.map((x) => x.toUpperCase());
    return list;
  };

  /* collect the text of the editor as runs of text nodes, skipping text that is not proofed */
  const SKIP = 'del,code,pre,kbd,[spellcheck=false],[data-dpt],.docw-ref,.cm-skip,[contenteditable=false],a[href^="http"],.ff,.math,.eq';
  const WORD = /[A-Za-zÀ-ɏ][A-Za-zÀ-ɏ'’]*[A-Za-zÀ-ɏ]|[A-Za-z]/g;
  const blocksOf = (ed) => {
    const out = [];
    const bl = ed.querySelectorAll(DP.BLOCK);
    const list = bl.length ? Array.from(bl).filter((b) => !b.querySelector(DP.BLOCK)) : [ed];
    list.forEach((b) => {
      const nodes = DP.textNodes(b).filter((n) => { const m = n.parentElement && n.parentElement.closest(SKIP); return !m || !ed.contains(m) || m === ed; }); if (!nodes.length) return;
      let text = '', map = [];
      nodes.forEach((n) => { map.push([text.length, n]); text += n.data; });
      out.push({ b, text, map });
    });
    return out;
  };
  const rangeAt = (blk, s, e) => {
    const find = (pos, end) => { for (let i = blk.map.length - 1; i >= 0; i--) { const [st, n] = blk.map[i]; if (pos > st || (pos === st && !end) || (pos === st && i === 0)) return [n, Math.min(pos - st, n.length)]; } return [blk.map[0][1], 0]; };
    const [sn, so] = find(s, false), [en, eo] = find(e, true);
    const r = document.createRange(); try { r.setStart(sn, so); r.setEnd(en, eo); } catch (x) { return null; } return r;
  };
  SP.rangeAt = rangeAt; SP.blocksOf = blocksOf;

  /* ---------- grammar and style rules ---------- */
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  const AN_EXC = /^(one|once|uni|use|usu|usa|ure|eu|ewe|ufo|ute|uk\b|u\.)/i, A_EXC = /^(hour|honest|honou?r|heir|herb\b|fbi|mba|mri|nba|fda|sos|x-?ray|rsvp|l\.|m\.|s\.|f\.)/i;
  const RULES = [
    { id: 'repeat', kind: 'grammar', re: /\b(\w+)(\s+)\1\b/gi, msg: 'Repeated word', fix: (m) => m[1], skip: (m) => /^(that|had|is|bye|ha|no|very|so|knock|bla|blah|chop|tut)$/i.test(m[1]) },
    { id: 'a-an', kind: 'grammar', re: /\b([Aa])\s+([aeiouAEIOU][\w-]*)/g, msg: 'Use “an” before a vowel sound', fix: (m) => m[1] + 'n ' + m[2], skip: (m) => AN_EXC.test(m[2]) },
    { id: 'an-a', kind: 'grammar', re: /\b([Aa])n\s+([b-df-hj-np-tv-zB-DF-HJ-NP-TV-Z][\w-]*)/g, msg: 'Use “a” before a consonant sound', fix: (m) => m[1] + ' ' + m[2], skip: (m) => A_EXC.test(m[2]) || /^[A-Z]{2,}/.test(m[2]) },
    { id: 'spaces', kind: 'grammar', re: /(\S)( {2,})(?=\S)/g, msg: 'Extra spaces', fix: (m) => m[1] + ' ' },
    { id: 'sp-punct', kind: 'grammar', re: /(\w)( +)([,.;:!?])(?!\w)/g, msg: 'Space before punctuation', fix: (m) => m[1] + m[3], skip: (m) => m[3] === '.' && false },
    { id: 'no-space', kind: 'grammar', re: /([a-z]{2,})([,;!?]|\.(?=[A-Z][a-z]))([A-Za-z]{2,})/g, msg: 'Add a space after the punctuation', fix: (m) => m[1] + m[2] + ' ' + m[3], skip: (m) => /^(www|com|org|net|io|js|html)$/i.test(m[3]) || /^(e|i)$/.test(m[1]) },
    { id: 'cap-start', kind: 'grammar', re: /(^|[.!?]\s+)([a-z])(\w*)/g, msg: 'Start the sentence with a capital letter', fix: (m) => m[1] + m[2].toUpperCase() + m[3], skip: (m, t, i) => { const before = t.slice(Math.max(0, i - 6), i + m[1].length); return /(e\.g|i\.e|etc|vs|cf|approx|p|pp|no|fig|al)\.\s+$/i.test(before) || /^(e|i)$/.test(m[2] + m[3]) || /^(iphone|ipad|ios|macos|eBay)/i.test(m[2] + m[3]); } },
    { id: 'i', kind: 'grammar', re: /(^|\s)i(\s|'m|'ve|'ll|'d|’m|’ve|’ll|’d)/g, msg: 'Capitalise “I”', fix: (m) => m[1] + 'I' + m[2] },
    { id: 'could-of', kind: 'grammar', re: /\b(could|should|would|must|might)\s+of\b/gi, msg: 'Use “have”, not “of”', fix: (m) => m[1] + ' have' },
    { id: 'its', kind: 'grammar', re: /\b([Ii])ts\s+(a|an|the|not|been|going|very|so|too|only|just|time|true|clear|important|possible|ok|okay)\b/g, msg: 'Did you mean “it’s” (it is)?', fix: (m) => m[1] + 't’s ' + m[2] },
    { id: 'its-own', kind: 'grammar', re: /\b([Ii])t['’]s\s+(own|way|place|name|value|size|color|colour|purpose|own)\b/g, msg: 'Possessive “its” has no apostrophe', fix: (m) => m[1] + 'ts ' + m[2] },
    { id: 'youre', kind: 'grammar', re: /\b([Yy])our\s+(welcome|right|wrong|going|not|being|doing|making|so|very|the best|sure)\b/g, msg: 'Did you mean “you’re” (you are)?', fix: (m) => m[1] + 'ou’re ' + m[2] },
    { id: 'then-than', kind: 'grammar', re: /\b(more|less|better|worse|rather|other|greater|fewer|larger|smaller|higher|lower|faster|slower|older|younger|bigger)\s+then\b/gi, msg: 'Use “than” for comparisons', fix: (m) => m[1] + ' than' },
    { id: 'they-was', kind: 'grammar', re: /\b(they|we|you)\s+was\b/gi, msg: 'Use “were” with this subject', fix: (m) => m[1] + ' were' },
    { id: 'he-dont', kind: 'grammar', re: /\b(he|she|it)\s+don['’]t\b/gi, msg: 'Use “doesn’t” with this subject', fix: (m) => m[1] + ' doesn’t' },
    { id: 'he-have', kind: 'grammar', re: /\b(he|she|it)\s+have\b(?!\s+to\b)/gi, msg: 'Use “has” with this subject', fix: (m) => m[1] + ' has' },
    { id: 'alot', kind: 'grammar', re: /\balot\b/gi, msg: '“A lot” is two words', fix: () => 'a lot' },
    { id: 'dbl-punct', kind: 'grammar', re: /([,;:])\1+|(\.)\.(?!\.)/g, msg: 'Doubled punctuation', fix: (m) => m[1] || m[2] },
    { id: 'there-their', kind: 'grammar', re: /\b([Tt])here\s+(own|car|house|home|family|friends|work|job|children|kids|team|parents)\b/g, msg: 'Did you mean the possessive “their”?', fix: (m) => m[1] + 'heir ' + m[2] },
    { id: 'loose', kind: 'grammar', re: /\b(to|will|might|could|may|not)\s+loose\b/gi, msg: 'Did you mean “lose”?', fix: (m) => m[1] + ' lose' },
    { id: 'affect', kind: 'grammar', re: /\b(an|the|no|any|positive|negative)\s+affect\b/gi, msg: 'The noun is usually “effect”', fix: (m) => m[1] + ' effect' },
    { id: 'passive', kind: 'style', re: /\b(am|is|are|was|were|be|been|being)\s+(\w+ed|done|made|given|taken|seen|written|known|shown|found|told|built|sent|paid|held|kept|left|put|set|said)\b/gi, msg: 'Passive voice: consider an active verb' },
    { id: 'wordy', kind: 'style', re: /\b(in order to|due to the fact that|at this point in time|in the event that|a large number of|is able to|for the purpose of|in spite of the fact that|with regard to|in the near future)\b/gi, msg: 'Wordy phrase', fix: (m) => ({ 'in order to': 'to', 'due to the fact that': 'because', 'at this point in time': 'now', 'in the event that': 'if', 'a large number of': 'many', 'is able to': 'can', 'for the purpose of': 'for', 'in spite of the fact that': 'although', 'with regard to': 'about', 'in the near future': 'soon' })[m[1].toLowerCase()] },
    { id: 'very', kind: 'style', re: /\b(very|really|extremely|quite)\s+(\w+)/gi, msg: 'Intensifier: a stronger word may be clearer' },
    { id: 'cliche', kind: 'style', re: /\b(at the end of the day|think outside the box|low-hanging fruit|move the needle|circle back|touch base|game changer|paradigm shift)\b/gi, msg: 'Cliché' },
  ];
  SP.rules = RULES;
  SP.grammarIn = (text) => {
    const o = opts(), out = [];
    RULES.forEach((r) => {
      if (r.kind === 'style' && !o.style) return;
      if (r.kind === 'grammar' && !o.grammar) return;
      if ((DP.get('offRules') || []).includes(r.id)) return;
      r.re.lastIndex = 0; let m;
      while ((m = r.re.exec(text))) {
        if (r.skip && r.skip(m, text, m.index)) { if (m[0] === '') r.re.lastIndex++; continue; }
        let s = m.index, e = m.index + m[0].length;
        const fix = r.fix ? r.fix(m) : null;
        out.push({ rule: r.id, kind: r.kind, msg: r.msg, s, e, orig: m[0], fix });
        if (m[0] === '') r.re.lastIndex++;
      }
    });
    /* long sentences */
    if (o.style) { const re = /[^.!?]+[.!?]*/g; let m; while ((m = re.exec(text))) { const n = (m[0].match(/\S+/g) || []).length; if (n > 40) out.push({ rule: 'long', kind: 'style', msg: 'Long sentence (' + n + ' words)', s: m.index, e: m.index + m[0].length, orig: m[0], fix: null }); } }
    return out;
  };

  /* full scan: returns issues with live ranges */
  SP.scan = (ed) => {
    ed = ed || DP.ed(); const o = opts(); const issues = [];
    const ign = new Set((DP.meta('ignoreWords', []) || []).map((x) => x.toLowerCase()));
    blocksOf(ed).forEach((blk) => {
      if (words) {
        WORD.lastIndex = 0; let m;
        while ((m = WORD.exec(blk.text))) {
          const w = m[0];
          const before = blk.text.slice(Math.max(0, m.index - 40), m.index), after = blk.text.slice(m.index + w.length, m.index + w.length + 40);
          if (o.ignoreUrls && (/\S*[@/.:]\w*$/.test(before) && /[@/]/.test(before.split(/\s/).pop() || '') || /^[.@]\w/.test(after) && /^[.@]\w+\.\w/.test(after))) continue;
          if (o.ignoreDigits && /\d$/.test(before) || /^\d/.test(after)) continue;
          if (ign.has(w.toLowerCase())) continue;
          if (!SP.known(w)) { const r = rangeAt(blk, m.index, m.index + w.length); if (r) issues.push({ kind: 'spell', msg: 'Spelling', word: w, range: r, blk }); }
        }
      }
      SP.grammarIn(blk.text).forEach((g) => { if ((DP.meta('ignoreRules', []) || []).includes(g.rule + ':' + g.orig)) return; const r = rangeAt(blk, g.s, g.e); if (r) issues.push(Object.assign(g, { range: r, blk })); });
    });
    return issues;
  };
  let lastIssues = [];
  SP.paint = () => {
    const ed = DP.ed(); if (!ed || !HL) return;
    const o = opts();
    if (!o.live || DP.meta('noProof')) { ['dp-spell', 'dp-grammar', 'dp-style'].forEach((k) => CSS.highlights.delete(k)); lastIssues = []; return; }
    lastIssues = SP.scan(ed);
    const by = { spell: [], grammar: [], style: [] };
    lastIssues.forEach((i) => by[i.kind].push(i.range));
    CSS.highlights.set('dp-spell', new Highlight(...by.spell));
    CSS.highlights.set('dp-grammar', new Highlight(...by.grammar));
    CSS.highlights.set('dp-style', new Highlight(...by.style));
    DP.drawStatus();
  };
  SP.issues = () => lastIssues;
  const paintSoon = U.debounce(() => SP.paint(), 500);
  SP.issueAt = (node, off) => lastIssues.find((i) => { try { return i.range.comparePoint(node, off) === 0; } catch (e) { return false; } });
  SP.replace = (issue, text) => {
    const s = getSelection(); s.removeAllRanges(); s.addRange(issue.range);
    document.execCommand('insertText', false, text);
    DP.fire(); setTimeout(SP.paint, 30);
  };
  SP.addWord = (w) => { const d = DP.get('userDict') || []; if (!d.map((x) => x.toLowerCase()).includes(w.toLowerCase())) { d.push(w); DP.set('userDict', d); } cache.clear(); SP.paint(); };
  SP.ignoreAll = (w) => { ignored.add(norm(w).toLowerCase()); cache.clear(); SP.paint(); };
  SP.ignoreInDoc = (w) => { const l = DP.meta('ignoreWords', []) || []; l.push(w); DP.patch({ ignoreWords: l }, 'Ignore word'); SP.paint(); };

  DP.onEditor((ed) => {
    if (opts().live) { ed.spellcheck = false; SP.load().then(() => SP.paint()).catch(() => {}); }
    ed.addEventListener('input', paintSoon);
    /* right-click menu on a flagged word */
    ed.addEventListener('contextmenu', (e) => {
      const pos = document.caretPositionFromPoint ? document.caretPositionFromPoint(e.clientX, e.clientY) : null;
      const cr = pos ? { n: pos.offsetNode, o: pos.offset } : (document.caretRangeFromPoint ? (() => { const r = document.caretRangeFromPoint(e.clientX, e.clientY); return r && { n: r.startContainer, o: r.startOffset }; })() : null);
      if (!cr) return;
      const is = SP.issueAt(cr.n, cr.o); if (!is) return;
      e.preventDefault();
      const anchor = U.h('<span style="position:fixed;left:' + e.clientX + 'px;top:' + e.clientY + 'px;width:1px;height:1px"></span>'); document.body.appendChild(anchor); setTimeout(() => anchor.remove(), 100);
      const items = [];
      if (is.kind === 'spell') {
        const sug = SP.suggest(is.word);
        if (!sug.length) items.push({ label: '(no suggestions)', run: () => {} });
        sug.forEach((x) => items.push({ label: x, run: () => SP.replace(is, x) }));
        items.push('-', { label: 'Ignore all', icon: 'eye-off', run: () => SP.ignoreAll(is.word) }, { label: 'Ignore in this document', run: () => SP.ignoreInDoc(is.word) }, { label: 'Add to dictionary', icon: 'plus', run: () => SP.addWord(is.word) }, { label: 'AutoCorrect: always change to…', run: async () => { const t = await UI.prompt('Always change “' + is.word + '” to', sug[0] || ''); if (t) { AC.addEntry(is.word, t); SP.replace(is, t); } } });
      } else {
        items.push({ label: is.msg, run: () => {} });
        if (is.fix != null) items.push({ label: 'Change to “' + is.fix + '”', icon: 'check', run: () => SP.replace(is, is.fix) });
        items.push({ label: 'Ignore once', run: () => { const l = DP.meta('ignoreRules', []) || []; l.push(is.rule + ':' + is.orig); DP.patch({ ignoreRules: l }); SP.paint(); } }, { label: 'Turn off this rule', run: () => { const l = DP.get('offRules') || []; l.push(is.rule); DP.set('offRules', l); SP.paint(); } });
      }
      items.push('-', { label: 'Spelling and grammar…', kbd: 'F7', run: () => SP.pane() });
      if (is.kind === 'spell') items.push({ label: 'Synonyms and definition…', kbd: 'Shift+F7', run: () => TH.pane(is.word) });
      UI.menu(anchor, items);
    });
  });
  DP.status(12, () => {
    if (!opts().live || !lastIssues.length) return null;
    const n = lastIssues.length;
    const b = U.h('<button class="dp-stat-btn" title="Spelling and grammar (F7)">' + K.icon('check') + ' ' + n + ' issue' + (n > 1 ? 's' : '') + '</button>');
    b.onclick = () => SP.pane(); return b;
  });

  /* the Editor pane: step through every issue (F7) */
  SP.pane = () => DP.pane('editor', 'Spelling and grammar', async (body) => {
    body.innerHTML = '<p class="dp-muted">Loading the dictionary…</p>';
    await SP.load(); SP.paint();
    let idx = 0;
    const draw = () => {
      const list = SP.scan(); lastIssues = list;
      const counts = { spell: 0, grammar: 0, style: 0 }; list.forEach((i) => counts[i.kind]++);
      body.innerHTML = '';
      body.appendChild(U.h('<div class="dp-muted">' + counts.spell + ' spelling · ' + counts.grammar + ' grammar' + (opts().style ? ' · ' + counts.style + ' style' : '') + '</div>'));
      if (!list.length) { body.appendChild(U.h('<div class="dp-card"><b>No issues found.</b><div class="dp-muted">The spelling and grammar check is complete.</div></div>')); }
      else {
        if (idx >= list.length) idx = 0;
        const is = list[idx];
        const t = is.blk.text, s = t.indexOf(is.range.toString()) >= 0 ? null : null; void s;
        const ctxText = is.range.toString();
        const blockText = is.blk.text; const pos = (() => { const r = document.createRange(); r.setStart(is.blk.b, 0); r.setEnd(is.range.startContainer, is.range.startOffset); return r.toString().length; })();
        const pre = blockText.slice(Math.max(0, pos - 50), pos), post = blockText.slice(pos + ctxText.length, pos + ctxText.length + 50);
        const card = U.h('<div class="dp-card"><div><b>' + (is.kind === 'spell' ? 'Spelling' : is.kind === 'grammar' ? 'Grammar' : 'Style') + '</b> · ' + (idx + 1) + ' of ' + list.length + '</div><div class="dp-muted">' + esc(is.msg) + '</div><div class="dp-ctx">…' + esc(pre) + '<b>' + esc(ctxText) + '</b>' + esc(post) + '…</div><div class="dp-sugg"></div><div class="dp-sugg dp-acts"></div></div>');
        const sg = card.querySelector('.dp-sugg'), acts = card.querySelector('.dp-acts');
        const btn = (label, fn, primary) => { const b = U.h('<button class="btn sm' + (primary ? ' primary' : '') + '">' + esc(label) + '</button>'); b.onclick = () => { fn(); draw(); }; return b; };
        if (is.kind === 'spell') {
          const sug = SP.suggest(is.word);
          sug.forEach((x, i) => sg.appendChild(btn(x, () => SP.replace(is, x), i === 0)));
          if (!sug.length) sg.appendChild(U.h('<span class="dp-muted">No suggestions</span>'));
          acts.appendChild(btn('Change all', () => { const w = is.word; const rep = sug[0]; if (!rep) return; SP.scan().filter((i) => i.kind === 'spell' && i.word === w).reverse().forEach((i) => SP.replace(i, rep)); }));
          acts.appendChild(btn('Ignore once', () => { idx++; }));
          acts.appendChild(btn('Ignore all', () => SP.ignoreAll(is.word)));
          acts.appendChild(btn('Add to dictionary', () => SP.addWord(is.word)));
        } else {
          if (is.fix != null) sg.appendChild(btn('Change to “' + is.fix + '”', () => SP.replace(is, is.fix), true));
          acts.appendChild(btn('Ignore once', () => { const l = DP.meta('ignoreRules', []) || []; l.push(is.rule + ':' + is.orig); DP.patch({ ignoreRules: l }); }));
          acts.appendChild(btn('Turn off this rule', () => { const l = DP.get('offRules') || []; l.push(is.rule); DP.set('offRules', l); }));
        }
        acts.appendChild(btn('Previous', () => { idx = (idx - 1 + list.length) % list.length; }));
        acts.appendChild(btn('Next', () => { idx++; }));
        body.appendChild(card);
        /* show where it is */
        try { const s2 = getSelection(); s2.removeAllRanges(); s2.addRange(is.range); const rc = is.range.getBoundingClientRect(); const w = DP.wrap(); if (w && (rc.top < 80 || rc.bottom > innerHeight - 80)) w.scrollBy({ top: rc.top - innerHeight / 3, behavior: 'smooth' }); } catch (e) { /* ignore */ }
      }
      const tools = U.h('<div class="dp-sugg" style="margin-top:10px"></div>');
      const add = (l, f) => { const b = U.h('<button class="btn sm">' + esc(l) + '</button>'); b.onclick = f; tools.appendChild(b); };
      add('Options…', () => SP.options());
      add('Custom dictionary…', () => SP.dictUI());
      if ('Proofreader' in window) add('Check with on-device AI', () => AI.proofreadDoc());
      body.appendChild(tools);
    };
    draw();
  });
  SP.options = async () => {
    const o = opts();
    const r = await DP.form('Proofing options', [
      { name: 'live', label: 'Check spelling as you type', type: 'checkbox', value: o.live, full: true },
      { name: 'grammar', label: 'Mark grammar errors as you type', type: 'checkbox', value: o.grammar, full: true },
      { name: 'style', label: 'Also check style (passive voice, wordy phrases, long sentences)', type: 'checkbox', value: o.style, full: true },
      { name: 'ignoreUpper', label: 'Ignore words in UPPERCASE', type: 'checkbox', value: o.ignoreUpper, full: true },
      { name: 'ignoreDigits', label: 'Ignore words that contain numbers', type: 'checkbox', value: o.ignoreDigits, full: true },
      { name: 'ignoreUrls', label: 'Ignore internet and file addresses', type: 'checkbox', value: o.ignoreUrls, full: true },
      { name: 'reset', label: 'Turn all grammar and style rules back on', type: 'checkbox', value: false, full: true },
    ], 'Save');
    if (!r) return;
    if (r.reset) DP.set('offRules', []); delete r.reset;
    DP.set('proof', Object.assign(o, r)); cache.clear();
    const ed = DP.ed(); if (ed) ed.spellcheck = !r.live && K.pref('docsSpellcheck') !== false;
    if (r.live) await SP.load();
    SP.paint(); DP.refreshPane('editor');
  };
  SP.dictUI = () => {
    const draw = (body) => {
      const d = (DP.get('userDict') || []).slice().sort((a, b) => a.localeCompare(b));
      body.innerHTML = '<p class="dp-muted">Words you add here are never marked as misspelled. They are kept on this device.</p>';
      const row = U.h('<div class="dp-sugg"><input class="inp" placeholder="Add a word" style="flex:1"><button class="btn sm primary">Add</button><button class="btn sm">Import…</button><button class="btn sm">Export</button></div>');
      const [inp, add, imp, exp] = row.children;
      add.onclick = () => { const w = inp.value.trim(); if (w) { SP.addWord(w); draw(body); } };
      inp.onkeydown = (e) => { if (e.key === 'Enter') add.onclick(); };
      imp.onclick = async () => { const f = await DP.pickFile('.txt,.dic'); if (!f) return; const list = (await f.text()).split(/\r?\n/).map((x) => x.split('/')[0].trim()).filter((x) => x && !/^\d+$/.test(x)); const cur = DP.get('userDict') || []; DP.set('userDict', Array.from(new Set(cur.concat(list)))); cache.clear(); SP.paint(); UI.toast(list.length + ' words imported'); draw(body); };
      exp.onclick = () => DP.download('custom-dictionary.dic', d.join('\n'), 'text/plain');
      body.appendChild(row);
      const ul = U.h('<div class="dp-list"></div>');
      d.forEach((w) => { const it = U.h('<div class="dp-card" style="display:flex;align-items:center;padding:4px 8px"><span style="flex:1">' + esc(w) + '</span><button class="icon-btn sm" title="Remove">' + K.icon('close') + '</button></div>'); it.querySelector('button').onclick = () => { DP.set('userDict', (DP.get('userDict') || []).filter((x) => x !== w)); cache.clear(); SP.paint(); draw(body); }; ul.appendChild(it); });
      if (!d.length) ul.appendChild(U.h('<div class="dp-muted">No words yet.</div>'));
      body.appendChild(ul);
    };
    const host = U.h('<div style="min-width:420px"></div>'); draw(host); DP.dlg('Custom dictionary', host);
  };
  DP.key('f7', () => SP.pane());

  /* ======================================================================
     THESAURUS AND DICTIONARY
     ====================================================================== */
  const TH = DP.thes = {};
  /* compact built-in thesaurus: headword:synonyms|antonyms */
  const BUILTIN = 'able:capable,competent,skilled,qualified,fit|unable;about:approximately,around,roughly,nearly,concerning,regarding;accept:receive,take,agree to,approve,acknowledge|reject,refuse;accurate:correct,exact,precise,right,true|inaccurate,wrong;achieve:accomplish,attain,reach,complete,realise,gain|fail;add:include,append,attach,increase,total|remove,subtract;affect:influence,change,alter,impact,move;agree:concur,accept,consent,assent,match|disagree;aim:goal,purpose,objective,target,intention;allow:permit,let,enable,authorise,grant|forbid,prevent;amazing:astonishing,remarkable,incredible,wonderful,extraordinary;angry:annoyed,cross,furious,irate,mad,livid|calm,pleased;answer:reply,response,solution,result,retort|question;anxious:worried,nervous,uneasy,concerned,apprehensive|calm,relaxed;appear:seem,look,emerge,arrive,surface|disappear,vanish;approach:method,way,technique,strategy,procedure;area:region,zone,district,field,sector,domain;argue:dispute,debate,quarrel,contend,claim|agree;arrive:come,reach,land,appear|leave,depart;ask:enquire,question,request,query,invite|answer;assist:help,aid,support,back|hinder;attempt:try,effort,endeavour,bid,go;attractive:appealing,pretty,handsome,charming,lovely|ugly,unattractive;avoid:evade,escape,dodge,shun,prevent|face,confront;aware:conscious,informed,mindful,alert|unaware;bad:poor,inferior,awful,terrible,harmful,wrong|good;basic:fundamental,essential,elementary,simple,core|advanced;beautiful:lovely,attractive,gorgeous,stunning,pretty|ugly;begin:start,commence,launch,initiate,open|end,finish;belief:conviction,view,opinion,faith,principle;benefit:advantage,gain,profit,help,good|drawback;big:large,huge,great,enormous,vast,major|small,little;boring:dull,tedious,monotonous,uninteresting,dreary|interesting,exciting;brave:courageous,bold,fearless,daring,heroic|cowardly;break:fracture,smash,crack,split,pause,rest|mend,fix;brief:short,concise,quick,succinct,fleeting|long,lengthy;bright:shiny,brilliant,vivid,radiant,clever,intelligent|dim,dull;build:construct,make,assemble,create,erect|demolish,destroy;busy:occupied,engaged,active,hectic|idle,free;buy:purchase,acquire,obtain,get|sell;calm:peaceful,quiet,relaxed,serene,tranquil|agitated,anxious;careful:cautious,attentive,thorough,meticulous,prudent|careless;cause:reason,source,origin,produce,create|effect,result;change:alter,modify,adjust,vary,transform,shift;cheap:inexpensive,affordable,economical,low-cost|expensive;check:verify,examine,inspect,confirm,review,test;choose:select,pick,decide on,opt for,elect;clean:spotless,pure,tidy,wash,cleanse|dirty;clear:plain,obvious,evident,transparent,lucid|unclear,vague;clever:intelligent,smart,bright,brilliant,shrewd|stupid;close:near,nearby,shut,end,finish|far,open;cold:chilly,cool,freezing,icy,frosty|hot,warm;common:usual,ordinary,frequent,widespread,typical|rare,unusual;complete:finish,whole,entire,full,total,finalise|incomplete;complex:complicated,intricate,involved,elaborate|simple;concern:worry,anxiety,issue,matter,affair;confident:sure,certain,assured,self-assured|unsure;confuse:puzzle,bewilder,baffle,perplex,muddle|clarify;consider:think about,contemplate,weigh,ponder,regard;continue:carry on,proceed,persist,keep on,resume|stop;correct:right,accurate,proper,exact,fix,amend|incorrect,wrong;create:make,produce,build,form,generate,design|destroy;critical:crucial,vital,key,essential,decisive,judgemental;current:present,existing,contemporary,latest,ongoing|past;danger:risk,threat,hazard,peril|safety;dark:dim,gloomy,shadowy,black,murky|light,bright;decide:determine,resolve,choose,settle,conclude;decrease:reduce,lower,decline,diminish,drop|increase;deep:profound,bottomless,intense|shallow;define:explain,describe,specify,determine,outline;delay:postpone,defer,hold up,lateness,wait|hurry;describe:explain,portray,depict,outline,report;design:plan,layout,pattern,create,devise;destroy:ruin,wreck,demolish,devastate|create,build;detail:particular,point,feature,element,aspect;develop:grow,evolve,expand,advance,create,build;difference:distinction,contrast,variation,gap|similarity;difficult:hard,tough,challenging,demanding,complex|easy;discover:find,uncover,learn,detect,realise;discuss:talk about,debate,consider,examine,review;easy:simple,effortless,straightforward,painless|difficult,hard;effect:result,outcome,consequence,impact|cause;effective:successful,efficient,productive,useful,powerful|ineffective;effort:attempt,endeavour,work,exertion,try;empty:vacant,bare,blank,hollow|full;encourage:support,motivate,urge,inspire,promote|discourage;end:finish,close,conclusion,stop,termination|beginning,start;energy:vigour,power,strength,vitality,force;enjoy:like,love,appreciate,relish,savour|dislike;enough:sufficient,adequate,ample,plenty|insufficient;ensure:make sure,guarantee,secure,confirm;error:mistake,fault,flaw,inaccuracy,slip;essential:vital,necessary,crucial,key,fundamental|optional;establish:set up,found,create,start,prove;example:instance,case,sample,illustration,model;excellent:outstanding,superb,first-rate,exceptional,great|poor;explain:clarify,describe,define,interpret,account for;fail:flop,miss,fall short,collapse|succeed;fair:just,reasonable,impartial,equitable,light|unfair;false:untrue,incorrect,wrong,fake|true;famous:well-known,renowned,celebrated,prominent|unknown;fast:quick,rapid,swift,speedy,hasty|slow;fear:dread,terror,fright,anxiety,worry|courage;feel:sense,experience,touch,believe,think;few:not many,a handful,scarce|many;final:last,closing,concluding,ultimate,definitive|first;find:discover,locate,uncover,detect|lose;finish:complete,end,conclude,close,stop|start,begin;focus:centre,concentrate,emphasis,attention;follow:pursue,succeed,obey,track,observe|lead;force:power,strength,compel,make,oblige;free:unrestricted,available,complimentary,liberate|busy,captive;friendly:kind,warm,amiable,sociable,welcoming|hostile;full:complete,packed,filled,entire,whole|empty;funny:amusing,humorous,comical,hilarious,odd|serious;general:broad,common,overall,universal,widespread|specific;get:obtain,acquire,receive,gain,fetch,become;give:provide,offer,hand,donate,grant|take;goal:aim,objective,target,purpose,ambition;good:fine,excellent,great,pleasant,decent,beneficial|bad,poor;great:large,big,huge,excellent,wonderful,important|small,minor;grow:increase,expand,develop,rise,enlarge|shrink;happy:glad,cheerful,joyful,content,pleased,delighted|sad,unhappy;hard:difficult,tough,firm,solid,arduous|easy,soft;help:assist,aid,support,benefit,serve|hinder;hide:conceal,cover,mask,disguise|reveal,show;high:tall,lofty,elevated,raised,great|low;honest:truthful,sincere,frank,genuine,trustworthy|dishonest;huge:enormous,massive,vast,immense,giant|tiny;idea:thought,concept,notion,plan,suggestion;important:significant,crucial,key,vital,essential,major|unimportant,minor;improve:enhance,better,upgrade,refine,boost|worsen;include:contain,comprise,involve,incorporate,cover|exclude;increase:rise,grow,boost,raise,expand|decrease,reduce;indicate:show,suggest,signal,point to,reveal;influence:effect,impact,sway,affect,shape;information:data,facts,details,knowledge,material;interesting:fascinating,engaging,intriguing,absorbing|boring,dull;issue:problem,matter,topic,question,concern,edition;job:work,task,role,position,post,duty;keep:retain,hold,maintain,preserve,save|discard;kind:type,sort,variety,caring,gentle,generous|unkind,cruel;know:understand,realise,recognise,be aware of;large:big,huge,great,vast,sizeable|small;last:final,previous,latest,endure,continue|first;late:overdue,delayed,tardy,belated|early;lead:guide,direct,head,command,conduct|follow;learn:discover,study,find out,master,grasp;leave:depart,go,exit,quit,abandon|arrive,stay;like:enjoy,love,appreciate,similar to,such as|dislike;little:small,tiny,slight,minor,few|big,large;live:reside,dwell,exist,alive|die;long:lengthy,extended,prolonged,protracted|short,brief;look:see,watch,view,glance,appearance,seem;lose:misplace,mislay,forfeit,fail|find,win;love:adore,cherish,affection,devotion,enjoy|hate;low:short,small,reduced,depressed,quiet|high;main:chief,principal,primary,key,major|minor;make:create,build,produce,form,cause,earn;many:numerous,several,countless,plenty|few;mean:intend,signify,imply,unkind,average;method:way,approach,technique,process,procedure,system;mistake:error,fault,slip,blunder,inaccuracy;modern:contemporary,current,new,recent,up-to-date|old,old-fashioned;move:shift,transfer,go,relocate,proceed,motion;necessary:needed,required,essential,vital,needful|unnecessary;need:require,want,necessity,demand;new:fresh,recent,modern,novel,latest|old;nice:pleasant,agreeable,kind,lovely,enjoyable|nasty;normal:usual,standard,ordinary,typical,regular|abnormal;obvious:clear,evident,plain,apparent,clear-cut|subtle;offer:propose,provide,give,suggest,proposal;often:frequently,regularly,repeatedly,commonly|rarely,seldom;old:aged,elderly,ancient,former,previous|new,young;open:unlocked,accessible,start,begin,candid|closed,shut;opinion:view,belief,judgement,thought,stance;opportunity:chance,opening,occasion,possibility;order:sequence,arrangement,command,instruct,request;part:portion,piece,section,segment,component|whole;perfect:ideal,flawless,faultless,complete|flawed;perhaps:maybe,possibly,conceivably;place:location,spot,site,position,put,set;plan:scheme,strategy,proposal,arrange,intend;point:aim,purpose,dot,detail,argument,moment;polite:courteous,respectful,civil,well-mannered|rude;poor:needy,deprived,inferior,bad|rich,good;popular:well-liked,favoured,fashionable,in demand|unpopular;possible:feasible,achievable,likely,potential|impossible;power:strength,force,control,authority,energy;praise:commend,applaud,compliment,acclaim|criticise;prepare:get ready,arrange,plan,make,organise;present:current,gift,show,give,introduce|absent,past;pretty:attractive,lovely,quite,fairly,rather|ugly;prevent:stop,avoid,hinder,block,avert|allow;problem:issue,difficulty,trouble,challenge,complication|solution;produce:make,create,manufacture,generate,yield;protect:defend,guard,shield,safeguard|endanger;prove:show,demonstrate,confirm,establish|disprove;provide:supply,give,offer,furnish,deliver;purpose:aim,goal,intention,reason,objective;quick:fast,rapid,swift,speedy,prompt|slow;quiet:silent,calm,peaceful,hushed,still|loud,noisy;rare:uncommon,unusual,scarce,infrequent|common;ready:prepared,set,willing,available|unprepared;real:genuine,actual,true,authentic|fake;reason:cause,motive,grounds,explanation,logic;receive:get,obtain,accept,gain|give,send;reduce:decrease,lower,cut,lessen,diminish|increase;region:area,zone,district,territory;regular:normal,usual,routine,steady,frequent|irregular;reject:refuse,decline,dismiss,turn down|accept;remember:recall,recollect,recognise|forget;remove:delete,eliminate,take away,withdraw|add;repair:fix,mend,restore,correct|break;reply:answer,respond,response|ask;require:need,demand,call for,necessitate;result:outcome,consequence,effect,conclusion|cause;rich:wealthy,affluent,prosperous,abundant|poor;right:correct,accurate,proper,true,entitlement|wrong,left;risk:danger,hazard,chance,threat|safety;rule:regulation,law,principle,govern,control;sad:unhappy,sorrowful,miserable,gloomy,down|happy;safe:secure,protected,unharmed,harmless|dangerous;same:identical,equal,alike,similar|different;say:state,tell,mention,declare,remark;see:notice,observe,view,watch,understand;seem:appear,look,give the impression;sell:market,trade,vend|buy;send:dispatch,transmit,forward,mail|receive;serious:grave,important,significant,severe,solemn|trivial;show:display,demonstrate,present,reveal,exhibit|hide;significant:important,notable,considerable,meaningful|insignificant;similar:alike,comparable,related,like|different;simple:easy,plain,basic,straightforward|complex;slow:sluggish,unhurried,gradual,leisurely|fast,quick;small:little,tiny,minor,compact,slight|big,large;smart:clever,intelligent,bright,stylish,neat|stupid;solve:resolve,fix,settle,work out,answer;special:particular,unique,exceptional,specific,distinctive|ordinary;speak:talk,say,utter,address,communicate;start:begin,commence,launch,open,initiate|finish,end;stop:halt,cease,end,quit,prevent|start,continue;strange:odd,unusual,peculiar,weird,curious|normal;strong:powerful,sturdy,robust,mighty,intense|weak;stupid:foolish,silly,unwise,dim,dense|clever;success:achievement,triumph,victory,accomplishment|failure;suggest:propose,recommend,advise,imply,hint;support:help,assist,back,aid,uphold|oppose;sure:certain,confident,positive,definite|unsure;take:grab,seize,accept,carry,require|give;talk:speak,chat,converse,discuss,lecture;task:job,duty,assignment,chore,project;tell:inform,say,notify,explain,instruct;test:trial,examination,check,assess,experiment;think:believe,consider,reckon,ponder,suppose;tired:weary,exhausted,fatigued,drained|energetic;true:correct,accurate,real,genuine,loyal|false;try:attempt,endeavour,test,strive,sample;understand:comprehend,grasp,follow,realise,see|misunderstand;unique:distinctive,singular,one-off,special|common;use:utilise,employ,apply,usage,purpose;useful:helpful,valuable,practical,handy,beneficial|useless;usual:normal,typical,customary,regular,standard|unusual;various:different,diverse,several,assorted,numerous;view:opinion,outlook,sight,look at,consider;want:desire,wish,need,crave,require;way:method,route,manner,approach,path;weak:feeble,frail,fragile,faint|strong;whole:entire,complete,full,total,intact|partial;wide:broad,extensive,vast,wide-ranging|narrow;win:triumph,succeed,gain,earn,victory|lose;wise:sensible,prudent,shrewd,knowledgeable|foolish;work:job,labour,effort,function,operate,task;worry:concern,anxiety,fret,trouble,bother;write:compose,draft,record,pen,author;wrong:incorrect,mistaken,inaccurate,false,unfair|right;young:youthful,juvenile,junior,immature|old';
  let thes = null, imported = null;
  const builtin = () => { if (thes) return thes; thes = new Map(); BUILTIN.split(';').forEach((e) => { const [h, rest] = e.split(':'); const [s, a] = rest.split('|'); thes.set(h, { syn: s.split(','), ant: a ? a.split(',') : [] }); }); return thes; };
  const baseForms = (w) => { const lo = w.toLowerCase(); const c = [lo]; if (/ies$/.test(lo)) c.push(lo.slice(0, -3) + 'y'); if (/es$/.test(lo)) c.push(lo.slice(0, -2)); if (/s$/.test(lo)) c.push(lo.slice(0, -1)); if (/ed$/.test(lo)) { c.push(lo.slice(0, -2), lo.slice(0, -1)); if (/(.)\1ed$/.test(lo)) c.push(lo.slice(0, -3)); } if (/ing$/.test(lo)) { c.push(lo.slice(0, -3), lo.slice(0, -3) + 'e'); if (/(.)\1ing$/.test(lo)) c.push(lo.slice(0, -4)); } if (/ly$/.test(lo)) c.push(lo.slice(0, -2)); if (/er$/.test(lo)) c.push(lo.slice(0, -2), lo.slice(0, -1)); if (/est$/.test(lo)) c.push(lo.slice(0, -3)); return c; };
  TH.lookup = async (w) => {
    if (imported === null) imported = (await DP.store.get('thesaurus')) || false;
    const res = [];
    for (const b of baseForms(w)) {
      if (imported && imported[b]) res.push(...imported[b].map((g) => ({ src: 'Imported thesaurus', pos: g.pos, syn: g.syn, ant: g.ant || [] })));
      const t = builtin().get(b); if (t) res.push({ src: 'Built-in', pos: '', syn: t.syn, ant: t.ant });
      if (res.length) break;
    }
    return res;
  };
  /* import an OpenOffice/LibreOffice thesaurus (.dat, MyThes) or a simple word,syn,syn text file */
  TH.importFile = async () => {
    const f = await DP.pickFile('.dat,.txt,.tsv,.csv'); if (!f) return;
    const text = await f.text(); const map = {}; const lines = text.split(/\r?\n/);
    if (/^(UTF-8|ISO8859|KOI8)/i.test(lines[0])) {
      for (let i = 1; i < lines.length; i++) { const [w, n] = lines[i].split('|'); if (!w || !n) continue; const k = +n; const groups = []; for (let j = 1; j <= k; j++) { const parts = (lines[i + j] || '').split('|'); const pos = (parts.shift() || '').replace(/[()]/g, ''); const syn = parts.filter((x) => !/\(antonym\)/.test(x)).map((x) => x.replace(/\s*\(.*?\)\s*/g, '').trim()).filter(Boolean); const ant = parts.filter((x) => /\(antonym\)/.test(x)).map((x) => x.replace(/\s*\(.*?\)\s*/g, '').trim()); groups.push({ pos, syn, ant }); } map[w.toLowerCase()] = groups; i += k; }
    } else lines.forEach((l) => { const p = l.split(/\t|,|;/).map((x) => x.trim()).filter(Boolean); if (p.length > 1) (map[p[0].toLowerCase()] = map[p[0].toLowerCase()] || []).push({ pos: '', syn: p.slice(1), ant: [] }); });
    const n = Object.keys(map).length; if (!n) return UI.toast('No entries found in that file');
    await DP.store.set('thesaurus', map); imported = map; UI.toast(n.toLocaleString() + ' thesaurus entries imported');
  };
  /* dictionary: imported file (word<TAB>definition, or JSON) or the on-device model */
  let dict = null;
  DP.dict = {
    lookup: async (w) => { if (dict === null) dict = (await DP.store.get('dictionary')) || false; if (!dict) return null; for (const b of baseForms(w)) if (dict[b]) return dict[b]; return null; },
    importFile: async () => {
      const f = await DP.pickFile('.tsv,.txt,.csv,.json'); if (!f) return; const text = await f.text(); const map = {};
      if (/^\s*[[{]/.test(text)) { const j = JSON.parse(text); if (Array.isArray(j)) j.forEach((e) => { const w = e.word || e.w || e[0], d = e.definition || e.def || e.meaning || e[1]; if (w && d) (map[String(w).toLowerCase()] = map[String(w).toLowerCase()] || []).push(String(d)); }); else Object.keys(j).forEach((w) => { map[w.toLowerCase()] = [].concat(j[w]).map(String); }); }
      else text.split(/\r?\n/).forEach((l) => { const i = l.indexOf('\t') >= 0 ? l.indexOf('\t') : l.indexOf(','); if (i > 0) { const w = l.slice(0, i).trim().replace(/^"|"$/g, '').toLowerCase(), d = l.slice(i + 1).trim().replace(/^"|"$/g, ''); if (w && d) (map[w] = map[w] || []).push(d); } });
      const n = Object.keys(map).length; if (!n) return UI.toast('No entries found in that file');
      await DP.store.set('dictionary', map); dict = map; UI.toast(n.toLocaleString() + ' dictionary entries imported');
    },
  };
  const wordAtCaret = () => {
    const s = getSelection(); if (!s.rangeCount) return '';
    const t = s.toString().trim(); if (t) return t.split(/\s+/).slice(0, 3).join(' ');
    const r = s.getRangeAt(0), n = r.startContainer; if (n.nodeType !== 3) return '';
    let a = r.startOffset, b = a; while (a > 0 && /[\w'’-]/.test(n.data[a - 1])) a--; while (b < n.length && /[\w'’-]/.test(n.data[b])) b++;
    const rr = document.createRange(); rr.setStart(n, a); rr.setEnd(n, b); s.removeAllRanges(); s.addRange(rr); DP.range = rr.cloneRange();
    return n.data.slice(a, b);
  };
  TH.pane = (start) => DP.pane('thesaurus', 'Thesaurus and dictionary', (body) => {
    const top = U.h('<div class="dp-sugg"><input class="inp" style="flex:1" placeholder="Look up a word"><button class="btn sm primary">Search</button></div>');
    const out = U.h('<div></div>');
    body.append(top, out);
    const inp = top.querySelector('input');
    const go = async (w) => {
      w = (w || '').trim(); inp.value = w; out.innerHTML = ''; if (!w) { out.innerHTML = '<p class="dp-muted">Select a word in the document, or type one above.</p>'; return; }
      const groups = await TH.lookup(w);
      const repl = (x) => { const b = U.h('<button class="btn sm" title="Insert in place of the selected word">' + esc(x) + '</button>'); b.onclick = () => { DP.restore(); const s = getSelection(); const cur = s.toString(); let v = x; if (/^[A-Z]/.test(cur)) v = x[0].toUpperCase() + x.slice(1); document.execCommand('insertText', false, v); DP.fire(); go(v); }; b.oncontextmenu = (e) => { e.preventDefault(); go(x); }; return b; };
      if (groups.length) groups.forEach((g) => { const c = U.h('<div class="dp-card"><div class="dp-muted">' + esc(g.pos || 'Synonyms') + ' · ' + esc(g.src) + '</div><div class="dp-sugg"></div>' + (g.ant.length ? '<div class="dp-muted">Antonyms</div><div class="dp-sugg dp-ant"></div>' : '') + '</div>'); g.syn.forEach((x) => c.querySelector('.dp-sugg').appendChild(repl(x))); g.ant.forEach((x) => c.querySelector('.dp-ant').appendChild(repl(x))); out.appendChild(c); });
      else out.appendChild(U.h('<div class="dp-card"><div class="dp-muted">No synonyms for “' + esc(w) + '” in the built-in thesaurus' + (imported ? ' or your imported one' : '') + '.</div></div>'));
      const def = await DP.dict.lookup(w);
      const dc = U.h('<div class="dp-card"><div><b>Definition</b></div><div class="dp-def"></div><div class="dp-sugg"></div></div>');
      const dd = dc.querySelector('.dp-def');
      if (def) dd.innerHTML = def.map((d, i) => '<div>' + (def.length > 1 ? (i + 1) + '. ' : '') + esc(d) + '</div>').join('');
      else dd.innerHTML = '<div class="dp-muted">No dictionary is installed. Import a dictionary file (word, then a tab, then the definition) to look words up offline.</div>';
      const acts = dc.querySelector('.dp-sugg');
      if (await AI.has('prompt')) { const b = U.h('<button class="btn sm">' + (def ? 'More from' : 'Ask') + ' on-device AI</button>'); b.onclick = async () => { b.disabled = true; b.textContent = 'Thinking…'; try { const t = await AI.prompt('Give a short dictionary entry for the English word or phrase "' + w + '": part of speech, one or two concise definitions, and 5 synonyms. Plain text, no preamble.'); dd.appendChild(U.h('<div class="dp-ai-out">' + esc(t) + '</div>')); b.remove(); } catch (e) { DP.fail(e); b.disabled = false; } }; acts.appendChild(b); }
      out.appendChild(dc);
      const imp = U.h('<div class="dp-sugg"><button class="btn sm">Import a thesaurus…</button><button class="btn sm">Import a dictionary…</button></div>');
      imp.children[0].onclick = async () => { await TH.importFile(); go(w); };
      imp.children[1].onclick = async () => { await DP.dict.importFile(); go(w); };
      out.appendChild(imp);
    };
    top.querySelector('button').onclick = () => go(inp.value);
    inp.onkeydown = (e) => { if (e.key === 'Enter') go(inp.value); };
    go(start || wordAtCaret());
  });
  DP.key('shift+f7', () => TH.pane());

  /* ======================================================================
     AUTOCORRECT AND AUTOFORMAT AS YOU TYPE
     ====================================================================== */
  const AC = DP.ac = {};
  const AC_DEFAULT = 'abbout:about,abotu:about,acheive:achieve,accomodate:accommodate,acommodate:accommodate,accross:across,adn:and,agian:again,ahve:have,alot:a lot,alos:also,amke:make,anbd:and,aparent:apparent,apparant:apparent,arguement:argument,beacuse:because,becasue:because,becuase:because,beggining:beginning,beleive:believe,belive:believe,buisness:business,calender:calendar,cant:can’t,catagory:category,cemetary:cemetery,changable:changeable,collegue:colleague,comming:coming,commitee:committee,completly:completely,concious:conscious,definately:definitely,definatly:definitely,dissapoint:disappoint,didnt:didn’t,doesnt:doesn’t,dont:don’t,embarass:embarrass,enviroment:environment,existance:existence,familar:familiar,finaly:finally,foriegn:foreign,freind:friend,goverment:government,grammer:grammar,happend:happened,harrass:harass,hte:the,ive:I’ve,i:I,idae:idea,immediatly:immediately,independant:independent,isnt:isn’t,knowlege:knowledge,liason:liaison,libary:library,maintainance:maintenance,mispell:misspell,neccessary:necessary,necesary:necessary,noticable:noticeable,occassion:occasion,occured:occurred,occurence:occurrence,ocurred:occurred,peice:piece,posession:possession,prefered:preferred,probaly:probably,publically:publicly,realy:really,recieve:receive,recieved:received,recomend:recommend,refered:referred,relevent:relevant,religous:religious,remeber:remember,resistence:resistance,responsability:responsibility,seperate:separate,sieze:seize,similiar:similar,sincerly:sincerely,speach:speech,succesful:successful,suprise:surprise,teh:the,tendancy:tendency,thier:their,threshhold:threshold,tommorow:tomorrow,tomorow:tomorrow,tounge:tongue,truely:truly,twelth:twelfth,tyhe:the,untill:until,wasnt:wasn’t,wierd:weird,whcih:which,wich:which,wiht:with,wont:won’t,writting:writing,yeild:yield,youre:you’re,(c):©,(r):®,(tm):™,(e):€,...:…,<-:←,->:→,<=:⇐,=>:⇒,<->:↔,--:—,1/2:½,1/4:¼,3/4:¾,+-:±,:):☺,:(:☹';
  const AC_KEEP_STRAIGHT = new Set(['cant', 'wont', 'ive', 'i']); /* only when the setting is on (these are real words) */
  AC.entries = () => {
    const off = new Set(DP.get('acOff') || []);
    const m = new Map(); AC_DEFAULT.split(/,(?=[^,]*:)/).forEach((e) => { const i = e.indexOf(':', 1); const k = e.slice(0, i), v = e.slice(i + 1); if (!off.has(k)) m.set(k, v); });
    (DP.get('acUser') || []).forEach(([k, v]) => m.set(k, v));
    ['cant', 'wont'].forEach((k) => { if (!(DP.get('acUser') || []).some((x) => x[0] === k)) m.delete(k); });
    return m;
  };
  void AC_KEEP_STRAIGHT;
  AC.addEntry = (k, v) => { const l = (DP.get('acUser') || []).filter((x) => x[0] !== k); l.push([k, v]); DP.set('acUser', l); };
  const DAYS = /^(monday|tuesday|wednesday|thursday|friday|saturday|sunday)$/;
  const DELIM = /^[\s.,;:!?)\]}"'’”]$/;
  const textBefore = (n, off) => (n && n.nodeType === 3 ? n.data.slice(0, off) : '');
  /* replace the `len` characters before the caret (in one text node) with `text` */
  const replaceBefore = (n, off, len, text, delimLen) => {
    const s = getSelection(); const r = document.createRange(); r.setStart(n, off - len - delimLen); r.setEnd(n, off - delimLen);
    s.removeAllRanges(); s.addRange(r); document.execCommand('insertText', false, text);
    /* put the caret back after the delimiter */
    const s2 = getSelection(); if (s2.rangeCount && delimLen) { try { s2.modify('move', 'forward', 'character'); } catch (e) { /* ignore */ } }
    AC.last = { text, orig: n.data };
  };
  AC.onInput = (e) => {
    const o = opts(); if (!o.autocorrect && !o.autoformat) return;
    if (e.inputType !== 'insertText' || !e.data || !DELIM.test(e.data.slice(-1))) return;
    const s = getSelection(); if (!s.rangeCount || !s.isCollapsed) return;
    const n = s.anchorNode, off = s.anchorOffset; if (!n || n.nodeType !== 3) return;
    if (n.parentElement.closest('code,pre,kbd,del,[data-dpt],.ff,.math')) return;
    const before = textBefore(n, off - 1);
    const m = before.match(/(\S+)$/); if (!m) return;
    let tok = m[1];
    /* strip a leading opening bracket or quote from the token */
    const lead = (tok.match(/^[(["'‘“]+/) || [''])[0];
    if (lead && !/^\((c|r|tm|e)\)$/i.test(tok)) tok = tok.slice(lead.length);
    if (!tok) return;
    const entries = AC.entries();
    if (o.autocorrect) {
      const lo = tok.toLowerCase();
      const hit = entries.get(tok) || entries.get(lo);
      if (hit && !(tok === 'i' && false)) { let rep = hit; if (/^[A-Z]/.test(tok) && /^[a-z]/.test(hit)) rep = cap(hit); if (/^[a-z]+$/.test(lo) && /^[A-Z]+$/.test(tok) && tok.length > 1) rep = hit.toUpperCase(); replaceBefore(n, off, tok.length, rep, 1); return; }
      /* TWo INitial CApitals */
      if (o.twoCaps && /^[A-Z]{2}[a-z]{2,}$/.test(tok)) { replaceBefore(n, off, tok.length, tok[0] + tok.slice(1).toLowerCase(), 1); return; }
      /* accidental caps lock: tHIS */
      if (o.capsLock && /^[a-z][A-Z]{3,}$/.test(tok)) { replaceBefore(n, off, tok.length, tok[0].toUpperCase() + tok.slice(1).toLowerCase(), 1); return; }
      if (o.capDays && DAYS.test(tok)) { replaceBefore(n, off, tok.length, cap(tok), 1); return; }
      /* capitalise the first letter of a sentence */
      if (o.capSentence && /^[a-z][a-z']*$/.test(tok) && /\s$/.test(e.data)) {
        const blk = DP.blockOf(n); if (blk) {
          const r = document.createRange(); r.setStart(blk, 0); r.setEnd(n, off - 1 - tok.length); const prev = r.toString();
          if ((/^\s*$/.test(prev) || /[.!?]\s+$/.test(prev)) && !/(e\.g|i\.e|etc|vs|cf|approx|no|fig|al)\.\s+$/i.test(prev) && !/^(e|i)$/.test(tok) && !blk.closest('li,td,th') ) { replaceBefore(n, off, tok.length, cap(tok), 1); return; }
        }
      }
    }
    if (o.autoformat) {
      /* ordinals 1st → 1<sup>st</sup> */
      let mm = tok.match(/^(\d+)(st|nd|rd|th)$/);
      if (mm && /\s/.test(e.data)) { const r = document.createRange(); r.setStart(n, off - 1 - 2); r.setEnd(n, off - 1); const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r); document.execCommand('superscript'); const s2 = getSelection(); s2.collapseToEnd(); document.execCommand('superscript'); try { s2.modify('move', 'forward', 'character'); } catch (x) { /* ignore */ } return; }
      /* *bold* and _italic_ */
      mm = tok.match(/^\*([^*\s][^*]*)\*$|^_([^_\s][^_]*)_$/);
      if (mm) { const inner = mm[1] || mm[2]; const r = document.createRange(); r.setStart(n, off - 1 - tok.length); r.setEnd(n, off - 1); const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r); document.execCommand('insertText', false, inner); const r2 = sel.getRangeAt(0); const n2 = r2.startContainer, o2 = r2.startOffset; if (n2.nodeType === 3) { const rr = document.createRange(); rr.setStart(n2, o2 - inner.length); rr.setEnd(n2, o2); sel.removeAllRanges(); sel.addRange(rr); document.execCommand(mm[1] ? 'bold' : 'italic'); sel.collapseToEnd(); document.execCommand(mm[1] ? 'bold' : 'italic'); } return; }
      /* web and email addresses become links */
      if (/\s/.test(e.data) && /^(https?:\/\/[^\s<>"]+\.[^\s<>"]+|www\.[^\s<>"]+\.[a-z]{2,}[^\s<>"]*|[\w.+-]+@[\w-]+\.[\w.-]+)$/i.test(tok.replace(/[.,;:!?)]+$/, '')) && !n.parentElement.closest('a')) {
        const clean = tok.replace(/[.,;:!?)]+$/, ''); const extra = tok.length - clean.length;
        const href = /@/.test(clean) && !/^https?:/i.test(clean) ? 'mailto:' + clean : (/^www\./i.test(clean) ? 'https://' + clean : clean);
        const r = document.createRange(); r.setStart(n, off - 1 - tok.length); r.setEnd(n, off - 1 - extra); const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r);
        document.execCommand('createLink', false, href); sel.collapseToEnd(); try { sel.modify('move', 'forward', 'character'); for (let i = 0; i < extra; i++) sel.modify('move', 'forward', 'character'); } catch (x) { /* ignore */ }
        return;
      }
      /* lists and headings typed at the start of a paragraph */
      if (e.data === ' ') {
        const blk = DP.blockOf(n);
        if (blk && !blk.closest('li,td,th,pre') && n.data.slice(0, off).trim() === tok && blk.textContent.trim() === tok) {
          let cmd = null, heading = null;
          if (/^[*\-•>]$/.test(tok)) cmd = tok === '>' ? 'quote' : 'insertUnorderedList';
          else if (/^(1|a|i|A|I)[.)]$/.test(tok)) cmd = 'insertOrderedList';
          else if (/^#{1,6}$/.test(tok)) heading = 'h' + tok.length;
          if (cmd || heading) {
            const r = document.createRange(); r.setStart(n, 0); r.setEnd(n, off); const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r); document.execCommand('delete');
            if (heading) document.execCommand('formatBlock', false, heading);
            else if (cmd === 'quote') document.execCommand('formatBlock', false, 'blockquote');
            else { document.execCommand(cmd); const li = DP.anchorEl() && DP.anchorEl().closest('ol'); if (li && /^[aA]/.test(tok)) li.setAttribute('type', tok[0]); if (li && /^[iI]/.test(tok)) li.setAttribute('type', tok[0]); }
            DP.fire();
          }
        }
      }
      /* " - " → " – " */
      if (/\s/.test(e.data) && tok === '-' && /\S\s-$/.test(before)) replaceBefore(n, off, 1, '–', 1);
    }
  };
  /* border and table shortcuts on Enter: ---, ===, ***, ___, +---+---+ */
  AC.onBefore = (e) => {
    if (!opts().autoformat || e.inputType !== 'insertParagraph') return;
    const s = getSelection(); if (!s.rangeCount) return;
    const blk = DP.blockOf(s.anchorNode); if (!blk || blk.closest('li,td,th,pre')) return;
    const t = blk.textContent.trim();
    let html = null;
    if (/^-{3,}$/.test(t)) html = '<hr style="border:0;border-top:1px solid currentColor">';
    else if (/^={3,}$/.test(t)) html = '<hr style="border:0;border-top:3px double currentColor">';
    else if (/^\*{3,}$/.test(t)) html = '<hr style="border:0;border-top:2px dotted currentColor">';
    else if (/^_{3,}$/.test(t)) html = '<hr style="border:0;border-top:2px solid currentColor">';
    else if (/^#{3,}$/.test(t)) html = '<hr style="border:0;border-top:4px double currentColor">';
    else if (/^~{3,}$/.test(t)) html = '<hr style="border:0;border-top:2px dashed currentColor">';
    else if (/^\+(-+\+)+$/.test(t)) { const cols = t.split('+').slice(1, -1).map((c) => Math.max(1, c.length)); const tot = cols.reduce((a, b) => a + b, 0); html = '<table style="border-collapse:collapse;width:100%"><tbody>' + '<tr>' + cols.map((c) => '<td style="border:1px solid #999;padding:4px;width:' + Math.round(c / tot * 100) + '%"><br></td>').join('') + '</tr></tbody></table><p><br></p>'; }
    if (!html) return;
    e.preventDefault();
    const r = document.createRange(); r.selectNodeContents(blk); s.removeAllRanges(); s.addRange(r);
    document.execCommand('insertHTML', false, html + (html.startsWith('<hr') ? '<p><br></p>' : ''));
    DP.fire();
  };
  DP.onEditor((ed) => { ed.addEventListener('input', (e) => { try { AC.onInput(e); } catch (x) { console.warn(x); } }); ed.addEventListener('beforeinput', (e) => { try { AC.onBefore(e); } catch (x) { console.warn(x); } }); });
  AC.dialog = async () => {
    const o = opts();
    const body = U.h('<div style="min-width:520px"><div class="dp-grid" style="grid-template-columns:1fr 1fr;gap:4px 16px"></div><h4 style="margin:12px 0 4px">Replace text as you type</h4><div class="dp-sugg"><input class="inp" placeholder="Replace" style="width:30%"><input class="inp" placeholder="With" style="flex:1"><button class="btn sm primary">Add</button></div><div class="dp-list" style="max-height:260px;overflow:auto"></div></div>');
    const g = body.querySelector('.dp-grid');
    const boxes = [['autocorrect', 'Replace text as you type'], ['twoCaps', 'Correct TWo INitial CApitals'], ['capSentence', 'Capitalise the first letter of sentences'], ['capDays', 'Capitalise names of days'], ['capsLock', 'Correct accidental use of cAPS LOCK'], ['autoformat', 'AutoFormat as you type: lists, headings, borders, tables, ordinals, *bold* and _italic_, links, dashes']];
    boxes.forEach(([k, l]) => { const c = U.h('<label class="field check"><input type="checkbox"' + (o[k] ? ' checked' : '') + '><span>' + esc(l) + '</span></label>'); c.querySelector('input').onchange = (ev) => { const p = opts(); p[k] = ev.target.checked; DP.set('proof', p); }; g.appendChild(c); });
    const list = body.querySelector('.dp-list');
    const draw = () => { list.innerHTML = ''; const user = new Map(DP.get('acUser') || []); const off = new Set(DP.get('acOff') || []); const all = AC.entries(); off.forEach((k) => all.set(k, '(off)')); Array.from(all.keys()).sort().forEach((k) => { const v = all.get(k); const row = U.h('<div style="display:flex;gap:8px;align-items:center;padding:2px 4px;border-bottom:1px solid var(--line,#eee);font-size:13px"><code style="width:30%">' + esc(k) + '</code><span style="flex:1">' + esc(v) + (user.has(k) ? ' <span class="dp-muted">(yours)</span>' : '') + '</span><button class="btn sm">' + (off.has(k) ? 'Turn on' : 'Remove') + '</button></div>'); row.querySelector('button').onclick = () => { if (user.has(k)) DP.set('acUser', (DP.get('acUser') || []).filter((x) => x[0] !== k)); else if (off.has(k)) DP.set('acOff', (DP.get('acOff') || []).filter((x) => x !== k)); else DP.set('acOff', (DP.get('acOff') || []).concat(k)); draw(); }; list.appendChild(row); }); };
    const [a, b, add] = body.querySelectorAll('.dp-sugg > *');
    add.onclick = () => { if (a.value.trim() && b.value) { AC.addEntry(a.value.trim(), b.value); a.value = b.value = ''; draw(); } };
    draw();
    await DP.dlg('AutoCorrect', body);
  };

  /* ======================================================================
     ON-DEVICE AI (Chrome built-in AI: Prompt, Summarizer, Writer, Rewriter, Proofreader, Translator)
     ====================================================================== */
  const AI = DP.ai = {};
  const G = window;
  const apiOf = (kind) => ({ prompt: G.LanguageModel, summarize: G.Summarizer, write: G.Writer, rewrite: G.Rewriter, proofread: G.Proofreader, translate: G.Translator, detect: G.LanguageDetector })[kind];
  AI.has = async (kind) => { const api = apiOf(kind); if (!api || !api.availability) return false; try { const a = await api.availability(kind === 'translate' ? { sourceLanguage: 'en', targetLanguage: 'es' } : undefined); return a && a !== 'unavailable' ? a : false; } catch (e) { return false; } };
  const progress = (label) => ({ monitor: (m) => m.addEventListener('downloadprogress', (e) => { const p = Math.round((e.loaded || 0) * 100); DP.banner('ai-dl', esc(label) + ': downloading the on-device model… ' + p + '%'); if (p >= 100) setTimeout(() => DP.banner('ai-dl', null), 800); }) });
  const sessions = {};
  AI.prompt = async (text, sys) => {
    if (!G.LanguageModel) throw new Error('The on-device language model is not available in this browser.');
    const key = 'p:' + (sys || '');
    if (!sessions[key]) sessions[key] = await G.LanguageModel.create(Object.assign({ initialPrompts: sys ? [{ role: 'system', content: sys }] : undefined, expectedInputs: [{ type: 'text', languages: ['en'] }], expectedOutputs: [{ type: 'text', languages: ['en'] }] }, progress('Assistant')));
    const s = await sessions[key].clone(); try { return await s.prompt(text); } finally { s.destroy && s.destroy(); }
  };
  AI.summarize = async (text, type = 'key-points', length = 'medium') => { if (!G.Summarizer) return AI.prompt('Summarise the following text as ' + (type === 'tldr' ? 'a short paragraph' : 'concise bullet points') + ':\n\n' + text); const s = await G.Summarizer.create(Object.assign({ type, length, format: 'plain-text' }, progress('Summarizer'))); try { return await s.summarize(text); } finally { s.destroy && s.destroy(); } };
  AI.rewrite = async (text, tone, length) => { if (!G.Rewriter) return AI.prompt('Rewrite the following text' + (tone && tone !== 'as-is' ? ' in a ' + tone.replace('more-', 'more ') + ' tone' : '') + (length && length !== 'as-is' ? ', making it ' + length.replace('more-', '') : '') + '. Reply with the rewritten text only.\n\n' + text); const r = await G.Rewriter.create(Object.assign({ tone: tone || 'as-is', length: length || 'as-is', format: 'plain-text' }, progress('Rewriter'))); try { return await r.rewrite(text); } finally { r.destroy && r.destroy(); } };
  AI.write = async (task, context) => { if (!G.Writer) return AI.prompt(task + (context ? '\n\nContext:\n' + context : '')); const w = await G.Writer.create(Object.assign({ format: 'plain-text', sharedContext: context ? context.slice(0, 4000) : undefined }, progress('Writer'))); try { return await w.write(task); } finally { w.destroy && w.destroy(); } };
  AI.proofreadDoc = async () => {
    if (!G.Proofreader) return UI.toast('The on-device proofreader is not available in this browser');
    const p = await G.Proofreader.create(Object.assign({ expectedInputLanguages: ['en'] }, progress('Proofreader')));
    const blocks = blocksOf(DP.ed()); let n = 0;
    for (const blk of blocks) { if (blk.text.trim().length < 3) continue; const res = await p.proofread(blk.text); (res.corrections || []).slice().reverse().forEach((c) => { const r = rangeAt(blk, c.startIndex, c.endIndex); if (r) { const s = getSelection(); s.removeAllRanges(); s.addRange(r); document.execCommand('insertText', false, c.correction || c.correctedInput || ''); n++; } }); }
    p.destroy && p.destroy(); DP.fire(); SP.paint(); UI.toast(n ? n + ' correction' + (n > 1 ? 's' : '') + ' made (tracked if Track Changes is on)' : 'No corrections suggested');
  };
  const NO_AI = 'This browser has no built-in on-device AI. GSD never sends your documents to a server, so the assistant only works where the browser provides a local model (for example Chrome with Gemini Nano). Everything else in Docs works without it.';
  const docText = () => { const ed = DP.ed(); const c = ed.cloneNode(true); c.querySelectorAll('del,[data-dpt]').forEach((x) => x.remove()); return c.innerText.trim(); };
  DP.docText = docText;
  const textToHtml = (t) => t.split(/\n{2,}/).map((p) => /^\s*[-*•]\s/m.test(p) ? '<ul>' + p.split('\n').filter(Boolean).map((l) => '<li>' + esc(l.replace(/^\s*[-*•]\s*/, '')) + '</li>').join('') + '</ul>' : '<p>' + esc(p).replace(/\n/g, '<br>') + '</p>').join('');
  AI.pane = () => DP.pane('assistant', 'Assistant (on-device)', async (body) => {
    body.innerHTML = '<p class="dp-muted">Checking what this browser offers…</p>';
    const av = {}; for (const k of ['prompt', 'summarize', 'write', 'rewrite', 'proofread', 'translate']) av[k] = await AI.has(k);
    body.innerHTML = '';
    const any = Object.values(av).some(Boolean);
    body.appendChild(U.h('<div class="dp-card"><div class="dp-muted">' + (any ? 'Runs entirely on this device. Nothing leaves your computer.' : esc(NO_AI)) + '</div><div class="dp-muted" style="margin-top:4px">' + ['prompt', 'summarize', 'write', 'rewrite', 'proofread', 'translate'].map((k) => (av[k] ? '✓ ' : '✗ ') + k).join(' · ') + '</div></div>'));
    if (!any) return;
    const out = U.h('<div class="dp-ai-out" hidden></div>'); const acts = U.h('<div class="dp-sugg" hidden></div>');
    let result = '';
    const run = async (label, fn) => { out.hidden = false; acts.hidden = true; out.textContent = label + '…'; try { result = String(await fn()).trim(); out.textContent = result; acts.hidden = false; } catch (e) { out.textContent = 'Could not finish: ' + (e.message || e); } };
    const sel = () => { DP.restore(); return getSelection().toString(); };
    const btn = (l, f, need) => { const b = U.h('<button class="btn sm">' + esc(l) + '</button>'); if (need && !av[need] && !av.prompt) b.disabled = true; b.onclick = f; return b; };
    const g1 = U.h('<div class="dp-sugg"></div>');
    g1.append(
      btn('Summarise the document', () => run('Summarising', () => AI.summarize(docText().slice(0, 12000), 'key-points')), 'summarize'),
      btn('TL;DR of the selection', () => { const t = sel(); if (!t) return UI.toast('Select some text first'); run('Summarising', () => AI.summarize(t, 'tldr', 'short')); }, 'summarize'),
      btn('Make more formal', () => { const t = sel(); if (!t) return UI.toast('Select some text first'); run('Rewriting', () => AI.rewrite(t, 'more-formal')); }, 'rewrite'),
      btn('Make more casual', () => { const t = sel(); if (!t) return UI.toast('Select some text first'); run('Rewriting', () => AI.rewrite(t, 'more-casual')); }, 'rewrite'),
      btn('Shorter', () => { const t = sel(); if (!t) return UI.toast('Select some text first'); run('Rewriting', () => AI.rewrite(t, 'as-is', 'shorter')); }, 'rewrite'),
      btn('Longer', () => { const t = sel(); if (!t) return UI.toast('Select some text first'); run('Rewriting', () => AI.rewrite(t, 'as-is', 'longer')); }, 'rewrite'),
      btn('Continue writing', () => { const t = docText().slice(-3000); run('Writing', () => AI.write('Continue this text with one more paragraph in the same style.', t)); }, 'write'),
      btn('Proofread the document', () => AI.proofreadDoc(), 'proofread'));
    body.appendChild(g1);
    const ask = U.h('<div class="dp-field"><span>Ask about the document, or ask for a draft</span><textarea class="inp" rows="3" placeholder="e.g. What are the action items? / Draft an introduction about…"></textarea></div>');
    const askB = U.h('<div class="dp-sugg"><button class="btn sm primary">Ask</button><button class="btn sm">Draft</button></div>');
    askB.children[0].disabled = !av.prompt; askB.children[1].disabled = !av.write && !av.prompt;
    askB.children[0].onclick = () => { const q = ask.querySelector('textarea').value.trim(); if (!q) return; run('Thinking', () => AI.prompt('Document:\n"""\n' + docText().slice(0, 8000) + '\n"""\n\nQuestion: ' + q, 'You answer questions about the user’s document accurately and concisely. If the document does not contain the answer, say so.')); };
    askB.children[1].onclick = () => { const q = ask.querySelector('textarea').value.trim(); if (!q) return; run('Writing', () => AI.write(q, docText().slice(0, 3000))); };
    body.append(ask, askB, out, acts);
    const ins = (replace) => { DP.restore(); const s = getSelection(); if (!replace && s.rangeCount) s.collapseToEnd(); if (/\n/.test(result)) DP.insertHtml(textToHtml(result)); else document.execCommand('insertText', false, result); DP.fire(); };
    acts.append(btn('Insert', () => ins(false)), btn('Replace selection', () => ins(true)), btn('Copy', () => navigator.clipboard && navigator.clipboard.writeText(result).then(() => UI.toast('Copied'))));
    body.appendChild(U.h('<p class="dp-muted" style="margin-top:8px">AI output can be wrong. Check it before you rely on it.</p>'));
  });

  /* ---------- Translate (on-device) ---------- */
  const LANGS = [['ar', 'Arabic'], ['bn', 'Bengali'], ['zh', 'Chinese (Simplified)'], ['zh-Hant', 'Chinese (Traditional)'], ['cs', 'Czech'], ['da', 'Danish'], ['nl', 'Dutch'], ['en', 'English'], ['fi', 'Finnish'], ['fr', 'French'], ['de', 'German'], ['el', 'Greek'], ['he', 'Hebrew'], ['hi', 'Hindi'], ['hu', 'Hungarian'], ['id', 'Indonesian'], ['it', 'Italian'], ['ja', 'Japanese'], ['kn', 'Kannada'], ['ko', 'Korean'], ['mr', 'Marathi'], ['no', 'Norwegian'], ['pl', 'Polish'], ['pt', 'Portuguese'], ['ro', 'Romanian'], ['ru', 'Russian'], ['es', 'Spanish'], ['sv', 'Swedish'], ['ta', 'Tamil'], ['te', 'Telugu'], ['th', 'Thai'], ['tr', 'Turkish'], ['uk', 'Ukrainian'], ['vi', 'Vietnamese']];
  const TR = DP.translate = {};
  TR.detect = async (text) => { if (!G.LanguageDetector) return 'en'; const d = await G.LanguageDetector.create(); try { const r = await d.detect(text.slice(0, 2000)); return (r && r[0] && r[0].detectedLanguage) || 'en'; } finally { d.destroy && d.destroy(); } };
  TR.make = async (from, to) => { if (!G.Translator) throw new Error('On-device translation is not available in this browser.'); const a = await G.Translator.availability({ sourceLanguage: from, targetLanguage: to }); if (a === 'unavailable') throw new Error('This browser cannot translate from ' + from + ' to ' + to + ' on this device.'); return G.Translator.create(Object.assign({ sourceLanguage: from, targetLanguage: to }, progress('Translator'))); };
  TR.pane = () => DP.pane('translate', 'Translator (on-device)', (body) => {
    if (!G.Translator) { body.innerHTML = '<div class="dp-card dp-muted">This browser has no built-in translator. GSD does not send text to online translation services, so translation works only where the browser translates on the device (for example recent Chrome on desktop).</div>'; return; }
    const last = DP.get('trTo') || 'es';
    body.innerHTML = '<div class="dp-field"><span>From</span><select class="inp" data-f><option value="auto">Detect language</option>' + LANGS.map(([c, n]) => '<option value="' + c + '">' + esc(n) + '</option>').join('') + '</select></div><div class="dp-field"><span>To</span><select class="inp" data-t>' + LANGS.map(([c, n]) => '<option value="' + c + '"' + (c === last ? ' selected' : '') + '>' + esc(n) + '</option>').join('') + '</select></div><div class="dp-sugg"><button class="btn sm primary" data-sel>Translate selection</button><button class="btn sm" data-doc>Translate document (new copy)</button></div><div class="dp-ai-out" hidden></div><div class="dp-sugg" data-acts hidden><button class="btn sm" data-ins>Insert</button><button class="btn sm" data-rep>Replace selection</button></div>';
    const f = body.querySelector('[data-f]'), t = body.querySelector('[data-t]'), out = body.querySelector('.dp-ai-out'), acts = body.querySelector('[data-acts]');
    t.onchange = () => DP.set('trTo', t.value);
    let res = '';
    body.querySelector('[data-sel]').onclick = async () => { DP.restore(); const text = getSelection().toString(); if (!text.trim()) return UI.toast('Select some text first'); out.hidden = false; out.textContent = 'Translating…'; try { const from = f.value === 'auto' ? await TR.detect(text) : f.value; const tr = await TR.make(from, t.value); res = await tr.translate(text); tr.destroy && tr.destroy(); out.textContent = res; acts.hidden = false; } catch (e) { out.textContent = e.message; } };
    body.querySelector('[data-ins]').onclick = () => { DP.restore(); getSelection().collapseToEnd(); document.execCommand('insertText', false, ' ' + res); DP.fire(); };
    body.querySelector('[data-rep]').onclick = () => { DP.restore(); document.execCommand('insertText', false, res); DP.fire(); };
    body.querySelector('[data-doc]').onclick = async () => {
      out.hidden = false; out.textContent = 'Translating the document…';
      try {
        const from = f.value === 'auto' ? await TR.detect(docText()) : f.value; const tr = await TR.make(from, t.value);
        const c = DP.ed().cloneNode(true); c.querySelectorAll('del,[data-dpt]').forEach((x) => x.remove()); c.querySelectorAll('ins').forEach((x) => x.replaceWith(...x.childNodes));
        const blocks = Array.from(c.querySelectorAll(DP.BLOCK)).filter((b) => !b.querySelector(DP.BLOCK));
        let i = 0;
        for (const b of blocks) {
          i++; if (!b.textContent.trim()) continue; out.textContent = 'Translating ' + i + ' of ' + blocks.length + '…';
          const nodes = DP.textNodes(b);
          if (nodes.length === 1 || !b.querySelector('b,strong,i,em,u,a,span,sup,sub,mark')) { const tx = await tr.translate(b.textContent); nodes.forEach((n, j) => { n.data = j === 0 ? tx : ''; }); }
          else for (const n of nodes) if (n.data.trim()) n.data = (/^\s/.test(n.data) ? ' ' : '') + (await tr.translate(n.data.trim())) + (/\s$/.test(n.data) ? ' ' : '');
        }
        tr.destroy && tr.destroy();
        const d = DP.doc(); const name = (LANGS.find((x) => x[0] === t.value) || [0, t.value])[1];
        const nd = K.db.create('docs', { title: (d.title || 'Untitled') + ' (' + name + ')', html: c.innerHTML, text: c.innerText, folder: d.folder });
        out.textContent = 'Done. The translation is a new document.'; location.hash = '#/docs/' + nd.id;
      } catch (e) { out.textContent = e.message; }
    };
  });

  /* ======================================================================
     ACCESSIBILITY CHECKER
     ====================================================================== */
  const A11Y = DP.a11y = {};
  const lum = (rgb) => { const [r, g, b] = rgb.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const parseRgb = (s) => { const m = String(s).match(/rgba?\(([^)]+)\)/); if (!m) return null; const p = m[1].split(/[ ,/]+/).map(Number); if (p.length > 3 && p[3] === 0) return null; return p.slice(0, 3); };
  const bgOf = (el) => { let e = el; while (e && e !== document.body) { const c = parseRgb(getComputedStyle(e).backgroundColor); if (c) return c; e = e.parentElement; } return [255, 255, 255]; };
  A11Y.contrast = (el) => { const fg = parseRgb(getComputedStyle(el).color); if (!fg) return 21; const bg = bgOf(el); const a = lum(fg), b = lum(bg); return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05); };
  A11Y.check = () => {
    const ed = DP.ed(), d = DP.doc(), out = [];
    const add = (level, cat, msg, el, fix, fixLabel) => out.push({ level, cat, msg, el, fix, fixLabel });
    ed.querySelectorAll('img').forEach((im) => { if (!im.hasAttribute('alt') || (im.getAttribute('alt') === '' && !im.dataset.decorative)) add('error', 'Missing alternative text', 'Picture' + (im.title ? ' “' + im.title + '”' : '') + ' has no description for screen readers.', im, async () => { const t = await UI.prompt('Describe this picture for someone who cannot see it (leave empty if it is only decoration)', ''); if (t === null) return; im.setAttribute('alt', t); if (!t) im.dataset.decorative = '1'; DP.fire(); }, 'Add a description'); });
    ed.querySelectorAll('video').forEach((v) => add('warning', 'Media without captions', 'Video has no captions. Add a transcript nearby.', v));
    ed.querySelectorAll('table').forEach((t) => { if (!t.querySelector('th') && t.rows.length > 1) add('warning', 'Table has no header row', 'Mark the first row as a header so screen readers can announce columns.', t, () => { const r = t.rows[0]; Array.from(r.cells).forEach((c) => { const th = document.createElement('th'); th.innerHTML = c.innerHTML; th.setAttribute('style', c.getAttribute('style') || ''); c.replaceWith(th); }); DP.fire(); }, 'Use the first row as a header'); if (t.querySelector('td:empty, th:empty') && t.rows.length > 1) { /* fine */ } if (t.querySelector('[rowspan],[colspan]')) add('tip', 'Merged cells', 'Merged cells can make tables hard to navigate with a screen reader.', t); });
    let prev = 0; ed.querySelectorAll('h1,h2,h3,h4,h5,h6').forEach((h) => { const l = +h.tagName[1]; if (prev && l > prev + 1) add('warning', 'Heading levels skip', '“' + h.textContent.trim().slice(0, 50) + '” jumps from heading ' + prev + ' to heading ' + l + '.', h, () => { const n = document.createElement('h' + (prev + 1)); n.innerHTML = h.innerHTML; n.setAttribute('style', h.getAttribute('style') || ''); if (h.id) n.id = h.id; h.replaceWith(n); DP.fire(); }, 'Change to heading ' + (prev + 1)); if (!h.textContent.trim()) add('warning', 'Empty heading', 'A heading has no text.', h); prev = l; });
    const words = (ed.innerText.match(/\S+/g) || []).length;
    if (words > 400 && !ed.querySelector('h1,h2,h3')) add('tip', 'No headings', 'A long document without headings is hard to navigate. Use heading styles for section titles.', null);
    ed.querySelectorAll('a[href]').forEach((a) => { const t = a.textContent.trim().toLowerCase(); if (!t) add('error', 'Empty link', 'A link has no text.', a); else if (/^(click here|here|link|this|read more|more|this link)$/.test(t) || /^https?:\/\//.test(t) && t.length > 40) add('warning', 'Unclear link text', 'Link text “' + a.textContent.trim().slice(0, 40) + '” does not say where it goes.', a, async () => { const v = await UI.prompt('Link text that describes where the link goes', a.textContent); if (v) { a.textContent = v; DP.fire(); } }, 'Change the link text'); });
    const seen = new Set();
    ed.querySelectorAll('[style*="color"], font[color], mark, span, b, i, em, strong, p, li, td, h1, h2, h3, h4').forEach((el) => { if (seen.size > 600 || !el.textContent.trim() || el.closest('del,[data-dpt]')) return; const has = Array.from(el.childNodes).some((n) => n.nodeType === 3 && n.data.trim()); if (!has) return; const cr = A11Y.contrast(el); const size = parseFloat(getComputedStyle(el).fontSize); const big = size >= 24 || (size >= 18.66 && +getComputedStyle(el).fontWeight >= 700); const need = big ? 3 : 4.5; if (cr < need) { const key = getComputedStyle(el).color + '|' + bgOf(el).join(','); if (seen.has(key)) return; seen.add(key); add('error', 'Hard-to-read text contrast', 'Text “' + el.textContent.trim().slice(0, 30) + '” has a contrast ratio of ' + cr.toFixed(1) + ':1 (needs ' + need + ':1).', el, () => { ed.querySelectorAll('*').forEach((x) => { if (getComputedStyle(x).color === key.split('|')[0]) { x.style.color = ''; if (x.tagName === 'FONT') x.removeAttribute('color'); } }); DP.fire(); }, 'Use automatic text colour'); } });
    ed.querySelectorAll('[style*="font-size"]').forEach((el) => { const s = parseFloat(getComputedStyle(el).fontSize); if (s && s < 12 && el.textContent.trim()) add('tip', 'Small text', 'Some text is smaller than 9 pt.', el); });
    let run = 0; Array.from(ed.children).forEach((c) => { if (/^(P|DIV)$/.test(c.tagName) && !c.textContent.trim() && !c.querySelector('img,hr,table')) { run++; if (run === 3) add('tip', 'Blank lines for spacing', 'Several empty paragraphs in a row. Screen readers announce each one as “blank”. Use paragraph spacing instead.', c, () => { let n = c; while (n && /^(P|DIV)$/.test(n.tagName) && !n.textContent.trim() && !n.querySelector('img,hr,table')) { const p = n.previousElementSibling; n.remove(); n = p; } DP.fire(); }, 'Remove the empty paragraphs'); } else run = 0; });
    ed.querySelectorAll('p,li').forEach((p) => { const t = p.textContent.trim(); if (t.length > 40 && t === t.toUpperCase() && /[A-Z]/.test(t)) add('tip', 'Long text in capitals', 'Long passages in capitals are harder to read.', p); });
    if (!d.title || /^untitled/i.test(d.title)) add('warning', 'No document title', 'Give the document a title so assistive technology can announce it.', null);
    if (!DP.meta('lang') && !ed.getAttribute('lang')) add('tip', 'Document language not set', 'Set the language so screen readers pronounce words correctly.', null, async () => { const v = await UI.prompt('Language code (e.g. en-GB, fr, es)', navigator.language || 'en'); if (v) { DP.patch({ lang: v }); ed.setAttribute('lang', v); } }, 'Set the language');
    if (ed.querySelector('.tbx[style*="absolute"], .fl-obj')) add('tip', 'Floating objects', 'Floating text boxes and pictures may be read out of order.', null);
    return out;
  };
  A11Y.pane = () => DP.pane('a11y', 'Accessibility', (body) => {
    const draw = () => {
      body.innerHTML = '';
      const list = A11Y.check();
      const by = { error: [], warning: [], tip: [] }; list.forEach((i) => by[i.level].push(i));
      body.appendChild(U.h('<div class="dp-card"><b>' + (list.length ? 'Inspection results' : 'No accessibility issues found') + '</b><div class="dp-muted">' + by.error.length + ' errors · ' + by.warning.length + ' warnings · ' + by.tip.length + ' tips</div></div>'));
      [['error', 'Errors'], ['warning', 'Warnings'], ['tip', 'Tips']].forEach(([k, l]) => {
        if (!by[k].length) return;
        body.appendChild(U.h('<h4 style="margin:10px 0 4px">' + l + '</h4>'));
        by[k].forEach((i) => { const c = U.h('<div class="dp-card"><b>' + esc(i.cat) + '</b><div class="dp-muted">' + esc(i.msg) + '</div><div class="dp-sugg"></div></div>'); const s = c.querySelector('.dp-sugg'); if (i.el) { const b = U.h('<button class="btn sm">Show</button>'); b.onclick = () => { i.el.scrollIntoView({ block: 'center', behavior: 'smooth' }); i.el.style.outline = '3px solid #f59e0b'; setTimeout(() => { i.el.style.outline = ''; }, 1600); }; s.appendChild(b); } if (i.fix) { const b = U.h('<button class="btn sm primary">' + esc(i.fixLabel || 'Fix') + '</button>'); b.onclick = async () => { await i.fix(); draw(); }; s.appendChild(b); } body.appendChild(c); });
      });
      const r = U.h('<div class="dp-sugg" style="margin-top:8px"><button class="btn sm">Check again</button></div>'); r.firstChild.onclick = draw; body.appendChild(r);
    };
    draw();
  });

  /* ======================================================================
     DICTATE, READ ALOUD, IMMERSIVE READER
     ====================================================================== */
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const DIC = DP.dictate = { on: false };
  const SPOKEN = [[/\b(new paragraph)\b/gi, '\n\n'], [/\b(new line)\b/gi, '\n'], [/\s*\b(comma)\b/gi, ','], [/\s*\b(full stop|period)\b/gi, '.'], [/\s*\b(question mark)\b/gi, '?'], [/\s*\b(exclamation (mark|point))\b/gi, '!'], [/\s*\b(colon)\b/gi, ':'], [/\s*\b(semicolon)\b/gi, ';'], [/\b(open quote)\s*/gi, '“'], [/\s*\b(close quote)\b/gi, '”'], [/\b(open bracket|open parenthesis)\s*/gi, '('], [/\s*\b(close bracket|close parenthesis)\b/gi, ')'], [/\s*\b(dash)\b\s*/gi, ' – '], [/\s*\b(ellipsis|dot dot dot)\b/gi, '…']];
  const spokenToText = (t) => { SPOKEN.forEach(([re, r]) => { t = t.replace(re, r); }); return t.replace(/([.!?]\s+|\n)([a-z])/g, (m, a, b) => a + b.toUpperCase()); };
  DIC.toggle = async () => {
    if (DIC.on) return DIC.stop();
    if (!SR) return UI.toast('This browser does not support dictation');
    const lang = DP.meta('lang') || DP.get('dictLang') || navigator.language || 'en-US';
    let local = false;
    try { if (SR.available) { const a = await SR.available({ langs: [lang], processLocally: true }); local = a === 'available'; if (!local && a === 'downloadable' && SR.install) { DP.banner('dict', 'Downloading on-device speech recognition…'); local = await SR.install({ langs: [lang], processLocally: true }); DP.banner('dict', null); } } } catch (e) { local = false; }
    if (!local && !DP.get('dictCloudOk')) {
      const ok = await UI.confirm('On-device speech recognition is not available in this browser. If you continue, the browser itself (not GSD) sends your voice to its speech service to turn it into text. Continue?', { title: 'Dictate', ok: 'Continue' });
      if (!ok) return; DP.set('dictCloudOk', true);
    }
    const rec = new SR(); rec.lang = lang; rec.continuous = true; rec.interimResults = true; if (local) try { rec.processLocally = true; } catch (e) { /* ignore */ }
    DIC.rec = rec; DIC.on = true;
    let interim = null;
    const clearInterim = () => { if (interim && interim.isConnected) interim.remove(); interim = null; };
    rec.onresult = (ev) => {
      DP.restore();
      let fin = '', tmp = '';
      for (let i = ev.resultIndex; i < ev.results.length; i++) { const t = ev.results[i][0].transcript; if (ev.results[i].isFinal) fin += t; else tmp += t; }
      clearInterim();
      if (fin) {
        let text = spokenToText(fin.trim());
        const s = getSelection(); const r = s.getRangeAt(0); const prev = r.startContainer.nodeType === 3 ? r.startContainer.data.slice(0, r.startOffset) : '';
        if (prev && !/\s$/.test(prev) && !/^[.,;:!?)”]/.test(text)) text = ' ' + text;
        text.split(/(\n)/).forEach((part) => { if (part === '\n') document.execCommand('insertParagraph'); else if (part) document.execCommand('insertText', false, part.replace(/^\n+/, '')); });
        DP.fire();
      }
      if (tmp) { const s = getSelection(); if (s.rangeCount) { interim = document.createElement('span'); interim.dataset.dpt = '1'; interim.contentEditable = 'false'; interim.style.cssText = 'color:#888;font-style:italic'; interim.textContent = ' ' + tmp; const r = s.getRangeAt(0).cloneRange(); r.collapse(false); r.insertNode(interim); } }
    };
    rec.onerror = (e) => { if (e.error !== 'no-speech' && e.error !== 'aborted') UI.toast('Dictation: ' + e.error, { error: true }); /* permission or service failures must not restart forever */ if (/^(not-allowed|service-not-allowed|audio-capture|network|language-not-supported)$/.test(e.error)) DIC.stop(); };
    rec.onend = () => { clearInterim(); if (DIC.on) try { rec.start(); } catch (e) { DIC.stop(); } };
    try { rec.start(); } catch (e) { DIC.on = false; return DP.fail(e); }
    DP.banner('dict', '🎤 Dictating' + (local ? ' on this device' : '') + ' (' + esc(lang) + '). Say “comma”, “full stop”, “new paragraph”…', [{ label: 'Stop', primary: true, run: () => DIC.stop() }]);
  };
  DIC.stop = () => { DIC.on = false; try { DIC.rec && DIC.rec.stop(); } catch (e) { /* ignore */ } DP.banner('dict', null); };
  DP.key('alt+`', () => DIC.toggle());

  const RA = DP.readAloud = { on: false };
  RA.voices = () => { const v = (window.speechSynthesis && speechSynthesis.getVoices()) || []; return v.slice().sort((a, b) => (b.localService - a.localService) || a.name.localeCompare(b.name)); };
  RA.start = (root, fromSel = true) => {
    if (!window.speechSynthesis) return UI.toast('This browser cannot read aloud');
    RA.stop(true);
    root = root || DP.ed();
    const blocks = blocksOf(root).filter((b) => b.text.trim());
    if (!blocks.length) return;
    let bi = 0, startOff = 0;
    if (fromSel && root === DP.ed()) { const s = getSelection(); if (s.rangeCount && root.contains(s.anchorNode)) { const i = blocks.findIndex((b) => b.b.contains(s.anchorNode)); if (i >= 0) { bi = i; const r = document.createRange(); r.setStart(blocks[i].b, 0); r.setEnd(s.anchorNode, s.anchorOffset); startOff = Math.max(0, r.toString().length - 0); const t = blocks[i].text; while (startOff > 0 && /\S/.test(t[startOff - 1])) startOff--; } } }
    RA.on = true; RA.blocks = blocks; RA.bi = bi;
    const rate = DP.get('raRate') || 1, voiceName = DP.get('raVoice');
    const speak = (off) => {
      if (!RA.on || RA.bi >= RA.blocks.length) return RA.stop();
      const blk = RA.blocks[RA.bi]; const text = blk.text.slice(off);
      const u = new SpeechSynthesisUtterance(text); u.rate = rate; const v = RA.voices().find((x) => x.name === voiceName); if (v) u.voice = v; u.lang = (v && v.lang) || DP.meta('lang') || document.documentElement.lang || 'en';
      u.onboundary = (e) => { if (e.name && e.name !== 'word') return; const s = off + e.charIndex; let len = e.charLength; if (!len) { const m = blk.text.slice(s).match(/^\S+/); len = m ? m[0].length : 1; } const r = rangeAt(blk, s, s + len); if (r && HL) CSS.highlights.set('dp-read', new Highlight(r)); if (r) { const rc = r.getBoundingClientRect(); if (rc.top < 60 || rc.bottom > innerHeight - 60) r.startContainer.parentElement.scrollIntoView({ block: 'center', behavior: 'smooth' }); } };
      u.onend = () => { if (!RA.on || RA.skip) { RA.skip = false; return; } RA.bi++; speak(0); };
      RA.u = u; speechSynthesis.speak(u);
    };
    RA.speakFrom = speak;
    speak(startOff);
    if (root === DP.ed()) RA.bar();
  };
  RA.bar = () => {
    const b = DP.banner('read', '🔊 Read Aloud', [{ label: '⏮', run: () => RA.jump(-1) }, { label: '⏯', run: () => RA.pause() }, { label: '⏭', run: () => RA.jump(1) }, { label: 'Settings', run: () => RA.settings() }, { label: 'Stop', primary: true, run: () => RA.stop() }]);
    return b;
  };
  RA.jump = (d) => { if (!RA.on) return; RA.skip = true; speechSynthesis.cancel(); RA.bi = Math.max(0, Math.min(RA.blocks.length - 1, RA.bi + d)); setTimeout(() => RA.speakFrom(0), 60); };
  RA.pause = () => { if (speechSynthesis.paused) speechSynthesis.resume(); else speechSynthesis.pause(); };
  RA.stop = (quiet) => { RA.on = false; try { speechSynthesis.cancel(); } catch (e) { /* ignore */ } if (HL) CSS.highlights.delete('dp-read'); if (!quiet) DP.banner('read', null); };
  RA.settings = async () => {
    const v = RA.voices();
    const r = await DP.form('Read Aloud', [{ name: 'voice', label: 'Voice', type: 'select', value: DP.get('raVoice') || '', options: [{ value: '', label: 'Default' }].concat(v.map((x) => ({ value: x.name, label: x.name + ' (' + x.lang + ')' + (x.localService ? '' : ' — online voice') }))) }, { name: 'rate', label: 'Speed', type: 'select', value: String(DP.get('raRate') || 1), options: ['0.5', '0.75', '0.9', '1', '1.15', '1.3', '1.5', '1.75', '2'] }]);
    if (!r) return; DP.set('raVoice', r.voice); DP.set('raRate', +r.rate);
    if (RA.on) { RA.skip = true; speechSynthesis.cancel(); setTimeout(() => RA.speakFrom(0), 60); }
  };
  DP.key('ctrl+alt+space', () => (RA.on ? RA.stop() : RA.start()));

  /* Immersive Reader */
  const IR = DP.immersive = {};
  const syllables = (w) => { if (w.length <= 3) return [w]; const parts = w.match(/[^aeiouy]*[aeiouy]+(?:[^aeiouy]*$|[^aeiouy](?=[^aeiouy]))?/gi); if (!parts || parts.join('') !== w) return [w]; if (parts.length > 1 && /^[^aeiouy]*e$/i.test(parts[parts.length - 1]) && !/le$/i.test(w)) { const l = parts.pop(); parts[parts.length - 1] += l; } return parts.filter(Boolean); };
  const POS = { d: new Set('the a an this that these those my your his her its our their some any each every no'.split(' ')), v: new Set('is are was were be been being am have has had do does did will would can could shall should may might must go goes went make makes made get gets got say says said see sees saw take takes took come comes came know knows knew think thinks thought give gives gave use uses used find finds found tell tells told work works worked call calls called try tries tried ask asks asked need needs needed feel feels felt become becomes became leave leaves left put puts mean means meant keep keeps kept let lets begin begins began seem seems seemed help helps helped show shows showed hear hears heard play plays played run runs ran move moves moved live lives lived believe believes believed write writes wrote read reads'.split(' ')) };
  IR.open = () => {
    const ed = DP.ed(); if (!ed) return;
    const st = Object.assign({ size: 26, lh: 1.9, ls: 0.02, ws: 0.12, font: 'Verdana, sans-serif', theme: 'cream', width: 46, focus: 0, syl: false, pos: false }, DP.get('ir') || {});
    const save = () => DP.set('ir', st);
    const c = ed.cloneNode(true); c.querySelectorAll('del,[data-dpt],.docw-ref,script,style').forEach((x) => x.remove()); c.querySelectorAll('ins,.cm,.tc-fmt,span.rx-ok').forEach((x) => x.replaceWith(...x.childNodes)); c.querySelectorAll('[contenteditable]').forEach((x) => x.removeAttribute('contenteditable'));
    const ov = U.h('<div class="dp-ir" role="dialog" aria-label="Immersive Reader"><div class="dp-ir-bar"><b>Immersive Reader</b><span style="flex:1"></span>' +
      '<label>Text size <input type="range" min="16" max="60" step="2" data-k="size"></label>' +
      '<label>Spacing <select data-k="spacing"><option value="n">Normal</option><option value="w">Wide</option></select></label>' +
      '<label>Font <select data-k="font"><option value="Verdana, sans-serif">Verdana</option><option value="Georgia, serif">Georgia</option><option value="\'Comic Sans MS\', \'Comic Neue\', cursive">Comic Sans</option><option value="Calibri, Carlito, Arial, sans-serif">Calibri</option><option value="\'Atkinson Hyperlegible\', Arial, sans-serif">Atkinson / Arial</option></select></label>' +
      '<label>Theme <select data-k="theme"><option value="cream">Cream</option><option value="white">White</option><option value="sepia">Sepia</option><option value="blue">Blue</option><option value="dark">Dark</option></select></label>' +
      '<label>Line focus <select data-k="focus"><option value="0">Off</option><option value="1">1 line</option><option value="3">3 lines</option><option value="5">5 lines</option></select></label>' +
      '<label><input type="checkbox" data-k="syl"> Syllables</label><label><input type="checkbox" data-k="pos"> Parts of speech</label>' +
      '<button class="btn sm" data-play>▶ Read aloud</button><button class="btn sm primary" data-x>Close</button></div><div class="dp-ir-scroll"><div class="dp-ir-text"></div><div class="dp-ir-focus"></div></div></div>');
    const txt = ov.querySelector('.dp-ir-text'), sc = ov.querySelector('.dp-ir-scroll'), fo = ov.querySelector('.dp-ir-focus');
    const apply = () => {
      ov.className = 'dp-ir th-' + st.theme;
      txt.style.setProperty('--ir-size', st.size + 'px'); txt.style.setProperty('--ir-lh', st.lh); txt.style.setProperty('--ir-ls', st.ls + 'em'); txt.style.setProperty('--ir-ws', st.ws + 'em'); txt.style.setProperty('--ir-font', st.font); txt.style.setProperty('--ir-w', st.width + 'em');
      txt.innerHTML = c.innerHTML;
      if (st.syl || st.pos) DP.textNodes(txt).forEach((n) => { const frag = document.createDocumentFragment(); n.data.split(/(\s+)/).forEach((tok) => { if (!tok || /^\s+$/.test(tok)) { frag.appendChild(document.createTextNode(tok)); return; } const m = tok.match(/^([^A-Za-z]*)([A-Za-z']+)([^A-Za-z]*)$/); if (!m) { frag.appendChild(document.createTextNode(tok)); return; } const sp = document.createElement('span'); const lo = m[2].toLowerCase(); if (st.pos) sp.className = POS.d.has(lo) ? 'pos-d' : POS.v.has(lo) || /(ed|ing)$/.test(lo) && lo.length > 5 ? 'pos-v' : /(ous|ful|ive|able|ible|al|ic|less)$/.test(lo) && lo.length > 4 ? 'pos-a' : /^[A-Z]/.test(m[2]) || /(tion|ment|ness|ity|er|or|ist|ism|ship|hood|ence|ance)s?$/.test(lo) ? 'pos-n' : ''; if (st.syl) syllables(m[2]).forEach((sy, i, arr) => { sp.appendChild(document.createTextNode(sy)); if (i < arr.length - 1) { const d = document.createElement('span'); d.className = 'syl'; sp.appendChild(d); } }); else sp.textContent = m[2]; frag.append(m[1], sp, m[3]); }); n.replaceWith(frag); });
      fo.style.display = +st.focus ? 'block' : 'none';
    };
    ov.querySelectorAll('[data-k]').forEach((el) => { const k = el.dataset.k; if (k === 'spacing') el.value = st.ls > 0.05 ? 'w' : 'n'; else if (el.type === 'checkbox') el.checked = !!st[k]; else el.value = st[k]; el.oninput = el.onchange = () => { if (k === 'spacing') { const w = el.value === 'w'; st.ls = w ? 0.12 : 0.02; st.ws = w ? 0.35 : 0.12; st.lh = w ? 2.4 : 1.9; } else if (el.type === 'checkbox') st[k] = el.checked; else if (el.type === 'range') st[k] = +el.value; else st[k] = el.value; save(); apply(); }; });
    const moveFocus = (y) => { if (!+st.focus) return; const lh = st.size * st.lh; const h = lh * +st.focus; fo.style.top = Math.max(0, y - h / 2) + 'px'; fo.style.height = h + 'px'; };
    sc.addEventListener('mousemove', (e) => moveFocus(e.clientY));
    let fy = innerHeight / 3; const key = (e) => { if (e.key === 'Escape') close(); if (+st.focus && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) { e.preventDefault(); const lh = st.size * st.lh; sc.scrollBy({ top: e.key === 'ArrowDown' ? lh : -lh }); moveFocus(fy); } };
    const close = () => { RA.stop(true); document.removeEventListener('keydown', key, true); ov.remove(); };
    ov.querySelector('[data-x]').onclick = close;
    ov.querySelector('[data-play]').onclick = (e) => { if (RA.on) { RA.stop(true); e.target.textContent = '▶ Read aloud'; } else { RA.start(txt, false); e.target.textContent = '■ Stop'; } };
    document.addEventListener('keydown', key, true);
    document.body.appendChild(ov); apply(); moveFocus(fy); ov.querySelector('[data-x]').focus();
  };

  /* ---------- registrations (Plus menu and command palette) ---------- */
  DP.cat('proof', 'Proofing and language', 'check');
  DP.feature('proof', 'Spelling and grammar…', 'check', () => SP.pane());
  DP.feature('proof', 'Proofing options…', 'settings', () => SP.options());
  DP.feature('proof', 'Custom dictionary…', 'book', () => SP.dictUI());
  DP.feature('proof', 'Thesaurus and definition…', 'book', () => TH.pane());
  DP.feature('proof', 'AutoCorrect options…', 'edit', () => AC.dialog());
  DP.feature('proof', 'Translate…', 'globe', () => TR.pane());
  DP.feature('proof', 'Check accessibility', 'eye', () => A11Y.pane());
  DP.feature('proof', 'Dictate', 'mic', () => DIC.toggle());
  DP.feature('proof', 'Read aloud', 'volume', () => (RA.on ? RA.stop() : RA.start()));
  DP.feature('proof', 'Immersive Reader', 'book', () => IR.open());
  DP.feature('proof', 'Assistant (on-device AI)…', 'sparkles', () => AI.pane());
  DP.feature('proof', 'Hide spelling and grammar marks in this document', 'eye-off', () => { DP.patch({ noProof: !DP.meta('noProof') }); SP.paint(); });
})();
