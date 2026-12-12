/* End-to-end checks for v4 "Wishlist" (the poster). Run: node tests/e2e-v4.js [baseUrl]   (serve the repo first: python3 -m http.server 8123) */
const assert = require('node:assert/strict');
require('./e2e-app.js')({
  name: 'v4', path: 'v4/', home: 'wish', balance: '#bal', feed: 'history', goals: 'wish', stats: 'stats', totals: '#totals',
  async extra(p, tab, tag) {
    // spending today breaks the no-spend streak
    await tab('stats');
    assert.equal((await p.textContent('#streak-n')).trim(), '0', `${tag} streak`);
    // the poster fills to the goal's progress and "Save today" offers the daily amount
    await tab('wish');
    assert.equal(await p.getAttribute('#wish .pt[role=progressbar]', 'aria-valuenow'), '3', `${tag} poster progress`);
    await p.click('[data-goal] button[aria-label^="Add savings to"]');
    assert.equal(await p.inputValue('#f-amount'), '116', `${tag} daily amount offered`);
    assert.equal(await p.inputValue('#f-goal'), await p.getAttribute('[data-goal]', 'data-goal'));
    await p.click('#sheet-entry [data-close]');
    // the pace chart compares the last 30 days with what the goal needs; the log lists each deposit
    assert.ok(await p.isVisible('#pace svg'), `${tag} pace chart`);
    assert.match(await p.textContent('#pace-s'), /^Lately you save about ₹7 a day for it\. At that rate it is done by .+ days late\.$/, `${tag} pace sentence`);
    assert.equal(await p.locator('#deps .dep').count(), 1, `${tag} one deposit`);
    assert.match(await p.textContent('#deps .dep'), /₹200/, `${tag} deposit amount`);
    assert.ok(await p.isHidden('#also-box'), `${tag} no other wishes`);
    // the poster text stays inside the screen
    assert.ok(await p.evaluate(() => { const b = document.querySelector('#wish .pt').getBoundingClientRect(); return [...document.querySelectorAll('#wish .pl')].every((l) => l.getBoundingClientRect().right <= b.right + 1); }), `${tag} poster lines fit`);
    // the balance leads to the breakdown
    await p.click('#hero');
    await p.waitForFunction(() => !document.getElementById('s-stats').hidden);
  }
});
