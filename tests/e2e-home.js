/* End-to-end checks for the main app ("Notebook", at the root). Run: node tests/e2e-home.js [baseUrl]   (serve the repo first: python3 -m http.server 8123) */
const assert = require('node:assert/strict');
require('./e2e-app.js')({
  name: 'home', path: '', balance: '#bal', feed: 'history', goals: 'goals', stats: 'stats', totals: '#totals',
  async extra(p, tab, tag) {
    // spending today breaks the no-spend streak
    await tab('goals');
    assert.equal((await p.textContent('#streak-n')).trim(), '0', `${tag} streak`);
    await tab('home');
    // the working under the balance adds up: got − spent − saved
    const work = (await p.textContent('#work')).replace(/\s+/g, ' ').trim();
    assert.match(work, /^₹[\d,]+ got − ₹[\d,]+ spent − ₹[\d,]+ saved$/, `${tag} working: ${work}`);
    // the page box shows the day of the month
    assert.match((await p.textContent('#pb-page')).trim(), /^\d+ of \d+$/, `${tag} page number`);
    // this month's ledger: newest line first, folded after 8
    const lines = await p.$$eval('#lines .ln', (n) => n.length);
    assert.ok(lines >= 1 && lines <= 8, `${tag} ledger lines: ${lines}`);
    assert.match(await p.textContent('#led-sum'), /^Spent ₹[\d,]+ of your ₹[\d,]+ budget\. ₹[\d,]+ (left|over)\.$/, `${tag} ledger sum`);
    // remarks hold the brief's alerts
    assert.ok((await p.$$eval('#rem .al', (n) => n.length)) >= 2, `${tag} remarks`);
    // today's bar in the doodle opens today's entries
    await p.click('#doodle .bar.now');
    await p.waitForFunction(() => !document.getElementById('s-history').hidden);
    assert.equal(await p.$$eval('#hist .ent', (n) => n.length), 2, `${tag} doodle opens today's entries`);
    // a ledger line opens that entry for editing
    await tab('home');
    await p.click('#lines .ln');
    await p.waitForFunction(() => document.getElementById('sheet-entry').open);
    assert.match(await p.textContent('#e-title'), /edit/i, `${tag} ledger line opens the entry`);
    await p.click('#sheet-entry [data-close]');
    // the balance leads to the breakdown
    await tab('home');
    await p.click('#hero');
    await p.waitForFunction(() => !document.getElementById('s-stats').hidden);
  }
});
