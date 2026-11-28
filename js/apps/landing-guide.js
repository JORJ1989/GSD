/* Landing guide: adds three sections to every app's landing page (#/landing/<app>):
     Preview     a live, non-clickable copy of the app's own screen, drawn with your current data
     Features    a full list of what the app has
     How to use  numbered steps
   For the 187 record apps the lists are generated from each app's own definition (fields, views, templates, insights,
   quick actions, charts, linked apps and the shared Plus tools). The 13 core apps use the written lists in CORE below, which
   follow the README. Nothing is edited in landing.js: this file wraps the landing view's render.
   Load after landing.js and before main.js. */
(function () {
  'use strict';
  if (!K.apps || !K.apps.landing) { console.warn('landing-guide: landing.js must load first'); return; }
  const U = K.util, S = K.shell, esc = U.esc;
  const LS = { get: (k, d) => { try { const v = localStorage.getItem('gsd.lg.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set: (k, v) => { try { localStorage.setItem('gsd.lg.' + k, JSON.stringify(v)); } catch (e) { /* ignore */ } } };

  /* ---------- the 13 core apps (from the README) ---------- */
  const CORE = {
    dashboard: {
      groups: [
        ['Widgets', ['Clock', 'Agenda', 'Tasks due', 'Projects', 'Recent items', 'Pinned items', 'Scratchpad', 'Stats', 'Favorite links', 'Latest notes', 'Quick calculator', 'Overdue tasks', 'Week-ahead chart', 'Upcoming birthdays', 'Focus timer', "Today's focus (one line for the day's main thing, with a done check)", 'Inbox (open tasks with no project and no due date, with "Schedule all for today")', 'Completed (tasks finished per day for 14 days)', 'Countdown (days left to project dates, milestones and high-priority tasks)', 'Quick links (apps, items or web pages)', 'Resurface (an older note each day)']],
        ['Customizing', ['Drag widgets to reorder them', 'Collapse any widget to its title bar', 'Rename a widget while customizing', 'Save the current set of widgets as a named layout and switch between layouts', 'Copy brief: today\'s focus, agenda, tasks due and overdue tasks as Markdown', 'Adjustable greeting, columns and counts; the date shows in the header']]
      ],
      steps: ['Open the Dashboard.', 'Choose Customize to add, remove, rename or drag widgets into the order you want.', "Type one line in Today's focus. Tick it when it is done; it resets tomorrow.", 'Use Inbox to schedule loose tasks, and Countdown to see what is closest.', 'Save the arrangement as a layout, then switch layouts for work and home.', 'Choose Copy brief to paste your day into a note or message.', 'Open Plus for 50 more tools: widgets, layouts, focus and briefs, insights and exports.']
    },
    docs: {
      groups: [
        ['Writing', ['Headings, lists, checklists, tables, images and links', 'Find and replace', 'Pasted content is sanitized', 'Templates: meeting notes, report, letter, project plan', 'Outline panel and focus mode', 'Insert date, inline code, reading time, smart quotes', 'Adjustable page width, font and line height', 'Text colour, change case (UPPER, lower, Title, Sentence), callout boxes']],
        ['Managing a document', ['Version history: save by hand, and the previous text is kept when you leave a changed document (up to 15)', 'Table of contents built from headings', 'Word goal with progress', 'Document statistics: sentences, paragraphs, reading ease, speaking time, most used words', 'Save any document as your own template', 'Copy as Markdown', 'Sort the list by recent, newest, A to Z or length; word count in the list']],
        ['Ribbon', ['Home, Insert, Layout, Review and View tabs with font and size, colours, spacing, styles gallery, table grid, page break, symbols, page width, margins, columns and zoom']],
        ['Import and export', ['Export: DOCX, PDF, HTML, Markdown and text', 'Import: Word (.docx), OpenDocument text, RTF, HTML, Markdown, text, CSV']],
        ['Plus', ['917 tools in the editor Plus menu (headings, clean-up, find and replace, blocks, tables, analysis, export, Word-style fonts, styles, page layout, references, mail merge)', '50 collection tools for the document list']]
      ],
      steps: ['Open Docs and choose New, or start from a template.', 'Type, and use the ribbon Home tab for fonts, colours, lists and styles.', 'Use Insert for tables, pictures, links, page breaks and a table of contents.', 'Open Version history to save a version before big edits and restore one later.', 'Set a word goal and watch the progress bar; open Document statistics for reading ease and speaking time.', 'Use Import to bring in a Word file, and More to export as DOCX or PDF.', 'Open Plus and search for a tool, such as Fix quotes or Number headings.']
    },
    sheets: {
      groups: [
        ['Spreadsheet', ['450 formula functions with an Insert function browser (fx)', 'Relative and $absolute references, formatting, sorting, charts and CSV', 'Fill colours, frozen header row, find (Ctrl F), fill right (Ctrl R), insert date', 'AutoSum (Alt =), conditional formatting, cell notes (Shift F2)', 'Find and replace, remove duplicate rows, transpose, split text into columns, fill series, auto-fit column widths, clean text']],
        ['Pivot tables', ['Pivot builder with live preview and Quick pivot', 'Rows, columns, values, filters, top N, calculated fields, grouping of dates and numbers', 'Refresh, edit, drill-down and keep as plain values', 'Pivot Plus catalogue (PT+ button) with 1,024 entries']],
        ['Sheets Power (PW button)', ['40 features: cell history, formula library, explain formula, sheet tests, relational tables, lineage, branches, fuzzy duplicates, scenarios, forecasts, publish page, scripts and more']],
        ['Ribbon', ['Home, Insert, Formulas, Data and View tabs: fonts, borders, wrap, number formats, cell styles, format as table, AutoSum, function library, gridlines, zoom']],
        ['Import and export', ['Export: XLSX, PDF, CSV and SVG charts', 'Import: Excel (.xlsx), OpenDocument (.ods), CSV, TSV, JSON and HTML tables']],
        ['Plus', ['200 tools in the editor Plus menu', '50 collection tools for the sheet list']]
      ],
      steps: ['Open Sheets and choose New, or Import to bring in an Excel or CSV file.', 'Click a cell and type. Start a formula with = and use the fx button to find a function.', 'Select cells and use the ribbon Home tab for fonts, fills, borders and number formats.', 'Select a column of numbers and press AutoSum, or use Sort and Find from the Data tab.', 'Choose Pivot tables, then New pivot table, to summarise the data on a new sheet.', 'Use Chart to draw a chart from the selection.', 'Use More to export as XLSX, PDF or CSV.']
    },
    slides: {
      groups: [
        ['Building a deck', ['Layouts: title, title and content, two columns, section header, blank, quote', 'Four themes, accent colours, Markdown bodies, images, speaker notes, drag to reorder', 'Build a deck from a pasted outline', 'Hide a slide, per-slide background colour, transitions (fade, slide in, zoom)', 'Find and replace across all slides, optionally in speaker notes', 'Slide checks for long titles, wordy slides and missing notes']],
        ['Presenting', ['Presenter timer and progress bar, with a talk length and countdown', 'Blank the screen with B, jump to a slide by typing its number, overview grid (G), laser pointer (L), next-slide preview']],
        ['Ribbon', ['Home, Insert, Design, Transitions, Slide Show, Review and View tabs, with a theme gallery, thumbnail and slide-sorter views']],
        ['Import and export', ['Export: PPTX, PDF (one page per slide), standalone HTML, Markdown outline, speaker notes text', 'Import: PowerPoint (.pptx), OpenDocument (.odp), and Word, Markdown, HTML or text where each heading becomes a slide']],
        ['Plus', ['200 tools in the editor Plus menu (slide types, text, layout, notes, order, checks, generate slides, export)', '50 collection tools for the deck list']]
      ],
      steps: ['Open Slides and choose New, or paste an outline to build a deck.', 'Pick a layout from New slide, and type the title and body in the panel on the right (Markdown works).', 'Choose a theme and accent colour on the Design tab.', 'Add speaker notes, and set the talk length on the Transitions or Slide Show tab.', 'Run Check deck on the Review tab to find wordy or untitled slides.', 'Press Present. Use the arrow keys; B blanks the screen and G shows the overview.', 'Use More to export as PPTX or PDF.']
    },
    calendar: {
      groups: [
        ['Views', ['Month, week, day, agenda and year views (Y)', 'Tasks and birthdays shown on the calendar; show or hide them from the menu', 'Week numbers, 12 or 24 hour clock, booked hours for the week or day']],
        ['Events', ['Recurring events', 'Natural-language quick add ("Lunch with Ana fri 12:30")', 'Drag events to reschedule', 'Reminders at start or 5 to 60 minutes before, with optional desktop notifications', 'Attendees field and tag filter', 'Overlap warnings', 'Copy to next week', 'Copy what is shown as text']],
        ['Planning', ['Find a free slot: pick a day, a length and working hours, then click a slot to book it']],
        ['Import and export', ['ICS import and export', 'XLSX and PDF export']],
        ['Plus', ['50 collection tools (find, clean up, tags, analyze, export)']]
      ],
      steps: ['Open Calendar and pick a view with D, W, M, A or Y.', 'Press Q and type an event in plain words, such as "Dentist tue 9:00", then Enter.', 'Click a day to add a full event with a time, reminder, attendees and repeat.', 'Drag an event to another day to reschedule it.', 'Use Find a free slot to book time around what is already in the calendar.', 'Import an .ics file or export your events from the menu.']
    },
    tasks: {
      groups: [
        ['Tasks', ['List and board views', 'Priorities, due dates, subtasks, estimates (minutes)', 'Quick add understands ~30m or ~2h estimates and *daily, *weekdays, *weekly, *monthly, *yearly repeats', 'Repeating tasks', 'Priority filter and text filter', 'Today focus toggle: due today or overdue, plus what you finished today', 'Sort by smart order, due date, priority, title or newest']],
        ['Keeping on top', ['Move overdue tasks to today', 'Quick-due buttons', 'Group headers show estimated time; a counter shows how many you finished today', 'Work-in-progress limit on the Doing column (default 5)', 'Turn open subtasks into linked tasks']],
        ['Reports and export', ['Copy the tasks shown as a Markdown checklist', 'Copy a weekly report of tasks done in the last 7 days, grouped by project', 'XLSX and PDF export']],
        ['Keyboard', ['J and K to move, X to complete']],
        ['Plus', ['50 collection tools (find, clean up, tags, analyze, export)']]
      ],
      steps: ['Open Tasks and type in the quick-add box, such as "Pay invoice friday ~30m *monthly".', 'Press Enter. The due date, estimate and repeat are read from the text.', 'Switch between List and Board. Drag a card to move it from To do to Doing to Done.', 'Use the priority filter or the Today toggle to focus.', 'Press J and K to move down the list and X to complete a task.', 'Use the menu to copy a weekly report of what you finished.']
    },
    notes: {
      groups: [
        ['Writing', ['Markdown with edit, split and preview modes', '[[Wiki links]] and backlinks, tags', 'Formatting toolbar: heading, bold, italic, strikethrough, bullets, checkbox, quote, code, wiki link, date', 'Word count, character count and reading time', 'Templates: meeting notes, idea, book notes, decision', 'Ctrl ; inserts the date and time, Alt Up and Down move a line, Ctrl Enter toggles a checkbox', 'Table of contents from headings']],
        ['Organizing', ['Daily note and tag filter', 'Sort by recent, newest, A to Z or length', 'Archive notes and show or hide them', 'Merge a note into another', 'Lock a note (read-only), copy as rich text', 'Convert to a doc or to tasks']],
        ['Import and export', ['Export: DOCX, PDF and Markdown', 'Import: Markdown, text, Word, OpenDocument, RTF, HTML, CSV; presentations as an outline']],
        ['Plus', ['200 tools in the editor Plus menu (format, lines, structure, tasks, links, find, insert, analyze, export)', '50 collection tools for the note list']]
      ],
      steps: ['Open Notes and choose New, or Daily note for today.', 'Write in Markdown. Use the toolbar or shortcuts such as Ctrl B and Ctrl I.', 'Link to another note with [[its title]]; the other note shows a backlink.', 'Add #tags in the text and filter by tag in the list.', 'Switch between Edit, Split and Preview.', 'Use More to export as DOCX or PDF, or to convert checklist lines to tasks.']
    },
    projects: {
      groups: [
        ['Projects', ['Status, owner, priority, budget and spent with a budget-used figure', 'Progress calculated from linked tasks', 'Milestones and a timeline', 'Health indicator: on track, at risk, overdue', 'Status updates log on each project', 'Stats line: tasks done in the last 7 days, hours left from estimates, next milestone']],
        ['Managing', ['Status filter and sort by due date, priority, progress, A to Z or recently updated', 'Duplicate a project with its tasks', 'Shift all dates (project, tasks and milestones) by a number of days', 'Offer to complete open tasks when a project is marked done', 'Three templates that create tasks and milestones: website launch, event, product release']],
        ['Reports', ['Copy a status report', 'Summary export to DOCX, PDF or Markdown']],
        ['Plus', ['50 collection tools (find, clean up, tags, analyze, export)']]
      ],
      steps: ['Open Projects and choose New, or pick a template such as Website launch.', 'Set the owner, priority, due date and budget.', 'Add tasks to the project from Tasks, or use the project page. Progress follows the tasks.', 'Add milestones and watch the health indicator.', 'Log a status update each week.', 'Copy a status report, or export the summary as DOCX or PDF.']
    },
    calculator: {
      groups: [
        ['Calculator', ['Scientific calculator with history and memory keys (MC, MR, M+, M-)', 'HEX, OCT and BIN readout', 'Adjustable precision and thousands separators', 'Save history to a note or CSV']],
        ['Converters', ['Unit converter with 10 categories plus angle and frequency', 'Unit swap and a copy result button', 'Date and loan calculators', 'Time between two times, with a break deduction', 'Percentages card']],
        ['Everyday tab', ['Tip and bill split', 'Discount and sales tax', 'Savings growth with monthly deposits', 'Unit-price comparison of two packs', 'Fuel cost of a trip', 'Exact age and days to the next birthday']],
        ['Plus', ['50 tools: history, maths and science, money, everyday, convert']]
      ],
      steps: ['Open Calculator and type an expression or use the keys.', 'Press Enter to calculate. Use ANS to reuse the last answer.', 'Open the Converter tab, choose a category and type a value.', 'Open Everyday for tip splitting, discounts, savings and fuel costs.', 'Save the history to a note or CSV from the menu.', 'Open Plus for loan payoff, rule of 72, roman numerals and more.']
    },
    tools: {
      groups: [
        ['Library', ['104 offline tools in categories: Text (20), Developer (21), Math (15), Finance (13), Health (8), Date and time (13), Generators (6), Design (6), Audio (2)', 'Search, categories, favorites, recently used and most used', 'Results update live as you type; copy a result or save it to a note']],
        ['Working with results', ['Presets: save a tool\'s inputs under a name', 'History of the last 10 results of each tool', 'Use result as input; send result to another tool', 'Paste clipboard into input; download result as text', 'Copy a link with these inputs', 'Random tool; F focuses search, J and K move between tools']],
        ['Plus', ['50 tools: find tools, favorites and use, presets and history, run and combine, export and reset']]
      ],
      steps: ['Open Tools and type in the search box, or pick a category.', 'Pick a tool, such as JSON formatter, and type or paste into its input.', 'Click the star to make it a favorite.', 'Use Send to another tool to chain, for example JSON formatter to JSON to CSV.', 'Save inputs as a preset to reuse them.', 'Use Copy or Download to take the result with you.']
    },
    contacts: {
      groups: [
        ['People', ['Favorites, emails, phones, birthdays and age', 'Relationship field (family, friend, work, client, neighbour, other) with a filter', 'Keep-in-touch cadence and a "reach out" filter', 'Time zone with the contact\'s local time, social handles', 'Interactions log (calls, meetings, messages)', 'Also at this company section, tag filter', 'Sort by name, last name, company or recently updated']],
        ['Housekeeping', ['Find and merge duplicates', 'Log contact today', 'Upcoming birthdays', 'Copy buttons for email and phone', 'Copy the email addresses of the contacts shown']],
        ['Import and export', ['vCard and CSV import and export', 'XLSX and PDF export']],
        ['Plus', ['50 collection tools (find, clean up, tags, analyze, export)']]
      ],
      steps: ['Open Contacts and choose New, or Import a vCard or CSV file.', 'Fill in the name, company, email, phone and birthday.', 'Set a relationship and a keep-in-touch cadence.', 'Log a call or meeting in the interactions log.', 'Use the Reach out filter to see who you are overdue to contact.', 'Use More to merge duplicates or export as vCard, CSV or XLSX.']
    },
    bookmarks: {
      groups: [
        ['Bookmarks', ['Tags, favorites and visit counts', 'Paste a URL to add quickly', 'Grid or list view', 'Read later flag with its own tab and Mark as read', 'Unused tab: not opened for 6 months, and an Untagged tab', 'Sort by site; click a site name to show only that site', 'Press Enter in the filter to open the top result']],
        ['Tidying', ['Remove duplicates', 'Rename or merge a tag across all bookmarks', 'Open all shown', 'Surprise me: open a random Read later bookmark']],
        ['Import and export', ['Bookmarks HTML import and export', 'Copy the shown bookmarks as Markdown links, or download them as a Markdown file', 'XLSX and PDF export']],
        ['Plus', ['50 collection tools (find, clean up, tags, analyze, export)']]
      ],
      steps: ['Open Bookmarks and paste a web address into the quick-add box.', 'Add tags, and tick Read later for things you want to come back to.', 'Use the tabs: All, Favorites, Read later, Unused, Untagged.', 'Click a tag or a site name to filter.', 'Import a bookmarks HTML file from your browser, or export yours.']
    },
    files: {
      groups: [
        ['Files', ['Folder tree, uploads and drag to move', 'Previews of images, PDF, audio, video and text', 'Grid view with image thumbnails', 'Star files and folders, with a starred filter', 'Descriptions on files, folder colours', 'File type filter and a Recent uploads view (last 7 days)', 'Select several files to move, delete or download at once']],
        ['Housekeeping', ['Paste an image or file from the clipboard to upload it', 'Make a copy', 'Remove empty folders', 'Size of the current folder in the toolbar', 'Storage-by-type report', 'All folders search option', 'Upload size limit']],
        ['Export', ['XLSX listing of files and PDF']],
        ['Plus', ['50 collection tools (cannot delete or import from here, to protect uploads)']]
      ],
      steps: ['Open Files and choose Upload, or paste an image with Ctrl V.', 'Create folders and drag files into them.', 'Click a file to preview it; add a description or a star.', 'Switch to Grid view to see image thumbnails.', 'Tick several files to move, download or delete them together.', 'Open the storage report to see what takes the most space.']
    }
  };

  /* ---------- helpers for the record apps ---------- */
  const TYPE = { text: 'text', md: 'formatted text', longtext: 'long text', code: 'code', email: 'email', phone: 'phone', url: 'link', select: 'choice', multi: 'multiple choice', check: 'checkbox', rating: 'star rating', progress: 'progress bar', percent: 'percent', number: 'number', money: 'money', date: 'date', ref: 'link to another app', checklist: 'checklist', lines: 'line items' };
  const VIEWN = { list: 'List', table: 'Table', board: 'Board', calendar: 'Calendar', gallery: 'Gallery', timeline: 'Timeline', chart: 'Charts' };
  const safe = (fn, d) => { try { const v = fn(); return v == null ? d : v; } catch (e) { return d; } };
  const SHARED = ['Search across every field, filters for choice fields, tag filter, sort', 'Group by a choice, date, rating, checkbox or linked-item field, with group subtotals', 'Saved views: save the view, filters, search, sort and grouping under a name', 'Two built-in templates plus Save as template on any item', 'Bulk edit in Table view: tick rows to set a field, add a tag, duplicate, export or delete them together', 'Inline editing: double-click a table cell to edit it in place', 'Keyboard: J and K or the arrow keys move between rows, Enter opens, X or Space selects', 'Link any item to any other, with related items shown on each item', 'Pin, folders, duplicate, archive, undo and redo', 'Import from CSV; export the list to Excel, PDF or CSV, and one item to Word, PDF or Markdown', 'Global search, command palette entries and sample data'];
  const plusGroups = (k) => {
    const out = [];
    const take = (title, cats, F) => { const g = (cats || []).map((c) => { const t = F.filter((f) => f.cat === c[0]).map((f) => f.label); return t.length ? [title + ': ' + c[1] + ' (' + t.length + ')', t] : null; }).filter(Boolean); g.forEach((x) => out.push(x)); };
    if (K.rec && K.rec.defs[k] && K.rec.plus) take('Plus', K.rec.plus.cats, K.rec.plus.features);
    else {
      const ep = K.edPlus && K.edPlus.apps[k]; if (ep) take('Editor Plus', ep.cats, ep.F);
      const mp = K.miscPlus && K.miscPlus.apps[k]; if (mp) take('Plus', mp.cats, mp.F);
      if (K.corePlus && K.corePlus.apps.indexOf(k) >= 0) take('Collection Plus', K.corePlus.cats, K.corePlus.features);
    }
    return out;
  };
  const toolsGroups = () => {
    const T = K.TOOLS; if (!T) return [];
    const by = {}; T.forEach((t) => { (by[t.cat || 'Other'] = by[t.cat || 'Other'] || []).push(t.title || t.name || t.id); });
    return Object.keys(by).map((c) => ['Tools: ' + c + ' (' + by[c].length + ')', by[c]]);
  };

  const recGuide = (k) => {
    const def = K.rec.defs[k], api = def.api, E = K.rec;
    const groups = [], steps = [];
    const f = def.fields || [];
    const real = f.filter((x) => !x.calc), calc = f.filter((x) => x.calc);
    const noun = (def.noun || 'item').toLowerCase(), plural = (def.plural || noun + 's').toLowerCase();
    groups.push(['What it tracks', [def.desc || (def.title + ' records')].concat(
      real.length ? ['Fields (' + real.length + '): ' + real.map((x) => x.label + ' (' + (TYPE[x.type] || x.type) + ')').join(', ')] : [],
      calc.length ? ['Worked out for you (' + calc.length + '): ' + calc.map((x) => x.label + ' (' + (TYPE[x.ftype || x.type] || 'value') + ')').join(', ')] : [],
      f.filter((x) => x.type === 'select' && x.options && x.options.length).slice(0, 4).map((x) => x.label + ' choices: ' + safe(() => E.opts(x).map((o) => o.l).slice(0, 10).join(', '), '')),
      f.filter((x) => x.type === 'ref' && x.col).map((x) => x.label + ' links to ' + safe(() => K.types[x.col].label + ' items', 'another app') + ' (two-way)')
    )]);
    const views = def.views || ['list', 'table'].concat(def.board ? ['board'] : [], def.date ? ['calendar'] : [], def.chart ? ['chart'] : []);
    const vn = views.map((v) => VIEWN[v] || v).concat(Object.keys(def.custom || {}).map((c) => (def.custom[c] && def.custom[c].label) || c));
    groups.push(['Views (' + vn.length + ')', vn.map((v) => v + (v === 'Board' && def.board ? ' (by ' + safe(() => f.find((x) => x.k === def.board).label, def.board) + ')' : v === 'Calendar' && def.date ? ' (by ' + safe(() => f.find((x) => x.k === def.date).label, def.date) + ')' : ''))]);
    const charts = Array.isArray(def.chart) ? def.chart.map((c) => c.title).filter(Boolean) : [];
    if (charts.length) groups.push(['Charts (' + charts.length + ')', charts]);
    const tpl = safe(() => api.templates().map((t) => t.name + (t.builtIn ? '' : ' (yours)')), []);
    if (tpl.length) groups.push(['Templates (' + tpl.length + ')', tpl]);
    const items = safe(() => K.db.all(def.col), []);
    const ins = safe(() => (def.insights ? def.insights(items, api) : []).map((p) => p && p[0]).filter(Boolean), []);
    if (ins.length) groups.push(['Insights under the summary bar', ins]);
    const q = safe(() => (typeof def.quick === 'function' ? (items[0] ? def.quick(items[0], api) : []) : def.quick || []).map((a) => a.label).filter(Boolean), []);
    if (q.length) groups.push(['Quick actions on each ' + noun, q]);
    groups.push(['Built into every record app', SHARED]);
    plusGroups(k).forEach((g) => groups.push(g));

    /* steps */
    const first = real.slice(0, 4).map((x) => x.label);
    steps.push('Click Open ' + K.apps[k].title + ' above, or choose it in the sidebar.');
    steps.push('Add ' + (/^[aeiou]/i.test(noun) ? 'an' : 'a') + ' ' + noun + ': press New (or Alt N)' + (tpl.length ? ', or choose From template (' + tpl.slice(0, 3).join(', ') + (tpl.length > 3 ? ', ...' : '') + ')' : '') + '. Give it a title' + (first.length ? ' and fill in ' + first.join(', ') : '') + '.');
    if (calc.length) steps.push('Calculated fields (' + calc.slice(0, 3).map((x) => x.label).join(', ') + (calc.length > 3 ? ' and more' : '') + ') fill in by themselves as you type; you cannot edit them by hand.');
    if (def.board && views.includes('board')) steps.push('Switch to Board view and drag a card between the ' + safe(() => f.find((x) => x.k === def.board).label, 'status') + ' columns to change it.');
    if (def.date && views.includes('calendar')) steps.push('Switch to Calendar view to see ' + plural + ' placed by their ' + safe(() => f.find((x) => x.k === def.date).label.toLowerCase(), 'date') + '; click a day to add one there.');
    if (charts.length && views.includes('chart')) steps.push('Open the Chart view to see ' + charts.slice(0, 2).join(' and ').toLowerCase() + '.');
    steps.push('Find things with the search box, the filters and the tag list. Use Group by in Table view to get subtotals, and save a combination as a view.');
    steps.push('In Table view, double-click a cell to edit it, or tick rows to change many ' + plural + ' at once.');
    if (q.length) steps.push('Open ' + (/^[aeiou]/i.test(noun) ? 'an' : 'a') + ' ' + noun + ' and use its quick actions: ' + q.slice(0, 4).join(', ') + '.');
    if (ins.length) steps.push('Read the insights line under the summary bar (' + ins.slice(0, 3).join(', ') + ') for a quick reading of the list.');
    steps.push('Use Import CSV to bring in existing records, and the menu to export to Excel, PDF or CSV.');
    steps.push('Open Plus for 100 more tools that work on what is shown: clean up, analyze, dates, numbers, reports and export.');
    return { groups, steps };
  };

  const coreGuide = (k) => {
    const c = CORE[k];
    if (!c) return null;
    const groups = c.groups.slice();
    const have = new Set(groups.map((g) => g[0]));
    if (k === 'tools') toolsGroups().forEach((g) => groups.push(g));
    plusGroups(k).forEach((g) => { if (!have.has(g[0])) groups.push(g); });
    return { groups, steps: c.steps };
  };

  const guideOf = (k) => (K.rec && K.rec.defs[k] ? recGuide(k) : coreGuide(k));

  /* ---------- styles ---------- */
  const st = document.createElement('style');
  st.setAttribute('data-landing-guide', '');
  st.textContent = `
.lg{display:flex;flex-direction:column;gap:22px}
.lg h2{margin:0 0 8px;font-size:15px}
.lg-prev-box{border:1px solid var(--line);background:var(--surface);overflow:hidden;position:relative;border-radius:8px}
.lg-prev-in{width:1200px;transform-origin:top left;pointer-events:none;user-select:none;background:var(--bg,var(--surface-2));min-height:640px}
.lg-prev-cap{display:flex;gap:10px;align-items:center;margin:0 0 8px;color:var(--text-3);font-size:12px;flex-wrap:wrap}
.lg-prev-cap button{font:inherit;font-size:12px;border:1px solid var(--line-2);background:var(--surface);color:var(--text);padding:2px 9px;border-radius:5px;cursor:pointer}
.lg-prev-cap button:hover{background:var(--hover)}
.lg-prev-fail{padding:30px;text-align:center;color:var(--text-3)}
.lg-feat details{border:1px solid var(--line);border-radius:8px;margin-bottom:6px;background:var(--surface)}
.lg-feat summary{cursor:pointer;padding:8px 12px;font-weight:600;font-size:13px;list-style:none;display:flex;justify-content:space-between;gap:8px}
.lg-feat summary::-webkit-details-marker{display:none}
.lg-feat summary em{font-style:normal;color:var(--text-3);font-weight:400;font-size:12px}
.lg-feat ul{margin:0;padding:2px 12px 12px 30px;columns:2;column-gap:28px;font-size:13px;line-height:1.5}
.lg-feat li{break-inside:avoid;margin-bottom:3px}
.lg-feat .lg-tools ul{columns:3;font-size:12px}
.lg-sum{color:var(--text-3);font-size:12px;margin:0 0 8px}
.lg-how ol{margin:0;padding:0;list-style:none;counter-reset:s;display:flex;flex-direction:column;gap:8px}
.lg-how li{counter-increment:s;display:flex;gap:12px;align-items:flex-start;border:1px solid var(--line);background:var(--surface);border-radius:8px;padding:10px 12px;font-size:13px;line-height:1.5}
.lg-how li::before{content:counter(s);flex:none;width:24px;height:24px;border-radius:50%;background:var(--accent);color:#fff;font-weight:700;font-size:12px;display:flex;align-items:center;justify-content:center}
@media (max-width:760px){.lg-feat ul,.lg-feat .lg-tools ul{columns:1}}
@media print{.lg-prev-box{display:none}}
`;
  document.head.appendChild(st);

  /* ---------- preview ---------- */
  let cleanup = null, ro = null;
  const stop = () => { if (ro) { ro.disconnect(); ro = null; } if (typeof cleanup === 'function') { try { cleanup(); } catch (e) { /* ignore */ } } cleanup = null; };
  const drawPreview = (box, k) => {
    stop();
    box.innerHTML = '';
    const inner = U.h('<div class="lg-prev-in view-' + esc(k) + '" inert aria-hidden="true"></div>');
    box.appendChild(inner);
    try {
      const out = K.apps[k].render(inner, { app: k, id: null, q: new URLSearchParams() });
      if (typeof out === 'function') cleanup = out;
      if (K.hydrateIcons) K.hydrateIcons(inner);
    } catch (e) {
      console.warn('landing-guide preview', k, e);
      box.innerHTML = '<div class="lg-prev-fail">The preview could not be drawn. Open the app to see it.</div>';
      return;
    }
    const fit = () => {
      const w = box.clientWidth || 800, s = Math.min(1, w / 1200);
      inner.style.transform = 'scale(' + s + ')';
      box.style.height = Math.round(Math.min(inner.scrollHeight, 640) * s) + 'px';
    };
    fit();
    if (window.ResizeObserver) { ro = new ResizeObserver(fit); ro.observe(box); }
    setTimeout(fit, 150);
  };

  const listHtml = (g, open) => '<details' + (open ? ' open' : '') + '><summary><span>' + esc(g[0]) + '</span><em>' + g[1].length + '</em></summary><ul>' + g[1].map((x) => '<li>' + esc(x) + '</li>').join('') + '</ul></details>';

  const addGuide = (el, k) => {
    if (!el || !K.apps[k]) return;
    const g = guideOf(k);
    const wrap = U.h('<div class="lg"></div>');
    const showPrev = LS.get('prev', true);
    wrap.innerHTML =
      '<div class="lg-prev"><h2>Preview</h2><div class="lg-prev-cap"><span>A live, non-clickable view of ' + esc(K.apps[k].title) + ' with your data.</span><button data-lg-t>' + (showPrev ? 'Hide preview' : 'Show preview') + '</button><button data-lg-r>Refresh</button></div><div class="lg-prev-box" data-lg-box' + (showPrev ? '' : ' hidden') + '></div></div>' +
      (g ? '<div class="lg-feat"><h2>Features</h2><p class="lg-sum">' + g.groups.reduce((n, x) => n + x[1].length, 0) + ' features in ' + g.groups.length + ' groups. Tap a group to open it.</p>' + g.groups.map((x, i) => (/^(Plus|Editor Plus|Collection Plus|Tools):/.test(x[0]) ? '<div class="lg-tools">' + listHtml(x, false) + '</div>' : listHtml(x, i < 2))).join('') + '</div>' +
        '<div class="lg-how"><h2>How to use ' + esc(K.apps[k].title) + '</h2><ol>' + g.steps.map((x) => '<li><span>' + esc(x) + '</span></li>').join('') + '</ol></div>' : '<div class="lg-feat"><h2>Features</h2><p class="lg-sum">No feature guide is written for this app yet.</p></div>');
    el.appendChild(wrap);
    const box = wrap.querySelector('[data-lg-box]');
    if (showPrev) drawPreview(box, k);
    wrap.querySelector('[data-lg-t]').onclick = (e) => {
      const on = box.hidden; LS.set('prev', on); box.hidden = !on; e.target.textContent = on ? 'Hide preview' : 'Show preview';
      if (on) drawPreview(box, k); else stop();
    };
    wrap.querySelector('[data-lg-r]').onclick = () => { if (!box.hidden) drawPreview(box, k); };
  };

  /* ---------- hook into the landing view and the shell ---------- */
  const lr = K.apps.landing.render;
  K.apps.landing.render = function (view, r) {
    stop();
    const out = lr.apply(this, arguments);
    try {
      const id = (r && r.id) || '';
      if (id && id[0] !== '~' && id !== 'landing' && K.apps[id]) addGuide(view.querySelector('.ld'), id);
    } catch (e) { console.warn('landing-guide', e); }
    return out;
  };
  const render0 = S.render;
  S.render = function () { stop(); return render0.apply(this, arguments); };
  K.landingGuide = { CORE, guideOf, recGuide, coreGuide, plusGroups };
})();
