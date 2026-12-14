/* End-to-end checks for the main app (Ruler design, at the root), driven by tests/e2e-home.js.
   `view` says where each screen lives and how to read the balance.
   Every brief feature is exercised: F1 validation, F2 newest-first + persistence, F3 edit/delete/undo,
   F4 search and filters, F5 goal + totals + charts + progress, F6 alerts (incl. date-based). */
const { chromium } = require('playwright');
const assert = require('node:assert/strict');

const VIEWPORTS = [[360, 640], [390, 844], [768, 1024], [1280, 800]];
const TZS = ['Asia/Kolkata', 'America/Los_Angeles'];

async function run(browser, view, base, [w, h], tz) {
  const tag = `${view.name} ${w}x${h} ${tz}`;
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, timezoneId: tz, colorScheme: 'light' });
  const p = await ctx.newPage();
  const errs = [];
  p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  p.on('pageerror', (e) => errs.push(e.message));
  p.on('dialog', (d) => d.accept());
  await p.goto(base + view.path);

  const txt = async (s) => (await p.textContent(s)).trim();
  const balance = () => txt(view.balance);
  const noHScroll = async (when) => assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${tag}: horizontal scroll ${when}`);
  const dayISO = (n) => p.evaluate((k) => MW.core.addDays(MW.core.todayISO(), k), n);
  const alerts = () => p.$$eval('#alerts .al', (n) => n.map((x) => x.textContent));
  const rows = () => p.$$eval('#hist .ent', (n) => n.length);
  const tab = async (name) => {
    await p.click(name === 'settings' ? '#btn-settings' : `#tabs a[data-tab=${name}]`);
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
    await p.fill('#f-amount', amount);
    await p.fill('#f-date', opts.date || await dayISO(0));
    await p.fill('#f-note', opts.note || '');
    await p.click('#f-submit');
  };
  const sheetOpen = () => p.evaluate(() => document.getElementById('sheet-entry').open);

  // first visit: sample data and the brief's two example alerts
  assert.equal(await balance(), '₹2,200', `${tag} sample balance`);
  const a0 = await alerts();
  assert.ok(a0.some((a) => a.includes('Save ₹55 a day to reach your goal in 20 days.')), `${tag} goal alert: ${a0}`);
  assert.ok(a0.some((a) => a.includes('Food & snacks are 45% of your spending.')), `${tag} share alert`);
  await noHScroll('on load');

  // stats: the biggest category opens the matching entries
  await tab(view.stats);
  await p.click('#cat-p button[data-p=all]');
  assert.match(await txt('#cbars .cb >> nth=0'), /Food & snacks.*45%/);
  await p.click('#cbars .cb >> nth=0');
  await p.waitForFunction((t) => !document.getElementById('s-' + t).hidden, view.feed, { timeout: 3000 });
  assert.equal(await p.inputValue('#q-cat'), 'food');
  assert.ok((await rows()) > 0);
  await clearFilters();
  await noHScroll('feed with sample');

  // start clean
  await tab(view.home || 'home');
  await p.click('#btn-clear-sample');
  assert.equal(await balance(), '₹0');
  assert.ok(await p.isVisible('#btn-first'), `${tag} empty state`);
  await tab(view.feed);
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
  await noHScroll('after entries');

  // F4: search and filters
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

  // F3: edit and delete from the row's sheet, with undo; every screen updates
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

  // F5 + F6: a goal, then savings towards it
  await tab(view.goals);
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
  await noHScroll('after goal');

  // F5: totals live in one place; the week chart opens a day
  await tab(view.stats);
  await p.click('#cat-p button[data-p=all]');
  const totals = await txt(view.totals);
  for (const v of ['₹1,000', '₹50', '₹200']) assert.ok(totals.includes(v), `${tag} totals show ${v}: ${totals}`);
  if (view.stats !== 'home') await tab(view.stats);
  await p.click('#week .wcol.today');
  await p.waitForFunction((t) => !document.getElementById('s-' + t).hidden, view.feed);
  assert.equal(await rows(), 2, `${tag} today's entries`);
  await clearFilters();
  if (view.extra) await view.extra(p, tab, tag);

  // settings: budget, theme, legal pages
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
  const lp = view.path ? '../legal/?from=' + view.path.replace('/', '') : 'legal/?from=home';
  assert.equal(await p.$$eval(`a[href="${lp}#terms"], a[href="${lp}#privacy"]`, (n) => n.length), 2);
  await noHScroll('settings');

  // F2: survives a reload, and the hash keeps the screen
  await tab(view.feed);
  await p.reload();
  assert.ok(await p.evaluate((t) => !document.getElementById('s-' + t).hidden, view.feed), `${tag} screen restored from hash`);
  assert.equal(await rows(), 3);
  await tab(view.home || 'home');
  assert.equal(await balance(), '₹750');

  assert.deepEqual(errs, [], `${tag} console errors`);
  await ctx.close();
  console.log('ok', tag);
}

module.exports = function main(view) {
  const base = process.argv[2] || 'http://localhost:8123/';
  (async () => {
    const browser = await chromium.launch();
    try {
      for (const vp of VIEWPORTS) for (const tz of TZS) await run(browser, view, base, vp, tz);
      // storage blocked (private mode, cookies off): the app still runs and says entries won't be kept
      const ctx = await browser.newContext({ viewport: { width: 360, height: 640 } });
      await ctx.addInitScript(() => { Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('blocked', 'SecurityError'); } }); });
      const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
      await p.goto(base.replace(/\/?$/, '/') + view.path);
      assert.ok(await p.isVisible('#note-storage'), `${view.name} storage-blocked note`);
      assert.deepEqual(errs, [], `${view.name} storage-blocked errors`);
      await ctx.close();
      console.log('ok', view.name, 'storage blocked');
    } finally { await browser.close(); }
  })().catch((e) => { console.error(e); process.exit(1); });
};
