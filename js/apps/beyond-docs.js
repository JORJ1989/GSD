/* Beyond Word: 15 Docs features Microsoft Word does not have, as a "Beyond Word" ribbon tab and palette commands.
   1 Readability  2 Passive and weasel words  3 Long sentences  4 Repeated words  5 Reading and speaking time
   6 Clean paste  7 Smart typography  8 Link check  9 Acronym glossary  10 Action items  11 Heading case
   12 Consistency check  13 Redact personal data  14 TL;DR summary  15 Focus mode
   Works on the editor's HTML (.doc-editor) and tells it to save with an input event. Load after ribbon-all.js. */
(function () {
  'use strict';
  const RB = K.ribbon, gx = K.gx;
  if (!RB || !RB.defs.docs) { console.warn('beyond-docs: ribbon missing'); return; }
  const { grp, L, m } = RB.api, U = K.util, esc = U.esc, q = RB.api.q;
  const toast = (t, o) => (gx ? gx.toast(t, o) : K.ui.toast(t, o));
  const dlg = (title, html, buttons) => (gx ? gx.dlg(title, html, buttons || [{ label: 'Close', primary: true }], { wide: true }) : toast(title));
  const ed = () => q('.view-docs .doc-editor');
  const fire = () => { const e = ed(); if (e) e.dispatchEvent(new Event('input', { bubbles: true })); };
  const text = () => { const e = ed(); return e ? e.innerText.replace(/ /g, ' ') : ''; };
  const need = (fn) => () => { if (!ed()) return toast('Open a document first'); if (!text().trim() && fn.needsText !== false) return toast('This document is empty'); try { fn(); } catch (e) { console.warn('beyond-docs', e); toast('That did not work: ' + e.message, { error: true }); } };
  const words = (t) => (t.match(/[\p{L}\p{N}'’-]+/gu) || []);
  const sentences = (t) => t.replace(/\s+/g, ' ').split(/(?<=[.!?])\s+(?=[A-Z0-9“"(])/).map((x) => x.trim()).filter((x) => x.length > 1);
  const syl = (w) => { w = w.toLowerCase().replace(/[^a-z]/g, ''); if (w.length <= 3) return w ? 1 : 0; w = w.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, '').replace(/^y/, ''); return Math.max(1, (w.match(/[aeiouy]{1,2}/g) || []).length); };
  const STOP = new Set('the a an and or but of to in on at for with by from as is are was were be been it its this that these those i you he she we they not no do does did have has had will would can could should may might so if then than there their them his her our your my me us which who what when where how also just very more most such into over under about up out'.split(' '));

  /* shared: wrap matches of a regex inside text nodes in <mark data-bx> */
  const markText = (rx, cls) => {
    const root = ed(); if (!root) return 0; let n = 0;
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, { acceptNode: (t) => (t.parentElement && t.parentElement.closest('mark[data-bx]') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT) });
    const nodes = []; while (w.nextNode()) nodes.push(w.currentNode);
    nodes.forEach((t) => {
      const v = t.nodeValue; rx.lastIndex = 0; let m1, last = 0, frag = null;
      while ((m1 = rx.exec(v))) { if (!m1[0]) { rx.lastIndex++; continue; } frag = frag || document.createDocumentFragment(); frag.appendChild(document.createTextNode(v.slice(last, m1.index))); const mk = document.createElement('mark'); mk.setAttribute('data-bx', cls); mk.style.background = cls === 'bad' ? '#fecaca' : cls === 'warn' ? '#fde68a' : '#bfdbfe'; mk.textContent = m1[0]; frag.appendChild(mk); last = m1.index + m1[0].length; n++; }
      if (frag) { frag.appendChild(document.createTextNode(v.slice(last))); t.parentNode.replaceChild(frag, t); }
    });
    if (n) fire(); return n;
  };
  const clearMarks = () => { const root = ed(); if (!root) return; const ms = root.querySelectorAll('mark[data-bx]'); ms.forEach((mk) => mk.replaceWith(document.createTextNode(mk.textContent))); root.normalize(); if (ms.length) fire(); toast(ms.length ? ms.length + ' highlight' + (ms.length === 1 ? '' : 's') + ' cleared' : 'No highlights to clear', { ms: 1500 }); };

  /* 1 readability */
  const readability = need(() => {
    const t = text(), W = words(t), S = sentences(t), sy = W.reduce((a, w) => a + syl(w), 0);
    if (W.length < 30) return toast('Write at least 30 words first');
    const fre = 206.835 - 1.015 * (W.length / S.length) - 84.6 * (sy / W.length), fk = 0.39 * (W.length / S.length) + 11.8 * (sy / W.length) - 15.59;
    const band = fre >= 70 ? 'Easy to read' : fre >= 50 ? 'Fairly easy' : fre >= 30 ? 'Difficult' : 'Very difficult';
    const longW = W.filter((w) => syl(w) >= 4).length;
    dlg('Readability', '<p style="font-size:22px"><b>' + Math.round(fre) + '</b> reading ease <span class="gx-muted">(' + band + ')</span></p><p>Grade level about <b>' + Math.max(1, Math.round(fk)) + '</b>. ' + W.length + ' words, ' + S.length + ' sentences, average ' + (W.length / S.length).toFixed(1) + ' words per sentence, ' + Math.round((longW / W.length) * 100) + '% long words (4+ syllables).</p><p class="gx-muted">Scores follow the Flesch formulas for English with a rough syllable count, so treat them as a guide.</p>');
  });

  /* 2 passive + weasel */
  const WEASEL = ['very', 'really', 'quite', 'basically', 'actually', 'literally', 'simply', 'just', 'somewhat', 'fairly', 'perhaps', 'maybe', 'arguably', 'various', 'several', 'many', 'some', 'a number of', 'in order to', 'it is important to note that', 'needless to say', 'at the end of the day', 'utilize', 'leverage', 'synergy'];
  const passive = need(() => {
    const p = markText(/\b(?:am|is|are|was|were|be|been|being)\s+(?:\w+ly\s+)?\w+(?:ed|en)\b/gi, 'warn'), w = markText(new RegExp('\\b(?:' + WEASEL.join('|') + ')\\b', 'gi'), 'bad');
    toast(p + w ? p + ' possible passive phrases (yellow) and ' + w + ' filler or vague words (red). Use Clear highlights when done.' : 'No passive phrases or filler words found', { ms: 5000 });
  });

  /* 3 long sentences */
  const longSent = need(() => {
    const S = sentences(text()).filter((s) => words(s).length > 30);
    dlg('Long sentences', S.length ? '<p>' + S.length + ' sentence' + (S.length === 1 ? '' : 's') + ' over 30 words. Consider splitting these.</p><ol>' + S.slice(0, 30).map((s) => '<li><b>' + words(s).length + ' words:</b> ' + esc(s.slice(0, 220)) + (s.length > 220 ? '…' : '') + '</li>').join('') + '</ol>' : '<p>No sentence is longer than 30 words.</p>');
  });

  /* 4 repeated words */
  const repeated = need(() => {
    const W = words(text()).map((w) => w.toLowerCase().replace(/^['’-]+|['’-]+$/g, '')).filter((w) => w.length > 3 && !STOP.has(w)), cnt = {};
    W.forEach((w) => { cnt[w] = (cnt[w] || 0) + 1; });
    const top = Object.entries(cnt).filter((x) => x[1] > 2).sort((a, b) => b[1] - a[1]).slice(0, 15);
    const pairs = {}; const all = words(text()).map((w) => w.toLowerCase()); for (let i = 0; i < all.length - 1; i++) if (all[i] === all[i + 1] && /[a-z]/.test(all[i])) pairs[all[i]] = (pairs[all[i]] || 0) + 1;
    dlg('Repeated words', (top.length && gx ? gx.table(['Word', 'Times used'], top.map((x) => [esc(x[0]), x[1]])) : '<p>No word is used more than twice.</p>') + (Object.keys(pairs).length ? '<p><b>Doubled by accident:</b> ' + Object.keys(pairs).map((p) => esc(p + ' ' + p)).join(', ') + '</p>' : ''));
  });

  /* 5 reading and speaking time */
  const timing = need(() => { const n = words(text()).length; dlg('Reading and speaking time', '<p>' + n + ' words</p><ul><li>Silent reading: about <b>' + Math.max(1, Math.round(n / 238)) + ' min</b></li><li>Reading aloud: about <b>' + Math.max(1, Math.round(n / 150)) + ' min</b></li><li>Slow presentation pace: about <b>' + Math.max(1, Math.round(n / 110)) + ' min</b></li></ul>'); });

  /* 6 clean paste */
  const cleanPaste = need(() => {
    const e = ed(); let n = 0;
    e.querySelectorAll('[style]').forEach((x) => { const st = x.getAttribute('style'), keep = (st.match(/(?:^|;)\s*(text-align|margin-left|text-indent)\s*:[^;]+/g) || []).join(';'); if (keep !== st) { if (keep) x.setAttribute('style', keep.replace(/^;/, '')); else x.removeAttribute('style'); n++; } });
    e.querySelectorAll('font,o\\:p,span:not([style]):not([class]):not([data-bx])').forEach((x) => { if (x.tagName === 'SPAN' || x.tagName === 'FONT') { x.replaceWith(...x.childNodes); n++; } else { x.remove(); n++; } });
    e.querySelectorAll('p,div').forEach((x) => { if (!x.textContent.trim() && !x.querySelector('img,table,hr,br+*,svg')) { x.remove(); n++; } });
    e.querySelectorAll('[class^="Mso"],[class*=" Mso"]').forEach((x) => { x.removeAttribute('class'); n++; });
    if (n) fire(); toast(n ? 'Cleaned ' + n + ' leftovers: fonts, colours, empty paragraphs and Office classes' : 'Nothing to clean up');
  });

  /* 7 smart typography */
  const typo = need(() => {
    const root = ed(); let n = 0; const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), nodes = []; while (w.nextNode()) nodes.push(w.currentNode);
    nodes.forEach((t) => { if (t.parentElement.closest('pre,code')) return; const v = t.nodeValue; const x = v.replace(/\.\.\./g, '…').replace(/\s--\s/g, ' — ').replace(/(^|[\s(\[{—–])"/g, '$1“').replace(/"/g, '”').replace(/(^|[\s(\[{—–])'/g, '$1‘').replace(/'/g, '’').replace(/(\d)-(\d)/g, '$1–$2').replace(/ {2,}/g, ' '); if (x !== v) { t.nodeValue = x; n++; } });
    if (n) fire(); toast(n ? 'Fixed quotes, dashes, ellipses and double spaces in ' + n + ' places' : 'Typography already tidy');
  });

  /* 8 links */
  const links = need(() => {
    const as = Array.from(ed().querySelectorAll('a[href]')), seen = {}, rows = as.map((a) => { const h = a.getAttribute('href').trim(), bad = !/^(https?:\/\/[^\s/]+\.[^\s/]+|mailto:[^@\s]+@[^@\s]+|#.+|tel:\+?[\d\s-]+)/i.test(h) ? 'Malformed' : /^http:\/\//i.test(h) ? 'Not secure (http)' : seen[h] ? 'Repeated' : ''; seen[h] = 1; return [esc((a.textContent || '').slice(0, 50) || '(no text)'), '<code>' + esc(h.slice(0, 80)) + '</code>', bad || 'OK']; });
    dlg('Links', rows.length ? '<p>' + rows.length + ' links, ' + rows.filter((r) => r[2] !== 'OK').length + ' to review. This checks the address format only; GSD works offline and cannot test that a page loads.</p>' + (gx ? gx.table(['Text', 'Address', 'Check'], rows) : '') : '<p>This document has no links.</p>');
  });

  /* 9 glossary */
  const glossary = need(() => {
    const t = text(), found = {};
    (t.match(/\b[A-Z][A-Z0-9]{1,7}\b/g) || []).forEach((a) => { found[a] = (found[a] || 0) + 1; });
    const defined = new Set(); (t.match(/\(([A-Z][A-Z0-9]{1,7})\)/g) || []).forEach((x) => defined.add(x.slice(1, -1)));
    const list = Object.keys(found).filter((a) => !/^(I|A|OK|AM|PM|US|UK|EU|PDF|HTML|URL|TODO|FIXME|NOTE|FAQ)$/.test(a) && !/^\d+$/.test(a)).sort();
    if (!list.length) return toast('No acronyms found');
    dlg('Acronyms', '<p>' + list.length + ' acronyms. <b>Not spelled out</b> anywhere in brackets: ' + (list.filter((a) => !defined.has(a)).map((a) => esc(a) + ' (' + found[a] + '×)').join(', ') || 'none') + '.</p>', [{ label: 'Add glossary at the end', run: () => { ed().insertAdjacentHTML('beforeend', '<h2>Glossary</h2><ul>' + list.map((a) => '<li><b>' + esc(a) + '</b>: </li>').join('') + '</ul>'); fire(); } }, { label: 'Close', primary: true }]);
  });

  /* 10 action items */
  const actions = need(() => {
    const lines = text().split(/\n+/).flatMap((x) => x.split(/(?<=[.!?])\s+(?=\S)/)).map((x) => x.trim()).filter(Boolean), hits = lines.filter((l) => /(^|\s)(TODO|ACTION|FOLLOW[- ]?UP)\b|^\[ \]|^- \[ \]|@\w+.*\b(will|to)\b|\bby (monday|tuesday|wednesday|thursday|friday|saturday|sunday|\d{4}-\d{2}-\d{2}|end of (day|week|month))\b/i.test(l) && l.length < 240);
    if (!hits.length) return toast('No action items found. Look for TODO, ACTION, @name will…, or “by Friday”.');
    dlg('Action items', '<ul>' + hits.map((h) => '<li>' + esc(h) + '</li>').join('') + '</ul>', [{ label: 'Add as checklist at the end', run: () => { ed().insertAdjacentHTML('beforeend', '<h2>Action items</h2><ul>' + hits.map((h) => '<li>☐ ' + esc(h) + '</li>').join('') + '</ul>'); fire(); } }, { label: 'Close', primary: true }]);
  });

  /* 11 heading case */
  const headingCase = (mode) => need(() => {
    const hs = Array.from(ed().querySelectorAll('h1,h2,h3,h4')); if (!hs.length) return toast('No headings found');
    const small = new Set('a an the and or but for nor of in on at to by up as is'.split(' '));
    let n = 0; hs.forEach((h) => { if (h.children.length) return; const v = h.textContent, x = mode === 'sentence' ? v.charAt(0).toUpperCase() + v.slice(1).toLowerCase().replace(/\b(i|[A-Z]{2,})\b/g, (a) => a.toUpperCase()) : v.toLowerCase().replace(/\b(\p{L})(\p{L}*)/gu, (mm, a, b, off) => (off > 0 && small.has(mm) ? mm : a.toUpperCase() + b)).replace(/^./, (c) => c.toUpperCase()); if (x !== v) { h.textContent = x; n++; } });
    if (n) fire(); toast(n ? n + ' heading' + (n === 1 ? '' : 's') + ' changed to ' + mode + ' case' : 'Headings already in ' + mode + ' case');
  });

  /* 12 consistency */
  const consistency = need(() => {
    const t = text(), out = [];
    const pairs = [['color', 'colour'], ['center', 'centre'], ['organize', 'organise'], ['analyze', 'analyse'], ['license', 'licence'], ['favorite', 'favourite'], ['program', 'programme'], ['catalog', 'catalogue'], ['behavior', 'behaviour'], ['realize', 'realise'], ['defense', 'defence'], ['gray', 'grey']];
    const us = pairs.filter(([a]) => new RegExp('\\b' + a, 'i').test(t)).map((p) => p[0]), uk = pairs.filter(([, b]) => new RegExp('\\b' + b, 'i').test(t)).map((p) => p[1]);
    if (us.length && uk.length) out.push('Mixed US and UK spelling: ' + us.join(', ') + ' (US) alongside ' + uk.join(', ') + ' (UK)');
    const th = (t.match(/\b\d{1,3}(?:,\d{3})+\b/g) || []).length, plain = (t.match(/\b\d{4,}\b/g) || []).filter((x) => !/^(19|20)\d\d$/.test(x)).length; if (th && plain) out.push('Large numbers are written both with commas (' + th + ') and without (' + plain + ')');
    const dFmts = { 'month name': /\b\d{1,2} (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]* \d{4}\b|\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]* \d{1,2},? \d{4}\b/g, 'slashes': /\b\d{1,2}\/\d{1,2}\/\d{2,4}\b/g, 'ISO': /\b\d{4}-\d{2}-\d{2}\b/g }, used = Object.keys(dFmts).filter((k) => (t.match(dFmts[k]) || []).length); if (used.length > 1) out.push('Dates appear in several styles: ' + used.join(', '));
    const hy = new Set((t.match(/\b\w+-\w+\b/g) || []).map((x) => x.toLowerCase())); hy.forEach((h) => { const j = h.replace('-', ''); if (new RegExp('\\b' + j + '\\b', 'i').test(t)) out.push('“' + h + '” is also written as “' + j + '”'); });
    const caps = {}; (t.match(/\b[A-Za-z]{4,}\b/g) || []).forEach((w) => { const k = w.toLowerCase(); (caps[k] = caps[k] || new Set()).add(w); }); Object.keys(caps).forEach((k) => { const v = [...caps[k]].filter((x) => x !== x.toUpperCase()); if (v.length > 1 && v.some((x) => x[0] !== x[0].toUpperCase()) && v.some((x) => x[0] === x[0].toUpperCase() && x.slice(1) !== x.slice(1).toLowerCase())) out.push('Inconsistent capitals: ' + v.join(', ')); });
    dlg('Consistency check', out.length ? '<ul>' + out.slice(0, 40).map((x) => '<li>' + esc(x) + '</li>').join('') + '</ul>' : '<p>No inconsistencies found in spelling, numbers, dates or hyphenation.</p>');
  });

  /* 13 redact */
  const redact = need(() => {
    const root = ed(), w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), nodes = []; while (w.nextNode()) nodes.push(w.currentNode); let n = 0;
    nodes.forEach((t) => { const v = t.nodeValue, x = v.replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, () => { n++; return '█████'; }).replace(/\b(?:\d[ -]?){13,16}\b/g, () => { n++; return '█████'; }).replace(/\b\d{3}-\d{2}-\d{4}\b/g, () => { n++; return '█████'; }).replace(/(?:\+?\d{1,2}[ .-]?)?\(?\d{3}\)?[ .-]\d{3}[ .-]\d{4}\b/g, () => { n++; return '█████'; }); if (x !== v) t.nodeValue = x; });
    if (n) fire(); toast(n ? n + ' emails, phone, card or ID numbers blacked out. Use Undo to restore.' : 'No emails, phone, card or ID numbers found');
  });

  /* 14 TL;DR */
  const tldr = need(() => {
    const t = text(), S = sentences(t); if (S.length < 6) return toast('The document needs at least 6 sentences');
    const f = {}; words(t).forEach((w) => { w = w.toLowerCase(); if (!STOP.has(w) && w.length > 3) f[w] = (f[w] || 0) + 1; });
    const sc = S.map((s, i) => { const ws = words(s).filter((w) => !STOP.has(w.toLowerCase())); const base = ws.reduce((a, w) => a + (f[w.toLowerCase()] || 0), 0) / Math.max(8, ws.length); return [i, base * (i < 3 ? 1.3 : 1) * (words(s).length > 40 ? 0.5 : 1)]; });
    const pick = sc.sort((a, b) => b[1] - a[1]).slice(0, 3).map((x) => x[0]).sort((a, b) => a - b).map((i) => S[i]);
    dlg('TL;DR', '<p class="gx-muted">The three most representative sentences, in document order. This picks sentences you wrote; it does not rewrite them.</p><blockquote>' + pick.map(esc).join(' ') + '</blockquote>', [{ label: 'Insert at the top', run: () => { ed().insertAdjacentHTML('afterbegin', '<blockquote><b>TL;DR:</b> ' + pick.map(esc).join(' ') + '</blockquote>'); fire(); } }, { label: 'Close', primary: true }]);
  });

  /* 15 focus */
  const focus = () => {
    const on = document.documentElement.classList.toggle('bx-focus'), id = 'bx-focus-css';
    if (!document.getElementById(id)) { const s = document.createElement('style'); s.id = id; s.textContent = '.bx-focus .view-docs .doc-editor>*{opacity:.35;transition:opacity .15s}.bx-focus .view-docs .doc-editor>*:focus-within,.bx-focus .view-docs .doc-editor>*.bx-cur{opacity:1}'; document.head.appendChild(s); }
    if (!focus.wired) { focus.wired = true; document.addEventListener('selectionchange', () => { if (!document.documentElement.classList.contains('bx-focus')) return; const e = ed(); if (!e) return; e.querySelectorAll('.bx-cur').forEach((x) => x.classList.remove('bx-cur')); const sel = getSelection(); let n = sel && sel.anchorNode; while (n && n.parentNode !== e) n = n.parentNode; if (n && n.nodeType === 1) n.classList.add('bx-cur'); }); }
    toast(on ? 'Focus mode on: the paragraph you are in stays bright' : 'Focus mode off', { ms: 1800 });
  };

  const ITEMS = [['Readability', readability], ['Passive and filler words', passive], ['Clear highlights', clearMarks], ['Long sentences', longSent], ['Repeated words', repeated], ['Reading and speaking time', timing], ['Clean pasted text', cleanPaste], ['Smart typography', typo], ['Check links', links], ['Acronym glossary', glossary], ['Find action items', actions], ['Headings to sentence case', headingCase('sentence')], ['Headings to Title Case', headingCase('title')], ['Consistency check', consistency], ['Redact personal data', redact], ['TL;DR summary', tldr], ['Toggle focus mode', focus]];
  RB.defs.docs.tabs.push({
    id: 'beyond', label: 'Beyond Word', groups: () => [
      grp('Writing quality', L('Readability', 'Aa', readability, { title: 'Reading ease, grade level and sentence length' }), L('Passive & filler', '✎', passive, { title: 'Highlight passive phrases and vague filler words' }), L('Long sentences', '—', longSent, { title: 'List sentences over 30 words' }), L('Repeated words', '⟳', repeated, { title: 'Overused and accidentally doubled words' }), L('Clear marks', '✕', clearMarks, { title: 'Remove the highlights added by these checks' })),
      grp('Tidy', L('Clean paste', '✦', cleanPaste, { title: 'Strip stray fonts, colours and empty paragraphs' }), L('Smart typography', '“”', typo, { title: 'Curly quotes, proper dashes and ellipses' }), m('Heading case', 'Hh', () => [{ label: 'Sentence case', run: headingCase('sentence') }, { label: 'Title Case', run: headingCase('title') }], { lg: true, ico: 'Hh' })),
      grp('Check', L('Consistency', '≈', consistency, { title: 'Mixed spellings, number and date styles' }), L('Links', '🔗', links, { title: 'Check link addresses' }), L('Acronyms', 'AB', glossary, { title: 'List acronyms and add a glossary' })),
      grp('Extract', L('Action items', '☐', actions, { title: 'Find to-dos and commitments' }), L('TL;DR', '≡', tldr, { title: 'Pick the most representative sentences' }), L('Time to read', '⏱', timing, { title: 'Reading and speaking time' })),
      grp('Protect and focus', L('Redact', '▮', redact, { title: 'Black out emails, phone, card and ID numbers' }), L('Focus mode', '◎', focus, { title: 'Dim every paragraph except the one you are in' }))
    ]
  });
  ITEMS.forEach(([title, run]) => { try { if (gx) gx.cmd({ title: 'Docs: ' + title, icon: 'edit', group: 'Docs', run }); } catch (e) { /* ignore */ } });
  K.beyondDocs = { readability, passive, clearMarks, longSent, repeated, timing, cleanPaste, typo, links, glossary, actions, headingCase, consistency, redact, tldr, focus, markText };
})();
