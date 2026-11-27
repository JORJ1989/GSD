/* Studio, study, lifestyle and admin apps (GSD 4): manuscripts, podcast planner, video production, song book,
   colour palettes, prompt library, vocabulary, study planner, grade book, assignments, family tree, decision matrix,
   wishlist, restaurants, bucket list, tasting notes, game scores, hikes, meditation, baby log, chores, garden,
   expense splitter, IOUs, warranties, insurance, ID documents, tax organizer, donations, utility meters. */
(function () {
  'use strict';
  const U = K.util, UI = K.ui, esc = U.esc, E = K.rec;
  const d = (n) => E.addDays(U.today(), n);
  const S = 'Studio', KN = 'Knowledge', LS = 'Lifestyle', A = 'Admin';
  const V5 = 5;
  const copy = (s, msg) => { if (K.copyText) K.copyText(s); else navigator.clipboard.writeText(s).then(() => UI.toast(msg || 'Copied')); };
  const words = (s) => (String(s || '').match(/\S+/g) || []).length;
  const dueBadge = (date, soon = 30, label) => { if (!date) return ''; const n = E.days(U.today(), date); return '<span class="ra-pill" style="--c:' + (n < 0 ? '#dc2626' : n <= soon ? '#d97706' : '#0f9d76') + '">' + (n < 0 ? (label || 'Expired') + ' ' + Math.abs(n) + 'd ago' : n === 0 ? 'Today' : n + 'd left') + '</span>'; };
  const ckPct = (l) => (l && l.length ? (l.filter((x) => x.d).length / l.length) * 100 : 0);
  const streakOf = (dates) => { const set = new Set(dates); let n = 0, x = set.has(U.today()) ? U.today() : d(-1); while (set.has(x) && n < 3650) { n++; x = E.addDays(x, -1); } return n; };
  const nowTime = () => { const t = new Date(); return String(t.getHours()).padStart(2, '0') + ':' + String(t.getMinutes()).padStart(2, '0'); };
  const redrawTop = (fn) => (box, it, api) => { const top = box.querySelector('.ra-top'); if (top) fn(top, api.get(it.id) || it, api); };

  /* =============================== STUDIO =============================== */

  /* ---------- Manuscripts ---------- */
  const msWords = (it) => E.sum(it.chapters || [], (r) => +r.words || 0) + words(it.draft);
  const msMd = (it) => '# ' + (it.title || 'Untitled') + '\n\n' + (it.synopsis ? '*' + it.synopsis.replace(/\n+/g, ' ') + '*\n\n' : '') + (it.draft || '');
  E.define({
    key: 'writing', since: V5, title: 'Manuscripts', noun: 'Manuscript', icon: 'pen', group: S, desc: 'Books, stories and long-form writing with chapters, word goals, deadlines and a full draft editor.',
    board: 'status', date: 'deadline', sort: '-updated', views: ['list', 'board', 'table', 'gallery', 'calendar'], titleLabel: 'Working title',
    fields: [
      { k: 'genre', label: 'Form / genre', type: 'select', options: ['Novel', 'Short story', 'Non-fiction', 'Screenplay', 'Poetry', 'Essay', 'Thesis', 'Blog series', 'Other'], list: true },
      { k: 'status', label: 'Stage', type: 'select', def: 'drafting', options: [['idea', 'Idea', '#64748b'], ['outline', 'Outlining', '#7c3aed'], ['drafting', 'Drafting', '#2f5bea'], ['revising', 'Revising', '#d97706'], ['editing', 'Editing', '#db2777'], ['submitted', 'Submitted', '#0891b2'], ['published', 'Published', '#0f9d76']] },
      { k: 'goal', label: 'Word goal', type: 'number', dec: 0, def: 50000 },
      { k: 'words', label: 'Words written', type: 'number', dec: 0, sum: true, calc: msWords, card: true },
      { k: 'progress', label: 'Progress', type: 'progress', calc: (it) => (+it.goal ? Math.min(100, (msWords(it) / +it.goal) * 100) : 0), card: true },
      { k: 'deadline', label: 'Deadline', type: 'date', due: 14 },
      { k: 'perDay', label: 'Words per day to hit deadline', type: 'number', dec: 0, calc: (it) => { if (!it.deadline || !+it.goal) return ''; const left = Math.max(0, +it.goal - msWords(it)); const days = Math.max(1, E.days(U.today(), it.deadline)); return Math.ceil(left / days); } },
      { k: 'synopsis', label: 'Synopsis / logline', type: 'longtext', rows: 3 },
      { k: 'chapters', label: 'Chapters & outline', type: 'lines', addLabel: 'Add chapter', cols: [{ k: 'title', label: 'Chapter' }, { k: 'pov', label: 'POV / notes' }, { k: 'words', label: 'Words', type: 'number', w: '100px', def: 0 }, { k: 'stage', label: 'Stage', type: 'select', w: '120px', options: ['Outline', 'Draft', 'Revised', 'Final'] }], total: (rows) => rows.length + ' chapters · <b>' + E.num(E.sum(rows, (r) => +r.words || 0), 0) + '</b> words' },
      { k: 'draft', label: 'Draft (Markdown, word count included above)', type: 'md', rows: 14 },
      { k: 'notes', label: 'Characters, world and research', type: 'md', rows: 6 }
    ],
    summary: (l) => [[l.length, 'manuscripts'], [E.num(E.sum(l, msWords), 0), 'words written'], [l.filter((x) => x.status === 'published').length, 'published']],
    cardExtra: (it) => E.bar(+it.goal ? (msWords(it) / +it.goal) * 100 : 0),
    quick: () => [{ label: 'Manuscript (.docx)', icon: 'download', run: (x) => K.exp.mdExport(x.title || 'Manuscript', msMd(x), 'docx') }, { label: 'PDF', icon: 'download', run: (x) => K.exp.mdExport(x.title || 'Manuscript', msMd(x), 'pdf') }],
    samples: () => [{ title: 'The Lighthouse Keeper', genre: 'Novel', status: 'drafting', goal: 80000, deadline: d(120), synopsis: 'A retired cartographer inherits a lighthouse that appears on no map.', chapters: [{ title: '1. The letter', words: 3200, stage: 'Revised' }, { title: '2. Crossing', words: 2800, stage: 'Draft' }, { title: '3. The lamp room', words: 0, stage: 'Outline' }], draft: '## Chapter 1\n\nThe letter arrived on a Tuesday, which was the first strange thing.' }]
  });

  /* ---------- Podcast planner ---------- */
  const POD_CHECK = ['Research guest', 'Send questions', 'Record', 'Edit audio', 'Write show notes', 'Publish & share'];
  E.define({
    key: 'podcast', since: V5, title: 'Podcast Planner', noun: 'Episode', icon: 'mic', group: S, desc: 'Plan podcast episodes from idea to publish: guests, recording dates, show notes and a production checklist.',
    board: 'status', date: 'publish', sort: '-number', views: ['board', 'list', 'table', 'calendar'], defaultView: 'board', titleLabel: 'Episode title',
    fields: [
      { k: 'show', label: 'Show', type: 'text', list: true },
      { k: 'number', label: 'Episode #', type: 'number', dec: 0, list: true },
      { k: 'status', label: 'Status', type: 'select', def: 'idea', options: [['idea', 'Idea', '#64748b'], ['booked', 'Guest booked', '#7c3aed'], ['recorded', 'Recorded', '#2f5bea'], ['editing', 'Editing', '#d97706'], ['scheduled', 'Scheduled', '#0891b2'], ['published', 'Published', '#0f9d76']] },
      { k: 'guest', label: 'Guest', type: 'text', card: true }, { k: 'guestEmail', label: 'Guest email', type: 'email' },
      { k: 'record', label: 'Recording date', type: 'date' }, { k: 'publish', label: 'Publish date', type: 'date', due: 3 },
      { k: 'length', label: 'Length', type: 'number', dec: 0, unit: 'min', sum: true },
      { k: 'progress', label: 'Production', type: 'progress', calc: (it) => ckPct(it.steps) },
      { k: 'steps', label: 'Production checklist', type: 'checklist', def: () => POD_CHECK.map((t) => ({ t, d: false })) },
      { k: 'questions', label: 'Questions / outline', type: 'md', rows: 5 },
      { k: 'shownotes', label: 'Show notes', type: 'md', rows: 6 }
    ],
    init: () => { const n = K.db.all('podcast').map((x) => +x.number || 0); return { number: (n.length ? Math.max(...n) : 0) + 1 }; },
    quick: () => [{ label: 'Copy show notes', icon: 'copy', run: (x) => copy('# ' + (x.number ? 'Ep. ' + x.number + ': ' : '') + (x.title || '') + (x.guest ? '\nWith ' + x.guest : '') + '\n\n' + (x.shownotes || ''), 'Show notes copied') }],
    samples: () => [{ title: 'Building in public', show: 'Side Project Hour', number: 12, status: 'editing', guest: 'Jo Park', record: d(-4), publish: d(6), length: 48, steps: POD_CHECK.map((t, i) => ({ t, d: i < 3 })), shownotes: '- Why we share revenue numbers\n- Tools we use' }, { title: 'Pricing your first product', show: 'Side Project Hour', number: 13, status: 'booked', guest: 'Ravi Shah', record: d(5), publish: d(20), steps: POD_CHECK.map((t) => ({ t, d: false })) }]
  });

  /* ---------- Video production ---------- */
  E.define({
    key: 'videos', since: V5, title: 'Video Production', noun: 'Video', icon: 'film', group: S, desc: 'Video pipeline from idea to upload, with scripts, shot lists, publish dates and view counts.',
    board: 'status', date: 'publish', sort: 'publish', views: ['board', 'list', 'table', 'calendar', 'chart'], defaultView: 'board',
    fields: [
      { k: 'platform', label: 'Platform', type: 'select', def: 'YouTube', options: ['YouTube', 'Shorts', 'TikTok', 'Instagram', 'Vimeo', 'Course', 'Internal'], list: true },
      { k: 'status', label: 'Stage', type: 'select', def: 'idea', options: [['idea', 'Idea', '#64748b'], ['script', 'Scripting', '#7c3aed'], ['shoot', 'Shooting', '#2f5bea'], ['edit', 'Editing', '#d97706'], ['review', 'Review', '#db2777'], ['published', 'Published', '#0f9d76']] },
      { k: 'publish', label: 'Publish date', type: 'date', due: 3 },
      { k: 'length', label: 'Target length', type: 'number', dec: 1, unit: 'min' },
      { k: 'shotsDone', label: 'Shots captured', type: 'progress', calc: (it) => ckPct((it.shots || []).map((s) => ({ d: s.done }))) },
      { k: 'views', label: 'Views', type: 'number', dec: 0, sum: true },
      { k: 'url', label: 'Published link', type: 'url' },
      { k: 'hook', label: 'Hook / thumbnail idea', type: 'longtext', rows: 2 },
      { k: 'script', label: 'Script', type: 'md', rows: 10 },
      { k: 'shots', label: 'Shot list', type: 'lines', addLabel: 'Add shot', cols: [{ k: 'shot', label: 'Shot' }, { k: 'loc', label: 'Location', w: '140px' }, { k: 'gear', label: 'Lens / gear', w: '120px' }, { k: 'done', label: 'Done', type: 'check', w: '60px' }], total: (rows) => rows.filter((r) => r.done).length + ' of ' + rows.length + ' shots done' }
    ],
    chart: [{ title: 'Views by video', render: (l) => E.barChart(l.filter((x) => +x.views).map((x) => ({ l: x.title || 'Untitled', v: +x.views })).sort((a, b) => b.v - a.v)) }, { title: 'Videos by stage', type: 'bar', by: 'status' }],
    samples: () => [{ title: 'Desk setup tour 2026', platform: 'YouTube', status: 'edit', publish: d(5), length: 12, hook: 'Before/after split screen', shots: [{ shot: 'Wide establishing', loc: 'Office', done: true }, { shot: 'Keyboard close-up', loc: 'Desk', gear: '50mm', done: true }, { shot: 'Cable management', loc: 'Under desk', done: false }] }, { title: 'Three tips for better audio', platform: 'Shorts', status: 'published', publish: d(-12), views: 18400 }]
  });

  /* ---------- Song book ---------- */
  const NOTES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  const FLAT = { Db: 'C#', Eb: 'D#', Gb: 'F#', Ab: 'G#', Bb: 'A#', Cb: 'B', Fb: 'E', 'E#': 'F', 'B#': 'C' };
  const trNote = (n, s) => { const k = FLAT[n] || n; const i = NOTES.indexOf(k); return i < 0 ? n : NOTES[(i + s + 120) % 12]; };
  const CHORD = /^([A-G](?:#|b)?)((?:m|maj|min|dim|aug|sus|add|M|\+|°)?[0-9]*(?:(?:sus|add|maj|b|#)[0-9]+)*)(?:\/([A-G](?:#|b)?))?$/;
  const trChord = (c, s) => { const m = c.match(CHORD); return m ? trNote(m[1], s) + m[2] + (m[3] ? '/' + trNote(m[3], s) : '') : c; };
  const transpose = (text, s) => String(text || '').split('\n').map((line) => {
    let out = line.replace(/\[([^\]\s]+)\]/g, (all, c) => (CHORD.test(c) ? '[' + trChord(c, s) + ']' : all));
    const toks = out.trim().split(/\s+/).filter(Boolean);
    if (toks.length && toks.every((t) => CHORD.test(t) || /^[|:/-]+$/.test(t))) out = out.replace(/\S+/g, (t) => (CHORD.test(t) ? trChord(t, s) : t));
    return out;
  }).join('\n');
  const KEYS = NOTES.concat(NOTES.map((n) => n + 'm'));
  const shiftSong = (api, x, s) => { const key = x.key ? (x.key.endsWith('m') ? trNote(x.key.slice(0, -1), s) + 'm' : trNote(x.key, s)) : ''; api.update(x.id, { chart: transpose(x.chart, s), key }, 'Transpose'); K.shell.render(); };
  E.define({
    key: 'songs', since: V5, title: 'Song Book', noun: 'Song', icon: 'music', group: S, desc: 'Chord charts and lyrics with key, tempo, capo and one-click transposition, plus practice status.',
    board: 'status', sort: 'title', views: ['list', 'table', 'board'], titleLabel: 'Song title',
    fields: [
      { k: 'artist', label: 'Artist', type: 'text', list: true },
      { k: 'key', label: 'Key', type: 'select', options: KEYS, list: true },
      { k: 'bpm', label: 'Tempo', type: 'number', dec: 0, unit: 'bpm' },
      { k: 'capo', label: 'Capo', type: 'number', dec: 0, def: 0 },
      { k: 'tuning', label: 'Tuning', type: 'text', def: 'Standard' },
      { k: 'status', label: 'Status', type: 'select', def: 'learning', options: [['wish', 'Want to learn', '#64748b'], ['learning', 'Learning', '#2f5bea'], ['ok', 'Can play', '#d97706'], ['mastered', 'Mastered', '#0f9d76']] },
      { k: 'setlist', label: 'Set lists', type: 'multi', options: ['Acoustic', 'Wedding', 'Open mic', 'Practice', 'Band'] },
      { k: 'chart', label: 'Chord chart (chords in [brackets] or on their own lines)', type: 'code', rows: 14 },
      { k: 'notes', label: 'Practice notes', type: 'longtext', rows: 3 }
    ],
    quick: (it, api) => [{ label: 'Transpose −1', icon: 'down', run: (x) => shiftSong(api, x, -1) }, { label: 'Transpose +1', icon: 'up', run: (x) => shiftSong(api, x, 1) }],
    samples: () => [{ title: 'Morning Road', artist: 'Traditional', key: 'G', bpm: 96, status: 'ok', setlist: ['Acoustic'], chart: '[Verse]\nG        D        Em       C\nWalking down the morning road\nG        D        C\nCarrying a lighter load\n\n[Chorus]\nThe [C]sun comes [G]up, the [D]road goes [Em]on' }]
  });

  /* ---------- Colour palettes ---------- */
  const lum = (hex) => { const h = String(hex || '').replace('#', ''); if (!/^[0-9a-f]{6}$/i.test(h)) return 1; const c = [0, 2, 4].map((i) => { const v = parseInt(h.substr(i, 2), 16) / 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
  const contrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  const slug = (s, i) => (String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'color-' + (i + 1));
  const paletteCss = (it) => ':root {\n' + (it.colors || []).map((c, i) => '  --' + slug(c.name, i) + ': ' + (c.hex || '#000000') + ';').join('\n') + '\n}\n';
  E.define({
    key: 'palettes', since: V5, title: 'Color Palettes', noun: 'Palette', icon: 'palette', group: S, desc: 'Build colour palettes with swatches, WCAG contrast checks and CSS export.',
    views: ['gallery', 'list', 'table'], defaultView: 'gallery',
    fields: [
      { k: 'use', label: 'Used for', type: 'select', options: ['Brand', 'Website', 'App UI', 'Illustration', 'Interior', 'Presentation', 'Other'], list: true },
      { k: 'colors', label: 'Colours', type: 'lines', addLabel: 'Add colour', cols: [{ k: 'name', label: 'Name' }, { k: 'hex', label: 'Colour', type: 'color', w: '90px', def: '#2f5bea' }, { k: 'role', label: 'Role', type: 'select', w: '130px', options: ['Primary', 'Secondary', 'Accent', 'Background', 'Surface', 'Text', 'Success', 'Warning', 'Danger'] }], total: (rows) => rows.length + ' colours' },
      { k: 'notes', label: 'Notes', type: 'longtext', rows: 3 }
    ],
    cover: (it) => '<span class="ra-swrow">' + ((it.colors || []).map((c) => '<i style="background:' + esc(c.hex || '#ccc') + '"></i>').join('') || '<i></i>') + '</span>',
    detailTop: (box, it) => { box.innerHTML = '<div class="ra-swatches">' + (it.colors || []).map((c) => '<div class="ra-sw" style="background:' + esc(c.hex) + ';color:' + (contrast(c.hex, '#ffffff') >= contrast(c.hex, '#111111') ? '#fff' : '#111') + '"><b>' + esc(c.name || '') + '</b><span>' + esc(c.hex || '') + '</span><small>vs white ' + contrast(c.hex, '#ffffff').toFixed(1) + ' · vs black ' + contrast(c.hex, '#000000').toFixed(1) + (Math.max(contrast(c.hex, '#ffffff'), contrast(c.hex, '#000000')) >= 4.5 ? ' · AA ✓' : '') + '</small></div>').join('') + '</div>'; },
    onEdit: redrawTop((top, it) => K.rec.defs.palettes.detailTop(top, it)),
    quick: () => [{ label: 'Copy CSS variables', icon: 'copy', run: (x) => copy(paletteCss(x), 'CSS copied') }, { label: 'Download .css', icon: 'download', run: (x) => U.download(U.safeName(x.title || 'palette') + '.css', paletteCss(x), 'text/css') }],
    samples: () => [{ title: 'Harbour', use: 'Brand', colors: [{ name: 'Deep sea', hex: '#0b3954', role: 'Primary' }, { name: 'Lagoon', hex: '#087e8b', role: 'Secondary' }, { name: 'Sand', hex: '#f5f1e3', role: 'Background' }, { name: 'Coral', hex: '#ff5a5f', role: 'Accent' }, { name: 'Ink', hex: '#1b1b1e', role: 'Text' }] }, { title: 'Forest walk', use: 'Illustration', colors: [{ name: 'Moss', hex: '#4a6c2f', role: 'Primary' }, { name: 'Fern', hex: '#9cbf5f', role: 'Secondary' }, { name: 'Bark', hex: '#6b4f3a', role: 'Accent' }] }]
  });

  /* ---------- Prompt library ---------- */
  const varsOf = (s) => Array.from(new Set((String(s || '').match(/\{\{\s*([\w .-]+?)\s*\}\}/g) || []).map((m) => m.replace(/[{}]/g, '').trim())));
  const fillPrompt = async (api, x) => {
    const vars = varsOf(x.prompt);
    let out = x.prompt || '';
    if (vars.length) {
      const v = await UI.form({ title: 'Fill in: ' + (x.title || 'prompt'), ok: 'Copy', fields: vars.map((n, i) => ({ name: 'v' + i, label: n, type: n.length > 12 || /text|content|notes|draft/i.test(n) ? 'textarea' : 'text', rows: 3 })) });
      if (!v) return;
      vars.forEach((n, i) => { out = out.replace(new RegExp('\\{\\{\\s*' + n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\s*\\}\\}', 'g'), v['v' + i] || ''); });
    }
    copy(out, 'Prompt copied');
    api.update(x.id, { uses: (+x.uses || 0) + 1, lastUsed: U.today() }, 'Use prompt');
  };
  E.define({
    key: 'prompts', since: V5, title: 'Prompt Library', noun: 'Prompt', icon: 'quote', group: S, desc: 'Reusable writing and AI prompts with {{variables}} you fill in and copy, plus ratings and usage counts.',
    sort: '-uses', views: ['list', 'table', 'gallery'],
    fields: [
      { k: 'category', label: 'Category', type: 'select', options: ['Writing', 'Coding', 'Research', 'Marketing', 'Email', 'Summaries', 'Brainstorm', 'Image', 'Other'], list: true },
      { k: 'rating', label: 'Rating', type: 'rating' },
      { k: 'vars', label: 'Variables', type: 'text', calc: (it) => varsOf(it.prompt).join(', ') || 'none' },
      { k: 'uses', label: 'Times used', type: 'number', dec: 0, def: 0, list: true },
      { k: 'lastUsed', label: 'Last used', type: 'date' },
      { k: 'prompt', label: 'Prompt (use {{name}} for blanks)', type: 'code', rows: 10 },
      { k: 'example', label: 'Example output / notes', type: 'md', rows: 4 }
    ],
    quick: (it, api) => [{ label: 'Fill & copy', icon: 'copy', primary: true, run: (x) => fillPrompt(api, x) }],
    samples: () => [{ title: 'Summarise for an executive', category: 'Summaries', rating: 5, uses: 7, prompt: 'Summarise the following for a busy {{audience}} in {{bullet count}} bullet points. Lead with the decision needed.\n\n{{text}}' }, { title: 'Cold email opener', category: 'Email', rating: 4, uses: 2, prompt: 'Write a friendly two-sentence opener to {{name}}, who works on {{their work}}, explaining why I am reaching out about {{topic}}.' }]
  });

  /* =============================== KNOWLEDGE =============================== */

  /* ---------- Vocabulary ---------- */
  const MASTERY = [['new', 'New', '#64748b'], ['learning', 'Learning', '#2f5bea'], ['familiar', 'Familiar', '#d97706'], ['mastered', 'Mastered', '#0f9d76']];
  const quiz = (api) => {
    const pool = api.all().filter((x) => x.status !== 'mastered').sort(() => Math.random() - 0.5).slice(0, 20);
    if (!pool.length) return UI.toast('Nothing to quiz: every word is mastered or the list is empty');
    let i = 0, right = 0;
    const body = U.h('<div class="ra-quiz"></div>');
    const draw = () => {
      if (i >= pool.length) { body.innerHTML = '<div class="ra-qcard"><h3>Done</h3><p>' + right + ' of ' + pool.length + ' correct.</p></div>'; return; }
      const w = pool[i];
      body.innerHTML = '<p class="muted sm">' + (i + 1) + ' / ' + pool.length + (w.lang ? ' · ' + esc(w.lang) : '') + '</p><div class="ra-qcard"><h3>' + esc(w.title || '') + '</h3><div data-ans hidden><p><b>' + esc(w.meaning || '') + '</b></p>' + (w.example ? '<p class="muted">' + esc(w.example) + '</p>' : '') + '</div></div><div class="row gap"><button class="btn" data-show>Show answer</button><button class="btn danger" data-miss hidden>Missed it</button><button class="btn primary" data-got hidden>Got it</button></div>';
    };
    body.onclick = (e) => {
      if (e.target.closest('[data-show]')) { body.querySelector('[data-ans]').hidden = false; body.querySelector('[data-show]').hidden = true; body.querySelector('[data-miss]').hidden = false; body.querySelector('[data-got]').hidden = false; }
      const got = e.target.closest('[data-got]'), miss = e.target.closest('[data-miss]');
      if (got || miss) {
        const w = api.get(pool[i].id); const order = MASTERY.map((m) => m[0]); const at = Math.max(0, order.indexOf(w.status || 'new'));
        api.update(w.id, { status: got ? order[Math.min(3, at + 1)] : order[Math.max(0, at - 1)], seen: (+w.seen || 0) + 1, correct: (+w.correct || 0) + (got ? 1 : 0), lastSeen: U.today() }, 'Quiz');
        if (got) right++; i++; draw();
      }
    };
    draw();
    UI.modal({ title: 'Vocabulary quiz', body, actions: [{ label: 'Close', value: null }] }).then(() => K.shell.render());
  };
  E.define({
    key: 'vocabulary', since: V5, title: 'Vocabulary', noun: 'Word', icon: 'book', group: KN, desc: 'Language vocabulary with meanings, examples, a mastery board and a quick self-quiz.',
    board: 'status', sort: 'title', views: ['board', 'list', 'table', 'chart'], defaultView: 'board', titleLabel: 'Word or phrase',
    fields: [
      { k: 'meaning', label: 'Meaning / translation', type: 'text', list: true, card: true },
      { k: 'lang', label: 'Language', type: 'select', options: ['Spanish', 'French', 'German', 'Italian', 'Portuguese', 'Japanese', 'Chinese', 'Korean', 'Arabic', 'English', 'Other'], list: true },
      { k: 'pos', label: 'Part of speech', type: 'select', options: ['Noun', 'Verb', 'Adjective', 'Adverb', 'Phrase', 'Idiom', 'Other'] },
      { k: 'status', label: 'Mastery', type: 'select', def: 'new', options: MASTERY },
      { k: 'example', label: 'Example sentence', type: 'longtext', rows: 2 },
      { k: 'accuracy', label: 'Quiz accuracy', type: 'percent', calc: (it) => (+it.seen ? ((+it.correct || 0) / +it.seen) * 100 : '') },
      { k: 'lastSeen', label: 'Last quizzed', type: 'date' }
    ],
    chart: [{ title: 'Words by mastery', type: 'bar', by: 'status' }, { title: 'Words by language', type: 'bar', by: 'lang' }],
    summary: (l) => [[l.length, 'words'], [l.filter((x) => x.status === 'mastered').length, 'mastered'], [l.filter((x) => x.lastSeen === U.today()).length, 'quizzed today']],
    menu: (api) => [{ label: 'Quiz me', icon: 'cards', run: () => quiz(api) }],
    commands: (api) => [{ title: 'Vocabulary: quiz me', icon: 'cards', run: () => quiz(api) }],
    quick: (it, api) => [{ label: 'Quiz me', icon: 'cards', run: () => quiz(api) }],
    samples: () => [{ title: 'la ventana', meaning: 'the window', lang: 'Spanish', pos: 'Noun', status: 'familiar', example: 'Abre la ventana, por favor.' }, { title: 'aprovechar', meaning: 'to make the most of', lang: 'Spanish', pos: 'Verb', status: 'learning' }, { title: 'gemütlich', meaning: 'cosy, comfortable', lang: 'German', pos: 'Adjective', status: 'new' }, { title: 'débrouillard', meaning: 'resourceful', lang: 'French', pos: 'Adjective', status: 'mastered' }]
  });

  /* ---------- Study planner ---------- */
  const studyHours = (it) => E.sum(it.sessions || [], (r) => +r.min || 0) / 60;
  E.define({
    key: 'study', since: V5, title: 'Study Planner', noun: 'Exam', icon: 'school', group: KN, desc: 'Exam countdowns with study-hour goals, logged sessions and topic checklists.',
    date: 'exam', sort: 'exam', board: 'status', views: ['list', 'board', 'table', 'calendar'], titleLabel: 'Exam / subject',
    fields: [
      { k: 'course', label: 'Course', type: 'text', list: true },
      { k: 'exam', label: 'Exam date', type: 'date', due: 7, def: () => d(21) },
      { k: 'status', label: 'Status', type: 'select', def: 'studying', options: [['planned', 'Planned', '#64748b'], ['studying', 'Studying', '#2f5bea'], ['ready', 'Ready', '#0f9d76'], ['done', 'Taken', '#94a3b8']] },
      { k: 'goal', label: 'Study goal', type: 'number', dec: 1, unit: 'h', def: 20 },
      { k: 'hours', label: 'Hours studied', type: 'number', dec: 1, unit: 'h', sum: true, calc: studyHours, card: true },
      { k: 'progress', label: 'Hours vs goal', type: 'progress', calc: (it) => (+it.goal ? Math.min(100, (studyHours(it) / +it.goal) * 100) : 0) },
      { k: 'perDay', label: 'Hours per day needed', type: 'number', dec: 1, calc: (it) => { if (!it.exam || it.status === 'done') return ''; const left = Math.max(0, (+it.goal || 0) - studyHours(it)); return left / Math.max(1, E.days(U.today(), it.exam)); } },
      { k: 'topics', label: 'Topics to cover', type: 'checklist' },
      { k: 'sessions', label: 'Study sessions', type: 'lines', addLabel: 'Log session', cols: [{ k: 'date', label: 'Date', type: 'date', w: '150px', def: () => U.today() }, { k: 'min', label: 'Minutes', type: 'number', w: '100px', def: 45 }, { k: 'what', label: 'What I covered' }], total: (rows) => '<b>' + E.num(E.sum(rows, (r) => +r.min || 0) / 60, 1) + ' h</b> over ' + rows.length + ' sessions' },
      { k: 'notes', label: 'Notes', type: 'md', rows: 4 }
    ],
    badge: (it) => (it.status !== 'done' ? dueBadge(it.exam, 7, 'Was') : ''),
    quick: (it, api) => [{ label: 'Log session', icon: 'plus', run: async (x) => { const v = await UI.form({ title: 'Log study session', ok: 'Log', fields: [{ name: 'min', label: 'Minutes', type: 'number', value: 45 }, { name: 'what', label: 'What did you cover?' }] }); if (v && v.min) { api.update(x.id, { sessions: (x.sessions || []).concat({ date: U.today(), min: v.min, what: v.what }) }, 'Log session'); K.shell.render(); } } }],
    samples: () => [{ title: 'Organic Chemistry final', course: 'CHEM 210', exam: d(18), goal: 30, topics: [{ t: 'Reaction mechanisms', d: true }, { t: 'Stereochemistry', d: false }, { t: 'Spectroscopy', d: false }], sessions: [{ date: d(-3), min: 90, what: 'SN1 vs SN2' }, { date: d(-1), min: 60, what: 'Practice exam 1' }] }]
  });

  /* ---------- Grade book ---------- */
  const GP = { 'A+': 4, A: 4, 'A-': 3.7, 'B+': 3.3, B: 3, 'B-': 2.7, 'C+': 2.3, C: 2, 'C-': 1.7, 'D+': 1.3, D: 1, F: 0 };
  const gpa = (l) => { const g = l.filter((x) => x.grade && GP[x.grade] != null && +x.credits); const cr = E.sum(g, (x) => +x.credits); return cr ? E.sum(g, (x) => +x.credits * GP[x.grade]) / cr : 0; };
  E.define({
    key: 'grades', since: V5, title: 'Grade Book', noun: 'Course', icon: 'target', group: KN, desc: 'Courses, credits and letter grades with term and cumulative GPA.',
    sort: 'term', views: ['terms', 'list', 'table', 'chart'], defaultView: 'terms', titleLabel: 'Course',
    fields: [
      { k: 'code', label: 'Course code', type: 'text', list: true },
      { k: 'term', label: 'Term', type: 'text', list: true, placeholder: 'e.g. Fall 2026' },
      { k: 'credits', label: 'Credits', type: 'number', dec: 1, def: 3, sum: true },
      { k: 'grade', label: 'Grade', type: 'select', options: Object.keys(GP).concat(['In progress', 'Pass']), list: true },
      { k: 'points', label: 'Grade points', type: 'number', dec: 2, calc: (it) => (GP[it.grade] != null ? GP[it.grade] * (+it.credits || 0) : '') },
      { k: 'teacher', label: 'Instructor', type: 'text' },
      { k: 'notes', label: 'Notes', type: 'longtext', rows: 3 }
    ],
    summary: (l) => [[gpa(l).toFixed(2), 'cumulative GPA'], [E.num(E.sum(l.filter((x) => GP[x.grade] != null || x.grade === 'Pass'), (x) => +x.credits || 0), 1), 'credits earned'], [l.length, 'courses']],
    chart: [{ title: 'GPA by term', render: (l) => { const by = {}; l.forEach((x) => (by[x.term || 'No term'] = by[x.term || 'No term'] || []).push(x)); return E.barChart(Object.keys(by).sort().map((t) => ({ l: t, v: +gpa(by[t]).toFixed(2) })), { max: 4 }); } }],
    custom: {
      terms: {
        label: 'Terms', icon: 'table',
        render(box, list) {
          const by = {}; list.forEach((x) => (by[x.term || 'No term'] = by[x.term || 'No term'] || []).push(x));
          box.innerHTML = '<div class="page">' + (Object.keys(by).sort().map((t) => '<div class="card"><div class="card-head"><h3>' + esc(t) + '</h3><span class="badge">GPA ' + gpa(by[t]).toFixed(2) + '</span></div><div class="card-body"><table class="ra-ltable"><thead><tr><th>Course</th><th>Code</th><th class="num">Credits</th><th>Grade</th><th class="num">Points</th></tr></thead><tbody>' + by[t].map((x) => '<tr><td><a href="#/grades/' + x.id + '">' + esc(x.title || 'Untitled') + '</a></td><td>' + esc(x.code || '') + '</td><td class="num">' + E.num(x.credits, 1) + '</td><td>' + esc(x.grade || '') + '</td><td class="num">' + (GP[x.grade] != null ? E.num(GP[x.grade] * (+x.credits || 0)) : '') + '</td></tr>').join('') + '</tbody></table></div></div>').join('') || '<div class="empty">No courses yet</div>') + '<p class="muted sm">GPA uses a 4.0 scale weighted by credits. In progress and Pass grades are not counted.</p></div>';
        }
      }
    },
    samples: () => [{ title: 'Calculus I', code: 'MATH 101', term: '2026 Spring', credits: 4, grade: 'A-' }, { title: 'Intro to Psychology', code: 'PSY 100', term: '2026 Spring', credits: 3, grade: 'B+' }, { title: 'Data Structures', code: 'CS 201', term: '2026 Fall', credits: 4, grade: 'A' }, { title: 'Academic Writing', code: 'ENG 110', term: '2026 Fall', credits: 3, grade: 'In progress' }]
  });

  /* ---------- Assignments ---------- */
  const aPct = (it) => (+it.max && it.score !== '' && it.score != null ? (+it.score / +it.max) * 100 : '');
  E.define({
    key: 'assignments', since: V5, title: 'Assignments', noun: 'Assignment', icon: 'clipboard', group: KN, desc: 'Homework and coursework with due dates, weights, scores and a weighted course average.',
    board: 'status', date: 'due', sort: 'due', views: ['board', 'list', 'table', 'calendar'], defaultView: 'board',
    fields: [
      { k: 'course', label: 'Course', type: 'text', list: true },
      { k: 'kind', label: 'Type', type: 'select', options: ['Homework', 'Essay', 'Project', 'Lab', 'Quiz', 'Exam', 'Presentation', 'Reading'] },
      { k: 'due', label: 'Due', type: 'date', due: 2, def: () => d(7) },
      { k: 'status', label: 'Status', type: 'select', def: 'todo', options: [['todo', 'To do', '#64748b'], ['doing', 'In progress', '#2f5bea'], ['submitted', 'Submitted', '#d97706'], ['graded', 'Graded', '#0f9d76']] },
      { k: 'weight', label: 'Weight of course grade', type: 'percent', def: 10 },
      { k: 'score', label: 'Score', type: 'number', dec: 1 }, { k: 'max', label: 'Out of', type: 'number', dec: 1, def: 100 },
      { k: 'pct', label: 'Result', type: 'percent', calc: aPct, list: true },
      { k: 'brief', label: 'Brief and requirements', type: 'md', rows: 4 },
      { k: 'parts', label: 'Steps', type: 'checklist' }
    ],
    badge: (it) => (['todo', 'doing'].includes(it.status) ? dueBadge(it.due, 3, 'Overdue') : ''),
    summary: (l) => { const g = l.filter((x) => aPct(x) !== '' && +x.weight); const w = E.sum(g, (x) => +x.weight); return [[l.filter((x) => ['todo', 'doing'].includes(x.status)).length, 'open'], [l.filter((x) => ['todo', 'doing'].includes(x.status) && x.due && x.due < U.today()).length, 'overdue'], [w ? E.num(E.sum(g, (x) => aPct(x) * +x.weight) / w, 1) + '%' : '—', 'weighted average']]; },
    samples: () => [{ title: 'Lab report 3', course: 'CHEM 210', kind: 'Lab', due: d(2), status: 'doing', weight: 10 }, { title: 'Essay: memory and sleep', course: 'PSY 100', kind: 'Essay', due: d(9), status: 'todo', weight: 20 }, { title: 'Problem set 4', course: 'MATH 101', kind: 'Homework', due: d(-5), status: 'graded', weight: 5, score: 46, max: 50 }]
  });

  /* ---------- Family tree ---------- */
  const lifespan = (it) => (it.born ? it.born.slice(0, 4) : '?') + '–' + (it.died ? it.died.slice(0, 4) : it.born ? '' : '?');
  const famTree = (list) => {
    const by = {}; list.forEach((p) => (by[p.id] = p));
    const memo = {};
    const gen = (p, seen = {}) => { if (memo[p.id] != null) return memo[p.id]; if (seen[p.id]) return 0; seen[p.id] = 1; const ps = [p.parent1, p.parent2].filter((x) => by[x]); const g = ps.length ? 1 + Math.max(...ps.map((x) => gen(by[x], seen))) : by[p.spouse] && [by[p.spouse].parent1, by[p.spouse].parent2].some((x) => by[x]) ? gen(by[p.spouse], seen) : 0; memo[p.id] = g; return g; };
    list.forEach((p) => gen(p));
    const rows = {}; list.forEach((p) => (rows[memo[p.id]] = rows[memo[p.id]] || []).push(p));
    const card = (p) => '<a class="ra-fam' + (p.died ? ' gone' : '') + '" href="#/familytree/' + p.id + '"><b>' + esc(p.title || 'Unnamed') + '</b><span>' + esc(lifespan(p)) + '</span>' + (p.place ? '<small>' + esc(p.place) + '</small>' : '') + '</a>';
    return Object.keys(rows).sort((a, b) => a - b).map((g) => {
      const done = {}; const items = [];
      rows[g].sort((a, b) => String(a.born || '').localeCompare(String(b.born || ''))).forEach((p) => { if (done[p.id]) return; done[p.id] = 1; const sp = by[p.spouse]; if (sp && !done[sp.id] && rows[g].includes(sp)) { done[sp.id] = 1; items.push('<div class="ra-couple">' + card(p) + '<span class="ra-ring">⚭</span>' + card(sp) + '</div>'); } else items.push(card(p)); });
      return '<div class="ra-famrow"><div class="ra-famlbl">Generation ' + (+g + 1) + '</div><div class="ra-famitems">' + items.join('') + '</div></div>';
    }).join('');
  };
  E.define({
    key: 'familytree', since: V5, title: 'Family Tree', noun: 'Person', plural: 'People', icon: 'tree', group: KN, desc: 'Genealogy with parents, spouses, life dates and stories, drawn as a generational tree.',
    sort: 'born', views: ['tree', 'list', 'table', 'gallery'], defaultView: 'tree', titleLabel: 'Full name', wiki: true,
    fields: [
      { k: 'born', label: 'Born', type: 'date' }, { k: 'died', label: 'Died', type: 'date' },
      { k: 'age', label: 'Age', type: 'number', dec: 0, calc: (it) => (it.born ? Math.floor(E.days(it.born, it.died || U.today()) / 365.25) : ''), list: true },
      { k: 'gender', label: 'Gender', type: 'select', options: ['Female', 'Male', 'Other', 'Unknown'] },
      { k: 'parent1', label: 'Parent', type: 'ref', col: 'familytree' }, { k: 'parent2', label: 'Parent', type: 'ref', col: 'familytree' },
      { k: 'spouse', label: 'Spouse / partner', type: 'ref', col: 'familytree' },
      { k: 'place', label: 'Birthplace', type: 'text', list: true },
      { k: 'occupation', label: 'Occupation', type: 'text' },
      { k: 'bio', label: 'Life story and sources', type: 'md', rows: 6 }
    ],
    custom: { tree: { label: 'Tree', icon: 'mindmap', render(box, list) { box.innerHTML = '<div class="page"><div class="ra-famwrap">' + (list.length ? famTree(list) : '<div class="empty">No people yet</div>') + '</div><p class="muted sm">Set Parent and Spouse on each person to place them. Generations are counted from the oldest known ancestors.</p></div>'; } } },
    samples: () => { const a = U.uid(), b = U.uid(), c = U.uid(), e = U.uid(), f = U.uid(); return [{ id: a, title: 'Arthur Bell', born: '1932-04-02', died: '2009-11-20', gender: 'Male', spouse: b, place: 'Leeds', occupation: 'Engineer' }, { id: b, title: 'Margaret Bell', born: '1935-08-14', died: '2015-02-01', gender: 'Female', spouse: a, place: 'York' }, { id: c, title: 'Helen Bell', born: '1961-06-30', gender: 'Female', parent1: a, parent2: b, spouse: e, place: 'Leeds', occupation: 'Teacher' }, { id: e, title: 'David Moore', born: '1959-01-12', gender: 'Male', spouse: c }, { id: f, title: 'Sophie Moore', born: '1990-09-09', gender: 'Female', parent1: c, parent2: e, place: 'Manchester' }]; }
  });

  /* ---------- Decision matrix ---------- */
  const mxScore = (it) => { const cr = (it.criteria || []).filter((c) => c.name); const tw = E.sum(cr, (c) => +c.weight || 0) || 1; return (it.options || []).filter((o) => o.name).map((o) => ({ name: o.name, score: E.sum(cr, (c) => (+c.weight || 0) * (+((it.scores || {})[o.name + '\u0001' + c.name]) || 0)) / tw })).sort((a, b) => b.score - a.score); };
  const mxDraw = (box, it, api) => {
    const cr = (it.criteria || []).filter((c) => c.name), op = (it.options || []).filter((o) => o.name);
    if (!cr.length || !op.length) { box.innerHTML = '<div class="card"><div class="card-body muted">Add criteria and options below, then score each option from 0 to 10 here.</div></div>'; return; }
    const rank = mxScore(it); const best = rank[0] ? rank[0].score : 0;
    box.innerHTML = '<div class="card"><div class="card-head"><h3>Scores (0–10)</h3></div><div class="card-body"><div class="ra-lwrap"><table class="ra-ltable ra-mx"><thead><tr><th>Option</th>' + cr.map((c) => '<th>' + esc(c.name) + '<br><small class="muted">weight ' + esc(c.weight || 0) + '</small></th>').join('') + '<th class="num">Weighted</th></tr></thead><tbody>' +
      op.map((o) => '<tr><td><b>' + esc(o.name) + '</b></td>' + cr.map((c) => '<td><input class="inp sm num" type="number" min="0" max="10" step="1" data-o="' + esc(o.name) + '" data-c="' + esc(c.name) + '" value="' + esc((it.scores || {})[o.name + '\u0001' + c.name] ?? '') + '" aria-label="' + esc(o.name + ' ' + c.name) + '"></td>').join('') + '<td class="num"><b>' + (rank.find((r) => r.name === o.name) || { score: 0 }).score.toFixed(2) + '</b></td></tr>').join('') +
      '</tbody></table></div><h4>Ranking</h4>' + rank.map((r, i) => '<div class="ra-mxrank"><span>' + (i ? (i + 1) + '. ' : '🏆 ') + esc(r.name) + '</span>' + E.bar(best ? (r.score / 10) * 100 : 0, i ? '' : '#0f9d76') + '<b>' + r.score.toFixed(2) + '</b></div>').join('') + '</div></div>';
    box.onchange = (e) => { const t = e.target.closest('[data-o]'); if (!t) return; const now = api.get(it.id); const sc = Object.assign({}, now.scores || {}); sc[t.dataset.o + '\u0001' + t.dataset.c] = t.value === '' ? '' : U.clamp(+t.value, 0, 10); api.update(it.id, { scores: sc }, 'Score option'); mxDraw(box, api.get(it.id), api); };
  };
  E.define({
    key: 'matrix', since: V5, title: 'Decision Matrix', noun: 'Decision', icon: 'grid', group: KN, desc: 'Compare options against weighted criteria, score each one and see a ranked recommendation.',
    board: 'status', views: ['list', 'table', 'board'], titleLabel: 'What are you deciding?',
    fields: [
      { k: 'status', label: 'Status', type: 'select', def: 'open', options: [['open', 'Comparing', '#2f5bea'], ['decided', 'Decided', '#0f9d76'], ['parked', 'Parked', '#94a3b8']] },
      { k: 'winner', label: 'Current leader', type: 'text', calc: (it) => (mxScore(it)[0] || {}).name || '', list: true, card: true },
      { k: 'by', label: 'Decide by', type: 'date', due: 3 },
      { k: 'criteria', label: 'Criteria and weights', type: 'lines', addLabel: 'Add criterion', cols: [{ k: 'name', label: 'Criterion' }, { k: 'weight', label: 'Weight (1–5)', type: 'number', w: '120px', def: 3 }] },
      { k: 'options', label: 'Options', type: 'lines', addLabel: 'Add option', cols: [{ k: 'name', label: 'Option' }, { k: 'note', label: 'Notes' }] },
      { k: 'outcome', label: 'Final choice and reasoning', type: 'md', rows: 4 }
    ],
    detailTop: mxDraw,
    onEdit: redrawTop(mxDraw),
    actions: (it) => [{ label: 'Export matrix as spreadsheet', icon: 'download', run: () => { const x = K.db.get('matrix', it.id); const cr = (x.criteria || []).filter((c) => c.name); const rows = [['Option'].concat(cr.map((c) => c.name + ' (w' + (c.weight || 0) + ')'), ['Weighted'])].concat(mxScore(x).map((r) => [r.name].concat(cr.map((c) => (x.scores || {})[r.name + '\u0001' + c.name] ?? ''), [+r.score.toFixed(2)]))); K.exp.tableExport ? K.exp.tableExport(x.title || 'Decision', rows, 'xlsx') : U.download(U.safeName(x.title || 'decision') + '.csv', U.csvStringify(rows), 'text/csv'); } }],
    samples: () => [{ title: 'Which laptop to buy', status: 'open', by: d(10), criteria: [{ name: 'Price', weight: 4 }, { name: 'Battery', weight: 3 }, { name: 'Weight', weight: 2 }, { name: 'Screen', weight: 3 }], options: [{ name: 'Model A' }, { name: 'Model B' }, { name: 'Model C' }], scores: { 'Model A\u0001Price': 8, 'Model A\u0001Battery': 6, 'Model A\u0001Weight': 7, 'Model A\u0001Screen': 6, 'Model B\u0001Price': 5, 'Model B\u0001Battery': 9, 'Model B\u0001Weight': 8, 'Model B\u0001Screen': 9, 'Model C\u0001Price': 9, 'Model C\u0001Battery': 5, 'Model C\u0001Weight': 4, 'Model C\u0001Screen': 5 } }]
  });

  /* =============================== LIFESTYLE =============================== */

  /* ---------- Wishlist ---------- */
  E.define({
    key: 'wishlist', since: V5, title: 'Wishlist', noun: 'Wish', icon: 'gem', group: LS, desc: 'Things you want, with prices, links, priority and a savings-friendly total.',
    board: 'status', amount: 'price', sort: 'priority', views: ['gallery', 'list', 'board', 'table'], defaultView: 'gallery', titleLabel: 'Item',
    fields: [
      { k: 'price', label: 'Price', type: 'money', sum: true, card: true },
      { k: 'store', label: 'Store', type: 'text', list: true }, { k: 'url', label: 'Link', type: 'url' },
      { k: 'priority', label: 'Priority', type: 'select', def: 'b', options: [['a', 'Must have', '#dc2626'], ['b', 'Would like', '#d97706'], ['c', 'Someday', '#64748b']] },
      { k: 'status', label: 'Status', type: 'select', def: 'want', options: [['want', 'Want', '#2f5bea'], ['saving', 'Saving up', '#d97706'], ['bought', 'Bought', '#0f9d76'], ['dropped', 'Changed my mind', '#94a3b8']] },
      { k: 'category', label: 'Category', type: 'select', options: ['Tech', 'Home', 'Clothing', 'Books', 'Hobby', 'Travel', 'Experience', 'Other'] },
      { k: 'shareable', label: 'Share with gift givers', type: 'check' },
      { k: 'notes', label: 'Size, colour, notes', type: 'longtext', rows: 3 }
    ],
    summary: (l) => [[l.filter((x) => ['want', 'saving'].includes(x.status)).length, 'wanted'], [E.money(E.sum(l.filter((x) => ['want', 'saving'].includes(x.status)), (x) => +x.price || 0)), 'total wanted'], [E.money(E.sum(l.filter((x) => x.status === 'bought'), (x) => +x.price || 0)), 'bought']],
    menu: (api) => [{ label: 'Copy shareable list', icon: 'copy', run: () => copy('My wishlist\n\n' + api.all().filter((x) => x.shareable && x.status !== 'bought' && x.status !== 'dropped').map((x) => '- ' + x.title + (x.price ? ' (' + E.money(x.price) + ')' : '') + (x.url ? ' ' + x.url : '') + (x.notes ? ' — ' + x.notes : '')).join('\n'), 'Wishlist copied') }],
    samples: () => [{ title: 'Noise-cancelling headphones', price: 279, store: 'Electronics shop', priority: 'a', status: 'saving', category: 'Tech', shareable: true }, { title: 'Cast iron skillet', price: 45, priority: 'b', category: 'Home', shareable: true }, { title: 'Pottery class', price: 120, priority: 'c', category: 'Experience' }]
  });

  /* ---------- Restaurants ---------- */
  const lastVisit = (it) => (it.visits || []).map((v) => v.date).filter(Boolean).sort().pop() || '';
  E.define({
    key: 'restaurants', since: V5, title: 'Restaurants', noun: 'Restaurant', icon: 'chef', group: LS, desc: 'Places to eat: a to-try list, favourites, visit log with dishes, ratings and a random picker.',
    board: 'status', sort: '-rating', views: ['list', 'board', 'table', 'gallery'],
    fields: [
      { k: 'cuisine', label: 'Cuisine', type: 'select', options: ['Italian', 'Japanese', 'Chinese', 'Indian', 'Mexican', 'Thai', 'French', 'Middle Eastern', 'Korean', 'Vietnamese', 'American', 'Café', 'Bar', 'Other'], list: true },
      { k: 'area', label: 'Neighbourhood', type: 'text', list: true },
      { k: 'price', label: 'Price', type: 'select', options: [['1', '$'], ['2', '$$'], ['3', '$$$'], ['4', '$$$$']] },
      { k: 'status', label: 'Status', type: 'select', def: 'try', options: [['try', 'Want to try', '#2f5bea'], ['been', 'Been', '#64748b'], ['fav', 'Favourite', '#db2777'], ['closed', 'Closed', '#94a3b8']] },
      { k: 'rating', label: 'Rating', type: 'rating' },
      { k: 'last', label: 'Last visit', type: 'date', calc: lastVisit },
      { k: 'url', label: 'Website / menu', type: 'url' }, { k: 'phone', label: 'Phone', type: 'phone' }, { k: 'address', label: 'Address', type: 'text' },
      { k: 'visits', label: 'Visits', type: 'lines', addLabel: 'Log visit', cols: [{ k: 'date', label: 'Date', type: 'date', w: '150px', def: () => U.today() }, { k: 'with', label: 'With', w: '140px' }, { k: 'dishes', label: 'What we ordered' }, { k: 'score', label: 'Score /5', type: 'number', w: '90px' }], total: (rows) => rows.length + ' visits' },
      { k: 'notes', label: 'Notes', type: 'longtext', rows: 3 }
    ],
    menu: (api) => [{ label: 'Pick for me', icon: 'shuffle', run: () => { const l = api.all().filter((x) => ['try', 'fav'].includes(x.status)); if (!l.length) return UI.toast('Add a place to try or a favourite first'); const p = l[Math.floor(Math.random() * l.length)]; UI.toast('How about ' + p.title + (p.cuisine ? ' (' + p.cuisine + ')' : '') + '?'); location.hash = '#/restaurants/' + p.id; } }],
    samples: () => [{ title: 'Trattoria Sole', cuisine: 'Italian', area: 'Old town', price: '2', status: 'fav', rating: 5, visits: [{ date: d(-20), with: 'Sam', dishes: 'Cacio e pepe, tiramisu', score: 5 }] }, { title: 'Ramen Kaze', cuisine: 'Japanese', area: 'Station', price: '1', status: 'try' }, { title: 'Le Petit Four', cuisine: 'French', price: '3', status: 'been', rating: 3, visits: [{ date: d(-90), dishes: 'Tasting menu', score: 3 }] }]
  });

  /* ---------- Bucket list ---------- */
  E.define({
    key: 'bucketlist', since: V5, title: 'Bucket List', noun: 'Dream', icon: 'rocket', group: LS, desc: 'Life goals and experiences with steps, target dates, costs and the story once done.',
    board: 'status', date: 'target', sort: 'target', views: ['board', 'gallery', 'list', 'table'], defaultView: 'board', titleLabel: 'Goal',
    fields: [
      { k: 'category', label: 'Category', type: 'select', options: ['Travel', 'Adventure', 'Learning', 'Creative', 'Career', 'Health', 'Giving', 'Family', 'Other'], list: true },
      { k: 'status', label: 'Status', type: 'select', def: 'dream', options: [['dream', 'Someday', '#64748b'], ['planning', 'Planning', '#2f5bea'], ['doing', 'In progress', '#d97706'], ['done', 'Done!', '#0f9d76']] },
      { k: 'target', label: 'Target date', type: 'date' }, { k: 'doneOn', label: 'Achieved on', type: 'date' },
      { k: 'cost', label: 'Estimated cost', type: 'money', sum: true },
      { k: 'progress', label: 'Progress', type: 'progress', calc: (it) => (it.status === 'done' ? 100 : ckPct(it.steps)), card: true },
      { k: 'steps', label: 'Steps', type: 'checklist' },
      { k: 'story', label: 'The story (once done)', type: 'md', rows: 5 }
    ],
    onMove: (it, v) => (v === 'done' && !it.doneOn ? { doneOn: U.today() } : null),
    summary: (l) => [[l.length, 'dreams'], [l.filter((x) => x.status === 'done').length, 'achieved'], [l.filter((x) => x.status === 'doneOn' || (x.doneOn && x.doneOn.slice(0, 4) === U.today().slice(0, 4))).length, 'this year']],
    samples: () => [{ title: 'See the northern lights', category: 'Travel', status: 'planning', target: d(200), cost: 2500, steps: [{ t: 'Pick a week in Feb/Mar', d: true }, { t: 'Book flights', d: false }, { t: 'Book a cabin', d: false }] }, { title: 'Run a half marathon', category: 'Health', status: 'doing', target: d(120), steps: [{ t: 'Run 5k', d: true }, { t: 'Run 10k', d: true }, { t: 'Run 15k', d: false }] }, { title: 'Learn to make sourdough', category: 'Learning', status: 'done', doneOn: d(-60), story: 'Third loaf finally rose properly.' }]
  });

  /* ---------- Tasting notes ---------- */
  E.define({
    key: 'tastings', since: V5, title: 'Tasting Notes', noun: 'Tasting', icon: 'cup', group: LS, desc: 'Wine, coffee, tea, beer, whisky and more: tasting notes, ratings, prices and buy-again picks.',
    date: 'date', sort: '-rating', views: ['list', 'table', 'gallery', 'chart'], titleLabel: 'Name',
    fields: [
      { k: 'kind', label: 'Kind', type: 'select', def: 'Wine', options: [['Wine', 'Wine', '#9f1239'], ['Coffee', 'Coffee', '#78350f'], ['Tea', 'Tea', '#15803d'], ['Beer', 'Beer', '#d97706'], ['Whisky', 'Whisky', '#b45309'], ['Spirits', 'Spirits', '#7c3aed'], ['Cheese', 'Cheese', '#ca8a04'], ['Chocolate', 'Chocolate', '#57534e'], ['Other', 'Other', '#64748b']], list: true },
      { k: 'producer', label: 'Producer / brand', type: 'text', list: true },
      { k: 'origin', label: 'Origin', type: 'text' }, { k: 'year', label: 'Vintage / year', type: 'number', dec: 0 },
      { k: 'date', label: 'Tasted on', type: 'date', def: () => U.today() },
      { k: 'rating', label: 'Rating', type: 'rating', card: true },
      { k: 'price', label: 'Price', type: 'money' },
      { k: 'flavours', label: 'Flavours', type: 'multi', options: ['Fruity', 'Floral', 'Nutty', 'Chocolatey', 'Spicy', 'Earthy', 'Smoky', 'Sweet', 'Bitter', 'Acidic', 'Creamy', 'Herbal'] },
      { k: 'again', label: 'Would buy again', type: 'check', list: true },
      { k: 'notes', label: 'Aroma, taste, finish', type: 'md', rows: 4 }
    ],
    chart: [{ title: 'Tastings by kind', type: 'bar', by: 'kind' }, { title: 'Average rating by kind', render: (l) => { const by = {}; l.filter((x) => +x.rating).forEach((x) => { by[x.kind || 'Other'] = by[x.kind || 'Other'] || [0, 0]; by[x.kind || 'Other'][0] += +x.rating; by[x.kind || 'Other'][1]++; }); return E.barChart(Object.entries(by).map(([k, [s, n]]) => ({ l: k, v: +(s / n).toFixed(2) })), { max: 5 }); } }],
    samples: () => [{ title: 'Ethiopia Yirgacheffe', kind: 'Coffee', producer: 'Local roaster', origin: 'Ethiopia', rating: 5, price: 14, flavours: ['Floral', 'Fruity'], again: true, notes: 'Jasmine, bergamot, tea-like body.' }, { title: 'Rioja Reserva', kind: 'Wine', producer: 'Bodega', origin: 'Spain', year: 2018, rating: 4, price: 22, flavours: ['Spicy', 'Earthy'], again: true }, { title: 'Islay 10', kind: 'Whisky', rating: 3, flavours: ['Smoky'] }]
  });

  /* ---------- Game night scores ---------- */
  const gWinner = (it) => { const ps = (it.players || []).filter((p) => p.name && p.score !== '' && p.score != null); if (!ps.length) return ''; const best = it.lowWins ? Math.min(...ps.map((p) => +p.score)) : Math.max(...ps.map((p) => +p.score)); return ps.filter((p) => +p.score === best).map((p) => p.name).join(' & '); };
  E.define({
    key: 'games', since: V5, title: 'Game Scores', noun: 'Game', icon: 'trophy', group: LS, desc: 'Board, card and sports game sessions with player scores, winners and an all-time leaderboard.',
    date: 'date', sort: '-date', views: ['list', 'leaders', 'table', 'calendar'], titleLabel: 'Game played',
    fields: [
      { k: 'date', label: 'Played on', type: 'date', def: () => U.today() },
      { k: 'winner', label: 'Winner', type: 'text', calc: gWinner, list: true, card: true },
      { k: 'lowWins', label: 'Lowest score wins (golf, Hearts…)', type: 'check' },
      { k: 'players', label: 'Players and scores', type: 'lines', addLabel: 'Add player', cols: [{ k: 'name', label: 'Player' }, { k: 'score', label: 'Score', type: 'number', w: '110px' }], total: (rows, it) => { const w = gWinner(Object.assign({}, it, { players: rows })); return w ? '🏆 <b>' + esc(w) + '</b>' : ''; } },
      { k: 'place', label: 'Where', type: 'text' },
      { k: 'notes', label: 'Notes', type: 'longtext', rows: 2 }
    ],
    custom: {
      leaders: {
        label: 'Leaderboard', icon: 'trophy',
        render(box, list) {
          const pl = {}; list.forEach((g) => { const w = gWinner(g).split(' & ').filter(Boolean); (g.players || []).filter((p) => p.name).forEach((p) => { const k = p.name.trim(); pl[k] = pl[k] || { n: k, played: 0, wins: 0 }; pl[k].played++; if (w.includes(p.name)) pl[k].wins++; }); });
          const rows = Object.values(pl).sort((a, b) => b.wins - a.wins || b.wins / b.played - a.wins / a.played);
          const games = {}; list.forEach((g) => (games[g.title || 'Untitled'] = (games[g.title || 'Untitled'] || 0) + 1));
          box.innerHTML = '<div class="page"><div class="card"><div class="card-head"><h3>All-time leaderboard</h3></div><div class="card-body">' + (rows.length ? '<table class="ra-ltable"><thead><tr><th>#</th><th>Player</th><th class="num">Wins</th><th class="num">Played</th><th>Win rate</th></tr></thead><tbody>' + rows.map((r, i) => '<tr><td>' + (i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : i + 1) + '</td><td><b>' + esc(r.n) + '</b></td><td class="num">' + r.wins + '</td><td class="num">' + r.played + '</td><td>' + E.bar((r.wins / r.played) * 100) + ' ' + Math.round((r.wins / r.played) * 100) + '%</td></tr>').join('') + '</tbody></table>' : '<div class="empty">Log a game with players to see the leaderboard</div>') + '</div></div><div class="card"><div class="card-head"><h3>Most played</h3></div><div class="card-body">' + E.barChart(Object.entries(games).sort((a, b) => b[1] - a[1]).map(([l, v]) => ({ l, v }))) + '</div></div></div>';
        }
      }
    },
    samples: () => [{ title: 'Catan', date: d(-14), players: [{ name: 'Alex', score: 10 }, { name: 'Sam', score: 8 }, { name: 'Jo', score: 7 }] }, { title: 'Ticket to Ride', date: d(-7), players: [{ name: 'Alex', score: 98 }, { name: 'Sam', score: 121 }, { name: 'Jo', score: 87 }] }, { title: 'Mini golf', date: d(-2), lowWins: true, players: [{ name: 'Alex', score: 41 }, { name: 'Jo', score: 38 }] }]
  });

  /* ---------- Hikes ---------- */
  E.define({
    key: 'hikes', since: V5, title: 'Hikes & Trails', noun: 'Hike', icon: 'map', group: LS, desc: 'Trail log and wish list with distance, elevation, difficulty, ratings and running totals.',
    date: 'date', board: 'status', sort: '-date', views: ['list', 'table', 'board', 'chart', 'calendar'], titleLabel: 'Trail',
    fields: [
      { k: 'status', label: 'Status', type: 'select', def: 'done', options: [['wish', 'Want to hike', '#2f5bea'], ['done', 'Hiked', '#0f9d76']] },
      { k: 'date', label: 'Date', type: 'date', def: () => U.today() },
      { k: 'area', label: 'Area / park', type: 'text', list: true },
      { k: 'distance', label: 'Distance', type: 'number', dec: 1, unit: 'km', sum: true, list: true },
      { k: 'elevation', label: 'Elevation gain', type: 'number', dec: 0, unit: 'm', sum: true },
      { k: 'hours', label: 'Time', type: 'number', dec: 1, unit: 'h' },
      { k: 'pace', label: 'Pace', type: 'number', dec: 1, unit: 'km/h', calc: (it) => (+it.hours && +it.distance ? +it.distance / +it.hours : '') },
      { k: 'difficulty', label: 'Difficulty', type: 'select', options: [['easy', 'Easy', '#0f9d76'], ['moderate', 'Moderate', '#d97706'], ['hard', 'Hard', '#dc2626'], ['expert', 'Expert', '#7c3aed']] },
      { k: 'rating', label: 'Rating', type: 'rating' },
      { k: 'with', label: 'With', type: 'text' }, { k: 'url', label: 'Map / route link', type: 'url' },
      { k: 'notes', label: 'Trail notes', type: 'md', rows: 4 }
    ],
    summary: (l) => { const h = l.filter((x) => x.status === 'done'); return [[h.length, 'hikes'], [E.num(E.sum(h, (x) => +x.distance || 0), 1) + ' km', 'walked'], [E.num(E.sum(h, (x) => +x.elevation || 0), 0) + ' m', 'climbed']]; },
    chart: [{ title: 'Distance per hike', type: 'line', x: 'date', y: ['distance'] }, { title: 'Hikes by difficulty', type: 'bar', by: 'difficulty' }],
    samples: () => [{ title: 'Ridge loop', status: 'done', date: d(-21), area: 'North hills', distance: 12.4, elevation: 640, hours: 4, difficulty: 'moderate', rating: 5 }, { title: 'Lakeside path', status: 'done', date: d(-6), area: 'Lake park', distance: 7.2, elevation: 90, hours: 1.8, difficulty: 'easy', rating: 4 }, { title: 'Summit trail', status: 'wish', date: '', area: 'High peaks', distance: 18, elevation: 1400, difficulty: 'hard' }]
  });

  /* ---------- Meditation ---------- */
  const tone = () => { try { const C = window.AudioContext || window.webkitAudioContext; const c = new C(); const o = c.createOscillator(), g = c.createGain(); o.frequency.value = 528; o.connect(g); g.connect(c.destination); g.gain.setValueAtTime(0.25, c.currentTime); g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + 2.5); o.start(); o.stop(c.currentTime + 2.6); } catch (e) { /* audio unavailable */ } };
  const medTimer = (api) => {
    const body = U.h('<div class="ra-medi"><div class="row gap wrap"><label class="field"><span>Minutes</span><input class="inp" type="number" min="1" max="180" value="10" data-min></label><label class="field"><span>Practice</span><select class="inp" data-kind>' + ['Breath', 'Body scan', 'Loving-kindness', 'Walking', 'Mantra', 'Open awareness'].map((k) => '<option>' + k + '</option>').join('') + '</select></label></div><div class="ra-medclock" data-clock>10:00</div><div class="row gap"><button class="btn primary" data-go>Start</button><button class="btn" data-stop disabled>Stop & log</button></div></div>');
    let t = null, left = 0, total = 0;
    const show = () => { body.querySelector('[data-clock]').textContent = Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0'); };
    const log = (secs) => { const m = Math.max(1, Math.round(secs / 60)); api.create({ title: body.querySelector('[data-kind]').value + ' session', kind: body.querySelector('[data-kind]').value, minutes: m, date: U.today() }, false); UI.toast('Logged ' + m + ' min'); };
    body.querySelector('[data-min]').oninput = (e) => { if (!t) { left = Math.max(1, +e.target.value || 1) * 60; show(); } };
    body.onclick = (e) => {
      if (e.target.closest('[data-go]') && !t) { total = left = Math.max(1, +body.querySelector('[data-min]').value || 10) * 60; show(); tone(); body.querySelector('[data-stop]').disabled = false; e.target.disabled = true; t = setInterval(() => { left--; show(); if (left <= 0) { clearInterval(t); t = null; tone(); log(total); body.querySelector('[data-clock]').textContent = 'Done 🙏'; body.querySelector('[data-stop]').disabled = true; } }, 1000); }
      if (e.target.closest('[data-stop]') && t) { clearInterval(t); t = null; log(total - left); body.querySelector('[data-stop]').disabled = true; body.querySelector('[data-go]').disabled = false; }
    };
    UI.modal({ title: 'Meditation timer', body, actions: [{ label: 'Close', value: null }] }).then(() => { if (t) clearInterval(t); K.shell.render(); });
  };
  E.define({
    key: 'meditation', since: V5, title: 'Meditation', noun: 'Session', icon: 'smile', group: LS, desc: 'A meditation timer with a gentle bell, session log, streaks and minutes per week.',
    date: 'date', sort: '-date', views: ['list', 'calendar', 'chart', 'table'], titleLabel: 'Session',
    fields: [
      { k: 'date', label: 'Date', type: 'date', def: () => U.today() },
      { k: 'minutes', label: 'Minutes', type: 'number', dec: 0, unit: 'min', sum: true, list: true, def: 10 },
      { k: 'kind', label: 'Practice', type: 'select', options: ['Breath', 'Body scan', 'Loving-kindness', 'Walking', 'Mantra', 'Open awareness'], list: true },
      { k: 'calm', label: 'Calm afterwards', type: 'rating' },
      { k: 'notes', label: 'Reflection', type: 'longtext', rows: 3 }
    ],
    summary: (l) => [[streakOf(l.map((x) => x.date)) + ' days', 'streak'], [E.num(E.sum(l.filter((x) => x.date && x.date >= d(-6)), (x) => +x.minutes || 0), 0), 'min last 7 days'], [E.num(E.sum(l, (x) => +x.minutes || 0) / 60, 1) + ' h', 'all time']],
    chart: [{ title: 'Minutes per session', type: 'line', x: 'date', y: ['minutes'] }, { title: 'Sessions by practice', type: 'bar', by: 'kind' }],
    menu: (api) => [{ label: 'Start timer', icon: 'clock', run: () => medTimer(api) }],
    commands: (api) => [{ title: 'Meditation: start timer', icon: 'clock', run: () => medTimer(api) }],
    samples: () => [{ title: 'Morning sit', date: d(-2), minutes: 10, kind: 'Breath', calm: 4 }, { title: 'Evening scan', date: d(-1), minutes: 15, kind: 'Body scan', calm: 5 }, { title: 'Morning sit', date: U.today(), minutes: 10, kind: 'Breath', calm: 4 }]
  });

  /* ---------- Baby log ---------- */
  const BABY = [['Feed', 'Feed', '#2f5bea'], ['Sleep', 'Sleep', '#7c3aed'], ['Diaper', 'Diaper', '#d97706'], ['Pump', 'Pump', '#0891b2'], ['Medicine', 'Medicine', '#dc2626'], ['Growth', 'Growth', '#0f9d76'], ['Milestone', 'Milestone', '#db2777']];
  const minsBetween = (a, b) => { if (!a || !b) return 0; const [h1, m1] = a.split(':').map(Number), [h2, m2] = b.split(':').map(Number); let m = h2 * 60 + m2 - (h1 * 60 + m1); if (m < 0) m += 1440; return m; };
  const quickBaby = (api, kind) => { const it = api.create({ title: kind, kind, date: U.today(), time: nowTime() }, false); UI.toast(kind + ' logged at ' + it.time); K.shell.render(); };
  E.define({
    key: 'babylog', since: V5, title: 'Baby Log', noun: 'Entry', plural: 'Entries', icon: 'heart', group: LS, desc: 'Feeds, sleep, diapers, growth and milestones with one-tap logging and a today summary.',
    date: 'date', board: 'kind', sort: '-date', views: ['today', 'list', 'table', 'calendar', 'chart'], defaultView: 'today', titleLabel: 'Entry', filters: ['kind'],
    fields: [
      { k: 'kind', label: 'Type', type: 'select', def: 'Feed', options: BABY, list: true },
      { k: 'date', label: 'Date', type: 'date', def: () => U.today() },
      { k: 'time', label: 'Start', type: 'time', def: nowTime, list: true }, { k: 'end', label: 'End', type: 'time' },
      { k: 'mins', label: 'Duration', type: 'number', dec: 0, unit: 'min', calc: (it) => minsBetween(it.time, it.end) || '' },
      { k: 'amount', label: 'Amount', type: 'number', dec: 0, unit: 'ml', when: (it) => ['Feed', 'Pump', 'Medicine'].includes(it.kind) },
      { k: 'side', label: 'Side / method', type: 'select', options: ['Left', 'Right', 'Both', 'Bottle', 'Solids'], when: (it) => it.kind === 'Feed' },
      { k: 'diaper', label: 'Diaper', type: 'select', options: ['Wet', 'Dirty', 'Both', 'Dry'], when: (it) => it.kind === 'Diaper' },
      { k: 'weight', label: 'Weight', type: 'number', dec: 2, unit: 'kg', when: (it) => it.kind === 'Growth' }, { k: 'length', label: 'Length', type: 'number', dec: 1, unit: 'cm', when: (it) => it.kind === 'Growth' },
      { k: 'notes', label: 'Notes', type: 'longtext', rows: 2 }
    ],
    chart: [{ title: 'Weight', type: 'line', x: 'date', y: ['weight'] }, { title: 'Entries by type', type: 'bar', by: 'kind' }],
    menu: (api) => ['Feed', 'Diaper', 'Sleep'].map((k) => ({ label: 'Log ' + k.toLowerCase() + ' now', icon: 'plus', run: () => quickBaby(api, k) })),
    commands: (api) => [{ title: 'Baby log: log a feed now', icon: 'heart', run: () => quickBaby(api, 'Feed') }],
    custom: {
      today: {
        label: 'Today', icon: 'sun',
        render(box, list, api) {
          const t = list.filter((x) => x.date === U.today());
          const feeds = t.filter((x) => x.kind === 'Feed'), sleeps = t.filter((x) => x.kind === 'Sleep'), dia = t.filter((x) => x.kind === 'Diaper');
          const lastFeed = list.filter((x) => x.kind === 'Feed' && x.date && x.time).sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time))[0];
          const ago = lastFeed ? Math.round((Date.now() - new Date(lastFeed.date + 'T' + lastFeed.time).getTime()) / 60000) : null;
          box.innerHTML = '<div class="page"><div class="row gap wrap ra-babybtns">' + ['Feed', 'Diaper', 'Sleep', 'Pump'].map((k) => '<button class="btn primary" data-q="' + k + '">' + K.icon('plus') + 'Log ' + k.toLowerCase() + '</button>').join('') + '</div><div class="ra-stats">' +
            [[feeds.length, 'feeds today'], [E.num(E.sum(feeds, (x) => +x.amount || 0), 0) + ' ml', 'milk today'], [ago == null ? '—' : ago < 60 ? ago + ' min' : Math.floor(ago / 60) + 'h ' + (ago % 60) + 'm', 'since last feed'], [E.num(E.sum(sleeps, (x) => minsBetween(x.time, x.end)) / 60, 1) + ' h', 'sleep logged'], [dia.length + ' (' + dia.filter((x) => ['Dirty', 'Both'].includes(x.diaper)).length + ' dirty)', 'diapers']].map(([v, l]) => '<div class="ra-stat"><b>' + esc(String(v)) + '</b><span>' + esc(l) + '</span></div>').join('') +
            '</div><div class="card"><div class="card-head"><h3>Today’s timeline</h3></div><div class="card-body">' + (t.length ? '<ul class="ra-btl">' + t.sort((a, b) => String(a.time || '').localeCompare(String(b.time || ''))).map((x) => { const o = BABY.find((b) => b[0] === x.kind) || BABY[0]; return '<li><span class="ra-pill" style="--c:' + o[2] + '">' + esc(x.kind) + '</span> <b>' + esc(x.time || '') + (x.end ? '–' + esc(x.end) : '') + '</b> <a href="#/babylog/' + x.id + '">' + esc([x.amount ? x.amount + ' ml' : '', x.side || '', x.diaper || '', x.notes || ''].filter(Boolean).join(' · ') || 'details') + '</a></li>'; }).join('') + '</ul>' : '<div class="empty sm">Nothing logged today yet</div>') + '</div></div></div>';
          box.onclick = (e) => { const b = e.target.closest('[data-q]'); if (b) quickBaby(api, b.dataset.q); };
        }
      }
    },
    samples: () => [{ title: 'Feed', kind: 'Feed', date: U.today(), time: '06:10', end: '06:30', amount: 120, side: 'Bottle' }, { title: 'Diaper', kind: 'Diaper', date: U.today(), time: '06:35', diaper: 'Wet' }, { title: 'Nap', kind: 'Sleep', date: U.today(), time: '07:30', end: '09:00' }, { title: 'Weigh-in', kind: 'Growth', date: d(-14), weight: 5.4, length: 58 }, { title: 'Weigh-in', kind: 'Growth', date: U.today(), weight: 5.9, length: 60 }, { title: 'First smile', kind: 'Milestone', date: d(-10) }]
  });

  /* ---------- Chores ---------- */
  const FREQ = { daily: 1, twice: 3, weekly: 7, biweekly: 14, monthly: 30, quarterly: 91 };
  const choreNext = (it) => (it.last ? E.addDays(it.last, FREQ[it.freq] || 7) : U.today());
  E.define({
    key: 'chores', since: V5, title: 'Chores', noun: 'Chore', icon: 'repeat', group: LS, desc: 'Household chores with rotation frequency, who does what, next-due dates and a points scoreboard.',
    board: 'room', date: 'next', sort: 'next', views: ['list', 'board', 'scores', 'table', 'calendar'],
    fields: [
      { k: 'who', label: 'Assigned to', type: 'text', list: true, card: true },
      { k: 'room', label: 'Area', type: 'select', options: [['Kitchen', 'Kitchen', '#d97706'], ['Bathroom', 'Bathroom', '#0891b2'], ['Living', 'Living room', '#2f5bea'], ['Bedroom', 'Bedrooms', '#7c3aed'], ['Laundry', 'Laundry', '#db2777'], ['Outdoor', 'Outdoor', '#0f9d76'], ['Other', 'Other', '#64748b']] },
      { k: 'freq', label: 'Every', type: 'select', def: 'weekly', options: [['daily', 'Day'], ['twice', 'Few days'], ['weekly', 'Week'], ['biweekly', 'Two weeks'], ['monthly', 'Month'], ['quarterly', 'Quarter']] },
      { k: 'last', label: 'Last done', type: 'date' },
      { k: 'next', label: 'Next due', type: 'date', calc: choreNext },
      { k: 'points', label: 'Points', type: 'number', dec: 0, def: 1 },
      { k: 'how', label: 'How to', type: 'longtext', rows: 2 }
    ],
    badge: (it) => dueBadge(choreNext(it), 1, 'Overdue'),
    quick: (it, api) => [{ label: 'Done today', icon: 'check', primary: true, run: async (x) => { let who = x.who || ''; if (!who) { const v = await UI.form({ title: 'Who did it?', ok: 'Done', fields: [{ name: 'who', label: 'Name' }] }); if (!v) return; who = v.who; } api.update(x.id, { last: U.today(), log: (x.log || []).concat({ who, date: U.today(), pts: +x.points || 1 }) }, 'Chore done'); UI.toast('Nice! +' + (+x.points || 1) + ' for ' + (who || 'someone')); K.shell.render(); } }],
    custom: {
      scores: {
        label: 'Scoreboard', icon: 'trophy',
        render(box, list) {
          const since = d(-30); const by = {}; list.forEach((c) => (c.log || []).filter((l) => l.date >= since).forEach((l) => (by[l.who || 'Someone'] = (by[l.who || 'Someone'] || 0) + (+l.pts || 1))));
          const due = list.filter((c) => choreNext(c) <= U.today());
          box.innerHTML = '<div class="page"><div class="card"><div class="card-head"><h3>Points, last 30 days</h3></div><div class="card-body">' + E.barChart(Object.entries(by).sort((a, b) => b[1] - a[1]).map(([l, v]) => ({ l, v }))) + '</div></div><div class="card"><div class="card-head"><h3>Due now (' + due.length + ')</h3></div><div class="card-body">' + (due.map((c) => '<div><a href="#/chores/' + c.id + '">' + esc(c.title || 'Chore') + '</a> <span class="muted">' + esc(c.who || 'unassigned') + '</span></div>').join('') || '<div class="muted">All caught up</div>') + '</div></div></div>';
        }
      }
    },
    samples: () => [{ title: 'Vacuum living room', who: 'Alex', room: 'Living', freq: 'weekly', last: d(-8), points: 2, log: [{ who: 'Alex', date: d(-8), pts: 2 }] }, { title: 'Clean bathroom', who: 'Sam', room: 'Bathroom', freq: 'weekly', last: d(-3), points: 3, log: [{ who: 'Sam', date: d(-3), pts: 3 }] }, { title: 'Take out recycling', who: 'Jo', room: 'Kitchen', freq: 'twice', last: d(-1), points: 1, log: [{ who: 'Jo', date: d(-1), pts: 1 }, { who: 'Jo', date: d(-4), pts: 1 }] }, { title: 'Mow the lawn', room: 'Outdoor', freq: 'biweekly', points: 3 }]
  });

  /* ---------- Garden planner ---------- */
  const harvestBy = (it) => (it.sown && +it.dth ? E.addDays(it.sown, +it.dth) : '');
  E.define({
    key: 'garden', since: V5, title: 'Garden Planner', noun: 'Crop', icon: 'plant', group: LS, desc: 'Vegetable and flower beds with sowing dates, days to harvest, expected harvest and a harvest log.',
    board: 'status', date: 'sown', sort: 'sown', views: ['board', 'list', 'table', 'calendar'], defaultView: 'board', titleLabel: 'Crop',
    fields: [
      { k: 'variety', label: 'Variety', type: 'text', list: true },
      { k: 'bed', label: 'Bed / container', type: 'text', list: true },
      { k: 'status', label: 'Stage', type: 'select', def: 'planned', options: [['planned', 'Planned', '#64748b'], ['sown', 'Sown', '#a16207'], ['growing', 'Growing', '#16a34a'], ['harvest', 'Harvesting', '#d97706'], ['done', 'Finished', '#94a3b8']] },
      { k: 'sown', label: 'Sown / planted', type: 'date' },
      { k: 'dth', label: 'Days to harvest', type: 'number', dec: 0, def: 60 },
      { k: 'ready', label: 'Expected harvest', type: 'date', calc: harvestBy, card: true },
      { k: 'sun', label: 'Sun', type: 'select', options: ['Full sun', 'Part shade', 'Shade'] },
      { k: 'spacing', label: 'Spacing', type: 'number', dec: 0, unit: 'cm' },
      { k: 'harvests', label: 'Harvest log', type: 'lines', addLabel: 'Log harvest', cols: [{ k: 'date', label: 'Date', type: 'date', w: '150px', def: () => U.today() }, { k: 'qty', label: 'Amount', type: 'number', w: '100px' }, { k: 'unit', label: 'Unit', type: 'select', w: '100px', options: ['g', 'kg', 'pcs', 'bunch'] }, { k: 'note', label: 'Note' }], total: (rows) => rows.length + ' harvests' },
      { k: 'notes', label: 'Notes (pests, feeding, results)', type: 'md', rows: 3 }
    ],
    badge: (it) => (['sown', 'growing'].includes(it.status) && harvestBy(it) ? dueBadge(harvestBy(it), 7, 'Ready') : ''),
    onMove: (it, v) => (v === 'sown' && !it.sown ? { sown: U.today() } : null),
    samples: () => [{ title: 'Tomato', variety: 'Sungold', bed: 'Bed A', status: 'growing', sown: d(-50), dth: 65, sun: 'Full sun', spacing: 45 }, { title: 'Lettuce', variety: 'Butterhead', bed: 'Bed B', status: 'harvest', sown: d(-45), dth: 40, harvests: [{ date: d(-2), qty: 2, unit: 'pcs' }] }, { title: 'Garlic', variety: 'Hardneck', bed: 'Bed C', status: 'planned', dth: 240 }]
  });

  /* =============================== ADMIN =============================== */

  /* ---------- Expense splitter ---------- */
  const members = (it) => String(it.members || '').split(',').map((s) => s.trim()).filter(Boolean);
  const balances = (it) => {
    const ms = members(it); const bal = {}; ms.forEach((m) => (bal[m] = 0));
    const find = (n) => ms.find((m) => m.toLowerCase() === String(n || '').trim().toLowerCase());
    (it.expenses || []).forEach((e) => {
      const amt = +e.amount || 0; const payer = find(e.paidBy); if (!amt || !payer) return;
      const among = String(e.among || '').trim() ? String(e.among).split(',').map(find).filter(Boolean) : ms;
      if (!among.length) return;
      bal[payer] += amt; among.forEach((m) => (bal[m] -= amt / among.length));
    });
    (it.settled || []).forEach((s) => { const f = find(s.from), t = find(s.to); if (f && t) { bal[f] += +s.amount || 0; bal[t] -= +s.amount || 0; } });
    return bal;
  };
  const settle = (bal) => {
    const cr = Object.entries(bal).filter(([, v]) => v > 0.005).map(([n, v]) => [n, v]).sort((a, b) => b[1] - a[1]);
    const db = Object.entries(bal).filter(([, v]) => v < -0.005).map(([n, v]) => [n, -v]).sort((a, b) => b[1] - a[1]);
    const out = []; let i = 0, j = 0;
    while (i < db.length && j < cr.length) { const x = Math.min(db[i][1], cr[j][1]); out.push({ from: db[i][0], to: cr[j][0], amount: Math.round(x * 100) / 100 }); db[i][1] -= x; cr[j][1] -= x; if (db[i][1] < 0.005) i++; if (cr[j][1] < 0.005) j++; }
    return out;
  };
  const splitDraw = (box, it, api) => {
    const ms = members(it); const bal = balances(it); const tr = settle(bal);
    const unknown = (it.expenses || []).filter((e) => +e.amount && e.paidBy && !ms.some((m) => m.toLowerCase() === String(e.paidBy).trim().toLowerCase())).length;
    box.innerHTML = '<div class="card"><div class="card-head"><h3>Balances</h3></div><div class="card-body">' + (ms.length ? '<div class="ra-bal">' + ms.map((m) => '<div class="ra-balrow"><span>' + esc(m) + '</span><b style="color:' + (bal[m] > 0.005 ? '#0f9d76' : bal[m] < -0.005 ? '#dc2626' : 'inherit') + '">' + (bal[m] > 0.005 ? 'gets back ' : bal[m] < -0.005 ? 'owes ' : 'settled ') + E.money(Math.abs(bal[m])) + '</b></div>').join('') + '</div><h4>Settle up</h4>' + (tr.length ? tr.map((t, i) => '<div class="ra-balrow"><span>' + esc(t.from) + ' → ' + esc(t.to) + '</span><b>' + E.money(t.amount) + '</b> <button class="btn sm" data-pay="' + i + '">Mark paid</button></div>').join('') : '<p class="muted">Everyone is square.</p>') : '<p class="muted">Add the people in this group (comma separated) to see balances.</p>') + (unknown ? '<p class="muted sm">⚠ ' + unknown + ' expense(s) paid by someone not in the member list are ignored.</p>' : '') + '</div></div>';
    box.onclick = (e) => { const b = e.target.closest('[data-pay]'); if (!b) return; const t = tr[+b.dataset.pay]; const now = api.get(it.id); api.update(it.id, { settled: (now.settled || []).concat(Object.assign({ date: U.today() }, t)) }, 'Settle up'); UI.toast(t.from + ' paid ' + t.to + ' ' + E.money(t.amount)); splitDraw(box, api.get(it.id), api); };
  };
  E.define({
    key: 'splitter', since: V5, title: 'Expense Splitter', noun: 'Group', icon: 'users', group: A, desc: 'Split shared costs for trips, flats and dinners: who paid, who owes whom, and the fewest payments to settle up.',
    amount: 'total', sort: '-updated', views: ['list', 'table', 'gallery'], titleLabel: 'Group name',
    fields: [
      { k: 'members', label: 'People (comma separated)', type: 'text', list: true, full: true },
      { k: 'total', label: 'Total spent', type: 'money', sum: true, calc: (it) => E.sum(it.expenses || [], (e) => +e.amount || 0), card: true },
      { k: 'open', label: 'Still to settle', type: 'money', calc: (it) => E.sum(settle(balances(it)), (t) => t.amount) },
      { k: 'expenses', label: 'Expenses', type: 'lines', addLabel: 'Add expense', cols: [{ k: 'date', label: 'Date', type: 'date', w: '140px', def: () => U.today() }, { k: 'desc', label: 'What' }, { k: 'paidBy', label: 'Paid by', w: '120px' }, { k: 'amount', label: 'Amount', type: 'money', w: '110px', def: 0 }, { k: 'among', label: 'Split among (blank = all)', w: '170px' }], total: (rows) => 'Total <b>' + E.money(E.sum(rows, (r) => +r.amount || 0)) + '</b>' },
      { k: 'notes', label: 'Notes', type: 'longtext', rows: 2 }
    ],
    detailTop: splitDraw,
    onEdit: redrawTop(splitDraw),
    quick: () => [{ label: 'Copy summary', icon: 'copy', run: (x) => { const tr = settle(balances(x)); copy((x.title || 'Group') + ' — total ' + E.money(E.sum(x.expenses || [], (e) => +e.amount || 0)) + '\n\n' + (tr.length ? tr.map((t) => t.from + ' pays ' + t.to + ' ' + E.money(t.amount)).join('\n') : 'Everyone is square.'), 'Summary copied'); } }],
    samples: () => [{ title: 'Lake weekend', members: 'Alex, Sam, Jo', expenses: [{ date: d(-10), desc: 'Cabin', paidBy: 'Alex', amount: 360 }, { date: d(-9), desc: 'Groceries', paidBy: 'Sam', amount: 84.6 }, { date: d(-9), desc: 'Boat hire', paidBy: 'Jo', amount: 60, among: 'Jo, Sam' }] }]
  });

  /* ---------- IOUs ---------- */
  E.define({
    key: 'ious', since: V5, title: 'IOUs', noun: 'IOU', icon: 'bank', group: A, desc: 'Money and things lent or borrowed, with due dates, reminders and a running net balance.',
    board: 'status', date: 'due', amount: 'amount', sort: 'due', views: ['list', 'board', 'table', 'calendar'], titleLabel: 'What for',
    fields: [
      { k: 'person', label: 'Person', type: 'text', list: true },
      { k: 'dir', label: 'Direction', type: 'select', def: 'owed', options: [['owed', 'They owe me', '#0f9d76'], ['owe', 'I owe them', '#dc2626']], list: true },
      { k: 'kind', label: 'Kind', type: 'select', def: 'Money', options: ['Money', 'Item'] },
      { k: 'amount', label: 'Amount', type: 'money', when: (it) => it.kind !== 'Item' },
      { k: 'item', label: 'Item lent / borrowed', type: 'text', when: (it) => it.kind === 'Item' },
      { k: 'date', label: 'Since', type: 'date', def: () => U.today() }, { k: 'due', label: 'Due back', type: 'date', due: 3 },
      { k: 'status', label: 'Status', type: 'select', def: 'open', options: [['open', 'Open', '#d97706'], ['settled', 'Settled', '#0f9d76'], ['forgiven', 'Forgiven', '#94a3b8']] },
      { k: 'notes', label: 'Notes', type: 'longtext', rows: 2 }
    ],
    summary: (l) => { const o = l.filter((x) => x.status === 'open' && x.kind !== 'Item'); const a = E.sum(o.filter((x) => x.dir === 'owed'), (x) => +x.amount || 0), b = E.sum(o.filter((x) => x.dir === 'owe'), (x) => +x.amount || 0); return [[E.money(a), 'owed to me'], [E.money(b), 'I owe'], [E.money(a - b), 'net'], [l.filter((x) => x.status === 'open' && x.kind === 'Item').length, 'items out']]; },
    quick: (it, api) => [{ label: 'Mark settled', icon: 'check', run: (x) => { api.update(x.id, { status: 'settled', settledOn: U.today() }, 'Settle IOU'); K.shell.render(); } }, { label: 'Copy reminder', icon: 'copy', run: (x) => copy('Hi ' + (x.person || '') + ', just a friendly reminder about ' + (x.kind === 'Item' ? 'the ' + (x.item || x.title) : E.money(x.amount) + ' for ' + (x.title || 'the thing')) + (x.due ? ' (due ' + U.fmtDay(x.due) + ')' : '') + '. Thanks!', 'Reminder copied') }],
    samples: () => [{ title: 'Concert tickets', person: 'Sam', dir: 'owed', kind: 'Money', amount: 65, date: d(-12), due: d(3) }, { title: 'Lunch', person: 'Jo', dir: 'owe', kind: 'Money', amount: 18.5, date: d(-2) }, { title: 'Camping stove', person: 'Alex', dir: 'owed', kind: 'Item', item: 'Camping stove', date: d(-30) }]
  });

  /* ---------- Warranties ---------- */
  const wExp = (it) => { if (!it.purchased || !+it.months) return ''; const p = U.parseYmd(it.purchased); const m = p.getMonth() + +it.months; const y = p.getFullYear() + Math.floor(m / 12), mm = ((m % 12) + 12) % 12; const last = new Date(y, mm + 1, 0).getDate(); return U.ymd(new Date(y, mm, Math.min(p.getDate(), last))); };
  E.define({
    key: 'warranties', since: V5, title: 'Warranties', noun: 'Warranty', plural: 'Warranties', icon: 'shield', group: A, desc: 'Product warranties and receipts with automatic expiry dates, serial numbers and claim notes.',
    date: 'expires', sort: 'expires', views: ['list', 'table', 'calendar', 'gallery'], titleLabel: 'Product',
    fields: [
      { k: 'brand', label: 'Brand / model', type: 'text', list: true },
      { k: 'store', label: 'Bought from', type: 'text' },
      { k: 'purchased', label: 'Purchase date', type: 'date', def: () => U.today() },
      { k: 'months', label: 'Warranty length', type: 'number', dec: 0, unit: 'months', def: 24 },
      { k: 'expires', label: 'Expires', type: 'date', calc: wExp, list: true },
      { k: 'price', label: 'Price paid', type: 'money', sum: true },
      { k: 'serial', label: 'Serial number', type: 'text' },
      { k: 'receipt', label: 'Receipt location / link', type: 'text' },
      { k: 'support', label: 'Support contact', type: 'text' },
      { k: 'claims', label: 'Claims and repairs', type: 'md', rows: 3 }
    ],
    badge: (it) => dueBadge(wExp(it), 60),
    summary: (l) => [[l.filter((x) => wExp(x) >= U.today()).length, 'active'], [l.filter((x) => wExp(x) >= U.today() && wExp(x) <= d(60)).length, 'expiring in 60 days'], [E.money(E.sum(l.filter((x) => wExp(x) >= U.today()), (x) => +x.price || 0)), 'value covered']],
    samples: () => [{ title: 'Washing machine', brand: 'Brand WM-800', store: 'Appliance store', purchased: d(-300), months: 24, price: 549, serial: 'WM8-22831' }, { title: 'Laptop', brand: 'Brand Pro 14', purchased: d(-700), months: 24, price: 1299 }, { title: 'Headphones', purchased: d(-40), months: 12, price: 199 }]
  });

  /* ---------- Insurance ---------- */
  const annualPrem = (it) => (+it.premium || 0) * ({ monthly: 12, quarterly: 4, yearly: 1 }[it.freq] || 1);
  E.define({
    key: 'insurance', since: V5, title: 'Insurance', noun: 'Policy', plural: 'Policies', icon: 'shield', group: A, desc: 'Insurance policies with premiums, cover, excess, renewal dates and claim contacts.',
    date: 'renewal', amount: 'annual', sort: 'renewal', views: ['list', 'table', 'calendar', 'chart'], titleLabel: 'Policy',
    fields: [
      { k: 'kind', label: 'Type', type: 'select', options: [['Home', 'Home', '#2f5bea'], ['Contents', 'Contents', '#0891b2'], ['Car', 'Car', '#d97706'], ['Health', 'Health', '#dc2626'], ['Life', 'Life', '#7c3aed'], ['Travel', 'Travel', '#0f9d76'], ['Pet', 'Pet', '#db2777'], ['Other', 'Other', '#64748b']], list: true },
      { k: 'provider', label: 'Provider', type: 'text', list: true }, { k: 'number', label: 'Policy number', type: 'text' },
      { k: 'premium', label: 'Premium', type: 'money' },
      { k: 'freq', label: 'Paid', type: 'select', def: 'monthly', options: [['monthly', 'Monthly'], ['quarterly', 'Quarterly'], ['yearly', 'Yearly']] },
      { k: 'annual', label: 'Per year', type: 'money', sum: true, calc: annualPrem },
      { k: 'cover', label: 'Cover amount', type: 'money' }, { k: 'excess', label: 'Excess / deductible', type: 'money' },
      { k: 'renewal', label: 'Renewal date', type: 'date', due: 30 },
      { k: 'claims', label: 'Claims phone', type: 'phone' }, { k: 'url', label: 'Portal', type: 'url' },
      { k: 'notes', label: 'What is covered / exclusions', type: 'md', rows: 4 }
    ],
    badge: (it) => dueBadge(it.renewal, 30, 'Lapsed'),
    chart: [{ title: 'Annual premium by type', type: 'bar', by: 'kind', sum: 'annual', money: true }],
    samples: () => [{ title: 'Home & contents', kind: 'Home', provider: 'Home Insurer', premium: 38, freq: 'monthly', cover: 350000, excess: 250, renewal: d(45) }, { title: 'Car', kind: 'Car', provider: 'Motor Insurer', premium: 610, freq: 'yearly', excess: 300, renewal: d(18) }, { title: 'Pet cover', kind: 'Pet', premium: 21, freq: 'monthly', renewal: d(200) }]
  });

  /* ---------- ID & documents ---------- */
  E.define({
    key: 'documents', since: V5, title: 'ID & Documents', noun: 'Document', icon: 'id', group: A, desc: 'Passports, licences, visas and certificates with numbers, expiry alerts and where the original is kept.',
    date: 'expires', sort: 'expires', views: ['list', 'table', 'calendar'], titleLabel: 'Document',
    fields: [
      { k: 'kind', label: 'Type', type: 'select', options: ['Passport', 'ID card', 'Driving licence', 'Visa / permit', 'Birth certificate', 'Marriage certificate', 'Health card', 'Vehicle registration', 'Professional licence', 'Other'], list: true },
      { k: 'holder', label: 'Holder', type: 'text', list: true },
      { k: 'number', label: 'Document number', type: 'text' },
      { k: 'country', label: 'Issuing country / body', type: 'text' },
      { k: 'issued', label: 'Issued', type: 'date' }, { k: 'expires', label: 'Expires', type: 'date', due: 180 },
      { k: 'kept', label: 'Original kept at', type: 'text' },
      { k: 'renewal', label: 'How to renew', type: 'md', rows: 3 }
    ],
    badge: (it) => dueBadge(it.expires, 180),
    summary: (l) => [[l.length, 'documents'], [l.filter((x) => x.expires && x.expires >= U.today() && x.expires <= d(180)).length, 'expire within 6 months'], [l.filter((x) => x.expires && x.expires < U.today()).length, 'expired']],
    samples: () => [{ title: 'Passport', kind: 'Passport', holder: 'Me', country: 'UK', issued: '2018-03-01', expires: d(150), kept: 'Home safe' }, { title: 'Driving licence', kind: 'Driving licence', holder: 'Me', expires: d(900), kept: 'Wallet' }, { title: 'Birth certificate', kind: 'Birth certificate', holder: 'Sophie', kept: 'Document folder' }]
  });

  /* ---------- Tax organizer ---------- */
  const thisYear = () => +U.today().slice(0, 4);
  E.define({
    key: 'taxes', since: V5, title: 'Tax Organizer', noun: 'Tax item', icon: 'calc', group: A, desc: 'Income, deductions, credits, payments and documents for each tax year, with a readiness board.',
    board: 'status', date: 'date', amount: 'amount', sort: '-date', views: ['list', 'board', 'table', 'chart'], titleLabel: 'Item',
    fields: [
      { k: 'year', label: 'Tax year', type: 'number', dec: 0, def: thisYear, list: true },
      { k: 'kind', label: 'Kind', type: 'select', def: 'Deduction', options: [['Income', 'Income', '#0f9d76'], ['Deduction', 'Deduction', '#2f5bea'], ['Credit', 'Credit', '#7c3aed'], ['Payment', 'Tax paid', '#d97706'], ['Document', 'Document', '#64748b']], list: true },
      { k: 'category', label: 'Category', type: 'select', options: ['Salary', 'Self-employment', 'Interest & dividends', 'Rental', 'Home office', 'Charity', 'Medical', 'Education', 'Pension', 'Childcare', 'Travel', 'Equipment', 'Other'] },
      { k: 'amount', label: 'Amount', type: 'money', sum: true },
      { k: 'date', label: 'Date', type: 'date', def: () => U.today() },
      { k: 'status', label: 'Status', type: 'select', def: 'gather', options: [['gather', 'To gather', '#d97706'], ['ready', 'Ready', '#2f5bea'], ['filed', 'Filed', '#0f9d76']] },
      { k: 'doc', label: 'Supporting document', type: 'text' },
      { k: 'notes', label: 'Notes', type: 'longtext', rows: 2 }
    ],
    summary: (l) => { const y = l.filter((x) => +x.year === thisYear()); const s = (k) => E.money(E.sum(y.filter((x) => x.kind === k), (x) => +x.amount || 0)); return [[s('Income'), thisYear() + ' income'], [s('Deduction'), 'deductions'], [s('Payment'), 'tax paid'], [y.filter((x) => x.status === 'gather').length, 'still to gather']]; },
    chart: [{ title: 'Deductions by category', render: (l) => { const by = {}; l.filter((x) => x.kind === 'Deduction').forEach((x) => (by[x.category || 'Other'] = (by[x.category || 'Other'] || 0) + (+x.amount || 0))); return E.barChart(Object.entries(by).sort((a, b) => b[1] - a[1]).map(([l2, v]) => ({ l: l2, v })), { money: true }); } }, { title: 'Totals by kind', type: 'bar', by: 'kind', sum: 'amount', money: true }],
    menu: (api) => [{ label: 'Pull donations into this year', icon: 'download', run: () => { const have = new Set(api.all().map((x) => x.srcDonation).filter(Boolean)); const dn = K.db.all('donations').filter((x) => x.deductible && String(x.date || '').slice(0, 4) === String(thisYear()) && !have.has(x.id)); K.db.batch('Import donations', () => dn.forEach((x) => K.db.create('taxes', { title: 'Donation: ' + (x.title || ''), year: thisYear(), kind: 'Deduction', category: 'Charity', amount: +x.amount || 0, date: x.date, status: x.receipt ? 'ready' : 'gather', srcDonation: x.id }))); UI.toast(dn.length + ' donation(s) added'); K.shell.render(); } }],
    samples: () => [{ title: 'Employer income statement', year: thisYear(), kind: 'Income', category: 'Salary', amount: 52000, status: 'gather' }, { title: 'Home office equipment', year: thisYear(), kind: 'Deduction', category: 'Equipment', amount: 640, status: 'ready', doc: 'Receipts folder' }, { title: 'Estimated tax payment Q2', year: thisYear(), kind: 'Payment', amount: 1500, status: 'ready' }]
  });

  /* ---------- Donations ---------- */
  E.define({
    key: 'donations', since: V5, title: 'Donations', noun: 'Donation', icon: 'gift', group: A, desc: 'Charitable giving with causes, receipts, tax-deductible flags, recurring gifts and yearly totals.',
    date: 'date', amount: 'amount', sort: '-date', views: ['list', 'table', 'chart', 'calendar'], titleLabel: 'Organisation',
    fields: [
      { k: 'date', label: 'Date', type: 'date', def: () => U.today() },
      { k: 'amount', label: 'Amount', type: 'money', sum: true, list: true },
      { k: 'cause', label: 'Cause', type: 'select', options: [['Health', 'Health', '#dc2626'], ['Education', 'Education', '#2f5bea'], ['Environment', 'Environment', '#0f9d76'], ['Poverty', 'Poverty relief', '#d97706'], ['Animals', 'Animals', '#a16207'], ['Arts', 'Arts & culture', '#7c3aed'], ['Community', 'Community', '#0891b2'], ['Religious', 'Religious', '#64748b'], ['Other', 'Other', '#94a3b8']], list: true },
      { k: 'method', label: 'Method', type: 'select', options: ['Card', 'Bank transfer', 'Cash', 'Payroll', 'Goods', 'Volunteer time'] },
      { k: 'recurring', label: 'Recurring monthly', type: 'check' },
      { k: 'deductible', label: 'Tax deductible', type: 'check', def: true },
      { k: 'receipt', label: 'Receipt received', type: 'check' },
      { k: 'notes', label: 'Notes', type: 'longtext', rows: 2 }
    ],
    summary: (l) => { const y = l.filter((x) => String(x.date || '').slice(0, 4) === String(thisYear())); return [[E.money(E.sum(y, (x) => +x.amount || 0)), thisYear() + ' total'], [E.money(E.sum(l.filter((x) => x.recurring), (x) => +x.amount || 0) * 12), 'recurring per year'], [y.filter((x) => x.deductible && !x.receipt).length, 'receipts missing']]; },
    chart: [{ title: 'Giving by cause', type: 'bar', by: 'cause', sum: 'amount', money: true }, { title: 'Giving over time', type: 'line', x: 'date', y: ['amount'], money: true }],
    samples: () => [{ title: 'Food bank', date: d(-40), amount: 50, cause: 'Poverty', method: 'Card', recurring: true, deductible: true, receipt: true }, { title: 'Wildlife trust', date: d(-15), amount: 100, cause: 'Environment', method: 'Bank transfer', deductible: true }, { title: 'School fundraiser', date: d(-5), amount: 25, cause: 'Education', method: 'Cash', deductible: false }]
  });

  /* ---------- Utility meters ---------- */
  const mRead = (it) => (it.readings || []).filter((r) => r.date && r.value !== '' && r.value != null).sort((a, b) => a.date.localeCompare(b.date));
  const mUse = (it) => { const r = mRead(it); return r.slice(1).map((x, i) => ({ date: x.date, use: +x.value - +r[i].value, days: Math.max(1, E.days(r[i].date, x.date)) })); };
  const mDaily = (it) => { const r = mRead(it); if (r.length < 2) return ''; return (+r[r.length - 1].value - +r[0].value) / Math.max(1, E.days(r[0].date, r[r.length - 1].date)); };
  const meterDraw = (box, it) => {
    const u = mUse(it);
    box.innerHTML = '<div class="card"><div class="card-head"><h3>Consumption per reading</h3></div><div class="card-body">' + (u.length ? E.barChart(u.map((x) => ({ l: U.fmtDay(x.date) + ' (' + x.days + 'd)', v: +x.use.toFixed(2) }))) + '<p class="muted sm">Average ' + E.num(mDaily(it), 2) + ' ' + esc(it.unit || '') + ' per day' + (+it.rate ? ' · about ' + E.money(mDaily(it) * 30 * +it.rate + (+it.standing || 0) * 30) + ' per 30 days' : '') + '</p>' : '<div class="muted">Add at least two readings to see consumption.</div>') + '</div></div>';
  };
  E.define({
    key: 'meters', since: V5, title: 'Utility Meters', noun: 'Meter', icon: 'trend', group: A, desc: 'Electricity, gas and water meter readings with consumption charts, daily averages and cost estimates.',
    sort: 'title', views: ['list', 'table', 'gallery'], titleLabel: 'Meter',
    fields: [
      { k: 'kind', label: 'Utility', type: 'select', def: 'Electricity', options: [['Electricity', 'Electricity', '#d97706'], ['Gas', 'Gas', '#2f5bea'], ['Water', 'Water', '#0891b2'], ['Heat', 'Heat', '#dc2626'], ['Solar', 'Solar generation', '#0f9d76'], ['Other', 'Other', '#64748b']], list: true },
      { k: 'unit', label: 'Unit', type: 'text', def: 'kWh' },
      { k: 'rate', label: 'Price per unit', type: 'money' }, { k: 'standing', label: 'Standing charge per day', type: 'money' },
      { k: 'serial', label: 'Meter number', type: 'text' },
      { k: 'latest', label: 'Latest reading', type: 'number', dec: 2, calc: (it) => { const r = mRead(it); return r.length ? +r[r.length - 1].value : ''; }, list: true },
      { k: 'daily', label: 'Average per day', type: 'number', dec: 2, calc: mDaily, card: true },
      { k: 'monthly', label: 'Estimated cost per 30 days', type: 'money', sum: true, calc: (it) => (+it.rate && mDaily(it) !== '' ? mDaily(it) * 30 * +it.rate + (+it.standing || 0) * 30 : '') },
      { k: 'readings', label: 'Readings', type: 'lines', addLabel: 'Add reading', cols: [{ k: 'date', label: 'Date', type: 'date', w: '160px', def: () => U.today() }, { k: 'value', label: 'Reading', type: 'number', w: '140px' }, { k: 'note', label: 'Note' }], total: (rows) => rows.length + ' readings' },
      { k: 'notes', label: 'Supplier and tariff notes', type: 'longtext', rows: 2 }
    ],
    detailTop: meterDraw,
    onEdit: redrawTop(meterDraw),
    quick: (it, api) => [{ label: 'Add reading', icon: 'plus', primary: true, run: async (x) => { const r = mRead(x); const v = await UI.form({ title: 'New reading for ' + (x.title || 'meter'), ok: 'Save', fields: [{ name: 'value', label: 'Reading' + (x.unit ? ' (' + x.unit + ')' : ''), type: 'number', step: 'any', value: r.length ? r[r.length - 1].value : '' }, { name: 'date', label: 'Date', type: 'date', value: U.today() }], validate: (f) => (f.value == null ? 'Enter a reading' : r.length && +f.value < +r[r.length - 1].value && f.date >= r[r.length - 1].date ? 'That is lower than the last reading' : '') }); if (v) { api.update(x.id, { readings: (x.readings || []).concat({ date: v.date || U.today(), value: v.value }) }, 'Meter reading'); K.shell.render(); } } }],
    samples: () => [{ title: 'Electricity', kind: 'Electricity', unit: 'kWh', rate: 0.28, standing: 0.5, readings: [{ date: d(-90), value: 18240 }, { date: d(-60), value: 18512 }, { date: d(-30), value: 18801 }, { date: U.today(), value: 19066 }] }, { title: 'Water', kind: 'Water', unit: 'm³', rate: 2.1, readings: [{ date: d(-60), value: 412.4 }, { date: U.today(), value: 431.9 }] }]
  });
})();
