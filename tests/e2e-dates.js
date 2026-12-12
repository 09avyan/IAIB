// Sample data must read the same whenever the app is opened: days or weeks later, across month and
// year ends, or with the clock set back. Run against every view: node tests/e2e-dates.js
const { chromium } = require('playwright');
const assert = require('node:assert/strict');

const BASE = process.env.BASE || 'http://localhost:8123/';
const VIEWS = (process.env.VIEWS || ',v2/,v3/,v4/,classic/').split(',');
const GOAL = 'Save ₹55 a day to reach your goal in 20 days.';
const SHARE = /Food & snacks (are|is) 45% of your spending\./i;
const DAYS = ['2026-12-27T21:00:00', '2027-01-01T00:30:00', '2027-03-01T09:00:00', '2028-02-29T12:00:00', '2026-11-20T08:00:00'];

(async () => {
  const browser = await chromium.launch();
  let failed = 0;
  for (const v of VIEWS) {
    const name = v || 'root';
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'Asia/Kolkata' });
    const p = await ctx.newPage();
    const errs = [];
    p.on('pageerror', (e) => errs.push(e.message));
    p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
    const text = () => p.evaluate(() => document.body.innerText.replace(/\s+/g, ' '));
    const stored = () => p.evaluate(() => JSON.parse(localStorage.getItem('moneywise:v1')));
    try {
      await p.clock.setFixedTime(new Date('2026-12-12T10:00:00+05:30'));
      await p.goto(BASE + v);
      await p.waitForTimeout(300);
      assert.ok((await text()).includes(GOAL), `${name} first visit goal alert`);
      assert.equal((await stored()).sampleAnchor, '2026-12-12', `${name} anchor saved`);
      // a real entry of the user's own, which must never move
      await p.evaluate(() => {
        const s = JSON.parse(localStorage.getItem('moneywise:v1'));
        s.entries.push({ id: 'mine', date: '2026-12-11', type: 'in', category: 'gift', amountPaise: 10000, note: 'Mine', createdAt: 9e12, updatedAt: 9e12 });
        localStorage.setItem('moneywise:v1', JSON.stringify(s));
      });
      for (const d of DAYS) {
        await p.clock.setFixedTime(new Date(d + '+05:30'));
        await p.reload();
        await p.waitForTimeout(250);
        const t = await text();
        const s = await stored();
        const day = d.slice(0, 10);
        assert.ok(t.includes(GOAL), `${name} ${day}: goal alert still 20 days`);
        assert.ok(SHARE.test(t) || v === 'v3/', `${name} ${day}: category share alert`);
        assert.equal(s.sampleAnchor, day, `${name} ${day}: anchor moved`);
        assert.ok(s.entries.filter((e) => e.sample).every((e) => e.date < day), `${name} ${day}: no future sample entries`);
        assert.equal(s.entries.find((e) => e.id === 'mine').date, '2026-12-11', `${name} ${day}: user entry kept its date`);
      }
      assert.deepEqual(errs, [], `${name}: console errors`);
      console.log('ok', name);
    } catch (e) {
      failed++;
      console.log('FAIL', name, e.message);
    }
    await ctx.close();
  }
  await browser.close();
  if (failed) { console.log(failed + ' view(s) failed'); process.exit(1); }
  console.log('PASS dates');
})();
