# MoneyWise — Pocket Money & Savings Tracker

A simple, browser-only money tracker for students (IAIB 2026). Log pocket money and expenses, see where the money goes, and save towards a goal with a deadline. **No login, no server, no API keys** — everything is stored in your browser.

- **Live app:** https://iaib-psi.vercel.app/ (other views at `/v2/`, `/v3/`, `/v4/` and `/classic/`, below)
- **Video:** _add the Unlisted YouTube / Drive link here_

| Home | Stats | Validation | Desktop |
|---|---|---|---|
| ![Home screen: the month as a scoreboard (in hand, budget, spent, left, can spend a day) above the wish posters](docs/screenshots/mobile-home.png) | ![Stats screen: spending by category and the last 7 days](docs/screenshots/mobile-stats.png) | ![Add sheet showing "Enter an amount." and "Pick a category."](docs/screenshots/mobile-validation.png) | ![Desktop home screen](docs/screenshots/desktop-home.png) |

## Five views of the same data

Every view reads and writes the same browser storage through the same logic (`js/core.js`, `js/storage.js`), so they always show the same numbers. The four app views also share their behaviour (`js/appkit.js`: add/edit sheets with Undo, history with search and filters, settings, navigation) and differ in markup, styling and what each screen is for.

| View | Idea | Screens |
|---|---|---|
| **`/` MoneyWise** (main app) | *The Scoreboard and the Wishlist in one.* The month keeps score on a board: every number in its own fixed cell, tap one to see how it is worked out. Every thing you want is a poster that fills with ink as you save. Doto (dot-matrix) for the board's figures, Big Shoulders Display for names and headings, Public Sans for text. Every Home section is the same green board in both themes (deeper at night); amber marks what needs a look, vermilion is only for posters, and buttons and links are green everywhere else. | **Home**: the month board (in hand, then six cells: budget, spent, left, *can spend a day*, *spending a day*, *heading for* with an *Over* flag; tap any for its working); the *Wishes* board (one line totalling them when there are two or more, then one poster each, 3 shown and the rest folded: target, saved, by; an *On pace* / *Behind* badge; the wish's own line; *Save today* prefilled with the day's amount; one line on where your recent pace leads, with its chart folded behind *Chart*; a link to every saving in History); *Spent each day* as columns of lit dots; numbered *Messages*. **History**, **Stats** (with milestones). |
| **`/v2/` Scoreboard** | *The month as a live scoreboard.* Every number has its own fixed cell, so the eye finds it in the same place every time; tap any cell to see how it is worked out. Doto (dot-matrix) and Barlow Condensed; scoreboard green by day, LED amber by night. | **Board**: money in hand, then budget, spent, left, days left, *can spend a day* from now, *spending a day* so far, where the month is *heading* and by how much; *Spent each day* as columns of lit dots against the even pace; one small board per goal (target, saved, to go, what you actually put aside a day, and when that pace finishes it; 3 shown, the rest fold); *Messages*. **History**, **Goals**, **Stats**. |
| **`/v3/` The Pocket Times** | *Your money as today's paper.* One headline says, in words, what matters most; the figures sit under it, each printed once. Below it the paper follows the money in three sections, each with its own headline worked out from your entries. Newsreader type, newsprint and ink, a blackletter nameplate. | **Today**: the lead story, money in hand, this month's budget; **Money in** (when pocket money is next due, from its usual gap; how long what you have lasts; this month, the last pocket money, a usual month); **Money out** (where the month is heading against the budget or last month, the month-so-far chart, biggest buy, no-spend days, where it went); **Saving** (whether the goals are on pace, what you put aside lately, still to go, every goal with its bar); the latest five entries. Three columns on a wide screen. **History**, **Goals** (with milestones), **Trends** (7 days, 12 weeks). |
| **`/v4/` Wishlist** | *Saving is for something.* Every thing you want is a poster; its name fills with ink as the money comes in. Big Shoulders Display and Public Sans, one vermilion. | **Wish**: money in hand, a summary of all wishes (how many, saved of the total target, needed a day for all), then one poster per wish, stacked (3 shown, the rest fold away): its numbers in a row (target, saved, to go, by), *Save today* (prefilled with the day's amount) and *Edit*, one sentence on what to put aside, and a *Pace* chart while it is running; *Saved so far* (the latest deposits), *Worth knowing*. **History**, **Stats** (with milestones). |
| **`/classic/`** | The first version: one long dashboard page. | Entry form, balance, alerts, goals, charts and filterable history. |

Each app view has phone-style navigation (a bottom tab bar on phones, tabs in the header on desktop), a light/dark/auto theme switch, and a **Settings** page: theme, monthly budget, export/import, sample data, delete all data, and the **Terms of use** and **Privacy policy** (`/legal/`). Each can be added to a phone's home screen (web app manifest and icons).

| Scoreboard | The Pocket Times | Wishlist |
|---|---|---|
| ![Scoreboard: the month in fixed cells, in hand, budget, spent, left, days left, can spend a day](docs/screenshots/view-scoreboard.png) | ![The Pocket Times: headline, figures, and the Money in section](docs/screenshots/view-pocket-times.png) | ![Wishlist: the Headphones goal as a poster, half filled with ink](docs/screenshots/view-wishlist.png) |

**No figure is shown twice on a screen.** Each number lives where its job is and other places point to it. In the main app the board holds the month's numbers and the posters hold each wish's numbers; the two never repeat each other. The day of the month is only in the board's header, the amount still to go is left to target minus saved, a wish's daily amount is only in its own line, and its savings are listed once, in History. On the Scoreboard each number has exactly one cell, and the *how* line under the cells explains a number without repeating the others. In Wishlist the poster's row shows target, saved, to go and date, its sentence adds only the daily amount, and the pace chart has no money labels. In The Pocket Times no headline prints a number that the figures below it show ("Food & snacks are nearly half your spending"; the 45% is in the chart; "Pocket money is due in about two days"; the amount is in the figures).

## Who it helps
Students who get pocket money and find it disappears. MoneyWise shows the balance, the categories that eat the money, and exactly how much to save per day to reach a goal such as headphones by 31 January.

## Features
**Mandatory (F1–F6)**
1. **Add an entry** – date, what happened (*Spent*, *Got* or *Saved* for a goal), category, amount (₹), optional note. Rejects blank fields, negative/zero/non-numeric amounts, more than 2 decimals, impossible dates (31 Feb), future dates and dates before 2000, and notes over 100 characters. Errors appear next to the field.
2. **Saved history** – newest first, stored in `localStorage`; survives refresh and reopening the browser.
3. **Edit & delete** – every total, chart, goal progress bar and alert updates instantly. Delete has an **Undo**.
4. **Filter & search** – category, type, date range, quick presets (All / 7 days / This month) and a search box (note, category, amount). When a filter is on, a line such as "12 of 61 · −₹… · +₹…" shows its effect.
5. **Goals & dashboard** – total received, total spent, balance, savings per goal, spending-by-category charts, a last-7-days bar chart and progress bars. Multiple goals, each tracked separately.
6. **Smart alerts** – recalculated on every change:
   - "Save ₹55 a day to reach your goal in 20 days." (amount still needed ÷ days remaining, rounded up)
   - "Food & snacks are 45% of your spending."
   - inactivity ("No entries for N days…"), this week vs the week before, negative balance, budget usage.

**Bonus:** monthly budget, no-spend streak, milestone badges (25/50/75/100% and more), rule-based tips, a scoreboard where every number explains itself, a can-spend-a-day figure and a forecast for the month (Scoreboard), a poster per goal that fills with ink, a one-tap *Save today* and a pace chart (Wishlist), when pocket money is next due, a month-so-far forecast and a 12-week trend (The Pocket Times), JSON export/import backup, light/dark/auto theme, installable on a phone's home screen, and sample data that always reads as current.

## How the numbers work
- **Goal savings:** money for a goal is logged as *Saved*, with the goal picked (stored as money out in the *Savings* category, linked to that goal). A goal's progress = savings linked to it ÷ target. This keeps goals separate.
- **Total spent** excludes goal savings (saving is not spending); **Balance = received − spent − saved to goals.**
- **Days remaining** = goal date − today (calendar days, local time). **Per day** = ⌈(target − saved) ÷ days⌉.
- **"This week"** = the last 7 days including today and the 6 days before it.
- **Category share** = category spending ÷ total spending (goal savings excluded); percentages in a chart add up to 100.
- **Scoreboard:** *spending a day* = spent this month ÷ days so far, to the rupee; *heading for* = that × days in the month, to the nearest ₹10; *can spend a day* = the smaller of (budget left, money in hand) ÷ days left including today, rounded down. A goal's *put aside a day* = its savings in the last 30 days ÷ 30, and *at that pace, done* = the date that rate reaches the target.
- **Pocket money due** (The Pocket Times): the usual gap is the median number of days between your pocket-money entries (gaps under 5 days ignored); next due = last pocket money + that gap. *A usual month* = money in over the last 90 days ÷ 3. *Lasts* = money in hand ÷ the last 30 days' spending a day. A goal is *on pace* when what you put aside for it a day over the last 30 days covers what it needs a day.
- **Month forecast** (The Pocket Times): spent so far this month + (the last 30 days' spending ÷ 30) × days left after today, to the nearest ₹10. **Wishlist pace:** a goal's savings in the last 30 days ÷ 30 gives the date it would be done at that rate.
- Amounts are stored as integer paise to avoid floating-point errors; dates are handled in local time (no UTC off-by-one).

## Privacy
No account, no backend, no analytics, no network calls. Data lives in your browser's `localStorage` (`moneywise:v1`; the theme under `moneywise:theme`; a settings key left by an older version is removed when you delete all data). The first visit loads **fictional sample data** dated relative to today, and every later visit moves the sample's dates forward (or back, if the clock changed) so it always reads as current: the headphones goal stays 20 days away and the newest entry is yesterday. Your own entries are never moved. One tap clears the sample. Export a backup from Settings to keep a copy. Full text: [Terms of use](https://iaib-psi.vercel.app/legal/#terms) and [Privacy policy](https://iaib-psi.vercel.app/legal/#privacy) (plain-language, written for this student project; not reviewed by a lawyer).

## Tools, libraries and AI used
- HTML, CSS and vanilla JavaScript (no framework, no runtime libraries, no CDN); charts are hand-written inline SVG.
- Fonts, self-hosted (SIL Open Font License, licence files next to each font), from the `@fontsource` / `@fontsource-variable` npm packages and subset with fontTools to the characters the app prints, with the ₹ sign in a separate file loaded only when needed: **Doto**, **Big Shoulders Display** and **Public Sans** (main app, `fonts/`), **Doto** and **Barlow Condensed**, with the ₹ from **Big Shoulders** and **Hind** (Scoreboard, `v2/fonts/`), **Newsreader** and **UnifrakturMaguntia** (The Pocket Times, `v3/fonts/`; the nameplate font holds only the letters of "The Pocket Times"), **Big Shoulders Display** and **Public Sans** (Wishlist, `v4/fonts/`), **Schibsted Grotesk** and **Geist Mono** (Classic, `classic/fonts/`).
- Colours: every text colour was checked for at least 4.5:1 contrast in both themes. Each view has one accent and uses red only for trouble: the main app uses one green for boards, buttons and links in both themes, amber only on boards and vermilion only on posters (a wish that is behind also says *Behind*, and a month heading over budget says *Over*, in words), Scoreboard is board green by day and LED amber by night (a cell over budget also says *over* in words, so colour is never the only cue), The Pocket Times is ink on newsprint, Wishlist is vermilion. Categories always come with an icon and a label.
- App icons drawn as SVG (The Pocket Times' "P" is the nameplate font's own outline, converted with fontTools); PNG sizes rendered with Playwright.
- Node.js built-in test runner (`node --test`) for logic tests; Playwright (Chromium) for end-to-end and mobile-viewport tests; GitHub Actions for CI.
- Hosting: Vercel (static, auto-deployed from `main`; `vercel.json` adds trailing-slash redirects and basic security headers). Every page also carries a strict Content-Security-Policy: no external requests at all.
- **Claude Code skills** (kept in `.claude/skills/`): frontend-design, impeccable (design rules and audit), break-ui (worst-case data test), mobile-native (phone fixes: tap highlight, safe areas, 16px inputs, hover only on mouse devices, per-theme status bar colour), security-and-hardening, code-review-and-quality, test-driven-development, ponytail, design-taste-frontend (taste-skill), pfd (perception-first design), antialgorithm (avoiding the first, average idea); plus the bundled dataviz skill for chart and colour rules. install-anti-slop is kept but was not run: its lint rules are for TypeScript projects.
- **AI:** Claude Code (Anthropic) was used to plan, write and test the code. A second Claude model reviewed the plan. All behaviour was checked by running the tests and the app.
- _Add any video recording/editing tools you used._

## Run & test locally
```bash
python3 -m http.server 8123      # then open http://localhost:8123
node --test tests/core.test.js  # unit tests (logic)
node tests/e2e-home.js           # main app end-to-end (needs Playwright + Chromium, server running)
node tests/e2e-v2.js             # Scoreboard
node tests/e2e-v3.js             # The Pocket Times
node tests/e2e-v4.js             # Wishlist
node tests/e2e.js                # Classic
node tests/worst-case.js         # worst-case data (long names, huge amounts, 1,000 rows) at 320px: every screen and sheet of every view
node tests/e2e-dates.js          # sample data stays current across months, years and a leap day, in every view
```
Each end-to-end test runs at 360, 390, 768 and 1280 px wide, in India and US Pacific time zones.

## Project structure
```
index.html  home.css  home.js  fonts/    main app (Scoreboard + Wishlist)
v2/            Scoreboard (board.js, board.css, fonts/, manifest, icons)
v3/            The Pocket Times (times.js, times.css, fonts/, manifest, icons)
v4/            Wishlist (wish.js, wish.css, fonts/, manifest, icons)
classic/       Classic (app.js, ui.js, style.css, fonts/)
legal/         Terms of use and privacy policy
js/core.js     pure logic: dates, money, validation, goals, alerts, tips, the daily limit
js/storage.js  localStorage + fallback, export/import
js/sample.js   fictional sample data (relative to today, re-dated on every visit)
js/appkit.js   shared behaviour of the app views: sheets, history filters, undo, settings, router
js/panels.js   shared alert list, goal cards, stats panels and text fitting
css/base.css   shared app shell (tabs, sheets, forms, history, settings); css/panels.css: alerts, goals, stats
js/theme.js    light/dark/auto theme shared by every view
tests/         unit tests, one Playwright test per view (e2e-home uses e2e-app.js), worst-case and date tests
```

## Known limits
Data is per browser/device (use export/import to move it). The no-spend streak depends on the user logging their spending. Tips, alerts and headlines are simple rules, not machine learning.

License: MIT
