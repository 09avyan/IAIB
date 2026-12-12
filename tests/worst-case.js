/* Break-UI check: loads worst-case data at 320px in every view and reports anything that overflows. Run: node tests/worst-case.js */
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const worst = require('./fixtures/worst-case.js');
const BASE = process.argv[2] || 'http://localhost:8123/';

(async () => {
  const b = await chromium.launch();
  for (const view of (process.env.VIEWS || 'classic/,,v2/,v3/,v4/').split(','))
  for (const [label0, rows, w] of [['worst-case', 60, 320], ['one-entry', 0, 320], ['1000 rows', 1000, 360]]) {
    const label = (view || 'home/') + label0;
    const ctx = await b.newContext({ viewport: { width: w, height: 700 }, timezoneId: 'Asia/Kolkata' });
    const p = await ctx.newPage(); const errs = [];
    p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
    await p.goto(BASE + view);
    const today = await p.evaluate(() => MW.core.todayISO());
    let st = worst(today, rows);
    if (label0 === 'one-entry') st = { entries: st.entries.slice(1, 2), goals: [], budget: null };
    await p.evaluate((s) => localStorage.setItem('moneywise:v1', JSON.stringify({ version: 1, ...s })), st);
    const t0 = Date.now(); await p.reload(); const ms = Date.now() - t0;
    const check = () => p.evaluate(() => {
      const vw = innerWidth, out = [];
      const scrolls = (el) => { for (let a = el.parentElement; a; a = a.parentElement) { const o = getComputedStyle(a).overflowX; if (o === 'auto' || o === 'scroll' || o === 'hidden') return true; } return false; };
      document.querySelectorAll('main *, header *, .banner').forEach((el) => {
        if (el.closest('svg') || el.closest('.menu-pop') || el.closest('[hidden]') || el.closest('dialog') || el.closest('details:not([open]) > :not(summary)') || scrolls(el)) return;
        const r = el.getBoundingClientRect();
        if (r.width && (r.right > vw + 1 || r.left < -1)) out.push(el.tagName.toLowerCase() + '.' + el.className + ' right=' + Math.round(r.right) + ' "' + (el.textContent || '').slice(0, 30) + '"');
      });
      return { scroll: document.documentElement.scrollWidth, vw, out: out.slice(0, 8) };
    });
    // every app view is tabbed: check every screen, not only the one showing
    const TABS = { '': ['home', 'history', 'goals', 'stats', 'settings'], 'v2/': ['month', 'list', 'goals', 'stats', 'settings'], 'v3/': ['today', 'history', 'goals', 'trends', 'settings'], 'v4/': ['wish', 'history', 'stats', 'settings'] };
    for (const hash of TABS[view] || ['']) {
      if (hash) { await p.evaluate((h) => { location.hash = h; }, hash); await p.waitForFunction((h) => !document.getElementById('s-' + h).hidden, hash); }
      const over = await check(), where = label + (hash ? '#' + hash : '');
      console.log(where, w + 'px', 'load', ms + 'ms', 'scrollWidth', over.scroll, 'offenders', over.out.length, over.out);
      assert.ok(over.scroll <= over.vw, where + ': horizontal scroll');
      assert.equal(over.out.length, 0, where + ': elements outside viewport');
    }
    // the add and goal sheets: nothing may stick out of a sheet (the page checks above skip dialogs)
    for (const [open, id] of [['btn-add', 'sheet-entry'], ['btn-goal', 'sheet-goal']]) {
      if (!(await p.$('dialog#' + id))) continue;
      await p.evaluate((b) => document.getElementById(b).click(), open);
      await p.waitForFunction((d) => document.getElementById(d).open, id);
      if (id === 'sheet-entry' && await p.$('label[for=f-cat-savings]')) await p.click('label[for=f-cat-savings]');
      const s = await p.evaluate((d) => {
        const dl = document.getElementById(d), r = dl.getBoundingClientRect(), out = [];
        dl.querySelectorAll('*').forEach((el) => { const x = el.getBoundingClientRect(); if (x.width && (x.right > r.right + 1 || x.left < r.left - 1)) out.push(el.tagName.toLowerCase() + '.' + el.className + '#' + el.id + ' right=' + Math.round(x.right)); });
        return { sw: dl.scrollWidth, cw: dl.clientWidth, out: out.slice(0, 6) };
      }, id);
      console.log(label + ' ' + id, 'scrollWidth', s.sw, 'of', s.cw, s.out);
      assert.ok(s.sw <= s.cw && !s.out.length, label + ' ' + id + ': content wider than the sheet');
      await p.evaluate((d) => document.getElementById(d).close(), id);
    }
    assert.deepEqual(errs, [], label + ' console errors');
    await p.screenshot({ path: require('node:path').join(require('node:os').tmpdir(), `worst-${label.replace(/\W/g, '')}.png`) });
    await ctx.close();
  }
  await b.close();
  console.log('PASS worst-case');
})().catch((e) => { console.error('FAIL', e.message); process.exit(1); });
