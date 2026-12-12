/* End-to-end checks for v4 "Onyx". Run: node tests/e2e-v4.js [baseUrl]   (serve the repo first: python3 -m http.server 8123) */
const assert = require('node:assert/strict');
require('./e2e-app.js')({
  name: 'v4', path: 'v4/', balance: '#bal-v', feed: 'activity', goals: 'home', stats: 'spending', totals: '#flow',
  async extra(p, tab, tag) {
    // the balance line reads out any day from the keyboard, then returns to today
    await tab('home');
    await p.focus('#trend svg');
    await p.keyboard.press('ArrowLeft');
    assert.equal((await p.textContent('#bal-k')).trim().length > 0, true);
    assert.equal((await p.textContent('#bal-v')).trim(), '₹1,000', `${tag} balance yesterday`);
    await p.keyboard.press('Escape');
    assert.equal((await p.textContent('#bal-v')).trim(), '₹750', `${tag} balance today`);
    assert.match(await p.textContent('#bal-d'), /₹750 · past month/);
  }
});
