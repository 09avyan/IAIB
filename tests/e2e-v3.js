/* End-to-end checks for v3 "The Pocket Times" (newspaper app view).
   Run: node tests/e2e-v3.js [baseUrl]   (serve the repo first: python3 -m http.server 8123) */
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const BASE = (process.argv[2] || 'http://localhost:8123/') + 'v3/';

const VIEWPORTS = [[360, 640], [390, 844], [768, 1024], [1280, 800]];
const TZS = ['Asia/Kolkata', 'America/Los_Angeles'];

async function run(browser, [w, h], tz) {
  const tag = `v3 ${w}x${h} ${tz}`;
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, timezoneId: tz, colorScheme: 'light' });
  const p = await ctx.newPage();
  const errs = [];
  p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  p.on('pageerror', (e) => errs.push(e.message));
  p.on('dialog', (d) => d.accept());
  await p.goto(BASE);

  const txt = async (s) => (await p.textContent(s)).trim();
  const bal = () => txt('#ear-hand .ear-v');
  const noHScroll = async (when) => assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${tag}: horizontal scroll ${when}`);
  const dayISO = (n) => p.evaluate((k) => MW.core.addDays(MW.core.todayISO(), k), n);
  const notices = () => p.$$eval('#notice-list .notice', (n) => n.map((x) => x.textContent));
  const rows = () => p.$$eval('#list .ad', (n) => n.length);
  const tab = async (name) => {
    await p.click(name === 'settings' ? '#btn-settings' : `#tabs a[data-tab=${name}]`);
    await p.waitForFunction((t) => !document.getElementById('s-' + t).hidden, name);
  };
  const clearFilters = async () => { if (await p.isVisible('#q-clear')) await p.click('#q-clear'); };
  const add = async (amount, category, opts = {}) => {
    await p.click('#btn-add');
    await p.click(opts.type === 'in' ? 'label[for=f-in]' : 'label[for=f-out]');
    await p.click(`label[for=f-cat-${category}]`);
    if (opts.goal) await p.selectOption('#f-goal', { label: opts.goal });
    await p.fill('#f-amount', amount);
    await p.fill('#f-date', opts.date || await dayISO(0));
    await p.fill('#f-note', opts.note || '');
    await p.click('#f-submit');
  };
  const sheetOpen = () => p.evaluate(() => document.getElementById('sheet-entry').open);

  // first visit: sample edition. The biggest story leads; the brief's goal alert is a public notice
  assert.match(await txt('#lead-h'), /Food & Snacks/, `${tag} headline`);
  assert.match(await txt('#cat-chart .hb >> nth=0'), /Food & snacks.*45%/, `${tag} chart`);
  const n0 = await notices();
  assert.ok(n0.some((a) => a.includes('Save ₹55 a day to reach your goal in 20 days.')), `${tag} goal notice: ${n0}`);
  assert.ok(!n0.some((a) => a.includes('% of your spending')), `${tag} the lead story is not repeated as a notice`);
  await noHScroll('on load');

  // a chart bar opens the matching classifieds
  await p.click('#cat-chart .hb >> nth=0');
  await p.waitForFunction(() => !document.getElementById('s-classifieds').hidden, null, { timeout: 3000 });
  assert.equal(await p.inputValue('#q-category'), 'food');
  assert.ok((await rows()) > 0);
  await clearFilters();
  await noHScroll('classifieds with sample');

  // start clean
  await tab('front');
  await p.click('#btn-clear-sample');
  assert.equal(await bal(), '₹0');
  assert.match(await txt('#lead-h'), /Blank Page/);
  await tab('classifieds');
  assert.equal(await rows(), 0);
  await noHScroll('empty');

  // F1: validation inside the sheet
  await p.click('#btn-add');
  await p.click('#f-submit');
  assert.match(await txt('#err-amount'), /Enter an amount/);
  assert.match(await txt('#err-category'), /Pick a category/);
  await p.click('label[for=f-cat-food]');
  for (const [v, re] of [['-5', /negative/], ['0', /more than/], ['abc', /Use a number/], ['12.345', /Use a number/], ['999999', /more than/]]) {
    await p.fill('#f-amount', v); await p.click('#f-submit');
    assert.match(await txt('#err-amount'), re, `${tag} amount ${v}`);
  }
  await p.fill('#f-amount', '20'); await p.fill('#f-date', ''); await p.click('#f-submit');
  assert.match(await txt('#err-date'), /Pick a date/);
  await p.fill('#f-date', await dayISO(1)); await p.click('#f-submit');
  assert.match(await txt('#err-date'), /future/);
  await p.fill('#f-date', await dayISO(0)); await p.fill('#f-note', 'x'.repeat(101)); await p.click('#f-submit');
  assert.match(await txt('#err-note'), /100/);
  assert.ok(await sheetOpen(), 'sheet stays open on errors');
  await p.click('#sheet-entry [data-close]');
  assert.equal(await rows(), 0, 'invalid entries must not be saved');

  // F1 + F2: valid entries, newest first, with undo
  await add('1000', 'pocket', { type: 'in', date: await dayISO(-1), note: 'Weekly pocket money' });
  assert.ok(!(await sheetOpen()), 'sheet closes after save');
  assert.equal(await bal(), '₹1,000');
  await add('40', 'food', { note: 'Samosa' });
  await add('99', 'shopping', { note: 'Pen set' });
  assert.equal(await bal(), '₹861');
  assert.equal(await rows(), 3);
  assert.match(await p.locator('#list .ad').first().textContent(), /Pen set/);
  await p.click('#toast-action');
  assert.equal(await bal(), '₹960');
  await add('99', 'shopping', { note: 'Pen set' });
  assert.equal(await bal(), '₹861');
  await noHScroll('after entries');

  // F4: search and filters
  await p.fill('#q-search', 'samosa'); assert.equal(await rows(), 1);
  await clearFilters(); assert.equal(await rows(), 3);
  await p.selectOption('#q-category', 'food'); assert.equal(await rows(), 1);
  await clearFilters();
  await p.click('#q-type button[data-t=in]'); assert.equal(await rows(), 1);
  await clearFilters();
  await p.click('#q-dates');
  await p.fill('#q-from', await dayISO(0)); await p.dispatchEvent('#q-from', 'change');
  assert.equal(await rows(), 2, `${tag} from today`);
  await p.fill('#q-to', await dayISO(-1)); await p.dispatchEvent('#q-to', 'change');
  assert.match(await txt('#err-filter'), /./, `${tag} from after to`);
  await clearFilters();
  assert.ok(await p.isHidden('#q-range'), 'clearing closes the date range');
  await p.click('.presets [data-p=week]'); assert.equal(await rows(), 3);
  await clearFilters();

  // F3: correct and retract from the row's sheet, with undo; every section updates
  await p.click('#list .ad:has-text("Samosa")');
  assert.equal(await txt('#e-title'), 'Correction');
  assert.equal(await p.inputValue('#f-amount'), '40');
  await p.fill('#f-amount', '50'); await p.click('#f-submit');
  assert.equal(await bal(), '₹851');
  await p.click('#list .ad:has-text("Pen set")');
  await p.click('#f-delete');
  assert.equal(await bal(), '₹950');
  assert.equal(await rows(), 2);
  await p.click('#toast-action');
  assert.equal(await bal(), '₹851');
  await p.click('#list .ad:has-text("Pen set")');
  await p.click('#f-delete');
  assert.equal(await bal(), '₹950');

  // F5 + F6: a goal, then savings towards it
  await tab('goals');
  await p.click('#btn-goal');
  await p.click('#g-submit');
  assert.match(await txt('#err-g-target'), /Enter an amount/);
  assert.match(await txt('#err-g-deadline'), /Pick a target date/);
  await p.fill('#g-name', 'Cycle'); await p.fill('#g-target', '5000'); await p.fill('#g-deadline', await dayISO(0)); await p.click('#g-submit');
  assert.match(await txt('#err-g-deadline'), /future/);
  await p.fill('#g-deadline', await dayISO(50)); await p.click('#g-submit');
  assert.ok((await notices()).some((a) => a.includes('Save ₹100 a day to reach your goal in 50 days.')), `${tag} new goal notice`);
  assert.equal(await p.$$eval('#goal-list .wanted', (n) => n.length), 1);
  await p.click('#goal-list .wanted button:has-text("Add savings")');
  assert.equal(await p.inputValue('#f-goal'), await p.getAttribute('#goal-list .wanted', 'data-goal'));
  await p.fill('#f-amount', '200'); await p.click('#f-submit');
  assert.equal(await bal(), '₹750');
  assert.ok((await notices()).some((a) => a.includes('Save ₹96 a day to reach your goal in 50 days.')), `${tag} goal notice after saving`);
  assert.equal(await p.getAttribute('#goal-list .thermo[role=progressbar]', 'aria-valuenow'), '4');
  await noHScroll('after goal');

  // markets: the week's spending (savings are not spending)
  await tab('markets');
  assert.equal(await txt('#wk-tot'), '₹50');

  // settings: budget, theme, legal pages
  await tab('settings');
  await p.fill('#b-amount', 'abc'); await p.click('#b-set');
  assert.match(await txt('#err-budget'), /./);
  await p.fill('#b-amount', '2000'); await p.click('#b-set');
  assert.match(await txt('#budget-now'), /2,000/);
  assert.match(await txt('#ear-weather'), /Sunny/);
  await p.click('#btn-theme');
  assert.equal(await p.getAttribute('html', 'data-theme'), 'dark');
  assert.equal(await p.getAttribute('#set-theme button[data-v=dark]', 'aria-pressed'), 'true');
  await p.click('#set-theme button[data-v=system]');
  assert.equal(await p.getAttribute('html', 'data-theme'), null);
  assert.equal(await p.$$eval('a[href="../legal/?from=v3#terms"], a[href="../legal/?from=v3#privacy"]', (n) => n.length), 2);
  await noHScroll('settings');

  // F2: survives a reload, and the hash keeps the section
  await p.reload();
  assert.equal(await bal(), '₹750');
  assert.ok(await p.evaluate(() => !document.getElementById('s-settings').hidden), `${tag} section restored from hash`);
  await tab('classifieds');
  assert.equal(await rows(), 3);

  assert.deepEqual(errs, [], `${tag} console errors`);
  await ctx.close();
  console.log('ok', tag);
}

(async () => {
  const browser = await chromium.launch();
  try {
    for (const vp of VIEWPORTS) for (const tz of TZS) await run(browser, vp, tz);
  } finally { await browser.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
