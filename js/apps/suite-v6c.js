/* GSD 5 apps, part 3: Life (8), Lifestyle (8), Health (7), Home (6). Uses the shared kit from suite-v6a.js. */
(function () {
  'use strict';
  const K6 = K.rec.kit, E = K.rec;
  const { d, T, num, cnt, avg, rd, copy, mins, monthKey, t, n, m, pc, pg, dt, tm, ck, rt, s, ms, lt, md, cl, ln, ur, ph, A, ckPct } = K6;
  const LI = 'Life', LS = 'Lifestyle', HE = 'Health', HO = 'Home';
  const top = (l, f) => { const c = {}; l.forEach((x) => { const v = f(x); if (v) c[v] = (c[v] || 0) + 1; }); const e = Object.entries(c).sort((a, b) => b[1] - a[1])[0]; return e ? e[0] + ' (' + e[1] + ')' : ''; };
  const thisYear = (v) => String(v || '').slice(0, 4) === T().slice(0, 4);
  const sumBy = (l, kf, vf) => { const by = {}; l.forEach((x) => { const k = kf(x) || 'Other'; by[k] = (by[k] || 0) + vf(x); }); return Object.entries(by).map(([k, v]) => ({ l: k, v: +v.toFixed(2) })); };
  const hrs = (it) => mins(it.bed, it.wake) / 60;

  /* =============================== LIFE =============================== */
  const nextOcc = (date) => { if (!date) return ''; const p = String(date).split('-'); let y = +T().slice(0, 4); let x = y + '-' + p[1] + '-' + p[2]; if (x < T()) x = y + 1 + '-' + p[1] + '-' + p[2]; return x; };
  A('dates', 'Important Dates', 'Date', 'calendar', LI, 'Birthdays, anniversaries and other yearly dates with a countdown and gift or card reminders.', {
    date: 'next', sort: 'next', views: ['list', 'table', 'calendar'], titleLabel: 'Who / what',
    fields: [dt('date', 'Original date', { def: () => T() }), s('kind', 'Kind', ['Birthday', 'Anniversary', 'Memorial', 'Holiday', 'Other'], { list: true }), dt('next', 'Next occurrence', { calc: (it) => nextOcc(it.date), due: 14 }), n('turns', 'Turning / years', { calc: (it) => (it.date ? +nextOcc(it.date).slice(0, 4) - +String(it.date).slice(0, 4) : '') }), ck('card', 'Send a card'), ck('gift', 'Buy a gift'), md('ideas', 'Ideas', { rows: 3 })],
    ins: (l) => [['Next 30 days', cnt(l, (x) => x.date && nextOcc(x.date) <= d(30))], ['Gift needed soon', cnt(l, (x) => x.gift && x.date && nextOcc(x.date) <= d(30))], ['Birthdays', cnt(l, (x) => x.kind === 'Birthday')]],
    tpl: [['Birthday', { kind: 'Birthday', card: true }], ['Anniversary', { kind: 'Anniversary', gift: true }]],
    samples: () => [{ title: 'Mum', kind: 'Birthday', date: '1961-' + d(20).slice(5), card: true, gift: true }, { title: 'Wedding anniversary', kind: 'Anniversary', date: '2015-' + d(75).slice(5) }]
  });

  A('gratitude', 'Gratitude Log', 'Entry', 'heart', LI, 'Write down what you are grateful for each day and look back on the good things.', {
    date: 'date', sort: '-date', views: ['list', 'table', 'calendar'], plural: 'Entries', titleLabel: 'Headline',
    fields: [dt('date', 'Date', { def: () => T() }), ms('items', 'Grateful for', ['Family', 'Friends', 'Health', 'Work', 'Nature', 'Food', 'A kind act', 'Small win']), md('note', 'The moment', { rows: 4 }), rt('mood', 'How I felt')],
    ins: (l) => [['Streak', K6.streak(l.map((x) => x.date)) + ' days'], ['This month', cnt(l, (x) => String(x.date).slice(0, 7) === monthKey())], ['Most common', (() => { const c = {}; l.forEach((x) => (x.items || []).forEach((i) => (c[i] = (c[i] || 0) + 1))); const e = Object.entries(c).sort((a, b) => b[1] - a[1])[0]; return e ? e[0] : ''; })()]],
    tpl: [['Three good things', { items: ['Small win'] }], ['Thank-you note idea', { items: ['A kind act'] }]],
    samples: () => [{ title: 'Neighbour fixed my bike', date: T(), items: ['A kind act'], mood: 5 }, { title: 'Long walk at lunch', date: d(-1), items: ['Nature', 'Health'], mood: 4 }]
  });

  A('dreams', 'Dream Journal', 'Dream', 'contrast', LI, 'Record dreams on waking: mood, themes, how vivid they were and what stood out.', {
    date: 'date', sort: '-date', views: ['list', 'table', 'calendar', 'chart'], titleLabel: 'Dream title',
    fields: [dt('date', 'Night of', { def: () => T() }), s('kind', 'Kind', ['Normal', 'Lucid', 'Nightmare', 'Recurring'], { def: 'Normal', list: true }), rt('vivid', 'Vividness'), s('mood', 'Mood on waking', ['Happy', 'Calm', 'Confused', 'Anxious', 'Sad']), ms('themes', 'Themes', ['Flying', 'Falling', 'Water', 'Being chased', 'Work', 'Family', 'Travel', 'Exams']), md('story', 'What happened', { rows: 8 })],
    chart: [{ title: 'Dreams by kind', type: 'bar', by: 'kind' }],
    ins: (l) => [['This month', cnt(l, (x) => String(x.date).slice(0, 7) === monthKey())], ['Lucid', cnt(l, (x) => x.kind === 'Lucid')], ['Nightmares', cnt(l, (x) => x.kind === 'Nightmare')]],
    tpl: [['Quick note', {}], ['Lucid attempt', { kind: 'Lucid' }]],
    samples: () => [{ title: 'Flying over the harbour', date: d(-2), kind: 'Normal', vivid: 4, mood: 'Happy', themes: ['Flying', 'Water'] }]
  });

  A('catchups', 'Friends & Catch-ups', 'Friend', 'users', LI, 'Keep in touch with people who matter: how often, when you last spoke and what to ask.', {
    board: 'circle', date: 'next', sort: 'next', titleLabel: 'Name',
    fields: [s('circle', 'Circle', ['Family', 'Close friend', 'Friend', 'Colleague', 'Neighbour'], { def: 'Friend', list: true }), s('every', 'Catch up every', [['14', 'Two weeks'], ['30', 'Month'], ['60', 'Two months'], ['90', 'Quarter'], ['180', 'Six months']], { def: '30' }), dt('last', 'Last spoke'), dt('next', 'Next catch-up', { calc: (it) => (it.last ? E.addDays(it.last, +it.every || 30) : T()), due: 3 }), t('city', 'Where they live'), md('about', 'Life updates / what to ask', { rows: 4 })],
    ins: (l) => [['Overdue', cnt(l, (x) => x.last && E.addDays(x.last, +x.every || 30) < T())], ['Never contacted', cnt(l, (x) => !x.last)], ['Close circle', cnt(l, (x) => ['Family', 'Close friend'].includes(x.circle))]],
    quick: () => [{ label: 'Spoke today', icon: 'check', run: (x) => { K.db.update('catchups', x.id, { last: T() }); K.shell.render(); } }],
    tpl: [['Close friend', { circle: 'Close friend', every: '14' }], ['Old friend', { circle: 'Friend', every: '90' }]],
    samples: () => [{ title: 'Jess Morgan', circle: 'Close friend', every: '14', last: d(-20), city: 'Leeds', about: 'New job starts in March.' }, { title: 'Uncle Raj', circle: 'Family', every: '30', last: d(-8) }]
  });

  A('milestones', 'Life Milestones', 'Milestone', 'roadmap', LI, 'Record the moments that shaped your life, with dates, people and what they meant.', {
    date: 'date', sort: '-date', views: ['timeline', 'list', 'table'], defaultView: 'timeline', titleLabel: 'Milestone',
    fields: [dt('date', 'Date', { def: () => T() }), s('kind', 'Area', ['Family', 'Career', 'Education', 'Home', 'Health', 'Travel', 'Other'], { list: true }), t('people', 'With'), md('story', 'The story', { rows: 6 }), rt('impact', 'How big')],
    ins: (l) => [['This year', cnt(l, (x) => thisYear(x.date))], ['Biggest area', top(l, (x) => x.kind)], ['Total', l.length]],
    tpl: [['New job', { kind: 'Career' }], ['Moved house', { kind: 'Home' }]],
    samples: () => [{ title: 'Moved to the coast', date: d(-400), kind: 'Home', impact: 5 }, { title: 'Finished first marathon', date: d(-120), kind: 'Health', impact: 4 }]
  });

  A('places', 'Places Visited', 'Place', 'map', LI, 'Cities, parks and countries you have been to, with ratings, dates and what you loved.', {
    date: 'when', sort: '-when', views: ['list', 'gallery', 'table', 'chart'], titleLabel: 'Place',
    fields: [t('country', 'Country', { list: true }), s('kind', 'Kind', ['City', 'Beach', 'Mountain', 'Park', 'Town', 'Landmark', 'Museum'], { list: true }), dt('when', 'Visited'), rt('rating', 'Rating', { card: true }), ck('again', 'Would go again'), md('notes', 'Highlights', { rows: 4 })],
    chart: [{ title: 'Visits by country', type: 'bar', by: 'country' }],
    ins: (l) => [['Countries', new Set(l.map((x) => x.country).filter(Boolean)).size], ['This year', cnt(l, (x) => thisYear(x.when))], ['Top rated', (() => { const x = l.slice().sort((a, b) => num(b.rating) - num(a.rating))[0]; return x ? x.title : ''; })()]],
    tpl: [['City break', { kind: 'City' }], ['Hike spot', { kind: 'Mountain' }]],
    samples: () => [{ title: 'Lisbon', country: 'Portugal', kind: 'City', when: d(-200), rating: 5, again: true }, { title: 'Lake District', country: 'UK', kind: 'Park', when: d(-60), rating: 4 }]
  });

  A('listening', 'Listening Log', 'Item', 'music', LI, 'Albums, podcasts and audiobooks you have listened to, with ratings and favourite tracks.', {
    board: 'status', date: 'date', sort: '-date', plural: 'Items', titleLabel: 'Title',
    fields: [s('kind', 'Kind', ['Album', 'Podcast', 'Audiobook', 'Live set', 'Playlist'], { list: true }), t('artist', 'Artist / host', { list: true }), s('status', 'Status', ['Queue', 'Listening', 'Done'], { def: 'Queue' }), dt('date', 'Finished'), rt('rating', 'Rating'), t('fav', 'Favourite track / episode'), md('notes', 'Thoughts', { rows: 3 })],
    ins: (l) => [['In the queue', cnt(l, (x) => x.status === 'Queue')], ['Done this year', cnt(l, (x) => x.status === 'Done' && thisYear(x.date))], ['Average rating', rd(avg(l, (x) => x.rating)) ? rd(avg(l, (x) => x.rating)) + ' / 5' : '']],
    tpl: [['Album', { kind: 'Album' }], ['Podcast episode', { kind: 'Podcast' }]],
    samples: () => [{ title: 'Blue Hour', kind: 'Album', artist: 'The Lanterns', status: 'Done', date: d(-3), rating: 4, fav: 'Harbour Lights' }, { title: 'Deep Work, audiobook', kind: 'Audiobook', status: 'Listening' }]
  });

  A('focus', 'Focus Sessions', 'Session', 'target', LI, 'Log deep-work sessions with what you worked on, minutes, interruptions and a quality score.', {
    date: 'date', sort: '-date', views: ['list', 'table', 'calendar', 'chart'], titleLabel: 'What I worked on',
    fields: [dt('date', 'Date', { def: () => T() }), n('min', 'Minutes', { sum: true, def: 50, list: true }), n('breaks', 'Interruptions', { def: 0 }), rt('quality', 'Quality'), t('area', 'Area', { list: true }), md('notes', 'Notes', { rows: 2 })],
    chart: [{ title: 'Focus minutes per day', type: 'line', x: 'date', y: ['min'] }, { title: 'Minutes by area', render: (l) => E.barChart(sumBy(l, (x) => x.area, (x) => num(x.min))) }],
    ins: (l) => [['Today', E.sum(l.filter((x) => x.date === T()), (x) => num(x.min)) + ' min'], ['Last 7 days', rd(E.sum(l.filter((x) => x.date >= d(-6)), (x) => num(x.min)) / 60) + ' h'], ['Average quality', rd(avg(l, (x) => x.quality)) ? rd(avg(l, (x) => x.quality)) + ' / 5' : '']],
    tpl: [['Pomodoro', { min: 25 }], ['Deep block', { min: 90 }]],
    samples: () => [{ title: 'Write proposal', date: T(), min: 50, breaks: 1, quality: 4, area: 'Writing' }, { title: 'Inbox clear-out', date: d(-1), min: 25, quality: 3, area: 'Admin' }]
  });

  /* =============================== LIFESTYLE =============================== */
  A('wardrobe', 'Wardrobe', 'Item', 'bag', LS, 'Everything you own to wear: category, colour, season, cost and how often you wear it.', {
    sort: 'title', views: ['gallery', 'table', 'list', 'chart'], defaultView: 'table', plural: 'Items', titleLabel: 'Item',
    fields: [s('kind', 'Category', ['Tops', 'Bottoms', 'Dresses', 'Outerwear', 'Shoes', 'Accessories', 'Sportswear'], { list: true }), t('colour', 'Colour'), s('season', 'Season', ['All year', 'Summer', 'Winter', 'Spring / autumn']), t('brand', 'Brand'), m('cost', 'Cost', { sum: true }), n('worn', 'Times worn', { sum: true, def: 0 }), m('cpw', 'Cost per wear', { calc: (it) => (num(it.worn) ? num(it.cost) / num(it.worn) : '') }), dt('lastWorn', 'Last worn'), s('status', 'Status', ['Keep', 'Repair', 'Donate', 'Sell'], { def: 'Keep' })],
    chart: [{ title: 'Items by category', type: 'bar', by: 'kind' }],
    ins: (l) => [['Never worn', cnt(l, (x) => !num(x.worn))], ['Not worn in a year', cnt(l, (x) => x.lastWorn && x.lastWorn < d(-365))], ['Total spent', E.money(E.sum(l, (x) => num(x.cost)))]],
    quick: () => [{ label: 'Wore it today', icon: 'check', run: (x) => { K.db.update('wardrobe', x.id, { worn: num(x.worn) + 1, lastWorn: T() }); K.shell.render(); } }],
    tpl: [['Jacket', { kind: 'Outerwear' }], ['Everyday top', { kind: 'Tops' }]],
    samples: () => [{ title: 'Navy wool coat', kind: 'Outerwear', colour: 'Navy', season: 'Winter', cost: 160, worn: 40, lastWorn: d(-4) }, { title: 'White trainers', kind: 'Shoes', colour: 'White', cost: 75, worn: 0 }]
  });

  A('skincare', 'Skincare Routine', 'Product', 'smile', LS, 'Products, routine steps, opening dates and expiry so nothing goes off on your shelf.', {
    sort: 'title', views: ['list', 'table', 'gallery'], titleLabel: 'Product',
    fields: [t('brand', 'Brand', { list: true }), s('step', 'Step', ['Cleanser', 'Toner', 'Serum', 'Moisturiser', 'Sunscreen', 'Treatment', 'Mask'], { list: true }), s('when', 'When', ['Morning', 'Evening', 'Both', 'Weekly']), m('price', 'Price'), dt('opened', 'Opened on'), n('pao', 'Months once opened', { def: 12 }), dt('expires', 'Use by', { calc: (it) => (it.opened ? E.addDays(it.opened, Math.round(num(it.pao) * 30.4)) : ''), due: 30 }), rt('rating', 'Rating'), ck('repurchase', 'Buy again'), lt('notes', 'Notes')],
    ins: (l) => [['Expiring in 30 days', cnt(l, (x) => x.opened && E.addDays(x.opened, Math.round(num(x.pao) * 30.4)) >= T() && E.addDays(x.opened, Math.round(num(x.pao) * 30.4)) <= d(30))], ['Expired', cnt(l, (x) => x.opened && E.addDays(x.opened, Math.round(num(x.pao) * 30.4)) < T())], ['Would buy again', cnt(l, (x) => x.repurchase)]],
    tpl: [['Cleanser', { step: 'Cleanser', when: 'Both' }], ['Sunscreen', { step: 'Sunscreen', when: 'Morning', pao: 12 }]],
    samples: () => [{ title: 'Gentle gel cleanser', brand: 'Clearly', step: 'Cleanser', when: 'Both', price: 12, opened: d(-120), pao: 12, rating: 4, repurchase: true }]
  });

  A('gamelib', 'Video Game Library', 'Game', 'play', LS, 'Your games across platforms with status, hours played, ratings and a backlog count.', {
    board: 'status', sort: 'title', views: ['board', 'gallery', 'table', 'list'], defaultView: 'board', titleLabel: 'Game',
    fields: [s('platform', 'Platform', ['PC', 'PlayStation', 'Xbox', 'Switch', 'Mobile', 'Other'], { list: true }), s('status', 'Status', ['Backlog', 'Playing', 'Completed', 'Dropped', 'Wishlist'], { def: 'Backlog' }), n('hours', 'Hours played', { dec: 1, sum: true }), rt('rating', 'Rating', { card: true }), s('genre', 'Genre', ['Action', 'Adventure', 'RPG', 'Strategy', 'Puzzle', 'Sports', 'Indie']), m('paid', 'Paid', { sum: true }), dt('finished', 'Finished'), lt('notes', 'Notes')],
    ins: (l) => [['Backlog', cnt(l, (x) => x.status === 'Backlog')], ['Hours played', rd(E.sum(l, (x) => num(x.hours)))], ['Backlog value', E.money(E.sum(l.filter((x) => x.status === 'Backlog'), (x) => num(x.paid)))]],
    tpl: [['New release', { status: 'Backlog' }], ['Indie gem', { genre: 'Indie' }]],
    samples: () => [{ title: 'Lantern Keep', platform: 'PC', status: 'Playing', hours: 14.5, rating: 4, genre: 'Adventure', paid: 24 }, { title: 'Star Courier', platform: 'Switch', status: 'Backlog', paid: 30 }]
  });

  A('concerts', 'Concerts & Shows', 'Show', 'ticket', LS, 'Gigs, theatre and festivals: dates, venues, tickets, seats and set-list memories.', {
    board: 'status', date: 'date', amount: 'price', sort: 'date', titleLabel: 'Act / show',
    fields: [dt('date', 'Date', { def: () => T(), due: 7 }), t('venue', 'Venue', { list: true }), s('kind', 'Kind', ['Gig', 'Festival', 'Theatre', 'Comedy', 'Sport', 'Other'], { list: true }), s('status', 'Status', ['Interested', 'Tickets booked', 'Attended', 'Missed'], { def: 'Interested' }), m('price', 'Ticket price', { sum: true }), t('seat', 'Seat / section'), n('with', 'Going with', { def: 1 }), rt('rating', 'Rating'), md('memories', 'Memories / set list', { rows: 4 })],
    ins: (l) => [['Upcoming booked', cnt(l, (x) => x.status === 'Tickets booked' && x.date >= T())], ['Attended this year', cnt(l, (x) => x.status === 'Attended' && thisYear(x.date))], ['Spend this year', E.money(E.sum(l.filter((x) => thisYear(x.date) && ['Tickets booked', 'Attended'].includes(x.status)), (x) => num(x.price)))]],
    tpl: [['Gig', { kind: 'Gig' }], ['Festival weekend', { kind: 'Festival' }]],
    samples: () => [{ title: 'The Lanterns', date: d(21), venue: 'Corn Exchange', kind: 'Gig', status: 'Tickets booked', price: 38, seat: 'Standing' }, { title: 'Open-air Shakespeare', date: d(-40), kind: 'Theatre', status: 'Attended', rating: 5 }]
  });

  A('cocktails', 'Drinks Recipes', 'Drink', 'cup', LS, 'Cocktails and drinks with ingredients, method, glass, difficulty and personal ratings.', {
    sort: 'title', views: ['gallery', 'list', 'table'], plural: 'Drinks', titleLabel: 'Drink',
    fields: [s('kind', 'Type', ['Cocktail', 'Mocktail', 'Coffee', 'Tea', 'Smoothie', 'Hot drink'], { list: true }), t('base', 'Base spirit / ingredient', { list: true }), s('glass', 'Glass', ['Highball', 'Rocks', 'Coupe', 'Martini', 'Mug', 'Shot']), s('level', 'Difficulty', ['Easy', 'Medium', 'Tricky'], { def: 'Easy' }), rt('rating', 'Rating', { card: true }), ln('ingredients', 'Ingredients', [{ k: 'what', label: 'Ingredient' }, { k: 'amt', label: 'Amount', w: '130px' }]), md('method', 'Method', { rows: 4 }), ck('have', 'I have everything')],
    quick: () => [{ label: 'Copy ingredients', icon: 'copy', run: (x) => copy((x.ingredients || []).map((r) => r.amt + ' ' + r.what).join('\n')) }],
    ins: (l) => [['Drinks', l.length], ['Easy ones', cnt(l, (x) => x.level === 'Easy')], ['Top rated', (() => { const x = l.slice().sort((a, b) => num(b.rating) - num(a.rating))[0]; return x ? x.title : ''; })()]],
    tpl: [['Classic cocktail', { kind: 'Cocktail' }], ['Mocktail', { kind: 'Mocktail' }]],
    samples: () => [{ title: 'Whisky sour', kind: 'Cocktail', base: 'Whisky', glass: 'Rocks', level: 'Easy', rating: 5, ingredients: [{ what: 'Whisky', amt: '50 ml' }, { what: 'Lemon juice', amt: '25 ml' }, { what: 'Syrup', amt: '15 ml' }], method: 'Shake with ice, strain over fresh ice.' }]
  });

  A('bookclub', 'Book Club', 'Meeting', 'book', LS, 'Book club meetings: the pick, discussion questions, who chooses next and everyone\'s scores.', {
    date: 'date', sort: '-date', views: ['list', 'table', 'calendar'], titleLabel: 'Book',
    fields: [t('author', 'Author', { list: true }), dt('date', 'Meeting date', { def: () => T(), due: 3 }), t('host', 'Host', { list: true }), t('next', 'Picks next'), pg('read', 'I have read', { def: 0 }), ln('scores', 'Member scores', [{ k: 'who', label: 'Member' }, { k: 'score', label: 'Score 1–10', type: 'number', w: '120px' }]), n('avg', 'Group average', { dec: 1, calc: (it) => avg(it.scores || [], (r) => r.score) }), cl('questions', 'Discussion questions'), md('notes', 'Notes', { rows: 4 })],
    ins: (l) => [['Next meeting', (() => { const x = l.filter((y) => y.date >= T()).sort((a, b) => a.date.localeCompare(b.date))[0]; return x ? x.title + ' (' + x.date + ')' : ''; })()], ['Books read', cnt(l, (x) => x.date < T())], ['Best scored', (() => { const x = l.filter((y) => y.avg !== '').sort((a, b) => b.avg - a.avg)[0]; return x ? x.title : ''; })()]],
    tpl: [['Next pick', { read: 0 }], ['Classic', {}]],
    samples: () => [{ title: 'The Glass Orchard', author: 'N. Hartley', date: d(12), host: 'Jess', next: 'Priya', read: 60, questions: [{ t: 'Did the ending work?', d: false }] }]
  });

  A('camping', 'Camping Trips', 'Trip', 'beach', LS, 'Camping trips: site, dates, group, gear list, meals and costs.', {
    board: 'status', date: 'from', end: 'to', amount: 'cost', sort: '-from', views: ['board', 'list', 'table', 'calendar', 'timeline'], defaultView: 'board', titleLabel: 'Trip',
    fields: [t('site', 'Site', { list: true }), dt('from', 'From', { def: () => T() }), dt('to', 'To'), n('nights', 'Nights', { calc: (it) => (it.from && it.to ? E.days(it.from, it.to) : '') }), s('status', 'Status', ['Idea', 'Booked', 'Done'], { def: 'Idea' }), n('people', 'People', { def: 2 }), m('cost', 'Cost', { sum: true }), pg('packed', 'Gear packed', { calc: (it) => ckPct(it.gear) }), cl('gear', 'Gear'), md('meals', 'Meal plan', { rows: 3 }), md('notes', 'Notes', { rows: 3 })],
    ins: (l) => [['Booked', cnt(l, (x) => x.status === 'Booked')], ['Nights this year', E.sum(l.filter((x) => x.status === 'Done' && thisYear(x.from)), (x) => num(x.nights))], ['Spent', E.money(E.sum(l, (x) => num(x.cost)))]],
    tpl: [['Weekend camp', { gear: ['Tent', 'Sleeping bags', 'Stove', 'Torch', 'First aid kit'].map((x) => ({ t: x, d: false })) }], ['Festival camp', {}]],
    samples: () => [{ title: 'Peak District weekend', site: 'Hope Valley', from: d(30), to: d(32), status: 'Booked', people: 3, cost: 90, gear: [{ t: 'Tent', d: true }, { t: 'Stove', d: false }] }]
  });

  A('hobbies', 'Hobby Tracker', 'Hobby', 'gem', LS, 'Your hobbies and interests: how much time you give them, kit you want and what is next.', {
    board: 'status', sort: 'title', titleLabel: 'Hobby',
    fields: [s('status', 'Status', ['Curious', 'Starting', 'Regular', 'Paused'], { def: 'Curious' }), s('level', 'Skill level', ['Beginner', 'Improving', 'Confident', 'Expert']), n('hours', 'Hours a week', { dec: 1, sum: true }), m('spent', 'Spent so far', { sum: true }), cl('next', 'Next steps'), cl('kit', 'Kit wanted'), md('notes', 'Notes', { rows: 3 })],
    ins: (l) => [['Regular', cnt(l, (x) => x.status === 'Regular')], ['Hours per week', rd(E.sum(l.filter((x) => x.status !== 'Paused'), (x) => num(x.hours)))], ['Spent', E.money(E.sum(l, (x) => num(x.spent)))]],
    tpl: [['New hobby', { status: 'Curious' }], ['Regular hobby', { status: 'Regular' }]],
    samples: () => [{ title: 'Bouldering', status: 'Regular', level: 'Improving', hours: 3, spent: 180, kit: [{ t: 'Own shoes', d: false }] }, { title: 'Watercolour', status: 'Curious' }]
  });

  /* =============================== HEALTH =============================== */
  A('sleep', 'Sleep Diary', 'Night', 'contrast', HE, 'Bedtime, wake time, sleep quality and habits that helped or hurt your sleep.', {
    date: 'date', sort: '-date', views: ['list', 'table', 'calendar', 'chart'], plural: 'Nights', titleLabel: 'Night',
    fields: [dt('date', 'Morning of', { def: () => T() }), tm('bed', 'Went to bed', { def: '23:00' }), tm('wake', 'Woke up', { def: '07:00' }), n('hours', 'Hours slept', { dec: 1, calc: hrs, list: true }), rt('quality', 'Quality'), ms('habits', 'Before bed', ['Screen', 'Caffeine', 'Alcohol', 'Late meal', 'Exercise', 'Reading', 'Meditation']), n('wakes', 'Times woken', { def: 0 }), lt('notes', 'Notes', { rows: 2 })],
    chart: [{ title: 'Hours slept', render: (l) => K6.line(l, [['Hours', hrs]], 'date') }, { title: 'Quality', type: 'line', x: 'date', y: ['quality'] }],
    ins: (l) => [['Average (7 nights)', rd(avg(l.filter((x) => x.date >= d(-6)), hrs)) ? rd(avg(l.filter((x) => x.date >= d(-6)), hrs)) + ' h' : ''], ['Under 6 hours', cnt(l.filter((x) => x.date >= d(-13)), (x) => hrs(x) < 6)], ['Average quality', rd(avg(l, (x) => x.quality)) ? rd(avg(l, (x) => x.quality)) + ' / 5' : '']],
    tpl: [['Normal night', { bed: '23:00', wake: '07:00' }], ['Late night', { bed: '01:00', wake: '08:00' }]],
    samples: () => [{ title: 'Night', date: T(), bed: '23:15', wake: '06:50', quality: 4, habits: ['Reading'] }, { title: 'Night', date: d(-1), bed: '00:20', wake: '07:30', quality: 2, habits: ['Screen', 'Caffeine'], wakes: 2 }]
  });

  A('foodlog', 'Food Diary', 'Meal', 'meal', HE, 'Log meals with calories, protein, how you felt afterwards and daily totals.', {
    date: 'date', sort: '-date', views: ['list', 'table', 'calendar', 'chart'], titleLabel: 'What I ate',
    fields: [dt('date', 'Date', { def: () => T() }), s('meal', 'Meal', ['Breakfast', 'Lunch', 'Dinner', 'Snack'], { list: true }), tm('time', 'Time'), n('kcal', 'Calories', { sum: true, list: true }), n('protein', 'Protein (g)', { sum: true }), n('water', 'Water (ml)', { sum: true }), rt('felt', 'How I felt after'), ck('home', 'Home cooked'), lt('notes', 'Notes', { rows: 2 })],
    chart: [{ title: 'Calories per day', render: (l) => E.barChart(sumBy(l, (x) => x.date, (x) => num(x.kcal)).sort((a, b) => a.l.localeCompare(b.l)).slice(-14)) }],
    ins: (l) => [['Today', E.sum(l.filter((x) => x.date === T()), (x) => num(x.kcal)) + ' kcal'], ['Protein today', E.sum(l.filter((x) => x.date === T()), (x) => num(x.protein)) + ' g'], ['Home cooked share', l.length ? Math.round((cnt(l, (x) => x.home) / l.length) * 100) + '%' : '']],
    tpl: [['Breakfast', { meal: 'Breakfast', kcal: 400 }], ['Dinner', { meal: 'Dinner', kcal: 650 }]],
    samples: () => [{ title: 'Porridge and berries', date: T(), meal: 'Breakfast', kcal: 380, protein: 12, home: true, felt: 4 }, { title: 'Chicken wrap', date: T(), meal: 'Lunch', kcal: 520, protein: 32 }]
  });

  A('symptoms', 'Symptom Tracker', 'Symptom', 'health', HE, 'Track symptoms with severity, triggers and what helped, to bring to your doctor.', {
    date: 'date', sort: '-date', views: ['list', 'table', 'calendar', 'chart'], titleLabel: 'Symptom',
    fields: [dt('date', 'Date', { def: () => T() }), tm('time', 'Time'), n('severity', 'Severity (1–10)', { min: 1, max: 10, list: true }), n('hours', 'Lasted (hours)', { dec: 1 }), ms('triggers', 'Possible triggers', ['Stress', 'Food', 'Lack of sleep', 'Weather', 'Exercise', 'Alcohol', 'Screens']), t('relief', 'What helped'), ck('medicine', 'Took medicine'), md('notes', 'Notes', { rows: 3 })],
    chart: [{ title: 'Severity over time', type: 'line', x: 'date', y: ['severity'] }, { title: 'By symptom', render: (l) => E.barChart(sumBy(l, (x) => x.title, () => 1)) }],
    ins: (l) => [['Last 7 days', cnt(l, (x) => x.date >= d(-6))], ['Average severity', rd(avg(l, (x) => x.severity))], ['Common trigger', (() => { const c = {}; l.forEach((x) => (x.triggers || []).forEach((i) => (c[i] = (c[i] || 0) + 1))); const e = Object.entries(c).sort((a, b) => b[1] - a[1])[0]; return e ? e[0] : ''; })()]],
    tpl: [['Headache', { severity: 5 }], ['Digestive', { severity: 4 }]],
    samples: () => [{ title: 'Headache', date: d(-1), time: '16:00', severity: 5, hours: 3, triggers: ['Screens', 'Stress'], relief: 'Rest, water', medicine: true }, { title: 'Headache', date: d(-4), severity: 3, triggers: ['Lack of sleep'] }]
  });

  A('running', 'Run Log', 'Run', 'timer', HE, 'Runs with distance, time, pace, route, shoes and weekly mileage.', {
    date: 'date', sort: '-date', views: ['list', 'table', 'calendar', 'chart'], titleLabel: 'Route / name',
    fields: [dt('date', 'Date', { def: () => T() }), n('km', 'Distance (km)', { dec: 2, sum: true, list: true }), n('min', 'Time (minutes)', { dec: 1, sum: true }), t('pace', 'Pace (min/km)', { calc: (it) => { if (!num(it.km) || !num(it.min)) return ''; const p = num(it.min) / num(it.km); return Math.floor(p) + ':' + String(Math.round((p % 1) * 60)).padStart(2, '0'); }, list: true }), s('kind', 'Type', ['Easy', 'Tempo', 'Intervals', 'Long run', 'Race'], { list: true }), t('shoes', 'Shoes'), rt('felt', 'Felt'), n('hr', 'Average heart rate'), md('notes', 'Notes', { rows: 2 })],
    chart: [{ title: 'Distance per run', type: 'line', x: 'date', y: ['km'] }, { title: 'Km by shoes', render: (l) => E.barChart(sumBy(l, (x) => x.shoes, (x) => num(x.km))) }],
    ins: (l) => [['Last 7 days', rd(E.sum(l.filter((x) => x.date >= d(-6)), (x) => num(x.km))) + ' km'], ['This year', rd(E.sum(l.filter((x) => thisYear(x.date)), (x) => num(x.km))) + ' km'], ['Longest run', rd(Math.max(0, ...l.map((x) => num(x.km)))) + ' km']],
    tpl: [['Easy 5k', { km: 5, min: 30, kind: 'Easy' }], ['Long run', { km: 15, min: 95, kind: 'Long run' }]],
    samples: () => [{ title: 'River loop', date: d(-1), km: 6.2, min: 36, kind: 'Easy', shoes: 'Cloudstrike', felt: 4 }, { title: 'Park intervals', date: d(-4), km: 5, min: 27, kind: 'Intervals', shoes: 'Cloudstrike' }]
  });

  A('labresults', 'Lab Results', 'Result', 'health', HE, 'Blood tests and lab results with reference ranges, flags and history over time.', {
    date: 'date', sort: '-date', views: ['table', 'list', 'chart'], defaultView: 'table', titleLabel: 'Test',
    fields: [dt('date', 'Date', { def: () => T() }), n('value', 'Result', { dec: 2, list: true }), t('unit', 'Unit'), n('low', 'Range low', { dec: 2 }), n('high', 'Range high', { dec: 2 }), s('flag', 'Flag', [['Normal', 'Normal', '#0f9d76'], ['Low', 'Low', '#d97706'], ['High', 'High', '#dc2626']], { calc: (it) => (it.value === '' || it.value == null ? '' : it.low !== '' && it.low != null && +it.value < +it.low ? 'Low' : it.high !== '' && it.high != null && +it.value > +it.high ? 'High' : 'Normal'), list: true }), t('lab', 'Lab / clinic'), md('notes', 'Notes', { rows: 2 })],
    chart: [{ title: 'Results over time', type: 'line', x: 'date', y: ['value'] }],
    ins: (l) => [['Out of range', cnt(l, (x) => x.value !== '' && ((x.low !== '' && +x.value < +x.low) || (x.high !== '' && +x.value > +x.high)))], ['Tests', new Set(l.map((x) => x.title)).size], ['Latest', (() => { const x = l.slice().sort((a, b) => String(b.date).localeCompare(String(a.date)))[0]; return x ? x.title + ' ' + x.date : ''; })()]],
    tpl: [['Cholesterol', { unit: 'mmol/L', low: 0, high: 5 }], ['Vitamin D', { unit: 'nmol/L', low: 50, high: 125 }]],
    samples: () => [{ title: 'Vitamin D', date: d(-30), value: 42, unit: 'nmol/L', low: 50, high: 125, lab: 'City Clinic' }, { title: 'Cholesterol', date: d(-30), value: 4.6, unit: 'mmol/L', low: 0, high: 5 }]
  });

  A('therapy', 'Therapy Notes', 'Session', 'mindmap', HE, 'Notes between and after therapy or coaching sessions: topics, insights and things to practise.', {
    date: 'date', sort: '-date', views: ['list', 'table', 'calendar', 'chart'], titleLabel: 'Session',
    fields: [dt('date', 'Date', { def: () => T() }), t('with', 'With', { list: true }), s('kind', 'Kind', ['Therapy', 'Coaching', 'Support group', 'Counselling'], { list: true }), n('mood', 'Mood before (1–10)', { min: 1, max: 10 }), n('moodAfter', 'Mood after (1–10)', { min: 1, max: 10 }), md('topics', 'What we talked about', { rows: 4 }), md('insights', 'Insights', { rows: 3 }), cl('practice', 'To practise'), dt('next', 'Next session', { due: 2 })],
    chart: [{ title: 'Mood before and after', type: 'line', x: 'date', y: ['mood', 'moodAfter'] }],
    ins: (l) => [['Sessions this year', cnt(l, (x) => thisYear(x.date))], ['Average lift', rd(avg(l.filter((x) => x.mood !== '' && x.moodAfter !== ''), (x) => num(x.moodAfter) - num(x.mood)))], ['Open practice items', E.sum(l, (x) => cnt(x.practice || [], (p) => !p.d))]],
    tpl: [['Weekly session', { kind: 'Therapy' }], ['Coaching call', { kind: 'Coaching' }]],
    samples: () => [{ title: 'Session 12', date: d(-5), with: 'Dr Patel', kind: 'Therapy', mood: 5, moodAfter: 7, topics: 'Work boundaries.', practice: [{ t: 'Say no once this week', d: false }], next: d(2) }]
  });

  const cycleLen = (l) => { const s2 = l.map((x) => x.start).filter(Boolean).sort(); const g = []; for (let i = 1; i < s2.length; i++) g.push(E.days(s2[i - 1], s2[i])); return g; };
  A('cycle', 'Cycle Tracker', 'Cycle', 'calendar', HE, 'Track cycles and symptoms privately on your device, with average length and a next-period estimate.', {
    date: 'start', sort: '-start', views: ['list', 'table', 'calendar', 'chart'], titleLabel: 'Cycle',
    fields: [dt('start', 'Period started', { def: () => T() }), n('days', 'Period length (days)', { def: 5 }), n('flow', 'Flow (1–5)', { min: 1, max: 5 }), ms('symptoms', 'Symptoms', ['Cramps', 'Headache', 'Fatigue', 'Mood swings', 'Bloating', 'Backache']), s('mood', 'Overall', ['Fine', 'Low energy', 'Uncomfortable', 'Painful']), md('notes', 'Notes', { rows: 3 })],
    chart: [{ title: 'Cycle length (days)', render: (l) => E.barChart(cycleLen(l).map((v, i) => ({ l: '#' + (i + 1), v }))) }],
    ins: (l) => [['Average cycle', cycleLen(l).length ? rd(cycleLen(l).reduce((a, b) => a + b, 0) / cycleLen(l).length) + ' days' : ''], ['Next expected', (() => { const g = cycleLen(l); const st = l.map((x) => x.start).filter(Boolean).sort(); return g.length ? E.addDays(st[st.length - 1], Math.round(g.reduce((a, b) => a + b, 0) / g.length)) : ''; })()], ['Cycles logged', l.length]],
    tpl: [['Regular cycle', { days: 5 }], ['Light cycle', { days: 3, flow: 2 }]],
    samples: () => [{ title: 'Cycle', start: d(-58), days: 5, flow: 3 }, { title: 'Cycle', start: d(-30), days: 5, flow: 3, symptoms: ['Cramps'] }, { title: 'Cycle', start: d(-2), days: 4, flow: 2 }]
  });

  /* =============================== HOME =============================== */
  A('furniture', 'Furniture & Decor', 'Item', 'box', HO, 'What you own and plan to buy for each room: sizes, prices, delivery and status.', {
    board: 'status', amount: 'price', sort: 'room', views: ['board', 'gallery', 'table', 'list'], plural: 'Items', titleLabel: 'Item',
    fields: [t('room', 'Room', { list: true }), s('status', 'Status', ['Idea', 'Shortlisted', 'Ordered', 'Delivered', 'Placed'], { def: 'Idea' }), m('price', 'Price', { sum: true, list: true }), t('store', 'Store'), n('w', 'Width (cm)'), n('h', 'Height (cm)'), n('dpt', 'Depth (cm)'), dt('delivery', 'Delivery', { due: 3 }), ur('link', 'Link'), lt('notes', 'Notes', { rows: 2 })],
    ins: (l) => [['Still to buy', E.money(E.sum(l.filter((x) => ['Idea', 'Shortlisted'].includes(x.status)), (x) => num(x.price)))], ['Arriving this week', cnt(l, (x) => x.delivery && x.delivery >= T() && x.delivery <= d(6))], ['Spent', E.money(E.sum(l.filter((x) => ['Ordered', 'Delivered', 'Placed'].includes(x.status)), (x) => num(x.price)))]],
    tpl: [['Sofa', { room: 'Living room' }], ['Lamp', {}]],
    samples: () => [{ title: 'Oak bookcase', room: 'Study', status: 'Ordered', price: 320, store: 'WoodWorks', w: 90, h: 180, dpt: 30, delivery: d(5) }, { title: 'Floor lamp', room: 'Living room', status: 'Shortlisted', price: 85 }]
  });

  A('renovation', 'Renovation Projects', 'Project', 'tools', HO, 'Home improvement projects with budget, quotes, contractors, stages and progress.', {
    board: 'status', date: 'start', end: 'end', amount: 'budget', sort: 'start', views: ['board', 'list', 'table', 'timeline'], defaultView: 'board', titleLabel: 'Project',
    fields: [t('room', 'Room / area', { list: true }), s('status', 'Status', ['Idea', 'Quoting', 'Booked', 'In progress', 'Done'], { def: 'Idea' }), dt('start', 'Start'), dt('end', 'Finish'), m('budget', 'Budget', { sum: true }), m('spent', 'Spent', { sum: true }), pc('used', 'Budget used', { calc: (it) => (num(it.budget) ? (num(it.spent) / num(it.budget)) * 100 : '') }), t('who', 'Contractor'), pg('progress', 'Progress', { calc: (it) => ckPct(it.steps) }), cl('steps', 'Stages'), ln('quotes', 'Quotes', [{ k: 'from', label: 'From' }, { k: 'amt', label: 'Amount', type: 'money', w: '130px' }]), md('notes', 'Notes', { rows: 3 })],
    ins: (l) => [['Active', cnt(l, (x) => x.status === 'In progress')], ['Over budget', cnt(l, (x) => num(x.budget) && num(x.spent) > num(x.budget))], ['Budget left', E.money(E.sum(l.filter((x) => x.status !== 'Done'), (x) => num(x.budget) - num(x.spent)))]],
    tpl: [['New kitchen', { room: 'Kitchen', budget: 12000 }], ['Redecorate room', { budget: 800 }]],
    samples: () => [{ title: 'Bathroom refit', room: 'Bathroom', status: 'Quoting', budget: 6500, quotes: [{ from: 'Brook Builders', amt: 6200 }, { from: 'A. Stone', amt: 7100 }], steps: [{ t: 'Strip out', d: false }, { t: 'Plumbing', d: false }, { t: 'Tiling', d: false }] }]
  });

  const pantryLow = (it) => it.qty !== '' && it.qty != null && num(it.qty) <= num(it.min);
  A('pantry', 'Pantry & Fridge', 'Item', 'cart2', HO, 'What is in your cupboards, fridge and freezer, with quantities, use-by dates and a low-stock list.', {
    sort: 'use', date: 'use', views: ['table', 'list', 'calendar'], defaultView: 'table', plural: 'Items', titleLabel: 'Item',
    fields: [s('where', 'Where', ['Pantry', 'Fridge', 'Freezer', 'Spice rack', 'Drinks'], { list: true }), n('qty', 'Quantity', { list: true, def: 1 }), t('unit', 'Unit'), n('min', 'Restock at', { def: 1 }), dt('use', 'Use by', { due: 3 }), ck('low', 'Low', { calc: pantryLow }), ck('opened', 'Opened'), lt('notes', 'Notes', { rows: 2 })],
    quick: () => [{ label: 'Used one', icon: 'minus', run: (x) => { K.db.update('pantry', x.id, { qty: Math.max(0, num(x.qty) - 1) }); K.shell.render(); } }, { label: 'Bought one', icon: 'plus', run: (x) => { K.db.update('pantry', x.id, { qty: num(x.qty) + 1 }); K.shell.render(); } }],
    ins: (l) => [['Low stock', cnt(l, pantryLow)], ['Use within 3 days', cnt(l, (x) => x.use && x.use >= T() && x.use <= d(3))], ['Past use-by', cnt(l, (x) => x.use && x.use < T())]],
    tpl: [['Tinned goods', { where: 'Pantry', min: 2 }], ['Frozen', { where: 'Freezer' }]],
    samples: () => [{ title: 'Chopped tomatoes', where: 'Pantry', qty: 1, unit: 'tins', min: 2 }, { title: 'Milk', where: 'Fridge', qty: 2, unit: 'pints', use: d(2), min: 1 }]
  });

  A('moving', 'Moving House', 'Task', 'truck', HO, 'Plan a move: countdown to moving day, tasks by week, boxes, utilities and change-of-address list.', {
    board: 'status', date: 'due', sort: 'due', plural: 'Tasks', titleLabel: 'Task',
    fields: [s('status', 'Status', ['To do', 'Doing', 'Done'], { def: 'To do' }), dt('due', 'Do by', { due: 3 }), s('area', 'Area', ['Packing', 'Utilities', 'Change of address', 'Cleaning', 'Money', 'Admin'], { list: true }), t('who', 'Who'), m('cost', 'Cost', { sum: true }), lt('notes', 'Notes', { rows: 2 })],
    ins: (l) => [['Open', cnt(l, (x) => x.status !== 'Done')], ['Overdue', cnt(l, (x) => x.due && x.due < T() && x.status !== 'Done')], ['Cost so far', E.money(E.sum(l, (x) => num(x.cost)))]],
    tpl: [['Change address', { area: 'Change of address' }], ['Book removals', { area: 'Packing' }]],
    samples: () => [{ title: 'Book removal van', area: 'Packing', due: d(10), cost: 350 }, { title: 'Tell the bank', area: 'Change of address', due: d(20) }, { title: 'Transfer broadband', area: 'Utilities', status: 'Doing', due: d(14) }]
  });

  A('contractors', 'Tradespeople', 'Contact', 'wrench', HO, 'Plumbers, electricians and other trades you trust: contact details, jobs done, rates and ratings.', {
    sort: 'title', views: ['list', 'table', 'gallery'], plural: 'Tradespeople', titleLabel: 'Name',
    fields: [s('trade', 'Trade', ['Plumber', 'Electrician', 'Builder', 'Gardener', 'Cleaner', 'Decorator', 'Roofer', 'Locksmith', 'Other'], { list: true }), t('company', 'Company'), ph('phone', 'Phone', { list: true }), t('area', 'Area covered'), m('rate', 'Rate / hour'), rt('rating', 'Rating', { list: true }), ck('again', 'Would use again', { def: true }), dt('last', 'Last used'), ln('jobs', 'Jobs done', [{ k: 'date', label: 'Date', type: 'date', w: '150px' }, { k: 'job', label: 'Job' }, { k: 'cost', label: 'Cost', type: 'money', w: '120px' }]), md('notes', 'Notes', { rows: 3 })],
    ins: (l) => [['Trusted (4+)', cnt(l, (x) => x.rating >= 4)], ['Spent on jobs', E.money(E.sum(l, (x) => E.sum(x.jobs || [], (j) => num(j.cost))))], ['Trades covered', new Set(l.map((x) => x.trade).filter(Boolean)).size]],
    quick: () => [{ label: 'Copy phone', icon: 'copy', run: (x) => copy(x.phone || '') }],
    tpl: [['Plumber', { trade: 'Plumber' }], ['Electrician', { trade: 'Electrician' }]],
    samples: () => [{ title: 'Dan Pritchard', trade: 'Plumber', company: 'Pritchard Plumbing', phone: '555-0173', rate: 60, rating: 5, again: true, jobs: [{ date: d(-90), job: 'Fixed boiler leak', cost: 180 }] }]
  });

  A('paint', 'Paint & Finishes', 'Finish', 'palette', HO, 'Paint colours and finishes used in each room, with brand, code, quantity and where it was bought.', {
    sort: 'room', views: ['gallery', 'table', 'list'], plural: 'Finishes', titleLabel: 'Colour name',
    fields: [t('room', 'Room', { list: true }), s('surface', 'Surface', ['Walls', 'Ceiling', 'Woodwork', 'Floor', 'Tiles', 'Furniture'], { list: true }), t('brand', 'Brand'), t('code', 'Colour code', { list: true }), s('finish', 'Finish', ['Matt', 'Silk', 'Satin', 'Gloss', 'Eggshell']), n('litres', 'Litres left', { dec: 1 }), dt('painted', 'Painted on'), t('shop', 'Bought from'), ck('touchup', 'Touch-up needed'), lt('notes', 'Notes', { rows: 2 })],
    ins: (l) => [['Finishes', l.length], ['Touch-ups needed', cnt(l, (x) => x.touchup)], ['Rooms covered', new Set(l.map((x) => x.room).filter(Boolean)).size]],
    tpl: [['Wall colour', { surface: 'Walls', finish: 'Matt' }], ['Woodwork', { surface: 'Woodwork', finish: 'Satin' }]],
    samples: () => [{ title: 'Warm Linen', room: 'Living room', surface: 'Walls', brand: 'Heritage', code: 'HW-214', finish: 'Matt', litres: 1.5, painted: d(-200) }]
  });
})();
