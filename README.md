# MoneyWise — Pocket Money & Savings Tracker

A simple, browser-only money tracker for students (IAIB 2026). Log pocket money and expenses, see where the money goes, and save towards a goal with a deadline. **No login, no server, no API keys** — everything is stored in your browser.

- **Live app:** _add the deployed link here_
- **Video:** _add the Unlisted YouTube / Drive link here_

| Mobile dashboard | Charts | Validation | Desktop |
|---|---|---|---|
| ![](docs/screenshots/mobile-dashboard.png) | ![](docs/screenshots/mobile-charts.png) | ![](docs/screenshots/mobile-validation.png) | ![](docs/screenshots/desktop-dashboard.png) |

## Two views of the same data

- `/` is the classic single-page view.
- `/v2/` is "Pulse", a graphics-first view with its own design: five scenes reached from a bottom dock (left rail on desktop). Now (budget, goal and no-spend rings), Flow (12-week spending river and weekly net bars), Where (category treemap and a day-by-day bubble calendar), Goals (journey tracks with pace projection, budget pace bar, medals) and Feed (filterable history). Entries are added with a keypad sheet. It shares only the data layer (`core.js`, `storage.js`) with the classic view, so both always show the same numbers. Fonts: Unbounded and Manrope (OFL, self-hosted).

## Who it helps
Students who get pocket money and find it disappears. MoneyWise shows the balance, the categories that eat the money, and exactly how much to save per day to reach a goal such as headphones by 31 January.

## Features
**Mandatory (F1–F6)**
1. **Add an entry** – date, money in/out, category, amount (₹), optional note. Rejects blank fields, negative/zero/non-numeric amounts, more than 2 decimals, impossible dates (31 Feb), future dates and dates before 2000, and notes over 100 characters. Errors appear next to the field.
2. **Saved history** – newest first, stored in `localStorage`; survives refresh and reopening the browser.
3. **Edit & delete** – every total, chart, goal progress bar and alert updates instantly. Delete has an **Undo**.
4. **Filter & search** – category, type, date range, quick presets (All / This week / This month) and a search box (note, category, amount). A "Showing X of Y · In ₹… · Out ₹…" line shows the effect.
5. **Goals & dashboard** – total received, total spent, balance, savings per goal, a spending-by-category donut chart, a last-7-days bar chart and progress bars. Multiple goals, each tracked separately.
6. **Smart alerts** – recalculated on every change:
   - "Save ₹55 a day to reach your goal in 20 days." (amount still needed ÷ days remaining, rounded up)
   - "Food & snacks are 45% of your spending."
   - inactivity ("No entries for N days…"), this week vs previous week, negative balance, budget usage.

**Bonus:** monthly budget, no-spend streak, milestone badges (25/50/75/100% and more), a rule-based "Money coach", JSON export/import backup, light/dark mode.

## How the numbers work
- **Goal savings:** money for a goal is logged as a *Money out → Savings (for a goal)* entry linked to that goal. A goal's progress = savings linked to it ÷ target. This keeps goals separate.
- **Total spent** excludes goal savings (saving is not spending); **Balance = received − spent − saved to goals.**
- **Days remaining** = goal date − today (calendar days, local time). **Per day** = ⌈(target − saved) ÷ days⌉.
- **"This week"** = the last 7 days including today and the 6 days before it.
- **Category share** = category spending ÷ total spending (goal savings excluded); percentages in the chart add up to 100.
- Amounts are stored as integer paise to avoid floating-point errors; dates are handled in local time (no UTC off-by-one).

## Privacy
No account, no backend, no analytics, no network calls. Data lives in your browser's `localStorage`. The first visit loads **fictional sample data** (dates relative to today) — use *Clear sample & start fresh*. Use ⋯ → *Export backup* to keep a copy.

## Tools, libraries and AI used
- HTML, CSS and vanilla JavaScript (no framework, no runtime libraries, no CDN); charts are hand-written inline SVG.
- Fonts, self-hosted in `fonts/` (SIL Open Font License, licences included): **Schibsted Grotesk** (interface and headings) and **Geist Mono** (amounts), obtained from the `@fontsource-variable` npm packages.
- Chart colours follow a colour-blind-checked categorical palette (validated with a palette validation script).
- Node.js built-in test runner (`node --test`) for logic tests; Playwright (Chromium) for end-to-end and mobile-viewport tests; GitHub Actions for CI.
- Hosting: _fill in (Vercel / GitHub Pages)_.
- **Claude Code skills** (imported from a personal skills library, kept in `.claude/skills/`): frontend-design, impeccable (audit), break-ui (worst-case data test), mobile-native (phone fixes), security-and-hardening, code-review-and-quality, test-driven-development, ponytail.
- **AI:** Claude Code (Anthropic) was used to plan, write and test the code. A second Claude model reviewed the plan. All behaviour was checked by running the tests and the app.
- _Add any video recording/editing tools you used._

## Run & test locally
```bash
python3 -m http.server 8123      # then open http://localhost:8123
node --test tests/core.test.js   # unit tests
node tests/e2e.js                # end-to-end (needs Playwright + Chromium, server running)
node tests/worst-case.js         # worst-case data (long names, huge amounts, 1,000 rows) at 320px
```
The app also opens straight from `index.html`.

## Project structure
```
index.html  css/style.css  fonts/  fonts/
js/core.js     pure logic: dates, money, validation, goals, alerts, coach
js/storage.js  localStorage + fallback, export/import
js/sample.js   fictional sample data (relative to today)
js/ui.js       rendering, forms, charts, filters
js/app.js      state + mutate() -> save -> render
tests/         unit + Playwright tests
```

## Known limits
Data is per browser/device (use export/import to move it). The no-spend streak depends on the user logging their spending. The Money coach is simple rules, not machine learning.

License: MIT
