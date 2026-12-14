# MoneyWise — Pocket Money & Savings Tracker

A simple, browser-only money tracker for students (IAIB 2026). Log pocket money and expenses, see where the money goes, and save towards a goal with a deadline. **No login, no server, no API keys** — everything is stored in your browser.

- **Live app:** https://iaib-psi.vercel.app/
- **Video:** _add the Unlisted YouTube / Drive link here_

| Home | Stats | Validation | Desktop |
|---|---|---|---|
| ![Home screen: the month as a scoreboard (in hand, budget, spent, left, can spend a day, vs last month, next pocket money) above the wishes](docs/screenshots/mobile-home.png) | ![Stats screen: spending by category and the last 7 days](docs/screenshots/mobile-stats.png) | ![Add sheet showing "Enter an amount." and "Pick a category."](docs/screenshots/mobile-validation.png) | ![Desktop home screen](docs/screenshots/desktop-home.png) |

## One app, all on boards

*Everything on boards.* The month keeps score on a board: every number in its own cell, tap one to see how it is worked out. Every wish is a small board of its own, and so are friends' money and where the spending goes. Doto (dot-matrix) for every figure, Big Shoulders Display for names and headings, Public Sans for text. Every Home section is the same charcoal board in both themes; amber marks what needs a look, salmon what went wrong, mint what went well. Deep green is the one accent around the boards: buttons, links and bars.

- **Home**
  - *The month*: in hand, then eight cells: budget, spent, left, *can spend a day*, *spending a day*, *heading for* (with an *Over* flag), *vs last month* (spent so far against the same days of last month) and *pocket money* (when the next is due). Tap any cell for its working.
  - *Messages*: anything else worth knowing, numbered.
  - *Wishes*: one line totalling them when there are two or more, then one small board each, with its name, a row of lit dots for what is saved, and cells for target, saved and date. It also has an *On pace* / *Behind* flag, the wish's own line, and *Save today* prefilled with the day's amount. Below that, one line says where your recent pace leads, with its chart folded behind *Chart*. On a phone or tablet the wishes sit side by side in one row you swipe, every card the same height. On a wide screen they stack, with 3 shown and the rest folded.
  - *Friends*: who owes you and whom you owe, for how long, and a *Settled* button that fills in the payback.
  - *Spent each day*: columns of lit dots, with the no-spend streak.
  - *Where it goes*: the category message, then the top three categories as bars.
- **History** (friends' money shows as "Lent to Ravi", "Ravi paid back" and so on, and is searchable by name).
- **Stats** (categories, last 7 days, milestones, ideas).
- **Settings**: theme, monthly budget, export/import, sample data, delete all data, and the **Terms of use** and **Privacy policy** (`/legal/`).

Phone-style navigation (a bottom tab bar on phones, tabs in the header on desktop), a light/dark/auto theme, and it can be added to a phone's home screen (web app manifest and icons).

**No figure is shown twice on a screen.** Each number lives where its job is and other places point to it. The month board holds the month's numbers and each wish's board holds that wish's numbers; the two never repeat each other. The category share is said once, at the head of *Where it goes*, not again in Messages. A friend's debt is said once, in their row. The day of the month is only in the board's header, and a wish's savings are listed once, in History.

## Who it helps
Students who get pocket money and find it disappears. MoneyWise shows the balance, the categories that eat the money, and exactly how much to save per day to reach a goal such as headphones by 31 January.

## Features
**Mandatory (F1–F6)**
1. **Add an entry** – date, what happened (*Spent*, *Got*, *Saved* for a goal, or *Friends*: lent, paid back to me, borrowed, I paid back, with the friend's name), category, amount (₹), optional note. Rejects blank fields, negative/zero/non-numeric amounts, more than 2 decimals, impossible dates (31 Feb), future dates and dates before 2000, and notes over 100 characters. Errors appear next to the field.
2. **Saved history** – newest first, stored in `localStorage`; survives refresh and reopening the browser.
3. **Edit & delete** – every total, chart, goal progress bar and alert updates instantly. Delete has an **Undo**.
4. **Filter & search** – category, type, date range, quick presets (All / 7 days / This month) and a search box (note, category, amount). When a filter is on, a line such as "12 of 61 · −₹… · +₹…" shows its effect.
5. **Goals & dashboard** – total received, total spent, balance, savings per goal, spending-by-category charts, a last-7-days bar chart and progress bars. Multiple goals, each tracked separately.
6. **Smart alerts** – recalculated on every change:
   - "Save ₹55 a day to reach your goal in 20 days." (amount still needed ÷ days remaining, rounded up)
   - "Food & snacks are 45% of your spending."
   - inactivity ("No entries for N days…"), money a friend has owed you (or you have owed them) for a week or more ("Ravi has owed you ₹200 for 12 days."), this week vs the week before, negative balance, budget usage.

**Bonus:** money lent and borrowed between friends (who owes what, for how long, one-tap *Settled*), monthly budget, a comparison with the same days of last month, an estimate of when the next pocket money is due, no-spend streak, milestone badges (25/50/75/100% and more), rule-based tips, a board where every number explains itself, a can-spend-a-day figure and a forecast for the month, a one-tap *Save today* and a pace line with an optional chart for each wish, JSON export/import backup, light/dark/auto theme, installable on a phone's home screen, and sample data that always reads as current.

## How the numbers work
- **Goal savings:** money for a goal is logged as *Saved*, with the goal picked (stored as money out in the *Savings* category, linked to that goal). A goal's progress = savings linked to it ÷ target. This keeps goals separate.
- **Total spent** excludes goal savings (saving is not spending) and money lent; **received** excludes money borrowed or paid back. **In hand = received − spent − saved to goals − lent out (net of what was paid back) + borrowed (net of what you paid back).**
- **Friends:** each friend's balance = lent − paid back to you − borrowed + you paid back (names match in any letter case). *For N days* counts from the day that balance last moved off zero. The alert appears after 7 days and turns amber after 14.
- **Days remaining** = goal date − today (calendar days, local time). **Per day** = ⌈(target − saved) ÷ days⌉.
- **"This week"** = the last 7 days including today and the 6 days before it.
- **Amounts** are stored as whole paise, so sums never drift. Typed amounts may use Indian (1,00,000) or international (100,000) commas; any other comma pattern is rejected rather than guessed.
- **Midnight:** if the app is left open, every date-based figure is worked out again when the date changes.
- **Category share** = category spending ÷ total spending (goal savings excluded); percentages in a chart add up to 100.
- **Main app board:** *spending a day* = spent this month ÷ days so far, to the rupee; *heading for* = spent this month × days in the month ÷ days so far, worked out exactly and then rounded once to the nearest ₹10; *can spend a day* = the smaller of (budget left, money in hand), both taken at the start of today (today's spending added back, money put into goals today not), ÷ days left including today, rounded down. Fixing it at the start of the day means spending today does not shrink today's own allowance; the cell's explanation says how much of today's allowance is still free. A goal's *put aside a day* = its savings in the last 30 days ÷ 30, and *at that pace, done* = the date that rate reaches the target.
- **Vs last month:** spent from the 1st to today, against spent from the 1st to the same date last month (or its last day if it was shorter), as a percentage of last month's figure.
- **Next pocket money:** the date of the last pocket money + the usual gap, which is the median of the gaps between pocket-money entries (gaps under 5 days are ignored; 30 days are assumed while there is only one).
- **Wish pace** (main app): a wish's savings in the last 30 days ÷ 30 gives the date it would be done at that rate.
- Amounts are stored as integer paise to avoid floating-point errors; dates are handled in local time (no UTC off-by-one).

## Privacy
No account, no backend, no analytics, no network calls. Data lives in your browser's `localStorage` (`moneywise:v1`, which includes the friends' names you type for lent or borrowed money; the theme under `moneywise:theme`; keys left by older versions are removed when you delete all data). The first visit loads **fictional sample data** dated relative to today, and every later visit moves the sample's dates forward (or back, if the clock changed) so it always reads as current: the headphones goal stays 20 days away and the newest entry is yesterday. Your own entries are never moved. One tap clears the sample. Export a backup from Settings to keep a copy. Full text: [Terms of use](https://iaib-psi.vercel.app/legal/#terms) and [Privacy policy](https://iaib-psi.vercel.app/legal/#privacy) (plain-language, written for this student project; not reviewed by a lawyer).

## Tools, libraries and AI used
- HTML, CSS and vanilla JavaScript (no framework, no runtime libraries, no CDN); charts are hand-written inline SVG.
- Fonts, self-hosted (SIL Open Font License, licence files next to each font) and subset with fontTools, with the ₹ sign in a separate file loaded only when needed: **Doto**, **Big Shoulders Display** and **Public Sans** (`fonts/`).
- Colours: every text colour was checked for at least 4.5:1 contrast in both themes. Red is only for trouble. Charcoal boards in both themes; one green for buttons, links and bars; amber, salmon and mint only on boards. A wish that is behind also says *Behind*, and a month heading over budget says *Over*, in words. Categories always come with an icon and a label.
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
node tests/worst-case.js         # worst-case data (long names, huge amounts, 1,000 rows) at 320px: every screen and sheet
node tests/e2e-dates.js          # sample data stays current across months, years and a leap day, 
```
Each end-to-end test runs at 360, 390, 768 and 1280 px wide, in India and US Pacific time zones.

## Project structure
```
index.html  home.css  home.js  fonts/    the app (boards: month, wishes, friends, days, categories)
legal/         Terms of use and privacy policy
js/core.js     pure logic: dates, money, validation, goals, friends' balances, next pocket money, alerts, tips
js/storage.js  localStorage + fallback, export/import
js/sample.js   fictional sample data (relative to today, re-dated on every visit)
js/appkit.js   the app shell: sheets, history filters, undo, settings, router
js/panels.js   shared alert list, goal cards, stats panels and text fitting
css/base.css   shared app shell (tabs, sheets, forms, history, settings); css/panels.css: alerts, goals, stats
js/theme.js    light/dark/auto theme
tests/         unit tests, the Playwright test (e2e-home uses e2e-app.js), worst-case and date tests
```

## Known limits
Data is per browser/device (use export/import to move it). The no-spend streak depends on the user logging their spending. Tips, alerts and headlines are simple rules, not machine learning.

License: MIT
