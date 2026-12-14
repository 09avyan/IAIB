/* Worst realistic data for MoneyWise (break-ui regression fixture). Used by tests/worst-case.js via localStorage; never shipped in the app. */
const C = require('../../js/core.js');
module.exports = function worstCase(today, rows) {
  const longNote = 'bartholomew.fitzgerald@northwind-industries-holdings.example.com/receipts/2026/12/scan-0001.pdf'.slice(0, 100);
  const cats = ['food', 'travel', 'books', 'fun', 'shopping', 'recharge', 'other_out'];
  const entries = [];
  let n = 0;
  const add = (daysAgo, type, category, paise, note, goalId) => {
    n++;
    const e = { id: 'w' + n, date: C.addDays(today, -daysAgo), type, category, amountPaise: paise, note, createdAt: n, updatedAt: n };
    if (goalId) e.goalId = goalId;
    entries.push(e);
  };
  add(0, 'in', 'pocket', 10000000, longNote);                         // max amount + unbroken 100-char note
  add(0, 'out', 'food', 1, '');                                         // 1 paisa
  add(1, 'out', 'travel', 4950, '🍕🍕🍕 पिज़्ज़ा पार्टी 🎉 with Aleksandra Wiśniewska-Kowalczyk');
  add(1, 'out', 'savings', 10000000, 'Saved', 'g1');
  add(2, 'in', 'gift', 12345, 'ありがとう 😊');
  // friends: a 30-character unbroken name, a max loan, a Hindi name, one owed for over a year
  const friend = (daysAgo, category, paise, person) => { add(daysAgo, category === 'lent' || category === 'paid_back' ? 'out' : 'in', category, paise, longNote); entries[entries.length - 1].person = person; };
  friend(3, 'lent', 10000000, 'Bartholomewfitzgeraldnorthwind');
  friend(5, 'borrowed', 1, 'अनन्या श्रीवास्तव-चतुर्वेदी');
  friend(420, 'borrowed', 9999999, 'Wiśniewska-Kowalczyk Aleksandr');
  for (let i = 0; i < rows; i++) add(3 + (i % 80), 'out', cats[i % cats.length], 10000000, 'x'.repeat(i % 100));
  return {
    entries,
    goals: [
      { id: 'g1', name: 'Wiśniewska-Kowalczyk graduation Kraków', targetPaise: 100000000, deadline: C.addDays(today, 1800), createdAt: 1 },
      { id: 'g2', name: 'नया साइकिल खरीदने के लिए बचत', targetPaise: 1, deadline: C.addDays(today, 1), createdAt: 2 },
      { id: 'g3', name: 'Overdue goal', targetPaise: 500000, deadline: C.addDays(today, -400), createdAt: 3 }
    ],
    budget: { monthlyPaise: 1 }
  };
};
