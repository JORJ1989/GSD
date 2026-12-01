/* Life, health and home apps. */
(function () {
  'use strict';
  const U = K.util, UI = K.ui, esc = U.esc, E = K.rec;
  const d = (n) => E.addDays(U.today(), n);
  const L = 'Life', H = 'Health', HM = 'Home';
  const nextFrom = (last, every) => (last && +every ? E.addDays(last, +every) : '');
  const dueBadge = (date) => { if (!date) return ''; const n = E.days(U.today(), date); return '<span class="ra-pill" style="--c:' + (n < 0 ? '#dc2626' : n <= 2 ? '#d97706' : '#0f9d76') + '">' + (n < 0 ? Math.abs(n) + 'd overdue' : n === 0 ? 'Today' : 'in ' + n + 'd') + '</span>'; };
  const streak = (log) => { let n = 0, x = U.today(); if (!log[x]) x = d(-1); while (log[x] && n < 3650) { n++; x = E.addDays(x, -1); } return n; };
  const ageOf = (b) => { if (!b) return ''; const x = U.parseYmd(b), n = new Date(); let y = n.getFullYear() - x.getFullYear(); if (n.getMonth() < x.getMonth() || (n.getMonth() === x.getMonth() && n.getDate() < x.getDate())) y--; return y < 1 ? Math.max(0, Math.round(E.days(b, U.today()) / 30.4)) + ' months' : y + ' years'; };

  /* ---------- Journal ---------- */
  const MOODS = [['5', 'Great', '#0f9d76'], ['4', 'Good', '#16a34a'], ['3', 'Okay', '#d97706'], ['2', 'Low', '#ea580c'], ['1', 'Rough', '#dc2626']];
  const jStreak = () => { const s = {}; K.db.all('journal').forEach((x) => { if (x.date) s[x.date] = 1; }); return streak(s); };
  const todayEntry = (api) => { const t = K.db.all('journal').find((x) => x.date === U.today()); if (t) api.open(t.id); else api.create({ date: U.today(), title: U.fmtDay(U.today()) }); };
  E.define({
    key: 'journal', title: 'Journal', noun: 'Entry', plural: 'Entries', icon: 'journal', group: L, wiki: true, desc: 'A private daily journal with moods, prompts, streaks and a calendar.',
    date: 'date', sort: '-date', views: ['list', 'calendar', 'table'], titleLabel: 'Entry title',
    fields: [
      { k: 'date', label: 'Date', type: 'date', def: () => U.today(), list: true },
      { k: 'mood', label: 'Mood', type: 'select', options: MOODS },
      { k: 'place', label: 'Where', type: 'text' },
      { k: 'body', label: 'Entry', type: 'md', rows: 14, placeholder: 'What happened today? What are you thinking about?' },
      { k: 'grateful', label: 'Three good things', type: 'checklist', def: [] },
      { k: 'words', label: 'Words', type: 'number', dec: 0, calc: (it) => (it.body || '').split(/\s+/).filter(Boolean).length }
    ],
    init: () => ({ title: U.fmtDay(U.today()), body: '' }),
    create: (api) => todayEntry(api),
    summary: (l) => [[l.length, 'entries'], [jStreak() + ' day' + (jStreak() === 1 ? '' : 's'), 'streak'], [E.sum(l, (x) => (x.body || '').split(/\s+/).filter(Boolean).length).toLocaleString(), 'words']],
    quick: () => [{ label: 'Prompt', icon: 'refresh', run: () => { const P = ['What made you smile today?', 'What drained your energy?', 'What did you learn?', 'What would make tomorrow great?', 'Who helped you recently?', 'What are you avoiding, and why?', 'Describe a small win.', 'What do you want to remember from this week?']; UI.toast(P[Math.floor(Math.random() * P.length)], { ms: 6000 }); } }],
    menu: (api) => [{ label: "Open today's entry", icon: 'journal', run: () => todayEntry(api) }],
    commands: (api) => [{ title: "Journal: today's entry", icon: 'journal', run: () => { location.hash = '#/journal'; setTimeout(() => todayEntry(api), 0); } }],
    samples: () => [{ title: 'A good start', date: d(-1), mood: '4', body: 'Finished the homepage draft. Long walk at lunch helped.\n\nTomorrow: review with Ana.', grateful: [{ t: 'Sunny walk', d: true }, { t: 'Helpful feedback', d: true }] }]
  });

  /* ---------- Habits ---------- */
  const habitDue = (h, ds) => { const wd = U.parseYmd(ds).getDay(); if (h.freq === 'weekdays') return wd > 0 && wd < 6; if (h.freq === 'weekends') return wd === 0 || wd === 6; return true; };
  const rate = (h, days) => { let due = 0, done = 0; for (let i = 0; i < days; i++) { const ds = d(-i); if (h.start && ds < h.start) break; if (habitDue(h, ds)) { due++; if ((h.log || {})[ds]) done++; } } return due ? (done / due) * 100 : 0; };
  const toggleDay = (api, id, ds) => { const h = api.get(id); const log = Object.assign({}, h.log || {}); if (log[ds]) delete log[ds]; else log[ds] = 1; api.update(id, { log }, 'Check habit'); };
  E.define({
    key: 'habits', title: 'Habits', noun: 'Habit', icon: 'habit', group: L, desc: 'Build habits with a daily check-in grid, streaks and completion rates.',
    views: ['grid', 'list', 'table'], defaultView: 'grid',
    fields: [
      { k: 'freq', label: 'Frequency', type: 'select', def: 'daily', options: [['daily', 'Every day'], ['weekdays', 'Weekdays'], ['weekends', 'Weekends'], ['weekly', 'A few times a week']], list: true },
      { k: 'goal', label: 'Goal', type: 'text', list: true, placeholder: 'e.g. 20 minutes' },
      { k: 'color', label: 'Color', type: 'color', def: '#2f5bea' },
      { k: 'start', label: 'Started', type: 'date', def: () => U.today() },
      { k: 'streak', label: 'Current streak', type: 'number', dec: 0, unit: 'days', calc: (it) => streak(it.log || {}) },
      { k: 'rate', label: 'Last 30 days', type: 'percent', calc: (it) => rate(it, 30) },
      { k: 'why', label: 'Why this habit', type: 'longtext', rows: 2 }
    ],
    badge: (it) => { const s = streak(it.log || {}); return s ? '<span class="badge">🔥 ' + s + '</span>' : ''; },
    summary: (l) => [[l.length, 'habits'], [l.filter((x) => (x.log || {})[U.today()]).length + ' / ' + l.filter((x) => habitDue(x, U.today())).length, 'done today'], [Math.round(l.length ? E.sum(l, (x) => rate(x, 30)) / l.length : 0) + '%', 'average (30 days)']],
    detailTop: (box, it, api) => {
      const draw = () => { const h = api.get(it.id); const days = 84; let cells = ''; const st = U.startOfWeek(U.parseYmd(d(-days + 1)), 1); for (let i = 0; i < days + 7; i++) { const ds = U.ymd(U.addDays(st, i)); if (ds > U.today()) break; cells += '<button class="ra-hcell' + ((h.log || {})[ds] ? ' on' : '') + (habitDue(h, ds) ? '' : ' off') + '" data-ds="' + ds + '" title="' + esc(U.fmtDay(ds)) + '" style="--c:' + esc(h.color || 'var(--accent)') + '"></button>'; } box.innerHTML = '<div class="card"><div class="card-head"><h3>Last 12 weeks</h3><button class="btn sm' + ((h.log || {})[U.today()] ? '' : ' primary') + '" data-today>' + ((h.log || {})[U.today()] ? '✓ Done today' : 'Check in today') + '</button></div><div class="card-body"><div class="ra-heat">' + cells + '</div></div></div>'; };
      box.onclick = (e) => { const c = e.target.closest('[data-ds]'); if (c) { toggleDay(api, it.id, c.dataset.ds); draw(); } if (e.target.closest('[data-today]')) { toggleDay(api, it.id, U.today()); draw(); } };
      draw();
    },
    custom: {
      grid: {
        label: 'Check-in', icon: 'check',
        render(box, list, api) {
          const days = Array.from({ length: 14 }, (_, i) => d(i - 13));
          box.innerHTML = '<div class="page"><div class="ra-hgrid"><table><thead><tr><th></th>' + days.map((ds) => '<th class="' + (ds === U.today() ? 'today' : '') + '">' + U.DAYS[U.parseYmd(ds).getDay()].slice(0, 2) + '<br>' + U.parseYmd(ds).getDate() + '</th>').join('') + '<th>Streak</th><th>30d</th></tr></thead><tbody>' + list.map((h) => '<tr><td class="t"><a href="#/habits/' + h.id + '"><span class="dot" style="background:' + esc(h.color || 'var(--accent)') + '"></span> ' + esc(h.title || 'Untitled') + '</a></td>' + days.map((ds) => '<td><button class="ra-hcell big' + ((h.log || {})[ds] ? ' on' : '') + (habitDue(h, ds) ? '' : ' off') + '" data-h="' + h.id + '" data-ds="' + ds + '" style="--c:' + esc(h.color || 'var(--accent)') + '" aria-label="' + esc(h.title + ' ' + ds) + '"></button></td>').join('') + '<td>' + (streak(h.log || {}) ? '🔥 ' + streak(h.log || {}) : '—') + '</td><td>' + Math.round(rate(h, 30)) + '%</td></tr>').join('') + '</tbody></table></div><p class="muted sm">Click a square to check in. Faded squares are days the habit is not scheduled.</p></div>';
          box.onclick = (e) => { const c = e.target.closest('[data-h]'); if (c) { toggleDay(api, c.dataset.h, c.dataset.ds); K.shell.render(); } };
        }
      }
    },
    samples: () => { const log = (p) => { const o = {}; for (let i = 1; i < 30; i++) if ((i * 7) % p !== 0) o[d(-i)] = 1; return o; }; return [{ title: 'Read', freq: 'daily', goal: '20 minutes', color: '#7c3aed', start: d(-30), log: log(5) }, { title: 'Exercise', freq: 'weekdays', goal: '30 minutes', color: '#0f9d76', start: d(-30), log: log(3) }, { title: 'No phone after 10pm', freq: 'daily', color: '#d97706', start: d(-30), log: log(4) }]; }
  });

  /* ---------- Mood tracker ---------- */
  E.define({
    key: 'mood', title: 'Mood Tracker', noun: 'Check-in', icon: 'smile', group: L, desc: 'Daily mood and energy check-ins with activities, a colour calendar and trends.',
    date: 'date', sort: '-date', views: ['calendar', 'chart', 'list', 'table'], defaultView: 'calendar',
    fields: [
      { k: 'date', label: 'Date', type: 'date', def: () => U.today(), list: true },
      { k: 'mood', label: 'Mood', type: 'select', def: '3', options: MOODS, list: true },
      { k: 'energy', label: 'Energy', type: 'rating', def: 3 },
      { k: 'sleep', label: 'Sleep (hours)', type: 'number', step: 0.5 },
      { k: 'acts', label: 'Activities', type: 'multi', options: ['Work', 'Exercise', 'Friends', 'Family', 'Outdoors', 'Reading', 'Hobby', 'Rest', 'Travel', 'Screens'] },
      { k: 'note', label: 'Note', type: 'longtext', rows: 3 },
      { k: 'score', label: 'Mood score', type: 'number', table: false, calc: (it) => +it.mood || '' }
    ],
    init: () => ({ title: 'Check-in ' + U.fmtDay(U.today()) }),
    color: (it) => (MOODS.find((m) => m[0] === String(it.mood)) || [0, 0, ''])[2],
    calLabel: (it) => ({ 5: '😄', 4: '🙂', 3: '😐', 2: '🙁', 1: '😣' }[it.mood] || '•') + ' ' + (E.opt(E.defs.mood.fields[1], it.mood) || { l: '' }).l,
    summary: (l) => { const r = l.filter((x) => x.date >= d(-30) && x.mood); return [[l.length, 'check-ins'], [r.length ? E.num(E.sum(r, (x) => x.mood) / r.length, 1) + ' / 5' : '—', 'average mood (30 days)'], [r.length ? E.num(E.sum(r, (x) => x.energy) / r.length, 1) + ' / 5' : '—', 'average energy']]; },
    chart: [{ title: 'Mood and energy', type: 'line', x: 'date', y: ['score', 'energy'] }, { title: 'Average mood by activity', render: (l) => { const by = {}; l.forEach((x) => (x.acts || []).forEach((a) => { by[a] = by[a] || [0, 0]; by[a][0] += +x.mood || 0; by[a][1]++; })); return E.barChart(Object.entries(by).map(([a, [s, n]]) => ({ l: a + ' (' + n + ')', v: s / n })).sort((a, b) => b.v - a.v), { max: 5 }); } }],
    samples: () => Array.from({ length: 10 }, (_, i) => ({ title: 'Check-in', date: d(-i * 2), mood: String(3 + ((i * 7) % 3) - (i % 4 === 0 ? 1 : 0)), energy: 2 + (i % 4), sleep: 6.5 + (i % 3) * 0.5, acts: [['Work', 'Exercise'], ['Friends', 'Outdoors'], ['Work', 'Screens'], ['Family', 'Rest']][i % 4] }))
  });

  /* ---------- Books ---------- */
  E.define({
    key: 'books', title: 'Reading List', noun: 'Book', icon: 'books', group: L, desc: 'Books to read, reading now and finished, with progress, ratings and quotes.',
    board: 'status', views: ['board', 'gallery', 'list', 'table', 'chart'], defaultView: 'board', titleLabel: 'Book title',
    fields: [
      { k: 'author', label: 'Author', type: 'text', list: true },
      { k: 'status', label: 'Status', type: 'select', def: 'want', options: [['want', 'Want to read', '#64748b'], ['reading', 'Reading', '#2f5bea'], ['read', 'Finished', '#0f9d76'], ['dnf', 'Abandoned', '#94a3b8']] },
      { k: 'rating', label: 'Rating', type: 'rating', card: true },
      { k: 'genre', label: 'Genre', type: 'select', options: ['Fiction', 'Non-fiction', 'Sci-fi', 'Fantasy', 'Mystery', 'Biography', 'History', 'Business', 'Self-help', 'Poetry', 'Other'] },
      { k: 'pages', label: 'Pages', type: 'number', dec: 0, sum: true, sumLabel: 'pages' },
      { k: 'page', label: 'Current page', type: 'number', dec: 0 },
      { k: 'progress', label: 'Progress', type: 'progress', calc: (it) => (it.status === 'read' ? 100 : +it.pages ? U.clamp(((+it.page || 0) / it.pages) * 100, 0, 100) : 0) },
      { k: 'format', label: 'Format', type: 'select', options: ['Paper', 'E-book', 'Audiobook'] },
      { k: 'started', label: 'Started', type: 'date' }, { k: 'finished', label: 'Finished', type: 'date' },
      { k: 'notes', label: 'Notes and quotes', type: 'md', rows: 5 }
    ],
    onMove: (it, v) => (v === 'read' ? { finished: it.finished || U.today() } : v === 'reading' ? { started: it.started || U.today() } : null),
    cardExtra: (it) => (it.status === 'reading' && +it.pages ? E.bar(((+it.page || 0) / it.pages) * 100) : it.rating ? E.stars(it.rating) : ''),
    summary: (l) => { const y = String(new Date().getFullYear()); const r = l.filter((x) => x.status === 'read' && (x.finished || '').startsWith(y)); return [[r.length, 'read this year'], [E.sum(r, (x) => x.pages).toLocaleString(), 'pages this year'], [l.filter((x) => x.status === 'reading').length, 'reading now'], [l.filter((x) => x.status === 'want').length, 'to read']]; },
    chart: [{ title: 'Books by genre', type: 'bar', by: 'genre' }],
    cover: (it) => '<span class="ra-bookcover"><b>' + esc(it.title || '') + '</b><i>' + esc(it.author || '') + '</i></span>',
    color: (it) => U.colorList[Math.abs([...(it.title || 'x')].reduce((a, c) => a + c.charCodeAt(0), 0)) % U.colorList.length],
    samples: () => [{ title: 'Project Hail Mary', author: 'Andy Weir', status: 'reading', pages: 476, page: 210, genre: 'Sci-fi', started: d(-8) }, { title: 'Atomic Habits', author: 'James Clear', status: 'read', rating: 4, pages: 320, genre: 'Self-help', finished: d(-30) }, { title: 'The Overstory', author: 'Richard Powers', status: 'want', genre: 'Fiction', pages: 502 }]
  });

  /* ---------- Watchlist ---------- */
  E.define({
    key: 'watchlist', title: 'Watchlist', noun: 'Title', icon: 'film', group: L, desc: 'Movies and series to watch, with progress, ratings and where to stream them.',
    board: 'status', views: ['gallery', 'board', 'list', 'table'], defaultView: 'gallery',
    fields: [
      { k: 'kind', label: 'Type', type: 'select', def: 'movie', options: [['movie', 'Movie'], ['series', 'Series'], ['doc', 'Documentary']], list: true },
      { k: 'status', label: 'Status', type: 'select', def: 'want', options: [['want', 'Want to watch', '#64748b'], ['watching', 'Watching', '#2f5bea'], ['watched', 'Watched', '#0f9d76'], ['dropped', 'Dropped', '#94a3b8']] },
      { k: 'rating', label: 'Rating', type: 'rating', card: true },
      { k: 'year', label: 'Year', type: 'text', list: true },
      { k: 'genre', label: 'Genre', type: 'multi', options: ['Drama', 'Comedy', 'Action', 'Thriller', 'Sci-fi', 'Animation', 'Horror', 'Romance', 'Documentary'] },
      { k: 'where', label: 'Where to watch', type: 'text' },
      { k: 'season', label: 'Season / episode', type: 'text', when: (it) => it.kind === 'series' },
      { k: 'rec', label: 'Recommended by', type: 'text' },
      { k: 'notes', label: 'Thoughts', type: 'longtext', rows: 3 }
    ],
    cover: (it) => '<span style="font-size:34px">' + ({ movie: '🎬', series: '📺', doc: '🎥' }[it.kind] || '🎬') + '</span>',
    samples: () => [{ title: 'Arrival', kind: 'movie', status: 'watched', rating: 5, year: '2016', genre: ['Sci-fi', 'Drama'] }, { title: 'The Bear', kind: 'series', status: 'watching', year: '2022', genre: ['Comedy', 'Drama'], season: 'S2 E4' }, { title: 'My Octopus Teacher', kind: 'doc', status: 'want', year: '2020', genre: ['Documentary'] }]
  });

  /* ---------- Recipes ---------- */
  const toShopping = (title, rows) => { const s = K.db.create('shopping', { title, items: rows.filter((r) => r.item).map((r) => ({ t: [r.qty, r.unit, r.item].filter((x) => x !== '' && x != null).join(' '), d: false })) }); UI.toast('Shopping list created'); return s; };
  E.define({
    key: 'recipes', title: 'Recipes', noun: 'Recipe', icon: 'chef', group: L, desc: 'Your cookbook: ingredients, steps, scaling and one-click shopping lists.',
    views: ['gallery', 'list', 'table'], defaultView: 'gallery',
    fields: [
      { k: 'cuisine', label: 'Cuisine', type: 'select', options: ['Italian', 'Asian', 'Mexican', 'Indian', 'Mediterranean', 'American', 'French', 'Middle Eastern', 'Other'], list: true },
      { k: 'course', label: 'Course', type: 'select', options: ['Breakfast', 'Lunch', 'Dinner', 'Side', 'Dessert', 'Snack', 'Drink'] },
      { k: 'servings', label: 'Servings', type: 'number', def: 2, dec: 0 },
      { k: 'prep', label: 'Prep (min)', type: 'duration' }, { k: 'cook', label: 'Cook (min)', type: 'duration' },
      { k: 'total', label: 'Total time', type: 'duration', calc: (it) => (+it.prep || 0) + (+it.cook || 0), card: true },
      { k: 'rating', label: 'Rating', type: 'rating', card: true },
      { k: 'diet', label: 'Diet', type: 'multi', options: ['Vegetarian', 'Vegan', 'Gluten-free', 'Dairy-free', 'Quick', 'Batch cook'] },
      { k: 'source', label: 'Source', type: 'url' },
      { k: 'ingredients', label: 'Ingredients', type: 'lines', addLabel: 'Add ingredient', cols: [{ k: 'qty', label: 'Qty', type: 'number', w: '80px' }, { k: 'unit', label: 'Unit', w: '90px' }, { k: 'item', label: 'Ingredient' }] },
      { k: 'steps', label: 'Method', type: 'md', rows: 8, preview: true }
    ],
    quick: (it, api) => [
      { label: 'Scale', icon: 'sliders', run: async (x) => { const v = await UI.form({ title: 'Scale recipe', ok: 'Scale', fields: [{ name: 's', label: 'Servings (now ' + (x.servings || 1) + ')', type: 'number', value: x.servings || 1 }] }); if (!v || !+v.s) return; const f = +v.s / (+x.servings || 1); api.update(x.id, { servings: +v.s, ingredients: (x.ingredients || []).map((r) => Object.assign({}, r, { qty: r.qty === '' || r.qty == null ? r.qty : Math.round(+r.qty * f * 100) / 100 })) }, 'Scale recipe'); K.shell.render(); } },
      { label: 'Shopping list', icon: 'cart', run: (x) => { const s = toShopping('For ' + (x.title || 'recipe'), x.ingredients || []); K.db.link('recipes:' + x.id, 'shopping:' + s.id); } }
    ],
    cover: (it) => '<span style="font-size:34px">' + ({ Breakfast: '🍳', Dessert: '🍰', Drink: '🍹', Snack: '🥨', Side: '🥗' }[it.course] || '🍲') + '</span>',
    samples: () => [{ title: 'Weeknight pasta', cuisine: 'Italian', course: 'Dinner', servings: 2, prep: 10, cook: 15, rating: 4, diet: ['Vegetarian', 'Quick'], ingredients: [{ qty: 200, unit: 'g', item: 'spaghetti' }, { qty: 2, unit: 'cloves', item: 'garlic' }, { qty: 400, unit: 'g', item: 'tinned tomatoes' }, { qty: 1, unit: 'handful', item: 'basil' }], steps: '1. Boil the pasta.\n2. Fry garlic in olive oil, add tomatoes, simmer 10 minutes.\n3. Toss with pasta and basil.' }, { title: 'Overnight oats', cuisine: 'Other', course: 'Breakfast', servings: 1, prep: 5, ingredients: [{ qty: 50, unit: 'g', item: 'oats' }, { qty: 120, unit: 'ml', item: 'milk' }, { qty: 1, unit: 'tbsp', item: 'chia seeds' }], steps: 'Mix, refrigerate overnight, top with fruit.' }]
  });

  /* ---------- Meal planner ---------- */
  const MEALS = ['Breakfast', 'Lunch', 'Dinner', 'Snack'];
  const mst = { week: null };
  E.define({
    key: 'meals', title: 'Meal Planner', noun: 'Meal', icon: 'meal', group: L, desc: 'Plan the week’s meals from your recipes and build the shopping list automatically.',
    date: 'date', sort: 'date', views: ['week', 'list', 'table', 'calendar'], defaultView: 'week',
    fields: [
      { k: 'date', label: 'Date', type: 'date', def: () => U.today(), list: true },
      { k: 'meal', label: 'Meal', type: 'select', def: 'Dinner', options: MEALS, list: true },
      { k: 'recipe', label: 'Recipe', type: 'ref', col: 'recipes' },
      { k: 'people', label: 'People', type: 'number', def: 2, dec: 0 },
      { k: 'notes', label: 'Notes', type: 'longtext', rows: 2 }
    ],
    custom: {
      week: {
        label: 'Week', icon: 'calendar',
        render(box, list, api) {
          const s = mst.week ? U.parseYmd(mst.week) : U.startOfWeek(new Date(), 1);
          const days = Array.from({ length: 7 }, (_, i) => U.ymd(U.addDays(s, i)));
          box.innerHTML = '<div class="page"><div class="ra-calbar"><button class="icon-btn" data-w="-7" title="Previous week" aria-label="Previous week">' + K.icon('left') + '</button><b>Week of ' + esc(U.fmtDay(days[0])) + '</b><button class="icon-btn" data-w="7" title="Next week" aria-label="Next week">' + K.icon('right') + '</button><button class="btn sm" data-w="0">This week</button><span class="grow"></span><button class="btn sm" data-shop>' + K.icon('cart') + 'Shopping list for this week</button></div><div class="ra-week"><div></div>' + days.map((ds) => '<div class="ra-wkh' + (ds === U.today() ? ' today' : '') + '">' + U.DAYS[U.parseYmd(ds).getDay()] + ' ' + U.parseYmd(ds).getDate() + '</div>').join('') +
            MEALS.map((m) => '<div class="ra-wkm">' + m + '</div>' + days.map((ds) => { const its = list.filter((x) => x.date === ds && x.meal === m); return '<div class="ra-wkc" data-d="' + ds + '" data-m="' + m + '">' + its.map((x) => '<a href="#/meals/' + x.id + '">' + esc(x.title || (x.recipe && K.db.get('recipes', x.recipe) ? K.db.get('recipes', x.recipe).title : 'Meal')) + '</a>').join('') + '<button class="ra-wkadd" title="Add ' + m.toLowerCase() + '">+</button></div>'; }).join('')).join('') + '</div></div>';
          box.onclick = async (e) => {
            const w = e.target.closest('[data-w]'); if (w) { const n = +w.dataset.w; mst.week = n ? U.ymd(U.addDays(s, n)) : null; return K.shell.render(); }
            const a = e.target.closest('.ra-wkadd'); if (a) { const c = a.parentElement; const rs = K.db.all('recipes'); const v = await UI.form({ title: 'Add ' + c.dataset.m.toLowerCase() + ' · ' + U.fmtDay(c.dataset.d), ok: 'Add', fields: [{ name: 'r', label: 'Recipe', type: 'select', options: [{ value: '', label: '— none —' }].concat(rs.map((r) => ({ value: r.id, label: r.title }))) }, { name: 't', label: 'Or describe the meal', type: 'text' }] }); if (!v || (!v.r && !v.t)) return; api.create({ date: c.dataset.d, meal: c.dataset.m, recipe: v.r, title: v.t || (v.r ? K.db.get('recipes', v.r).title : '') }, false); }
            if (e.target.closest('[data-shop]')) { const rows = []; list.filter((x) => days.includes(x.date) && x.recipe).forEach((x) => { const r = K.db.get('recipes', x.recipe); if (r) (r.ingredients || []).forEach((g) => rows.push(Object.assign({}, g, { qty: g.qty && r.servings ? Math.round((+g.qty * (+x.people || r.servings)) / r.servings * 100) / 100 : g.qty }))); }); if (!rows.length) return UI.toast('No recipes planned this week'); const s2 = toShopping('Groceries · week of ' + U.fmtDay(days[0]), rows); location.hash = '#/shopping/' + s2.id; }
          };
        }
      }
    },
    samples: () => [{ title: 'Weeknight pasta', date: U.today(), meal: 'Dinner', people: 2 }, { title: 'Overnight oats', date: d(1), meal: 'Breakfast', people: 1 }]
  });

  /* ---------- Shopping lists ---------- */
  E.define({
    key: 'shopping', title: 'Shopping Lists', noun: 'List', icon: 'cart', group: L, desc: 'Check-off shopping lists by store, built by hand or from recipes and meal plans.',
    views: ['list', 'table'],
    fields: [
      { k: 'store', label: 'Store', type: 'text', list: true },
      { k: 'budget', label: 'Budget', type: 'money' },
      { k: 'left', label: 'Items left', type: 'number', dec: 0, calc: (it) => (it.items || []).filter((x) => !x.d).length },
      { k: 'items', label: 'Items', type: 'checklist', def: [] }
    ],
    badge: (it) => { const n = (it.items || []).filter((x) => !x.d).length; return n ? '<span class="badge">' + n + ' left</span>' : '<span class="ra-pill" style="--c:#0f9d76">Done</span>'; },
    quick: (it, api) => [{ label: 'Uncheck all', icon: 'refresh', run: (x) => { api.update(x.id, { items: (x.items || []).map((i) => Object.assign({}, i, { d: false })) }, 'Reset list'); K.shell.render(); } }],
    samples: () => [{ title: 'Weekly groceries', store: 'Market', items: [{ t: 'Milk', d: false }, { t: 'Eggs', d: true }, { t: 'Spinach', d: false }, { t: 'Coffee', d: false }] }]
  });

  /* ---------- Trips ---------- */
  E.define({
    key: 'trips', title: 'Trips', noun: 'Trip', icon: 'plane', group: L, desc: 'Plan trips with dates, budgets, day-by-day itineraries and bookings.',
    date: 'start', end: 'end', board: 'status', sort: 'start', views: ['list', 'timeline', 'calendar', 'board', 'table'],
    fields: [
      { k: 'dest', label: 'Destination', type: 'text', list: true },
      { k: 'start', label: 'Start', type: 'date', def: () => d(30) }, { k: 'end', label: 'End', type: 'date', def: () => d(35) },
      { k: 'days', label: 'Days', type: 'number', dec: 0, calc: (it) => (it.start && it.end ? E.days(it.start, it.end) + 1 : '') },
      { k: 'status', label: 'Status', type: 'select', def: 'idea', options: [['idea', 'Idea', '#94a3b8'], ['planning', 'Planning', '#d97706'], ['booked', 'Booked', '#2f5bea'], ['done', 'Done', '#0f9d76']] },
      { k: 'budget', label: 'Budget', type: 'money', sum: true },
      { k: 'spent', label: 'Bookings total', type: 'money', sum: true, calc: (it) => E.sum(it.bookings || [], (r) => r.cost) },
      { k: 'who', label: 'Travelling with', type: 'text' },
      { k: 'itinerary', label: 'Itinerary', type: 'lines', addLabel: 'Add plan', cols: [{ k: 'date', label: 'Day', type: 'date', w: '140px' }, { k: 'time', label: 'Time', type: 'time', w: '100px' }, { k: 'what', label: 'Plan' }, { k: 'where', label: 'Where' }] },
      { k: 'bookings', label: 'Bookings', type: 'lines', addLabel: 'Add booking', cols: [{ k: 'kind', label: 'Type', type: 'select', options: ['Flight', 'Train', 'Hotel', 'Car', 'Activity', 'Other'], w: '110px' }, { k: 'ref', label: 'Details / confirmation' }, { k: 'cost', label: 'Cost', type: 'money', w: '110px' }, { k: 'paid', label: 'Paid', type: 'check', w: '60px' }], total: (rows, it) => 'Booked <b>' + E.money(E.sum(rows, (r) => r.cost)) + '</b>' + (it && it.budget ? ' of ' + E.money(it.budget) + ' budget' : '') },
      { k: 'notes', label: 'Notes', type: 'md', rows: 4 }
    ],
    badge: (it) => (it.start && it.start >= U.today() ? '<span class="badge">in ' + E.days(U.today(), it.start) + 'd</span>' : ''),
    quick: (it) => [{ label: 'Packing list', icon: 'bag', run: (x) => { const p = K.db.create('packing', { title: 'Packing · ' + (x.title || x.dest || 'trip'), trip: x.id, items: [] }); location.hash = '#/packing/' + p.id; } }],
    samples: () => [{ title: 'Lisbon long weekend', dest: 'Lisbon, Portugal', start: d(24), end: d(27), status: 'booked', budget: 900, who: 'Sam', itinerary: [{ date: d(24), time: '18:00', what: 'Check in, dinner in Alfama', where: 'Alfama' }, { date: d(25), time: '10:00', what: 'Tram 28 and Castelo', where: 'Castelo de São Jorge' }], bookings: [{ kind: 'Flight', ref: 'TP 1351', cost: 220, paid: true }, { kind: 'Hotel', ref: '3 nights', cost: 390, paid: false }] }]
  });

  /* ---------- Packing lists ---------- */
  const PACK = { Essentials: ['Passport / ID', 'Wallet and cards', 'Phone and charger', 'Keys', 'Medication'], Beach: ['Swimsuit', 'Sunscreen', 'Sunglasses', 'Hat', 'Sandals', 'Beach towel'], City: ['Comfortable shoes', 'Day bag', 'Umbrella', 'Power bank'], Business: ['Laptop and charger', 'Smart outfit', 'Business cards', 'Notebook'], Hiking: ['Boots', 'Rain jacket', 'Water bottle', 'First-aid kit', 'Map', 'Snacks'], Winter: ['Warm coat', 'Gloves', 'Scarf', 'Thermal layers'] };
  E.define({
    key: 'packing', title: 'Packing Lists', noun: 'Packing list', icon: 'bag', group: L, desc: 'Reusable packing lists with templates for every kind of trip.',
    views: ['list', 'table'],
    fields: [
      { k: 'trip', label: 'Trip', type: 'ref', col: 'trips' },
      { k: 'packed', label: 'Packed', type: 'progress', calc: (it) => { const l = (it.items || []).filter((x) => x.t); return l.length ? (l.filter((x) => x.d).length / l.length) * 100 : 0; } },
      { k: 'items', label: 'Items', type: 'checklist', def: [] }
    ],
    cardExtra: () => '',
    quick: (it, api) => [{ label: 'Add template', icon: 'plus', run: async (x) => { const v = await UI.form({ title: 'Add items from a template', ok: 'Add', fields: Object.keys(PACK).map((k) => ({ name: k, label: k + ' (' + PACK[k].length + ')', type: 'checkbox', value: k === 'Essentials' })) }); if (!v) return; const have = new Set((x.items || []).map((i) => i.t.toLowerCase())); const add = Object.keys(PACK).filter((k) => v[k]).flatMap((k) => PACK[k]).filter((t) => !have.has(t.toLowerCase())).map((t) => ({ t, d: false })); api.update(x.id, { items: (x.items || []).concat(add) }, 'Add template'); K.shell.render(); } }],
    samples: () => [{ title: 'Weekend away', items: PACK.Essentials.concat(PACK.City).map((t, i) => ({ t, d: i < 3 })) }]
  });

  /* ---------- Gifts ---------- */
  E.define({
    key: 'gifts', title: 'Gift Planner', noun: 'Gift', icon: 'gift', group: L, desc: 'Gift ideas per person and occasion, with budgets and status.',
    board: 'status', date: 'date', views: ['board', 'list', 'table', 'calendar'], defaultView: 'board', titleLabel: 'Gift idea',
    fields: [
      { k: 'for', label: 'For', type: 'text', list: true },
      { k: 'contact', label: 'Contact', type: 'ref', col: 'contacts' },
      { k: 'occasion', label: 'Occasion', type: 'select', options: ['Birthday', 'Holiday', 'Anniversary', 'Wedding', 'Thank you', 'Other'], list: true },
      { k: 'date', label: 'Needed by', type: 'date', due: 7 },
      { k: 'price', label: 'Price', type: 'money', sum: true },
      { k: 'status', label: 'Status', type: 'select', def: 'idea', options: [['idea', 'Idea', '#94a3b8'], ['bought', 'Bought', '#2f5bea'], ['wrapped', 'Wrapped', '#7c3aed'], ['given', 'Given', '#0f9d76']] },
      { k: 'url', label: 'Where to buy', type: 'url' },
      { k: 'notes', label: 'Notes', type: 'longtext', rows: 2 }
    ],
    samples: () => [{ title: 'Pottery class voucher', for: 'Ana', occasion: 'Birthday', date: d(18), price: 65, status: 'idea' }, { title: 'Board game', for: 'Marcus', occasion: 'Holiday', date: d(28), price: 40, status: 'bought' }]
  });

  /* ---------- Password vault (encrypted) ---------- */
  const enc = new TextEncoder(), dec = new TextDecoder();
  const b64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf)));
  const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
  const V = { key: null };
  const hasCrypto = () => !!(window.crypto && crypto.subtle);
  const deriveKey = async (pw, salt) => crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: 200000, hash: 'SHA-256' }, await crypto.subtle.importKey('raw', enc.encode(pw), 'PBKDF2', false, ['deriveKey']), { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  const seal = async (obj) => { const iv = crypto.getRandomValues(new Uint8Array(12)); return { iv: b64(iv), data: b64(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, V.key, enc.encode(JSON.stringify(obj)))) }; };
  const open = async (box) => (box && box.data ? JSON.parse(dec.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(box.iv) }, V.key, unb64(box.data)))) : {});
  const genPw = (n = 20) => { const s = 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789!@#$%^&*-_=+?'; const r = crypto.getRandomValues(new Uint32Array(n)); return Array.from(r, (x) => s[x % s.length]).join(''); };
  const unlockUi = (box, after) => {
    const setup = !K.db.settings.vault;
    box.innerHTML = '<div class="card ra-vault"><div class="card-body"><h3>' + (setup ? 'Create a master password' : 'Vault locked') + '</h3><p class="muted sm">' + (setup ? 'Passwords and notes are encrypted with AES-256 using a key made from this password (PBKDF2, 200,000 rounds). It is never stored. If you forget it, the secrets cannot be recovered.' : 'Enter your master password to view and edit secrets.') + '</p><form class="btn-row" onsubmit="return false"><input class="inp" type="password" data-pw placeholder="Master password" autocomplete="current-password" style="max-width:280px">' + (setup ? '<input class="inp" type="password" data-pw2 placeholder="Repeat password" style="max-width:220px">' : '') + '<button class="btn primary" data-go>' + (setup ? 'Create vault' : 'Unlock') + '</button></form></div></div>';
    const go = async () => {
      if (!hasCrypto()) return UI.toast('This browser does not offer encryption here', { error: true });
      const pw = box.querySelector('[data-pw]').value;
      if (setup) { if (pw.length < 8) return UI.toast('Use at least 8 characters', { error: true }); if (pw !== box.querySelector('[data-pw2]').value) return UI.toast('Passwords do not match', { error: true }); const salt = crypto.getRandomValues(new Uint8Array(16)); V.key = await deriveKey(pw, salt); K.db.setSetting('vault', { salt: b64(salt), check: await seal({ ok: true }) }); UI.toast('Vault created'); return after(); }
      try { V.key = await deriveKey(pw, unb64(K.db.settings.vault.salt)); await open(K.db.settings.vault.check); after(); } catch (e) { V.key = null; UI.toast('Wrong password', { error: true }); }
    };
    box.querySelector('[data-go]').onclick = go;
    setTimeout(() => { const i = box.querySelector('[data-pw]'); if (i) i.focus(); }, 50);
  };
  E.define({
    key: 'vault', title: 'Password Vault', noun: 'Login', icon: 'lock', group: L, desc: 'Encrypted logins and secure notes, unlocked with a master password that never leaves this device.',
    views: ['list', 'table'], sort: 'title',
    fields: [
      { k: 'user', label: 'Username or email', type: 'text', list: true },
      { k: 'url', label: 'Website', type: 'url' },
      { k: 'category', label: 'Category', type: 'select', options: ['Login', 'Bank', 'Email', 'Social', 'Work', 'Wi-Fi', 'Software licence', 'Secure note'] },
      { k: 'changed', label: 'Password changed', type: 'date' }
    ],
    detail: (box, it, api) => {
      const draw = async () => {
        if (!V.key) return unlockUi(box, draw);
        let sec; try { sec = await open(api.get(it.id).secret); } catch (e) { box.innerHTML = '<div class="err">Could not decrypt this item with the current key.</div>'; return; }
        box.innerHTML = '<div class="card"><div class="card-head"><h3>' + K.icon('lock') + ' Encrypted</h3><button class="btn sm" data-lock>Lock vault</button></div><div class="card-body form-grid"><label class="field full"><span>Password</span><div class="ra-ref"><input class="inp" type="password" data-s="password" value="' + esc(sec.password || '') + '" autocomplete="off"><button class="btn sm" data-show>Show</button><button class="btn sm" data-copy>' + K.icon('copy') + 'Copy</button><button class="btn sm" data-gen>Generate</button></div></label><label class="field full"><span>Secure notes</span><textarea class="inp" rows="4" data-s="notes">' + esc(sec.notes || '') + '</textarea></label><div class="field full muted sm" data-strength></div></div></div>';
        const pw = box.querySelector('[data-s="password"]');
        const strength = () => { const v = pw.value; const bits = Math.round(v.length * Math.log2(Math.max(2, (/[a-z]/.test(v) ? 26 : 0) + (/[A-Z]/.test(v) ? 26 : 0) + (/\d/.test(v) ? 10 : 0) + (/[^\w]/.test(v) ? 32 : 0)))); box.querySelector('[data-strength]').textContent = v ? 'Strength: about ' + bits + ' bits (' + (bits >= 80 ? 'strong' : bits >= 60 ? 'good' : bits >= 40 ? 'fair' : 'weak') + ')' : ''; };
        const save = U.debounce(async () => { const patch = { secret: await seal({ password: pw.value, notes: box.querySelector('[data-s="notes"]').value }) }; if (pw.value !== (sec.password || '')) { patch.changed = U.today(); sec.password = pw.value; } api.update(it.id, patch, 'Edit secret'); }, 400);
        box.querySelectorAll('[data-s]').forEach((x) => x.addEventListener('input', () => { strength(); save(); }));
        box.querySelector('[data-show]').onclick = (e) => { pw.type = pw.type === 'password' ? 'text' : 'password'; e.target.textContent = pw.type === 'password' ? 'Show' : 'Hide'; };
        box.querySelector('[data-copy]').onclick = () => { (K.copyText || ((t) => navigator.clipboard.writeText(t)))(pw.value); setTimeout(() => { if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText('').catch(() => {}); }, 30000); };
        box.querySelector('[data-gen]').onclick = () => { pw.value = genPw(); pw.type = 'text'; strength(); save(); };
        box.querySelector('[data-lock]').onclick = () => { V.key = null; K.shell.render(); };
        strength();
      };
      draw();
    },
    menu: () => [{ label: 'Lock vault', icon: 'lock', run: () => { V.key = null; K.shell.render(); UI.toast('Vault locked'); } }],
    samples: () => [{ title: 'Email', user: 'me@example.com', url: 'mail.example.com', category: 'Email' }, { title: 'Home Wi-Fi', user: 'HomeNet', category: 'Wi-Fi' }]
  });

  /* ================= Health ================= */
  E.define({
    key: 'workouts', title: 'Workouts', noun: 'Workout', icon: 'dumbbell', group: H, desc: 'Log workouts, sets, reps and distances, and watch your training trends.',
    date: 'date', sort: '-date', views: ['list', 'table', 'calendar', 'chart'],
    fields: [
      { k: 'date', label: 'Date', type: 'date', def: () => U.today(), list: true },
      { k: 'kind', label: 'Type', type: 'select', def: 'Strength', options: [['Strength', 'Strength', '#7c3aed'], ['Run', 'Run', '#0f9d76'], ['Cycle', 'Cycle', '#0891b2'], ['Swim', 'Swim', '#2f5bea'], ['Yoga', 'Yoga', '#db2777'], ['HIIT', 'HIIT', '#dc2626'], ['Walk', 'Walk', '#16a34a'], ['Other', 'Other', '#64748b']], list: true },
      { k: 'minutes', label: 'Duration (min)', type: 'duration', sum: true },
      { k: 'distance', label: 'Distance (km)', type: 'number', sum: true, unit: 'km' },
      { k: 'calories', label: 'Calories', type: 'number', dec: 0, sum: true },
      { k: 'effort', label: 'Effort', type: 'rating' },
      { k: 'volume', label: 'Volume (kg)', type: 'number', dec: 0, calc: (it) => E.sum(it.sets || [], (r) => (+r.sets || 0) * (+r.reps || 0) * (+r.weight || 0)) },
      { k: 'sets', label: 'Exercises', type: 'lines', addLabel: 'Add exercise', cols: [{ k: 'ex', label: 'Exercise' }, { k: 'sets', label: 'Sets', type: 'number', w: '70px', def: 3 }, { k: 'reps', label: 'Reps', type: 'number', w: '70px', def: 10 }, { k: 'weight', label: 'Weight (kg)', type: 'number', w: '100px' }], total: (rows) => 'Volume <b>' + E.num(E.sum(rows, (r) => (+r.sets || 0) * (+r.reps || 0) * (+r.weight || 0)), 0) + ' kg</b>' },
      { k: 'notes', label: 'Notes', type: 'longtext', rows: 2 }
    ],
    summary: (l) => { const wk = U.ymd(U.startOfWeek(new Date(), 1)); const w = l.filter((x) => x.date >= wk); return [[w.length, 'this week'], [E.dur(E.sum(w, (x) => x.minutes)), 'active this week'], [E.num(E.sum(l.filter((x) => (x.date || '').startsWith(U.today().slice(0, 7))), (x) => x.distance), 1) + ' km', 'this month']]; },
    chart: [{ title: 'Minutes per workout', type: 'line', x: 'date', y: ['minutes'] }, { title: 'Workouts by type', type: 'bar', by: 'kind' }],
    calLabel: (it) => (it.kind || '') + (it.minutes ? ' ' + E.dur(it.minutes) : ''),
    samples: () => [{ title: 'Upper body', date: d(-1), kind: 'Strength', minutes: 50, effort: 4, sets: [{ ex: 'Bench press', sets: 4, reps: 8, weight: 60 }, { ex: 'Rows', sets: 4, reps: 10, weight: 45 }] }, { title: 'Easy run', date: d(-2), kind: 'Run', minutes: 32, distance: 5.4, calories: 380, effort: 3 }, { title: 'Yoga flow', date: d(-4), kind: 'Yoga', minutes: 25, effort: 2 }]
  });

  E.define({
    key: 'health', title: 'Health Log', noun: 'Log entry', plural: 'Log entries', icon: 'heart', group: H, desc: 'Weight, sleep, water, steps, blood pressure and heart rate over time.',
    date: 'date', sort: '-date', views: ['table', 'chart', 'list', 'calendar'], defaultView: 'table',
    fields: [
      { k: 'date', label: 'Date', type: 'date', def: () => U.today(), list: true },
      { k: 'weight', label: 'Weight (kg)', type: 'number', step: 0.1, list: true },
      { k: 'sleep', label: 'Sleep (h)', type: 'number', step: 0.25 },
      { k: 'water', label: 'Water (glasses)', type: 'number', dec: 0 },
      { k: 'steps', label: 'Steps', type: 'number', dec: 0 },
      { k: 'sys', label: 'BP systolic', type: 'number', dec: 0 }, { k: 'dia', label: 'BP diastolic', type: 'number', dec: 0 },
      { k: 'hr', label: 'Resting heart rate', type: 'number', dec: 0 },
      { k: 'notes', label: 'Notes', type: 'longtext', rows: 2 }
    ],
    init: () => ({ title: U.fmtDay(U.today()) }),
    summary: (l) => { const s = l.slice().sort((a, b) => (a.date < b.date ? 1 : -1)); const last = (k) => { const x = s.find((y) => y[k] !== '' && y[k] != null); return x ? x[k] : '—'; }; const r = s.filter((x) => x.date >= d(-7)); return [[last('weight') + ' kg', 'latest weight'], [r.filter((x) => x.sleep).length ? E.num(E.sum(r, (x) => x.sleep) / r.filter((x) => x.sleep).length, 1) + ' h' : '—', 'avg sleep (7 days)'], [r.filter((x) => x.steps).length ? E.num(E.sum(r, (x) => x.steps) / r.filter((x) => x.steps).length, 0) : '—', 'avg steps (7 days)']]; },
    chart: [{ title: 'Weight', type: 'line', x: 'date', y: ['weight'] }, { title: 'Sleep and water', type: 'line', x: 'date', y: ['sleep', 'water'] }, { title: 'Steps', type: 'line', x: 'date', y: ['steps'] }],
    samples: () => Array.from({ length: 8 }, (_, i) => ({ title: U.fmtDay(d(-i * 3)), date: d(-i * 3), weight: +(72.4 + i * 0.25).toFixed(1), sleep: 7 + ((i % 3) - 1) * 0.5, water: 6 + (i % 3), steps: 7000 + ((i * 1373) % 4000), hr: 60 + (i % 4) }))
  });

  const daysLeft = (it) => (+it.perDay ? Math.floor((+it.stock || 0) / +it.perDay) : '');
  E.define({
    key: 'meds', title: 'Medications', noun: 'Medication', icon: 'pill', group: H, desc: 'Medications and supplements with schedules, doses taken, stock and refill reminders.',
    date: 'refill', views: ['list', 'table', 'calendar'],
    fields: [
      { k: 'dose', label: 'Dose', type: 'text', list: true },
      { k: 'form', label: 'Form', type: 'select', options: ['Tablet', 'Capsule', 'Liquid', 'Inhaler', 'Injection', 'Drops', 'Cream', 'Supplement'] },
      { k: 'times', label: 'When', type: 'text', list: true, placeholder: '08:00, 20:00' },
      { k: 'perDay', label: 'Doses per day', type: 'number', def: 1 },
      { k: 'stock', label: 'Doses in stock', type: 'number', dec: 0 },
      { k: 'left', label: 'Days of stock left', type: 'number', dec: 0, calc: daysLeft },
      { k: 'refill', label: 'Refill by', type: 'date', due: 7 },
      { k: 'prescriber', label: 'Prescribed by', type: 'text' },
      { k: 'active', label: 'Currently taking', type: 'check', def: true },
      { k: 'notes', label: 'Notes and side effects', type: 'longtext', rows: 3 }
    ],
    badge: (it) => { const t = (it.log || {})[U.today()] || 0; const n = +it.perDay || 1; return '<span class="ra-pill" style="--c:' + (t >= n ? '#0f9d76' : '#64748b') + '">' + t + '/' + n + ' today</span>'; },
    quick: (it, api) => [{ label: 'Taken', icon: 'check', primary: true, run: (x) => { const log = Object.assign({}, x.log || {}); log[U.today()] = (log[U.today()] || 0) + 1; api.update(x.id, { log, stock: x.stock === '' || x.stock == null ? x.stock : Math.max(0, +x.stock - 1) }, 'Log dose'); UI.toast('Dose logged at ' + U.hm(new Date())); K.shell.render(); } }],
    summary: (l) => [[l.filter((x) => x.active).length, 'active'], [l.filter((x) => x.active && ((x.log || {})[U.today()] || 0) < (+x.perDay || 1)).length, 'still to take today'], [l.filter((x) => x.refill && x.refill <= d(7)).length, 'refills due within a week']],
    samples: () => [{ title: 'Vitamin D', dose: '1000 IU', form: 'Supplement', times: '08:00', perDay: 1, stock: 48, active: true }, { title: 'Antihistamine', dose: '10 mg', form: 'Tablet', times: 'As needed', perDay: 1, stock: 6, refill: d(5), active: true }]
  });

  /* ================= Home ================= */
  E.define({
    key: 'maintenance', title: 'Home Maintenance', noun: 'Task', icon: 'wrench', group: HM, desc: 'Recurring upkeep for home, garden, car and appliances, with due dates and costs.',
    date: 'next', sort: 'next', views: ['list', 'table', 'calendar'], filters: ['area'],
    fields: [
      { k: 'area', label: 'Area', type: 'select', def: 'Home', options: ['Home', 'Garden', 'Car', 'Appliance', 'Heating', 'Plumbing', 'Electrical', 'IT', 'Other'], list: true },
      { k: 'every', label: 'Repeat every (days)', type: 'number', def: 90, dec: 0 },
      { k: 'last', label: 'Last done', type: 'date' },
      { k: 'next', label: 'Next due', type: 'date', calc: (it) => nextFrom(it.last, it.every) || it.first || '' },
      { k: 'first', label: 'First due (if never done)', type: 'date', def: () => U.today(), table: false },
      { k: 'cost', label: 'Typical cost', type: 'money' },
      { k: 'pro', label: 'Done by', type: 'text', placeholder: 'Me, or a company' },
      { k: 'steps', label: 'Checklist', type: 'checklist', def: [] },
      { k: 'history', label: 'History', type: 'lines', cols: [{ k: 'date', label: 'Date', type: 'date' }, { k: 'cost', label: 'Cost', type: 'money' }, { k: 'note', label: 'Note' }], total: (rows) => 'Spent <b>' + E.money(E.sum(rows, (r) => r.cost)) + '</b>' }
    ],
    badge: (it) => dueBadge(nextFrom(it.last, it.every) || it.first),
    quick: (it, api) => [{ label: 'Done today', icon: 'check', primary: true, run: (x) => { api.update(x.id, { last: U.today(), steps: (x.steps || []).map((s) => Object.assign({}, s, { d: false })), history: (x.history || []).concat([{ date: U.today(), cost: x.cost || '', note: '' }]) }, 'Mark done'); UI.toast('Next due ' + U.fmtDay(nextFrom(U.today(), x.every))); K.shell.render(); } }],
    summary: (l) => { const nx = (x) => nextFrom(x.last, x.every) || x.first; return [[l.filter((x) => nx(x) && nx(x) < U.today()).length, 'overdue'], [l.filter((x) => nx(x) && nx(x) >= U.today() && nx(x) <= d(14)).length, 'due in 2 weeks'], [l.length, 'tasks']]; },
    samples: () => [{ title: 'Replace HVAC filter', area: 'Heating', every: 90, last: d(-95), cost: 18 }, { title: 'Test smoke alarms', area: 'Home', every: 30, last: d(-20) }, { title: 'Clean gutters', area: 'Garden', every: 180, last: d(-150), cost: 120, pro: 'Gutter Co' }]
  });

  E.define({
    key: 'plants', title: 'Plants', noun: 'Plant', icon: 'plant', group: HM, desc: 'Watering and feeding schedules, light needs and notes for every plant.',
    date: 'nextWater', sort: 'nextWater', views: ['gallery', 'list', 'table', 'calendar'], defaultView: 'gallery',
    fields: [
      { k: 'species', label: 'Species', type: 'text', list: true },
      { k: 'room', label: 'Location', type: 'text', list: true },
      { k: 'light', label: 'Light', type: 'select', options: ['Low', 'Medium', 'Bright indirect', 'Full sun'] },
      { k: 'water', label: 'Water every (days)', type: 'number', def: 7, dec: 0 },
      { k: 'watered', label: 'Last watered', type: 'date', def: () => U.today() },
      { k: 'nextWater', label: 'Next watering', type: 'date', calc: (it) => nextFrom(it.watered, it.water), card: true },
      { k: 'feed', label: 'Feed every (days)', type: 'number', dec: 0 },
      { k: 'fed', label: 'Last fed', type: 'date' },
      { k: 'acquired', label: 'Got it on', type: 'date' },
      { k: 'notes', label: 'Care notes', type: 'longtext', rows: 3 }
    ],
    badge: (it) => dueBadge(nextFrom(it.watered, it.water)),
    color: () => '#16a34a',
    cover: () => '<span style="font-size:36px">🪴</span>',
    quick: (it, api) => [{ label: 'Watered', icon: 'check', primary: true, run: (x) => { api.update(x.id, { watered: U.today() }, 'Water plant'); K.shell.render(); } }, { label: 'Fed', run: (x) => { api.update(x.id, { fed: U.today() }, 'Feed plant'); K.shell.render(); } }],
    menu: (api) => [{ label: 'Water all due plants', icon: 'check', run: () => { const due = api.all().filter((x) => nextFrom(x.watered, x.water) && nextFrom(x.watered, x.water) <= U.today()); K.db.batch('Water plants', () => due.forEach((x) => K.db.update('plants', x.id, { watered: U.today() }))); UI.toast(due.length + ' plants watered'); } }],
    samples: () => [{ title: 'Monstera', species: 'Monstera deliciosa', room: 'Living room', light: 'Bright indirect', water: 7, watered: d(-8) }, { title: 'Snake plant', species: 'Dracaena trifasciata', room: 'Bedroom', light: 'Low', water: 14, watered: d(-3) }, { title: 'Basil', species: 'Ocimum basilicum', room: 'Kitchen', light: 'Full sun', water: 2, watered: d(-1) }]
  });

  E.define({
    key: 'pets', title: 'Pets', noun: 'Pet', icon: 'paw', group: HM, desc: 'Pet profiles with vet details, vaccinations, weights and care notes.',
    views: ['gallery', 'list', 'table'], defaultView: 'gallery', titleLabel: 'Name',
    fields: [
      { k: 'species', label: 'Species', type: 'select', options: ['Dog', 'Cat', 'Bird', 'Fish', 'Rabbit', 'Reptile', 'Other'], list: true },
      { k: 'breed', label: 'Breed', type: 'text', list: true },
      { k: 'birthday', label: 'Birthday', type: 'date' },
      { k: 'age', label: 'Age', type: 'text', calc: (it) => ageOf(it.birthday), card: true },
      { k: 'weight', label: 'Weight (kg)', type: 'number', step: 0.1 },
      { k: 'chip', label: 'Microchip', type: 'text' },
      { k: 'vet', label: 'Vet', type: 'text' }, { k: 'vetPhone', label: 'Vet phone', type: 'phone' },
      { k: 'nextVax', label: 'Next vaccination', type: 'date', calc: (it) => (it.vax || []).map((v) => v.next).filter(Boolean).sort()[0] || '', card: true },
      { k: 'vax', label: 'Vaccinations and treatments', type: 'lines', addLabel: 'Add record', cols: [{ k: 'date', label: 'Date', type: 'date' }, { k: 'what', label: 'Vaccine / treatment' }, { k: 'next', label: 'Next due', type: 'date' }] },
      { k: 'care', label: 'Food, routine and notes', type: 'md', rows: 4 }
    ],
    cover: (it) => '<span style="font-size:38px">' + ({ Dog: '🐕', Cat: '🐈', Bird: '🐦', Fish: '🐟', Rabbit: '🐇', Reptile: '🦎' }[it.species] || '🐾') + '</span>',
    samples: () => [{ title: 'Biscuit', species: 'Dog', breed: 'Beagle', birthday: d(-1400), weight: 11.2, vet: 'Park Vets', vax: [{ date: d(-300), what: 'Annual booster', next: d(65) }] }]
  });

  E.define({
    key: 'vehicles', title: 'Vehicles', noun: 'Vehicle', icon: 'car', group: HM, desc: 'Cars and bikes with service logs, mileage, fuel and renewal dates.',
    views: ['list', 'table', 'gallery'], titleLabel: 'Name',
    fields: [
      { k: 'make', label: 'Make', type: 'text', list: true }, { k: 'model', label: 'Model', type: 'text', list: true }, { k: 'year', label: 'Year', type: 'text' },
      { k: 'plate', label: 'Plate', type: 'text' },
      { k: 'mileage', label: 'Odometer', type: 'number', dec: 0, unit: 'km' },
      { k: 'fuel', label: 'Fuel', type: 'select', options: ['Petrol', 'Diesel', 'Hybrid', 'Electric', 'Other'] },
      { k: 'service', label: 'Next service', type: 'date', due: 30 },
      { k: 'insurance', label: 'Insurance renewal', type: 'date', due: 30 },
      { k: 'inspection', label: 'Inspection due', type: 'date', due: 30 },
      { k: 'spend', label: 'Total spent', type: 'money', sum: true, calc: (it) => E.sum(it.log || [], (r) => r.cost) },
      { k: 'log', label: 'Service and fuel log', type: 'lines', addLabel: 'Add entry', cols: [{ k: 'date', label: 'Date', type: 'date', w: '140px', def: () => U.today() }, { k: 'km', label: 'Odometer', type: 'number', w: '100px' }, { k: 'what', label: 'Work / fuel' }, { k: 'cost', label: 'Cost', type: 'money', w: '110px' }], total: (rows) => 'Total <b>' + E.money(E.sum(rows, (r) => r.cost)) + '</b>' }
    ],
    badge: (it) => { const n = [it.service, it.insurance, it.inspection].filter(Boolean).sort()[0]; return n ? dueBadge(n) : ''; },
    cover: () => '<span style="font-size:38px">🚗</span>',
    samples: () => [{ title: 'Family car', make: 'Toyota', model: 'Corolla', year: '2019', plate: 'AB12 CDE', mileage: 58200, fuel: 'Hybrid', service: d(40), insurance: d(120), log: [{ date: d(-200), km: 50100, what: 'Annual service', cost: 210 }, { date: d(-20), km: 57900, what: 'New tyres (2)', cost: 180 }] }]
  });

  E.define({
    key: 'collections', title: 'Collections', noun: 'Collectible', icon: 'gem', group: HM, desc: 'Catalogue a collection (vinyl, books, coins, art, games) with condition and value.',
    views: ['gallery', 'table', 'list', 'chart'], defaultView: 'gallery', filters: ['category', 'condition'],
    fields: [
      { k: 'category', label: 'Category', type: 'select', options: ['Vinyl', 'Books', 'Comics', 'Coins', 'Stamps', 'Art', 'Cards', 'Games', 'Watches', 'Other'], list: true },
      { k: 'creator', label: 'Artist / maker', type: 'text', list: true },
      { k: 'year', label: 'Year', type: 'text' },
      { k: 'condition', label: 'Condition', type: 'select', options: ['Mint', 'Near mint', 'Very good', 'Good', 'Fair', 'Poor'] },
      { k: 'paid', label: 'Paid', type: 'money', sum: true },
      { k: 'value', label: 'Estimated value', type: 'money', sum: true, card: true },
      { k: 'acquired', label: 'Acquired', type: 'date' },
      { k: 'where', label: 'Stored at', type: 'text' },
      { k: 'rating', label: 'Favourite', type: 'rating' },
      { k: 'notes', label: 'Notes', type: 'longtext', rows: 3 }
    ],
    cover: (it) => '<span style="font-size:36px">' + ({ Vinyl: '💿', Books: '📚', Comics: '🗯️', Coins: '🪙', Stamps: '✉️', Art: '🖼️', Cards: '🃏', Games: '🎮', Watches: '⌚' }[it.category] || '💎') + '</span>',
    chart: [{ title: 'Value by category', type: 'bar', by: 'category', sum: 'value', money: true }],
    samples: () => [{ title: 'Kind of Blue', category: 'Vinyl', creator: 'Miles Davis', year: '1959', condition: 'Very good', paid: 25, value: 40, rating: 5 }, { title: '1oz Britannia', category: 'Coins', year: '2021', condition: 'Mint', paid: 28, value: 31 }]
  });
})();
