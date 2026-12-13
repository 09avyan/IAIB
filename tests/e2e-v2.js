/* End-to-end checks for v2 "Scoreboard". Run: node tests/e2e-v2.js [baseUrl]   (serve the repo first: python3 -m http.server 8123) */
const assert = require('node:assert/strict');
require('./e2e-app.js')({
  name: 'v2', path: 'v2/', home: 'board', balance: '#bal', feed: 'history', goals: 'goals', stats: 'stats', totals: '#totals',
  async extra(p, tab, tag) {
    await tab('board');
    // by now: ₹1,000 in, ₹50 spent and ₹200 saved today; ₹750 in hand; budget ₹1,800
    const { dom, left } = await p.evaluate(() => { const t = MW.core.todayISO(), dim = +MW.core.monthRange(t, 0).to.slice(8); return { dom: +t.slice(8), left: dim - +t.slice(8) + 1 }; });
    const inr = (n) => '₹' + n.toLocaleString('en-IN');
    const cell = (k) => p.textContent(`#cells [data-k=${k}] .c-v`).then((s) => s.trim());
    assert.equal(await cell('budget'), '₹1,800', `${tag} budget cell`);
    assert.equal(await cell('spent'), '₹50', `${tag} spent cell`);
    assert.equal(await cell('left'), '₹1,750', `${tag} left cell`);
    assert.equal(await cell('days'), String(left), `${tag} days left`);
    // only ₹750 is in hand, so that (not the ₹1,750 left of the budget) is shared over the days left
    assert.equal(await cell('can'), inr(Math.floor(750 / left)), `${tag} can spend a day`);
    assert.equal(await cell('rate'), inr(Math.round(50 / dom)), `${tag} spending a day`);
    // tapping a number shows how it is worked out; tapping again puts the hint back
    await p.click('#cells [data-k=can]');
    assert.match(await p.textContent('#how'), /^Only ₹750 is in hand, less than the ₹1,750 left of the budget/);
    assert.equal(await p.getAttribute('#cells [data-k=can]', 'aria-pressed'), 'true');
    await p.click('#hero');
    assert.match(await p.textContent('#how'), /^In hand = got ₹1,000 − spent ₹50 − saved for goals ₹200/);
    await p.click('#hero');
    assert.match(await p.textContent('#how'), /^Tap any number/);
    // the goal's own board: behind, because ₹200 over 30 days is far below what it needs a day
    assert.equal(await p.$$eval('#chases .chase', (n) => n.length), 1);
    assert.equal((await p.textContent('#chases .st')).trim(), 'Behind', `${tag} goal status`);
    assert.match(await p.textContent('#chases .al'), /Save ₹116 a day to reach your goal in 50 days\./);
    assert.equal(await p.getAttribute('#chases [role=progressbar]', 'aria-valuenow'), '3');
    // each day of the month: today's column opens today's entries
    await p.click('#days .col.now');
    await p.waitForFunction(() => !document.getElementById('s-history').hidden);
    assert.equal(await p.$$eval('#hist .ent', (n) => n.length), 2, `${tag} day column opens today's entries`);
    await tab('board');
  }
});
