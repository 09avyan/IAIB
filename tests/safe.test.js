'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const C = require('../js/core.js');

const TODAY = '2026-12-09';
const e = (o) => Object.assign({ id: Math.random().toString(36), note: '', createdAt: 1 }, o);
const base = () => ({
  entries: [
    e({ date: '2026-12-01', type: 'in', category: 'pocket', amountPaise: 200000 }),
    e({ date: TODAY, type: 'out', category: 'food', amountPaise: 10000 })
  ],
  goals: [{ id: 'g', name: 'Headphones', targetPaise: 100000, deadline: '2026-12-29' }],
  budget: null
});

test('next payday is the next occurrence after today', () => {
  assert.equal(C.nextPayday('2026-12-09', 1), '2027-01-01');
  assert.equal(C.nextPayday('2026-12-01', 1), '2027-01-01');
  assert.equal(C.nextPayday('2026-12-09', 15), '2026-12-15');
  assert.equal(C.nextPayday('2026-12-15', 15), '2027-01-15');
  assert.equal(C.nextPayday('2026-12-31', 1), '2027-01-01');
});

test('safe to spend: in hand at the start of today, minus goal days, shared over days to payday', () => {
  const r = C.safeToSpend(base(), TODAY, 1);
  assert.equal(r.days, 23);                 // 9 Dec .. 31 Dec
  assert.equal(r.startPaise, 200000);       // today's ₹100 is added back
  assert.equal(r.goalsPaise, 100000);       // ₹50 a day x 20 days (deadline comes first)
  assert.equal(r.perDayPaise, 4300);        // ₹1,000 / 23 = ₹43.47 -> ₹43
  assert.equal(r.spentTodayPaise, 10000);
  assert.equal(r.leftPaise, -5700);         // over by ₹57 today
  assert.equal(r.budgetCapped, false);
});

test('safe to spend: payday mid-month shortens the horizon and the goal reserve', () => {
  const r = C.safeToSpend(base(), TODAY, 15);
  assert.equal(r.days, 6);
  assert.equal(r.goalsPaise, 30000);        // ₹50 x 6 days
  assert.equal(r.perDayPaise, 28300);       // ₹1,700 / 6 = ₹283.33
});

test('safe to spend: the monthly budget caps the daily amount', () => {
  const st = base(); st.budget = { monthlyPaise: 150000 };
  const r = C.safeToSpend(st, TODAY, 15);
  assert.equal(r.budgetPerDayPaise, 6500);  // ₹1,500 left at the start of today / 23 days
  assert.equal(r.perDayPaise, 6500);
  assert.equal(r.budgetCapped, true);
  assert.equal(C.safeToSpend(st, TODAY, 1).budgetCapped, false);
});

test('safe to spend: savings logged today move money without changing the daily amount', () => {
  const a = C.safeToSpend(base(), TODAY, 1);
  const st = base(); st.entries.push(e({ date: TODAY, type: 'out', category: 'savings', goalId: 'g', amountPaise: 5000 }));
  const b = C.safeToSpend(st, TODAY, 1);
  assert.equal(b.startPaise, a.startPaise - 5000);
  assert.ok(Math.abs(b.perDayPaise - a.perDayPaise) <= 100);
});

test('safe to spend: nothing spare when goals need everything, and no data at all', () => {
  const st = base(); st.goals[0].targetPaise = 500000;
  assert.equal(C.safeToSpend(st, TODAY, 1).perDayPaise, 0);
  const empty = C.safeToSpend({ entries: [], goals: [], budget: null }, TODAY, 1);
  assert.equal(empty.perDayPaise, 0);
  assert.equal(empty.leftPaise, 0);
  assert.equal(C.safeToSpend(base(), TODAY, 99).payday, '2027-01-01'); // invalid payday falls back to the 1st
});
