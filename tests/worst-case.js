/* Break-UI check: loads worst-case data at 320px and reports anything that overflows. Run: node tests/worst-case.js */
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const worst = require('./fixtures/worst-case.js');
const BASE = process.argv[2] || 'http://localhost:8123/';

(async () => {
  const b = await chromium.launch();
  for (const [label, rows, w] of [['worst-case', 60, 320], ['one-entry', 0, 320], ['1000 rows', 1000, 360]]) {
    const ctx = await b.newContext({ viewport: { width: w, height: 700 }, timezoneId: 'Asia/Kolkata' });
    const p = await ctx.newPage(); const errs = [];
    p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
    await p.goto(BASE);
    const today = await p.evaluate(() => MW.core.todayISO());
    let st = worst(today, rows);
    if (label === 'one-entry') st = { entries: st.entries.slice(1, 2), goals: [], budget: null };
    await p.evaluate((s) => localStorage.setItem('moneywise:v1', JSON.stringify({ version: 1, ...s })), st);
    const t0 = Date.now(); await p.reload(); const ms = Date.now() - t0;
    const over = await p.evaluate(() => {
      const vw = innerWidth, out = [];
      document.querySelectorAll('main *, header *, .banner').forEach((el) => {
        if (el.closest('svg') || el.closest('.menu-pop') || el.closest('[hidden]')) return;
        const r = el.getBoundingClientRect();
        if (r.width && (r.right > vw + 1 || r.left < -1)) out.push(el.tagName.toLowerCase() + '.' + el.className + ' right=' + Math.round(r.right) + ' "' + (el.textContent || '').slice(0, 30) + '"');
      });
      return { scroll: document.documentElement.scrollWidth, vw, out: out.slice(0, 8) };
    });
    console.log(label, w + 'px', 'load', ms + 'ms', 'scrollWidth', over.scroll, 'offenders', over.out.length, over.out);
    assert.ok(over.scroll <= over.vw, label + ': horizontal scroll');
    assert.equal(over.out.length, 0, label + ': elements outside viewport');
    assert.deepEqual(errs, [], label + ' console errors');
    await p.screenshot({ path: `/tmp/claude-0/s/396249785766/scratchpad/worst-${label.replace(/\W/g, '')}.png` });
    await ctx.close();
  }
  await b.close();
  console.log('PASS worst-case');
})().catch((e) => { console.error('FAIL', e.message); process.exit(1); });
