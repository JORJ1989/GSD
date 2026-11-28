/* Beyond PowerPoint: 15 Slides features Microsoft PowerPoint does not have, as a "Beyond PowerPoint" ribbon tab and palette commands.
   1 Deck audit  2 Pacing planner  3 Speaker script  4 Auto agenda  5 Split crowded slides  6 Notes starters
   7 Closing takeaways  8 Appendix to end  9 Contrast check  10 Deck from outline  11 Find and replace across the deck
   12 Snapshot and compare  13 Copy as handout  14 Title style fixer  15 Jargon and repeat finder
   Works on the deck's data through K.db (slides have layout, title, body, body2, notes). Load after ribbon-all.js. */
(function () {
  'use strict';
  const RB = K.ribbon, gx = K.gx;
  if (!RB || !RB.defs.slides) { console.warn('beyond-slides: ribbon missing'); return; }
  const { grp, L, m } = RB.api, U = K.util, esc = U.esc;
  const toast = (t, o) => (gx ? gx.toast(t, o) : K.ui.toast(t, o));
  const dlg = (title, html, buttons, o) => (gx ? gx.dlg(title, html, buttons || [{ label: 'Close', primary: true }], Object.assign({ wide: true }, o)) : toast(title));
  const id = () => K.shell.route && K.shell.route.id;
  const deck = () => K.db.get('decks', id());
  const uid = () => (U.uid ? U.uid() : Math.random().toString(36).slice(2));
  const save = (slides, label, extra) => { K.db.update('decks', id(), Object.assign({ slides }, extra || {}), { silent: true, label }); K.shell.render(); };
  const guard = (fn) => () => { const d = deck(); if (!d || !d.slides) return toast('Open a deck first'); try { fn(d, d.slides); } catch (e) { console.warn('beyond-slides', e); toast('That did not work: ' + e.message, { error: true }); } };
  const words = (t) => (String(t || '').match(/[\p{L}\p{N}'’-]+/gu) || []);
  const bullets = (b) => String(b || '').split('\n').map((x) => x.replace(/^\s*(?:[-*•]|\d+[.)])\s+/, '').trim()).filter(Boolean);
  const wc = (s) => words(s.title).length + words(s.body).length + words(s.body2).length;
  const mk = (o) => Object.assign({ id: uid(), layout: 'content', title: '', body: '', body2: '', notes: '' }, o);
  const ttl = (s, i) => (s.title && s.title.trim()) || 'Slide ' + (i + 1);

  /* 1 audit */
  const audit = guard((d, S) => {
    const rows = [], seen = {};
    S.forEach((s, i) => {
      const iss = [], n = wc(s), b = bullets(s.body).length;
      if (!s.title.trim()) iss.push('No title'); else if (words(s.title).length > 12) iss.push('Title is ' + words(s.title).length + ' words');
      if (n > 70) iss.push(n + ' words on the slide'); if (b > 7) iss.push(b + ' bullets');
      if (!(s.notes || '').trim() && s.layout !== 'title') iss.push('No speaker notes');
      if (s.title.trim() && seen[s.title.trim().toLowerCase()] != null) iss.push('Same title as slide ' + (seen[s.title.trim().toLowerCase()] + 1)); seen[s.title.trim().toLowerCase()] = i;
      if (!s.title.trim() && !s.body.trim() && !s.body2.trim()) iss.push('Empty slide');
      if (iss.length) rows.push([i + 1, esc(ttl(s, i)), esc(iss.join('; '))]);
    });
    dlg('Deck audit', '<p>' + S.length + ' slides, ' + rows.length + ' with something to look at.</p>' + (rows.length && gx ? gx.table(['#', 'Slide', 'Issues'], rows) : '<p>Every slide has a title, a sensible amount of text, and notes.</p>'));
  });

  /* 2 pacing */
  const pacing = guard((d, S) => {
    const perWord = 1 / 130, weights = S.map((s) => Math.max(0.3, (words(s.notes).length || wc(s) * 1.5) * perWord + 0.2)), tot = weights.reduce((a, b) => a + b, 0), target = d.minutes || Math.round(tot);
    const body = U.h('<div><p>Talk length (minutes): <input type="number" min="1" max="600" value="' + target + '" data-m style="width:70px"></p><div data-t></div></div>');
    const draw = () => { const m1 = +body.querySelector('[data-m]').value || target; body.querySelector('[data-t]').innerHTML = '<p class="gx-muted">Time is shared by how much you wrote in the notes (or on the slide when notes are empty).</p>' + (gx ? gx.table(['#', 'Slide', 'Minutes', 'Starts at'], (() => { let t = 0; return S.map((s, i) => { const mi = (weights[i] / tot) * m1, row = [i + 1, esc(ttl(s, i)), mi.toFixed(1), Math.floor(t) + ':' + String(Math.round((t % 1) * 60)).padStart(2, '0')]; t += mi; return row; }); })()) : ''); };
    body.querySelector('[data-m]').oninput = draw; draw();
    dlg('Pacing planner', body, [{ label: 'Save length to deck', run: () => { K.db.update('decks', id(), { minutes: +body.querySelector('[data-m]').value || 0 }, { silent: true, label: 'Talk length' }); toast('Talk length saved'); } }, { label: 'Close', primary: true }]);
  });

  /* 3 script */
  const script = guard((d, S) => {
    const t = S.map((s, i) => '[' + (i + 1) + '] ' + ttl(s, i) + '\n' + ((s.notes || '').trim() || '(no notes)') ).join('\n\n');
    dlg('Speaker script', '<pre style="white-space:pre-wrap;max-height:50vh;overflow:auto">' + esc(t) + '</pre>', [{ label: 'Copy script', run: () => { if (gx) gx.copy(t); return false; }, keep: true }, { label: 'Close', primary: true }]);
  });

  /* 4 agenda */
  const agenda = guard((d, S) => {
    const items = S.map((s, i) => [s, i]).filter(([s, i]) => i > 0 && s.layout !== 'title' && s.title.trim()).map(([s]) => s.title.trim());
    if (items.length < 2) return toast('Add some titled slides first');
    const at = S.length && S[0].layout === 'title' ? 1 : 0, a = mk({ layout: 'content', title: 'Agenda', body: items.slice(0, 10).map((x, i) => (i + 1) + '. ' + x).join('\n') });
    save(S.slice(0, at).concat(a, S.slice(at)), 'Add agenda'); toast('Agenda slide added with ' + Math.min(10, items.length) + ' items');
  });

  /* 5 split crowded */
  const splitCrowded = guard((d, S) => {
    const MAX = 6; let n = 0, out = [];
    S.forEach((s) => { const b = bullets(s.body); if (b.length <= MAX || s.layout === 'title') { out.push(s); return; } const keep = String(s.body).split('\n').filter((l) => l.trim()); out.push(Object.assign({}, s, { body: keep.slice(0, MAX).join('\n') })); for (let i = MAX; i < keep.length; i += MAX) { out.push(mk({ layout: s.layout, title: s.title + ' (cont.)', body: keep.slice(i, i + MAX).join('\n') })); n++; } });
    if (n) save(out, 'Split crowded slides'); toast(n ? n + ' continuation slide' + (n === 1 ? '' : 's') + ' added (max ' + MAX + ' bullets each)' : 'No slide has more than ' + MAX + ' bullets');
  });

  /* 6 notes starters */
  const notesStart = guard((d, S) => {
    let n = 0; const out = S.map((s) => { if ((s.notes || '').trim() || s.layout === 'title' || (!s.title.trim() && !s.body.trim())) return s; n++; const b = bullets(s.body); return Object.assign({}, s, { notes: 'Say: ' + (s.title || 'this slide') + '.' + (b.length ? '\n' + b.slice(0, 5).map((x) => '- Explain: ' + x).join('\n') : '') + '\nTransition: ' }); });
    if (n) save(out, 'Notes starters'); toast(n ? 'Notes outline added to ' + n + ' slide' + (n === 1 ? '' : 's') + ' that had none' : 'Every slide already has notes');
  });

  /* 7 takeaways */
  const takeaways = guard((d, S) => {
    const t = S.filter((s, i) => i > 0 && s.layout !== 'title' && s.title.trim() && !/^(agenda|questions|thank|key takeaways|appendix)/i.test(s.title.trim())).map((s) => s.title.trim()).slice(0, 6);
    if (t.length < 2) return toast('Add some titled slides first');
    save(S.concat(mk({ title: 'Key takeaways', body: t.join('\n') }), mk({ layout: 'title', title: 'Questions?', body: '' })), 'Closing slides'); toast('Added Key takeaways and Questions slides');
  });

  /* 8 appendix */
  const appendix = guard((d, S) => {
    const i = S.findIndex((s) => /^appendix\b/i.test(s.title.trim())); const rest = S.filter((s) => /^(appendix|backup|reference)/i.test(s.title.trim()));
    if (!rest.length) return toast('No slides titled Appendix, Backup or Reference');
    const main = S.filter((s) => !rest.includes(s));
    if (main.every((s, k) => S[k] === s)) return toast('Those slides are already at the end');
    save(main.concat(rest), 'Move appendix to end'); toast(rest.length + ' slide' + (rest.length === 1 ? '' : 's') + ' moved to the end' + (i < 0 ? '' : ''));
  });

  /* 9 contrast */
  const lum = (h) => { const m1 = /^#?([\da-f]{2})([\da-f]{2})([\da-f]{2})$/i.exec(h || ''); if (!m1) return null; const c = [1, 2, 3].map((i) => { const v = parseInt(m1[i], 16) / 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
  const ratio = (a, b) => { const x = lum(a), y = lum(b); if (x == null || y == null) return null; return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  const THEME = { light: ['#ffffff', '#16181d'], dark: ['#16181d', '#ffffff'], accent: ['#2f5bea', '#ffffff'], paper: ['#f4ecd8', '#3b2f1e'] };
  const contrast = guard((d) => {
    const [bg, fg] = THEME[d.theme] || THEME.light, acc = d.accent || '#2f5bea', r1 = ratio(bg, fg), r2 = ratio(bg, acc), row = (n, r, need) => '<tr><td>' + n + '</td><td>' + (r ? r.toFixed(1) + ' : 1' : 'unknown') + '</td><td>' + (r == null ? '' : r >= need ? 'Pass' : 'Fail (needs ' + need + ')') + '</td></tr>';
    dlg('Contrast check', '<p>WCAG contrast ratios for the “' + esc(d.theme || 'light') + '” theme.</p><table class="gx-tbl"><thead><tr><th>Pair</th><th>Ratio</th><th>Result</th></tr></thead><tbody>' + row('Text on background', r1, 4.5) + row('Accent (titles, links) on background', r2, 3) + '</tbody></table><p class="gx-muted">Slides with their own background colour are not checked.</p>');
  });

  /* 10 from outline */
  const fromOutline = guard((d, S) => {
    const ta = U.h('<textarea rows="12" style="width:100%" placeholder="# Deck title&#10;## First slide&#10;- point&#10;- point&#10;## Second slide&#10;- point"></textarea>');
    dlg('Add slides from an outline', U.h('<div><p class="gx-muted">A line starting with # or ## begins a slide. Lines starting with - or * become bullets; plain text after a title becomes notes if it starts with “Notes:”.</p></div>'), [{ label: 'Cancel' }, { label: 'Add slides', primary: true, run: () => { const out = []; let cur = null; ta.value.split('\n').forEach((l) => { let m1; if ((m1 = /^(#{1,2})\s+(.+)/.exec(l))) { cur = mk({ layout: m1[1] === '#' ? 'title' : 'content', title: m1[2].trim() }); out.push(cur); } else if (cur && (m1 = /^\s*(?:[-*]|\d+\.)\s+(.+)/.exec(l))) cur.body += (cur.body ? '\n' : '') + m1[1]; else if (cur && (m1 = /^Notes:\s*(.*)/i.exec(l))) cur.notes += (cur.notes ? '\n' : '') + m1[1]; }); if (!out.length) { toast('Start each slide with # or ##', { error: true }); return false; } save(S.concat(out), 'Slides from outline'); toast(out.length + ' slides added'); } }]).body.firstChild.appendChild(ta);
  });

  /* 11 find and replace */
  const findReplace = guard((d, S) => {
    const body = U.h('<div class="gx-form"><label>Find <input data-f></label><label>Replace with <input data-r></label><label><input type="checkbox" data-c> Match case</label><label><input type="checkbox" data-n checked> Include speaker notes</label><p data-out class="gx-muted"></p></div>');
    const fl = ['title', 'body', 'body2'], run = (apply) => { const f = body.querySelector('[data-f]').value; if (!f) return 0; const flags = body.querySelector('[data-c]').checked ? 'g' : 'gi', rx = new RegExp(f.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), flags), r = body.querySelector('[data-r]').value, f2 = body.querySelector('[data-n]').checked ? fl.concat('notes') : fl; let n = 0; const out = S.map((s) => { const c = Object.assign({}, s); f2.forEach((k) => { const v = String(c[k] || ''); const hits = (v.match(rx) || []).length; if (hits) { n += hits; if (apply) c[k] = v.replace(rx, () => r); } }); return c; }); if (apply && n) save(out, 'Find and replace'); return n; };
    body.querySelector('[data-f]').oninput = () => { const n = run(false); body.querySelector('[data-out]').textContent = n + ' match' + (n === 1 ? '' : 'es') + ' in this deck'; };
    dlg('Find and replace in the deck', body, [{ label: 'Cancel' }, { label: 'Replace all', primary: true, run: () => { const n = run(true); toast(n ? n + ' replaced' : 'No matches'); } }]);
  });

  /* 12 snapshot */
  const SNAP = () => 'gsd.beyond.deck.' + id();
  const snap = guard((d, S) => { try { localStorage.setItem(SNAP(), JSON.stringify({ t: Date.now(), slides: S })); toast('Snapshot saved (' + S.length + ' slides)'); } catch (e) { toast('Could not save the snapshot: storage is full', { error: true }); } });
  const compare = guard((d, S) => {
    let o; try { o = JSON.parse(localStorage.getItem(SNAP())); } catch (e) { /* ignore */ }
    if (!o) return toast('Take a snapshot first');
    const before = {}; o.slides.forEach((s) => { before[s.id] = s; }); const now = {}; S.forEach((s) => { now[s.id] = s; });
    const rows = []; S.forEach((s, i) => { const b = before[s.id]; if (!b) rows.push(['Added', i + 1, esc(ttl(s, i))]); else { const ch = ['title', 'body', 'body2', 'notes', 'layout'].filter((k) => (b[k] || '') !== (s[k] || '')); if (ch.length) rows.push(['Changed (' + ch.join(', ') + ')', i + 1, esc(ttl(s, i))]); } });
    o.slides.forEach((s, i) => { if (!now[s.id]) rows.push(['Removed', i + 1, esc(ttl(s, i))]); });
    dlg('Changes since ' + new Date(o.t).toLocaleString(), rows.length && gx ? gx.table(['What', 'Slide', 'Title'], rows) : '<p>No differences.</p>', [{ label: 'Restore snapshot', run: () => { save(o.slides, 'Restore snapshot'); } }, { label: 'Close', primary: true }]);
  });

  /* 13 handout */
  const handout = guard((d, S) => {
    const t = '# ' + (d.title || 'Deck') + '\n\n' + S.map((s, i) => '## ' + (i + 1) + '. ' + ttl(s, i) + '\n\n' + (s.body ? s.body + '\n\n' : '') + (s.body2 ? s.body2 + '\n\n' : '') + (s.notes ? '> Notes: ' + s.notes.replace(/\n/g, '\n> ') + '\n' : '')).join('\n');
    if (gx) gx.copy(t); toast('Handout copied as Markdown (' + S.length + ' slides with notes)');
  });

  /* 14 title style */
  const titleStyle = (mode) => guard((d, S) => {
    const small = new Set('a an the and or but for nor of in on at to by up as is'.split(' ')); let n = 0;
    const out = S.map((s) => { if (!s.title) return s; const v = s.title.trim(), x = mode === 'sentence' ? v.charAt(0).toUpperCase() + v.slice(1).toLowerCase().replace(/\b([A-Z]{2,})\b/g, (a) => a.toUpperCase()) : v.toLowerCase().replace(/\b(\p{L})(\p{L}*)/gu, (mm, a, b, off) => (off > 0 && small.has(mm) ? mm : a.toUpperCase() + b)).replace(/^./, (c) => c.toUpperCase()); if (x === s.title) return s; n++; return Object.assign({}, s, { title: x }); });
    if (n) save(out, 'Title case'); toast(n ? n + ' title' + (n === 1 ? '' : 's') + ' changed to ' + mode + ' case' : 'Titles already in ' + mode + ' case');
  });

  /* 15 jargon */
  const JARGON = ['synergy', 'leverage', 'utilize', 'paradigm', 'holistic', 'robust', 'scalable', 'seamless', 'cutting-edge', 'best-in-class', 'world-class', 'disrupt', 'ecosystem', 'bandwidth', 'circle back', 'low-hanging fruit', 'move the needle', 'deep dive', 'touch base', 'value-add', 'actionable', 'learnings'];
  const jargon = guard((d, S) => {
    const all = S.map((s) => [s.title, s.body, s.body2].join(' ')).join(' ').toLowerCase(), hits = JARGON.filter((j) => all.includes(j)).map((j) => [j, all.split(j).length - 1]);
    const f = {}; words(all).filter((w) => w.length > 4).forEach((w) => { f[w] = (f[w] || 0) + 1; }); const rep = Object.entries(f).filter((x) => x[1] >= 6).sort((a, b) => b[1] - a[1]).slice(0, 8);
    dlg('Jargon and repeats', (hits.length ? '<p><b>Buzzwords:</b> ' + hits.map((h) => esc(h[0]) + ' (' + h[1] + '×)').join(', ') + '</p>' : '<p>No common buzzwords found.</p>') + (rep.length ? '<p><b>Used 6+ times across the deck:</b> ' + rep.map((r) => esc(r[0]) + ' (' + r[1] + '×)').join(', ') + '</p>' : ''));
  });

  const ITEMS = [['Deck audit', audit], ['Pacing planner', pacing], ['Speaker script', script], ['Add agenda slide', agenda], ['Split crowded slides', splitCrowded], ['Notes starters', notesStart], ['Add closing slides', takeaways], ['Move appendix to the end', appendix], ['Contrast check', contrast], ['Add slides from an outline', fromOutline], ['Find and replace in deck', findReplace], ['Take snapshot', snap], ['Compare to snapshot', compare], ['Copy as handout', handout], ['Titles to sentence case', titleStyle('sentence')], ['Titles to Title Case', titleStyle('title')], ['Jargon and repeats', jargon]];
  RB.defs.slides.tabs.push({
    id: 'beyond', label: 'Beyond PowerPoint', groups: () => [
      grp('Check', L('Deck audit', '✓', audit, { title: 'Titles, text load, notes, duplicates and empty slides' }), L('Contrast', '◐', contrast, { title: 'WCAG contrast of theme text and accent' }), L('Jargon', '✎', jargon, { title: 'Buzzwords and overused words' })),
      grp('Plan', L('Pacing', '⏱', pacing, { title: 'Minutes per slide for your talk length' }), L('Script', '🗒', script, { title: 'All speaker notes in order' }), L('Notes starters', '✎', notesStart, { title: 'Draft a notes outline for slides with none' })),
      grp('Structure', L('Agenda', '☰', agenda, { title: 'Add an agenda slide from the slide titles' }), L('Split crowded', '⫽', splitCrowded, { title: 'Move extra bullets onto continuation slides' }), L('Closing slides', '★', takeaways, { title: 'Add Key takeaways and Questions slides' }), L('Appendix last', '⇩', appendix, { title: 'Move Appendix, Backup and Reference slides to the end' }), L('From outline', '⇥', fromOutline, { title: 'Type an outline, get slides' })),
      grp('Text', L('Find & replace', '⇄', findReplace, { title: 'Replace across titles, bullets and notes' }), m('Title case', 'Aa', () => [{ label: 'Sentence case', run: titleStyle('sentence') }, { label: 'Title Case', run: titleStyle('title') }], { lg: true, ico: 'Aa' })),
      grp('Track and share', L('Snapshot', '◉', snap, { title: 'Remember the deck as it is now' }), L('Compare', '⇄', compare, { title: 'Slides added, removed or changed since the snapshot' }), L('Handout', '⧉', handout, { title: 'Copy slides and notes as Markdown' }))
    ]
  });
  ITEMS.forEach(([title, run]) => { try { if (gx) gx.cmd({ title: 'Slides: ' + title, icon: 'play', group: 'Slides', run }); } catch (e) { /* ignore */ } });
  K.beyondSlides = { audit, pacing, script, agenda, splitCrowded, notesStart, takeaways, appendix, contrast, fromOutline, findReplace, snap, compare, handout, titleStyle, jargon, ratio };
})();
