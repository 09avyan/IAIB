/* End-to-end checks for v2 Line (one timeline, no tabs). Run: node tests/e2e-v2.js [baseUrl]   (serve the repo first: python3 -m http.server 8123)
   Every brief feature: F1 validation, F2 newest-first + persistence, F3 edit/delete/undo, F4 search and filters,
   F5 goal + totals + charts + progress, F6 alerts (incl. date-based), at four screen sizes and two time zones. */
const { chromium } = require('playwright');
const assert = require('node:assert/strict');

const VIEWPORTS = [[360, 640], [390, 844], [768, 1024], [1280, 800]];
const TZS = ['Asia/Kolkata', 'America/Los_Angeles'];

async function run(browser, base, [w, h], tz) {
  const tag = `v2 ${w}x${h} ${tz}`;
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, timezoneId: tz, colorScheme: 'light' });
  const p = await ctx.newPage();
  const errs = [];
  p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  p.on('pageerror', (e) => errs.push(e.message));
  p.on('dialog', (d) => d.accept());
  await p.goto(base + 'v2/');

  const txt = async (s) => (await p.textContent(s)).trim();
  const balance = () => txt('#bal');
  const visible = (s) => p.isVisible(s);
  const noHScroll = async (when) => assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${tag}: horizontal scroll ${when}`);
  const dayISO = (n) => p.evaluate((k) => MW.core.addDays(MW.core.todayISO(), k), n);
  const alerts = () => p.$$eval('[data-alert]', (n) => n.filter((x) => x.offsetParent).map((x) => x.textContent));
  const rows = () => p.$$eval('#hist .ent', (n) => n.length);
  const openFind = async () => { if ((await p.getAttribute('#btn-find', 'aria-expanded')) !== 'true') await p.click('#btn-find'); };
  const clearFilters = async () => { if (await visible('#btn-clear-find')) await p.click('#btn-clear-find'); };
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

  // first visit: sample data, the brief's two example alerts, totals at Now, a marker for this month
  assert.equal(await balance(), '₹2,200', `${tag} sample balance`);
  const a0 = await alerts();
  assert.ok(a0.some((a) => a.includes('Save ₹55 a day to reach your goal in 20 days.')), `${tag} goal alert: ${a0}`);
  assert.ok(a0.some((a) => a.includes('Food & snacks are 45% of your spending.')), `${tag} share alert`);
  assert.ok(a0.some((a) => /This week \(last 7 days\) you spent/.test(a)), `${tag} week alert`);
  const eq = await txt('#eq');
  for (const v of ['₹8,300', '₹4,400', '₹1,700']) assert.ok(eq.includes(v), `${tag} totals ${v}: ${eq}`);
  assert.equal(await p.$$eval('#stops [data-goal]', (n) => n.map((x) => x.querySelector('h3').textContent).join(',')), 'Sports shoes,Headphones', `${tag} farthest goal on top`);
  assert.ok((await p.$$eval('.month', (n) => n.length)) >= 2, `${tag} month markers`);
  await noHScroll('on load');

  // far down the line, a button brings you back to now
  await p.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await p.waitForSelector('#btn-now', { state: 'visible', timeout: 3000 });
  await p.click('#btn-now');
  await p.waitForFunction(() => { const r = document.getElementById('now').getBoundingClientRect(); return r.top < innerHeight && r.bottom > 0; }, null, { timeout: 3000 });
  await p.waitForSelector('#btn-now', { state: 'hidden', timeout: 3000 });

  // a month's biggest category opens the matching entries; only matching days stay on the line
  await p.click('.month .mc >> nth=0');
  assert.equal(await p.inputValue('#q-cat'), 'food');
  assert.ok((await rows()) > 0);
  assert.ok(!(await visible('#now')), `${tag} now hides while filtered`);
  assert.equal(await p.getAttribute('#btn-find', 'aria-expanded'), 'true');
  await clearFilters();
  assert.ok(await visible('#now'));
  await p.click('#btn-find');
  assert.ok(!(await visible('#find')));
  await noHScroll('after filters');

  // start clean
  await p.click('#btn-clear-sample');
  assert.equal(await balance(), '₹0');
  assert.ok(await visible('#btn-first'), `${tag} empty state`);
  assert.ok(!(await visible('#week-box')));
  assert.equal(await rows(), 0);
  assert.ok((await alerts()).some((a) => a.includes('Set a savings goal')), `${tag} goal-none alert`);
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
  assert.equal(await balance(), '₹1,000');
  await add('40', 'food', { note: 'Samosa' });
  await add('99', 'shopping', { note: 'Pen set' });
  assert.equal(await balance(), '₹861');
  assert.equal(await rows(), 3);
  assert.match(await p.locator('#hist .ent').first().textContent(), /Pen set/);
  await p.click('#toast-action');
  assert.equal(await balance(), '₹960');
  await add('99', 'shopping', { note: 'Pen set' });
  assert.equal(await balance(), '₹861');
  assert.ok(await visible('#week-box'));
  await noHScroll('after entries');

  // F4: search and filters
  await openFind();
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
  await p.click('#btn-find');

  // F3: edit and delete from the row's sheet, with undo; the whole line updates
  await p.click('#hist .ent:has-text("Samosa")');
  assert.equal(await txt('#e-title'), 'Edit entry');
  assert.equal(await p.inputValue('#f-amount'), '40');
  await p.fill('#f-amount', '50'); await p.click('#f-submit');
  assert.equal(await balance(), '₹851');
  await p.click('#hist .ent:has-text("Pen set")');
  await p.click('#f-delete');
  assert.equal(await balance(), '₹950');
  assert.equal(await rows(), 2);
  await p.click('#toast-action');
  assert.equal(await balance(), '₹851');
  await p.click('#hist .ent:has-text("Pen set")');
  await p.click('#f-delete');
  assert.equal(await balance(), '₹950');

  // F5 + F6: a goal ahead, then savings towards it
  await p.click('#btn-goal');
  await p.click('#g-submit');
  assert.match(await txt('#err-g-target'), /Enter an amount/);
  assert.match(await txt('#err-g-deadline'), /Pick a target date/);
  await p.fill('#g-name', 'Cycle'); await p.fill('#g-target', '5000'); await p.fill('#g-deadline', await dayISO(0)); await p.click('#g-submit');
  assert.match(await txt('#err-g-deadline'), /future/);
  await p.fill('#g-deadline', await dayISO(50)); await p.click('#g-submit');
  assert.ok((await alerts()).some((a) => a.includes('Save ₹100 a day to reach your goal in 50 days.')), `${tag} new goal alert`);
  assert.equal(await p.$$eval('[data-goal]', (n) => n.length), 1);
  await p.click('[data-goal] button[aria-label^="Add savings to"]');
  assert.equal(await p.inputValue('#f-goal'), await p.getAttribute('[data-goal]', 'data-goal'));
  await p.fill('#f-amount', '200'); await p.click('#f-submit');
  assert.equal(await balance(), '₹750');
  assert.ok((await alerts()).some((a) => a.includes('Save ₹96 a day to reach your goal in 50 days.')), `${tag} goal alert after saving`);
  assert.equal(await p.getAttribute('[data-goal] [role=progressbar]', 'aria-valuenow'), '4');
  await p.click('[data-goal] [aria-label^="Edit goal"]');
  assert.equal(await txt('#g-title'), 'Edit goal');
  await p.fill('#g-target', '6000'); await p.click('#g-submit');
  assert.equal(await p.getAttribute('[data-goal] [role=progressbar]', 'aria-valuenow'), '3');
  const eq2 = await txt('#eq');
  for (const v of ['₹1,000', '₹50', '₹200']) assert.ok(eq2.includes(v), `${tag} totals show ${v}: ${eq2}`);
  await noHScroll('after goal');

  // F5: the 7-day chart opens a day
  await p.click('#week .wcol.today');
  assert.equal(await rows(), 2, `${tag} today's entries`);
  assert.equal(await p.getAttribute('#btn-find', 'aria-expanded'), 'true');
  await p.click('#btn-find');
  assert.equal(await rows(), 3);

  // settings: budget (then shown on this month's marker), theme, legal pages
  await p.click('#btn-settings');
  await p.waitForFunction(() => !document.getElementById('s-settings').hidden);
  assert.ok(!(await visible('#btn-add')), `${tag} no add button in settings`);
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
  await p.click('#s-settings .back');
  await p.waitForFunction(() => !document.getElementById('s-line').hidden);
  assert.match(await txt('.month .m-sum'), /₹50 of your ₹2,000 budget/);

  // F2: survives a reload, and the hash keeps the screen
  await p.click('#btn-settings');
  await p.reload();
  assert.ok(await p.evaluate(() => !document.getElementById('s-settings').hidden), `${tag} screen restored from hash`);
  await p.click('#s-settings .back');
  await p.waitForFunction(() => !document.getElementById('s-line').hidden);
  assert.equal(await rows(), 3);
  assert.equal(await balance(), '₹750');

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
