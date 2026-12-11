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
- **`/v2/` Gullak (chat).** A clay piggy bank you talk to. Type plain sentences like `40 samosa`, `got 500 pocket money yesterday`, `saved 200 for headphones` or `goal cycle 5000 by 31 jan`, and it logs them, asking back when something is missing (category, goal) or wrong (`31 feb`). Ask "where did my money go?", "how's this week?", "tips" or "badges" and it answers with charts in the conversation. Every entry is a message you can tap to edit or delete; History opens a filterable ledger; a full form is always one tap away. The sentence parser (`v2/parse.js`) is ordinary rules running on the device: no AI service, no network. Fonts: Bricolage Grotesque and Figtree.
- **`/v3/` Ledger (app).** A four-tab money app, ink on paper. *Overview* shows what's in hand, alerts, the nearest goal, this month's budget, the last 7 days and recent entries. *Activity* is the full history grouped by day, with search, In/Out, category and date filters. *Savings* lists goals with a daily target and pace forecast, plus milestones. *Insights* has spending by category (each bar opens its entries), a 12-week trend, the budget and savings tips. An Add button is always in reach (bottom bar on phones, sidebar on desktop); entries and goals open in a sheet where they can be edited or deleted, with Undo. Font: Newsreader.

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
- Fonts, self-hosted (SIL Open Font License, licence files included next to each font), from the `@fontsource` / `@fontsource-variable` npm packages: **Schibsted Grotesk** and **Geist Mono** (classic, `fonts/`), **Bricolage Grotesque** and **Figtree** (v2, `v2/fonts/`), **Newsreader** (v3, `v3/fonts/`). The v2 and v3 fonts are subset to the characters the app prints and pinned to the weights it uses (fontTools), which cut v2's font download from about 215 KB to about 50 KB.
- Chart colours follow a colour-blind-checked categorical palette (validated with a palette validation script).
- Node.js built-in test runner (`node --test`) for logic tests; Playwright (Chromium) for end-to-end and mobile-viewport tests; GitHub Actions for CI.
- Hosting: Vercel (static, auto-deployed from `main`; `vercel.json` adds trailing-slash redirects and basic security headers). Every page also carries a strict Content-Security-Policy: no external requests at all.
- **Claude Code skills** (imported from a personal skills library, kept in `.claude/skills/`): frontend-design, impeccable (audit), break-ui (worst-case data test), mobile-native (phone fixes), security-and-hardening, code-review-and-quality, test-driven-development, ponytail.
- **AI:** Claude Code (Anthropic) was used to plan, write and test the code. A second Claude model reviewed the plan. All behaviour was checked by running the tests and the app.
- _Add any video recording/editing tools you used._

## Run & test locally
```bash
python3 -m http.server 8123      # then open http://localhost:8123
node --test tests/core.test.js tests/parse.test.js   # unit tests (logic + v2 sentence parser)
node tests/e2e.js                # classic view end-to-end (needs Playwright + Chromium, server running)
node tests/e2e-v2.js             # v2 chat end-to-end
node tests/e2e-v3.js             # v3 Ledger end-to-end
node tests/worst-case.js         # worst-case data (long names, huge amounts, 1,000 rows) at 320px, all three views
```
The app also opens straight from `index.html`.

## Project structure
```
index.html  css/style.css  fonts/        classic view
v2/            Gullak chat view (gullak.js, parse.js, gullak.css, fonts/)
v3/            Ledger app view (ledger.js, ledger.css, fonts/)
js/core.js     pure logic: dates, money, validation, goals, alerts, coach
js/storage.js  localStorage + fallback, export/import
js/sample.js   fictional sample data (relative to today)
js/ui.js       rendering, forms, charts, filters
js/app.js      state + mutate() -> save -> render
tests/         unit + Playwright tests (e2e.js, e2e-v2.js, e2e-v3.js, worst-case.js)
```

## Known limits
Data is per browser/device (use export/import to move it). The no-spend streak depends on the user logging their spending. The Money coach, Gullak's replies and Ledger's insights are simple rules, not machine learning; Gullak understands common phrasings in English, not every sentence.

License: MIT
