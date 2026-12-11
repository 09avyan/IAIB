/* End-to-end checks for v3 "The Pocket Times" (newspaper view).
   Run: node tests/e2e-v3.js [baseUrl]   (serve the repo first: python3 -m http.server 8123) */
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const BASE = (process.argv[2] || 'http://localhost:8123/') + 'v3/';

const VIEWPORTS = [[360, 640], [390, 844], [768, 1024], [1280, 800]];
const TZS = ['Asia/Kolkata', 'America/Los_Angeles'];

async function run(browser, [w, h], tz) {
  const tag = `v3 ${w}x${h} ${tz}`;
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, timezoneId: tz });
  const p = await ctx.newPage();
  const errs = [];
  p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  p.on('pageerror', (e) => errs.push(e.message));
  p.on('dialog', (d) => d.accept());
  await p.goto(BASE);

  const txt = async (s) => (await p.textContent(s)).trim();
  const noHScroll = async (when) => assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${tag}: horizontal scroll ${when}`);
  const tick = (k) => p.evaluate((key) => { const li = [...document.querySelectorAll('#ticker li')].find((x) => x.querySelector('.tk-k').textContent === key); return li ? li.querySelector('.tk-v').textContent.trim() : null; }, k);
  const dayISO = (n) => p.evaluate((k) => MW.core.addDays(MW.core.todayISO(), k), n);
  const notices = () => p.$$eval('#notice-list .notice', (n) => n.map((x) => x.textContent));
  const ads = () => p.$$eval('#ads .ad', (n) => n.length);
  const file = async (amount, category, opts = {}) => {
    await p.click(opts.type === 'in' ? 'label[for=f-in]' : 'label[for=f-out]');
    await p.selectOption('#f-category', category);
    if (opts.goal) await p.selectOption('#f-goal', { label: opts.goal });
    await p.fill('#f-amount', amount);
    await p.fill('#f-date', opts.date || await dayISO(0));
    await p.fill('#f-note', opts.note || '');
    await p.click('#f-submit');
  };

  // first edition: sample data and the brief's two example alerts, as the lead and as notices
  const n0 = await notices();
  assert.ok(n0.some((a) => a.includes('Save ₹55 a day to reach your goal in 20 days.')), `${tag} goal notice: ${n0}`);
  assert.ok(n0.some((a) => a.includes('Food & snacks are 45% of your spending.')), `${tag} share notice`);
  assert.match(await txt('#lead-h'), /45%/);
  await noHScroll('on load');

  // a chart row opens the matching classifieds
  await p.click('#cat-chart .hb >> nth=0');
  assert.equal(await p.inputValue('#q-category'), 'food');
  assert.ok((await ads()) > 0);
  await p.click('#q-clear');

  // start clean
  await p.click('#btn-clear-sample');
  assert.equal(await tick('Balance'), '₹0');
  assert.equal(await ads(), 0);
  await noHScroll('empty');

  // F1: validation
  await p.click('#f-submit');
  assert.match(await txt('#err-amount'), /Enter an amount/);
  assert.match(await txt('#err-category'), /Pick a category/);
  await p.selectOption('#f-category', 'food');
  for (const [v, re] of [['-5', /negative/], ['0', /more than/], ['abc', /Use a number/], ['12.345', /Use a number/], ['999999', /more than/]]) {
    await p.fill('#f-amount', v); await p.click('#f-submit');
    assert.match(await txt('#err-amount'), re, `${tag} amount ${v}`);
  }
  await p.fill('#f-amount', '20'); await p.fill('#f-date', ''); await p.click('#f-submit');
  assert.match(await txt('#err-date'), /Pick a date/);
  await p.fill('#f-date', await dayISO(1)); await p.click('#f-submit');
  assert.match(await txt('#err-date'), /future/);
  assert.equal(await ads(), 0, 'invalid entries must not be saved');

  // F1 + F2: valid reports, newest first
  await file('1000', 'pocket', { type: 'in', date: await dayISO(-1), note: 'Weekly pocket money' });
  assert.equal(await tick('Balance'), '₹1,000');
  await file('40', 'food', { note: 'Samosa' });
  await file('99', 'shopping', { note: 'Pen set' });
  assert.equal(await tick('Balance'), '₹861');
  assert.equal(await ads(), 3);
  assert.match(await p.locator('#ads .ad').first().textContent(), /Pen set/);
  // undo the last report from the toast
  await p.click('#toast-action');
  assert.equal(await tick('Balance'), '₹960');
  await file('99', 'shopping', { note: 'Pen set' });
  assert.equal(await tick('Balance'), '₹861');
  await noHScroll('after reports');

  // F4: search and filters
  await p.fill('#q-search', 'samosa'); assert.equal(await ads(), 1);
  await p.click('#q-clear'); assert.equal(await ads(), 3);
  await p.selectOption('#q-category', 'food'); assert.equal(await ads(), 1);
  await p.click('#q-clear');
  await p.selectOption('#q-type', 'in'); assert.equal(await ads(), 1);
  await p.click('#q-clear');
  await p.fill('#q-from', await dayISO(0)); await p.dispatchEvent('#q-from', 'change');
  assert.equal(await ads(), 2, `${tag} from today`);
  await p.fill('#q-to', await dayISO(-1)); await p.dispatchEvent('#q-to', 'change');
  assert.match(await txt('#err-filter'), /./, `${tag} from after to`);
  await p.click('#q-clear');

  // F3: correct and retract, with undo; the whole paper updates
  await p.click('#ads .ad:has-text("Samosa") a:has-text("Correct"), #ads .ad:has-text("Samosa") button:has-text("Correct")');
  assert.equal(await txt('#f-submit'), 'File correction');
  await p.fill('#f-amount', '50'); await p.click('#f-submit');
  assert.equal(await tick('Balance'), '₹851');
  await p.click('#ads .ad:has-text("Pen set") a:has-text("Retract"), #ads .ad:has-text("Pen set") button:has-text("Retract")');
  assert.equal(await tick('Balance'), '₹950');
  assert.equal(await ads(), 2);
  await p.click('#toast-action');
  assert.equal(await tick('Balance'), '₹851');
  await p.click('#ads .ad:has-text("Pen set") a:has-text("Retract"), #ads .ad:has-text("Pen set") button:has-text("Retract")');
  assert.equal(await tick('Balance'), '₹950');

  // F5 + F6: a goal, then savings towards it
  await p.click('#goal-coupon summary');
  await p.click('#g-submit');
  assert.match(await txt('#err-g-target'), /Enter an amount/);
  assert.match(await txt('#err-g-deadline'), /Pick a target date/);
  await p.fill('#g-name', 'Cycle'); await p.fill('#g-target', '5000'); await p.fill('#g-deadline', await dayISO(0)); await p.click('#g-submit');
  assert.match(await txt('#err-g-deadline'), /future/);
  await p.fill('#g-deadline', await dayISO(50)); await p.click('#g-submit');
  assert.ok((await notices()).some((a) => a.includes('Save ₹100 a day to reach your goal in 50 days.')), `${tag} new goal notice`);
  assert.equal(await p.$$eval('#wanted .ad-box', (n) => n.length), 1);
  await file('200', 'savings', { goal: 'Cycle' });
  assert.equal(await tick('Balance'), '₹750');
  assert.ok((await notices()).some((a) => a.includes('Save ₹96 a day to reach your goal in 50 days.')), `${tag} goal notice after saving`);
  assert.equal(await p.getAttribute('#wanted .thermo[role=progressbar]', 'aria-valuenow'), '4');
  await noHScroll('after goal');

  // budget validation
  await p.fill('#b-amount', 'abc'); await p.click('#budget-form button[type=submit]');
  assert.match(await txt('#err-budget'), /./);
  await p.fill('#b-amount', '2000'); await p.click('#budget-form button[type=submit]');
  assert.match(await txt('#budget-view'), /2,000/);

  // F2: survives a reload
  await p.reload();
  assert.equal(await tick('Balance'), '₹750');
  assert.equal(await ads(), 3);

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
