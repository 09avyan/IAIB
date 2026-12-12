# MoneyWise — Pocket Money & Savings Tracker

A simple, browser-only money tracker for students (IAIB 2026). Log pocket money and expenses, see where the money goes, and save towards a goal with a deadline. **No login, no server, no API keys** — everything is stored in your browser.

- **Live app:** https://iaib-psi.vercel.app/ (other views at `/v2/`, `/v3/`, `/v4/` and `/classic/`, below)
- **Video:** _add the Unlisted YouTube / Drive link here_

| Home | Stats | Validation | Desktop |
|---|---|---|---|
| ![Home screen: money in hand, alerts and the month as a ruler](docs/screenshots/mobile-home.png) | ![Stats screen: spending by category and the last 7 days](docs/screenshots/mobile-stats.png) | ![Add sheet showing "Enter an amount." and "Pick a category."](docs/screenshots/mobile-validation.png) | ![Desktop home screen](docs/screenshots/desktop-home.png) |

## Five views of the same data

Every view reads and writes the same browser storage through the same logic (`js/core.js`, `js/storage.js`), so they always show the same numbers. The four app views also share their behaviour (`js/appkit.js`: add/edit sheets with Undo, history with search and filters, settings, navigation) and differ in markup, styling and what each screen is for.

| View | Idea | Screens |
|---|---|---|
| **`/` Ruler** (main app) | *The month is a ruler.* One tick per day, its height is what you spent; you can see a heavy week at a glance. One accent blue, Archivo type, no cards. | **Home**: money in hand, the alerts, the month's ruler (drag along it to read any day, tap to open that day's entries). **History**: every entry. **Goals**: progress, pace, Save/Edit, milestones. **Stats**: by category, the last 7 days, tips. |
| **`/v2/` Today** | *One day at a time.* The only question is "how much can I spend today?" The answer is one big number and a gauge; everything else on the screen explains it or helps you stay under it. Atkinson Hyperlegible Next, one calm green. | **Today**: what is left to spend today and how it was worked out, money in hand, *Put aside today* (each goal's share with a *Save* button), today's entries with quick-add buttons for the three things you buy most, the last 7 days against today's limit, *Worth knowing*. **History**, **Goals**, **Stats**. |
| **`/v3/` The Pocket Times** | *Your money as today's paper.* One headline says, in words, what matters most; the figures sit under it, each printed once. Newsreader type, newsprint and ink, a blackletter nameplate. | **Today**: headline, money in hand, this month's budget, *In brief* (every goal with its bar), *The month so far* (this month added up day by day next to last month and the budget, and where your usual pace leads), where the money went, the latest five entries, *By the numbers* (biggest buy, no-spend days, money put aside, entries this month). **History**, **Goals** (with milestones), **Trends** (7 days, 12 weeks). |
| **`/v4/` Wishlist** | *Saving is for something.* The thing you want fills the screen as a poster; its name fills with ink as the money comes in. Big Shoulders Display and Public Sans, one vermilion. | **Wish**: money in hand, the selected wish as a poster with *Save today* (prefilled with the day's amount) and *Edit*, its alert, a *Pace* chart (saved so far, where your recent pace leads, what the date needs), every deposit for it, the other wishes (tap to switch), *Worth knowing*. **History**, **Stats** (with milestones). |
| **`/classic/`** | The first version: one long dashboard page. | Entry form, balance, alerts, goals, charts and filterable history. |

Each app view has phone-style navigation (a bottom tab bar on phones, tabs in the header on desktop), a light/dark/auto theme switch, and a **Settings** page: theme, monthly budget, export/import, sample data, delete all data, and the **Terms of use** and **Privacy policy** (`/legal/`). Each can be added to a phone's home screen (web app manifest and icons).

| Today | The Pocket Times | Wishlist |
|---|---|---|
| ![Today: what is left to spend today, a gauge, and what to put aside for goals](docs/screenshots/view-today.png) | ![The Pocket Times: headline, figures, in brief](docs/screenshots/view-pocket-times.png) | ![Wishlist: the Headphones goal as a poster, half filled with ink](docs/screenshots/view-wishlist.png) |

**No figure is shown twice on a screen.** Each number lives where its job is and other places point to it. In the main app a goal's daily amount is only in its alert, while goal cards show progress and pace; the ruler's readout shows the month's budget, and the balance is printed once at the top. In Today the limit is the big number and the spent line under it says what it is made of; the goal rows show only what to put aside today. In Wishlist the poster shows the goal's saved amount and date, its alert adds only the daily amount, and the pace chart has no money labels. In The Pocket Times the headline never prints a number that the figures below already show ("Food & snacks are nearly half your spending"; the 45% is in the chart).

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

**Bonus:** monthly budget, no-spend streak, milestone badges (25/50/75/100% and more), rule-based tips, a month ruler you can scrub day by day (Ruler), a daily spending limit with quick add and the last 7 days against it (Today), a goal poster that fills with ink, a one-tap *Save today* and a pace chart (Wishlist), a month-so-far forecast and a 12-week trend (The Pocket Times), JSON export/import backup, light/dark/auto theme, installable on a phone's home screen, and sample data that always reads as current.

## How the numbers work
- **Goal savings:** money for a goal is logged as *Saved*, with the goal picked (stored as money out in the *Savings* category, linked to that goal). A goal's progress = savings linked to it ÷ target. This keeps goals separate.
- **Total spent** excludes goal savings (saving is not spending); **Balance = received − spent − saved to goals.**
- **Days remaining** = goal date − today (calendar days, local time). **Per day** = ⌈(target − saved) ÷ days⌉.
- **"This week"** = the last 7 days including today and the 6 days before it.
- **Category share** = category spending ÷ total spending (goal savings excluded); percentages in a chart add up to 100.
- **Today's limit** (Today view): with a budget, (budget − spent this month before today) ÷ days left in the month including today, but never more than the money in hand. Without a budget, (money in hand − what your goals need until the month ends) ÷ days left. Rounded down to whole rupees and fixed for the day, so what you spend today is counted against it rather than changing it.
- **Month forecast** (The Pocket Times): spent so far this month + (the last 30 days' spending ÷ 30) × days left after today, to the nearest ₹10. **Wishlist pace:** a goal's savings in the last 30 days ÷ 30 gives the date it would be done at that rate.
- Amounts are stored as integer paise to avoid floating-point errors; dates are handled in local time (no UTC off-by-one).

## Privacy
No account, no backend, no analytics, no network calls. Data lives in your browser's `localStorage` (`moneywise:v1`; the theme under `moneywise:theme`; a settings key left by an older version is removed when you delete all data). The first visit loads **fictional sample data** dated relative to today, and every later visit moves the sample's dates forward (or back, if the clock changed) so it always reads as current: the headphones goal stays 20 days away and the newest entry is yesterday. Your own entries are never moved. One tap clears the sample. Export a backup from Settings to keep a copy. Full text: [Terms of use](https://iaib-psi.vercel.app/legal/#terms) and [Privacy policy](https://iaib-psi.vercel.app/legal/#privacy) (plain-language, written for this student project; not reviewed by a lawyer).

## Tools, libraries and AI used
- HTML, CSS and vanilla JavaScript (no framework, no runtime libraries, no CDN); charts are hand-written inline SVG.
- Fonts, self-hosted (SIL Open Font License, licence files next to each font), from the `@fontsource` / `@fontsource-variable` npm packages and subset with fontTools to the characters the app prints, with the ₹ sign in a separate file loaded only when needed: **Archivo** (Ruler, `fonts/`), **Atkinson Hyperlegible Next** (Today, `v2/fonts/`), **Newsreader** and **UnifrakturMaguntia** (The Pocket Times, `v3/fonts/`; the nameplate font holds only the letters of "The Pocket Times"), **Big Shoulders Display** and **Public Sans** (Wishlist, `v4/fonts/`), **Schibsted Grotesk** and **Geist Mono** (Classic, `classic/fonts/`).
- Colours: every text colour was checked for at least 4.5:1 contrast in both themes. Each view has one accent and uses red only for trouble: Ruler is ballpoint blue, Today is a calm green (over the limit the gauge turns to red stripes and the heading changes, so colour is never the only cue), The Pocket Times is ink on newsprint, Wishlist is vermilion. Categories always come with an icon and a label.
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
node tests/e2e-home.js           # Ruler (main app) end-to-end (needs Playwright + Chromium, server running)
node tests/e2e-v2.js             # Today
node tests/e2e-v3.js             # The Pocket Times
node tests/e2e-v4.js             # Wishlist
node tests/e2e.js                # Classic
node tests/worst-case.js         # worst-case data (long names, huge amounts, 1,000 rows) at 320px: every screen and sheet of every view
node tests/e2e-dates.js          # sample data stays current across months, years and a leap day, in every view
```
Each end-to-end test runs at 360, 390, 768 and 1280 px wide, in India and US Pacific time zones.

## Project structure
```
index.html  moneywise.css  moneywise.js  fonts/    Ruler (main app)
v2/            Today (today.js, today.css, fonts/, manifest, icons)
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
