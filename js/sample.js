/* Fictional sample data. Dates are generated relative to "today" so alerts stay meaningful whenever the app is opened. */
(function () {
  'use strict';
  var core = (typeof module !== 'undefined' && module.exports) ? require('./core.js') : window.MW.core;

  function build(today) {
    var entries = [];
    var n = 0;
    function add(daysAgo, type, category, rupees, note, goalId, person) {
      n++;
      var e = { id: 's' + n, date: core.addDays(today, -daysAgo), type: type, category: category, amountPaise: rupees * 100, note: note || '', createdAt: 1000 + n, updatedAt: 1000 + n, sample: true };
      if (goalId) e.goalId = goalId;
      if (person) e.person = person;
      entries.push(e);
    }
    // Money in (fictional): 3 x monthly pocket money, a gift, a small earning
    [88, 58, 28].forEach(function (d) { add(d, 'in', 'pocket', 2500, 'Monthly pocket money'); });
    add(40, 'in', 'gift', 500, 'Birthday money');
    add(15, 'in', 'earned', 300, 'Sold old notes');

    // Food & snacks = Rs 1,980 (45% of Rs 4,400 total spending)
    [[1, 60, 'Samosa and chai'], [2, 45, 'Canteen snacks'], [4, 80, 'Lunch with friends'], [6, 50, 'Chips and juice'], [8, 70, 'Pizza slice'],
      [9, 40, 'Snacks'], [11, 90, 'Birthday treat'], [13, 55, 'Canteen'], [15, 60, 'Maggi'], [17, 100, 'Dinner out'], [19, 45, 'Chai and biscuits'],
      [22, 70, 'Burger'], [24, 80, 'Lunch'], [26, 60, 'Snacks'], [29, 50, 'Canteen'], [31, 75, 'Momos'], [33, 90, 'Movie snacks'],
      [36, 55, 'Juice'], [38, 65, 'Sandwich'], [41, 80, 'Lunch'], [44, 45, 'Snacks'], [47, 70, 'Burger'], [50, 60, 'Canteen'],
      [53, 85, 'Dinner'], [56, 50, 'Chai'], [59, 75, 'Lunch'], [62, 90, 'Treat'], [66, 40, 'Snacks'], [70, 65, 'Canteen'], [75, 80, 'Lunch']
    ].forEach(function (r) { add(r[0], 'out', 'food', r[1], r[2]); });
    [[3, 50, 'Auto to tuition'], [10, 80, 'Bus pass top-up'], [16, 60, 'Auto'], [23, 120, 'Metro card'], [30, 50, 'Auto'], [37, 100, 'Cab home'],
      [45, 90, 'Bus pass'], [52, 70, 'Auto'], [60, 130, 'Metro card'], [68, 60, 'Auto'], [76, 90, 'Bus pass']
    ].forEach(function (r) { add(r[0], 'out', 'travel', r[1], r[2]); });
    add(12, 'out', 'books', 250, 'Maths guide');
    add(40, 'out', 'books', 150, 'Notebooks');
    add(64, 'out', 'books', 200, 'Science workbook');
    add(5, 'out', 'fun', 150, 'Cricket match tickets');
    add(21, 'out', 'fun', 100, 'Game top-up');
    add(35, 'out', 'fun', 120, 'Movie');
    add(55, 'out', 'fun', 130, 'Arcade');
    add(7, 'out', 'other_out', 100, 'Gift for a friend');
    add(28, 'out', 'other_out', 120, 'Haircut');
    add(49, 'out', 'other_out', 200, 'School project material');

    // Savings towards goals (Rs 900 for headphones -> Rs 1,100 left; 20 days left => Rs 55 a day)
    add(80, 'out', 'savings', 300, 'Saved for headphones', 'g1');
    add(50, 'out', 'savings', 300, 'Saved for headphones', 'g1');
    add(20, 'out', 'savings', 300, 'Saved for headphones', 'g1');
    add(70, 'out', 'savings', 400, 'Shoe fund', 'g2');
    add(30, 'out', 'savings', 400, 'Shoe fund', 'g2');

    // Friends (fictional): Kabir paid back, Ravi still owes Rs 200 after 12 days, Rs 100 owed to Meera.
    // In hand: 8,300 got - 4,400 spent - 1,700 saved - 200 lent + 100 borrowed = Rs 2,100
    add(25, 'out', 'lent', 60, 'Canteen', null, 'Kabir');
    add(18, 'in', 'got_back', 60, '', null, 'Kabir');
    add(12, 'out', 'lent', 200, 'Bus pass top-up', null, 'Ravi');
    add(4, 'in', 'borrowed', 100, 'Printouts', null, 'Meera');

    return {
      entries: entries,
      goals: [
        { id: 'g1', name: 'Headphones', targetPaise: 200000, deadline: core.addDays(today, 20), createdAt: 1, sample: true },
        { id: 'g2', name: 'Sports shoes', targetPaise: 350000, deadline: core.addDays(today, 60), createdAt: 2, sample: true }
      ],
      budget: { monthlyPaise: 180000 },
      sampleAnchor: today // core.reanchorSample keeps these dates current on later visits
    };
  }

  if (typeof module !== 'undefined' && module.exports) module.exports = { build: build };
  else { window.MW = window.MW || {}; window.MW.sample = { build: build }; }
})();
