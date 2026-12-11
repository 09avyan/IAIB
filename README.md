# MoneyWise — Pocket Money & Savings Tracker

A simple, browser-only money tracker for students (IAIB 2026). Log pocket money and expenses, see where the money goes, and save towards a goal with a deadline. **No login, no server, no API keys** — everything is stored in your browser.

- **Live app:** https://iaib-psi.vercel.app/ (also `/v2/` and `/v3/`, below)
- **Video:** _add the Unlisted YouTube / Drive link here_

| Mobile dashboard | Charts | Validation | Desktop |
|---|---|---|---|
| ![](docs/screenshots/mobile-dashboard.png) | ![](docs/screenshots/mobile-charts.png) | ![](docs/screenshots/mobile-validation.png) | ![](docs/screenshots/desktop-dashboard.png) |

## Three views of the same data

All three read and write the same browser storage through the same logic (`js/core.js`, `js/storage.js`), so they always show the same numbers. Each has its own design and layout; none shares CSS or UI code with another.

- **`/` Classic.** A single-page dashboard: entry form, balance, alerts, goals, charts and filterable history.
- **`/v2/` Daily (app).** *One number you can act on: what you can safely spend today.* Daily starts from the money in hand, keeps back what each goal needs until the next pocket money day, and spreads the rest over the days in between (capped by the monthly budget if that allows less). *Today* shows that number, a collapsible "How it's worked out" (the only place totals appear) and the alerts, each a one-line pointer to the screen with the detail. *History* lists every entry by day with search, In/Out, category and date filters. *Goals* shows progress, deadline and pace per goal, plus milestones. *Trends* has spending by category and a month calendar heatmap; tapping a bar or a day opens those entries. System font, one accent colour.
- **`/v3/` The Pocket Times (app).** Your money as a daily newspaper, built as an app. The *Front page* leads with the most important thing right now (a breached budget, a missed goal date, the category eating your money), with a deck that says what to do about it; the ears carry money in hand and the budget "weather"; *Public notices* hold the other alerts; *Where the money went* is the category chart. *Classifieds* is the full history with filters; *Wanted* (goals) has a thermometer, daily figure and pace per goal plus honours; *Markets* has the last 7 days, a 12-week spending index and "Dear Pocket" tips. Fonts: Newsreader and a UnifrakturMaguntia nameplate.

Both apps have a bottom tab bar on phones, a sidebar or masthead navigation on desktop, bottom sheets for adding and editing (with Undo), a light/dark/auto theme switch, and a **Settings** page: theme, monthly budget, pocket money day (Daily), export/import, sample data, delete all data, and links to the **Terms of use** and **Privacy policy** (`/legal/`). Each can be added to a phone's home screen (web app manifest and icons).

**No figure is shown twice.** Each number lives in one place, the screen whose job it is; other places point to it. Example: the brief's "Snacks are 45% of your spending" is an alert on Daily's Today screen and links to Trends, where the percentage lives with the rest of the breakdown. On The Pocket Times the same fact is the headline ("Food & Snacks Swallow Nearly Half of Spending"), so it is not repeated as a notice.

## Who it helps
Students who get pocket money and find it disappears. MoneyWise shows the balance, the categories that eat the money, and exactly how much to save per day to reach a goal such as headphones by 31 January.

## Features
**Mandatory (F1–F6)**
1. **Add an entry** – date, money in/out, category, amount (₹), optional note. Rejects blank fields, negative/zero/non-numeric amounts, more than 2 decimals, impossible dates (31 Feb), future dates and dates before 2000, and notes over 100 characters. Errors appear next to the field.
2. **Saved history** – newest first, stored in `localStorage`; survives refresh and reopening the browser.
3. **Edit & delete** – every total, chart, goal progress bar and alert updates instantly. Delete has an **Undo**.
4. **Filter & search** – category, type, date range, quick presets (All / This week / This month) and a search box (note, category, amount). A line such as "12 of 61 entries · ₹… out · ₹… in" shows the effect.
5. **Goals & dashboard** – total received, total spent, balance, savings per goal, a spending-by-category donut chart, a last-7-days bar chart and progress bars. Multiple goals, each tracked separately.
6. **Smart alerts** – recalculated on every change:
   - "Save ₹55 a day to reach your goal in 20 days." (amount still needed ÷ days remaining, rounded up)
   - "Food & snacks are 45% of your spending."
   - inactivity ("No entries for N days…"), this week vs previous week, negative balance, budget usage.

**Bonus:** safe-to-spend-today (Daily), monthly budget, no-spend streak, milestone badges (25/50/75/100% and more), rule-based tips, a spending calendar, JSON export/import backup, light/dark/auto theme, installable on a phone's home screen.

## How the numbers work
- **Goal savings:** money for a goal is logged as a *Money out → Savings (for a goal)* entry linked to that goal. A goal's progress = savings linked to it ÷ target. This keeps goals separate.
- **Total spent** excludes goal savings (saving is not spending); **Balance = received − spent − saved to goals.**
- **Days remaining** = goal date − today (calendar days, local time). **Per day** = ⌈(target − saved) ÷ days⌉.
- **"This week"** = the last 7 days including today and the 6 days before it.
- **Category share** = category spending ÷ total spending (goal savings excluded); percentages in the chart add up to 100.
- **Safe to spend today** (Daily) = (money in hand + today's spending − what goals need until pocket money day) ÷ days until pocket money day, rounded down to the rupee, then minus today's spending. What a goal needs = its daily amount × the days until pocket money day (or until its deadline, if sooner), never more than what is left to save. If a monthly budget leaves less per day for the rest of the month, the budget wins.
- Amounts are stored as integer paise to avoid floating-point errors; dates are handled in local time (no UTC off-by-one).

## Privacy
No account, no backend, no analytics, no network calls. Data lives in your browser's `localStorage`. The first visit loads **fictional sample data** (dates relative to today); one tap clears it. Export a backup from Settings to keep a copy. Full text: [Terms of use](https://iaib-psi.vercel.app/legal/#terms) and [Privacy policy](https://iaib-psi.vercel.app/legal/#privacy) (plain-language, written for this student project; not reviewed by a lawyer).

## Tools, libraries and AI used
- HTML, CSS and vanilla JavaScript (no framework, no runtime libraries, no CDN); charts are hand-written inline SVG.
- Fonts, self-hosted (SIL Open Font License, licence files included next to each font), from the `@fontsource` / `@fontsource-variable` npm packages: **Schibsted Grotesk** and **Geist Mono** (classic, `fonts/`), **Newsreader** and **UnifrakturMaguntia** (v3, `v3/fonts/`), subset to the characters the app prints and pinned to the weights it uses (fontTools); the nameplate font holds only the letters of "The Pocket Times". Daily (v2) uses the phone's own system font, so it downloads no fonts.
- Colours: Daily's category colours and its calendar's single-hue blue ramp come from a colour-blind-checked palette (checked with a palette validation script); every text colour was checked for at least 4.5:1 contrast in both themes. The Pocket Times is black ink on newsprint and tells categories apart by hatching patterns, not colour.
- App icons: Daily's drawn as SVG; The Pocket Times' "P" is the nameplate font's own outline, converted to an SVG path with fontTools. PNG sizes were rendered with Playwright.
- Node.js built-in test runner (`node --test`) for logic tests; Playwright (Chromium) for end-to-end and mobile-viewport tests; GitHub Actions for CI.
- Hosting: Vercel (static, auto-deployed from `main`; `vercel.json` adds trailing-slash redirects and basic security headers). Every page also carries a strict Content-Security-Policy: no external requests at all.
- **Claude Code skills** (imported from a personal skills library, kept in `.claude/skills/`): frontend-design, impeccable (design rules and audit), break-ui (worst-case data test), mobile-native (phone fixes: tap highlight, safe areas, 16px inputs, hover only on mouse devices, per-theme status bar colour), security-and-hardening, code-review-and-quality, test-driven-development, ponytail; plus the bundled dataviz skill for chart and colour rules.
- **AI:** Claude Code (Anthropic) was used to plan, write and test the code. A second Claude model reviewed the plan. All behaviour was checked by running the tests and the app.
- _Add any video recording/editing tools you used._

## Run & test locally
```bash
python3 -m http.server 8123      # then open http://localhost:8123
node --test tests/core.test.js tests/safe.test.js   # unit tests (logic + safe-to-spend)
node tests/e2e.js                # classic view end-to-end (needs Playwright + Chromium, server running)
node tests/e2e-v2.js             # v2 Daily end-to-end
node tests/e2e-v3.js             # v3 The Pocket Times end-to-end
node tests/worst-case.js         # worst-case data (long names, huge amounts, 1,000 rows) at 320px, every screen of all three views
```
The app also opens straight from `index.html`.

## Project structure
```
index.html  css/style.css  fonts/        classic view
v2/            Daily app view (daily.js, daily.css, manifest, icons)
v3/            The Pocket Times app view (times.js, times.css, fonts/, manifest, icons)
legal/         Terms of use and privacy policy
js/theme.js    light/dark/auto theme shared by every view
js/core.js     pure logic: dates, money, validation, goals, alerts, coach
js/storage.js  localStorage + fallback, export/import
js/sample.js   fictional sample data (relative to today)
js/ui.js       rendering, forms, charts, filters
js/app.js      state + mutate() -> save -> render
tests/         unit + Playwright tests (e2e.js, e2e-v2.js, e2e-v3.js, worst-case.js)
```

## Known limits
Data is per browser/device (use export/import to move it). The no-spend streak depends on the user logging their spending. Tips, headlines and the safe-to-spend figure are simple rules, not machine learning. Safe to spend assumes pocket money arrives once a month on a set day.

License: MIT
