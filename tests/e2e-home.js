/* End-to-end checks for the main app ("Ruler", at the root). Run: node tests/e2e-home.js [baseUrl]   (serve the repo first: python3 -m http.server 8123) */
const assert = require('node:assert/strict');
require('./e2e-app.js')({
  name: 'home', path: '', balance: '#bal', feed: 'history', goals: 'goals', stats: 'stats', totals: '#totals',
  async extra(p, tab, tag) {
    // spending today breaks the no-spend streak
    await tab('goals');
    assert.equal((await p.textContent('#streak-n')).trim(), '0', `${tag} streak`);
    // the ruler: tapping today's tick names the day and its spend; the readout opens that day's entries
    await tab('home');
    await p.click('#ruler .tk.now');
    const pick = await p.textContent('#month-fig .pick');
    assert.ok(pick.includes('₹50'), `${tag} ruler readout: ${pick}`);
    await p.click('#month-fig .pick');
    await p.waitForFunction(() => !document.getElementById('s-history').hidden);
    assert.equal(await p.$$eval('#hist .ent', (n) => n.length), 2, `${tag} ruler opens today's entries`);
    // the balance leads to the breakdown
    await tab('home');
    await p.click('#hero');
    await p.waitForFunction(() => !document.getElementById('s-stats').hidden);
  }
});
