/* GSD 5 apps, part 2: Knowledge (8), Studio (8), Money (8), Admin (8). Uses the shared kit from suite-v6a.js. */
(function () {
  'use strict';
  const K6 = K.rec.kit, E = K.rec;
  const { d, T, num, cnt, avg, rd, copy, monthKey, t, n, m, pc, pg, dt, tm, ck, rt, s, ms, lt, md, cl, ln, ur, em, ph, ref, A, ckPct } = K6;
  const KN = 'Knowledge', ST = 'Studio', MO = 'Money', AD = 'Admin';
  const top = (l, f) => { const c = {}; l.forEach((x) => { const v = f(x); if (v) c[v] = (c[v] || 0) + 1; }); const e = Object.entries(c).sort((a, b) => b[1] - a[1])[0]; return e ? e[0] + ' (' + e[1] + ')' : ''; };
  const thisYear = (v) => String(v || '').slice(0, 4) === T().slice(0, 4);
  const sumBy = (l, kf, vf) => { const by = {}; l.forEach((x) => { const k = kf(x) || 'Other'; by[k] = (by[k] || 0) + vf(x); }); return Object.entries(by).map(([k, v]) => ({ l: k, v: +v.toFixed(2) })); };

  /* =============================== KNOWLEDGE =============================== */
  A('glossary', 'Glossary', 'Term', 'book', KN, 'Terms and definitions with abbreviations, categories and related terms.', {
    sort: 'title', views: ['list', 'table'], plural: 'Terms', titleLabel: 'Term',
    fields: [t('abbr', 'Abbreviation', { list: true }), t('category', 'Category', { list: true }), md('definition', 'Definition', { rows: 4 }), lt('example', 'Example of use'), t('related', 'Related terms'), ur('source', 'Source')],
    ins: (l) => [['Terms', l.length], ['No definition', cnt(l, (x) => !x.definition)], ['Top category', top(l, (x) => x.category)]],
    tpl: [['Acronym', { abbr: 'ABC' }], ['Jargon', { category: 'Jargon' }]],
    samples: () => [{ title: 'Service level agreement', abbr: 'SLA', category: 'Business', definition: 'A commitment between a provider and client on quality and response time.' }, { title: 'Burndown', category: 'Agile', definition: 'A chart showing work remaining over time.' }]
  });

  const verdict = (it) => (it.result ? (it.result === 'Supported' ? 'Hypothesis supported' : it.result === 'Rejected' ? 'Hypothesis rejected' : 'Inconclusive') : '');
  A('experiments', 'Experiments', 'Experiment', 'sliders', KN, 'Hypothesis, method, measurements and conclusions for any test you run, in work or at home.', {
    board: 'status', date: 'start', end: 'end', sort: '-start', views: ['board', 'list', 'table', 'timeline'], defaultView: 'board', titleLabel: 'Experiment',
    fields: [s('status', 'Status', ['Idea', 'Running', 'Analysing', 'Done'], { def: 'Idea' }), dt('start', 'Start'), dt('end', 'End'), s('result', 'Result', ['Supported', 'Rejected', 'Inconclusive']), t('verdict', 'Verdict', { calc: verdict }), lt('hypothesis', 'Hypothesis'), md('method', 'Method', { rows: 4 }), n('metric', 'Metric measured', { dec: 2 }), ln('data', 'Measurements', [{ k: 'label', label: 'Run / group' }, { k: 'value', label: 'Value', type: 'number', w: '130px' }]), md('conclusion', 'Conclusion', { rows: 4 })],
    ins: (l) => [['Running', cnt(l, (x) => x.status === 'Running')], ['Supported', cnt(l, (x) => x.result === 'Supported') + ' of ' + cnt(l, (x) => x.result)], ['Ideas waiting', cnt(l, (x) => x.status === 'Idea')]],
    tpl: [['A/B test', { hypothesis: 'Changing X will increase Y by Z%.' }], ['Habit trial', { hypothesis: 'Doing X for 2 weeks will improve Y.' }]],
    samples: () => [{ title: 'Shorter signup form', status: 'Running', start: d(-6), hypothesis: 'Removing 2 fields lifts completion by 10%.', data: [{ label: 'Control', value: 31 }, { label: 'Variant', value: 36 }] }]
  });

  A('lectures', 'Lecture Notes', 'Lecture', 'school', KN, 'Course lecture notes with key points, questions to ask and review flags.', {
    date: 'date', sort: '-date', views: ['list', 'table', 'calendar'], titleLabel: 'Topic',
    fields: [t('course', 'Course', { list: true }), dt('date', 'Date', { def: () => T() }), t('speaker', 'Lecturer'), md('notes', 'Notes', { rows: 10 }), cl('questions', 'Questions to ask'), ck('review', 'Needs review'), ur('slides', 'Slides link')],
    ins: (l) => [['This week', cnt(l, (x) => x.date >= d(-6))], ['To review', cnt(l, (x) => x.review)], ['Open questions', E.sum(l, (x) => cnt(x.questions || [], (q) => !q.d))]],
    tpl: [['Lecture', { review: true }], ['Seminar', {}]],
    samples: () => [{ title: 'Supply and demand', course: 'Economics 101', date: d(-2), notes: '- Demand curve slopes down\n- Shifts vs movements', review: true, questions: [{ t: 'What causes a shift?', d: false }] }]
  });

  A('sayings', 'Quotes & Sayings', 'Quote', 'quote', KN, 'Collect quotes, proverbs and lines worth remembering with source and tags.', {
    sort: '-created', views: ['gallery', 'list', 'table'], defaultView: 'gallery', plural: 'Quotes', titleLabel: 'Quote',
    fields: [t('who', 'Said by', { list: true, card: true }), t('source', 'Source'), s('topic', 'Topic', ['Work', 'Life', 'Creativity', 'Leadership', 'Humour', 'Other'], { list: true }), rt('fav', 'Favourite'), lt('why', 'Why it matters')],
    ins: (l) => [['Collected', l.length], ['Favourites (4+)', cnt(l, (x) => x.fav >= 4)], ['Top topic', top(l, (x) => x.topic)]],
    quick: () => [{ label: 'Copy with attribution', icon: 'copy', run: (x) => copy('"' + x.title + '" — ' + (x.who || 'Unknown')) }],
    tpl: [['Quote', { topic: 'Life' }], ['Proverb', { who: 'Proverb' }]],
    samples: () => [{ title: 'Done is better than perfect.', who: 'Common saying', topic: 'Work', fav: 4 }, { title: 'What gets measured gets managed.', who: 'Management saying', topic: 'Leadership' }]
  });

  A('interviews', 'Interview Notes', 'Interview', 'mic', KN, 'Research and candidate interviews: questions, answers, quotes and takeaways.', {
    date: 'date', sort: '-date', views: ['list', 'table', 'calendar'], titleLabel: 'Interviewee',
    fields: [dt('date', 'Date', { def: () => T() }), s('kind', 'Type', ['User research', 'Candidate', 'Expert', 'Customer', 'Press'], { list: true }), t('role', 'Role / company'), s('verdict', 'Impression', ['Strong', 'Good', 'Mixed', 'Weak']), ln('qa', 'Questions & answers', [{ k: 'q', label: 'Question' }, { k: 'a', label: 'Answer' }]), md('quotes', 'Key quotes', { rows: 3 }), md('takeaways', 'Takeaways', { rows: 4 }), ck('followup', 'Follow-up needed')],
    ins: (l) => [['This month', cnt(l, (x) => String(x.date).slice(0, 7) === monthKey())], ['Need follow-up', cnt(l, (x) => x.followup)], ['Most common type', top(l, (x) => x.kind)]],
    tpl: [['Discovery call', { kind: 'User research', qa: [{ q: 'What is hardest about this today?' }, { q: 'What have you tried?' }] }], ['Candidate screen', { kind: 'Candidate' }]],
    samples: () => [{ title: 'Maya Lin', date: d(-3), kind: 'User research', role: 'Ops manager', verdict: 'Good', qa: [{ q: 'Biggest pain?', a: 'Chasing status updates.' }], followup: true }]
  });

  A('questions', 'Open Questions', 'Question', 'search', KN, 'Questions you want answered: status, who can answer, the answer and where you found it.', {
    board: 'status', sort: '-created', titleLabel: 'Question',
    fields: [s('status', 'Status', ['Open', 'Researching', 'Answered', 'Dropped'], { def: 'Open' }), s('priority', 'Priority', ['Low', 'Medium', 'High'], { def: 'Medium', list: true }), t('ask', 'Ask who'), t('topic', 'Topic', { list: true }), md('answer', 'Answer', { rows: 5 }), ur('source', 'Source')],
    ins: (l) => [['Open', cnt(l, (x) => ['Open', 'Researching'].includes(x.status))], ['High priority open', cnt(l, (x) => x.priority === 'High' && x.status !== 'Answered' && x.status !== 'Dropped')], ['Answered', cnt(l, (x) => x.status === 'Answered')]],
    tpl: [['Research question', { status: 'Researching' }], ['Ask a colleague', { priority: 'Low' }]],
    samples: () => [{ title: 'Why did signups dip in March?', status: 'Researching', priority: 'High', ask: 'Growth team', topic: 'Growth' }]
  });

  A('cheatsheets', 'Cheat Sheets', 'Cheat sheet', 'list', KN, 'Quick-reference sheets of commands, shortcuts and formulas you look up often.', {
    sort: 'title', views: ['gallery', 'list', 'table'], titleLabel: 'Sheet name',
    fields: [t('topic', 'Topic', { list: true }), ms('tags', 'Tags', ['Code', 'Command line', 'Design', 'Writing', 'Maths', 'Tools']), ln('rows', 'Entries', [{ k: 'key', label: 'Command / key', w: '38%' }, { k: 'what', label: 'What it does' }]), md('notes', 'Notes', { rows: 3 })],
    quick: () => [{ label: 'Copy as table', icon: 'copy', run: (x) => copy((x.rows || []).map((r) => r.key + '\t' + (r.what || '')).join('\n')) }],
    ins: (l) => [['Sheets', l.length], ['Entries', E.sum(l, (x) => (x.rows || []).length)], ['Top topic', top(l, (x) => x.topic)]],
    tpl: [['Keyboard shortcuts', { rows: [{ key: 'Ctrl+C', what: 'Copy' }, { key: 'Ctrl+V', what: 'Paste' }] }], ['Command line', { topic: 'Terminal' }]],
    samples: () => [{ title: 'Git basics', topic: 'Code', tags: ['Code'], rows: [{ key: 'git status', what: 'Show changes' }, { key: 'git switch -c name', what: 'New branch' }] }]
  });

  A('lessons', 'Lessons Learned', 'Lesson', 'journal', KN, 'Capture what happened, what you learned and what to do differently next time.', {
    date: 'date', sort: '-date', views: ['list', 'table', 'chart'], titleLabel: 'Lesson',
    fields: [dt('date', 'Date', { def: () => T() }), t('project', 'Project / context', { list: true }), s('type', 'Type', ['Went well', 'Went badly', 'Surprise', 'Process'], { list: true }), md('what', 'What happened', { rows: 4 }), md('learn', 'What we learned', { rows: 4 }), md('next', 'Do next time', { rows: 3 }), ck('applied', 'Applied')],
    chart: [{ title: 'Lessons by type', type: 'bar', by: 'type' }],
    ins: (l) => [['Not yet applied', cnt(l, (x) => !x.applied)], ['This year', cnt(l, (x) => thisYear(x.date))], ['Top type', top(l, (x) => x.type)]],
    tpl: [['Post-project', { type: 'Process' }], ['Mistake', { type: 'Went badly' }]],
    samples: () => [{ title: 'Estimate with a range, not a number', date: d(-12), project: 'Website rebuild', type: 'Process', learn: 'Single figures were treated as promises.', next: 'Give best, likely and worst cases.' }]
  });

  /* =============================== STUDIO =============================== */
  A('newsletters', 'Newsletters', 'Issue', 'mail', ST, 'Plan and track newsletter issues: subject lines, send dates, sections and open rates.', {
    board: 'status', date: 'send', sort: '-send', titleLabel: 'Subject line',
    fields: [s('status', 'Status', ['Idea', 'Drafting', 'Scheduled', 'Sent'], { def: 'Idea' }), dt('send', 'Send date', { due: 2 }), s('list', 'List', ['Everyone', 'Customers', 'Leads', 'Subscribers'], { list: true }), n('sent', 'Recipients', { sum: true }), pc('open', 'Open rate'), pc('click', 'Click rate'), cl('sections', 'Sections'), md('body', 'Draft', { rows: 8 })],
    ins: (l) => [['Scheduled', cnt(l, (x) => x.status === 'Scheduled')], ['Average open rate', rd(avg(l.filter((x) => x.status === 'Sent'), (x) => x.open)) ? rd(avg(l.filter((x) => x.status === 'Sent'), (x) => x.open)) + '%' : ''], ['Sent this year', cnt(l, (x) => x.status === 'Sent' && thisYear(x.send))]],
    tpl: [['Monthly update', { list: 'Everyone', sections: [{ t: 'Headline', d: false }, { t: 'Product news', d: false }, { t: 'Tip of the month', d: false }] }], ['Promo', { list: 'Leads' }]],
    samples: () => [{ title: 'Three tips to start the year', status: 'Scheduled', send: d(3), list: 'Subscribers', sections: [{ t: 'Tip 1', d: true }, { t: 'Tip 2', d: false }] }, { title: 'December wrap-up', status: 'Sent', send: d(-20), sent: 1840, open: 42, click: 6.1 }]
  });

  A('characters', 'Characters', 'Character', 'user', ST, 'Character sheets for stories, games and scripts: traits, backstory, goals and relationships.', {
    sort: 'title', views: ['gallery', 'list', 'table', 'board'], board: 'role', titleLabel: 'Name',
    fields: [s('role', 'Role', ['Protagonist', 'Antagonist', 'Ally', 'Mentor', 'Minor'], { def: 'Minor', list: true }), n('age', 'Age'), t('occupation', 'Occupation'), ms('traits', 'Traits', ['Brave', 'Cunning', 'Kind', 'Stubborn', 'Funny', 'Secretive', 'Loyal']), lt('goal', 'Goal'), lt('fear', 'Fear / flaw'), md('backstory', 'Backstory', { rows: 5 }), ln('relations', 'Relationships', [{ k: 'who', label: 'Character' }, { k: 'how', label: 'Relationship' }])],
    ins: (l) => [['Characters', l.length], ['Protagonists', cnt(l, (x) => x.role === 'Protagonist')], ['No goal yet', cnt(l, (x) => !x.goal)]],
    tpl: [['Hero', { role: 'Protagonist' }], ['Villain', { role: 'Antagonist' }]],
    samples: () => [{ title: 'Iris Vale', role: 'Protagonist', age: 29, occupation: 'Cartographer', traits: ['Brave', 'Stubborn'], goal: 'Map the drowned city.', fear: 'Being forgotten.' }, { title: 'Captain Roe', role: 'Mentor', age: 58 }]
  });

  A('worldbuilding', 'Worldbuilding', 'Entry', 'globe', ST, 'Wiki for invented worlds: places, factions, magic, history, languages and items.', {
    sort: 'title', views: ['list', 'gallery', 'table', 'board'], board: 'kind', plural: 'Entries', titleLabel: 'Name',
    fields: [s('kind', 'Kind', ['Place', 'Faction', 'Person', 'Item', 'Event', 'Creature', 'Language', 'Rule'], { def: 'Place', list: true }), t('region', 'Region / era', { list: true }), md('desc', 'Description', { rows: 6 }), t('links', 'Connected entries'), ur('map', 'Map or image link')],
    ins: (l) => [['Entries', l.length], ['Top kind', top(l, (x) => x.kind)], ['Undescribed', cnt(l, (x) => !x.desc)]],
    tpl: [['Place', { kind: 'Place' }], ['Faction', { kind: 'Faction' }]],
    samples: () => [{ title: 'The Drowned City', kind: 'Place', region: 'Southern coast', desc: 'Flooded centuries ago; towers still break the water.' }, { title: 'Order of Tides', kind: 'Faction' }]
  });

  A('shoots', 'Shot Lists', 'Shoot', 'image', ST, 'Photo and video shoot planning with locations, call times, shot checklists and gear.', {
    board: 'status', date: 'date', sort: 'date', titleLabel: 'Shoot',
    fields: [dt('date', 'Date', { def: () => T(), due: 2 }), tm('call', 'Call time'), t('location', 'Location', { list: true }), s('status', 'Status', ['Planning', 'Booked', 'Shot', 'Editing', 'Delivered'], { def: 'Planning' }), s('kind', 'Type', ['Photo', 'Video', 'Both'], { list: true }), pg('done', 'Shots captured', { calc: (it) => ckPct(it.shots) }), cl('shots', 'Shot list'), cl('gear', 'Gear'), md('notes', 'Notes', { rows: 3 })],
    ins: (l) => [['Upcoming', cnt(l, (x) => x.date >= T() && ['Planning', 'Booked'].includes(x.status))], ['In editing', cnt(l, (x) => x.status === 'Editing')], ['Delivered', cnt(l, (x) => x.status === 'Delivered')]],
    tpl: [['Product shoot', { kind: 'Photo', shots: [{ t: 'Hero shot', d: false }, { t: 'Detail', d: false }, { t: 'In use', d: false }], gear: [{ t: 'Camera', d: false }, { t: 'Tripod', d: false }, { t: 'Spare batteries', d: false }] }], ['Interview', { kind: 'Video' }]],
    samples: () => [{ title: 'Spring catalogue', date: d(8), call: '08:30', location: 'Studio B', status: 'Booked', kind: 'Photo', shots: [{ t: 'Hero shot', d: false }, { t: 'Detail', d: false }], gear: [{ t: 'Camera', d: false }] }]
  });

  A('designs', 'Design Feedback', 'Design', 'palette', ST, 'Design review rounds: version, reviewers, feedback to action and sign-off.', {
    board: 'status', date: 'due', sort: 'due', titleLabel: 'Design',
    fields: [t('version', 'Version', { def: 'v1' }), s('status', 'Status', ['Draft', 'In review', 'Changes requested', 'Approved'], { def: 'Draft' }), dt('due', 'Review due', { due: 2 }), t('reviewers', 'Reviewers'), ur('link', 'File link'), pg('fixed', 'Feedback addressed', { calc: (it) => ckPct(it.feedback) }), cl('feedback', 'Feedback'), md('notes', 'Notes', { rows: 3 })],
    ins: (l) => [['In review', cnt(l, (x) => x.status === 'In review')], ['Open feedback', E.sum(l, (x) => cnt(x.feedback || [], (f) => !f.d))], ['Approved', cnt(l, (x) => x.status === 'Approved')]],
    tpl: [['Logo round', { version: 'v1' }], ['Page layout', {}]],
    samples: () => [{ title: 'Homepage hero', version: 'v3', status: 'Changes requested', due: d(2), reviewers: 'Dana, Lee', feedback: [{ t: 'Larger headline', d: true }, { t: 'Warmer image', d: false }] }]
  });

  A('practice', 'Practice Log', 'Session', 'music', ST, 'Log instrument, craft or skill practice sessions with minutes, focus and streaks.', {
    date: 'date', sort: '-date', views: ['list', 'table', 'calendar', 'chart'], titleLabel: 'Piece / focus',
    fields: [dt('date', 'Date', { def: () => T() }), t('skill', 'Instrument / skill', { list: true }), n('min', 'Minutes', { sum: true, def: 30, list: true }), rt('quality', 'How it went'), t('bpm', 'Tempo / level'), md('notes', 'Notes', { rows: 3 })],
    chart: [{ title: 'Minutes per day', type: 'line', x: 'date', y: ['min'] }, { title: 'Minutes by skill', render: (l) => E.barChart(sumBy(l, (x) => x.skill, (x) => num(x.min))) }],
    ins: (l) => [['Streak', K6.streak(l.map((x) => x.date)) + ' days'], ['This week', E.sum(l.filter((x) => x.date >= d(-6)), (x) => num(x.min)) + ' min'], ['Total hours', rd(E.sum(l, (x) => num(x.min)) / 60)]],
    tpl: [['Scales warm-up', { min: 15 }], ['Full session', { min: 45 }]],
    samples: () => [{ title: 'Nocturne in E-flat', date: T(), skill: 'Piano', min: 40, quality: 4 }, { title: 'Scales', date: d(-1), skill: 'Piano', min: 20, quality: 3 }]
  });

  A('tracks', 'Music Projects', 'Track', 'music', ST, 'Songs and tracks in progress: key, tempo, stage, collaborators and next steps.', {
    board: 'status', sort: 'title', titleLabel: 'Track',
    fields: [s('status', 'Stage', ['Idea', 'Writing', 'Recording', 'Mixing', 'Mastered', 'Released'], { def: 'Idea' }), t('key', 'Key'), n('bpm', 'BPM'), t('collab', 'Collaborators'), dt('deadline', 'Deadline', { due: 7 }), cl('todo', 'To do'), md('lyrics', 'Lyrics / notes', { rows: 6 }), ur('demo', 'Demo link')],
    ins: (l) => [['In progress', cnt(l, (x) => !['Idea', 'Released'].includes(x.status))], ['Released', cnt(l, (x) => x.status === 'Released')], ['Deadlines soon', cnt(l, (x) => x.deadline && x.deadline <= d(14) && x.status !== 'Released')]],
    tpl: [['New song', { status: 'Idea' }], ['Cover', {}]],
    samples: () => [{ title: 'Late Train', status: 'Mixing', key: 'Am', bpm: 96, deadline: d(10), todo: [{ t: 'Vocal comp', d: true }, { t: 'Reverb pass', d: false }] }]
  });

  A('crafts', 'Craft Projects', 'Project', 'pencil', ST, 'Knitting, woodwork, sewing and other making: materials, progress, cost and photos.', {
    board: 'status', amount: 'cost', sort: '-created', titleLabel: 'Project',
    fields: [s('kind', 'Craft', ['Knitting', 'Sewing', 'Woodwork', 'Pottery', 'Painting', 'Other'], { list: true }), s('status', 'Status', ['Planned', 'Making', 'Paused', 'Finished'], { def: 'Planned' }), dt('started', 'Started'), pg('progress', 'Progress', { calc: (it) => ckPct(it.steps) }), cl('steps', 'Steps'), ln('materials', 'Materials', [{ k: 'item', label: 'Item' }, { k: 'qty', label: 'Qty', type: 'number', w: '80px' }, { k: 'cost', label: 'Cost', type: 'money', w: '110px' }]), m('cost', 'Material cost', { calc: (it) => E.sum(it.materials || [], (r) => num(r.cost)), sum: true }), md('notes', 'Notes', { rows: 3 })],
    ins: (l) => [['Making now', cnt(l, (x) => x.status === 'Making')], ['Finished', cnt(l, (x) => x.status === 'Finished')], ['Spent on materials', E.money(E.sum(l, (x) => E.sum(x.materials || [], (r) => num(r.cost))))]],
    tpl: [['Knit scarf', { kind: 'Knitting', steps: [{ t: 'Cast on', d: false }, { t: 'Knit body', d: false }, { t: 'Cast off', d: false }] }], ['Wood shelf', { kind: 'Woodwork' }]],
    samples: () => [{ title: 'Winter scarf', kind: 'Knitting', status: 'Making', started: d(-14), steps: [{ t: 'Cast on', d: true }, { t: 'Knit body', d: false }], materials: [{ item: 'Wool', qty: 3, cost: 18 }] }]
  });

  /* =============================== MONEY =============================== */
  A('income', 'Income Sources', 'Source', 'wallet', MO, 'Salary, side income and passive income with amounts, frequency and a yearly total.', {
    amount: 'yearly', sort: 'title', views: ['table', 'list', 'chart'], defaultView: 'table', titleLabel: 'Source',
    fields: [s('kind', 'Kind', ['Salary', 'Freelance', 'Rental', 'Dividends', 'Interest', 'Benefits', 'Other'], { list: true }), m('amount', 'Amount', { list: true }), s('freq', 'Frequency', [['52', 'Weekly'], ['12', 'Monthly'], ['4', 'Quarterly'], ['1', 'Yearly'], ['0', 'One-off']], { def: '12' }), m('yearly', 'Per year', { calc: (it) => num(it.amount) * (it.freq === '0' ? 1 : num(it.freq)), sum: true }), ck('active', 'Active', { def: true }), lt('notes', 'Notes', { rows: 2 })],
    chart: [{ title: 'Yearly income by kind', render: (l) => E.barChart(sumBy(l.filter((x) => x.active !== false), (x) => x.kind, (x) => num(x.amount) * (x.freq === '0' ? 1 : num(x.freq))), { money: true }) }],
    ins: (l) => [['Per month (active)', E.money(E.sum(l.filter((x) => x.active !== false), (x) => (num(x.amount) * (x.freq === '0' ? 0 : num(x.freq))) / 12))], ['Sources', cnt(l, (x) => x.active !== false)], ['Biggest', top(l, (x) => x.kind)]],
    tpl: [['Salary', { kind: 'Salary', freq: '12' }], ['Side income', { kind: 'Freelance', freq: '12' }]],
    samples: () => [{ title: 'Day job', kind: 'Salary', amount: 3400, freq: '12', active: true }, { title: 'Weekend design work', kind: 'Freelance', amount: 600, freq: '12', active: true }]
  });

  const net = (it) => num(it.gross) - num(it.tax) - num(it.pension) - num(it.other);
  A('paychecks', 'Paychecks', 'Paycheck', 'bill', MO, 'Pay slips with gross, tax, deductions and net pay, plus year-to-date totals.', {
    date: 'date', amount: 'net', sort: '-date', views: ['table', 'list', 'chart', 'calendar'], defaultView: 'table', titleLabel: 'Employer / period',
    fields: [dt('date', 'Pay date', { def: () => T() }), m('gross', 'Gross', { sum: true }), m('tax', 'Tax', { sum: true }), m('pension', 'Pension'), m('other', 'Other deductions'), m('net', 'Net pay', { calc: net, sum: true, list: true }), n('hours', 'Hours', { dec: 1 }), md('notes', 'Notes', { rows: 2 })],
    chart: [{ title: 'Net pay over time', render: (l) => K6.line(l, [['Net pay', net]], 'date', { money: true }) }],
    ins: (l) => [['Year to date (net)', E.money(E.sum(l.filter((x) => thisYear(x.date)), net))], ['Tax rate', (() => { const g = E.sum(l, (x) => num(x.gross)); return g ? Math.round((E.sum(l, (x) => num(x.tax)) / g) * 100) + '%' : ''; })()], ['Latest net', (() => { const x = l.slice().sort((a, b) => String(b.date).localeCompare(String(a.date)))[0]; return x ? E.money(net(x)) : ''; })()]],
    tpl: [['Monthly pay', {}], ['Bonus', {}]],
    samples: () => [{ title: 'Halcyon Ltd, this month', date: d(-4), gross: 4200, tax: 780, pension: 210, other: 0 }, { title: 'Halcyon Ltd, last month', date: d(-34), gross: 4200, tax: 780, pension: 210 }]
  });

  const util = (it) => (+it.limit ? (num(it.balance) / +it.limit) * 100 : '');
  A('creditcards', 'Credit Cards', 'Card', 'debt', MO, 'Credit cards with balances, limits, utilisation, APR and payment due dates.', {
    date: 'due', sort: 'due', titleLabel: 'Card',
    fields: [t('issuer', 'Issuer', { list: true }), m('limit', 'Credit limit'), m('balance', 'Balance', { sum: true, list: true }), pc('util', 'Utilisation', { calc: util, list: true }), pc('apr', 'APR'), m('minimum', 'Minimum payment'), dt('due', 'Payment due', { due: 5 }), ck('autopay', 'Autopay on'), md('notes', 'Notes', { rows: 2 })],
    ins: (l) => [['Total owed', E.money(E.sum(l, (x) => num(x.balance)))], ['Over 30% used', cnt(l, (x) => util(x) !== '' && util(x) > 30)], ['Due in 7 days', cnt(l, (x) => x.due && x.due >= T() && x.due <= d(7))]],
    tpl: [['Everyday card', { autopay: true }], ['Store card', {}]],
    samples: () => [{ title: 'Everyday Visa', issuer: 'Metro Bank', limit: 5000, balance: 1450, apr: 21.9, minimum: 35, due: d(6), autopay: true }]
  });

  A('mortgage', 'Loans & Mortgage', 'Loan', 'bank', MO, 'Loans with rate, term and monthly payment; see payoff date and total interest.', {
    date: 'payoff', sort: 'title', titleLabel: 'Loan',
    fields: [s('kind', 'Kind', ['Mortgage', 'Car', 'Student', 'Personal', 'Other'], { list: true }), m('principal', 'Amount borrowed'), pc('rate', 'Interest rate'), n('years', 'Term (years)', { dec: 1 }), m('payment', 'Monthly payment', { list: true, calc: (it) => { const P = num(it.principal), r = num(it.rate) / 1200, N = num(it.years) * 12; if (!P || !N) return ''; return r ? (P * r) / (1 - Math.pow(1 + r, -N)) : P / N; } }), m('interest', 'Total interest', { calc: (it) => { const P = num(it.principal), r = num(it.rate) / 1200, N = num(it.years) * 12; if (!P || !N) return ''; const pay = r ? (P * r) / (1 - Math.pow(1 + r, -N)) : P / N; return pay * N - P; } }), dt('start', 'Start date'), dt('payoff', 'Payoff date', { calc: (it) => (it.start && it.years ? E.addDays(it.start, Math.round(num(it.years) * 365.25)) : '') }), m('paid', 'Paid off so far'), md('notes', 'Notes', { rows: 2 })],
    ins: (l) => [['Monthly payments', E.money(E.sum(l, (x) => { const P = num(x.principal), r = num(x.rate) / 1200, N = num(x.years) * 12; return P && N ? (r ? (P * r) / (1 - Math.pow(1 + r, -N)) : P / N) : 0; }))], ['Borrowed', E.money(E.sum(l, (x) => num(x.principal)))], ['Remaining', E.money(E.sum(l, (x) => Math.max(0, num(x.principal) - num(x.paid))))]],
    tpl: [['Mortgage', { kind: 'Mortgage', years: 25 }], ['Car loan', { kind: 'Car', years: 4 }]],
    samples: () => [{ title: 'Home mortgage', kind: 'Mortgage', principal: 240000, rate: 4.2, years: 25, start: d(-900), paid: 18000 }, { title: 'Car loan', kind: 'Car', principal: 12000, rate: 6.5, years: 4, start: d(-300), paid: 3200 }]
  });

  const fv = (it) => { const yrs = Math.max(0, num(it.retireAge) - num(it.age)), r = num(it.ret) / 100; const bal = num(it.saved) * Math.pow(1 + r, yrs); const c = num(it.monthly) * 12; return bal + (r ? c * ((Math.pow(1 + r, yrs) - 1) / r) : c * yrs); };
  A('retirement', 'Retirement Planner', 'Scenario', 'sun', MO, 'Project retirement savings from age, savings, contributions and expected returns.', {
    sort: 'title', views: ['list', 'table', 'chart'], plural: 'Scenarios', titleLabel: 'Scenario',
    fields: [n('age', 'Current age'), n('retireAge', 'Retire at', { def: 65 }), m('saved', 'Saved so far'), m('monthly', 'Saving per month'), pc('ret', 'Expected yearly return', { def: 5 }), m('target', 'Target pot'), m('projected', 'Projected pot', { calc: fv, list: true }), pg('onTrack', 'Towards target', { calc: (it) => (num(it.target) ? Math.min(100, (fv(it) / num(it.target)) * 100) : '') }), m('income', 'Safe yearly income (4%)', { calc: (it) => fv(it) * 0.04 }), md('notes', 'Assumptions', { rows: 3 })],
    chart: [{ title: 'Projected pot by scenario', render: (l) => E.barChart(l.map((x) => ({ l: x.title, v: Math.round(fv(x)) })), { money: true }) }],
    ins: (l) => [['Best projection', E.money(Math.max(0, ...l.map(fv)))], ['Scenarios short of target', cnt(l, (x) => num(x.target) && fv(x) < num(x.target))], ['Years to go (first)', l[0] ? Math.max(0, num(l[0].retireAge) - num(l[0].age)) : '']],
    tpl: [['Base case', { ret: 5, retireAge: 65 }], ['Retire early', { retireAge: 60, ret: 5 }]],
    samples: () => [{ title: 'Base case', age: 35, retireAge: 65, saved: 42000, monthly: 600, ret: 5, target: 900000 }, { title: 'Save more', age: 35, retireAge: 65, saved: 42000, monthly: 900, ret: 5, target: 900000 }]
  });

  A('receipts', 'Receipts', 'Receipt', 'receipt', MO, 'Keep receipts with vendor, amount, tax, category and warranty or return deadlines.', {
    date: 'date', amount: 'amount', sort: '-date', views: ['table', 'list', 'calendar', 'chart'], defaultView: 'table', titleLabel: 'Vendor',
    fields: [dt('date', 'Date', { def: () => T() }), m('amount', 'Total', { sum: true, list: true }), m('tax', 'Tax / VAT'), s('category', 'Category', ['Groceries', 'Electronics', 'Clothing', 'Travel', 'Office', 'Home', 'Other'], { list: true }), s('pay', 'Paid with', ['Card', 'Cash', 'Transfer']), ck('claim', 'Claimable expense'), dt('returnBy', 'Return by', { due: 7 }), dt('warranty', 'Warranty ends', { due: 30 }), lt('notes', 'Notes', { rows: 2 })],
    chart: [{ title: 'Spend by category', render: (l) => E.barChart(sumBy(l, (x) => x.category, (x) => num(x.amount)), { money: true }) }],
    ins: (l) => [['This month', E.money(E.sum(l.filter((x) => String(x.date).slice(0, 7) === monthKey()), (x) => num(x.amount)))], ['Claimable', E.money(E.sum(l.filter((x) => x.claim), (x) => num(x.amount)))], ['Return window open', cnt(l, (x) => x.returnBy && x.returnBy >= T())]],
    tpl: [['Electronics', { category: 'Electronics', warranty: d(365) }], ['Business expense', { claim: true }]],
    samples: () => [{ title: 'TechMart', date: d(-5), amount: 129.99, tax: 21.67, category: 'Electronics', returnBy: d(9), warranty: d(360) }, { title: 'GreenGrocer', date: d(-1), amount: 34.2, category: 'Groceries' }]
  });

  A('prices', 'Price Tracker', 'Item', 'tag', MO, 'Watch prices for things you want to buy: target price, current price and where it is cheapest.', {
    board: 'status', sort: 'title', titleLabel: 'Item',
    fields: [s('status', 'Status', ['Watching', 'Buy now', 'Bought', 'Dropped'], { def: 'Watching' }), m('target', 'Target price'), m('current', 'Current price', { list: true }), m('gap', 'Over target by', { calc: (it) => (it.current !== '' && it.target !== '' ? num(it.current) - num(it.target) : '') }), t('store', 'Best store'), ur('url', 'Link'), ln('hist', 'Price history', [{ k: 'date', label: 'Date', type: 'date', w: '160px', def: () => T() }, { k: 'price', label: 'Price', type: 'money', w: '130px' }, { k: 'store', label: 'Store' }]), lt('notes', 'Notes')],
    ins: (l) => [['At or below target', cnt(l, (x) => x.status === 'Watching' && x.current !== '' && x.target !== '' && num(x.current) <= num(x.target))], ['Watching', cnt(l, (x) => x.status === 'Watching')], ['Saved vs first price', E.money(E.sum(l, (x) => ((x.hist || [])[0] && x.current !== '' ? Math.max(0, num(x.hist[0].price) - num(x.current)) : 0)))]],
    tpl: [['Gadget', {}], ['Big purchase', { status: 'Watching' }]],
    samples: () => [{ title: 'Noise-cancelling headphones', target: 220, current: 249, store: 'AudioHub', hist: [{ date: d(-30), price: 279, store: 'AudioHub' }, { date: T(), price: 249, store: 'AudioHub' }] }]
  });

  A('rentals', 'Rental Properties', 'Property', 'building', MO, 'Rental properties with tenants, rent, expenses, yield and lease dates.', {
    date: 'leaseEnd', sort: 'title', titleLabel: 'Property',
    fields: [t('address', 'Address'), t('tenant', 'Tenant', { list: true }), m('rent', 'Monthly rent', { sum: true, list: true }), m('costs', 'Monthly costs'), m('net', 'Net per month', { calc: (it) => num(it.rent) - num(it.costs), sum: true }), m('value', 'Property value'), pc('yield', 'Gross yield', { calc: (it) => (num(it.value) ? ((num(it.rent) * 12) / num(it.value)) * 100 : '') }), dt('leaseEnd', 'Lease ends', { due: 60 }), m('deposit', 'Deposit held'), ck('vacant', 'Vacant'), md('notes', 'Notes', { rows: 3 })],
    ins: (l) => [['Net per year', E.money(E.sum(l, (x) => (num(x.rent) - num(x.costs)) * 12))], ['Vacant', cnt(l, (x) => x.vacant)], ['Leases ending in 90 days', cnt(l, (x) => x.leaseEnd && x.leaseEnd >= T() && x.leaseEnd <= d(90))]],
    tpl: [['Flat', {}], ['House', {}]],
    samples: () => [{ title: '12 Elm Street', address: '12 Elm Street', tenant: 'J. Parker', rent: 1250, costs: 310, value: 210000, leaseEnd: d(75), deposit: 1250 }]
  });

  /* =============================== ADMIN =============================== */
  A('memberships', 'Memberships', 'Membership', 'id', AD, 'Gym, club and professional memberships with fees, renewal dates and member numbers.', {
    date: 'renews', amount: 'fee', sort: 'renews', titleLabel: 'Membership',
    fields: [t('org', 'Organisation', { list: true }), t('number', 'Member number'), m('fee', 'Fee', { sum: true }), s('freq', 'Billed', ['Monthly', 'Yearly', 'One-off'], { def: 'Yearly' }), dt('renews', 'Renews', { due: 30 }), ck('auto', 'Auto-renews'), ur('portal', 'Member portal'), md('perks', 'Perks / notes', { rows: 3 })],
    ins: (l) => [['Yearly cost', E.money(E.sum(l, (x) => num(x.fee) * (x.freq === 'Monthly' ? 12 : x.freq === 'Yearly' ? 1 : 0)))], ['Renewing in 30 days', cnt(l, (x) => x.renews && x.renews >= T() && x.renews <= d(30))], ['Auto-renew on', cnt(l, (x) => x.auto)]],
    tpl: [['Gym', { freq: 'Monthly' }], ['Professional body', { freq: 'Yearly' }]],
    samples: () => [{ title: 'City Gym', org: 'City Gym Ltd', number: 'G-20417', fee: 34, freq: 'Monthly', renews: d(12), auto: true }, { title: 'Design Institute', fee: 180, freq: 'Yearly', renews: d(90) }]
  });

  A('appointments', 'Appointments', 'Appointment', 'calendar', AD, 'Personal appointments with places, times, what to bring and follow-ups.', {
    date: 'date', sort: 'date', views: ['list', 'table', 'calendar'], titleLabel: 'Appointment',
    fields: [dt('date', 'Date', { def: () => T(), due: 2 }), tm('time', 'Time'), s('kind', 'Type', ['Medical', 'Dental', 'Legal', 'Financial', 'Government', 'Personal', 'Other'], { list: true }), t('place', 'Place'), ph('phone', 'Phone'), cl('bring', 'What to bring'), s('status', 'Status', ['Booked', 'Done', 'Cancelled'], { def: 'Booked' }), dt('next', 'Book next by'), md('notes', 'Notes', { rows: 3 })],
    ins: (l) => [['Upcoming', cnt(l, (x) => x.date >= T() && x.status === 'Booked')], ['This week', cnt(l, (x) => x.date >= T() && x.date <= d(6) && x.status === 'Booked')], ['Need rebooking', cnt(l, (x) => x.next && x.next <= d(14) && x.status === 'Done')]],
    tpl: [['Doctor', { kind: 'Medical', bring: [{ t: 'ID', d: false }, { t: 'List of questions', d: false }] }], ['Bank meeting', { kind: 'Financial' }]],
    samples: () => [{ title: 'Dentist check-up', date: d(5), time: '09:30', kind: 'Dental', place: 'Smile Dental', bring: [{ t: 'Insurance card', d: false }] }]
  });

  A('emergency', 'Emergency Info', 'Entry', 'shield', AD, 'Emergency contacts, medical details, insurance and where to find important things.', {
    sort: 'title', views: ['list', 'table'], plural: 'Entries', titleLabel: 'Entry',
    fields: [s('kind', 'Kind', ['Contact', 'Medical', 'Insurance', 'Utilities', 'Location of documents', 'Other'], { def: 'Contact', list: true }), t('who', 'Name / provider', { list: true }), ph('phone', 'Phone', { list: true }), t('ref', 'Policy / reference'), md('details', 'Details', { rows: 5 }), dt('checked', 'Last checked', { def: () => T() })],
    ins: (l) => [['Entries', l.length], ['Not checked in a year', cnt(l, (x) => !x.checked || x.checked < d(-365))], ['Contacts', cnt(l, (x) => x.kind === 'Contact')]],
    quick: () => [{ label: 'Copy details', icon: 'copy', run: (x) => copy([x.title, x.who, x.phone, x.ref].filter(Boolean).join(' · ')) }],
    tpl: [['Emergency contact', { kind: 'Contact' }], ['Home insurance', { kind: 'Insurance' }]],
    samples: () => [{ title: 'Next of kin', kind: 'Contact', who: 'Sam Rivera', phone: '555-0148', checked: d(-30) }, { title: 'Water shut-off valve', kind: 'Location of documents', details: 'Under the kitchen sink, left side.' }]
  });

  A('legal', 'Legal Matters', 'Matter', 'gavel', AD, 'Legal matters and cases with parties, key dates, documents and next actions.', {
    board: 'status', date: 'next', sort: 'next', titleLabel: 'Matter',
    fields: [s('kind', 'Type', ['Contract', 'Dispute', 'Employment', 'Property', 'IP', 'Compliance', 'Other'], { list: true }), s('status', 'Status', ['Open', 'Waiting', 'In progress', 'Closed'], { def: 'Open' }), t('counsel', 'Lawyer / counsel'), t('parties', 'Parties'), dt('next', 'Next date', { due: 7 }), m('fees', 'Fees to date', { sum: true }), cl('docs', 'Documents'), md('notes', 'Notes', { rows: 5 })],
    ins: (l) => [['Open', cnt(l, (x) => x.status !== 'Closed')], ['Dates in 14 days', cnt(l, (x) => x.next && x.next >= T() && x.next <= d(14) && x.status !== 'Closed')], ['Fees', E.money(E.sum(l, (x) => num(x.fees)))]],
    tpl: [['Contract review', { kind: 'Contract' }], ['Dispute', { kind: 'Dispute' }]],
    samples: () => [{ title: 'Supplier contract renewal', kind: 'Contract', status: 'In progress', counsel: 'Hale & Co', next: d(8), fees: 650, docs: [{ t: 'Current contract', d: true }, { t: 'Redline', d: false }] }]
  });

  A('applications', 'Applications', 'Application', 'upload', AD, 'Job, visa, school and permit applications: stage, deadlines, documents and outcomes.', {
    board: 'status', date: 'deadline', sort: 'deadline', titleLabel: 'Application',
    fields: [s('kind', 'Kind', ['Job', 'Visa', 'School', 'Permit', 'Licence', 'Other'], { list: true }), t('org', 'Organisation', { list: true }), s('status', 'Status', ['Preparing', 'Submitted', 'Interview', 'Offer', 'Accepted', 'Rejected'], { def: 'Preparing' }), dt('deadline', 'Deadline', { due: 5 }), dt('submitted', 'Submitted on'), pg('ready', 'Documents ready', { calc: (it) => ckPct(it.docs) }), cl('docs', 'Documents'), m('fee', 'Fee', { sum: true }), ur('link', 'Portal link'), md('notes', 'Notes', { rows: 3 })],
    ins: (l) => [['In progress', cnt(l, (x) => !['Accepted', 'Rejected'].includes(x.status))], ['Deadlines in 14 days', cnt(l, (x) => x.deadline && x.deadline >= T() && x.deadline <= d(14) && x.status === 'Preparing')], ['Offers', cnt(l, (x) => ['Offer', 'Accepted'].includes(x.status))]],
    tpl: [['Job application', { kind: 'Job', docs: [{ t: 'CV', d: false }, { t: 'Cover letter', d: false }] }], ['Visa', { kind: 'Visa', docs: [{ t: 'Passport', d: false }, { t: 'Photos', d: false }] }]],
    samples: () => [{ title: 'Product designer role', kind: 'Job', org: 'Northwind', status: 'Interview', deadline: d(-5), docs: [{ t: 'CV', d: true }, { t: 'Cover letter', d: true }] }, { title: 'Passport renewal', kind: 'Permit', status: 'Preparing', deadline: d(20), fee: 85 }]
  });

  A('parcels', 'Parcels', 'Parcel', 'package', AD, 'Track parcels you are expecting or sending, with carriers, tracking numbers and ETAs.', {
    board: 'status', date: 'eta', sort: 'eta', titleLabel: 'What is it',
    fields: [s('dir', 'Direction', ['Incoming', 'Outgoing'], { def: 'Incoming' }), t('carrier', 'Carrier', { list: true }), t('tracking', 'Tracking number', { list: true }), s('status', 'Status', ['Ordered', 'Shipped', 'Out for delivery', 'Delivered', 'Problem'], { def: 'Ordered' }), dt('eta', 'Expected', { due: 1 }), t('from', 'From / to'), ck('signed', 'Signature needed'), lt('notes', 'Notes', { rows: 2 })],
    ins: (l) => [['On the way', cnt(l, (x) => ['Shipped', 'Out for delivery'].includes(x.status))], ['Late', cnt(l, (x) => x.eta && x.eta < T() && x.status !== 'Delivered')], ['Problems', cnt(l, (x) => x.status === 'Problem')]],
    quick: () => [{ label: 'Copy tracking number', icon: 'copy', run: (x) => copy(x.tracking || '') }, { label: 'Mark delivered', icon: 'check', run: (x) => { K.db.update('parcels', x.id, { status: 'Delivered' }); K.shell.render(); } }],
    tpl: [['Online order', { dir: 'Incoming' }], ['Return parcel', { dir: 'Outgoing' }]],
    samples: () => [{ title: 'Standing desk', dir: 'Incoming', carrier: 'FastShip', tracking: 'FS99201733', status: 'Shipped', eta: d(2) }, { title: 'Returned boots', dir: 'Outgoing', status: 'Shipped', eta: d(4) }]
  });

  A('renewals', 'Renewals', 'Renewal', 'repeat', AD, 'Insurance, warranties, licences and contracts that renew, with notice dates and costs.', {
    date: 'renews', amount: 'cost', sort: 'renews', titleLabel: 'What renews',
    fields: [s('kind', 'Kind', ['Insurance', 'Warranty', 'Licence', 'Subscription', 'Contract', 'Domain', 'Other'], { list: true }), t('provider', 'Provider', { list: true }), m('cost', 'Cost', { sum: true }), s('freq', 'Billed', ['Monthly', 'Yearly', 'One-off'], { def: 'Yearly' }), dt('renews', 'Renews on', { due: 30 }), n('notice', 'Notice (days)', { def: 30 }), dt('act', 'Decide by', { calc: (it) => (it.renews ? E.addDays(it.renews, -num(it.notice)) : ''), due: 7 }), ck('auto', 'Auto-renews'), ck('shopped', 'Compared alternatives'), md('notes', 'Notes', { rows: 3 })],
    ins: (l) => [['Decide in 30 days', cnt(l, (x) => x.renews && E.addDays(x.renews, -num(x.notice)) >= T() && E.addDays(x.renews, -num(x.notice)) <= d(30))], ['Yearly cost', E.money(E.sum(l, (x) => num(x.cost) * (x.freq === 'Monthly' ? 12 : x.freq === 'Yearly' ? 1 : 0)))], ['Not compared', cnt(l, (x) => !x.shopped)]],
    tpl: [['Car insurance', { kind: 'Insurance', notice: 21 }], ['Software licence', { kind: 'Licence' }]],
    samples: () => [{ title: 'Car insurance', kind: 'Insurance', provider: 'SafeDrive', cost: 640, freq: 'Yearly', renews: d(45), notice: 21, auto: true }, { title: 'Appliance warranty', kind: 'Warranty', renews: d(200), cost: 0 }]
  });

  A('fines', 'Fines & Penalties', 'Fine', 'invoice', AD, 'Parking tickets, fines and penalties: amount, due date, appeal status and payment.', {
    board: 'status', date: 'due', amount: 'amount', sort: 'due', titleLabel: 'Reference',
    fields: [s('kind', 'Kind', ['Parking', 'Speeding', 'Tax', 'Library', 'Other'], { list: true }), dt('issued', 'Issued', { def: () => T() }), m('amount', 'Amount', { sum: true, list: true }), dt('due', 'Pay by', { due: 7 }), s('status', 'Status', ['Unpaid', 'Appealing', 'Paid', 'Cancelled'], { def: 'Unpaid' }), dt('appealBy', 'Appeal by', { due: 3 }), t('where', 'Where'), md('notes', 'Notes', { rows: 3 })],
    ins: (l) => [['Unpaid total', E.money(E.sum(l.filter((x) => ['Unpaid', 'Appealing'].includes(x.status)), (x) => num(x.amount)))], ['Overdue', cnt(l, (x) => x.due && x.due < T() && x.status === 'Unpaid')], ['Appeals open', cnt(l, (x) => x.status === 'Appealing')]],
    quick: () => [{ label: 'Mark paid', icon: 'check', run: (x) => { K.db.update('fines', x.id, { status: 'Paid' }); K.shell.render(); } }],
    tpl: [['Parking ticket', { kind: 'Parking', amount: 60 }], ['Late tax', { kind: 'Tax' }]],
    samples: () => [{ title: 'PCN 77310', kind: 'Parking', issued: d(-6), amount: 60, due: d(8), appealBy: d(4), where: 'High Street' }]
  });
})();
