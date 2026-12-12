/* End-to-end checks for v2 "Month" (the calendar). Run: node tests/e2e-v2.js [baseUrl]   (serve the repo first: python3 -m http.server 8123) */
const assert = require('node:assert/strict');
require('./e2e-app.js')({
  name: 'v2', path: 'v2/', home: 'month', balance: '#bal', feed: 'list', goals: 'goals', stats: 'stats', totals: '#totals',
  async extra(p, tab, tag) {
    // the calendar: today's cell is marked, picking a day lists its entries, and Add to this day presets the date
    await tab('month');
    assert.equal(await p.getAttribute('#cal .day.today', 'aria-current'), 'date', `${tag} today marked`);
    assert.match(await p.getAttribute('#cal .day.today', 'aria-label'), /spent ₹50/, `${tag} today's spend on the cell`);
    assert.equal(await p.$$eval('#dayp .ent', (n) => n.length), 2, `${tag} today's entries under the calendar`);
    const yday = await p.evaluate(() => MW.core.addDays(MW.core.todayISO(), -1));
    await p.click(`#cal .day[data-d="${yday}"]`);
    assert.equal(await p.$$eval('#dayp .ent', (n) => n.length), 1, `${tag} yesterday's entry`);
    await p.click('#dayp .tl');
    assert.equal(await p.inputValue('#f-date'), yday, `${tag} add to this day`);
    await p.click('#sheet-entry [data-close]');
    // months turn, Today returns
    await p.click('#cal-prev');
    assert.ok(await p.isVisible('#cal-today'), `${tag} Today button after paging back`);
    await p.click('#cal-today');
    assert.equal(await p.getAttribute('#cal .day.sel', 'aria-current'), 'date', `${tag} back on today`);
    // the balance leads to the breakdown
    await p.click('#hero');
    await p.waitForFunction(() => !document.getElementById('s-stats').hidden);
  }
});
