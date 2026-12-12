/* End-to-end checks for v2 "Today" (the day's limit). Run: node tests/e2e-v2.js [baseUrl]   (serve the repo first: python3 -m http.server 8123) */
const assert = require('node:assert/strict');
require('./e2e-app.js')({
  name: 'v2', path: 'v2/', home: 'today', balance: '#bal', feed: 'history', goals: 'goals', stats: 'stats', totals: '#totals',
  async extra(p, tab, tag) {
    await tab('today');
    // the limit: ₹750 in hand + ₹50 spent and ₹200 saved today = ₹1,000 at the start of the day (less than the ₹1,800 budget),
    // shared over the days left in the month; ₹50 of it is spent
    const d = await p.evaluate(() => { const t = MW.core.todayISO(); return MW.core.daysBetween(t, MW.core.monthRange(t, 0).to) + 1; });
    const left = Math.floor(1000 / d) - 50;
    const inr = (n) => '₹' + Math.abs(n).toLocaleString('en-IN');
    assert.equal((await p.textContent('#left')).trim(), inr(left), `${tag} left today (${d} days)`);
    assert.match(await p.textContent('#h-today'), left < 0 ? /Over today/ : /Left to spend today/);
    assert.match(await p.textContent('#spent-line'), new RegExp('Spent ₹50 of ' + inr(Math.floor(1000 / d)).replace(/[₹,]/g, (c) => '\\' + c)));
    assert.match(await p.textContent('#how'), /Only ₹1,000 is in hand/);
    // today's saving is done: ₹200 saved against ₹120 a day (₹6,000 − ₹0 before today, over 50 days)
    assert.match(await p.textContent('#plan .gr'), /Saved ₹200 today/, `${tag} saving done`);
    assert.match(await p.textContent('#plan .gr'), /Save ₹116 a day to reach your goal in 50 days\./);
    // today's entries, and quick add opens the sheet on that category
    assert.equal(await p.$$eval('#log .ent', (n) => n.length), 2, `${tag} today's entries`);
    const cat = await p.getAttribute('#quick .qa >> nth=0', 'data-cat');
    await p.click('#quick .qa >> nth=0');
    assert.equal(await p.$eval('#f-cats input:checked', (i) => i.value), cat, `${tag} quick add category`);
    await p.click('label[for=f-save]');
    assert.ok(await p.isVisible('#f-goal'), `${tag} Saved asks which goal`);
    assert.ok(await p.isHidden('#f-cat-wrap'), `${tag} Saved hides categories`);
    await p.click('#sheet-entry [data-close]');
    // the last 7 days: a column for today
    assert.equal(await p.$$eval('#days7 .wcol', (n) => n.length), 7);
    // in hand leads to the breakdown
    await p.click('#hero');
    await p.waitForFunction(() => !document.getElementById('s-stats').hidden);
  }
});
