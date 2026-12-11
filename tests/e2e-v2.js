/* Pulse (v2) checks. Run: node tests/e2e-v2.js [baseUrl]  (serve the repo first: python3 -m http.server 8123) */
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
  const row = (t) => p.locator('#history .entry', { hasText: t });

  // scenes render with computed headlines and no overflow
  for (const s of ['now', 'flow', 'where', 'goals', 'feed']) {
    await p.click(`.dock a[data-s=${s}]`);
    assert.ok((await txt(`#h-${s}`)).length > 3, `${tag}: ${s} headline`);
    await noH(s);
  }
  assert.ok((await txt('#h-now')).includes('₹2,200'), tag + ' balance headline');
  assert.ok((await p.$$('#treemap .tile')).length >= 3, tag + ' treemap tiles');
  assert.ok((await p.$$('#stream path')).length >= 3, tag + ' river layers');
  assert.ok((await p.$$('#tracks .track')).length >= 1, tag + ' goal tracks');

  // validation: empty form
  await p.click('#btn-add');
  await p.click('#entry-submit');
  assert.ok((await txt('#err-amount')).length > 0, tag + ' amount error');
  assert.ok((await txt('#err-category')).length > 0, tag + ' category error');
  // keypad + add expense
  await p.click('#keypad button:text-is("4")');
  await p.click('#keypad button:text-is("0")');
  assert.equal(await p.inputValue('#f-amount'), '40', tag + ' keypad');
  await p.click('label[for=cat-food]');
  await p.fill('#f-note', 'Test samosa');
  await p.click('#entry-submit');
  assert.ok(await p.isHidden('#scrim-entry'), tag + ' sheet closed');
  assert.ok((await txt('#h-now')).includes('₹2,160'), tag + ' balance after add');

  // edit, then delete with undo
  await p.fill('#q-search', 'Test samosa');
  await row('Test samosa').locator('.e-main').click();
  await row('Test samosa').locator('button[aria-label^="Edit"]').click();
  await p.fill('#f-amount', '50');
  await p.click('#entry-submit');
  assert.ok((await txt('#h-now')).includes('₹2,150'), tag + ' balance after edit');
  await row('Test samosa').locator('.e-main').click();
  await row('Test samosa').locator('button[aria-label^="Delete"]').click();
  assert.equal(await row('Test samosa').count(), 0, tag + ' deleted');
  await p.click('#toast-action');
  assert.equal(await row('Test samosa').count(), 1, tag + ' undo');
  await p.fill('#q-search', '');

  // filters
  await p.click('#q-type-seg button[data-t=in]');
  assert.ok((await txt('#f-sum')).includes('Spent') || (await txt('#f-sum')).length > 0, tag + ' summary');
  assert.equal(await p.locator('#history .entry', { hasText: 'Test samosa' }).count(), 0, tag + ' money-in filter hides expense');
  await p.click('#q-type-seg button[data-t=all]');
  await noH('feed');

  // goal: invalid then valid
  await p.click('#btn-goal-new');
  await p.click('#goal-submit');
  assert.ok((await txt('#err-g-target')).length > 0, tag + ' goal target error');
  await p.fill('#g-name', 'Bike');
  await p.fill('#g-target', '5000');
  const d = await p.evaluate(() => { const x = new Date(); x.setDate(x.getDate() + 50); return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0'); });
  await p.fill('#g-deadline', d);
  await p.click('#goal-submit');
  assert.equal(await p.locator('#tracks .track', { hasText: 'Bike' }).count(), 1, tag + ' goal added');

  // treemap tile deep-links into the feed
  await p.locator('#treemap .tile').first().click();
  await p.locator('#where-detail button', { hasText: 'Show all' }).click();
  assert.ok((await p.$$('#history .entry')).length > 0, tag + ' feed after deep link');
  assert.notEqual(await p.inputValue('#q-category'), 'all', tag + ' category filter set');

  // persistence across reload
  await p.reload();
  assert.equal(await p.locator('#tracks .track', { hasText: 'Bike' }).count(), 1, tag + ' persisted');
  await noH('end');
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
