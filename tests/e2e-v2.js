/* v2 dashboard checks. Run: node tests/e2e-v2.js [baseUrl]  (serve the repo first: python3 -m http.server 8123) */
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const BASE = (process.argv[2] || 'http://localhost:8123/') + 'v2/';
const VIEWPORTS = [[360, 740], [390, 844], [768, 1024], [1280, 800]];

async function run(browser, [w, h], tz) {
  const tag = `v2 ${w}x${h} ${tz}`;
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, timezoneId: tz });
  const p = await ctx.newPage();
  const errs = [];
  p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(BASE);
  const noH = async (when) => assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${tag}: horizontal scroll ${when}`);
  const txt = async (s) => (await p.textContent(s)).trim();

  // every route renders and does not overflow
  for (const r of ['overview', 'trends', 'goals', 'activity']) {
    await p.goto(BASE + '#/' + r);
    assert.ok(await p.isVisible(`[data-view=${r}]`), `${tag}: ${r} visible`);
    assert.equal(await p.getAttribute(`.tabs a[data-route=${r}]`, 'aria-current'), 'page', `${tag}: ${r} current`);
    await noH(r);
  }
  await p.goto(BASE + '#/overview');
  assert.equal(await txt('#o-balance'), '₹2,200', tag + ' balance');
  assert.ok((await p.$$('.heat rect.hc')).length >= 80, tag + ' heatmap cells');
  assert.ok((await p.$$('.donut circle[data-tip]')).length >= 3, tag + ' donut');
  // period switch changes the KPI label
  await p.click('#period button[data-p="7"]');
  assert.ok((await txt('#o-kpis')).includes('7D'), tag + ' period');
  await p.click('#period button[data-p="30"]');

  // validation: empty amount
  await p.click('#btn-add');
  await p.click('#entry-submit');
  assert.ok((await txt('#err-amount')).length > 0, tag + ' amount error');
  assert.ok((await txt('#err-category')).length > 0, tag + ' category error');
  // add an expense
  await p.fill('#f-amount', '40');
  await p.click('label[for=cat-food]');
  await p.fill('#f-note', 'Test samosa');
  await p.click('#entry-submit');
  assert.ok(await p.isHidden('#scrim-entry'), tag + ' sheet closed');
  assert.equal(await txt('#o-balance'), '₹2,160', tag + ' balance after add');
  // it shows in activity; edit then delete with undo
  await p.goto(BASE + '#/activity');
  const row = p.locator('#history .entry', { hasText: 'Test samosa' });
  assert.equal(await row.count(), 1, tag + ' row');
  await row.locator('button[aria-label^="Edit"]').click();
  await p.fill('#f-amount', '50');
  await p.click('#entry-submit');
  await p.goto(BASE + '#/overview');
  assert.equal(await txt('#o-balance'), '₹2,150', tag + ' balance after edit');
  await p.goto(BASE + '#/activity');
  await p.locator('#history .entry', { hasText: 'Test samosa' }).locator('button[aria-label^="Delete"]').click();
  assert.equal(await p.locator('#history .entry', { hasText: 'Test samosa' }).count(), 0, tag + ' deleted');
  await p.click('#toast-action');
  assert.equal(await p.locator('#history .entry', { hasText: 'Test samosa' }).count(), 1, tag + ' undo');
  // filter
  await p.selectOption('#q-type', 'in');
  assert.ok((await txt('#a-sum')).includes('of'), tag + ' summary');
  assert.equal(await p.locator('#history .entry .amt.out').count(), 0, tag + ' only money in');
  await p.click('#filter-clear');
  await noH('activity');

  // goal: invalid then valid
  await p.goto(BASE + '#/goals');
  await p.click('#btn-goal-new');
  await p.click('#goal-submit');
  assert.ok((await txt('#err-g-target')).length > 0, tag + ' goal target error');
  await p.fill('#g-name', 'Bike');
  await p.fill('#g-target', '5000');
  const d = await p.evaluate(() => { const x = new Date(); x.setDate(x.getDate() + 50); return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0'); });
  await p.fill('#g-deadline', d);
  await p.click('#goal-submit');
  assert.equal(await p.locator('#g-list .goal', { hasText: 'Bike' }).count(), 1, tag + ' goal added');
  // donut legend deep-links into activity filtered by category
  await p.goto(BASE + '#/overview');
  await p.locator('.leg-btn').first().click();
  assert.ok(await p.isVisible('[data-view=activity]'), tag + ' deep link');
  assert.notEqual(await p.inputValue('#q-category'), 'all', tag + ' category filter set');

  // persistence across reload
  await p.reload();
  await p.goto(BASE + '#/goals');
  assert.equal(await p.locator('#g-list .goal', { hasText: 'Bike' }).count(), 1, tag + ' persisted');
  assert.deepEqual(errs, [], tag + ' console errors: ' + errs.join(' | '));
  await ctx.close();
  console.log('PASS', tag);
}

(async () => {
  const browser = await chromium.launch();
  for (const vp of VIEWPORTS) await run(browser, vp, 'Asia/Kolkata');
  await run(browser, [360, 740], 'America/Los_Angeles');
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
