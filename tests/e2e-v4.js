/* End-to-end checks for v4 "Wishlist" (a poster for every wish). Run: node tests/e2e-v4.js [baseUrl]   (serve the repo first: python3 -m http.server 8123) */
const assert = require('node:assert/strict');
require('./e2e-app.js')({
  name: 'v4', path: 'v4/', home: 'wish', balance: '#bal', feed: 'history', goals: 'wish', stats: 'stats', totals: '#totals',
  async extra(p, tab, tag) {
    // spending today breaks the no-spend streak
    await tab('stats');
    assert.equal((await p.textContent('#streak-n')).trim(), '0', `${tag} streak`);
    // the poster fills to the goal's progress and "Save today" offers the daily amount
    await tab('wish');
    assert.equal(await p.getAttribute('#wishes .pt[role=progressbar]', 'aria-valuenow'), '3', `${tag} poster progress`);
    assert.deepEqual(await p.$$eval('[data-goal] .spec dt', (n) => n.map((x) => x.textContent)), ['Target', 'Saved', 'To go', 'By'], `${tag} spec row`);
    assert.deepEqual((await p.$$eval('[data-goal] .spec dd', (n) => n.map((x) => x.textContent))).slice(0, 3), ['₹6,000', '₹200', '₹5,800'], `${tag} spec values`);
    assert.ok(await p.isHidden('#sum'), `${tag} no summary for one wish`);
    assert.match(await p.textContent('[data-goal] .lead'), /Save ₹116 a day to reach your goal in 50 days\./, `${tag} the wish's own line`);
    await p.click('[data-goal] button[aria-label^="Add savings to"]');
    assert.equal(await p.inputValue('#f-amount'), '116', `${tag} daily amount offered`);
    assert.equal(await p.inputValue('#f-goal'), await p.getAttribute('[data-goal]', 'data-goal'));
    await p.click('#sheet-entry [data-close]');
    // the pace chart compares the last 30 days with what the goal needs; the log lists each deposit
    assert.ok(await p.isVisible('[data-goal] .pace-c svg'), `${tag} pace chart`);
    assert.match(await p.textContent('[data-goal] .pace-s'), /^Lately you save about ₹7 a day for it\. At that rate it is done by .+ days late\.$/, `${tag} pace sentence`);
    assert.equal(await p.locator('#deps .dep').count(), 1, `${tag} one deposit`);
    assert.match(await p.textContent('#deps .dep'), /₹200/, `${tag} deposit amount`);
    // the poster text stays inside the screen
    assert.ok(await p.evaluate(() => { const b = document.querySelector('#wishes .pt').getBoundingClientRect(); return [...document.querySelectorAll('#wishes .pl')].every((l) => l.getBoundingClientRect().right <= b.right + 1); }), `${tag} poster lines fit`);
    // more wishes: each gets a poster, the summary appears, and after three the rest fold away
    for (const [name, target] of [['Football boots', '2500'], ['Concert ticket', '1200'], ['Novel', '400']]) {
      await p.click('#btn-goal');
      await p.fill('#g-name', name); await p.fill('#g-target', target);
      await p.fill('#g-deadline', await p.evaluate(() => MW.core.addDays(MW.core.todayISO(), 90))); await p.click('#g-submit');
    }
    assert.equal(await p.locator('#wishes .wish').count(), 4, `${tag} four posters`);
    assert.equal(await p.locator('#wishes .wish:visible').count(), 3, `${tag} three show`);
    assert.equal((await p.textContent('#wish-more')).trim(), 'Show 1 more wish');
    await p.click('#wish-more');
    assert.equal(await p.locator('#wishes .wish:visible').count(), 4, `${tag} all show`);
    assert.match(await p.textContent('#sum'), /Wishes\s*4/);
    assert.match(await p.textContent('#sum'), /Saved\s*₹200\s*of ₹10,100/);
    // the extra wishes go again, so the rest of the run sees one wish
    for (const name of ['Football boots', 'Concert ticket', 'Novel']) {
      await p.click(`[aria-label="Edit goal ${name}"]`);
      await p.click('#g-delete');
    }
    assert.equal(await p.locator('#wishes .wish').count(), 1, `${tag} back to one`);
    // the balance leads to the breakdown
    await p.click('#hero');
    await p.waitForFunction(() => !document.getElementById('s-stats').hidden);
  }
});
