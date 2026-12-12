/* End-to-end checks for Classic (/classic/). Run: node tests/e2e.js [baseUrl]   (needs Playwright + Chromium; serve the repo first: python3 -m http.server 8123) */
const { chromium } = require('playwright');
const BASE = process.argv[2] || 'http://localhost:8123/classic/';
const assert = require('node:assert/strict');
const SHOTS = process.env.SHOTS; // optional folder for README screenshots

const VIEWPORTS = [[360, 640], [390, 844], [768, 1024], [1280, 800]];
const TZS = ['Asia/Kolkata', 'America/Los_Angeles'];

async function run(browser, [w, h], tz) {
  const tag = `${w}x${h} ${tz}`;
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, timezoneId: tz, deviceScaleFactor: SHOTS ? 2 : 1 });
  const p = await ctx.newPage();
  const errs = [];
  p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(BASE);
  const txt = (s) => p.textContent(s);
  const noHScroll = async (when) => assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${tag}: horizontal scroll ${when}`);
  const err = async (id) => (await txt(id)).trim();

  // first load: sample data + brief example alerts
  const alerts = await p.$$eval('#alerts .t', (n) => n.map((x) => x.textContent));
  assert.ok(alerts.some((a) => a.includes('Save ₹55 a day to reach your goal in 20 days.')), tag + ' alert 1: ' + alerts);
  assert.ok(alerts.some((a) => a.includes('Food & snacks are 45% of your spending.')), tag + ' alert 2');
  await noHScroll('on load');

  // clear sample -> empty state
  await p.click('#btn-clear-sample');
  assert.equal((await txt('#v-balance')).trim(), '₹0');
  assert.match(await txt('#history'), /No entries yet/);
  await noHScroll('empty');

  // F1 validation
  const type = async (sel, v) => { await p.fill(sel, v); };
  await p.click('#entry-submit');
  assert.match(await err('#err-category'), /Pick a category/);
  assert.match(await err('#err-amount'), /Enter an amount/);
  await p.selectOption('#f-category', 'food');
  for (const [v, re] of [['-5', /negative/], ['0', /more than/], ['abc', /Use a number/], ['12.345', /Use a number/], ['1e3', /Use a number/], ['999999', /more than/]]) {
    await type('#f-amount', v); await p.click('#entry-submit');
    assert.match(await err('#err-amount'), re, `${tag} amount ${v}`);
  }
  await p.fill('#f-amount', '120');
  await p.fill('#f-date', '');
  await p.click('#entry-submit');
  assert.match(await err('#err-date'), /Pick a date/);
  const tomorrow = await p.evaluate(() => { const d = new Date(); d.setDate(d.getDate() + 1); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); });
  await p.fill('#f-date', tomorrow);
  await p.click('#entry-submit');
  assert.match(await err('#err-date'), /future/);
  assert.equal(await p.$$eval('#history .entry', (n) => n.length), 0, 'invalid entries must not be saved');

  // add valid entries (money in, then out)
  const today = await p.evaluate(() => MW.core.todayISO());
  const yday = await p.evaluate(() => MW.core.addDays(MW.core.todayISO(), -1));
  await p.check('#type-in', { force: true }).catch(() => p.click('label[for=type-in]'));
  await p.selectOption('#f-category', 'pocket'); await p.fill('#f-date', yday); await p.fill('#f-amount', '1000'); await p.fill('#f-note', 'Weekly pocket money');
  await p.click('#entry-submit');
  assert.equal((await txt('#v-in')).trim(), '₹1,000');
  await p.click('label[for=type-out]');
  await p.selectOption('#f-category', 'food'); await p.fill('#f-date', today); await p.fill('#f-amount', '120'); await p.fill('#f-note', 'Samosa <b>x</b>');
  await p.click('#entry-submit');
  await p.click('label[for=type-out]');
  await p.selectOption('#f-category', 'travel'); await p.fill('#f-amount', '80'); await p.click('#entry-submit');
  assert.equal((await txt('#v-out')).trim(), '₹200');
  assert.equal((await txt('#v-balance')).trim(), '₹800');
  assert.ok((await p.$$eval('#alerts .t', (n) => n.map((x) => x.textContent))).some((a) => a.includes('Food & snacks are 60% of your spending.')));
  assert.equal(await p.$$eval('#history .note b', (n) => n.length), 0, 'notes must not be rendered as HTML');
  // newest first
  const days = await p.$$eval('#history .day span:first-child', (n) => n.map((x) => x.textContent));
  assert.deepEqual(days, ['Today', 'Yesterday'], tag + ' entries grouped by day, newest first');
  assert.equal(await p.$$eval('#history .entry', (n) => n.length), 3);

  // F2 persistence
  await p.reload();
  assert.equal((await txt('#v-balance')).trim(), '₹800');
  assert.equal(await p.$$eval('#history .entry', (n) => n.length), 3);
  const state2 = await ctx.storageState();
  const ctx2 = await browser.newContext({ storageState: state2, viewport: { width: w, height: h }, timezoneId: tz });
  const p2 = await ctx2.newPage(); await p2.goto(BASE);
  assert.equal((await p2.textContent('#v-balance')).trim(), '₹800', 'reopened browser keeps data');
  await ctx2.close();

  // F3 edit
  await p.click('#history .entry:has-text("Samosa") button:has-text("Edit")');
  await p.fill('#f-amount', '200'); await p.click('#entry-submit');
  assert.equal((await txt('#v-out')).trim(), '₹280');
  assert.ok((await p.$$eval('#alerts .t', (n) => n.map((x) => x.textContent))).some((a) => a.includes('Food & snacks are 71% of your spending.')));
  // F3 delete + undo
  await p.click('#history .entry:has-text("Travel") button:has-text("Delete")');
  assert.equal((await txt('#v-out')).trim(), '₹200');
  await p.click('#toast-action');
  assert.equal((await txt('#v-out')).trim(), '₹280');
  await p.click('#history .entry:has-text("Travel") button:has-text("Delete")');
  assert.equal(await p.$$eval('#history .entry', (n) => n.length), 2);

  // F4 filters
  await p.evaluate(() => { document.getElementById('filters').open = true; });
  await p.selectOption('#q-category', 'food');
  assert.equal(await p.$$eval('#history .entry', (n) => n.length), 1);
  assert.match(await txt('#list-summary'), /Showing 1 of 2/);
  await p.click('#filter-clear');
  await p.fill('#q-search', 'weekly');
  assert.equal(await p.$$eval('#history .entry', (n) => n.length), 1);
  await p.click('#filter-clear');
  await p.fill('#q-from', today); await p.fill('#q-to', yday);
  assert.match(await err('#err-filter'), /after/);
  await p.click('#filter-clear');
  await p.click('[data-preset=week]');
  assert.equal(await p.$$eval('#history .entry', (n) => n.length), 2);
  await p.click('#filter-clear');
  await noHScroll('after entries');

  // F5/F6 goal -> alert with dates
  await p.click('#goal-summary');
  await p.click('#goal-submit');
  assert.match(await err('#err-g-target'), /Enter an amount/);
  assert.match(await err('#err-g-deadline'), /Pick a target date/);
  await p.fill('#g-name', 'Headphones'); await p.fill('#g-target', '2000');
  await p.fill('#g-deadline', today); await p.click('#goal-submit');
  assert.match(await err('#err-g-deadline'), /future/);
  const d20 = await p.evaluate(() => MW.core.addDays(MW.core.todayISO(), 20));
  await p.fill('#g-deadline', d20); await p.click('#goal-submit');
  assert.ok((await p.$$eval('#alerts .t', (n) => n.map((x) => x.textContent))).some((a) => a.includes('Save ₹100 a day to reach your goal in 20 days.')));
  await p.click('button[aria-label="Add savings for Headphones"]');
  await p.fill('#f-amount', '900'); await p.click('#entry-submit');
  assert.ok((await p.$$eval('#alerts .t', (n) => n.map((x) => x.textContent))).some((a) => a.includes('Save ₹55 a day to reach your goal in 20 days.')));
  assert.match(await txt('#goals-list'), /₹900 of ₹2,000 · 45%/);
  assert.equal(await p.$eval('#goals-list progress', (e) => Math.round(e.value)), 45);
  assert.equal((await txt('#v-balance')).trim(), '-₹100'); // 1000 - 280 - 900
  assert.ok((await p.$$eval('#alerts .t', (n) => n.map((x) => x.textContent))).some((a) => /spent ₹100 more/.test(a)));
  await noHScroll('goal');

  // chart exists
  assert.ok(await p.$('#donut-wrap svg.donut circle'));

  // clean console
  assert.deepEqual(errs, [], tag + ' console errors');
  if (SHOTS && w === 360) { await p.screenshot({ path: `${SHOTS}/mobile.png`, fullPage: false }); }
  await ctx.close();
  console.log('PASS', tag);
}

async function storageBlocked(browser) {
  const ctx = await browser.newContext({ viewport: { width: 360, height: 640 } });
  await ctx.addInitScript(() => { Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('blocked', 'SecurityError'); } }); });
  const p = await ctx.newPage();
  const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(BASE);
  assert.equal(await p.isVisible('#banner-storage'), true);
  assert.deepEqual(errs, []);
  await ctx.close();
  console.log('PASS storage-blocked');
}

(async () => {
  const browser = await chromium.launch();
  try {
    for (const tz of TZS) for (const vp of VIEWPORTS) {
      if (tz !== TZS[0] && vp[0] !== 360) continue; // second timezone: phone only
      await run(browser, vp, tz);
    }
    await storageBlocked(browser);
  } finally { await browser.close(); }
})().catch((e) => { console.error('FAIL', e); process.exit(1); });
