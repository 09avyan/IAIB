/* End-to-end checks for v4 Check (decide before you spend). Run: node tests/e2e-v4.js [baseUrl]   (serve the repo first: python3 -m http.server 8123)
   The check itself (keypad, verdicts, log, skip), then every brief feature: F1 validation, F2 newest-first + persistence,
   F3 edit/delete/undo, F4 search and filters, F5 goal + totals + charts + progress, F6 alerts (incl. date-based). */
const { chromium } = require('playwright');
const assert = require('node:assert/strict');

const VIEWPORTS = [[360, 640], [390, 844], [768, 1024], [1280, 800]];
const TZS = ['Asia/Kolkata', 'America/Los_Angeles'];

async function run(browser, base, [w, h], tz) {
  const tag = `v4 ${w}x${h} ${tz}`;
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, timezoneId: tz, colorScheme: 'light' });
  const p = await ctx.newPage();
  const errs = [];
  p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  p.on('pageerror', (e) => errs.push(e.message));
  p.on('dialog', (d) => d.accept());
  await p.goto(base + 'v4/');

  const txt = async (s) => (await p.textContent(s)).trim();
  const balance = async () => { await tab('check'); return txt('#v-rows [data-row=bal] .vr-v b'); };
  const noHScroll = async (when) => assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${tag}: horizontal scroll ${when}`);
  const dayISO = (n) => p.evaluate((k) => MW.core.addDays(MW.core.todayISO(), k), n);
  const alerts = () => p.$$eval('#alerts .al', (n) => n.map((x) => x.textContent));
  const rows = () => p.$$eval('#hist .ent', (n) => n.length);
  const tab = async (name) => {
    if (await p.evaluate((t) => !document.getElementById('s-' + t).hidden, name)) return;
    await p.click(name === 'settings' ? '#btn-settings' : `#tabs a[data-tab=${name}]`);
    await p.waitForFunction((t) => !document.getElementById('s-' + t).hidden, name);
  };
  const keys = async (s) => { for (const k of s) await p.click(`#keypad [data-k="${k}"]`); };
  const clearAmount = async () => { while ((await p.inputValue('#c-amount')) !== '') await p.click('#keypad [data-k=del]'); };
  const verdict = () => txt('#v-word');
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
    await p.fill('#f-amount', amount);
    await p.fill('#f-date', opts.date || await dayISO(0));
    await p.fill('#f-note', opts.note || '');
    await p.click('#f-submit');
  };
  const sheetOpen = () => p.evaluate(() => document.getElementById('sheet-entry').open);

  // first visit: sample data, where you stand, and the brief's two example alerts
  assert.equal(await balance(), '₹2,200', `${tag} sample balance`);
  const a0 = await alerts();
  assert.ok(a0.some((a) => a.includes('Save ₹55 a day to reach your goal in 20 days.')), `${tag} goal alert: ${a0}`);
  assert.ok(a0.some((a) => a.includes('Food & snacks are 45% of your spending.')), `${tag} share alert`);
  assert.match(await txt('#v-rows [data-row=budget]'), /₹815.*of ₹1,800/);
  await noHScroll('on load');

  // the check: the panel answers as you type
  await keys('150');
  assert.equal(await p.inputValue('#c-amount'), '150');
  assert.equal(await verdict(), 'Fits', `${tag} no category yet`);
  await p.click('label[for=c-cat-food]');
  assert.equal(await verdict(), 'Think twice');
  assert.match(await txt('#v-why'), /Food & snacks would be 47% of your spending/);
  assert.match(await txt('#v-rows [data-row=bal]'), /₹2,200.*₹2,050/);
  assert.match(await txt('#v-rows [data-row=goal]'), /Headphones.*3 days of saving/);
  await p.click('label[for=c-cat-books]');
  assert.equal(await verdict(), 'Fits');
  assert.ok(await p.isHidden('#alerts'), 'alerts make way for the answer');
  await keys('0');
  assert.equal(await p.inputValue('#c-amount'), '1,500');
  assert.equal(await verdict(), 'Over budget', `${tag} 1,500 breaks the budget`);
  assert.match(await txt('#v-why'), /₹515 over your \w+ budget/);
  await keys('00');
  assert.equal(await verdict(), "Can't afford it");
  assert.match(await txt('#v-why'), /₹1,47,800 short/);
  const wide = await p.$eval('#c-amount', (e) => parseFloat(e.style.fontStretch));
  assert.ok(wide < 118, `${tag} long amounts narrow (${wide})`);
  await keys('9'); // a 7th digit is refused
  assert.equal(await p.inputValue('#c-amount'), '1,50,000');
  await clearAmount();
  assert.equal(await verdict(), 'Where you stand');
  // physical keyboard, then log it, with undo
  await p.evaluate(() => document.activeElement && document.activeElement.blur());
  await p.keyboard.type('120');
  assert.equal(await p.inputValue('#c-amount'), '120');
  await p.click('#c-log');
  assert.equal(await balance(), '₹2,080');
  assert.equal(await p.inputValue('#c-amount'), '');
  await p.click('#toast-action');
  assert.equal(await balance(), '₹2,200');
  // skip it: nothing is logged, Stats remembers
  await keys('300'); await p.click('label[for=c-cat-shopping]'); await p.click('#c-skip');
  assert.equal(await balance(), '₹2,200');
  await tab('stats');
  assert.match(await txt('#checks'), /You skipped ₹300 across 1 purchase/);
  await noHScroll('check flows');

  // stats: totals live here; the biggest category opens the matching entries
  const flow = await txt('#flow');
  for (const v of ['₹8,300', '₹4,400', '₹1,700']) assert.ok(flow.includes(v), `${tag} totals ${v}`);
  await p.click('#cat-p button[data-p=all]');
  assert.match(await txt('#cbars .cb >> nth=0'), /Food & snacks.*45%/);
  await p.click('#cbars .cb >> nth=0');
  await p.waitForFunction(() => !document.getElementById('s-history').hidden, null, { timeout: 3000 });
  assert.equal(await p.inputValue('#q-cat'), 'food');
  assert.ok((await rows()) > 0);
  await clearFilters();

  // start clean
  await tab('check');
  await p.click('#btn-clear-sample');
  assert.equal(await balance(), '₹0');
  assert.ok((await alerts()).some((a) => a.includes('Add your first entry')), `${tag} empty state`);
  await tab('history');
  assert.equal(await rows(), 0);
  await noHScroll('empty');

  // F1: validation, on the check and in the full sheet
  await tab('check');
  await p.click('#c-log');
  assert.match(await txt('#c-err'), /Enter an amount/);
  await keys('50'); await p.click('#c-log');
  assert.match(await txt('#c-err-cat'), /Pick what/);
  await clearAmount();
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
  await tab('history');
  assert.equal(await rows(), 0, 'invalid entries must not be saved');

  // F1 + F2: valid entries, newest first, with undo
  await tab('check');
  await add('1000', 'pocket', { type: 'in', date: await dayISO(-1), note: 'Weekly pocket money' });
  assert.ok(!(await sheetOpen()), 'sheet closes after save');
  assert.equal(await balance(), '₹1,000');
  await add('40', 'food', { note: 'Samosa' });
  await add('99', 'shopping', { note: 'Pen set' });
  assert.equal(await balance(), '₹861');
  await tab('history');
  assert.equal(await rows(), 3);
  assert.match(await p.locator('#hist .ent').first().textContent(), /Pen set/);
  await p.click('#toast-action');
  assert.equal(await balance(), '₹960');
  await add('99', 'shopping', { note: 'Pen set' });
  assert.equal(await balance(), '₹861');
  await noHScroll('after entries');

  // F4: search and filters
  await tab('history');
  await p.fill('#q', 'samosa'); assert.equal(await rows(), 1);
  assert.match(await txt('#hist-sum'), /1 of 3/);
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

  // F3: edit and delete from the row's sheet, with undo
  await p.click('#hist .ent:has-text("Samosa")');
  assert.equal(await txt('#e-title'), 'Edit entry');
  assert.equal(await p.inputValue('#f-amount'), '40');
  await p.fill('#f-amount', '50'); await p.click('#f-submit');
  assert.equal(await balance(), '₹851');
  await tab('history');
  await p.click('#hist .ent:has-text("Pen set")');
  await p.click('#f-delete');
  assert.equal(await rows(), 2);
  assert.equal(await balance(), '₹950');
  await p.click('#toast-action');
  assert.equal(await balance(), '₹851');
  await tab('history');
  await p.click('#hist .ent:has-text("Pen set")');
  await p.click('#f-delete');
  assert.equal(await balance(), '₹950');

  // F5 + F6: a goal, savings towards it, and the check now counts it
  await tab('goals');
  await p.click('#btn-goal');
  await p.click('#g-submit');
  assert.match(await txt('#err-g-target'), /Enter an amount/);
  assert.match(await txt('#err-g-deadline'), /Pick a target date/);
  await p.fill('#g-name', 'Cycle'); await p.fill('#g-target', '5000'); await p.fill('#g-deadline', await dayISO(0)); await p.click('#g-submit');
  assert.match(await txt('#err-g-deadline'), /future/);
  await p.fill('#g-deadline', await dayISO(50)); await p.click('#g-submit');
  assert.equal(await p.$$eval('[data-goal]', (n) => n.length), 1);
  await p.click('[data-goal] button[aria-label^="Add savings to"]');
  assert.equal(await p.inputValue('#f-goal'), await p.getAttribute('[data-goal]', 'data-goal'));
  await p.fill('#f-amount', '200'); await p.click('#f-submit');
  assert.equal(await p.getAttribute('[data-goal] [role=progressbar]', 'aria-valuenow'), '4');
  await p.click('[data-goal] [aria-label^="Edit goal"]');
  assert.equal(await txt('#g-title'), 'Edit goal');
  await p.fill('#g-target', '6000'); await p.click('#g-submit');
  assert.equal(await p.getAttribute('[data-goal] [role=progressbar]', 'aria-valuenow'), '3');
  assert.equal(await balance(), '₹750');
  assert.ok((await alerts()).some((a) => a.includes('Save ₹116 a day to reach your goal in 50 days.')), `${tag} goal alert after saving`);
  await keys('232'); await p.click('label[for=c-cat-fun]');
  assert.match(await txt('#v-rows [data-row=goal]'), /Cycle.*2 days of saving/);
  await clearAmount(); await p.click('label[for=c-cat-fun]');
  await noHScroll('after goal');

  // F5: totals in Stats; the week chart opens a day
  await tab('stats');
  const totals = await txt('#flow');
  for (const v of ['₹1,000', '₹50', '₹200']) assert.ok(totals.includes(v), `${tag} totals show ${v}: ${totals}`);
  await p.click('#week .wcol.today');
  await p.waitForFunction(() => !document.getElementById('s-history').hidden);
  assert.equal(await rows(), 2, `${tag} today's entries`);
  await clearFilters();

  // settings: budget (then on the check), theme, legal pages
  await tab('settings');
  await p.fill('#b-amount', 'abc'); await p.click('#b-save');
  assert.match(await txt('#err-budget'), /./);
  await p.fill('#b-amount', '2000'); await p.click('#b-save');
  assert.match(await txt('#budget-now'), /2,000/);
  await p.click('#btn-theme');
  assert.equal(await p.getAttribute('html', 'data-theme'), 'dark');
  assert.equal(await p.getAttribute('#set-theme button[data-v=dark]', 'aria-pressed'), 'true');
  await p.click('#set-theme button[data-v=system]');
  assert.equal(await p.getAttribute('html', 'data-theme'), null);
  assert.equal(await p.$$eval('a[href="../legal/?from=v4#terms"], a[href="../legal/?from=v4#privacy"]', (n) => n.length), 2);
  await noHScroll('settings');
  await tab('check');
  assert.match(await txt('#v-rows [data-row=budget]'), /₹50.*of ₹2,000/);

  // F2: survives a reload, and the hash keeps the screen
  await tab('history');
  await p.reload();
  assert.ok(await p.evaluate(() => !document.getElementById('s-history').hidden), `${tag} screen restored from hash`);
  assert.equal(await rows(), 3);
  assert.equal(await balance(), '₹750');
  await tab('stats');
  assert.match(await txt('#checks'), /₹300/, `${tag} skips survive a reload`);

  assert.deepEqual(errs, [], `${tag} console errors`);
  await ctx.close();
  console.log('ok', tag);
}

(async () => {
  const base = process.argv[2] || 'http://localhost:8123/';
  const browser = await chromium.launch();
  try {
    for (const vp of VIEWPORTS) for (const tz of TZS) await run(browser, base, vp, tz);
  } finally { await browser.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
