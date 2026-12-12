# MoneyWise — Pocket Money & Savings Tracker

A simple, browser-only money tracker for students (IAIB 2026). Log pocket money and expenses, see where the money goes, and save towards a goal with a deadline. **No login, no server, no API keys** — everything is stored in your browser.

- **Live app:** https://iaib-psi.vercel.app/ (other views at `/v2/`, `/v3/`, `/v4/` and `/classic/`, below)
- **Video:** _add the Unlisted YouTube / Drive link here_

| Home | Stats | Validation | Desktop |
|---|---|---|---|
| ![Home screen: balance, streak and alerts](docs/screenshots/mobile-home.png) | ![Stats screen: spending by category and the last 7 days](docs/screenshots/mobile-stats.png) | ![Add sheet showing "Enter an amount." and "Pick a category."](docs/screenshots/mobile-validation.png) | ![Desktop home screen](docs/screenshots/desktop-home.png) |

## Five views of the same data

Every view reads and writes the same browser storage through the same logic (`js/core.js`, `js/storage.js`), so they always show the same numbers. The four app views also share their behaviour (`js/appkit.js`: add/edit sheets with Undo, history with search and filters, settings, navigation) and differ in markup, styling and what each screen is for.

| View | Idea | Screens |
|---|---|---|
| **`/` MoneyWise** (main app) | *Pocket money as a game you can win.* Flat "sticker" design, thick outlines, bright colours, Unbounded numerals. | **Home**: the stash (balance) with a bar splitting what came in into spent, saved and left; the no-spend streak; the alerts. **Feed**: every entry. **Goals**: progress, pace, Save/Edit, badges. **Stats**: spending by category, the last 7 days, tips. |
| **`/v2/` Line** | *Your money on one line through time.* Goals are stops ahead, **Now** is the balance, the past runs below, day by day. Overpass type, one orange line. | One scrolling timeline. A Now button jumps back to today; month markers carry that month's budget and top categories; **Find** turns the line into filtered results. |
| **`/v3/` The Pocket Times** | *Your money as today's paper.* One headline says, in words, what matters most; the figures sit under it, each printed once. Newsreader type, newsprint and ink, a blackletter nameplate. | **Today**: headline, money in hand, this month's budget, *In brief* (other alerts), where the money went. **History**, **Goals** (with milestones), **Trends** (7 days, 12 weeks). |
| **`/v4/` Check** | *Decide before you spend.* Type a price on the keypad, pick what it's for, and see a verdict before you pay: **Fits**, **Think twice**, **Over budget** or **Can't afford it**. Anybody type, whose width narrows as the amount grows. | **Check**: the verdict with before → after rows for money left, the month's budget, that category's share and your nearest goal; then *Log it* or *Skip it*. **History**, **Goals**, **Stats** (including how much you skipped). |
| **`/classic/`** | The first version: one long dashboard page. | Entry form, balance, alerts, goals, charts and filterable history. |

Each app view has phone-style navigation (a bottom tab bar on phones, tabs in the header on desktop), a light/dark/auto theme switch, and a **Settings** page: theme, monthly budget, export/import, sample data, delete all data, and the **Terms of use** and **Privacy policy** (`/legal/`). Each can be added to a phone's home screen (web app manifest and icons).

| Line | The Pocket Times | Check |
|---|---|---|
| ![Line: goals ahead, Now, history below](docs/screenshots/view-line.png) | ![The Pocket Times: headline, figures, in brief](docs/screenshots/view-pocket-times.png) | ![Check: ₹150 on food, "Think twice"](docs/screenshots/view-check.png) |

**No figure is shown twice on a screen.** Each number lives where its job is and other places point to it. In the main app a goal's daily amount is only in its alert, while goal cards show progress and pace. In The Pocket Times the headline never prints a number that the figures below already show ("Food & snacks are nearly half your spending"; the 45% is in the chart).

## Who it helps
Students who get pocket money and find it disappears. MoneyWise shows the balance, the categories that eat the money, and exactly how much to save per day to reach a goal such as headphones by 31 January.

## Features
**Mandatory (F1–F6)**
1. **Add an entry** – date, money in/out, category, amount (₹), optional note. Rejects blank fields, negative/zero/non-numeric amounts, more than 2 decimals, impossible dates (31 Feb), future dates and dates before 2000, and notes over 100 characters. Errors appear next to the field.
2. **Saved history** – newest first, stored in `localStorage`; survives refresh and reopening the browser.
3. **Edit & delete** – every total, chart, goal progress bar and alert updates instantly. Delete has an **Undo**.
4. **Filter & search** – category, type, date range, quick presets (All / 7 days / This month) and a search box (note, category, amount). When a filter is on, a line such as "12 of 61 · −₹… · +₹…" shows its effect.
5. **Goals & dashboard** – total received, total spent, balance, savings per goal, spending-by-category charts, a last-7-days bar chart and progress bars. Multiple goals, each tracked separately.
6. **Smart alerts** – recalculated on every change:
   - "Save ₹55 a day to reach your goal in 20 days." (amount still needed ÷ days remaining, rounded up)
   - "Food & snacks are 45% of your spending."
   - inactivity ("No entries for N days…"), this week vs the week before, negative balance, budget usage.

**Bonus:** monthly budget, no-spend streak, milestone badges (25/50/75/100% and more), rule-based tips, the purchase check with a skipped-purchases tally (Check), a 12-week trend (The Pocket Times), JSON export/import backup, light/dark/auto theme, installable on a phone's home screen, and sample data that always reads as current.

## How the numbers work
- **Goal savings:** money for a goal is logged as a *Money out → Savings (for a goal)* entry linked to that goal. A goal's progress = savings linked to it ÷ target. This keeps goals separate.
- **Total spent** excludes goal savings (saving is not spending); **Balance = received − spent − saved to goals.**
- **Days remaining** = goal date − today (calendar days, local time). **Per day** = ⌈(target − saved) ÷ days⌉.
- **"This week"** = the last 7 days including today and the 6 days before it.
- **Category share** = category spending ÷ total spending (goal savings excluded); percentages in a chart add up to 100.
- **Check's verdict** takes the worst of its rows: money left below zero → *Can't afford it*; the month's spending over budget → *Over budget*; budget at 80% or more, the category at 40% or more of spending, or less left than your nearest goal still needs → *Think twice*; otherwise *Fits*.
- Amounts are stored as integer paise to avoid floating-point errors; dates are handled in local time (no UTC off-by-one).

## Privacy
No account, no backend, no analytics, no network calls. Data lives in your browser's `localStorage` (`moneywise:v1`; Check's skipped purchases under `moneywise:check-skips`; the theme under `moneywise:theme`). The first visit loads **fictional sample data** dated relative to today, and every later visit moves the sample's dates forward (or back, if the clock changed) so it always reads as current: the headphones goal stays 20 days away and the newest entry is yesterday. Your own entries are never moved. One tap clears the sample. Export a backup from Settings to keep a copy. Full text: [Terms of use](https://iaib-psi.vercel.app/legal/#terms) and [Privacy policy](https://iaib-psi.vercel.app/legal/#privacy) (plain-language, written for this student project; not reviewed by a lawyer).

## Tools, libraries and AI used
- HTML, CSS and vanilla JavaScript (no framework, no runtime libraries, no CDN); charts are hand-written inline SVG.
- Fonts, self-hosted (SIL Open Font License, licence files next to each font), from the `@fontsource` / `@fontsource-variable` npm packages and subset with fontTools to the characters the app prints, with the ₹ sign in a separate file loaded only when needed: **Unbounded** (main app, `fonts/`), **Overpass** (Line, `v2/fonts/`), **Newsreader** and **UnifrakturMaguntia** (The Pocket Times, `v3/fonts/`; the nameplate font holds only the letters of "The Pocket Times"), **Anybody** (Check, `v4/fonts/`), **Schibsted Grotesk** and **Geist Mono** (Classic, `classic/fonts/`).
- Colours: every text colour was checked for at least 4.5:1 contrast in both themes. The main app's category colours always come with an icon and a label, so colour is never the only cue. Line uses one accent (orange) for the line, goals and today. The Pocket Times is ink on newsprint with red only for trouble. Check's verdict colours always come with the verdict in words.
- App icons drawn as SVG (The Pocket Times' "P" is the nameplate font's own outline, converted with fontTools); PNG sizes rendered with Playwright.
- Node.js built-in test runner (`node --test`) for logic tests; Playwright (Chromium) for end-to-end and mobile-viewport tests; GitHub Actions for CI.
- Hosting: Vercel (static, auto-deployed from `main`; `vercel.json` adds trailing-slash redirects and basic security headers). Every page also carries a strict Content-Security-Policy: no external requests at all.
- **Claude Code skills** (kept in `.claude/skills/`): frontend-design, impeccable (design rules and audit), break-ui (worst-case data test), mobile-native (phone fixes: tap highlight, safe areas, 16px inputs, hover only on mouse devices, per-theme status bar colour), security-and-hardening, code-review-and-quality, test-driven-development, ponytail; plus the bundled dataviz skill for chart and colour rules.
- **AI:** Claude Code (Anthropic) was used to plan, write and test the code. A second Claude model reviewed the plan. All behaviour was checked by running the tests and the app.
- _Add any video recording/editing tools you used._

## Run & test locally
```bash
python3 -m http.server 8123      # then open http://localhost:8123
node --test tests/core.test.js  # unit tests (logic)
node tests/e2e-home.js           # main app end-to-end (needs Playwright + Chromium, server running)
node tests/e2e-v2.js             # Line
node tests/e2e-v3.js             # The Pocket Times
node tests/e2e-v4.js             # Check
node tests/e2e.js                # Classic
node tests/worst-case.js         # worst-case data (long names, huge amounts, 1,000 rows) at 320px: every screen and sheet of every view
node tests/e2e-dates.js          # sample data stays current across months, years and a leap day, in every view
```
Each end-to-end test runs at 360, 390, 768 and 1280 px wide, in India and US Pacific time zones.

## Project structure
```
index.html  stash.css  stash.js  fonts/    main app (Stash design)
v2/            Line (line.js, line.css, fonts/, manifest, icons)
v3/            The Pocket Times (times.js, times.css, fonts/, manifest, icons)
v4/            Check (check.js, check.css, fonts/, manifest, icons)
classic/       Classic (app.js, ui.js, style.css, fonts/)
legal/         Terms of use and privacy policy
js/core.js     pure logic: dates, money, validation, goals, alerts, tips
js/storage.js  localStorage + fallback, export/import
js/sample.js   fictional sample data (relative to today, re-dated on every visit)
js/appkit.js   shared behaviour of the app views: sheets, history filters, undo, settings, router
js/theme.js    light/dark/auto theme shared by every view
tests/         unit tests, one Playwright test per view (e2e-home uses e2e-app.js), worst-case and date tests
```

## Known limits
Data is per browser/device (use export/import to move it). The no-spend streak depends on the user logging their spending. Tips, headlines and Check's verdicts are simple rules, not machine learning.

License: MIT
