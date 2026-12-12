# MoneyWise — Pocket Money & Savings Tracker

A simple, browser-only money tracker for students (IAIB 2026). Log pocket money and expenses, see where the money goes, and save towards a goal with a deadline. **No login, no server, no API keys** — everything is stored in your browser.

- **Live app:** https://iaib-psi.vercel.app/ (also `/v2/`, `/v3/` and `/v4/`, below)
- **Video:** _add the Unlisted YouTube / Drive link here_

| Mobile dashboard | Charts | Validation | Desktop |
|---|---|---|---|
| ![](docs/screenshots/mobile-dashboard.png) | ![](docs/screenshots/mobile-charts.png) | ![](docs/screenshots/mobile-validation.png) | ![](docs/screenshots/desktop-dashboard.png) |

## Four views of the same data

All four read and write the same browser storage through the same logic (`js/core.js`, `js/storage.js`), so they always show the same numbers. Stash and Onyx also share their behaviour (`js/appkit.js`: sheets, filters, undo, settings, navigation) and differ only in markup, styling and what each screen shows.

- **`/` Classic.** A single-page dashboard: entry form, balance, alerts, goals, charts and filterable history.
- **`/v2/` Stash (app).** *Pocket money as a game you can win.* Flat "sticker" design: thick outlines, bright colours, chunky Unbounded numerals. *Home* has the stash (balance) with a bar that splits what came in into spent, saved and left, the no-spend streak, and the alerts. *Feed* is every entry with search and filters. *Goals* are colour cards with progress, pace and Save/Edit, plus badges. *Stats* has spending by category, the last 7 days and two tips.
- **`/v3/` The Pocket Times (app).** Your money as a daily newspaper. The *Front page* headline is the most important thing right now; the ears carry money in hand and the budget "weather"; *Public notices* hold the other alerts. *Classifieds* is the history, *Wanted* the goals, *Markets* the last 7 days, a 12-week index and tips. Newsreader type with a blackletter nameplate.
- **`/v4/` Onyx (app).** *Quiet money.* Dark-first, one violet accent, thin large Manrope numerals. *Home* is the balance and its line (drag or use the arrow keys to read any day; 1W/1M/3M/All), swipeable insight cards (the alerts) and goals. *Activity* is the history. *Spending* has received/spent/saved for a period, categories, the last 7 days, tips and milestones.

Every app view has phone-style navigation (a floating tab bar; tabs in the header on desktop), bottom sheets for adding and editing (with Undo), a light/dark/auto theme switch, and a **Settings** page: theme, monthly budget, export/import, sample data, delete all data, and links to the **Terms of use** and **Privacy policy** (`/legal/`). Each can be added to a phone's home screen (web app manifest and icons).

**No figure is shown twice.** Each number lives in one place, the screen whose job it is; other places point to it. Totals live in one spot per view (Stash: the stash card; Onyx: Spending; The Pocket Times: the front-page ear). A goal's daily amount is only in its alert; goal cards show progress and pace instead. The week's total is only in the "this week" alert; the 7-day chart shows the days.

## Who it helps
Students who get pocket money and find it disappears. MoneyWise shows the balance, the categories that eat the money, and exactly how much to save per day to reach a goal such as headphones by 31 January.

## Features
**Mandatory (F1–F6)**
1. **Add an entry** – date, money in/out, category, amount (₹), optional note. Rejects blank fields, negative/zero/non-numeric amounts, more than 2 decimals, impossible dates (31 Feb), future dates and dates before 2000, and notes over 100 characters. Errors appear next to the field.
2. **Saved history** – newest first, stored in `localStorage`; survives refresh and reopening the browser.
3. **Edit & delete** – every total, chart, goal progress bar and alert updates instantly. Delete has an **Undo**.
4. **Filter & search** – category, type, date range, quick presets (All / 7 days / This month) and a search box (note, category, amount). When a filter is on, a line such as "12 of 61 · −₹… · +₹…" shows its effect.
5. **Goals & dashboard** – total received, total spent, balance, savings per goal, spending-by-category charts, a last-7-days bar chart, a balance line (Onyx) and progress bars. Multiple goals, each tracked separately.
6. **Smart alerts** – recalculated on every change:
   - "Save ₹55 a day to reach your goal in 20 days." (amount still needed ÷ days remaining, rounded up)
   - "Food & snacks are 45% of your spending."
   - inactivity ("No entries for N days…"), this week vs previous week, negative balance, budget usage.

**Bonus:** monthly budget, no-spend streak, milestone badges (25/50/75/100% and more), rule-based tips, a scrubbable balance line, JSON export/import backup, light/dark/auto theme, installable on a phone's home screen.

## How the numbers work
- **Goal savings:** money for a goal is logged as a *Money out → Savings (for a goal)* entry linked to that goal. A goal's progress = savings linked to it ÷ target. This keeps goals separate.
- **Total spent** excludes goal savings (saving is not spending); **Balance = received − spent − saved to goals.**
- **Days remaining** = goal date − today (calendar days, local time). **Per day** = ⌈(target − saved) ÷ days⌉.
- **"This week"** = the last 7 days including today and the 6 days before it.
- **Category share** = category spending ÷ total spending (goal savings excluded); percentages in the chart add up to 100.
- **Balance line** (Onyx) = the running balance at the end of each day in the range; the label under the balance is the change over that range.
- Amounts are stored as integer paise to avoid floating-point errors; dates are handled in local time (no UTC off-by-one).

## Privacy
No account, no backend, no analytics, no network calls. Data lives in your browser's `localStorage`. The first visit loads **fictional sample data** dated relative to today, and every later visit moves the sample's dates forward (or back, if the clock changed) so it always reads as current: the headphones goal stays 20 days away and the newest entry is yesterday. Your own entries are never moved. One tap clears the sample. Export a backup from Settings to keep a copy. Full text: [Terms of use](https://iaib-psi.vercel.app/legal/#terms) and [Privacy policy](https://iaib-psi.vercel.app/legal/#privacy) (plain-language, written for this student project; not reviewed by a lawyer).

## Tools, libraries and AI used
- HTML, CSS and vanilla JavaScript (no framework, no runtime libraries, no CDN); charts are hand-written inline SVG.
- Fonts, self-hosted (SIL Open Font License, licence files included next to each font), from the `@fontsource` / `@fontsource-variable` npm packages: **Schibsted Grotesk** and **Geist Mono** (classic, `fonts/`), **Newsreader** and **UnifrakturMaguntia** (v3, `v3/fonts/`), subset to the characters the app prints and pinned to the weights it uses (fontTools); the nameplate font holds only the letters of "The Pocket Times". **Unbounded** (Stash, `v2/fonts/`) and **Manrope** (Onyx, `v4/fonts/`) are variable fonts subset the same way, with the ₹ sign in a separate file loaded only when needed.
- Colours: every text colour was checked for at least 4.5:1 contrast in both themes. Stash's category colours always come with an icon and a label, so colour is never the only cue; Onyx uses one accent and tells categories apart by label. The Pocket Times is black ink on newsprint and tells categories apart by hatching patterns, not colour.
- App icons: Stash's and Onyx's drawn as SVG; The Pocket Times' "P" is the nameplate font's own outline, converted to an SVG path with fontTools. PNG sizes were rendered with Playwright.
- Node.js built-in test runner (`node --test`) for logic tests; Playwright (Chromium) for end-to-end and mobile-viewport tests; GitHub Actions for CI.
- Hosting: Vercel (static, auto-deployed from `main`; `vercel.json` adds trailing-slash redirects and basic security headers). Every page also carries a strict Content-Security-Policy: no external requests at all.
- **Claude Code skills** (imported from a personal skills library, kept in `.claude/skills/`): frontend-design, impeccable (design rules and audit), break-ui (worst-case data test), mobile-native (phone fixes: tap highlight, safe areas, 16px inputs, hover only on mouse devices, per-theme status bar colour), security-and-hardening, code-review-and-quality, test-driven-development, ponytail; plus the bundled dataviz skill for chart and colour rules.
- **AI:** Claude Code (Anthropic) was used to plan, write and test the code. A second Claude model reviewed the plan. All behaviour was checked by running the tests and the app.
- _Add any video recording/editing tools you used._

## Run & test locally
```bash
python3 -m http.server 8123      # then open http://localhost:8123
node --test tests/core.test.js  # unit tests (logic)
node tests/e2e.js                # classic view end-to-end (needs Playwright + Chromium, server running)
node tests/e2e-v2.js             # v2 Stash end-to-end   (both use tests/e2e-app.js)
node tests/e2e-v4.js             # v4 Onyx end-to-end
node tests/e2e-v3.js             # v3 The Pocket Times end-to-end
node tests/worst-case.js         # worst-case data (long names, huge amounts, 1,000 rows) at 320px, every screen of every view
```
The app also opens straight from `index.html`.

## Project structure
```
index.html  css/style.css  fonts/        classic view
v2/            Stash app view (stash.js, stash.css, fonts/, manifest, icons)
v3/            The Pocket Times app view (times.js, times.css, fonts/, manifest, icons)
v4/            Onyx app view (onyx.js, onyx.css, fonts/, manifest, icons)
legal/         Terms of use and privacy policy
js/theme.js    light/dark/auto theme shared by every view
js/core.js     pure logic: dates, money, validation, goals, alerts, coach
js/appkit.js   shared behaviour of Stash and Onyx: sheets, history filters, undo, settings, router
js/storage.js  localStorage + fallback, export/import
js/sample.js   fictional sample data (relative to today, re-dated on every visit)
js/ui.js       rendering, forms, charts, filters
js/app.js      state + mutate() -> save -> render
tests/         unit + Playwright tests (e2e.js, e2e-app.js with e2e-v2.js / e2e-v4.js, e2e-v3.js, worst-case.js)
```

## Known limits
Data is per browser/device (use export/import to move it). The no-spend streak depends on the user logging their spending. Tips and headlines are simple rules, not machine learning.

License: MIT
