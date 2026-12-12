/* End-to-end checks for the main app (Stash design, at the root). Run: node tests/e2e-home.js [baseUrl]   (serve the repo first: python3 -m http.server 8123) */
const assert = require('node:assert/strict');
require('./e2e-app.js')({
  name: 'home', path: '', balance: '#stash-v', feed: 'feed', goals: 'goals', stats: 'stats', totals: '#split-l',
  async extra(p, tab, tag) {
    // spending today breaks the no-spend streak; the stash bar splits what came in
    await tab('home');
    assert.equal((await p.textContent('#streak-n')).trim(), '0', `${tag} streak`);
    assert.match(await p.getAttribute('#split', 'aria-label'), /Of ₹1,000 in: ₹50 spent, ₹200 saved, ₹750 left/);
  }
});
