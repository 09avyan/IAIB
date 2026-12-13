/* End-to-end checks for v3 "The Pocket Times" (the paper, on the shared app shell).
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
  const bal = () => txt('#fig-hand .fv');
  const noHScroll = async (when) => assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${tag}: horizontal scroll ${when}`);
  const dayISO = (n) => p.evaluate((k) => MW.core.addDays(MW.core.todayISO(), k), n);
  const brief = () => p.$$eval('#brief .bi', (n) => n.map((x) => x.textContent));
  const rows = () => p.$$eval('#hist .ent', (n) => n.length);
  const tab = async (name) => {
    await p.click(name === 'settings' ? '#btn-settings' : `#tabs a[data-tab=${name}]`);
    await p.waitForFunction((t) => !document.getElementById('s-' + t).hidden, name);
  };
  const clearFilters = async () => {
    await p.fill('#q', '');
    await p.click('#q-type button[data-t=all]'); await p.selectOption('#q-cat', 'all');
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

  // first visit: sample data. The biggest story is the headline, in words; its figure is the chart below
  assert.match(await txt('#h-today'), /^Food & snacks are nearly half your spending$/, `${tag} headline`);
  assert.doesNotMatch(await txt('#h-today'), /\d/, `${tag} the headline prints no figure`);
  assert.match(await txt('#cat-chart .cb >> nth=0'), /Food & snacks.*45%/, `${tag} chart`);
  assert.equal(await p.title(), 'Today · MoneyWise Pocket Times');
  const b0 = await brief();
  assert.ok(b0.some((a) => a.includes('Save ₹55 a day to reach your goal in 20 days.')), `${tag} goal item: ${b0}`);
  assert.ok(!b0.some((a) => /% of your spending|This week/.test(a)), `${tag} the share and the week are not repeated as brief items`);
  assert.ok(b0.some((a) => a.includes('Save ₹45 a day')), `${tag} every goal is in the brief`);
  // the month so far, the latest entries and the month in numbers
  assert.match(await txt('#forecast'), /^(At your usual ₹[\d,]+ a day, \w+ ends at about ₹[\d,]+, ₹[\d,]+ (over|under) budget\.|The last day of \w+\.)/, `${tag} forecast`);
  assert.ok(await p.isVisible('#month-chart svg'), `${tag} month chart`);
  assert.equal(await p.locator('#latest .ent').count(), 5, `${tag} latest entries`);
  // the sections follow the money: each has a headline in words and its own figures
  assert.match(await txt('#h-in'), /^Pocket money (is due|is later than usual)/, `${tag} money in`);
  assert.doesNotMatch(await txt('#h-in'), /\d/, `${tag} money-in headline prints no figure`);
  assert.match(await txt('#h-out'), /^December (is heading over budget|should end within budget|is already over budget)$|^\w+ (is heading over budget|should end within budget|is already over budget)$/, `${tag} money out`);
  assert.equal(await txt('#h-save'), 'Both goals are behind pace', `${tag} saving`);
  assert.equal(await p.locator('#n-in .n').count(), 3, `${tag} money-in figures`);
  assert.equal(await p.locator('#n-out .n').count(), 2, `${tag} money-out figures`);
  assert.match(await txt('#n-save'), /Still to go₹3,800for two goals/, `${tag} saving figures`);
  await noHScroll('on load');

  // a chart row opens the matching history
  await p.click('#cat-chart .cb >> nth=0');
  await p.waitForFunction(() => !document.getElementById('s-history').hidden, null, { timeout: 3000 });
  assert.equal(await p.inputValue('#q-cat'), 'food');
  assert.ok((await rows()) > 0);
  assert.match(await txt('#hist-sum'), / of \d+/);
  await clearFilters();
  assert.ok(await p.isHidden('#hist-sum'));
  await noHScroll('history with sample');

  // start clean
  await tab('today');
  await p.click('#btn-clear-sample');
  assert.equal(await bal(), '₹0');
  assert.match(await txt('#h-today'), /blank page/i);
  assert.equal(await txt('#h-in'), 'Nothing has come in yet');
  assert.equal(await txt('#h-save'), 'Nothing to save for yet');
  assert.ok(await p.isHidden('#month-box'), 'no month chart without spending');
  assert.match(await txt('#fig-budget'), /₹0 of /, 'the budget stays when the sample goes');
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
  assert.equal(await bal(), '₹1,000');
  await add('40', 'food', { note: 'Samosa' });
  await add('99', 'shopping', { note: 'Pen set' });
  assert.equal(await bal(), '₹861');
  assert.equal(await rows(), 3);
  assert.match(await p.locator('#hist .ent').first().textContent(), /Pen set/);
  await p.click('#toast-action');
  assert.equal(await bal(), '₹960');
  await add('99', 'shopping', { note: 'Pen set' });
  assert.equal(await bal(), '₹861');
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
  assert.ok(await p.isHidden('#q-range'), 'all time closes the date range');
  await p.click('#q-when [data-w=week]'); assert.equal(await rows(), 3);
  await clearFilters();

  // F3: edit and delete from the row's sheet, with undo; every screen updates
  await p.click('#hist .ent:has-text("Samosa")');
  assert.equal(await txt('#e-title'), 'Edit entry');
  assert.equal(await p.inputValue('#f-amount'), '40');
  await p.fill('#f-amount', '50'); await p.click('#f-submit');
  assert.equal(await bal(), '₹851');
  await p.click('#hist .ent:has-text("Pen set")');
  await p.click('#f-delete');
  assert.equal(await bal(), '₹950');
  assert.equal(await rows(), 2);
  await p.click('#toast-action');
  assert.equal(await bal(), '₹851');
  await p.click('#hist .ent:has-text("Pen set")');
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
  // with nothing more pressing, the goal is the headline, and is not repeated as a brief item
  assert.equal(await txt('#h-today'), 'Cycle needs ₹100 a day', `${tag} goal headline`);
  assert.ok(!(await brief()).some((a) => a.includes('Save ₹100 a day')), `${tag} goal not repeated`);
  assert.equal(await p.$$eval('#goal-list .goal', (n) => n.length), 1);
  await p.click('#goal-list .goal button:has-text("Add savings")');
  assert.equal(await p.inputValue('#f-goal'), await p.getAttribute('#goal-list .goal', 'data-goal'));
  await p.fill('#f-amount', '200'); await p.click('#f-submit');
  assert.equal(await bal(), '₹750');
  assert.equal(await txt('#h-today'), 'Cycle needs ₹96 a day', `${tag} goal headline after saving`);
  assert.equal(await txt('#h-save'), 'Cycle is behind pace', `${tag} saving headline`);
  assert.match(await txt('#d-save'), /^Lately you put aside about ₹7 a day for it\.$/, `${tag} saving deck`);
  assert.equal(await p.getAttribute('#goal-list .meter[role=progressbar]', 'aria-valuenow'), '4');
  assert.match(await txt('#goal-list .g-amt'), /₹200 of ₹5,000 saved/);
  await noHScroll('after goal');

  // trends: the week's spending (savings are not spending)
  await tab('trends');
  assert.equal(await txt('#wk-tot'), '₹50');
  assert.ok(await p.$('#week-chart svg rect.col.now'), `${tag} today's bar`);
  await noHScroll('trends');

  // settings: budget, theme, legal pages
  await tab('settings');
  await p.fill('#b-amount', 'abc'); await p.click('#b-save');
  assert.match(await txt('#err-budget'), /./);
  await p.fill('#b-amount', '2000'); await p.click('#b-save');
  assert.match(await txt('#budget-now'), /2,000/);
  assert.match(await txt('#fig-budget'), /₹1,950 left.*₹50 of ₹2,000 spent/);
  await p.click('#btn-theme');
  assert.equal(await p.getAttribute('html', 'data-theme'), 'dark');
  assert.equal(await p.getAttribute('#set-theme button[data-v=dark]', 'aria-pressed'), 'true');
  await p.click('#set-theme button[data-v=system]');
  assert.equal(await p.getAttribute('html', 'data-theme'), null);
  assert.equal(await p.$$eval('a[href="../legal/?from=v3#terms"], a[href="../legal/?from=v3#privacy"]', (n) => n.length), 2);
  await noHScroll('settings');

  // F2: survives a reload, and the hash keeps the screen
  await p.reload();
  assert.equal(await bal(), '₹750');
  assert.ok(await p.evaluate(() => !document.getElementById('s-settings').hidden), `${tag} screen restored from hash`);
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
