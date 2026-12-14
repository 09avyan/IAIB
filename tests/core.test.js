'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const C = require('../js/core.js');
const S = require('../js/sample.js');

const TODAY = '2026-12-09';
const mk = (o) => Object.assign({ id: Math.random().toString(36), note: '', createdAt: 1 }, o);
const goal = (o) => Object.assign({ id: 'g', name: 'Headphones', targetPaise: 200000, deadline: '2026-12-29' }, o);

test('dates: local parsing, impossible dates, DST-safe differences', () => {
  assert.equal(C.parseISO('2027-02-29'), null);
  assert.ok(C.parseISO('2028-02-29'));
  assert.equal(C.parseISO('2026-13-01'), null);
  assert.equal(C.parseISO('2026-1-1'), null);
  assert.equal(C.daysBetween('2026-12-09', '2026-12-29'), 20);
  assert.equal(C.daysBetween('2026-03-28', '2026-03-30'), 2);
  assert.equal(C.addDays('2026-12-31', 1), '2027-01-01');
  assert.deepEqual(C.lastNDays(7, TODAY), { from: '2026-12-03', to: '2026-12-09' });
});

test('amount parsing', () => {
  ['', ' ', '-5', '0', '0.00', '1e3', '12.345', 'abc', '100001', '1.2.3', '5,0'].forEach((s) => {
    assert.equal(C.parseAmount(s, C.MAX_ENTRY_PAISE).ok, false, 'should reject ' + JSON.stringify(s));
  });
  assert.equal(C.parseAmount('49.5', 1e9).paise, 4950);
  assert.equal(C.parseAmount('0.01', 1e9).paise, 1);
  // thousands separators: Indian or international grouping, nothing malformed
  assert.equal(C.parseAmount('1,00,000', 1e9).paise, 10000000);
  assert.equal(C.parseAmount('100,000', 1e9).paise, 10000000);
  assert.equal(C.parseAmount('1,000,00', 1e9).ok, false);
  assert.equal(C.parseAmount('1,0000', 1e9).ok, false);
  assert.equal(C.parseAmount(' 120 ', 1e9).paise, 12000);
  assert.equal(C.parseAmount('1,200', 1e9).paise, 120000);
  assert.equal(C.parseAmount('100000', C.MAX_ENTRY_PAISE).ok, true);
  assert.equal(C.parseAmount('19.99', 1e9).paise, 1999); // no float drift
});

test('formatINR', () => {
  assert.equal(C.formatINR(110000), '₹1,100');
  assert.equal(C.formatINR(1250), '₹12.50');
  assert.equal(C.formatINR(10000000), '₹1,00,000');
  assert.equal(C.formatINR(-50000), '-₹500');
});

test('entry validation', () => {
  const ok = { date: '2026-12-08', type: 'out', category: 'food', amount: '120', note: ' chai ' };
  const r = C.validateEntry(ok, TODAY, []);
  assert.equal(r.ok, true);
  assert.equal(r.value.note, 'chai');
  assert.equal(r.value.amountPaise, 12000);
  const bad = C.validateEntry({ date: '', type: '', category: '', amount: '' }, TODAY, []);
  assert.deepEqual(Object.keys(bad.errors).sort(), ['amount', 'category', 'date', 'type']);
  assert.match(C.validateEntry({ ...ok, date: '2026-12-10' }, TODAY, []).errors.date, /future/);
  assert.match(C.validateEntry({ ...ok, date: '2027-02-31' }, TODAY, []).errors.date, /exist/);
  assert.ok(C.validateEntry({ ...ok, date: '1999-12-31' }, TODAY, []).errors.date);
  assert.ok(C.validateEntry({ ...ok, amount: '-5' }, TODAY, []).errors.amount);
  assert.ok(C.validateEntry({ ...ok, category: 'pocket' }, TODAY, []).errors.category); // in-category on out entry
  assert.ok(C.validateEntry({ ...ok, note: 'x'.repeat(101) }, TODAY, []).errors.note);
  // savings needs a goal
  assert.ok(C.validateEntry({ ...ok, category: 'savings' }, TODAY, []).errors.goalId);
  assert.ok(C.validateEntry({ ...ok, category: 'savings', goalId: 'nope' }, TODAY, [goal()]).errors.goalId);
  assert.equal(C.validateEntry({ ...ok, category: 'savings', goalId: 'g' }, TODAY, [goal()]).ok, true);
});

test('goal validation', () => {
  assert.equal(C.validateGoal({ name: 'x', target: '2000', deadline: '2026-12-29' }, TODAY).ok, true);
  assert.ok(C.validateGoal({ name: 'x', target: '2000', deadline: TODAY }, TODAY).errors.deadline);
  assert.ok(C.validateGoal({ name: 'x', target: '0', deadline: '2026-12-29' }, TODAY).errors.target);
  assert.ok(C.validateGoal({ name: 'x', target: '2000', deadline: '2040-01-01' }, TODAY).errors.deadline);
});

test('filter validation: reversed range rejected', () => {
  assert.ok(C.validateFilter({ from: '2026-12-09', to: '2026-12-01' }).errors.range);
  assert.equal(C.validateFilter({ from: '2026-12-01', to: '2026-12-09' }).ok, true);
});

test('daily saving: ₹2,000 goal, ₹900 saved, 20 days => ₹55 a day', () => {
  const entries = [mk({ type: 'out', category: 'savings', goalId: 'g', date: '2026-11-01', amountPaise: 90000 })];
  const s = C.goalStatus(goal(), entries, TODAY);
  assert.equal(s.state, 'active');
  assert.equal(s.neededPaise, 110000);
  assert.equal(s.daysLeft, 20);
  assert.equal(s.perDayRupees, 55);
  const alerts = C.buildAlerts({ entries, goals: [goal()], budget: null }, TODAY);
  assert.equal(alerts.find((a) => a.id === 'goal-g').text, 'Save ₹55 a day to reach your goal in 20 days.');
});

test('daily saving rounds up and handles 1 day, due, overdue, reached', () => {
  const g = goal({ deadline: '2026-12-12' });
  const s3 = C.goalStatus(g, [mk({ type: 'out', category: 'savings', goalId: 'g', date: TODAY, amountPaise: 90000 })], TODAY);
  assert.equal(s3.perDayRupees, 367); // 1100/3 = 366.67
  assert.equal(C.goalStatus(goal({ deadline: '2026-12-10' }), [], TODAY).daysLeft, 1);
  assert.equal(C.goalStatus(goal({ deadline: TODAY }), [], TODAY).state, 'due');
  assert.equal(C.goalStatus(goal({ deadline: '2026-12-01' }), [], TODAY).state, 'overdue');
  const full = [mk({ type: 'out', category: 'savings', goalId: 'g', date: TODAY, amountPaise: 200000 })];
  assert.equal(C.goalStatus(goal(), full, TODAY).state, 'reached');
  assert.equal(C.goalStatus(goal(), full, TODAY).pct, 100);
  const a = C.buildAlerts({ entries: [], goals: [goal({ deadline: TODAY })], budget: null }, TODAY).find((x) => x.id === 'goal-g');
  assert.match(a.text, /due today/);
  const o = C.buildAlerts({ entries: [], goals: [goal({ deadline: '2026-12-07' })], budget: null }, TODAY).find((x) => x.id === 'goal-g');
  assert.match(o.text, /passed 2 days ago/);
});

test('category share: 495 of 1,100 => 45%', () => {
  const entries = [
    mk({ type: 'out', category: 'food', date: TODAY, amountPaise: 49500 }),
    mk({ type: 'out', category: 'travel', date: TODAY, amountPaise: 60500 }),
    mk({ type: 'out', category: 'savings', goalId: 'g', date: TODAY, amountPaise: 99999 }), // must be excluded
    mk({ type: 'in', category: 'pocket', date: TODAY, amountPaise: 500000 })
  ];
  const sp = C.spendByCategory(entries);
  assert.equal(sp.totalPaise, 110000);
  assert.equal(sp.list[0].category, 'travel');
  const alerts = C.buildAlerts({ entries, goals: [], budget: null }, TODAY);
  assert.equal(alerts.find((a) => a.id === 'share').text, 'Travel is 55% of your spending.');
  const e2 = [mk({ type: 'out', category: 'food', date: TODAY, amountPaise: 49500 }), mk({ type: 'out', category: 'travel', date: TODAY, amountPaise: 60500 }), mk({ type: 'out', category: 'books', date: TODAY, amountPaise: 1 })];
  assert.ok(C.spendByCategory(e2).list.reduce((s, x) => s + x.pct, 0) === 100);
  // only one category => 100%
  assert.equal(C.spendByCategory([entries[0]]).list[0].pct, 100);
  // no expenses => no share alert
  assert.equal(C.buildAlerts({ entries: [entries[3]], goals: [], budget: null }, TODAY).some((a) => a.id === 'share'), false);
});

test('totals exclude goal savings from "spent" and subtract them from balance', () => {
  const t = C.totals([
    mk({ type: 'in', category: 'pocket', date: TODAY, amountPaise: 100000 }),
    mk({ type: 'out', category: 'food', date: TODAY, amountPaise: 20000 }),
    mk({ type: 'out', category: 'savings', goalId: 'g', date: TODAY, amountPaise: 30000 })
  ]);
  assert.deepEqual(t, { inPaise: 100000, spentPaise: 20000, savedPaise: 30000, lentPaise: 0, owePaise: 0, balancePaise: 50000 });
});

test('sorting newest first, ties by creation order; filters combine with AND', () => {
  const a = mk({ id: 'a', date: '2026-12-01', createdAt: 1, type: 'out', category: 'food', amountPaise: 100, note: 'Chai' });
  const b = mk({ id: 'b', date: '2026-12-01', createdAt: 2, type: 'out', category: 'travel', amountPaise: 100, note: 'Bus' });
  const c = mk({ id: 'c', date: '2026-12-05', createdAt: 0, type: 'in', category: 'pocket', amountPaise: 5000, note: '' });
  assert.deepEqual(C.sortEntries([a, b, c]).map((e) => e.id), ['c', 'b', 'a']);
  assert.deepEqual(C.filterEntries([a, b, c], { category: 'food' }).map((e) => e.id), ['a']);
  assert.deepEqual(C.filterEntries([a, b, c], { from: '2026-12-02' }).map((e) => e.id), ['c']);
  assert.deepEqual(C.filterEntries([a, b, c], { to: '2026-12-01', q: 'bus' }).map((e) => e.id), ['b']);
  assert.deepEqual(C.filterEntries([a, b, c], { type: 'in' }).map((e) => e.id), ['c']);
  assert.deepEqual(C.filterEntries([a, b, c], { q: 'pocket' }).map((e) => e.id), ['c']); // matches category label
  assert.deepEqual(C.filterEntries([a, b, c], { q: '50' }).map((e) => e.id), ['c']); // matches amount (₹50)
});

test('this week = last 7 days including today (boundaries)', () => {
  const entries = [
    mk({ type: 'out', category: 'food', date: '2026-12-09', amountPaise: 100 }), // today
    mk({ type: 'out', category: 'food', date: '2026-12-03', amountPaise: 200 }), // 6 days ago -> in
    mk({ type: 'out', category: 'food', date: '2026-12-02', amountPaise: 400 })  // 7 days ago -> out
  ];
  const w = C.lastNDays(7, TODAY);
  assert.equal(C.spendBetween(entries, w.from, w.to), 300);
  assert.equal(C.dailySpend(entries, w.from, w.to).length, 7);
});

test('inactivity alert uses dates', () => {
  const e = [mk({ type: 'out', category: 'food', date: '2026-12-04', amountPaise: 100 })];
  const t = C.buildAlerts({ entries: e, goals: [], budget: null }, TODAY).find((a) => a.id === 'inactive');
  assert.match(t.text, /No entries for 5 days/);
  const e2 = [mk({ type: 'out', category: 'food', date: '2026-12-08', amountPaise: 100 })];
  assert.equal(C.buildAlerts({ entries: e2, goals: [], budget: null }, TODAY).some((a) => a.id === 'inactive'), false);
});

test('no-spend streak and budget', () => {
  const e = [mk({ type: 'in', category: 'pocket', date: '2026-12-01', amountPaise: 100 }), mk({ type: 'out', category: 'food', date: '2026-12-05', amountPaise: 100 })];
  assert.equal(C.noSpendStreak(e, TODAY), 4); // 6,7,8,9 Dec
  assert.equal(C.noSpendStreak([], TODAY), 0);
  const spend = [mk({ type: 'out', category: 'food', date: '2026-12-02', amountPaise: 190000 })];
  const a = C.buildAlerts({ entries: spend, goals: [], budget: { monthlyPaise: 200000 } }, TODAY).find((x) => x.id === 'budget');
  assert.match(a.text, /95%/);
  const over = C.buildAlerts({ entries: spend, goals: [], budget: { monthlyPaise: 100000 } }, TODAY).find((x) => x.id === 'budget');
  assert.match(over.text, /₹900 over your December budget/);
});

test('sample data is valid and reproduces the brief example alerts', () => {
  const st = S.build(TODAY);
  const n = C.normalizeState(st);
  assert.equal(n.entries.length, st.entries.length);
  assert.equal(n.goals.length, 2);
  const alerts = C.buildAlerts(n, TODAY);
  assert.equal(alerts.find((a) => a.id === 'goal-g1').text, 'Save ₹55 a day to reach your goal in 20 days.');
  assert.equal(alerts.find((a) => a.id === 'share').text, 'Food & snacks are 45% of your spending.');
  assert.equal(C.totals(n.entries).spentPaise, 440000);
  assert.ok(C.totals(n.entries).balancePaise > 0);
  st.entries.forEach((e) => assert.ok(e.date <= TODAY));
  // still valid on another day (Dec 27 judging date)
  const later = S.build('2026-12-27');
  assert.equal(C.normalizeState(later).entries.length, later.entries.length);
});

test('sample data re-anchors to any later or earlier day, user entries untouched', () => {
  const built = S.build('2026-12-12');
  assert.equal(built.sampleAnchor, '2026-12-12');
  const mine = { id: 'm1', date: '2026-12-10', type: 'out', category: 'food', amountPaise: 5000, note: 'mine', createdAt: 5, updatedAt: 5 };
  const st = C.normalizeState(Object.assign({}, built, { entries: built.entries.concat(mine) }));
  assert.equal(st.sampleAnchor, '2026-12-12');
  for (const day of ['2026-12-27', '2027-01-01', '2027-03-01', '2028-02-29', '2026-11-20']) {
    const s = JSON.parse(JSON.stringify(st));
    assert.equal(C.reanchorSample(s, day), true, day);
    assert.equal(s.sampleAnchor, day);
    const alerts = C.buildAlerts(s, day);
    assert.equal(alerts.find((a) => a.id === 'goal-g1').text, 'Save ₹55 a day to reach your goal in 20 days.', day);
    assert.ok(s.entries.filter((e) => e.sample).every((e) => e.date < day), day + ' no future sample entries');
    assert.equal(s.entries.find((e) => e.id === 'm1').date, '2026-12-10', 'user entry keeps its date');
    assert.equal(C.reanchorSample(s, day), false, 'second run on the same day is a no-op');
  }
});

test('reanchorSample: legacy state without anchor, and states with no sample', () => {
  const legacy = S.build('2026-12-01');
  delete legacy.sampleAnchor;
  const st = C.normalizeState(legacy);
  assert.equal(st.sampleAnchor, undefined);
  assert.equal(C.reanchorSample(st, '2026-12-12'), true); // anchor inferred from newest sample entry (yesterday)
  assert.equal(C.buildAlerts(st, '2026-12-12').find((a) => a.id === 'goal-g1').text, 'Save ₹55 a day to reach your goal in 20 days.');
  const none = C.normalizeState({ entries: [{ id: 'a', date: '2026-12-01', type: 'in', category: 'pocket', amountPaise: 100 }], goals: [], budget: null, sampleAnchor: '2026-12-01' });
  assert.equal(none.sampleAnchor, undefined, 'anchor dropped when nothing is sample');
  assert.equal(C.reanchorSample(none, '2026-12-12'), false);
  assert.equal(none.entries[0].date, '2026-12-01');
});

test('normalizeState drops corrupt records', () => {
  const n = C.normalizeState({ entries: [{ id: 'x', date: '2026-02-31', type: 'out', category: 'food', amountPaise: 100 }, { id: 'y', date: TODAY, type: 'out', category: 'food', amountPaise: -1 }, { id: 'z', date: TODAY, type: 'out', category: 'food', amountPaise: 100 }], goals: [], budget: { monthlyPaise: 'x' } });
  assert.deepEqual(n.entries.map((e) => e.id), ['z']);
  assert.equal(n.budget, null);
  assert.equal(C.normalizeState(null), null);
});

test('coach tips never throw on empty or minimal data', () => {
  assert.ok(C.coachTips({ entries: [], goals: [], budget: null }, TODAY).length >= 1);
  assert.ok(C.coachTips(C.normalizeState(S.build(TODAY)), TODAY).length >= 2);
});

test('day plan: budget left ÷ days left in the month, fixed for the whole day', () => {
  // 9 Dec: 23 days left including today. ₹690 spent before today, ₹40 today, budget ₹1,800
  const entries = [mk({ date: '2026-12-01', type: 'in', category: 'pocket', amountPaise: 500000 }),
    mk({ date: '2026-12-02', type: 'out', category: 'food', amountPaise: 69000 }),
    mk({ date: '2026-11-30', type: 'out', category: 'food', amountPaise: 99900 }),
    mk({ date: TODAY, type: 'out', category: 'food', amountPaise: 4000 })];
  const p = C.dayPlan({ entries, goals: [], budget: { monthlyPaise: 180000 } }, TODAY);
  assert.equal(p.daysLeft, 23);
  assert.equal(p.basis, 'budget');
  assert.equal(p.poolPaise, 111000);           // 1,800 − 690 (today's spending does not move the limit)
  assert.equal(p.perDayPaise, 4800);           // ⌊1,110 ÷ 23⌋ = ₹48
  assert.equal(p.spentTodayPaise, 4000);
  assert.equal(p.leftTodayPaise, 800);
  entries.push(mk({ date: TODAY, type: 'out', category: 'travel', amountPaise: 2000 }));
  const q = C.dayPlan({ entries, goals: [], budget: { monthlyPaise: 180000 } }, TODAY);
  assert.equal(q.perDayPaise, 4800, 'the limit stays put as the day goes on');
  assert.equal(q.leftTodayPaise, -1200, 'over by ₹12');
  // last day of the month: everything that is left
  assert.equal(C.dayPlan({ entries: [], goals: [], budget: { monthlyPaise: 50000 } }, '2026-12-31').daysLeft, 1);
});

test('day plan: never more than you have; without a budget, money after goal savings', () => {
  const poor = [mk({ date: '2026-12-01', type: 'in', category: 'pocket', amountPaise: 23000 })];
  const a = C.dayPlan({ entries: poor, goals: [], budget: { monthlyPaise: 180000 } }, TODAY);
  assert.equal(a.basis, 'cash');
  assert.equal(a.perDayPaise, 1000, '₹230 in hand ÷ 23 days');
  // no budget: ₹3,000 in, ₹900 saved for a ₹2,000 goal due in 20 days => ₹1,100 set aside, ₹1,000 ÷ 23 = ₹43
  const g = goal();
  const entries = [mk({ date: '2026-12-01', type: 'in', category: 'pocket', amountPaise: 300000 }),
    mk({ date: '2026-12-02', type: 'out', category: 'savings', amountPaise: 90000, goalId: 'g' })];
  const b = C.dayPlan({ entries, goals: [g], budget: null }, TODAY);
  assert.equal(b.basis, 'cash');
  assert.equal(b.reservePaise, 110000);
  assert.equal(b.perDayPaise, 4300);
  assert.equal(b.goals.length, 1);
  assert.equal(b.goals[0].todayPaise, 5500, 'the goal alert\'s ₹55 a day');
  // saving today keeps both numbers where they were this morning
  entries.push(mk({ date: TODAY, type: 'out', category: 'savings', amountPaise: 5500, goalId: 'g' }));
  const c = C.dayPlan({ entries, goals: [g], budget: null }, TODAY);
  assert.equal(c.goals[0].todayPaise, 5500);
  assert.equal(c.goals[0].savedTodayPaise, 5500);
  assert.equal(c.perDayPaise, 4300);
  // nothing negative: more set aside than in hand
  const d = C.dayPlan({ entries: entries.slice(1), goals: [g], budget: null }, TODAY);
  assert.equal(d.perDayPaise, 0);
  // reached goals drop out; due and overdue goals ask for everything that is left
  const due = C.dayPlan({ entries: [], goals: [goal({ deadline: TODAY })], budget: null }, TODAY);
  assert.equal(due.goals[0].state, 'due');
  assert.equal(due.goals[0].todayPaise, 200000);
  const done = C.dayPlan({ entries: [mk({ date: '2026-12-02', type: 'out', category: 'savings', amountPaise: 200000, goalId: 'g' })], goals: [g], budget: null }, TODAY);
  assert.equal(done.goals.length, 0);
});

test('friends: lent and borrowed money moves what is in hand, never income or spending', () => {
  const entries = [mk({ date: '2026-12-01', type: 'in', category: 'pocket', amountPaise: 100000 }),
    mk({ date: '2026-12-02', type: 'out', category: 'food', amountPaise: 10000 }),
    mk({ date: '2026-11-25', type: 'out', category: 'lent', amountPaise: 20000, person: 'Ravi' }),
    mk({ date: '2026-12-05', type: 'in', category: 'borrowed', amountPaise: 5000, person: 'Meera' }),
    mk({ date: '2026-12-03', type: 'out', category: 'lent', amountPaise: 6000, person: 'Kabir' }),
    mk({ date: '2026-12-06', type: 'in', category: 'got_back', amountPaise: 6000, person: 'kabir' })];
  const t = C.totals(entries);
  assert.deepEqual([t.inPaise, t.spentPaise, t.lentPaise, t.owePaise, t.balancePaise], [100000, 10000, 20000, 5000, 75000]);
  assert.equal(C.spendByCategory(entries).totalPaise, 10000, 'lending is not spending');
  const l = C.loans(entries, TODAY);
  assert.deepEqual(l.map((p) => [p.person, p.net, p.days]), [['Ravi', 20000, 14], ['Meera', -5000, 4]], 'Kabir is settled (names match in any case)');
  const al = C.buildAlerts({ entries, goals: [], budget: null }, TODAY).filter((a) => a.id.startsWith('loan-'));
  assert.deepEqual(al.map((a) => [a.text, a.level]), [['Ravi has owed you ₹200 for 14 days.', 'warn']], 'only debts a week old or more');
  // a name is required, and kept tidy
  const v = C.validateEntry({ type: 'out', category: 'lent', amount: '50', date: TODAY, person: '  ' }, TODAY, []);
  assert.equal(v.errors.person, 'Whose money is it? Type a name.');
  const ok = C.validateEntry({ type: 'in', category: 'borrowed', amount: '50', date: TODAY, person: ' Meera   K ' }, TODAY, []);
  assert.equal(ok.value.person, 'Meera K');
  // a loan category cannot pose as the wrong direction
  assert.ok(C.validateEntry({ type: 'in', category: 'lent', amount: '50', date: TODAY, person: 'A' }, TODAY, []).errors.category);
});

test('next pocket money: the usual gap after the last one, a month when there is only one', () => {
  const pm = (d) => mk({ date: d, type: 'in', category: 'pocket', amountPaise: 250000 });
  assert.equal(C.nextPocket([], TODAY), null);
  assert.deepEqual(C.nextPocket([pm('2026-11-20')], TODAY), { last: '2026-11-20', gap: 30, guessed: true, due: '2026-12-20', inDays: 11 });
  const n = C.nextPocket([pm('2026-09-01'), pm('2026-10-01'), pm('2026-10-03'), pm('2026-11-01')], TODAY);
  assert.equal(n.gap, 29, 'gaps under 5 days are ignored; the lower middle of 29 and 30');
  assert.equal(n.due, C.addDays('2026-11-01', 29));
  assert.ok(n.inDays < 0, 'overdue shows as negative days');
});
