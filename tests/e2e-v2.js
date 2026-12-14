/* End-to-end checks for Quota (v2): pocket money as a pack that has to last until the next one.
   Run: node tests/e2e-v2.js [baseUrl]   (serve the repo first: python3 -m http.server 8123) */
const assert = require('node:assert/strict');
require('./e2e-app.js')({
  name: 'v2', path: 'v2/', home: 'today', balance: '#bal', feed: 'history', goals: 'saving', stats: 'spend', totals: '#totals',
  async extra(p, tab, tag) {
    await tab('today');
    // by now: ₹1,000 pocket money yesterday (the only one, so the pack is taken as 30 days),
    // ₹50 food and ₹200 saved today; the pack's rest is ₹750 over the 29 days before it is due
    const txt = async (s) => (await p.textContent(s)).replace(/\s+/g, ' ').trim();
    assert.equal(await txt('#q-pack'), 'Day 2 of 30. Next pocket money in about a month.', `${tag} pack line`);
    // today's share = (₹750 + ₹50 spent today) ÷ 29 = ₹27, rounded down; ₹50 spent is ₹23 over it
    assert.equal(await txt('#q-k'), 'Over today’s share by', `${tag} over label`);
    assert.equal(await txt('#q-left'), '−₹23', `${tag} over amount`);
    assert.match(await txt('#q-of'), /^Today’s share was ₹27\./, `${tag} share`);
    assert.equal(await txt('#pack .sub'), '29 days to go');
    // everything in hand belongs to this pack, so nothing has rolled over
    assert.equal(await txt('#t-main .eq'), 'In hand ₹750, all of it from this pack.', `${tag} equation`);
    // the strip: one tap target per day so far; today's opens today's entries
    assert.equal(await p.locator('#strip .hit').count(), 2, `${tag} two days so far`);
    await p.dispatchEvent('#strip .hit.now', 'click');
    await p.waitForFunction(() => !document.getElementById('s-history').hidden);
    assert.equal(await p.$$eval('#hist .ent', (n) => n.length), 2, `${tag} today's entries`);
    await tab('today');
    // today so far lists today's two entries, newest first, each opening its edit sheet
    assert.deepEqual(await p.$$eval('#sofar .sf-a', (n) => n.map((x) => x.textContent)), ['−₹200', '−₹50'], `${tag} today so far`);
    // milestones are drawn on the Saving screen
    await tab('saving');
    assert.equal((await p.textContent('#streak-n')).trim(), '0', `${tag} streak`);
    assert.ok(await p.locator('#miles li').count() > 0, `${tag} badges`);
    await tab('today');
  }
});
