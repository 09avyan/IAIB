# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack
Plain static HTML/CSS/vanilla JS, no build step, no framework (hackathon constraint: runs from any static host, works offline from file://).

## Users
School and college students in India (roughly 12-22) who get pocket money and want to know where it goes and whether they can afford a goal (headphones, shoes). Used one-handed on a phone, in short bursts, usually in daylight, often right after paying for something. Labelled inferred: the interview round was skipped because the product truth was established earlier in this session.

## Product Purpose
Log money in and out, see balance, a category breakdown and the last 7 days, and get plain-language alerts, chiefly "save ₹X a day to reach your goal by date". Success: a student can add an entry in under 10 seconds and trusts the numbers. Built for the IAIB 2026 hackathon (judged on six features, correctness, fit, mobile design, repo quality, video).

## Positioning
Goal-first and private: it turns a goal date into a daily number, keeps goal savings separate from spending, and needs no account, no server, no bank link. Data never leaves the browser.

## Operating Context
Operate mode. Data in localStorage (`moneywise:v1`), amounts as integer paise, INR formatting. First load shows fictional sample data with dates relative to today.

## Capabilities and Constraints
F1 add entry with validation, F2 history list, F3 edit/delete with undo, F4 filter and search, F5 goals with per-day target, F6 dashboard (balance, donut, 7-day bars) and smart alerts. Bonus: monthly budget, no-spend streak, badges, rule-based coach, JSON export/import. Constraints: CSP `default-src 'none'` (self-hosted fonts only), no external requests, works at 360px, light and dark, WCAG AA. Existing element IDs and classes are relied on by tests/e2e-home.js and tests/e2e-v2.js and must stay stable.

## Brand Commitments
Name "MoneyWise". Voice: plain, friendly, never preachy; says "Money in/out", rupees with Indian digit grouping. Visual identity is open and was replaced in this redesign.

## Evidence on Hand
No real users, testimonials or metrics; sample data is fictional and labelled as such. Never fabricate any.

## Product Principles
1. The number you need is the biggest thing on screen.
2. Honest arithmetic: spent excludes goal savings, and the app says so.
3. Adding an entry is always one tap away.
4. Private by construction; say so plainly.

## Accessibility & Inclusion
AA contrast, 44px targets, keyboard and screen-reader complete, status never by colour alone, reduced-motion respected, no horizontal scroll at 360px.
