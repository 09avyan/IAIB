# MoneyWise — Pocket Money & Savings Tracker

A simple, browser-only money tracker for students (IAIB 2026). Log pocket money and expenses, see where the money goes, and save towards a goal with a deadline. **No login, no server, no API keys** — everything is stored in your browser.

- **Live app:** https://iaib-psi.vercel.app/ (a second view, Quota, at `/v2/`, below)
- **Video:** _add the Unlisted YouTube / Drive link here_

| Home | Stats | Validation | Desktop |
|---|---|---|---|
| ![Home screen: the month as a scoreboard (in hand, budget, spent, left, can spend a day) above the wish posters](docs/screenshots/mobile-home.png) | ![Stats screen: spending by category and the last 7 days](docs/screenshots/mobile-stats.png) | ![Add sheet showing "Enter an amount." and "Pick a category."](docs/screenshots/mobile-validation.png) | ![Desktop home screen](docs/screenshots/desktop-home.png) |

## Two views of the same data

Both views read and write the same browser storage through the same logic (`js/core.js`, `js/storage.js`) and share their behaviour (`js/appkit.js`: add/edit sheets, history filters, undo, settings), so they always show the same numbers and switching between them loses nothing.

| View | Idea | Screens |
|---|---|---|
| **`/` MoneyWise** (main app) | *A board for the month, a poster for each wish.* The month keeps score on a board: every number in its own fixed cell, tap one to see how it is worked out. Every thing you want is a poster that fills with ink as you save. Doto (dot-matrix) for the board's figures, Big Shoulders Display for names and headings, Public Sans for text. Every Home section is the same green board in both themes (deeper at night); amber marks what needs a look, vermilion is only for posters, and buttons and links are green everywhere else. | **Home**: the month board (in hand, then six cells: budget, spent, left, *can spend a day*, *spending a day*, *heading for* with an *Over* flag; tap any for its working); *Messages*; the *Wishes* board (one line totalling them when there are two or more, then one poster each: on a phone or tablet they sit side by side in one row you swipe, on a wide screen they stack with 3 shown and the rest folded; target, saved, by; an *On pace* / *Behind* badge; the wish's own line; *Save today* prefilled with the day's amount; one line on where your recent pace leads, with its chart folded behind *Chart*; a link to every saving in History); *Spent each day* as columns of lit dots. **History**, **Stats** (with milestones and the no-spend streak). |
| **`/v2/` Quota** | *Pocket money is a pack that has to last until the next one.* The pack starts on the day pocket money comes in and runs until the next is due; what is left of it is shared over the days still to go, so each day gets a share that starts again at midnight. Spend less today and the days after it get more; money left from earlier packs is *rolled over* and never counted in the share. Quiet on purpose: soft grey, one muted blue, red only for overspend, one typeface (Atkinson Hyperlegible Next). | **Today**: what is left of today's share, how far into the pack you are and when the next pocket money is due; *This pack* as one column per day (its share, what was spent, the part over the share, the days to come); what is in hand split into this pack and rolled over; *Notices*; today's entries. **History**, **Saving** (goals, milestones), **Spending** (categories, last 7 days, ideas). |

Each app view has phone-style navigation (a bottom tab bar on phones, tabs in the header on desktop), a light/dark/auto theme switch, and a **Settings** page: theme, monthly budget, export/import, sample data, delete all data, and the **Terms of use** and **Privacy policy** (`/legal/`). Each can be added to a phone's home screen (web app manifest and icons).

| Quota (light) | Quota (dark) |
|---|---|
| ![Quota: left to spend today, the pack as one column per day, in hand split into this pack and rolled over](docs/screenshots/view-quota.png) | ![Quota in the dark theme](docs/screenshots/view-quota-dark.png) |

**No figure is shown twice on a screen.** Each number lives where its job is and other places point to it. In the main app the board holds the month's numbers and the posters hold each wish's numbers; the two never repeat each other. The day of the month is only in the board's header, the amount still to go is left to target minus saved, a wish's daily amount is only in its own line, and its savings are listed once, in History. In Quota the big figure is only today's share; the pack's rest and what rolled over appear once, in the line that adds them up to what is in hand, and the pack chart carries no amounts.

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

**Bonus:** monthly budget, no-spend streak, milestone badges (25/50/75/100% and more), rule-based tips, a board where every number explains itself, a can-spend-a-day figure and a forecast for the month, a poster per wish that fills with ink, a one-tap *Save today* and a pace line with an optional chart (main app), a daily share of the pocket money that starts again at midnight, an estimate of when the next pocket money is due and a rolled-over balance (Quota), JSON export/import backup, light/dark/auto theme, installable on a phone's home screen, and sample data that always reads as current.

## How the numbers work
- **Goal savings:** money for a goal is logged as *Saved*, with the goal picked (stored as money out in the *Savings* category, linked to that goal). A goal's progress = savings linked to it ÷ target. This keeps goals separate.
- **Total spent** excludes goal savings (saving is not spending); **Balance = received − spent − saved to goals.**
- **Days remaining** = goal date − today (calendar days, local time). **Per day** = ⌈(target − saved) ÷ days⌉.
- **"This week"** = the last 7 days including today and the 6 days before it.
- **Category share** = category spending ÷ total spending (goal savings excluded); percentages in a chart add up to 100.
- **Main app board:** *spending a day* = spent this month ÷ days so far, to the rupee; *heading for* = that × days in the month, to the nearest ₹10; *can spend a day* = the smaller of (budget left, money in hand) ÷ days left including today, rounded down. A goal's *put aside a day* = its savings in the last 30 days ÷ 30, and *at that pace, done* = the date that rate reaches the target.
- **Quota's pack:** it starts on the date of the last pocket money; the usual gap is the median number of days between pocket-money entries (gaps under 5 days ignored; 30 days until there are two), and the next one is due at start + gap. With no pocket money logged, the calendar month is the pack. *This pack* = money in since the start − spent − saved since the start; *rolled over* = in hand − this pack. *Today's share* = (this pack + what was spent today) ÷ days from today until the due date, rounded down to the rupee, so it stays the same all day; *left today* = share − spent today.
- **Wish pace** (main app): a wish's savings in the last 30 days ÷ 30 gives the date it would be done at that rate.
- Amounts are stored as integer paise to avoid floating-point errors; dates are handled in local time (no UTC off-by-one).

## Privacy
No account, no backend, no analytics, no network calls. Data lives in your browser's `localStorage` (`moneywise:v1`; the theme under `moneywise:theme`; a settings key left by an older version is removed when you delete all data). The first visit loads **fictional sample data** dated relative to today, and every later visit moves the sample's dates forward (or back, if the clock changed) so it always reads as current: the headphones goal stays 20 days away and the newest entry is yesterday. Your own entries are never moved. One tap clears the sample. Export a backup from Settings to keep a copy. Full text: [Terms of use](https://iaib-psi.vercel.app/legal/#terms) and [Privacy policy](https://iaib-psi.vercel.app/legal/#privacy) (plain-language, written for this student project; not reviewed by a lawyer).

## Tools, libraries and AI used
- HTML, CSS and vanilla JavaScript (no framework, no runtime libraries, no CDN); charts are hand-written inline SVG.
- Fonts, self-hosted (SIL Open Font License, licence files next to each font) and subset with fontTools, with the ₹ sign in a separate file loaded only when needed: **Doto**, **Big Shoulders Display** and **Public Sans** (main app, `fonts/`), **Atkinson Hyperlegible Next** (Quota, `v2/fonts/`).
- Colours: every text colour was checked for at least 4.5:1 contrast in both themes. Red is only for trouble. The main app uses one green for boards, buttons and links in both themes, amber only on boards and vermilion only on posters (a wish that is behind also says *Behind*, and a month heading over budget says *Over*, in words). Quota uses one muted blue on soft grey, with red only for money spent over a day's share (also said in words). Categories always come with an icon and a label.
- App icons drawn as SVG; PNG sizes rendered with Playwright.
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
node tests/e2e-v2.js             # Quota
node tests/worst-case.js         # worst-case data (long names, huge amounts, 1,000 rows) at 320px: every screen and sheet of every view
node tests/e2e-dates.js          # sample data stays current across months, years and a leap day, in every view
```
Each end-to-end test runs at 360, 390, 768 and 1280 px wide, in India and US Pacific time zones.

## Project structure
```
index.html  home.css  home.js  fonts/    main app (board + wish posters)
v2/            Quota (quota.js, quota.css, fonts/, manifest, icons)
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
