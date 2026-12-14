/* End-to-end checks for the main view (a board for the month, a poster for each wish, at the root).
   Run: node tests/e2e-home.js [baseUrl]   (serve the repo first: python3 -m http.server 8123) */
const assert = require('node:assert/strict');
require('./e2e-app.js')({
  name: 'home', path: '', home: 'home', balance: '#bal', feed: 'history', goals: 'home', stats: 'stats', totals: '#totals',
  async extra(p, tab, tag) {
    // spending today breaks the no-spend streak
    await tab('stats');
    assert.equal((await p.textContent('#streak-n')).trim(), '0', `${tag} streak`);
    await tab('home');
    // by now: ₹1,000 in, ₹50 spent and ₹200 saved today; ₹750 in hand; budget ₹1,800
    const { dom, left } = await p.evaluate(() => { const t = MW.core.todayISO(), dim = +MW.core.monthRange(t, 0).to.slice(8); return { dom: +t.slice(8), left: dim - +t.slice(8) + 1 }; });
    const inr = (n) => '₹' + n.toLocaleString('en-IN');
    const cell = (k) => p.textContent(`#cells [data-k=${k}] .c-v`).then((s) => s.trim());
    assert.equal(await cell('budget'), '₹1,800', `${tag} budget cell`);
    assert.equal(await cell('spent'), '₹50', `${tag} spent cell`);
    assert.equal(await cell('left'), '₹1,750', `${tag} left cell`);
    assert.equal(await p.locator('#cells [data-k=days]').count(), 0, `${tag} no days cell (the header says the day)`);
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
    // the poster carries the board's verdict: ₹200 over 30 days is far below what the wish needs a day
    assert.equal((await p.textContent('[data-goal] .poster .st')).trim(), 'Behind', `${tag} poster status`);
    // the poster fills to the goal's progress and "Save today" offers the daily amount
    await tab('home');
    assert.equal(await p.getAttribute('#wishes .pt[role=progressbar]', 'aria-valuenow'), '3', `${tag} poster progress`);
    assert.deepEqual(await p.$$eval('[data-goal] .spec dt', (n) => n.map((x) => x.textContent)), ['Target', 'Saved', 'By'], `${tag} spec row`);
    assert.deepEqual((await p.$$eval('[data-goal] .spec dd', (n) => n.map((x) => x.textContent))).slice(0, 2), ['₹6,000', '₹200'], `${tag} spec values`);
    assert.ok(await p.isHidden('#sum'), `${tag} no summary for one wish`);
    assert.match(await p.textContent('[data-goal] .lead'), /Save ₹116 a day to reach your goal in 50 days\./, `${tag} the wish's own line`);
    await p.click('[data-goal] button[aria-label^="Add savings to"]');
    assert.equal(await p.inputValue('#f-amount'), '116', `${tag} daily amount offered`);
    assert.equal(await p.inputValue('#f-goal'), await p.getAttribute('[data-goal]', 'data-goal'));
    await p.click('#sheet-entry [data-close]');
    // pace is one line; the chart opens only when asked for
    assert.match(await p.textContent('[data-goal] .pace-s'), /^At your recent ₹7 a day, it’s done by .+, \d+ days late\.$/, `${tag} pace sentence`);
    assert.equal(await p.locator('[data-goal] .pace-c').count(), 0, `${tag} chart folded`);
    await p.click('[data-goal] .pace-t');
    await p.waitForSelector('[data-goal] .pace-c svg', { state: 'visible', timeout: 3000 }); // drawn on the next frame
    assert.equal(await p.getAttribute('[data-goal] .pace-t', 'aria-expanded'), 'true');
    await p.click('[data-goal] .pace-t');
    assert.equal(await p.locator('[data-goal] .pace-c').count(), 0, `${tag} chart folds again`);
    // the poster text stays inside the screen
    assert.ok(await p.evaluate(() => { const b = document.querySelector('#wishes .pt').getBoundingClientRect(); return [...document.querySelectorAll('#wishes .pl')].every((l) => l.getBoundingClientRect().right <= b.right + 1); }), `${tag} poster lines fit`);
    // more wishes: each gets a poster, the summary appears, and after three the rest fold away
    for (const [name, target] of [['Football boots', '2500'], ['Concert ticket', '1200'], ['Novel', '400']]) {
      await p.click('#btn-goal');
      await p.fill('#g-name', name); await p.fill('#g-target', target);
      await p.fill('#g-deadline', await p.evaluate(() => MW.core.addDays(MW.core.todayISO(), 90))); await p.click('#g-submit');
    }
    assert.equal(await p.locator('#wishes .wish').count(), 4, `${tag} four posters`);
    if (await p.evaluate(() => matchMedia('(max-width: 959px)').matches)) {
      // narrower screens: one swipeable row, nothing folded, and the row scrolls sideways inside itself only
      assert.equal(await p.locator('#wishes .wish:visible').count(), 4, `${tag} all in the row`);
      assert.ok(await p.isHidden('#wish-more'), `${tag} no fold in the row`);
      assert.ok(await p.evaluate(() => { const w = document.getElementById('wishes'); return w.scrollWidth > w.clientWidth && document.documentElement.scrollWidth <= innerWidth; }), `${tag} row scrolls, page does not`);
    } else {
      assert.equal(await p.locator('#wishes .wish:visible').count(), 3, `${tag} three show`);
      assert.equal((await p.textContent('#wish-more')).trim(), 'Show 1 more wish');
      await p.click('#wish-more');
      assert.equal(await p.locator('#wishes .wish:visible').count(), 4, `${tag} all show`);
    }
    assert.match(await p.textContent('#sum'), /^₹200 of ₹10,100 saved · ₹\d[\d,]* a day keeps every wish on time$/);
    // the extra wishes go again, so the rest of the run sees one wish
    for (const name of ['Football boots', 'Concert ticket', 'Novel']) {
      await p.click(`[aria-label="Edit goal ${name}"]`);
      await p.click('#g-delete');
    }
    assert.equal(await p.locator('#wishes .wish').count(), 1, `${tag} back to one`);
    // each day of the month: today's column opens today's entries
    await p.click('#days .col.now');
    await p.waitForFunction(() => !document.getElementById('s-history').hidden);
    assert.equal(await p.$$eval('#hist .ent', (n) => n.length), 2, `${tag} day column opens today's entries`);
    await tab('home');
    // every saving lives in History, not in a second list on Home
    await p.click('#wish-hist');
    await p.waitForFunction(() => !document.getElementById('s-history').hidden);
    assert.equal(await p.$$eval('#hist .ent', (n) => n.length), 1, `${tag} savings in History`);
    await tab('home');
  }
});
