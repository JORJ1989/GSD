# GSD

**Live version:** https://jorj2026.github.io/start/games/gsd/ — the app is now developed in [`JORJ2026/start`](https://github.com/JORJ2026/start/tree/main/games/gsd) under `games/gsd`; this repository is the earlier source and test suite.

GSD is an offline productivity workspace written in plain HTML, CSS and JavaScript. It includes:

- Documents, spreadsheets and presentations
- A calendar, tasks, notes and projects
- A calculator, contacts, bookmarks and files
- A personal dashboard
- 104 built-in tools
- 50 full apps for work, knowledge, money, life, health and home (see [More apps](#more-apps-50))
- 50 further apps for business, teams, creative studio work, study, lifestyle and household admin (see [GSD 4 apps](#gsd-4-apps-50-more))
- 87 further apps across work, business, teams, knowledge, studio, money, admin, life, lifestyle, health and home (see [GSD 5 apps](#gsd-5-apps-87-more))

That is 200 apps in all (13 core apps, including the 104-tool Tools app, plus 187 record apps), and they share the same data, search, links, undo, backups and exports. Version 4.1 adds 10 improvements to every app that existed then (see [GSD 4.1](#gsd-41-10-improvements-to-every-app)). Version 4.2 fixes the template gallery, adds eight page tools to all 200 apps and gives the whole app a new look (see [GSD 4.2](#gsd-42-template-fixes-page-tools-for-every-app-and-a-new-look)). Every one of the 187 record apps also has a **Plus** button with 100 shared tools (see [Plus: 100 tools in every record app](#plus-100-tools-in-every-record-app)), and all 13 core apps have a Plus button: 50 data tools in 10 of them (see [Plus for the core apps](#plus-for-the-core-apps)) and 50 own tools each in the Calculator, Tools and Dashboard (see [Plus for the Calculator, Tools and Dashboard](#plus-for-the-calculator-tools-and-dashboard)). The Docs, Sheets, Slides and Notes editors each have 200 tools of their own and can import Word, Excel, PowerPoint, OpenDocument, RTF, HTML, Markdown, CSV and text files (see [Plus for the editors](#plus-for-the-editors-docs-sheets-slides-and-notes)).

GSD has no build step and no dependencies. It makes no network requests, loads no CDNs or web fonts, and has no tracking. A Content Security Policy in `index.html` blocks all outgoing connections (`connect-src 'none'`). Every export, including DOCX, XLSX, PPTX and PDF, is generated inside the browser.

Version 5.0.0 gives the app a clean, minimal look in light and dark: neutral surfaces, thin borders and one accent color. Layout and behavior are the same as in 4.2 (see [GSD 4.2](#gsd-42-template-fixes-page-tools-for-every-app-and-a-new-look)). GSD was previously named Keystone; see [Upgrading from Keystone](#8-upgrading-from-keystone).

---

## 1. Launch

1. Unzip `gsd.zip` anywhere.
2. Double-click **`index.html`**. This is the launch file.

That is all you need. There is no server, no install and no internet connection.

GSD works in current versions of Chrome, Edge, Firefox and Safari, on desktop and mobile.

The first launch adds a small set of sample content. To remove only the samples and keep your own items, click **Clear sample** at the bottom of the sidebar.

> Optional: to serve GSD over HTTP (for example on a LAN), run any static server in the folder, such as `python3 -m http.server`. Data saved under `http://` is stored separately from data saved under `file://`.

### Other ways to run GSD

Each way keeps its own data, because the browser stores data per address. Use **Save all** and **Load saved** to move data between them.

| Package | How to use it |
|---|---|
| **GitHub Pages** | Push this repository to GitHub, then set **Settings → Pages → Source** to *Deploy from a branch*, branch `main`, folder `/ (root)`. GSD then runs at `https://<user>.github.io/<repo>/`. |
| **Windows** (`GSD-Windows.zip`) | Run **Install GSD.cmd**, or just **GSD.exe**. GSD.exe is a small local server (`http://127.0.0.1:17325`, reachable from this computer only) with the whole app built in. It opens GSD in your default browser. Build it with `sh tools/build-windows.sh` (needs Go). |
| **Android** (`GSD-Android.zip`) | Install **GSD.apk**. The app runs entirely on the phone and has no internet permission. Exports go to Downloads/GSD. The project is in `android/`. |
| **Single file** (`GSD-single.html`) | The whole app in one HTML file, to open from anywhere. Build it with `python3 tools/build-single.py`. |

`.github/workflows/build.yml` builds the Windows, Android and single-file packages on every push to `main`; download them from the run's **Artifacts**. Pushing a tag such as `v5.0` also attaches them to a GitHub Release.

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
| Docs | **DOCX** (full: see [Docs Pro](#docs-pro-word-features-in-docs)), **PDF** (any font and script), **ODT**, **XPS**, HTML, Markdown, text. Imports .docx, .doc, .odt and more |
| Notes | **DOCX**, **PDF**, Markdown |
| Sheets | **XLSX** (every tab; values, formulas, bold/italic, alignment, fill colors, column widths, frozen header), **PDF**, CSV, SVG charts |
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
| **Sheets** | 450 formula functions with an Insert function browser, relative and `$`absolute references, formatting, sorting, charts, and CSV. Several tabs per spreadsheet with `Sheet2!A1` references (`'My tab'!A1:B4` for names with spaces): add, rename (double-click), duplicate, reorder and delete tabs; `Alt PgUp`/`Alt PgDn` switches tab. **New:** fill colors; frozen header row; find (`Ctrl F`); fill right (`Ctrl R`); insert date; XLSX and PDF export; adjustable default size, column width, gridlines and decimals. |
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

### GSD 5 apps (87 more)

This round adds 87 more apps on the same engine, which brings GSD to 200 apps. They have the same features as the apps above (storage, views, typed fields, search, import, export, links, undo and samples). Each also has two built-in templates, an insights line and quick actions, such as **Next stage** on board apps and **Copy summary**. None of them duplicates an earlier app. Several calculate values for you, for example a lead's BANT score, an order total, a loan payment, a retirement projection, sleep hours across midnight, a lab result flag, a pace per kilometre, a renewal's "decide by" date and a pantry low-stock list.

| Group | App | Highlights |
|---|---|---|
| Work | **Leads** | Prospects before they become deals: source, BANT qualification score, next follow-up and value |
| Work | **Call Log** | Inbound and outbound calls with outcomes, duration and follow-ups |
| Work | **Change Requests** | Risk, approval, scheduled window, plan and rollback steps |
| Work | **Incidents** | Severity, timeline, root cause and follow-up actions for a blameless postmortem |
| Work | **Releases** | Versions, ship dates, a go/no-go checklist and changelog |
| Work | **Test Cases** | Manual test cases with steps, expected results, status and pass rate |
| Work | **Requirements** | Requirements and user stories with MoSCoW priority and acceptance criteria |
| Work | **Stakeholders** | Influence, interest and stance, with a contact cadence and next-touch dates |
| Business | **Competitors** | Profiles with pricing, strengths, weaknesses and a threat rating |
| Business | **Products** | Catalogue with SKU, price, cost, margin and stock level |
| Business | **Orders** | Line items, shipping and a live total; fulfilment board |
| Business | **Returns & Refunds** | Reasons, approval, refund amounts and resolution tracking |
| Business | **Partners** | Resellers, affiliates and integrations with tiers, commission and renewal dates |
| Business | **Grants & Funding** | Applications with deadlines, requirements checklists and decisions |
| Business | **Idea Pipeline** | Score ideas with ICE (impact, confidence, ease) and move the best forward |
| Business | **Revenue** | Income by stream, recurring revenue, monthly totals and charts |
| Business | **KPI Scorecard** | Metrics against targets with direction, owner and reading history |
| Business | **Sales Commissions** | Per rep and sale, with rates, amounts owed and paid status |
| Teams | **Room Booking** | Meeting rooms by date and time, with double-booking warnings |
| Teams | **Shift Schedule** | Shifts by person, role and day, with hours worked and swap requests |
| Teams | **Kudos** | Peer recognition by value, with a leaderboard of recipients |
| Teams | **1:1 Notes** | Mood, topics, action items and the next meeting date |
| Teams | **Skills Matrix** | Levels from 1 to 5 against goals, to spot gaps |
| Teams | **Training Records** | Hours, cost, completion and certification expiry reminders |
| Teams | **Announcements** | Draft, schedule and archive notices, with audience and pinning |
| Teams | **Performance Reviews** | Competency ratings, strengths, growth areas and next-period goals |
| Knowledge | **Glossary** | Terms, definitions, abbreviations, categories and related terms |
| Knowledge | **Experiments** | Hypothesis, method, measurements and conclusions |
| Knowledge | **Lecture Notes** | Key points, questions to ask and review flags |
| Knowledge | **Quotes & Sayings** | Quotes and proverbs with source and tags |
| Knowledge | **Interview Notes** | Questions, answers, quotes and takeaways |
| Knowledge | **Open Questions** | Status, who can answer, the answer and where you found it |
| Knowledge | **Cheat Sheets** | Quick references for commands, shortcuts and formulas |
| Knowledge | **Lessons Learned** | What happened, what you learned and what to do differently |
| Studio | **Newsletters** | Issues with subject lines, send dates, sections and open rates |
| Studio | **Characters** | Traits, backstory, goals and relationships for stories, games and scripts |
| Studio | **Worldbuilding** | Places, factions, magic, history, languages and items |
| Studio | **Shot Lists** | Locations, call times, shot checklists and gear |
| Studio | **Design Feedback** | Review rounds with versions, reviewers, actions and sign-off |
| Studio | **Practice Log** | Practice sessions with minutes, focus and streaks |
| Studio | **Music Projects** | Key, tempo, stage, collaborators and next steps |
| Studio | **Craft Projects** | Materials, progress, cost and photos |
| Money | **Income Sources** | Salary, side and passive income, with frequency and a yearly total |
| Money | **Paychecks** | Gross, tax, deductions and net pay, with year-to-date totals |
| Money | **Credit Cards** | Balances, limits, utilisation, APR and payment due dates |
| Money | **Loans & Mortgage** | Rate, term and monthly payment; payoff date and total interest |
| Money | **Retirement Planner** | Projected savings from age, savings, contributions and returns |
| Money | **Receipts** | Vendor, amount, tax, category and warranty or return deadlines |
| Money | **Price Tracker** | Target and current prices, and where it is cheapest |
| Money | **Rental Properties** | Tenants, rent, expenses, yield and lease dates |
| Admin | **Memberships** | Fees, renewal dates and member numbers |
| Admin | **Appointments** | Places, times, what to bring and follow-ups |
| Admin | **Emergency Info** | Contacts, medical details, insurance and where important things are |
| Admin | **Legal Matters** | Parties, key dates, documents and next actions |
| Admin | **Applications** | Job, visa, school and permit applications: stage, deadlines and outcomes |
| Admin | **Parcels** | Carriers, tracking numbers and ETAs |
| Admin | **Renewals** | Insurance, warranties, licences and contracts, with notice dates and costs |
| Admin | **Fines & Penalties** | Amount, due date, appeal status and payment |
| Life | **Important Dates** | Birthdays and anniversaries with a countdown and card or gift reminders |
| Life | **Gratitude Log** | Daily entries to look back on |
| Life | **Dream Journal** | Mood, themes, vividness and what stood out |
| Life | **Friends & Catch-ups** | How often, when you last spoke and what to ask |
| Life | **Life Milestones** | Dated moments, people and what they meant |
| Life | **Places Visited** | Cities, parks and countries, with ratings and dates |
| Life | **Listening Log** | Albums, podcasts and audiobooks, with ratings and favourite tracks |
| Life | **Focus Sessions** | Deep-work sessions with minutes, interruptions and a quality score |
| Lifestyle | **Wardrobe** | Category, colour, season, cost and how often you wear it |
| Lifestyle | **Skincare Routine** | Products, routine steps, opening dates and expiry |
| Lifestyle | **Video Game Library** | Platform, status, hours played, ratings and a backlog count |
| Lifestyle | **Concerts & Shows** | Dates, venues, tickets, seats and memories |
| Lifestyle | **Drinks Recipes** | Ingredients, method, glass, difficulty and ratings |
| Lifestyle | **Book Club** | The pick, discussion questions, who chooses next and scores |
| Lifestyle | **Camping Trips** | Site, dates, group, gear list, meals and costs |
| Lifestyle | **Hobby Tracker** | Time given, kit you want and what is next |
| Health | **Sleep Diary** | Bedtime and wake time (across midnight), quality and habits |
| Health | **Food Diary** | Meals with calories, protein, how you felt and daily totals |
| Health | **Symptom Tracker** | Severity, triggers and what helped, to bring to your doctor |
| Health | **Run Log** | Distance, time, pace, route, shoes and weekly mileage |
| Health | **Lab Results** | Reference ranges, Low/High flags and history over time |
| Health | **Therapy Notes** | Topics, insights and things to practise between sessions |
| Health | **Cycle Tracker** | Private on-device tracking, average length and a next-period estimate |
| Home | **Furniture & Decor** | Sizes, prices, delivery and status for each room |
| Home | **Renovation Projects** | Budget, quotes, contractors, stages and progress |
| Home | **Pantry & Fridge** | Quantities, use-by dates and a low-stock list |
| Home | **Moving House** | Countdown to moving day, tasks by week, boxes, utilities and change of address |
| Home | **Tradespeople** | Trusted trades with contact details, jobs done, rates and ratings |
| Home | **Paint & Finishes** | Colours and finishes by room, with brand, code and quantity |

**Upgrading.** When you open this version on existing data, every workspace gets the 87 new apps once, the same way the earlier rounds were added. Apps you removed from a workspace are not added back, and the new apps are not re-added if you remove them later. Fresh installs start with all 200 apps.

### Plus: 100 tools in every record app

Every record app has a **Plus** button in its toolbar, next to **Views**. It opens ten groups with 100 tools in all. They work on what the app currently shows, so they follow your search, filters and tags. Tools that change data apply to your selection, or, after a confirmation, to everything shown. Select rows in the Table view to limit them. Changes can be undone with `Ctrl Z`.

| Group | Tools |
|---|---|
| **Select (7)** | Select all shown · Clear selection · Invert selection · Select items missing a field · Select overdue items · Select duplicate titles (keep first) · Select edited in the last 7 days |
| **Edit and clean up (16)** | Add a tag · Remove a tag · Pin selection · Unpin selection · Archive selection · Unarchive selection · Show or hide archived items · Clear a field · Find and replace text · Capitalise each word in titles · Clean up titles (trim and collapse spaces) · Add prefix or suffix to titles · Set a date field to today · Delete duplicate titles (keep oldest) · Delete empty items · Add many from a pasted list |
| **Analyze (12)** | Statistics for a number field (count, sum, average, median, quartiles, spread) · Distribution of a choice field · Pivot: total, average or count by group · Top 10 · Bottom 10 · Completeness report · Dates overview (overdue, next 7 and 30 days) · Tag statistics · Items created per month · Recent activity · Outliers in a number field · Weekly growth (last 8 weeks) |
| **Export and import (10)** | Export shown as JSON · as a Markdown table · as a web page (.html) · Copy shown for Excel (tab separated) · Copy shown as a Markdown table · Export selection as CSV · Import from a JSON file · Import from pasted text (CSV or tab) · Download a blank CSV template · Copy titles as a list |
| **View options (5)** | Compact density · Striped table rows · Wrap long text in table cells · Choose table columns · Reset these view settings |
| **Dates (9)** | Shift a date field by N days · Set a date field to a chosen date · Set a date to today plus N days · Select items dated this week · Select items dated in the next 30 days · Weekday pattern · Age report (days since created) · Clear dates in the past · Fill a date from the created date |
| **Numbers (9)** | Add or subtract an amount · Multiply by a factor (for example +10%) · Round numbers · Fill empty numbers with a value · Fill empty numbers with the average · Turn zeros into empty values · Share of total report · Running total over time · Histogram |
| **Fields and choices (10)** | Copy one text field into another · Append text to a field · Set a choice field · Replace one choice with another · Fill empty values of a field · Tick or untick a checkbox field · Set a star rating · UPPERCASE a text field · lowercase a text field · Shorten long titles |
| **Reports (12)** | Cross-tab of two choice fields · Trend by month for a date field · Grouped list by a choice field · Printable summary page (.html) · Copy a short summary as text · Relationship between two number fields (correlation) · Items with the most empty fields · Most used words in titles · Most common values of a field · Items with no links · Most linked items · Open a random item |
| **Tidy and merge (10)** | Merge selected items into the first · Tag everything with a choice value · Sort tags alphabetically · Lowercase all tags · Remove tags used only once · Phone fields: keep digits and + · Link fields: add https:// · Email fields: lowercase and trim · Duplicate everything shown · Save a restore point (snapshot) |

Archived items are hidden from every view and summary until you choose **Show or hide archived items**. View options are remembered for each app in this browser.

### Plus for the core apps

Docs, Sheets, Slides, Calendar, Tasks, Notes, Projects, Contacts, Bookmarks and Files each have a **Plus** button in the top bar (the grid icon) with 50 data tools in five groups. The tools work on the whole collection of the app you are in. They read its fields from your data automatically (numbers, dates, choices, text), so the same tools fit every app. Changes can be undone with `Ctrl Z`, and tools that change many items ask first. Files cannot delete or import items from here, which protects uploaded content.

| Group | Tools |
|---|---|
| **Find (9)** | Search every field · Items missing a field · Untagged items · Duplicate titles report · Edited in the last 7 days · Not edited in 90 days · Largest items · Open a random item · Pinned items |
| **Clean up (9)** | Trim and collapse spaces in titles · Capitalise each word in titles · Find and replace in a field · Add prefix or suffix to titles · Delete duplicate titles (keep oldest) · Delete empty items · Clear a field on all items · Set a field on items containing text · Lowercase or uppercase a text field |
| **Tags (7)** | Add a tag to items · Remove a tag from all items · Rename or merge a tag · Tag items not edited in 90 days (#stale) · Tag items by the month they were created · Tag statistics · Remove all tags from items |
| **Analyze (13)** | Overview · Items created per month · Created by weekday · Edited per month · Weekly growth · Field completeness · Distribution of a choice field · Statistics for a number field · Pivot: total by group · Top 10 by a number field · Dates overview · Outliers in a number field · Word count and title lengths |
| **Export, import and more (12)** | Export as JSON · as CSV · as a Markdown table · as a web page · Copy for Excel · Copy titles as a list · Import from a JSON file · Add many items from a pasted list · Export the field list as CSV · Export a tag report as CSV · Save a restore point · Copy a short summary |

These tools are generic data tools, not features inside each app's own screen. The Calculator, Tools and Dashboard have no collection of items, so they have their own set, described next.

### Plus for the Calculator, Tools and Dashboard

Each of these three apps has a **Plus** button (the grid icon) in the top bar with 50 tools of its own, 150 in all. They work on what each app keeps: the calculator's history, the Tools catalogue with its favorites, presets and history, and the dashboard's widgets, layouts and focus.

| App | Groups |
|---|---|
| **Calculator (50)** | **History (10):** copy, JSON export, save as a table in a note, import expressions from text, remove duplicates, keep the latest N, sum, statistics, search, recalculate in the current angle mode. **Maths and science (10):** number in any base, prime check and factors, GCD and LCM, factorial and combinations, mean and spread, straight-line fit, trig values, any-base logarithm, scientific and engineering notation, sequences and series. **Money (10):** loan payoff with extra payments, compare two loans, savings growth, rule of 72, future and present value, break-even, margin and markup, monthly saving for a goal, inflation, loan schedule by year. **Everyday (10):** percent change, percent of, decimal to fraction, add or subtract times, years-months-days between dates, speed and pace, recipe scaler, fuel economy, area and material, dice. **Convert (10):** every unit in a category, temperature table, cooking measures, readable byte sizes, Roman numerals, number to words, seconds to days and hours, feet and inches, speed, degrees-minutes-seconds. |
| **Tools (50)** | **Find tools (11):** overview, find, list a category, never opened, random tool (any, unused or by category), most inputs, text tools, interactive tools, copy names, description check. **Favorites and use (10):** show, favorite a category, favorite the 10 most used, sort, remove all, copy, import from a list, most used chart, recents, clear usage. **Presets and history (10):** list, run a preset, delete a tool's presets, delete all, export, import, history per tool, search history, export history CSV, clear history. **Run and combine (10):** run any tool from here, run on pasted text, run on a note, chain two tools, run on every line, try every text tool on one text, self-test, time every tool, compare two tools, run and save to a note. **Export and reset (9):** catalogue as CSV, Markdown or JSON, favorites cheat sheet, usage CSV, all settings as JSON, import settings, favorites as links, reset. |
| **Dashboard (50)** | **Widgets (12):** add every missing widget, add one, remove a type, collapse all, expand all, wide, normal, sort, reverse, shuffle, remove repeats, reset. **Layouts (10):** save, apply, rename, delete, delete all, export, import, and the Minimal, Planner and Writer layouts. **Focus and briefs (10):** set, done and clear today's focus, copy or save the daily brief, week-ahead brief, copy overdue or due-today tasks, move overdue tasks to today, end-of-day review. **Insights (10):** items per app, created today, edited today, tasks by status and priority, events in the next 14 days, project health, overdue by project, notes this week, latest changes. **Export and view (8):** snapshot CSV, widget list CSV, dashboard setup as JSON (export and import), copy the widget list, print, customize mode, clock seconds. |

### Plus for the editors (Docs, Sheets, Slides and Notes)

Inside an open document, spreadsheet, presentation or note there is a second **Plus** button (the grid icon, next to the More button in the editor's own toolbar) with 200 tools made for that editor, 800 in all (two batches of 100). Every editor's first group is **Import a file**, and the editor toolbars also get an **Import** button. The Plus button in the app's list works on the whole collection; this one works on the item you have open.

| Editor | Groups |
|---|---|
| **Docs (100)** | **Headings and structure (12), Clean up (12), Find and replace (7), Insert blocks (14), Selected text (10), Lists and tables (12), Analyze (17), Copy and export (8), Document (8).** Examples: number or un-number headings, table of contents, fix quotes, dashes and spacing, regex replace, highlight matches, callouts, checklists, table sort, merge and column tools, readability, word frequency, outline copy. Whole-document rewrites save a Version history snapshot first, so each one can be restored. |
| **Sheets (100)** | **Select and go to (8), Edit data (15), Rows and columns (12), Format and highlight (15), Numbers (12), Text (12), Dates (6), Analyze (12), Copy and export (8).** Examples: fill blanks, sort by two columns, remove blank rows and columns, total rows, move and swap columns, zebra stripes, duplicate and outlier highlights, heat map, percent of total, running total, rank, text clean-up, date conversion, pivot, correlation, histogram, SQL and JSON export. Tools work on the selected cells, or on the whole used range when one cell is selected. |
| **Slides (100)** | **Add and remove slides (14), Text (15), Layout and look (14), Speaker notes (10), Order and hide (10), Checks (13), Generate slides (12), Copy and export (8), Deck (4).** Examples: agenda and summary slides, split and merge slides, title case, smart quotes, numbered lists, themes, accents and backgrounds, notes prompts and timing cues, reorder, hide, checks for wordy slides and missing alt text, timeline, roadmap and key-number slides from a list, outline and JSON export. |
| **Notes (100)** | **Format text (14), Lines (14), Structure (12), Lists and tasks (12), Links and tags (10), Find and replace (8), Insert (14), Analyze (10), Note and export (6).** Examples: bold and highlight, sort and dedupe lines, number headings, move and sort tasks, tasks to the Tasks app, wiki links, tags from hashtags, regex replace, tables, date stamps, reading time, split a note at headings. They work on the selected text, or on the whole note when nothing is selected. |

Every change is a real edit, so Ctrl Z or the Undo toast reverses it. Tools that write a result column in Sheets use the next empty column to the right.

**Second batch (100 more per editor, 400 in all).** Each editor's menu now has 18 groups (19 in Notes). The new groups are:

| Editor | New groups |
|---|---|
| **Docs (+100)** | **Import a file (8), Format (14), More blocks (14), Fix text (12), Tables and lists (14), Review and comments (7), More analysis (12), Go to (11), Export (8).** Examples: bold, alignment, line spacing and font for the selection, drop caps, pull quotes, footnotes, glossary and signature blocks, fix spacing, quotes and dashes, transpose tables, add or delete rows and columns, totals, stripes, inline comments and TODO markers, grade level, acronym and date checks, jump to headings, tables or links, and Markdown, RTF, OPML and email export. |
| **Sheets (+100)** | **Import a file (8), Fill and edit cells (14), Rows, columns and filters (12), Formula helpers (13), Highlight rules (10), Format 2 (11), Data clean-up (12), More analysis (10), Export 2 (8).** Examples: number, letter, month and date series, move and copy a range, cell notes, sort by a column, keep or delete matching rows, fit column widths, totals and row totals, percent change and running total formulas, a lookup builder, IFERROR wrapping, highlight rules (greater, less, equal, contains, empty, errors), split a column, clean emails and phone numbers, compare two columns, forecast, z-scores, and LaTeX, TSV, YAML and HTML export. |
| **Slides (+100)** | **Import a file (8), More slide types (14), Text 2 (14), Layout 2 (12), Speaker notes 2 (10), Arrange and split (12), Review the deck (12), Build from a list (10), Export 2 (8).** Examples: problem and solution, SWOT, roadmap, timeline and metrics slides, sentence and title case, limit bullets per slide, split long lists into columns, set the talk length, section backgrounds, notes to a script, timing per slide, split a deck at its sections, merge another deck, checks for wordy slides, duplicate titles and mixed capitalisation, weekly update, kick-off and pitch deck skeletons, and Markdown, HTML handout, CSV and OPML export. |
| **Notes (+100)** | **Import a file (8), Format 2 (12), Lines 2 (12), Sections and headings (12), Tasks 2 (10), Links 2 (8), Find 2 (6), Insert 2 (12), Check the writing (10), Copy and export 2 (10).** Examples: callouts, collapsible blocks and code blocks, escape Markdown, wrap and unwrap lines, sort by length or number, number and promote headings, table of contents, move a section up or down or into a new note, tick all tasks, overdue tasks, due dates, reference-style links, missing wiki links and backlinks, meeting and journal templates, passive voice and repeated words, and HTML, Word-compatible, Slack and JSON copy. |

#### Importing Word, Excel, PowerPoint and other files

GSD can open files from other programs without any library or network request. The Plus menu in every editor starts with **Import a file**, the editors' toolbars have an **Import** button, and each editor's list has one for bringing in several files at once. Each import can create a new item, add to the end, insert at the cursor, or replace what you have open (replacing asks for confirmation and can be undone).

| Into | Files that can be imported |
|---|---|
| **Docs** | Word (.docx), OpenDocument text (.odt), RTF, HTML, Markdown, text, CSV, and Excel or PowerPoint files as a table or outline |
| **Sheets** | Excel (.xlsx), OpenDocument spreadsheet (.ods), CSV, TSV, JSON, and the tables in an HTML page. A workbook with several sheets becomes one spreadsheet with a tab for each (tools that insert into the open tab ask which sheet to use) |
| **Slides** | PowerPoint (.pptx), OpenDocument presentation (.odp), and Word, Markdown, HTML or text files, where each heading becomes a slide |
| **Notes** | Markdown, text, Word, OpenDocument text, RTF, HTML and CSV, plus presentations as an outline and spreadsheets as a Markdown table |

What is kept: headings, bold, italic, underline, strikethrough, links, nested lists, tables and pictures (up to 3 MB each) in documents; text, numbers, dates, formulas, percent and currency formats, bold, fills, alignment, column widths and a frozen first row in spreadsheets (up to 5,000 rows by 702 columns); titles, bullets with indentation, tables as rows of text, pictures, speaker notes, two-column layouts and hidden slides in presentations.

What is not kept: headers, footers, footnotes and text boxes in Word files; tracked changes (the final text is imported); merged cells (they are unmerged); charts, pivot tables and macros; slide animations, shapes and master layouts. Old binary formats (.doc, .xls, .ppt) and Apple's Pages, Numbers and Keynote files cannot be read here: save them as .docx, .xlsx or .pptx first. Password-protected files are rejected with a message. Unzipping uses the browser's built-in decompression, so the import needs a current Chrome, Edge, Firefox or Safari.

### Pivot tables in Sheets

The Sheets toolbar has a **Pivot tables** button (a small grid with a header). **New pivot table…** opens a builder with a live preview; **Quick pivot** picks a category column and a number column for you and puts the result on a new sheet.

- **Source.** Any sheet and range (the first row is the field names). The range can grow with new rows added below the data.
- **Rows and columns.** Any number of fields. Dates can be grouped by year, quarter, year-month, month name, weekday or day; numbers can be grouped into bins of a size you choose. Each field sorts A to Z, Z to A, or by a value (largest or smallest first).
- **Values.** Sum, count, count of numbers, average, min, max, median, distinct count, product, standard deviation, variance, first and last, with any number of values side by side. Each value can be shown as it is, as a percent of the grand, row or column total, as a running total, as the difference from the previous row, or as a rank. Number format and column title are set per value.
- **Filters and top N.** Hide chosen values of any field, or keep only the top or bottom N rows by a value.
- **Calculated fields.** For example `[Qty] * [Price]`, worked out per record before totalling (numbers, `+ - * / ^`, brackets; no scripting).
- **Layout.** Grand total row and column, row subtotals, column subtotals, compact or tabular rows, repeated labels, and empty cells blank or zero.
- **Where it goes.** A new sheet, or a cell on any sheet (it refuses to cover its own source, and asks before overwriting filled cells).
- **Keeping it current.** A pivot is written as ordinary values with its definition stored on the sheet. **Edit** reopens the builder, **Refresh** rebuilds it, and pivots marked "update when the sheet opens" rebuild themselves if the source data changed. **Show the records behind this cell** lists the source rows for one number. **Keep as plain values** detaches the definition; **Delete** clears the pivot's cells only.
- **Copy as CSV** in the builder copies the result.

### Pivot Plus (1,024 catalogue entries)

A **PT+** button next to the pivot button in Sheets (and a **More pivot tools** button in the builder) opens a searchable catalogue. Entries are not 1,024 separate ideas: many are one capability offered in several settings (for example "keep" and "drop" versions of a filter, or one entry per chart type and per export format). The underlying capabilities are 99 calculations, 72 show-values-as modes, 53 grouping kinds, 173 derived fields, 65 record-filter operations, 67 data-preparation steps, 40 colour-rule types, 31 themes, 8 chart types and 12 export formats, plus layout, label, sort, source and analysis tools and 25 one-step recipes.

### Sheets Power (40 features, PW button)

A **PW** button next to the pivot buttons opens a searchable panel of 40 features. A background watcher compares each sheet with a copy after every change, so history, key rules, column types, permissions, tests, computed columns, provenance and linked tables share one pipeline. Per-sheet settings live inside the sheet item; per-device data (formula library, recipes, author name) is in localStorage under `gsd.power.*`. A leading apostrophe now makes a cell text (`'007` shows 007), which the importer, schemas and masking use.

| Group | Features |
| --- | --- |
| Formulas and logic | 1 cell history with one-click revert, 2 formula block library (versioned, JSON share), 3 plain-English explanation with nested values, 4 unit tracking, 5 sheet tests with a toolbar badge, 17 hard-coded number detector |
| Data and structure | 6 relational tables (keys, unique, required, foreign keys with cascade/restrict), 7 lineage graph, 8 branches and three-way merge, 9 schema-aware CSV/TSV import, 10 fuzzy duplicates with review queue, 16 sheet history and time machine, 19 cell permissions |
| Analysis and output | 11 live pivots, 12 statistical-test assistant, 13 chart stories, 14 publish a read-only page, 15 highlight by comparison, 18 scenarios, 20 sandboxed scripts |
| Set 2 (21-40) | 21 linter, 22 what-if probe, 23 assumption register, 24 search by meaning, 25 rename references, 26 computed columns, 27 row provenance, 28 quality score, 29 clean-up recipes, 30 merge by key, 31 insight summary, 32 forecast bands, 33 variance explainer, 34 scheduled reports, 35 linked tables, 36 sensitive data, 37 diff versions, 38 impact preview, 39 accessibility check, 40 decision log |

Honest limits:
- **Permissions (19) are not security.** There is no server; they stop accidental edits in this app on this device. Anyone with browser tools or a backup file can bypass them.
- **No real multi-user.** Branches, libraries, recipes and decision logs are shared by exchanging files.
- **Live pivots (11)** rebuild in their own rectangle; they cannot spill like Excel dynamic arrays.
- **Scheduled reports (34)** only run while GSD is open; overdue ones rebuild shortly after you open it. They become Docs items.
- **Publish (14)** writes values only, for the columns you keep; the page is a static snapshot, and including sensitive columns is your choice.
- **Scripts (20)** run in a sandboxed iframe plus worker with no network, storage or page access and a 5 second limit. Writes are previewed first. The sandbox was exercised in headless Chrome under this app's CSP.
- Statistics (12) are implemented here and match SciPy to about 12 digits on the checked examples; normality is a Jarque-Bera screen, not Shapiro-Wilk, and no post-hoc or exact tests are included.
- Forecast bands (32) for smoothed methods are approximations.
- Cross-sheet references still do not exist in the formula engine; linked tables (35) are the substitute.
- XLSX export may carry the leading apostrophe of text cells.

### Ribbon for Docs, Sheets and Slides

Docs, Sheets and Slides now open with an Office-style ribbon under the title bar: a **File** menu and tabs of grouped controls, with Undo, Redo and a collapse arrow at the right (double-click a tab to collapse too; the choice and the last tab are remembered). The old formatting rows are hidden while the ribbon is shown; the title bar, Plus, Import and More buttons stay.

| Editor | Tabs | What the ribbon adds |
|---|---|---|
| **Docs** | Home, Insert, Layout, Review, View | Font and size lists, grow/shrink, bold, italic, underline, strikethrough, subscript, superscript, highlight and font colour palettes, change case, bullets, numbering, checklist, indents, four alignments, line and paragraph spacing, a styles gallery (Normal, three headings, Quote, Code), a table-size grid, page break, symbol picker, page width, margins, columns and zoom |
| **Sheets** | Home, Insert, Formulas, Data, View | Font, size and colours, underline, strikethrough, borders (including thick), wrap text, vertical alignment, indent, number formats (Number, Currency, Accounting, dates, time, Percentage, Scientific) with increase and decrease decimals, format painter, cell styles, format as table, AutoSum with Average, Count, Max and Min, a function library by category, and View options (gridlines, headings, formula bar, status bar, zoom). The Formulas and Data tabs also open the Sheets Power features |
| **Slides** | Home, Insert, Design, Transitions, Slide Show, Review, View | New slide with a layout list, layout, duplicate, delete, move, bold, italic, strikethrough, highlight, code, bullets, numbering, indent, per-slide alignment and text size, picture, table, link, quote, symbol, theme gallery, accent colours, background, transitions, present from the start or the current slide, hide slide, deck check, and thumbnail, editor-panel and slide-sorter views |

How it works: the ribbon is added by `js/apps/ribbon.js` on top of the existing editors. Where an editor already had the command, a ribbon button runs it (Sheets sort, fill, find and replace, charts; Docs links, images and tables; Slides layouts and export). New formatting is stored with the item: extra cell formats in the sheet's `fmt`, and slide alignment and text size on the slide.

Limits:

- **Export.** XLSX still carries only bold, italic, alignment, fill and the older number formats; the new font, colour, border, wrap and number formats show in GSD but are not exported. PPTX and PDF ignore slide alignment and text size (the on-screen view, present mode and HTML export use them). DOCX keeps what the Docs exporter already kept.
- **Docs.** Typing-position changes such as a new font size are applied as you type; line spacing and indents change whole paragraphs. Page width, margins, columns and zoom are view settings kept in this browser, not saved in the document.
- **Sheets.** There are no merged cells, and the clipboard buttons depend on the browser (Paste may ask you to press Ctrl+V instead). View settings are kept per browser, not per sheet.
- **Slides.** There are no free-form shapes or text boxes, so there are no shape or arrange tools. Layouts stay fixed.
- **Testing.** Tested only in headless Chrome against a stand-in for the three editors (91 checks), not in the real app. See `tests/ribbon.test.js`.

### Landing pages and a ribbon on all 200 apps

**Landing pages.** Clicking an app in the sidebar now opens that app's landing page (`#/landing/<app>`): its description, counts and insights, recent items, a New button and templates, and an Open app button that goes to the working screen. Clicking a section heading opens the section's landing page (`#/landing/~<Section>`) with every app in it as a card. The small arrow in a heading still opens and closes the section (so do the Left and Right arrow keys). `#/landing` is the home page that lists all sections. The File menu on the ribbon and the command palette lead back to these pages. Files: `js/apps/landing.js`.

**Guide on each landing page.** Every app's landing page also has a live preview, a full feature list and numbered how-to steps (`js/apps/landing-guide.js`). The preview is the app's own screen drawn small with your current data; it cannot be clicked, and can be hidden or refreshed. For the 187 record apps the feature list and steps are generated from the app's own definition: its fields and calculated fields, views, charts, templates, insights, quick actions, linked apps and the 100 shared Plus tools, plus the features every record app shares. The 13 core apps use written lists that follow this README, plus their Plus tools read from the app. There are no screenshot image files.

**Ribbon on every app.** All 200 apps (13 core and 187 record apps) get the ribbon from `js/apps/ribbon-all.js`, placed between the title bar and the app so it survives re-renders.

| Apps | Tabs | What it does |
|---|---|---|
| 187 record apps | File, Home, Edit, Data, Share, View | Search box, filter, tag, sort and group lists, view switcher, New and From template, bulk actions on ticked rows, open-item actions (pin, duplicate, save as template, delete), charts and insights, import, exports of the list and of one item, and the shared Plus tools sorted onto the tabs by what they do. The app's own bar is hidden while the ribbon is shown. |
| Core apps (Dashboard, Calendar, Tasks, Notes, Projects, Calculator, Tools, Contacts, Bookmarks, Files, and the Docs, Sheets and Slides lists) | File, Home, Plus tools, Share, View | Undo, Redo, search, landing page links, the app's own toolbar buttons repeated on Home, Plus tools by category, save and backup, print. The app's own toolbar stays visible. |
| An open document, sheet or deck | unchanged | Keeps the editor ribbon described above. |

Limits:

- **Proxies.** Ribbon buttons click the app's own controls and menu items, found by their labels. A label that differs from what the code expects does nothing, and the ribbon says "not available here". These label matches are the most likely thing to need a fix.
- **Core apps.** The Home tab copies whatever buttons the app's toolbar has when it is drawn (up to 18). That is a best guess and can miss or repeat controls.
- **Landing pages** are not ribbon pages. They have their own buttons.
- **Guide.** The live preview runs each app's own render into a small box. If an app's render depends on the full page, the preview shows a short message instead. The core-app lists are written by hand from the README and can drift from the code; the record-app lists follow the code.
- **Testing.** Tested only in headless Chrome against a stand-in with a few stub apps (49 checks), plus the earlier 91 for the editor ribbons, not in the real app. See `tests/landing-ribbon.test.js`, which is written for the real app and checks all 200 apps but has never run.

### Word-style tools in Docs (717 new)

Docs gains 717 tools in two files, searchable from the Plus button: font and character formatting, paragraph and spacing, lists and numbering, styles, page layout and view (A, 333 tools); inserts such as cover pages, callouts, equations and quick tables, SVG charts from tables, picture filters and shapes, table styles, formulas and sorting, table of contents, footnotes, captions, index, bibliography, mail merge and building blocks (B, 384 tools). Docs now has 917 Plus tools in total. Page layout, tracked changes and Word fields are covered by [Docs Pro](#docs-pro-word-features-in-docs).

### Docs Pro: Word features in Docs

Docs now has Word's main features, spread over twelve files (`js/apps/docs-pro-*.js`). All of them work offline: nothing is sent to a server and nothing is loaded from the network. Every feature is in the ribbon (new **Draw**, **References**, **Mailings** and **Developer** tabs, plus new groups on Home, Insert, Layout, Review and View), in the Plus menu and in the command palette.

| Area | What you get |
|---|---|
| **Review** | Track Changes (insertions, deletions, formatting) with All, Simple, No markup and Original views. Accept or reject one change, all changes, or one person's changes. Lock tracking with a password. Threaded comments with replies, @mentions and resolve. Compare two documents (GSD, Word, OpenDocument, HTML or text) word by word, and Combine several reviewers' copies. Co-authoring between browsers over WebRTC (peer to peer, no server) with remote cursors and paragraph locks. Review files carry a copy out for review and back for merging. |
| **Protection** | Password encryption (AES-GCM, PBKDF2). Restrict editing to read only, tracked changes, comments or forms, with editable exceptions. Mark as Final. Digital signatures (ECDSA P-256) and signature lines. |
| **Proofing** | Spelling with its own dictionary and a custom dictionary, grammar and style rules, thesaurus and definitions, AutoCorrect and AutoFormat as you type, and an accessibility checker. |
| **Speech and AI** | Read Aloud, Immersive Reader and dictation. Translation and the assistant (summarise, rewrite, proofread, ask) use the browser's built-in on-device models. |
| **Layout** | Print Layout with real pages as you type: widow and orphan control, headings kept with the next paragraph, and table rows moved whole. Sections with their own size, orientation and margins. Headers and footers with different first page, odd and even pages and link to previous. Footnotes at the bottom of their page. Page numbers and formats, watermarks, page colour and borders, and columns. Print with page ranges, booklet, several pages per sheet and manual duplex. Web Layout, Draft, Split and Side by side views. |
| **Objects** | Floating text boxes (linked so text flows between them), all seven wrapping styles, shapes, SmartArt, charts (editable data, or a live link to a Sheet range), icons, 3D models (OBJ, STL, GLB), screenshots, video and audio, embedded files, linked Sheet ranges, picture crop, background removal, compression and reset, and ink drawing with ink to shape. |
| **Equations** | LaTeX or plain-text equation editor with live preview and symbol palettes, numbered display equations, $…$ conversion, and handwriting input. Exported as Office Math to Word and MathML to OpenDocument. |
| **Fields and controls** | Word fields (PAGE, NUMPAGES, DATE, IF, =, SEQ, REF, PAGEREF, SET, ASK, FILLIN, DOCPROPERTY, nested fields, switches) with F9, Alt+F9 and Ctrl+F11. Content controls (text, rich text, check box, combo box, drop-down, date, picture, repeating section), legacy form fields, design mode, forms-only protection, and form data export and import. |
| **Macros and add-ins** | Recordable macros in a small, safe macro language, and add-ins (packages of macros and snippets) installed from a file. |
| **Mailings** | Mail merge into letters, e-mail, envelopes, labels and directories. Recipients come from Sheets, Excel, OpenDocument, CSV, Contacts, Outlook CSV, vCards or a typed list. Merge rules (IF, ASK, FILLIN, NEXT, NEXTIF, SKIPIF, SET, MERGEREC, MERGESEQ) and record-by-record preview. |
| **References** | Citations and a source manager in APA 7, MLA 9, Chicago (author-date and notes), Harvard, IEEE and Vancouver. A bibliography that updates itself. BibTeX, RIS and CSL-JSON import and export, with the Citations app as a source. Table of authorities, master documents with subdocuments, and table of contents. |
| **Typography** | OpenType features (ligatures, number forms, stylistic sets, kerning, small caps, spacing and position), and fonts embedded in the document from a font file or from your installed fonts. |
| **Files** | Word export (.docx) keeps styles, lists, tables, pictures, text boxes, sections, headers and footers, watermarks, footnotes, comments with replies, tracked changes, fields, equations, content controls, protection and embedded fonts. Word import brings all of that back, and old .doc files can be imported too. PDF export lays out the pages as they appear on screen and keeps every font and script (see below). Also exports OpenDocument (.odt) and XPS. |

**PDF with any font.** PDF is made from the laid-out pages, so text sits where it sits on screen.

- Fonts embedded in the document are built into the PDF as real fonts. With **Embed installed fonts** ticked, so are fonts installed on your computer, where the browser allows it.
- Any other font, and scripts that need shaping such as Arabic, Hebrew and Indic scripts, are drawn as sharp glyph images. The text can still be searched and copied.
- Emoji keep their colour.
- Links, bookmarks from headings, the watermark and the title and author are kept.

### Spreadsheet function library (450 functions)

Sheets now calculates 450 functions (it had about 70). The Excel function list has roughly 500 entries, so this covers everything that can run offline; the ones left out need the network, Excel itself or a spill area (see the known limits). The **fx** button on the Sheets toolbar opens **Insert function**: every function by category, a search box, the syntax of the one you pick, and Insert, which starts the formula in the current cell. **Function reference** in the Sheets menu lists all of them.

| Category | Count | Examples |
|---|---|---|
| Math & Trig | 86 | SUMPRODUCT, SUMIFS, COUNTIFS, AVERAGEIFS, MAXIFS, SUBTOTAL, AGGREGATE, MMULT, MINVERSE, ROMAN, BASE, CEILING.MATH, GCD, LCM, COMBIN |
| Statistical | 140 | STDEV.S, PERCENTILE.INC, QUARTILE.EXC, RANK.EQ, CORREL, SLOPE, LINEST, FORECAST, TREND, NORM.DIST, BINOM.DIST, POISSON.DIST, GAMMA.INV, CHISQ.DIST, CONFIDENCE.T |
| Text | 47 | TEXT (real format codes), TEXTJOIN, TEXTSPLIT, TEXTBEFORE, REGEXEXTRACT, SUBSTITUTE, SEARCH with wildcards, NUMBERVALUE, UNICODE |
| Date & Time | 25 | EDATE, EOMONTH, NETWORKDAYS.INTL, WORKDAY.INTL, DATEDIF, YEARFRAC, WEEKNUM, ISOWEEKNUM, DAYS360 |
| Logical, Information | 12, 22 | IFS, SWITCH, IFNA, XOR, CHOOSE, ISFORMULA, ERROR.TYPE, TYPE |
| Lookup & Reference | 31 | VLOOKUP, HLOOKUP, XLOOKUP, XMATCH, MATCH (all modes, wildcards), INDEX, OFFSET, INDIRECT, SORT, SORTBY, UNIQUE, FILTER, SEQUENCE, TAKE, DROP, VSTACK, HSTACK, TRANSPOSE |
| Financial | 30 | PMT, IPMT, PPMT, FV, PV, NPER, RATE, NPV, IRR, XNPV, XIRR, MIRR, CUMIPMT, DB, DDB, VDB, SLN, SYD, EFFECT |
| Engineering | 45 | CONVERT (about 200 units), BIN2DEC and the other base conversions, BITAND, DELTA, COMPLEX and the IM* complex-number functions |
| Database | 12 | DSUM, DAVERAGE, DCOUNT, DGET, DMAX, DSTDEV |

The engine also gained array constants (`{1,2;3,4}`), array arithmetic (`A1:A3*B1:B3` inside SUMPRODUCT, SUM and so on), whole-column and whole-row references (`A:A`, `1:1`, read up to row 5000), error literals (`#N/A`), omitted arguments (`IF(A1,,2)`), and wildcard criteria in the `*IF(S)` functions. The functions live in `js/core/formula-plus-a.js` to `-d.js` and register through `K.formula.FN`, `LAZY` and `META`.

### Twenty overlay improvements (sidebar, data care, automations, comfort)

Four files, loaded after `landing-guide.js`, change no base file: `nav-plus.js` (shared `K.gx` helpers plus sidebar), `care.js`, `flow.js`, `polish.js`.

1. **Sidebar pins** (right-click an app, or Customize sidebar) show under Favorites. 2. **Hide apps** you never use. 3. **Reorder sections.** 4. **Filter box** above the sidebar. 5. **Recent apps** group.
6. **Storage meter** in the sidebar with a warning at 80% (70% on the 5 MB fallback). 7. **Backup reminder** bar after 14 days (snoozable). 8. **Backup folder**: a dated file is written about once a day, newest 7 kept (Chromium-based browsers only). 9. **Move to another device** wizard, with a "check a backup file" comparison. 10. **Data health** page `#/health`. 11. **Error log** kept in this browser, with a copyable report. 12. **Self-check** draws every app, view and landing page off screen and lists failures.
13. **Automations** `#/flow`: when a record is created or changed, show a message, create a record elsewhere, or set a field. 14. **Recipes** to start from. 15. **Insights overview** `#/insights`, with pinning to Home. 16. **Quick capture**, Alt+Shift+N. 17. **Home** gets a Today list, pinned numbers and recently changed records.
18. **Accessibility pass**: skip link, labels on icon buttons, landmarks, visible focus, reduced motion. 19. **Touch and small screens**: larger targets, ribbon scrolls sideways. 20. **First-run tour** and "What's new in this build".

**Testing.** 39 checks in headless Chrome against a stand-in with a few stub apps, not in the real app. `tests/gx.test.js` is written for the real app and has never run. Unverified there: the `K.db.on` event shape that automations rely on, whether the new pages show in the launcher or sidebar, and the folder backup and storage estimate (browser features).

### Beyond Office: 45 features Excel, Word and PowerPoint do not have

A new ribbon tab in each editor (Beyond Excel, Beyond Word, Beyond PowerPoint) and a palette command for each (`Sheets: …`, `Docs: …`, `Slides: …`). Files: `js/apps/beyond-sheets.js`, `beyond-docs.js`, `beyond-slides.js` (load after `ribbon-all.js`). They edit the open item through `K.db`, and every change can be undone.

- **Sheets:** data profile; explain a formula in plain words; formula audit (errors, hard-coded numbers, loose lookups); one-click clean (spaces, hidden characters, numbers stored as text); normalise mixed dates to YYYY-MM-DD; fill blanks down; highlight duplicate rows; find outliers; random 10% sample; explode a list in a cell into rows; rank column; text sparklines; mask emails, card, ID and phone numbers; copy as Markdown, JSON or SQL; snapshot and compare (with restore). Rank and sparklines write to the column on the right and refuse if it is not empty.
- **Docs:** readability (Flesch ease and grade); highlight passive phrases and filler words; long sentences; repeated and doubled words; reading and speaking time; clean pasted text; smart typography; link address check; acronym glossary; action items; heading case; consistency check (US/UK spelling, number and date styles, hyphenation, capitals); redact personal data; TL;DR from your own sentences; focus mode. Highlights are real marks in the document until you press Clear marks.
- **Slides:** deck audit; pacing planner (minutes per slide); speaker script; auto agenda; split crowded slides; notes starters; closing takeaways slides; appendix to the end; contrast check; add slides from an outline; find and replace across titles, bullets and notes; snapshot and compare (with restore); copy as handout; title case fixer; jargon finder.

**Parity with Microsoft Office.** This build does not claim every Excel, Word or PowerPoint feature. The base editors were not available to compare line by line, so a feature-by-feature gap list still has to be made from `docs.js`, `sheets.js` and `slides.js`.

**Testing.** 75 checks in headless Chrome against a stand-in editor page, not in the real app. `tests/beyond.test.js` is written for the real app and has never run. Spelling, passive-voice, readability and summary logic are simple English rules, not language models.

### 600 Docs, 600 Sheets and 100 Slides templates

`js/apps/templates-core.js` (gallery and creation), `templates-docs.js`, `templates-sheets.js`, `templates-dsl.js` (shared spec helpers), `templates-sheets-2a..2e.js` and `templates-docs-2a..2d.js` (500 more of each, written as short specs), and `templates-slides.js` (load after `beyond-slides.js`). The extra Docs cover letters, meetings, business, reports, projects, HR, policies, legal, education, personal, health, events, marketing and checklists. The extra Sheets cover finance, business, projects, HR, operations, marketing, education, home, health, events, technology, science and analysis. Open the gallery from **File > New from template** in Docs, Sheets or Slides, from the **Beyond** tab (Templates group), or from the palette ("Docs: New from template", "Sheets: New from template", "Slides: New from template"). It has search, a category filter and a preview; **Use this template** creates a new document, spreadsheet or presentation and opens it. The Slides preview shows each slide's title and first lines.

- **Docs (100):** letters (10), meetings (8), business (12), reports (10), projects (10), HR (12), agreements (8), education (10), personal (12), marketing (8). Placeholders are in [square brackets]. The agreements are general starting points, not legal advice.
- **Sheets (100):** finance (16), sales (15), projects (10), HR (10), operations (10), marketing (6), education (8), personal (13), tech (6), analysis (6). Each has a styled header, number formats, banded rows, working formulas, sample rows, blank formatted rows, and a totals row or side calculations where they help. Formulas on blank rows stay empty until you type inputs.

- **Slides (100):** business (13), sales and marketing (11), startup and investor (8), projects (11), teams and HR (8), education (13), training and workshops (8), product and tech (8), personal and events (12), community and nonprofit (8). Each is a full deck of 4 to 12 slides with a theme (light, dark, accent or paper), an accent colour, a mix of title, content, two-column, section, quote and statement slides, prompts in square brackets and speaker notes. Examples: company overview, quarterly review, seed pitch deck, sales kickoff, project kickoff, sprint retrospective, lesson, thesis defense, safety training, release notes, wedding slideshow, fundraising appeal.

**Testing.** 51 checks in headless Chrome against a stand-in page (25 for Docs and Sheets, 26 for Slides), plus evaluation of every formula in all 100 sheet templates with the real formula engine (no error values). Not run in the real app. `tests/templates.test.js` is written for the real app and has never run. Unverified there: that `K.db.create` accepts the fields these templates provide (including the deck fields for Slides, saved in the `decks` collection and opened at `#/slides/<id>`), how each style looks in the real grid, and how the themes and layouts look in the real slide editor.

### 500 more calculator tools

`js/apps/calc500-core.js` (engine and panel), `calc500-a.js`, `calc500-b.js`, `calc500-c.js` (the tools). A searchable panel appears under the Calculator tab, below the keys and History. Pick a tool, change the starting values if you like, and press **Calculate** (or Enter). **Use in calculator** puts a numeric result in the expression field, **Add to history** records it in History, **Copy** copies the answer, and the star saves a favorite. The palette has "Calculator: open the extra tools". Favorites and the 25 most recent tools are kept in your data. No tool uses `eval` or `new Function`; each one is an ordinary function, so the strict content security policy is not a problem.

Every tool has starting values, so it works the moment you open it. Bad input gives a plain message ("Enter a number for Radius") and never a blank result. Lists accept commas, spaces or new lines.

| Category | Tools | Examples |
| --- | --- | --- |
| Constants | 60 | Speed of light, Planck, Boltzmann, Avogadro, G, Earth and Sun data, golden ratio, Euler's number, Planck units |
| Maths | 75 | Nth root, logarithms to any base, rounding to figures, fractions and ratios, quadratic and 2-equation solvers, determinants, complex numbers, sequences, polynomials (value, derivative, integral), vectors, hyperbolic and inverse trig |
| Numbers | 46 | Primes, factors and divisors, totient, GCD and LCM of lists, Fibonacci, Catalan, Bell, Stirling, partitions, nCr and nPr in several forms, Collatz, modular exponent and inverse, Bezout, Chinese remainder, Pascal's triangle, Josephus, base conversion |
| Statistics | 53 | Mean, median, mode, spread, quartiles and fences, z-scores, skewness, kurtosis, regression and correlation, normal, binomial, Poisson, geometric, hypergeometric and exponential distributions, confidence intervals, sample size, chi-square, Bayes, dice, birthday paradox |
| Geometry | 53 | Circle, sector, segment, ellipse, polygons, triangles from sides, angles or points, the five regular solids, cone frustum, torus, capsule, circle through three points, great-circle distance, partly filled tank, slope and grade |
| Physics | 51 | Motion, projectiles, forces, energy, circular motion, orbits and escape velocity, pressure, gases, heat, circuits, waves, Doppler, lenses, Snell's law, photons, relativity, pendulum and spring, torque, stopping distance |
| Science | 22 | Molar mass from any formula (with brackets), moles, molarity, dilution, pH, buffers, decay, Beer-Lambert, osmotic pressure, gas density, electrolysis |
| Finance | 40 | Simple, compound and continuous interest, effective rate, savings and annuities, loans and extra payments, time to a goal, retirement nest egg, inflation, CAGR, ROI, break-even, margins, discounts, tax, tips, NPV, IRR, depreciation, bonds, position size |
| Dates | 26 | Weekday, week number, add days, months or working days, gaps in years, months and days, Nth weekday of a month, Easter, Julian day, Unix time, time arithmetic, pace and finish times |
| Code | 28 | Binary, hex and two's complement, bitwise operations, subnets and masks, colour conversion and contrast, Base64, percent-encoding, text statistics, Luhn and ISBN checks, float breakdown, download time, password entropy, dice |
| Everyday | 30 | BMI, calorie needs, heart-rate zones, body-fat estimate, due date, sleep cycles, trip fuel cost, paint, tiles, concrete, gravel, stairs, roof pitch, recipe scaling, unit prices, battery life, screen density, wind chill, heat index, dew point |
| Convert | 16 | Torque, power, force, density, illuminance, radiation dose, typography, data rate, cooking volume and weight, tire and weather pressure, oven temperature, shoe size, degrees-minutes-seconds, Beaufort |

The health, finance and legal-style tools are general estimates, not medical, financial or legal advice. The shoe-size and body-fat tools are rough guides.

**Testing.** 202 checks in plain Node (`tests/calc500.test.js`): the registry (500 unique tools, 12 categories, no `eval`), every tool run with its starting values for a clean result, input errors, and about 170 known answers (for example 52 choose 5 = 2,598,960, Easter 2027 = 28 March, a 250,000 loan at 6.5% for 30 years = 1,580.17 a month, the molar mass of Ca(OH)2 = 74.092). 41 more checks in headless Chrome against a stand-in calculator page for the panel (search, filters, Calculate, Use in calculator, History, favorites, recent, text escaping, no duplicate panel after re-renders, no horizontal overflow at 380 px). Not run in the real app. `tests/calc500-app.test.js` is written for the real app and has never run. Unverified there: how the panel looks beside the real keys and History card, that `K.db.setSetting('calc500', ...)` and the History entry fit the real settings, and that the panel survives the real calculator's re-renders. Two tools use randomness (Roll dice) or today's date (Days until a date), so their results change. "500" counts distinct named tools, each with its own inputs; several give more than one answer.

### GSD 4.1: 10 improvements to every app

Version 4.1 adds 10 improvements to each of the 113 apps that existed at the time. Everything still runs offline with no network access. The 87 apps added later share the engine improvements (group by, saved views, templates, bulk edit, inline editing and keyboard navigation) and come with their own templates, insights and quick actions.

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

#### The first 100 record apps

Each of the first 100 record apps gets six shared improvements and four of its own. The six shared improvements are part of the engine, so the 87 apps added later have them too.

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

### GSD 4.2: template fixes, page tools for every app, and a new look

**Fixed: templates could not be opened or scrolled.** Clicking Docs, Sheets or Slides in the sidebar opens the app's landing page. That page shows a scaled, non-clickable preview of the app, and the template gallery was being drawn inside it, so 600 templates appeared that could not be clicked or scrolled. The gallery is now left out of previews, and the landing pages of Docs, Sheets and Slides have a real gallery of their own. Three more problems are fixed on the app pages:

- In the Thumbnails view, a wide *Preview* button covered the top of each small picture, so many clicks opened a preview instead of the template. *Preview* is now a small eye icon in the corner, and a click anywhere else starts the template.
- Every autosave redrew the page, which sent the gallery back to the top and cleared the search. The gallery now keeps its search, category, sort and scroll position.
- The gallery scrolls inside a taller area (up to 68% of the window) that holds the wheel and touch scrolling until it reaches the end.

**Also fixed:** the Flow automations registered their listener the wrong way (`K.db.on('change', fn)`). This logged *fn is not a function* on every save, and the automation rules never ran. Both problems are fixed.

**Template gallery additions (Docs, Sheets and Slides):**

- **Favorites.** Click ☆ on a template to keep it in a *Favorites* category.
- **Recently used.** The last 12 templates you used get a category of their own.
- **Sort.** Gallery order, A to Z or Z to A.
- **Keyboard.** Press Down in the search box, use the arrow keys to move between templates, and press Enter to open one. With a single match, Enter opens it straight away.
- **Surprise me** previews a random template from the current filter.
- The category list shows how many templates each category has.

**Eight page tools in all 200 apps** (`js/apps/everywhere.js`). They hook the shell, so every app gets them, including apps added later. You find them in the **Page** menu (the sliders button in the top bar) and in the command palette.

| Tool | Keys | What it does |
|---|---|---|
| Scroll memory | | Each page (app, item or landing page) goes back to where you left it. |
| Back to top | | A button appears once you scroll down a long page. |
| Reading progress | | A thin bar under the top bar shows how far down the page you are. |
| Focus mode | `Ctrl/⌘ Shift F` | Hides the sidebar, the app ribbon, banners and side lists. The top bar fades until you point at it. |
| Text size for each app | `Alt =`, `Alt −`, `Alt 0` | Sets the text size of one app from 80% to 150% without changing the other apps. |
| Recent pages | `Alt R` | Jump back to any of the last 30 pages you opened, in any app. Type to filter, use the arrow keys and press Enter. |
| Copy link to this page | | Copies a link that opens the same app and item. |
| Print this page | | Prints without the sidebar, ribbon, buttons or gallery. |

**New look** (`css/refresh.css`, loaded last). The look now has rounded corners, layered surfaces with soft shadows, and an indigo accent tuned separately for light and dark. The sidebar uses pill-shaped items, and the top bar is translucent with a rounded search box. The ribbon tabs and buttons are cleaner. Dialogs and menus have a blurred backdrop, inputs show clear focus rings, cards lift when you hover over them, and scrollbars are thinner. Spreadsheet cells, slides and previews stay square.

- **Preferences → Appearance → Corner style → Square (classic)** brings back the square corners.
- Workspaces that still use the old default blue (`#2f5bea`) switch to the new theme accent. Any other accent you chose is kept, and in dark mode primary buttons darken it so white text stays readable.

**Testing.** `tests/v42.test.js` has 59 checks. It clicks and scrolls the gallery on both the landing page and the app page of Docs, Sheets and Slides, simulates an autosave, and tests keyboard opening, favorites and each of the eight page tools. It also opens all 200 apps and checks for page errors.

### Connected data and workspaces

- Any item can be linked to any other. Related items appear automatically: project tasks, `[[wiki links]]`, backlinks, the item's folder, and reference fields (for example, an expense's project or a deal's contact) in both directions.
- Deleting an item also removes its links, and undo restores both.
- Workspaces (sidebar switcher, or **Settings → Workspaces**) are named layouts over the same data. Each has its own apps, dashboard widgets and accent color.

## 6. Project structure

```
index.html            launch file (shell markup, script includes, CSP)
css/app.css           all styles: themes, preferences, responsive breakpoints
css/refresh.css       the 5.0 look (tokens, corners, borders), linked at the end of <body> so it loads last
js/core/util.js       helpers, HTML sanitizer, CSV parser, date formatting
js/core/icons.js      inline SVG icons
js/core/markdown.js   safe Markdown ⇄ HTML
js/core/store.js      data layer: collections, undo/redo, autosave, IndexedDB/localStorage,
                      repair, backup/restore, snapshots, cross-tab sync, Keystone migration
js/core/prefs.js      the 125-setting preference registry and how it is applied
js/core/ui.js         modal, forms, menus, toasts, pickers, links panel
js/core/shell.js      app registry, router, sidebar, workspaces, palette, shortcuts
js/core/formula.js    spreadsheet engine and safe calculator (no eval); extension points FN, LAZY, META, H
js/core/formula-plus-a.js  math, statistics and distributions (loads after formula.js)
js/core/formula-plus-b.js  dates, text (real TEXT formats), logical and information functions
js/core/formula-plus-c.js  lookup, dynamic-array and database functions
js/core/formula-plus-d.js  financial and engineering functions, and the syntax table for the older functions
js/core/export.js     DOCX / XLSX / PPTX writers (Office Open XML + built-in zip) and PDF writer
js/core/engine.js     app engine behind the 187 record apps: collections, typed fields,
                      views, filters, totals, import/export, commands and relations,
                      plus the 4.1 group-by, saved views, templates, bulk and inline editing
js/core/engine-plus.js  the first 50 shared Plus tools; wraps K.rec.define, so it loads right after engine.js
js/core/engine-plus2.js  50 more shared Plus tools (Dates, Numbers, Fields, Reports, Tidy)
js/apps/core-plus.js  the 50 Plus tools for the core apps (loads after all apps, before main.js)
js/apps/misc-plus.js  the 150 Plus tools for the Calculator, Tools and Dashboard (loads after core-plus.js)
js/apps/everywhere.js the 4.2 page tools for every app (loads after views-templates.js, before splash.js)
js/apps/editor-plus.js  the shared frame for the editor Plus tools (button, menus, helpers)
js/core/import.js     the file importer (K.imp): Word, Excel, PowerPoint, OpenDocument, RTF, HTML, Markdown, CSV and text (loads after export.js)
js/apps/docs-plus.js, sheets-plus.js, slides-plus.js, notes-plus.js  the first 100 Plus tools for each editor (load after editor-plus.js)
js/apps/docs-plus2.js, sheets-plus2.js, slides-plus2.js, notes-plus2.js  100 more Plus tools for each editor, each with an Import group (load after the first batch)
js/apps/docs-word-a.js, docs-word-b.js  717 Word-style tools for Docs (font, paragraph, lists, styles, page layout, view; inserts, pictures, tables, references, mail merge)
js/apps/docs-pro-core.js     Docs Pro shared helpers: task pane, status bar, ribbon and Plus registration
js/apps/docs-pro-review.js   Track Changes and threaded comments
js/apps/docs-pro-review2.js  Compare, Combine, co-authoring, review files, encryption, restrict editing, signatures
js/apps/docs-pro-proof.js    spelling, grammar, thesaurus, AutoCorrect, accessibility, translation, speech, on-device AI
js/apps/docs-pro-layout.js   pagination, sections, headers and footers, print and booklet, views
js/apps/docs-pro-objects.js  text boxes, wrapping, shapes, SmartArt, charts, pictures, 3D, media, ink
js/apps/docs-pro-math.js     equation editor, OMML and MathML output
js/apps/docs-pro-fields.js   fields, content controls and forms, macros, add-ins
js/apps/docs-pro-mail.js     mail merge, envelopes, labels
js/apps/docs-pro-refs.js     citations, bibliography, table of authorities, master documents, OpenType, embedded fonts
js/apps/docs-pro-docx.js     .docx writer and reader, .doc reader
js/apps/docs-pro-pdf.js      PDF (any font), XPS and ODT export
js/apps/docs-pro-ribbon.js   References, Mailings, Draw and Developer tabs and the other Docs Pro ribbon groups
js/apps/power-core.js, power-formula.js, power-data.js, power-analysis.js, power-out.js  Sheets Power (40 features)
js/apps/ribbon.js     Office-style ribbon for Docs, Sheets and Slides (loads after power-out.js)
js/apps/landing.js    Landing pages for every app and section; sidebar links (loads after ribbon.js)
js/apps/landing-guide.js  Preview, feature list and how-to on each app's landing page (loads after landing.js)
js/apps/ribbon-all.js  Ribbon for all 200 apps (loads after landing.js)
js/apps/nav-plus.js    K.gx helpers and sidebar pins, hide, order, filter, recents (loads after landing-guide.js)
js/apps/care.js        Storage meter, backup reminder and folder, move wizard, data health, error log, self-check
js/apps/flow.js        Automations, insights overview, quick capture, Home strip
js/apps/polish.js      Accessibility, touch comfort, first-run tour
js/apps/beyond-sheets.js / beyond-docs.js / beyond-slides.js  15 extra features each in a Beyond tab (loads after ribbon-all.js)
js/apps/templates-core.js / templates-docs.js / templates-sheets.js / templates-dsl.js / templates-sheets-2a..2e.js / templates-docs-2a..2d.js / templates-slides.js  Template gallery with 600 Docs, 600 Sheets and 100 Slides templates
js/apps/calc500-core.js / calc500-a.js / calc500-b.js / calc500-c.js  500 more calculator tools in a searchable panel under the Calculator
js/apps/pivot-plus-a.js .. pivot-plus-d.js  pivot extensions: aggregations, show-as modes, grouping, derived fields, record filters, data steps, post-processing, styles, colour rules, charts, export and a searchable tool catalogue (PT+ button)
js/apps/function-browser.js  Insert function browser (fx button) for Sheets
js/apps/pivot.js       pivot tables for Sheets (K.pivot): engine, builder, refresh, drill-down (loads after the Plus files)
js/apps/*.js          one file per core app (tools.js holds the 104 tools)
js/apps/suite-*.js    the first 100 record apps: work, knowledge, money, life (v3);
                      business and teams (suite-business.js); studio, study,
                      lifestyle and admin (suite-more.js) (v4)
js/apps/suite-v6a.js  87 more record apps, part 1 (26 apps): work, business, teams;
                      also exposes the shared app kit as K.rec.kit
js/apps/suite-v6b.js  part 2 (32 apps): knowledge, studio, money, admin
js/apps/suite-v6c.js  part 3 (29 apps): life, lifestyle, health, home
js/apps/upgrades-rec.js  4.1 templates, insights, fields and actions for the first 100 record apps
js/apps/launcher.js   All apps page
js/main.js            boot and sample content
tests/*.test.js       automated QA suites
```

## 7. Quality assurance

Fourteen automated suites run in headless Chrome against the `file://` build. The first five passed for version 4.1 before the 87 new apps were added. The last eight (`apps87`, `plus50`, `coreplus`, `miscplus`, `editorplus`, `import`, `pivot` and `formulas`) have not been run in a real browser yet.

**Docs Pro suites** (`tests/docs-pro/`, run one with `node tests/docs-pro/<name>.test.js`). All 12 pass in headless Chrome: review 31, proof 26, layout 19, objects 20, math 11, fields 24, mail 14, refs 22, docx 19, doc 5, pdf 10, ribbon 8, a total of 209 checks. The file checks also use outside tools:

- Word files are opened with python-docx and LibreOffice.
- PDFs are checked with qpdf and poppler (text extraction in Greek, Cyrillic, Chinese, Arabic and Hebrew, and font embedding).
- ODT files are opened with LibreOffice.

| Pass | Suite | Result |
|---|---|---|
| Functionality | `tests/functionality.test.js` | 62/62 checks across every app, the palette, shortcuts, workspaces, undo/redo and persistence after reload (result from before the 87 new apps) |
| Responsiveness | `tests/responsiveness.test.js` | 53 views (including All apps and 28 of the record apps) on phone, tablet and laptop: no unintended horizontal overflow and no console errors (result from before the 87 new apps) |
| Data integrity | `tests/integrity.test.js` | 37/37 checks: autosave, backup and restore round trip, merge rules, rejecting bad backups, repair, cascades with undo, XSS sanitizing, tab sync, 3,000-task scale test (result from before the 87 new apps) |
| Upgrades (4.1) | `tests/upgrades.test.js` | 39/39 checks of the 4.1 improvements: insights, group-by, saved views, bulk tag, inline edit and templates in a record app; the six new dashboard widgets, collapse, layouts and daily brief; calendar free slots, year view, overlap markers, tag filter and booked hours; docs table of contents, word goal, versions and statistics; sheets AutoSum, conditional formatting, split text, duplicates and notes; slides quote layout, hidden slides, overview grid and laser; tools presets, history and input links; the calculator's Everyday tab (result from before the 87 new apps) |
| Features | `tests/features.test.js` | 54 checks, updated for 200 apps. Covers Keystone migration, Save all, Load saved, Clear sample, every tool, preferences and exports. For the 50 apps of the first round it checks: every view of every app rendering; sidebar groups; typed fields and live totals; board drag with undo; two-way relations; CSV import; Excel, PDF, CSV and Word export; timer; habit check-in; flashcard scheduling; form responses; vault encryption (no plain text stored, wrong password rejected); whiteboard drawing; mind-map keyboard editing; backup coverage; and repair. For the GSD 4 apps it checks: the upgrade path (new apps added once, removed apps respected, now covering all 137 newer apps); quote to invoice conversion; splitter balances and settle-up; decision matrix re-ranking; song transposition; GPA; org chart; family tree; baby log quick logging; warranty expiry dates; and backup coverage. It was passing at 54/54 before the count checks were raised to 200 apps. |
| GSD 5 apps | `tests/apps87.test.js` | 18 checks for the 87 new apps: counts and groups (87 new, 200 in all); every view of every new app rendering; sample data, 174 templates, quick actions, insights and calculated fields; the calculated fields (lead score, sleep hours, loan payment, order total, lab flag, renewal date, pace, margin, net pay, retirement, pantry, ICE, card utilisation); creating an order with line items; global search; Next stage on a board; room double-booking; exports; backup and repair coverage; the upgrade path; the All apps launcher; and phone layout |
| Plus tools | `tests/plus50.test.js` | 9 checks: 100 tools in 10 groups; the Plus button in all 187 record apps; the menu; every tool running without errors; archive; find and replace, title case and clean-up; view options and column choice; analysis reports; phone layout |
| Core Plus | `tests/coreplus.test.js` | 8 checks: 50 tools in 5 groups; the Plus button in the 10 core apps and not elsewhere; the menu; every tool in every one of the 10 apps; trim, replace, capitalise and tag; reading fields from data; phone layout |
| Misc Plus | `tests/miscplus.test.js` | 13 checks: 50 tools each for the Calculator, Tools and Dashboard; the Plus button in those apps only; the menus; every one of the 150 tools runs and shows no undefined or NaN; calculator maths (factors, loan, Roman numerals, sine); history tools; tools favorites; dashboard widgets and focus; phone layout |
| Editor Plus | `tests/editorplus.test.js` | 12 checks: 200 tools each in Docs, Sheets, Slides and Notes (800); the Plus button in the four editors only; the menus (18 groups, 19 in Notes); every tool running on a sample item without errors; no undefined or NaN in any report. Before this suite was written, all 800 tools were also run in headless Chrome against a stand-in for the app with a real page, which found and fixed several bugs. The suite itself has not been run against the real app. |
| Import | `tests/import.test.js` (fixtures built by `tests/import-fixtures.js`) | 13 checks: the importer is loaded; tiny Word, Excel, PowerPoint, CSV and Markdown files import with headings, bold, tables, formulas and bullets intact; cross-format imports (Word into Notes and Slides); old .doc files give a clear message; Import creates one item in each editor; the Import button shows in all four editors. The importer itself was also tested in headless Chrome against files made by python-docx, openpyxl, python-pptx and LibreOffice. The suite has not been run against the real app. |
| Pivot | `tests/pivot.test.js` | 29 checks: the engine (totals, cross-tabs, subtotals, date and number grouping, calculated fields, filters, top N, percent of total, compact layout, missing fields); the toolbar button and menu; the builder and its preview; creating on a new sheet and in place; refresh after the source changes; drill-down; overlap protection; deleting. Passed only against a stub page (see below), not the real app. |
| Pivot Plus | `tests/pivotplus.test.js` | Engine checks and a run of every catalogue tool. Run only against a stub K: about 100 unit checks (7 of my stub expectations were still wrong when I stopped, not engine faults) and all 1,024 tools ran without error. Not run in the real app. |
| Sheets Power | `tests/power.test.js` | Written for the real app but never run there. The logic was run against a stub K in Node (watcher, rules, statistics vs SciPy, forecasts, publish, diff, reports) and the sandbox in headless Chrome. |
| Ribbon | `tests/ribbon.test.js` | Written for the real app but never run there. The ribbon code passed 91 checks in headless Chrome against a stand-in for the Docs, Sheets and Slides editors (formatting, palettes, borders, number formats, layouts, themes, menus, re-render). |
| Templates | `tests/templates.test.js` | Written for the real app but never run there. 51 stub checks passed and all 100 sheet templates evaluate with no formula errors. |
| Calculator 500 | `tests/calc500.test.js`, `tests/calc500-app.test.js` | The Node file runs anywhere (202 checks, passed). The app file is written for the real app and has never run there; 41 stub checks passed in headless Chrome. |
| Beyond Office tabs | `tests/beyond.test.js` | Written for the real app but never run there. 75 stub checks passed in headless Chrome. |
| Sidebar, care, automations, comfort | `tests/gx.test.js` | Written for the real app but never run there. 39 stub checks passed in headless Chrome. |
| Landing and all-app ribbon | `tests/landing-ribbon.test.js` | Written for the real app but never run there. The code passed 49 checks in headless Chrome against a stand-in with a few stub apps (sidebar links, section pages, ribbon mounting, proxies, file menu). |
| Docs Word tools | `tests/docsword.test.js` | Runs all 717 new tools on a sample document and checks for errors. Passed only against a stub page; not run in the real app. |
| Formulas | `tests/formulas.test.js` | 17 checks, 302 of them formula spot checks (values taken from Excel documentation or worked by hand) across every category, plus old formulas, errors in ranges, arrays, whole-column references, and the Insert function browser. `tests/formulas-cases.json` holds the cases. Passed only against a stub page, not the real app. |

The exported files were also checked separately, before the 87 new apps were added:

- 49 files exported from the core apps and 13 of the record apps were opened with python-docx, openpyxl, python-pptx and pypdf.
- All 24 Office files converted cleanly in LibreOffice.
- A smoke pass opened every view of the first 100 record apps and an item in each, with no console errors.

The 87 new apps were written and checked offline: all three files pass a syntax check, and a stub of the engine confirmed 87 unique app keys, valid icons, valid field types and well-formed templates, insights, charts and quick actions. They have not yet been run in a real browser, so run `tests/apps87.test.js` and `tests/features.test.js` before you release. If an app key collided with an existing one, the page would report a "Duplicate app key" error when it loads.

Also for 4.1, every quick action and menu action added to the first 100 record apps was run once (all ran without errors), each app's 2 built-in templates were used to create an item (200 items, no errors), and the new core screens were checked on a phone and a laptop for overflow.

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
node tests/apps87.test.js
node tests/plus50.test.js
node tests/coreplus.test.js
node tests/miscplus.test.js
node tests/editorplus.test.js
node tests/import.test.js
node tests/pivot.test.js
```

## 8. Upgrading from Keystone

Open GSD in the same browser you used for Keystone. On the first launch, GSD copies your Keystone data into its own storage: every item, setting, workspace and uploaded file. A toast confirms the copy. The Tools app and all 187 record apps are added to your existing workspaces.

The old Keystone storage is left untouched as a safety net. Keystone backup files (`keystone-backup-*.json`) can be loaded with **Load saved**.

## 9. Known limits

- **One device.** Data stays in one browser profile on one device. To move it, use **Save all**, then **Load saved → Merge** on the other device.
- **Undo history.** Undo covers the current session. Snapshots and backups cover longer periods.
- **Docs.** Docs uses the browser's rich-text editing, so markup can differ slightly between browsers. What Docs Pro cannot do offline, or does only in part:
  - **Online features.** There are no Office Store add-ins, online pictures, cloud co-authoring or sending e-mail. Co-authoring is peer to peer: the two people swap a connection code. E-mail merge writes .eml files for your mail program to send.
  - **AI, translation and dictation.** These need the browser's built-in on-device models (recent Chrome). Where they are missing, the features say so and send nothing anywhere, except dictation: if a browser offers only online speech recognition, Docs asks before using it, because the browser sends the audio, not GSD.
  - **Macros.** Macros use GSD's own safe macro language, not VBA. VBA in .docm files is not run.
  - **Ink.** Ink equations use simple handwriting recognition for common symbols.
  - **Layout.** Page layout is close to Word, not identical. Multi-column sections are not paginated column by column, table header rows do not repeat on each page, and a section's own page width applies to its pages but not to the editing view.
  - **Imports.** Old .doc files import text, paragraphs and tables only. Pictures and formatting in them are lost: save as .docx in Word for a full import.
  - **Exports.** XPS pages are page images. ODT drops tracked deletions (insertions are kept as normal text). In PDF, fonts that are neither embedded in the document nor readable from your computer become glyph images, which print sharply but are larger.
- **Formulas.** Array-returning functions (SORT, FILTER, UNIQUE, SEQUENCE and so on) do not spill into neighbouring cells: a cell shows the first value, and the full array works inside another function (`SUM(FILTER(...))`, `INDEX(SORT(...),2)`). LET, LAMBDA, MAP, REDUCE, and the web, cube, image and stock functions are not implemented. LINEST returns the slope and intercept row only. Results were checked against published Excel values, but only in a test harness; edge cases may differ from Excel. Distribution functions are accurate to about 1e-9 to 1e-12, not bit-identical to Excel. The Sheets importer still says about 70 functions in its help text.
- **Pivot tables.** A pivot is a snapshot of values, not a live formula range: it updates on Refresh, on Edit, or when the sheet is opened and the source changed (if that option is on). It is not exported to Excel as a native pivot table, only as the values it shows. Numbers and dates are read from the cells as the sheet shows them (dates must be YYYY-MM-DD or M/D/YYYY text). Pivots do not group on custom ranges of dates, and there are no pivot charts (select the pivot and use the Chart button).
- **Sheets.** Each spreadsheet is one grid: no multiple tabs or merged cells, and highlight rules take one condition each. Importing a workbook with several sheets creates several spreadsheets, and merged cells are unmerged.
- **Slides.** Slides use fixed layouts rather than free-form positioning.
- **Calendar.** Editing a recurring event changes the whole series. Single occurrences can be deleted.
- **Audio tools.** The tone generator and metronome need a click before they can play sound (a browser rule).
- **Record apps.** The 187 record apps share one engine, so they are structured record apps with specialized views, not separate programs. Whiteboard shapes cannot be resized after drawing, only moved, recolored or deleted. The Expense Splitter matches payers by name, so names must match the group's member list. The meditation bell needs a click first (a browser audio rule), which the Start button provides. The Password Vault cannot recover secrets if you forget the master password. The Cycle Tracker, Lab Results, Symptom Tracker and Therapy Notes keep personal records on this device only, and they are not medical advice.
- **Storage size.** Storage depends on the browser's quota. The localStorage fallback holds about 5 MB.

---

## Right-click menus, view types and the template gallery

**Right-click menus** (`js/apps/context-menus.js`). Right-click almost anywhere for a menu that fits what is under the pointer. The menus are built from the app registries, so every app has one, including apps added later.

- **An item** (a row, card or link to an item, in any app and any view): Open, Open in a new tab, Rename, Pin, Archive, quick-set choices for the item's select fields, Open link / Write email / Call for its URL, email and phone fields, Mark done and Due date (Tasks), Copy to tomorrow (Calendar), Add and remove tags, Copy (name, link, text, JSON), Download as JSON, Duplicate, Select, Delete, and the app's Plus tools.
- **Empty space in an app**: New item, Select all, View options, the app's Plus tools, its overview page, Pin to Favorites, Undo and Redo, Search, Go to, Switch theme, Reset browser settings.
- **Table headers and cells** (Sort, Hide column, Show all columns, Copy cell, Copy table, Download CSV), **charts** (SVG and PNG download), **links**, **Docs and Notes text** (Cut, Copy, Paste, Bold, Italic, the editor's Plus tools), **the ribbon**, **the top bar** (New, Undo, theme, save status, search) and **the sidebar** (sections, pinned apps, data buttons).
- Hold **Shift** for the browser's own menu. Text boxes keep the browser's menu. Turn the menus off or on with the palette commands *Right-click menus: turn off / on*; **Reset browser settings** turns them back on.
- Other files can add entries with `K.ctxMenu.add('tasks', (col, item, target) => [ { label, icon, run } ])`.

**Ten view types** (`js/apps/views-templates.js`). List, Compact list, Details table, Cards, Gallery, Thumbnails, Carousel, Board, Timeline and A to Z. A **View** button (eye icon) in the top bar offers them in every app with a collection: the 187 record apps plus Docs, Sheets, Slides, Calendar, Tasks, Notes, Projects, Contacts, Bookmarks and Files. The choice is remembered for each app, and *Original view* goes back. Each item in every view is a real link, so the right-click menu works there too. The palette command is *View as…*.

**Template gallery on the default page and the landing page of Docs, Sheets and Slides.** Every template appears as a picture, with a blank card first. The gallery has search, a category filter (including Favorites and Recently used), sorting, the same ten views (Thumbnails by default), a small *Preview* eye icon and a ☆ for favorites. One click starts a template. Pictures are drawn as they scroll into view. On the app page, *Hide* collapses the gallery and remembers that choice; *Open gallery* opens the full dialog. The scaled preview on landing pages never contains the gallery, because nothing in that preview can be clicked.

Tests: `tests/stub/run.py` and `run2.py` check the above against a small stand-in for the app shell (Python Playwright, `CHROME_PATH` set to a Chrome binary).
