# GSD

GSD is an offline productivity workspace written in plain HTML, CSS and JavaScript. It includes:

- Documents, spreadsheets and presentations
- A calendar, tasks, notes and projects
- A calculator, contacts, bookmarks and files
- A personal dashboard
- 104 built-in tools
- 50 full apps for work, knowledge, money, life, health and home (see [More apps](#more-apps-50))
- 50 further apps for business, teams, creative studio work, study, lifestyle and household admin (see [GSD 4 apps](#gsd-4-apps-50-more))

That is 113 apps in all, and they share the same data, search, links, undo, backups and exports. Version 4.1 adds 10 improvements to every one of them (see [GSD 4.1](#gsd-41-10-improvements-to-every-app)).

GSD has no build step and no dependencies. It makes no network requests, loads no CDNs or web fonts, and has no tracking. A Content Security Policy in `index.html` blocks all outgoing connections (`connect-src 'none'`). Every export, including DOCX, XLSX, PPTX and PDF, is generated inside the browser.

Version 4.1.0. GSD was previously named Keystone; see [Upgrading from Keystone](#8-upgrading-from-keystone).

---

## 1. Launch

1. Unzip `gsd.zip` anywhere.
2. Double-click **`index.html`**. This is the launch file.

That is all you need. There is no server, no install and no internet connection.

GSD works in current versions of Chrome, Edge, Firefox and Safari, on desktop and mobile.

The first launch adds a small set of sample content. To remove only the samples and keep your own items, click **Clear sample** at the bottom of the sidebar.

> Optional: to serve GSD over HTTP (for example on a LAN), run any static server in the folder, such as `python3 -m http.server`. Data saved under `http://` is stored separately from data saved under `file://`.

## 2. Your data

Three buttons sit at the bottom of the sidebar. They also appear in **Settings → General** and **Settings → Data**, and in the command palette.

| Button | What it does |
|---|---|
| **Save all** | Saves right away, then downloads a complete backup file (`gsd-backup-YYYY-MM-DD.json`) with every item, setting and uploaded file. |
| **Load saved** | Opens a backup file and restores it. You choose **Replace** (the backup replaces everything) or **Merge** (adds missing items and keeps the newer copy of each item). A snapshot of your current data is taken first. You can set a default under Preferences → Behavior. |
| **Clear sample** | Removes only the sample content that came with the first launch. Your own items stay. You can undo it with `Ctrl Z` or the toast's Undo button. |

How GSD stores and protects your data:

- **Where it's stored.** Everything is saved in this browser on this device, using IndexedDB. If IndexedDB is unavailable, GSD falls back to localStorage.
- **Autosave.** Saving runs shortly after every change (the delay is adjustable). The top bar shows *Unsaved → Saving… → Saved*.
- **Daily snapshots.** A snapshot is taken every day, and you can choose how many to keep. Another is taken before every restore. In **Settings → Data** you can restore, download or delete each snapshot. That page also shows storage use for each collection.
- **Several tabs.** Open tabs stay in sync.

Keep a backup before you clear browser data. Also keep one before you move the folder in Firefox or Safari, because those browsers may tie `file://` storage to the exact path.

## 3. Export formats

| App | Formats |
|---|---|
| Docs | **DOCX**, **PDF**, HTML, Markdown, text |
| Notes | **DOCX**, **PDF**, Markdown |
| Sheets | **XLSX** (values, formulas, bold/italic, alignment, fill colors, column widths, frozen header), **PDF**, CSV, SVG charts |
| Slides | **PPTX** (layouts, themes, accent color, images, speaker notes), **PDF** (one page per slide), HTML presentation, Markdown outline |
| Projects | Summary as **DOCX**, **PDF** or Markdown |
| Tasks, Calendar, Contacts, Bookmarks, Files | Tables as **XLSX** and **PDF**, plus CSV, ICS, vCard and bookmarks HTML where they apply |

Exported files open in Microsoft Office, LibreOffice, Google Docs, Sheets and Slides, and any PDF reader.

Under **Preferences → Export** you can set:

- Page size (A4 or Letter)
- Margins
- PDF body font size
- Adding the date to file names

## 4. Navigation and shortcuts

The sidebar groups the apps into **Workspace**, **Work**, **Business**, **Teams**, **Knowledge**, **Studio**, **Money**, **Admin**, **Life**, **Lifestyle**, **Health** and **Home**. Click a group heading to open or close it. GSD remembers which groups you opened, and the group of the app you are using always opens. **All apps** at the top of the sidebar shows every app with a search box and an **In sidebar** switch, so each workspace can show only the apps you use. To show a single flat list instead of groups, turn off **Preferences → Appearance → Group apps in the sidebar**.

| Keys | Action |
|---|---|
| `Ctrl/⌘ K` | Command palette. Search items, or type `>` for commands (each tool has a command too). |
| `/` | Focus global search |
| `Alt N` | New item in the current app |
| `Alt 1…9` | Jump to an app by its sidebar position |
| `Ctrl/⌘ Z`, `Ctrl/⌘ Shift Z` / `Ctrl Y` | Undo / redo, in every app |
| `Ctrl/⌘ S` | Save now |
| `?` | Show all shortcuts. **Settings → Shortcuts** has a searchable, printable list. |
| `Esc` | Close a dialog, menu or palette |

Each app also has its own keys, listed under `?`. Some examples:

- **Docs:** focus mode `Ctrl Shift F`, insert date `Ctrl ;`
- **Sheets:** find `Ctrl F`, fill right `Ctrl R`
- **Tasks:** move with `J`/`K`, complete with `X`
- **Calendar:** views with `D`/`W`/`M`/`A`, go to date with `G`, quick add with `Q`
- **Presenting slides:** blank the screen with `B`, type a slide number and press `Enter` to jump

## 5. Apps

Each app gained at least five improvements in version 2.0. They are listed after "New:" below.

| App | What it does |
|---|---|
| **Dashboard** | Customizable widgets: clock, agenda, tasks due, projects, recent, pinned, scratchpad, stats, favorite links, latest notes and quick calc. **New:** widgets for overdue tasks, a week-ahead chart, upcoming birthdays and a focus timer; drag to reorder widgets; date in the header; adjustable greeting, columns and counts. |
| **Docs** | Rich-text editor with headings, lists, checklists, tables, images, links, and find and replace. Pasted content is sanitized. **New:** templates (meeting notes, report, letter, project plan); outline panel; focus mode; insert date; inline code; reading time; smart quotes; DOCX and PDF export; adjustable page width, font and line height. |
| **Sheets** | About 70 formula functions, relative and `$`absolute references, formatting, sorting, charts, and CSV. **New:** fill colors; frozen header row; find (`Ctrl F`); fill right (`Ctrl R`); insert date; XLSX and PDF export; adjustable default size, column width, gridlines and decimals. |
| **Slides** | Five layouts, four themes, Markdown bodies, images, speaker notes and drag-to-reorder. **New:** build a deck from a pasted outline; presenter timer and progress bar; blank screen with `B`; jump to a slide by number; add a slide with `Alt Enter`; PPTX and PDF export. |
| **Calendar** | Month, week and agenda views; recurring events; tasks and birthdays on the calendar; ICS import and export. **New:** day view; go to date; natural-language quick add ("Lunch with Ana fri 12:30"); drag events to reschedule; agenda filter; week numbers; 12/24-hour clock; XLSX and PDF export. |
| **Tasks** | List and board views, priorities, due dates, subtasks, and quick-add parsing. **New:** repeating tasks; text filter; keyboard navigation (`J`/`K`/`X`); "move overdue to today"; quick-due buttons; XLSX and PDF export. |
| **Notes** | Markdown with edit, split and preview modes; `[[wiki links]]`; tags; convert to doc or tasks. **New:** daily note; tag filter; word count; `Ctrl B`/`I`/`K` formatting; `Ctrl Enter` toggles a checkbox; clickable checkboxes in preview; DOCX and PDF export. |
| **Projects** | Status, progress from tasks, milestones and a timeline. **New:** health indicator (on track / at risk / overdue); status filter; duplicate a project with its tasks; offer to complete open tasks when a project is marked done; summary export to DOCX and PDF. |
| **Calculator** | Scientific calculator, unit converter (10 categories), date and loan calculators. **New:** HEX/OCT/BIN readout; memory keys (MC/MR/M+/M−); unit swap; percentages card; save history to a note or CSV; adjustable precision and thousands separators. |
| **Tools** *(new)* | 104 offline utilities with search, categories, favorites and recently used tools. Results update live as you type. You can copy any result or save it to a note. See the list below. |
| **Contacts** | Favorites, emails, phones, birthdays; vCard and CSV import and export. **New:** copy buttons; find and merge duplicates; favorites filter; "log contact today"; upcoming birthdays; XLSX and PDF export. |
| **Bookmarks** | Tags, favorites, visit counts; bookmarks HTML import and export. **New:** paste-a-URL quick add; grid or list view; remove duplicates; open all shown; clickable tags; XLSX and PDF export. |
| **Files** | Folder tree, uploads, previews of images, PDF, audio, video and text, and drag to move. **New:** filter; grid view with image thumbnails; select several files to move or delete; storage-by-type report; make a copy; XLSX listing; upload size limit. |
| **Search** | Full-text search across every item type. **New:** sort by relevance, date or title; date filter; `#tag` search; keyboard navigation of results; recent searches. |
| **Settings** | Theme, workspaces, data and shortcuts. **New:** a **Preferences** tab with 125 settings; storage use for each collection; download or delete individual snapshots; searchable and printable shortcuts; Save all, Load saved and Clear sample. |

### The 104 tools

**Text (20):** Word counter, Case converter, Slug generator, Reverse text, Sort lines, Remove duplicate lines, Clean whitespace, Find and replace, Number lines, Text diff, Word frequency, Remove accents, Shuffle lines, Wrap text, Extract emails, Extract links, Split and join, Count occurrences, Readability score, Strip HTML tags.

**Developer (21):** Base64, URL encode, HTML entities, JSON formatter, JSON to CSV, CSV to JSON, SHA-256 hash, CRC32 checksum, UUID generator, Regex tester, JWT decoder, Number base converter, Unix timestamp, Query string parser, Text to binary, Caesar / ROT13, Morse code, Unicode inspector, CSS / JS minifier, Markdown to HTML, CSV to Markdown table.

**Math (15):** Percentage calculator, Ratio solver, Quadratic equation, GCD and LCM, Prime factorization, Fraction calculator, Statistics, Roman numerals, Number to words, Scientific notation, Right triangle, Circle calculator, Rounding, Permutations and combinations, Weighted average.

**Finance (13):** Tip and bill splitter, Discount calculator, Sales tax / VAT, Compound interest, Simple interest, Loan amortization, Savings goal, ROI and CAGR, Break-even point, Inflation adjuster, Salary converter, Margin and markup, Unit price comparison.

**Health (8):** BMI calculator, Calorie needs (BMR/TDEE), Body fat (US Navy), Water intake, Ideal weight, Heart rate zones, Pace calculator, Calories burned.

**Date and time (13):** Date difference, Add to date, Age calculator, Day of the week, Week number, Time zone converter, Countdown, Add up durations, Working days, Leap year checker, Countdown timer, Stopwatch, Pomodoro.

**Generators (6):** Password generator, Passphrase generator, Random numbers and dice, Random picker, Team splitter, Lorem ipsum.

**Design (6):** Color converter, Contrast checker, Palette generator, PX ↔ REM, Aspect ratio, CSS gradient.

**Audio (2):** Tone generator, Metronome.

### Preferences (125 settings)

Open **Settings → Preferences**. Settings are grouped and searchable. Each group has its own Reset button, and there is a Reset all button. You can export and import preferences as `gsd-preferences.json`.

| Group | Settings |
|---|---|
| Appearance | 23 |
| Behavior | 15 |
| Sheets | 9 |
| Keyboard | 8 |
| Docs | 8 |
| Dashboard | 8 |
| Calendar | 8 |
| Tasks | 8 |
| Slides | 6 |
| Search | 6 |
| Notes | 6 |
| Export | 4 |
| Date and time | 3 |
| Calculator | 3 |
| Tools | 2 |
| Projects | 2 |
| Contacts | 2 |
| Bookmarks | 2 |
| Files | 2 |

Examples include font, zoom, density, high contrast, reduced motion, sidebar width, toast position, the app to open on launch, autosave delay, the number of snapshots to keep, date and time formats, a toggle for each shortcut, fuzzy search, and defaults for each app.

### More apps (50)

Every one of these apps has the same core features:

- **Its own storage.** Items are saved, backed up, restored, synced across tabs and repaired like the original apps.
- **Several views.** Each app offers the views that suit it: list with a detail editor, sortable table with totals, drag-and-drop board, month calendar, gallery, timeline, and charts.
- **Typed fields.** Text, numbers, money, dates, choices, multi-choice, ratings, progress, checkboxes, links, Markdown, code, checklists, line-item tables and live calculated fields.
- **Finding things.** Search, filters, tag filters, sorting, and a summary bar with counts and totals.
- **Import and export.** CSV import. Exports to Excel, PDF and CSV for the whole app, and Word, PDF and Markdown for a single item.
- **Shared features.** Global search, command palette entries, links to any other item, two-way relations through reference fields, pinning, folders, duplicate, undo/redo and sample data.

| Group | App | Highlights |
|---|---|---|
| Work | **Deals** | Sales pipeline board; stage sets the probability; weighted forecast |
| Work | **Invoices** | Auto-numbered invoices; line items, tax and discount; invoice PDF and Word export; overdue tracking |
| Work | **Expenses** | Categories; monthly and category charts; reimbursable flag; feeds Budget |
| Work | **Time Tracker** | Start/stop timer; billable rates; hours by project and per day |
| Work | **Meetings** | Agenda, minutes and action items; turns open actions into linked Tasks |
| Work | **Goals & OKRs** | Key results with start, target and current values; automatic progress |
| Work | **Issues** | Bug and feature board; priorities; points; subtasks |
| Work | **Roadmap** | Timeline of initiatives, with themes, owners and progress |
| Work | **Risk Register** | Likelihood × impact scoring; 5×5 heat map |
| Work | **Help Desk** | Tickets with respond-by dates, channels and resolutions |
| Work | **Feedback** | Ideas and requests with upvotes and status |
| Work | **Inventory** | Stock levels, reorder points, stock value; +1 / −1 buttons |
| Work | **Job Search** | Application pipeline, follow-ups and interview prep checklist |
| Work | **Hiring** | Candidate pipeline, scorecards and ratings |
| Knowledge | **Wiki** | Nested pages, breadcrumbs, `[[wiki links]]` and backlinks |
| Knowledge | **Snippets** | Code by language; copy and download |
| Knowledge | **Forms** | Build forms and surveys, fill them in, see results, export responses |
| Knowledge | **Databases** | Design your own tables with typed columns; sort, total, CSV import, Excel/PDF export |
| Knowledge | **Whiteboard** | Pen, lines, arrows, boxes, ellipses, text and sticky notes; move and delete shapes; PNG and SVG export |
| Knowledge | **Mind Maps** | Keyboard-driven (Tab, Enter, F2, arrows); fold branches; PNG, SVG, Markdown or note export |
| Knowledge | **Citations** | APA and MLA formatting; Word and PDF bibliographies; BibTeX |
| Knowledge | **Flashcards** | Spaced-repetition study sessions (SM-2 style scheduling) |
| Knowledge | **Courses** | Lesson checklists, progress, deadlines and certificates |
| Money | **Budget** | Monthly budget for each category compared with Expenses |
| Money | **Subscriptions** | True monthly and yearly cost; renewal calendar |
| Money | **Bills** | Recurring bills; "Mark paid" logs the payment and moves the due date forward |
| Money | **Net Worth** | Assets and liabilities, balance history, net-worth chart |
| Money | **Investments** | Holdings, cost basis, value, gains and allocation |
| Money | **Debt Payoff** | Snowball and avalanche plans with debt-free dates and interest saved |
| Money | **Savings Goals** | Deposits, progress and the amount needed each month |
| Life | **Journal** | Daily entries, moods, prompts and streaks |
| Life | **Habits** | Check-in grid, 12-week heat map, streaks and completion rates |
| Life | **Mood Tracker** | Colored calendar, mood and energy trends, mood by activity |
| Life | **Reading List** | Reading board, page progress, ratings and yearly stats |
| Life | **Watchlist** | Movies and series with status, ratings and where to watch |
| Life | **Recipes** | Ingredients and method; scale servings; one-click shopping list |
| Life | **Meal Planner** | Week grid from recipes; builds the week's shopping list |
| Life | **Shopping Lists** | Check-off lists |
| Life | **Trips** | Itinerary, bookings against budget, timeline; starts a packing list |
| Life | **Packing Lists** | Templates (beach, city, business, hiking, winter) and a packed percentage |
| Life | **Gift Planner** | Gift ideas by person and occasion, with status and budget |
| Life | **Password Vault** | AES-256-GCM encryption with a PBKDF2 master password that is never stored; password generator and strength meter |
| Health | **Workouts** | Exercises with sets, reps and weight; training volume and charts |
| Health | **Health Log** | Weight, sleep, water, steps, blood pressure and heart rate charts |
| Health | **Medications** | Doses taken today, stock, days left and refill dates |
| Home | **Home Maintenance** | Recurring upkeep with next due dates, checklists and cost history |
| Home | **Plants** | Watering and feeding schedules; "water all due" |
| Home | **Pets** | Profiles, age, vet details, vaccinations and next due |
| Home | **Vehicles** | Service and fuel log, odometer, renewal and service dates |
| Home | **Collections** | Catalogue with condition, paid and estimated value |

Apps that start empty offer **Add sample …** and **Import CSV** buttons.

### GSD 4 apps (50 more)

Version 4.0 adds 50 more apps built on the same engine, with the same features listed above (storage, views, typed fields, search, import, export, links, undo and samples). None of them duplicates an earlier app.

| Group | App | Highlights |
|---|---|---|
| Business | **Clients** | Accounts with tier and health; lifetime value from paid invoices; one-click new invoice |
| Business | **Quotes** | Numbered quotes with line items, tax and discount; quote PDF/Word; **Convert to invoice** (linked); win rate |
| Business | **Contracts** | Values, terms, auto-renewal and a computed "give notice by" date; timeline |
| Business | **Purchase Orders** | Numbered POs with line items, delivery dates and PO PDF |
| Business | **Vendors** | Supplier directory with categories, terms, ratings and spend |
| Business | **Assets** | Equipment register with assignees from Team Directory, serials, warranties and depreciated book value |
| Business | **Licences** | Seats used/available, cost per seat and renewal alerts |
| Business | **Domains** | Domain names, registrars, expiry countdown and DNS notes |
| Business | **Shipments** | Carriers with tracking links, delivery status and dates |
| Business | **Campaigns** | Budget, spend, leads and revenue; ROI and cost per lead; charts |
| Business | **Content Calendar** | Posts by channel on a board and calendar, with drafts and links |
| Business | **Event Planner** | Guest list with RSVPs and plus-ones, run of show, budget and to-dos; export the guest list |
| Teams | **Sprints** | Sprint goals, stories with points, capacity and a burndown chart |
| Teams | **Standups** | Yesterday / today / blockers; copy today's digest |
| Teams | **Retrospectives** | Went well / to improve / actions; actions become linked tasks |
| Teams | **Decision Log** | Context, options, decision and review date |
| Teams | **Procedures** | SOPs with step checklists, owners and review dates; run a procedure |
| Teams | **Team Directory** | People, roles, departments, skills and time zones; **org chart** view |
| Teams | **Time Off** | Leave requests with working-day counts, approvals and a team timeline |
| Teams | **Onboarding** | New-starter checklists from a template, with progress |
| Studio | **Manuscripts** | Chapters outline, word goals, words-per-day to deadline, full draft; Word/PDF manuscript |
| Studio | **Podcast Planner** | Episodes from idea to published; guests, show notes, production checklist |
| Studio | **Video Production** | Scripts, shot lists with progress, publish dates and view charts |
| Studio | **Song Book** | Chord charts with key, tempo and capo; **one-click transpose** of chord lines and [bracket] chords |
| Studio | **Color Palettes** | Swatches, WCAG contrast checks, CSS variables export |
| Studio | **Prompt Library** | Templates with `{{variables}}`: fill in, copy, count uses |
| Knowledge | **Vocabulary** | Words by language, mastery board and a self-quiz that updates mastery |
| Knowledge | **Study Planner** | Exam countdowns, study-hour goals, logged sessions and topic checklists |
| Knowledge | **Grade Book** | Courses and grades, credit-weighted GPA by term and overall |
| Knowledge | **Assignments** | Due dates, weights, scores and a weighted average |
| Knowledge | **Family Tree** | Parents, spouses and life dates drawn as a generational tree |
| Knowledge | **Decision Matrix** | Weighted criteria × options scoring grid with live ranking; Excel export |
| Lifestyle | **Wishlist** | Prices, priority and status; copy a shareable list |
| Lifestyle | **Restaurants** | To-try and favourites, visit log with dishes, random "pick for me" |
| Lifestyle | **Bucket List** | Dreams with steps, target dates, cost and the story once done |
| Lifestyle | **Tasting Notes** | Wine, coffee, tea, beer, whisky and more; flavours and ratings |
| Lifestyle | **Game Scores** | Players and scores per game, winners (high or low score) and an all-time leaderboard |
| Lifestyle | **Hikes & Trails** | Distance, elevation, pace and difficulty; totals and charts |
| Lifestyle | **Meditation** | Built-in timer with bell that logs sessions; streaks and minutes per week |
| Lifestyle | **Baby Log** | One-tap feed, diaper, sleep and pump logging; today summary and timeline; growth chart |
| Lifestyle | **Chores** | Rotation frequency, next due date, "done today" and a points scoreboard |
| Lifestyle | **Garden Planner** | Sowing dates, days to harvest, expected harvest and harvest log |
| Admin | **Expense Splitter** | Shared costs, who owes whom and the fewest payments to settle up |
| Admin | **IOUs** | Money and items lent or borrowed; net balance; copy a reminder |
| Admin | **Warranties** | Expiry computed from purchase date and length; serials and claims |
| Admin | **Insurance** | Premiums normalised per year, cover, excess and renewal alerts |
| Admin | **ID & Documents** | Passports, licences and visas with 6-month expiry alerts and where originals are kept |
| Admin | **Tax Organizer** | Income, deductions, credits and payments per tax year; pulls in deductible donations |
| Admin | **Donations** | Causes, receipts, deductible and recurring gifts, yearly totals |
| Admin | **Utility Meters** | Meter readings, consumption per period, daily average and cost estimate |

**Upgrading.** When you open version 4.0 on existing data, every workspace gets the 50 new apps once. Apps you removed from a workspace earlier are not added back, and the new apps are not re-added if you remove them later.

### GSD 4.1: 10 improvements to every app

Version 4.1 adds 10 improvements to each of the 113 apps. Everything still runs offline with no network access.

#### Core apps

Each of the 13 core apps has 10 improvements of its own:

**Dashboard**

1. **Today's focus** widget: one line for the day's most important thing, with a done check. It resets each day.
2. **Inbox** widget: open tasks with no project and no due date, with "Schedule all for today".
3. **Completed** widget: tasks finished per day for 14 days, this week against last week.
4. **Countdown** widget: days left to project due dates, milestones and high-priority tasks, coloured by urgency.
5. **Quick links** widget: your own links to apps (`#/sheets`), items or web pages.
6. **Resurface** widget: an older note each day, with "Another one".
7. Collapse any widget to its title bar from its header.
8. Rename any widget while customizing.
9. **Layouts**: save the current set of widgets under a name and switch between saved layouts.
10. **Copy brief**: copies today's focus, agenda, tasks due and overdue tasks as Markdown.

**Docs**

1. Version history: save a version by hand, and GSD keeps the previous text automatically when you leave a changed document (up to 15). Restore any version; the current text is kept as a version first.
2. Insert or refresh a table of contents built from the headings.
3. Text colour (six colours).
4. Change case of the selection: UPPER, lower, Title or Sentence case.
5. Callout boxes for notes and warnings.
6. Word goal per document, shown as progress in the status bar and in the list.
7. Document statistics: sentences, paragraphs, average and longest sentence, reading ease, speaking time and most used words.
8. Save any document as your own template; it appears in "New from template".
9. Copy the document as Markdown.
10. Sort the document list by recent, newest, A to Z or length; the list shows each document's word count.

**Sheets**

1. **AutoSum** (`Alt =` or the Σ button): sums the numbers above the cell, or adds a total row under a selection.
2. **Conditional formatting**: highlight cells greater than, less than, equal to, not equal to or containing a value, empty cells or errors.
3. **Cell notes** (`Shift F2`), shown with a corner marker and on hover.
4. **Find and replace** across the sheet or the selection, optionally inside formulas.
5. **Remove duplicate rows** from the selection or the whole used range.
6. **Transpose** a selection (rows become columns).
7. **Split text into columns** by comma, semicolon, tab, space, pipe or dash.
8. **Fill series** with a start value and step.
9. **Auto-fit column widths** to their contents.
10. **Clean text**: trim spaces, UPPER, lower or Proper case for the selection.

**Slides**

1. New **Quote** layout with a large quote mark and attribution.
2. **Hide a slide**: it stays in the deck but is skipped when presenting and in the standalone HTML export.
3. Per-slide **background colour** (seven choices, text colour adjusts).
4. **Transitions**: fade, slide in or zoom (off when reduced motion is on).
5. **Talk length**: set the minutes you have; the presenter timer counts down and turns red when you run over. The inspector estimates how long your material takes.
6. **Next-slide preview** in the presenter notes panel.
7. **Overview grid** while presenting (`G`): jump to any slide.
8. **Laser pointer** while presenting (`L`).
9. **Find and replace** across all slides, optionally including speaker notes.
10. **Slide checks** warn about long titles, more than 70 words or more than 7 bullets; plus **Export speaker notes** as a text file.

**Calendar**

1. **Year view** (`Y`): twelve months with busy days shaded; click a day or month to open it.
2. **Reminders** for timed events (at start, or 5 to 60 minutes before), shown inside GSD and, if you allow it, as desktop notifications.
3. **Find a free slot**: pick a day, a length and working hours; click a free slot to book it.
4. **Overlap warnings**: agenda entries that clash are marked, and you are told when a new or edited event overlaps another.
5. **Attendees** field, shown in the agenda.
6. **Tag filter** for events across all views.
7. **Booked hours** for the week or day in the header.
8. **Copy to next week** from an event.
9. **Copy what is shown** as text (by day).
10. Show or hide task due dates and birthdays from the menu.

**Tasks**

1. Estimate field (minutes) in the task panel.
2. Quick add understands `~30m` / `~2h` estimates and `*daily`, `*weekdays`, `*weekly`, `*monthly` or `*yearly` repeats.
3. Priority filter.
4. **Today** focus toggle: only tasks due today or overdue, plus what you finished today.
5. Sort by smart order, due date, priority, title or newest.
6. Group headers show estimated time, and a counter shows how many you finished today.
7. Turn open subtasks into linked tasks.
8. Copy the tasks shown as a Markdown checklist.
9. Work-in-progress limit on the board's Doing column (default 5) that highlights when exceeded.
10. Copy a weekly report of tasks done in the last 7 days, grouped by project.

**Notes**

1. Formatting toolbar (heading, bold, italic, strikethrough, bullets, checkbox, quote, code, wiki link, date).
2. Word count, character count and reading time.
3. Note templates: meeting notes, idea, book notes and decision.
4. `Ctrl ;` inserts the date and time.
5. `Alt ↑` / `Alt ↓` move the current line.
6. Insert a table of contents from the note's headings.
7. Sort notes by recent, newest, A to Z or length.
8. Archive notes and show or hide archived notes.
9. Merge a note into another note.
10. Lock a note (read-only) and copy a note as rich text.

**Projects**

1. Owner field.
2. Priority field.
3. Budget and spent fields with a budget-used figure.
4. Stats line: tasks done in the last 7 days, hours of work left (from task estimates) and the next milestone.
5. Status updates log on each project.
6. The project list shows priority, owner and the next milestone.
7. Sort projects by due date, priority, progress, A to Z or recently updated.
8. Shift all dates (project, tasks and milestones) by a number of days.
9. Copy a status report.
10. Three project templates that create tasks and milestones: website launch, event and product release.

**Calculator**

1. Angle converter category (degrees, radians, gradians, turns, arcminutes, arcseconds).
2. Frequency converter category (Hz to GHz, rpm).
3. Copy result button in the converter.
4. Time between two times, with a break deduction (for timesheets).
5. New **Everyday** tab: tip and bill split.
6. Everyday: discount and sales tax.
7. Everyday: savings growth with monthly deposits.
8. Everyday: unit-price comparison of two packs.
9. Everyday: fuel cost of a trip.
10. Everyday: exact age and days to the next birthday.

**Tools**

1. **Presets**: save a tool's inputs under a name and load them later.
2. **History**: the last 10 results of each tool, with their inputs, ready to restore.
3. **Use result as input** for round trips (encode, then decode).
4. **Send result to another tool**, for example from JSON formatter to JSON to CSV.
5. **Paste clipboard into input**.
6. **Download result** as a text file.
7. **Copy link with these inputs**: opening the link fills the tool in again.
8. **Most used** section at the top of the list.
9. **Random tool** button and palette command for discovering tools.
10. Keyboard: `F` focuses the tool search, `J` / `K` move to the next or previous tool.

**Contacts**

1. Relationship field (family, friend, work, client, neighbour, other) with a filter.
2. Keep-in-touch cadence, with a "reach out" filter for contacts you are overdue to contact.
3. Time zone, with the contact's local time.
4. Social handles.
5. Age shown next to the birthday.
6. Interactions log (calls, meetings, messages) on each contact.
7. "Also at this company" section.
8. Tag filter.
9. Sort by name, last name, company or recently updated.
10. Copy the email addresses of the contacts shown.

**Bookmarks**

1. **Read later** flag with its own tab and a "Mark as read" action.
2. **Unused** tab: bookmarks not opened for 6 months.
3. **Untagged** tab.
4. Sort by site.
5. Click a site name to show only that site.
6. Press Enter in the filter to open the top result.
7. Rename or merge a tag across all bookmarks.
8. Copy the bookmarks shown as Markdown links.
9. Download the bookmarks shown as a Markdown file.
10. "Surprise me": open a random Read later bookmark.

**Files**

1. Star files and folders, with a starred filter and bulk star.
2. Descriptions on files.
3. Recent uploads (last 7 days) view.
4. File type filter (images, PDFs, text and data, audio, video, other).
5. Folder colours, in the tree and the menu.
6. Download several selected files at once.
7. Paste an image or file from the clipboard to upload it.
8. Remove empty folders.
9. Size of the current folder in the toolbar.
10. "All folders" search option.

#### The 100 record apps

Each record app gets six shared improvements and four of its own.

**Shared improvements (1 to 6, in every record app):**

1. **Group by** a choice, date, rating, checkbox or linked-item field in table and gallery views, with group subtotals.
2. **Saved views**: save the current view, filters, search, sort and grouping under a name and switch back with one click (the Views button).
3. **Templates**: two built-in templates per app, plus "Save as template" on any item; start from the empty state, the ⋯ menu or the command palette.
4. **Bulk edit** in table view: tick rows (or select all) to set a field, add a tag, duplicate, export to Excel or delete them together.
5. **Inline editing** in table view: double-click a cell to edit it in place; Enter saves and Escape cancels.
6. **Keyboard table navigation**: `J`/`K` or the arrow keys move between rows, Enter opens, and `X` or Space selects.

**App-specific improvements (7 to 10):** 7 = the two built-in templates, 8 = an insights line under the summary bar, 9 = a new field, 10 = a new action.

| Group | App | 7. Templates | 8. Insights | 9. New field | 10. New action |
|---|---|---|---|---|---|
| Work | **Deals** | New inbound lead; Renewal | Win rate; Average open deal; Stale (no edit in 14 days); Closing this month | Lost reason | Mark won |
| Work | **Invoices** | Monthly retainer; Hourly work | Outstanding; Overdue; Paid this year | Paid on | Mark paid |
| Work | **Expenses** | Business lunch; Train ticket | This month; Top category; To reclaim | Reimbursed | Mark all reimbursable as reimbursed |
| Work | **Time Tracker** | Deep work block; Client call | Last 7 days; Billable share; Unbilled | Invoiced | Invoice unbilled time |
| Work | **Meetings** | Weekly 1:1; Project kickoff | Meeting time, last 7 days; Open action items; Upcoming | Meeting cost | Copy minutes |
| Work | **Goals & OKRs** | Growth objective; Quality objective | Average progress; At risk or off track; Done | Confidence | Weekly check-in |
| Work | **Issues** | Bug report; Feature request | Open bugs; Open points; Overdue; Oldest open | Fix version | Start work |
| Work | **Roadmap** | Quarter initiative; Research spike | Active; Shipped this year; Late (past end, not shipped) | Delivery confidence | Slip 2 weeks |
| Work | **Risk Register** | Key person dependency; Vendor outage | Open high risks (score ≥ 15); Reviews overdue; Average score | Trend | Reviewed today |
| Work | **Help Desk** | Password reset; Billing question | Open; Breaching due date; Solved last 7 days | Customer satisfaction | Copy reply |
| Work | **Feedback** | Customer request; Survey theme | Most wanted; Total votes; Shipped | Effort | +1 vote |
| Work | **Inventory** | Office supply; Spare part | Below reorder point; Out of stock; Stock value | Last stock count | Copy reorder list |
| Work | **Job Search** | Remote role; Referral | Active applications; Interview rate; Follow-ups due | Excitement | Followed up |
| Work | **Hiring** | Engineer scorecard; Referral candidate | In process; Interviews this week; Best source | Salary expectation | Copy rejection note |
| Business | **Clients** | New key account; Small client | At risk; Key accounts; No contact in 60 days | Last contact | Contacted today |
| Business | **Quotes** | Day-rate quote; Fixed-price project | Expiring in 7 days; Average quote; Sent this month | Follow up on | Extend 30 days |
| Business | **Contracts** | Mutual NDA; Supplier agreement | Notice deadlines in 30 days; Active value; Ending in 90 days | Signed on | Renew 1 year |
| Business | **Purchase Orders** | Office supplies order; Equipment purchase | Awaiting approval; Late deliveries; Spend this month | Approver | Approve & order |
| Business | **Vendors** | Software vendor; Logistics partner | Preferred; Biggest spend; Reviews due | Next vendor review | New purchase order |
| Business | **Assets** | Standard laptop; Office chair | Unassigned; Warranty ending in 60 days; Book value | Location | Check in to spare |
| Business | **Licences** | Per-seat SaaS; Single licence | Unused seats; Wasted cost; Renewing in 30 days | Assigned users | Right-size seats |
| Business | **Domains** | Main website; Campaign domain | Expiring in 60 days; SSL expiring in 30 days; Not on auto-renew | Transfer lock on | Renewed 1 year |
| Business | **Shipments** | Inbound stock; Customer order | In transit; Late; Problems | Order / reference | Delivered |
| Business | **Campaigns** | Newsletter push; Paid social test | Best ROI; Budget left; Lead → customer | UTM campaign tag | Copy tracking link |
| Business | **Content Calendar** | Blog post; LinkedIn post | Scheduled next 14 days; Published this month; Ideas in backlog | Hashtags | Repurpose |
| Business | **Event Planner** | Team offsite; Birthday party | Next event; Open to-dos; Over budget | Dress code | Copy invitation |
| Teams | **Sprints** | Two-week sprint; One-week sprint | Velocity (avg of closed); Active sprint left; Overcommitted | Sprint review notes | Close & carry over |
| Teams | **Standups** | Normal day; Blocked | Updates today; Blocked this week; Stuck mood (7 days) | Person | Start today from yesterday |
| Teams | **Retrospectives** | Start / Stop / Continue; 4Ls | Average score; Open actions; Actions completed | Facilitator | Copy summary |
| Teams | **Decision Log** | Architecture decision (ADR); Small team decision | Awaiting decision; Reviews due; Reversed | Stakeholders consulted | Mark decided |
| Teams | **Procedures** | Month-end close; New laptop setup | Procedures; Not run in a year; Runs this month | Typical time | Copy as checklist |
| Teams | **Team Directory** | New engineer; Contractor | People; Largest team; Work anniversaries this month | Birthday | Copy contact card |
| Teams | **Time Off** | Week of vacation; Sick day | Approved days this year; Pending requests; Out today | Half day | Decline |
| Teams | **Onboarding** | Engineer onboarding; Sales onboarding | In progress; Starting in 14 days; Average completion | 30-day check-in | Next step done |
| Knowledge | **Wiki** | How-to guide; Team page | Pages; Outdated; Not edited in 90 days | Review by | Copy wiki link |
| Knowledge | **Snippets** | Fetch JSON; SQL upsert | Most used language; Total lines; Favourites | Favourite | Copy as Markdown |
| Knowledge | **Forms** | Event RSVP; Customer satisfaction | Open forms; Responses; Most answered | Close on | Close form |
| Knowledge | **Databases** | Contacts table; Price list | Tables; Rows; Largest | Owner | Copy as CSV |
| Knowledge | **Whiteboard** | Blank board; Retro board | Boards; Shapes; Sticky notes | Shared with | Clear board |
| Knowledge | **Mind Maps** | SWOT; Project plan | Maps; Ideas; Biggest map | Purpose | Copy outline |
| Knowledge | **Citations** | Journal article; Web page | To read; Read; Missing DOI or URL | For project / paper | Copy in-text cite |
| Knowledge | **Flashcards** | Language deck; Definitions deck | Cards; Due today; Studied today | Last studied | Reverse cards |
| Knowledge | **Courses** | Online course; Certification | Active; Lessons left; Spent on learning | Hours per week | Next lesson done |
| Knowledge | **Vocabulary** | Verb; Phrase | Due for review (not seen in 3 days); Added this week; Mastered | Grammatical gender | Reset to new |
| Knowledge | **Study Planner** | Final exam; Quiz | Studied last 7 days; Next exam; Behind schedule | Exam room / format | Mark exam taken |
| Knowledge | **Grade Book** | 3-credit course; 4-credit lab course | Courses in progress; Best grade; Terms | Target grade | What GPA if… |
| Knowledge | **Assignments** | Essay; Lab report | Due in 3 days; Average result; Submitted on time | Submitted on | Submit |
| Knowledge | **Family Tree** | Ancestor (unknown dates); Living relative | People; Oldest recorded; Missing birth date | Birth name | Add child |
| Knowledge | **Decision Matrix** | Choose a tool; Job offer | Open decisions; Due in 7 days; Decided | Gut feeling pick | Decide on leader |
| Studio | **Manuscripts** | NaNoWriMo novel; Short story | Words in progress; Closest to goal; Deadlines in 30 days | Point of view / tense | Log today’s words |
| Studio | **Podcast Planner** | Interview episode; Solo episode | Published; Next to publish; Average length | Downloads | Copy guest invite |
| Studio | **Video Production** | Tutorial; Short | Total views; Best video; In production | Thumbnail text | Copy description |
| Studio | **Song Book** | Verse / chorus chart; 12-bar blues | Mastered; Learning; Most common key | Last practised | Practised today |
| Studio | **Color Palettes** | Monochrome blue; Status colours | Palettes; Colours; Largest | Paired typeface | Copy as JSON |
| Studio | **Prompt Library** | Rewrite for clarity; Code review | Most used; Never used; Total uses | Works best with | Duplicate as variant |
| Money | **Budget** | Groceries; Fun money | Over budget; Used this month; Month elapsed | Warn at % used | Copy budget report |
| Money | **Subscriptions** | Streaming; Annual software | Renewing in 7 days; Trials ending; Most expensive | Worth it? | Show what I could save |
| Money | **Bills** | Rent; Phone | Due in 7 days; Overdue; Monthly fixed costs | Account / reference | Copy payment details |
| Money | **Net Worth** | Savings account; Credit card | Assets; Liabilities; Debt-to-asset | Liquid (cash within a week) | Record balance |
| Money | **Investments** | Index ETF; Crypto holding | Best; Worst; Prices older than 7 days | Target allocation | Update price |
| Money | **Debt Payoff** | Credit card; Student loan | Total owed; Highest rate; Monthly interest now | Paid off on | Log payment |
| Money | **Savings Goals** | Emergency fund; Holiday | Saved in total; Still to save; Closest to goal | Kept in account | Add deposit |
| Admin | **Expense Splitter** | Holiday house; Flatmates | Groups with money owed; Total to settle; Biggest group | Currency | Quick add expense |
| Admin | **IOUs** | Lent money; Borrowed item | Overdue; Oldest open; People involved | Settled on | Part payment |
| Admin | **Warranties** | Large appliance; Electronics (extended) | Expiring next; Expired; Claims made | Extended warranty | Extend 12 months |
| Admin | **Insurance** | Car policy; Travel policy | Renewals in 30 days; Total cover; Biggest premium | Best renewal quote found | Renewed |
| Admin | **ID & Documents** | Passport; Driving licence | Next expiry; Holders; No expiry recorded | Digital copy stored at | Renewed |
| Admin | **Tax Organizer** | Receipt for deduction; Quarterly payment | Documents to gather; Ready to file; Deductible share of income | Filing deadline | Start next tax year |
| Admin | **Donations** | Monthly gift; Volunteering | Largest gift; Organisations; Average gift | Part of giving goal | Give again today |
| Admin | **Utility Meters** | Gas meter; Solar inverter | Readings overdue (30+ days); Estimated monthly cost; Meters | Tariff ends | Copy readings |
| Life | **Journal** | Evening reflection; Weekly review | Entries this month; Average mood (30 days); Words written | Weather | On this day |
| Life | **Habits** | Drink water; Weekly review | Longest streak; Needs attention (<50% in 30 days); Done today | Cue / trigger | Check in all habits today |
| Life | **Mood Tracker** | Good day; Rough day | This week; vs last week; Average sleep | Stress | Quick check-in |
| Life | **Reading List** | Book club pick; Audiobook | Read this year; Pages this year; Average rating | Favourite quote | Set yearly reading goal |
| Life | **Watchlist** | Movie night pick; New series | To watch; Watched this year; Top rated | Watched on | Pick something to watch |
| Life | **Recipes** | Weeknight dinner; Baking | Quick (≤ 30 min); Favourites (5★); Most cooked | Times cooked | Cooked it |
| Life | **Meal Planner** | Leftovers; Takeaway night | Planned next 7 days; Dinners unplanned this week; From recipes | Who cooks | Copy next week to the week after |
| Life | **Shopping Lists** | Weekly basics; Party | Items left; Lists done; Budgeted | Shopping day | Clear ticked items |
| Life | **Trips** | City break; Business trip | Next trip; Days away this year; Over budget | Local currency | Copy itinerary |
| Life | **Packing Lists** | Carry-on only; Camping | Items left to pack; Fully packed; Biggest list | Bag | Unpack all (reuse list) |
| Life | **Gift Planner** | Birthday gift; Holiday gift | Upcoming in 30 days; Still to buy; Spent this year | Budget up to | Mark bought |
| Life | **Password Vault** | Wi-Fi network; Bank login | Entries; Not changed in a year; Without 2FA | Two-factor enabled | Changed today |
| Lifestyle | **Wishlist** | Gadget; Experience | Cheapest wanted; Must-haves total; Waiting 30+ days | Wait for price below | Bought it |
| Lifestyle | **Restaurants** | Date night spot; Quick lunch | To try; Visits this year; Not visited in 6 months (favourites) | Booking needed | Log visit today |
| Lifestyle | **Bucket List** | Big trip; Learn a skill | Next target; Cost of remaining; Done | With whom | Achieved! |
| Lifestyle | **Tasting Notes** | Wine tasting; Coffee cupping | Buy again; Best value (rating ÷ price); Top flavour | Food pairing | Copy shopping list (buy again) |
| Lifestyle | **Game Scores** | Board game night; Golf round | Games played; This month; Most played | Play time | Rematch |
| Lifestyle | **Hikes & Trails** | Day hike; Family walk | Longest; This year; On the wish list | Weather | Copy trip plan |
| Lifestyle | **Meditation** | 5-minute breather; 20-minute body scan | Sessions this month; Average session; Favourite practice | Where | Log 10 minutes now |
| Lifestyle | **Baby Log** | Bottle feed; Nap | Feeds yesterday; Milk yesterday; Last diaper | Temperature | End now |
| Lifestyle | **Chores** | Weekly clean; Daily dishes | Overdue; Unassigned; Done this week | Takes | Rotate assignments |
| Lifestyle | **Garden Planner** | Salad crop; Fruiting crop | Ready in 14 days; Harvests this year; Beds in use | Seed source | Sow today |
| Health | **Workouts** | Push day; Easy run | Workouts this week; Minutes this week; Days since last | Personal record | Repeat today |
| Health | **Health Log** | Morning weigh-in; Blood pressure check | Weight change; Average sleep (7 days); Average steps (7 days) | BMI | Set my height (for BMI) |
| Health | **Medications** | Daily vitamin; Short course | Active; Running low (< 7 days); Refills due in 7 days | Take with food | Refilled |
| Home | **Home Maintenance** | Boiler service; Smoke alarm test | Overdue; Due in 30 days; Spent this year | Do it myself | Done today |
| Home | **Plants** | Succulent; Fern | Thirsty now; Need feeding; Rooms | Toxic to pets | Fed today |
| Home | **Pets** | Puppy; Indoor cat | Vaccinations due in 30 days; Birthdays this month; Pets | Food and portion | Log weight |
| Home | **Vehicles** | Family car; Electric car | Renewals in 30 days; Spent this year; Total distance logged | Tyre pressure | Log fuel |
| Home | **Collections** | Vinyl record; Trading card | Items; Value vs paid; Most valuable | For sale / trade | Copy for-sale list |

Insights are calculated from the items shown, so they follow your filters. Saved views and templates are kept in your data, so they are included in backups and "Save all".

### Connected data and workspaces

- Any item can be linked to any other. Related items appear automatically: project tasks, `[[wiki links]]`, backlinks, the item's folder, and reference fields (for example, an expense's project or a deal's contact) in both directions.
- Deleting an item also removes its links, and undo restores both.
- Workspaces (sidebar switcher, or **Settings → Workspaces**) are named layouts over the same data. Each has its own apps, dashboard widgets and accent color.

## 6. Project structure

```
index.html            launch file (shell markup, script includes, CSP)
css/app.css           all styles: themes, preferences, responsive breakpoints
js/core/util.js       helpers, HTML sanitizer, CSV parser, date formatting
js/core/icons.js      inline SVG icons
js/core/markdown.js   safe Markdown ⇄ HTML
js/core/store.js      data layer: collections, undo/redo, autosave, IndexedDB/localStorage,
                      repair, backup/restore, snapshots, cross-tab sync, Keystone migration
js/core/prefs.js      the 125-setting preference registry and how it is applied
js/core/ui.js         modal, forms, menus, toasts, pickers, links panel
js/core/shell.js      app registry, router, sidebar, workspaces, palette, shortcuts
js/core/formula.js    spreadsheet engine and safe calculator (no eval)
js/core/export.js     DOCX / XLSX / PPTX writers (Office Open XML + built-in zip) and PDF writer
js/core/engine.js     app engine behind the 100 record apps: collections, typed fields,
                      views, filters, totals, import/export, commands and relations,
                      plus the 4.1 group-by, saved views, templates, bulk and inline editing
js/apps/*.js          one file per core app (tools.js holds the 104 tools)
js/apps/suite-*.js    the 100 record apps: work, knowledge, money, life (v3);
                      business and teams (suite-business.js); studio, study,
                      lifestyle and admin (suite-more.js) (v4)
js/apps/upgrades-rec.js  4.1 templates, insights, fields and actions for each record app
js/apps/launcher.js   All apps page
js/main.js            boot and sample content
tests/*.test.js       automated QA suites
```

## 7. Quality assurance

Five automated suites run in headless Chrome against the `file://` build. All checks pass (version 4.1).

| Pass | Suite | Result |
|---|---|---|
| Functionality | `tests/functionality.test.js` | 62/62 checks across every app, the palette, shortcuts, workspaces, undo/redo and persistence after reload |
| Responsiveness | `tests/responsiveness.test.js` | 53 views (including All apps and 28 of the record apps) on phone, tablet and laptop: no unintended horizontal overflow and no console errors |
| Data integrity | `tests/integrity.test.js` | 37/37 checks: autosave, backup and restore round trip, merge rules, rejecting bad backups, repair, cascades with undo, XSS sanitizing, tab sync, 3,000-task scale test |
| Upgrades (4.1) | `tests/upgrades.test.js` | 39/39 checks of the 4.1 improvements: insights, group-by, saved views, bulk tag, inline edit and templates in a record app; the six new dashboard widgets, collapse, layouts and daily brief; calendar free slots, year view, overlap markers, tag filter and booked hours; docs table of contents, word goal, versions and statistics; sheets AutoSum, conditional formatting, split text, duplicates and notes; slides quote layout, hidden slides, overview grid and laser; tools presets, history and input links; the calculator's Everyday tab |
| Features | `tests/features.test.js` | 54/54 checks. Covers Keystone migration, Save all, Load saved, Clear sample, every tool, preferences and exports. For the 50 new apps it checks: every view of every app rendering; sidebar groups; typed fields and live totals; board drag with undo; two-way relations; CSV import; Excel, PDF, CSV and Word export; timer; habit check-in; flashcard scheduling; form responses; vault encryption (no plain text stored, wrong password rejected); whiteboard drawing; mind-map keyboard editing; backup coverage; and repair. For the GSD 4 apps it checks: the upgrade path (new apps added once, removed apps respected); quote to invoice conversion; splitter balances and settle-up; decision matrix re-ranking; song transposition; GPA; org chart; family tree; baby log quick logging; warranty expiry dates; and backup coverage |

The exported files were also checked separately:

- 49 files exported from the core apps and 13 of the record apps were opened with python-docx, openpyxl, python-pptx and pypdf.
- All 24 Office files converted cleanly in LibreOffice.
- A smoke pass opened every view of all 100 record apps and an item in each, with no console errors.

Also for 4.1, every quick action and menu action added to the 100 record apps was run once (all ran without errors), each app's 2 built-in templates were used to create an item (200 items, no errors), and the new core screens were checked on a phone and a laptop for overflow.

Defects found and fixed in version 4.1:

- Copying a long text (a report or brief) showed the whole text in the "Copied" message. Long or multi-line copies now just say "Copied to clipboard".
- On phones the calendar's new year view squeezed the toolbar so it overlapped the first month. The toolbar now keeps its height.
- Setting a document's word goal re-rendered the editor and saved an extra automatic version. It now updates in place.
- Moving to the next tool with `J` did not work when the address carried saved inputs.

Defects found and fixed in version 4.0:

- Each app's page carried a CSS class named after the app, so a new app named "matrix" picked up the risk heat-map grid and its page collapsed. App pages now use a namespaced class.
- Palette swatches only showed the AA badge for dark text at 7:1; it now uses the correct 4.5:1 rule for either text colour.
- Warranty expiry from a month-end purchase date overflowed into the next month; it now clamps to the last day of the month.
- The baby log toolbar showed four filters and wrapped on laptops; it now filters by type only.

Defects found and fixed in version 3.0:

- The whiteboard and mind map were cramped beside the item list. They now open full width.
- Sticky-note text was too small on the whiteboard.
- Summary labels used the app name instead of a plural (for example "3 Roadmap").
- Mood calendar entries were not colored by mood.
- The debt plan showed $0 savings messages when no extra payment was set.

Defects found and fixed in version 2.0:

- The default notes mode lost the split view on wide screens.
- The toolbar icon set had a syntax error.
- The docs font setting broke the editor markup.
- Several preference values did not match the options their apps used (slide layout, slide theme, project status).
- PDF margins were not converted from mm to points.

To re-run the tests (needs Node 18+ and Playwright):

```
npm i -D playwright && npx playwright install chromium
node tests/functionality.test.js
node tests/responsiveness.test.js
node tests/integrity.test.js
node tests/features.test.js
node tests/upgrades.test.js
```

## 8. Upgrading from Keystone

Open GSD in the same browser you used for Keystone. On the first launch, GSD copies your Keystone data into its own storage: every item, setting, workspace and uploaded file. A toast confirms the copy. The Tools app and the 50 additional apps are added to your existing workspaces.

The old Keystone storage is left untouched as a safety net. Keystone backup files (`keystone-backup-*.json`) can be loaded with **Load saved**.

## 9. Known limits

- **One device.** Data stays in one browser profile on one device. To move it, use **Save all**, then **Load saved → Merge** on the other device.
- **Undo history.** Undo covers the current session. Snapshots and backups cover longer periods.
- **Docs.** Docs uses the browser's rich-text editing, so markup can differ slightly between browsers. There are no comments or tracked changes.
- **Exports.**
  - PDF export uses the standard PDF fonts, so characters outside Western European scripts are replaced.
  - DOCX and PPTX keep structure and basic formatting, not every visual detail.
- **Sheets.** Each spreadsheet is one grid: no multiple tabs, merged cells or conditional formatting.
- **Slides.** Slides use fixed layouts rather than free-form positioning.
- **Calendar.** Editing a recurring event changes the whole series. Single occurrences can be deleted.
- **Audio tools.** The tone generator and metronome need a click before they can play sound (a browser rule).
- **Record apps.** The 100 record apps share one engine, so they are structured record apps with specialized views, not separate programs. Whiteboard shapes cannot be resized after drawing, only moved, recolored or deleted. The Expense Splitter matches payers by name, so names must match the group's member list. The meditation bell needs a click first (a browser audio rule), which the Start button provides. The Password Vault cannot recover secrets if you forget the master password.
- **Storage size.** Storage depends on the browser's quota. The localStorage fallback holds about 5 MB.
