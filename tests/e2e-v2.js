/* End-to-end checks for v2 "Gullak" (chat view).
   Run: node tests/e2e-v2.js [baseUrl]   (serve the repo first: python3 -m http.server 8123) */
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const BASE = (process.argv[2] || 'http://localhost:8123/') + 'v2/';

const VIEWPORTS = [[360, 640], [390, 844], [768, 1024], [1280, 800]];
const TZS = ['Asia/Kolkata', 'America/Los_Angeles'];

async function run(browser, [w, h], tz) {
  const tag = `v2 ${w}x${h} ${tz}`;
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, timezoneId: tz });
  const p = await ctx.newPage();
  const errs = [];
  p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  p.on('pageerror', (e) => errs.push(e.message));
  p.on('dialog', (d) => d.accept());
  await p.goto(BASE);

  const txt = async (s) => (await p.textContent(s)).trim();
  const noHScroll = async (when) => assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${tag}: horizontal scroll ${when}`);
  const say = async (s) => { await p.fill('#msg', s); await p.press('#msg', 'Enter'); };
  const status = () => txt('#status');
  const dayISO = (n) => p.evaluate((k) => MW.core.addDays(MW.core.todayISO(), k), n);

  // first visit: sample data and the brief's two example alerts
  const alerts = await p.$$eval('.alert', (n) => n.map((x) => x.textContent));
  assert.ok(alerts.some((a) => a.includes('Save ₹55 a day to reach your goal in 20 days.')), `${tag} goal alert: ${alerts}`);
  assert.ok(alerts.some((a) => a.includes('Food & snacks are 45% of your spending.')), `${tag} share alert`);
  await noHScroll('on load');

  // a question answered from the data
  await say('where did my money go?');
  await p.waitForSelector('.m.them:not(.brief) .donut');
  await noHScroll('after answer');

  // start clean
  await p.click('#btn-clear-sample');
  assert.equal(await status(), 'Empty and hungry for coins');

  // F1: the form validates
  await p.click('#btn-form');
  await p.click('#e-submit');
  assert.match(await txt('#e-err-amount'), /Enter an amount/);
  assert.match(await txt('#e-err-category'), /Pick a category/);
  await p.click('label[for=e-cat-food]');
  for (const [v, re] of [['-5', /negative/], ['0', /more than/], ['abc', /Use a number/], ['12.345', /Use a number/], ['999999', /more than/]]) {
    await p.fill('#e-amount', v); await p.click('#e-submit');
    assert.match(await txt('#e-err-amount'), re, `${tag} amount ${v}`);
  }
  await p.fill('#e-amount', '20');
  await p.fill('#e-date', await dayISO(1)); await p.click('#e-submit');
  assert.match(await txt('#e-err-date'), /future/, `${tag} future date`);
  await p.fill('#e-note', 'x'.repeat(101)); await p.fill('#e-date', await dayISO(0)); await p.click('#e-submit');
  assert.match(await txt('#e-err-note'), /100/, `${tag} long note`);
  await p.keyboard.press('Escape');
  assert.equal(await p.evaluate(() => JSON.parse(localStorage.getItem('moneywise:v1')).entries.length), 0, 'invalid entries must not be saved');

  // F1 through the chat: plain sentences
  await say('got 1000 pocket money yesterday');
  await p.waitForFunction(() => document.querySelector('#status').textContent.includes('₹1,000 left'));
  await say('40 samosa');
  await p.waitForFunction(() => document.querySelector('#status').textContent.includes('₹960 left'));
  await say('40 chai 31 feb');
  assert.match(await p.locator('.m.err').last().textContent(), /date doesn.t exist/, `${tag} impossible date`);
  await say('99 something');
  await p.click('.pick .chip.cat:has-text("Shopping")');
  await p.waitForFunction(() => document.querySelector('#status').textContent.includes('₹861 left'));
  await noHScroll('after chat entries');

  // F2 + F4: history sheet, newest first, filters and search
  await p.click('#btn-ledger');
  const rows = () => p.$$eval('#l-list .l-row', (n) => n.length);
  assert.equal(await rows(), 3);
  assert.match(await p.locator('#l-list .l-row').first().textContent(), /Shopping/, `${tag} newest first`);
  await p.fill('#l-q', 'samosa'); assert.equal(await rows(), 1);
  await p.click('#l-clear'); assert.equal(await rows(), 3);
  await p.selectOption('#l-cat', 'food'); assert.equal(await rows(), 1);
  await p.click('#l-clear');
  await p.click('#l-type button[data-t=in]'); assert.equal(await rows(), 1);
  await p.click('#l-clear');
  await p.fill('#l-from', await dayISO(0)); await p.dispatchEvent('#l-from', 'change');
  await p.fill('#l-to', await dayISO(-1)); await p.dispatchEvent('#l-to', 'change');
  assert.match(await txt('#l-err'), /./, `${tag} from after to`);
  await p.click('#l-clear');
  await noHScroll('history open');

  // F3: edit and delete with undo, everything updates at once
  await p.click('#l-list button[aria-label^="Edit Food"]');
  await p.fill('#e-amount', '50'); await p.click('#e-submit');
  await p.waitForFunction(() => document.querySelector('#status').textContent.includes('₹851 left'));
  await p.click('#l-list button[aria-label^="Delete Shopping"]');
  await p.waitForFunction(() => document.querySelector('#status').textContent.includes('₹950 left'));
  assert.equal(await rows(), 2);
  await p.click('#toast-action');
  await p.waitForFunction(() => document.querySelector('#status').textContent.includes('₹851 left'));
  await p.click('#l-list button[aria-label^="Delete Shopping"]');
  await p.waitForFunction(() => document.querySelector('#status').textContent.includes('₹950 left'));
  await p.keyboard.press('Escape');

  // F5 + F6: a goal through the form, then savings towards it
  await p.click('#menu summary'); await p.click('#m-goal');
  await p.click('#g-submit');
  assert.match(await txt('#g-err-target'), /Enter an amount/); assert.match(await txt('#g-err-deadline'), /./);
  await p.fill('#g-name', 'Cycle'); await p.fill('#g-target', '5000');
  await p.fill('#g-deadline', await dayISO(0)); await p.click('#g-submit');
  assert.match(await txt('#g-err-deadline'), /future|after/, `${tag} goal deadline today`);
  await p.fill('#g-deadline', await dayISO(50)); await p.click('#g-submit');
  await p.waitForFunction(() => [...document.querySelectorAll('.alert')].some((a) => a.textContent.includes('Save ₹100 a day to reach your goal in 50 days.')));
  await say('saved 200 for cycle');
  await p.waitForFunction(() => document.querySelector('#status').textContent.includes('₹750 left'));
  await p.waitForFunction(() => [...document.querySelectorAll('.alert')].some((a) => a.textContent.includes('Save ₹96 a day to reach your goal in 50 days.')));
  const bar = await p.getAttribute('.prog[role=progressbar]', 'aria-valuenow');
  assert.equal(bar, '4', `${tag} goal progress`);
  await noHScroll('after goal');

  // F2: survives a reload
  await p.reload();
  assert.match(await status(), /₹750 left/);
  assert.equal(await p.evaluate(() => JSON.parse(localStorage.getItem('moneywise:v1')).entries.length), 3);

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
