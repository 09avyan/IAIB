/* End-to-end checks for v2 "Daily" (safe-to-spend app view).
   Run: node tests/e2e-v2.js [baseUrl]   (serve the repo first: python3 -m http.server 8123) */
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const BASE = (process.argv[2] || 'http://localhost:8123/') + 'v2/';

const VIEWPORTS = [[360, 640], [390, 844], [768, 1024], [1280, 800]];
const TZS = ['Asia/Kolkata', 'America/Los_Angeles'];

async function run(browser, [w, h], tz) {
  const tag = `v2 ${w}x${h} ${tz}`;
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, timezoneId: tz, colorScheme: 'light' });
  const p = await ctx.newPage();
  const errs = [];
  p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  p.on('pageerror', (e) => errs.push(e.message));
  p.on('dialog', (d) => d.accept());
  await p.goto(BASE);

  const txt = async (s) => (await p.textContent(s)).trim();
  const inHand = () => txt('#how-l > div:first-child dd');
  const hero = () => p.$eval('#hero-v', (n) => n.firstChild.textContent.trim());
  // what the hero should say, from the same tested core function
  const expectHero = () => p.evaluate(() => {
    const C = MW.core, st = JSON.parse(localStorage.getItem('moneywise:v1'));
    const prefs = JSON.parse(localStorage.getItem('moneywise:prefs') || '{}');
    const s = C.safeToSpend(st, C.todayISO(), prefs.payday || 1);
    return C.formatINR(Math.abs(s.leftPaise));
  });
  const noHScroll = async (when) => assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${tag}: horizontal scroll ${when}`);
  const dayISO = (n) => p.evaluate((k) => MW.core.addDays(MW.core.todayISO(), k), n);
  const alerts = () => p.$$eval('#alerts .al', (n) => n.map((x) => x.textContent));
  const rows = () => p.$$eval('#hist .ent', (n) => n.length);
  const tab = async (name) => {
    const sel = name === 'settings' ? (await p.isVisible('#btn-settings') ? '#btn-settings' : '#tabs a[data-tab=settings]') : `#tabs a[data-tab=${name}]`;
    await p.click(sel);
    await p.waitForFunction((t) => !document.getElementById('s-' + t).hidden, name);
  };
  const clearFilters = async () => {
    await p.fill('#q', ''); await p.dispatchEvent('#q', 'input');
    await p.click('#q-type button[data-t=all]');
    await p.selectOption('#q-cat', 'all');
    await p.click('#q-when [data-w=all]');
  };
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

  // first visit: sample data, the safe-to-spend number, and the brief's two example alerts
  assert.equal(await hero(), await expectHero(), `${tag} hero matches safeToSpend`);
  const a0 = await alerts();
  assert.ok(a0.some((a) => a.includes('Save ₹55 a day to reach your goal in 20 days.')), `${tag} goal alert: ${a0}`);
  assert.ok(a0.some((a) => a.includes('Food & snacks are 45% of your spending.')), `${tag} share alert`);
  await p.click('#how summary');
  assert.equal(await inHand(), '₹2,200');
  assert.ok(await p.isVisible('text=Kept back for goals'), `${tag} goals are reserved`);
  await noHScroll('on load');

  // trends: a category bar opens the matching history
  await tab('trends');
  assert.match(await txt('#cbars .cb >> nth=0'), /Food & snacks.*45%/);
  await p.click('#cbars .cb >> nth=0');
  await p.waitForFunction(() => !document.getElementById('s-history').hidden, null, { timeout: 3000 });
  assert.equal(await p.inputValue('#q-cat'), 'food');
  assert.ok((await rows()) > 0);
  await clearFilters();
  await noHScroll('history with sample');

  // start clean
  await tab('today');
  await p.click('#btn-clear-sample');
  assert.ok(await p.isVisible('#hero-empty'), 'empty state on Today');
  await tab('history');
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
  assert.equal(await inHand(), '₹1,000');
  await add('40', 'food', { note: 'Samosa' });
  await add('99', 'shopping', { note: 'Pen set' });
  assert.equal(await inHand(), '₹861');
  assert.equal(await rows(), 3);
  assert.match(await p.locator('#hist .ent').first().textContent(), /Pen set/);
  await p.click('#toast-action');
  assert.equal(await inHand(), '₹960');
  await add('99', 'shopping', { note: 'Pen set' });
  assert.equal(await inHand(), '₹861');
  assert.equal(await hero(), await expectHero(), `${tag} hero after entries`);
  await noHScroll('after entries');

  // F4: search and filters
  await p.fill('#q', 'samosa'); assert.equal(await rows(), 1);
  await clearFilters(); assert.equal(await rows(), 3);
  await p.selectOption('#q-cat', 'food'); assert.equal(await rows(), 1);
  await clearFilters();
  await p.click('#q-type button[data-t=in]'); assert.equal(await rows(), 1);
  await clearFilters();
  await p.click('#q-custom');
  await p.fill('#q-from', await dayISO(0)); await p.dispatchEvent('#q-from', 'change');
  assert.equal(await rows(), 2, `${tag} from today`);
  await p.fill('#q-to', await dayISO(-1)); await p.dispatchEvent('#q-to', 'change');
  assert.match(await txt('#err-filter'), /./, `${tag} from after to`);
  await clearFilters();
  await p.click('#q-when [data-w=week]'); assert.equal(await rows(), 3);
  await clearFilters();

  // F3: edit and delete from the row's sheet, with undo; every screen updates
  await p.click('#hist .ent:has-text("Samosa")');
  assert.equal(await txt('#e-title'), 'Edit entry');
  assert.equal(await p.inputValue('#f-amount'), '40');
  await p.fill('#f-amount', '50'); await p.click('#f-submit');
  assert.equal(await inHand(), '₹851');
  await p.click('#hist .ent:has-text("Pen set")');
  await p.click('#f-delete');
  assert.equal(await inHand(), '₹950');
  assert.equal(await rows(), 2);
  await p.click('#toast-action');
  assert.equal(await inHand(), '₹851');
  await p.click('#hist .ent:has-text("Pen set")');
  await p.click('#f-delete');
  assert.equal(await inHand(), '₹950');

  // F5 + F6: a goal, then savings towards it; the goal is kept back from the daily amount
  await tab('goals');
  await p.click('#btn-goal');
  await p.click('#g-submit');
  assert.match(await txt('#err-g-target'), /Enter an amount/);
  assert.match(await txt('#err-g-deadline'), /Pick a target date/);
  await p.fill('#g-name', 'Cycle'); await p.fill('#g-target', '5000'); await p.fill('#g-deadline', await dayISO(0)); await p.click('#g-submit');
  assert.match(await txt('#err-g-deadline'), /future/);
  await p.fill('#g-deadline', await dayISO(50)); await p.click('#g-submit');
  assert.ok((await alerts()).some((a) => a.includes('Save ₹100 a day to reach your goal in 50 days.')), `${tag} new goal alert`);
  assert.equal(await p.$$eval('#goal-cards .goal', (n) => n.length), 1);
  await p.click('#goal-cards .goal button:has-text("Add savings")');
  assert.equal(await p.inputValue('#f-goal'), await p.getAttribute('#goal-cards .goal', 'data-goal'));
  await p.fill('#f-amount', '200'); await p.click('#f-submit');
  assert.equal(await inHand(), '₹750');
  assert.ok((await alerts()).some((a) => a.includes('Save ₹96 a day to reach your goal in 50 days.')), `${tag} goal alert after saving`);
  assert.equal(await p.getAttribute('#goal-cards .meter[role=progressbar]', 'aria-valuenow'), '4');
  assert.equal(await hero(), await expectHero(), `${tag} hero after goal`);
  await noHScroll('after goal');

  // trends: tapping today on the calendar shows today's entries (food + savings)
  await tab('trends');
  await p.click('#cal button.today');
  await p.waitForFunction(() => !document.getElementById('s-history').hidden);
  assert.equal(await rows(), 2, `${tag} calendar day`);
  await clearFilters();

  // settings: pocket money day, budget, theme, legal pages
  await tab('settings');
  await p.selectOption('#set-payday', '15');
  assert.equal(await p.evaluate(() => JSON.parse(localStorage.getItem('moneywise:prefs')).payday), 15);
  await p.fill('#b-amount', 'abc'); await p.click('#b-save');
  assert.match(await txt('#err-budget'), /./);
  await p.fill('#b-amount', '2000'); await p.click('#b-save');
  assert.match(await txt('#budget-now'), /2,000/);
  await p.click('#btn-theme');
  assert.equal(await p.getAttribute('html', 'data-theme'), 'dark');
  assert.equal(await p.getAttribute('#set-theme button[data-v=dark]', 'aria-pressed'), 'true');
  await p.click('#set-theme button[data-v=system]');
  assert.equal(await p.getAttribute('html', 'data-theme'), null);
  assert.equal(await p.$$eval('a[href="../legal/?from=v2#terms"], a[href="../legal/?from=v2#privacy"]', (n) => n.length), 2);
  await noHScroll('settings');
  await tab('today');
  assert.equal(await hero(), await expectHero(), `${tag} hero after payday and budget change`);

  // F2: survives a reload, and the hash keeps the screen
  await tab('goals');
  await p.reload();
  assert.ok(await p.evaluate(() => !document.getElementById('s-goals').hidden), `${tag} screen restored from hash`);
  await tab('today');
  await p.click('#how summary');
  assert.equal(await inHand(), '₹750');
  await tab('history');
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
