/* Unit tests for Gullak's sentence parser (v2). Run: node --test tests/parse.test.js */
const test = require('node:test');
const assert = require('node:assert/strict');
const P = require('../v2/parse.js');
const T = '2026-12-11'; // a Friday
const goals = [{ id: 'g1', name: 'Headphones' }, { id: 'g2', name: 'Sports shoes' }];
const p = (s) => P.parse(s, { today: T, goals });

test('plain expense with keyword category', () => {
  const r = p('40 samosa');
  assert.equal(r.kind, 'entry');
  assert.deepEqual(r.input, { type: 'out', category: 'food', amount: '40', date: T, note: 'Samosa', goalId: null });
});
test('filler words removed, note keeps the rest', () => {
  const r = p('spent ₹120 on pizza with friends');
  assert.equal(r.input.amount, '120'); assert.equal(r.input.category, 'food'); assert.equal(r.input.note, 'Pizza with friends');
});
test('money in: pocket money and gifts', () => {
  assert.deepEqual([p('got 500 pocket money').input.type, p('got 500 pocket money').input.category], ['in', 'pocket']);
  assert.equal(p('received 1000 birthday gift from nani').input.category, 'gift');
  assert.equal(p('+300 tutoring').input.type, 'in');
  assert.equal(p('got 200').missing, 'category');
});
test('savings go to the named goal', () => {
  const r = p('saved 300 for headphones');
  assert.equal(r.input.category, 'savings'); assert.equal(r.input.goalId, 'g1');
  assert.equal(p('put 100 in gullak').missing, 'goal');
});
test('relative and explicit dates', () => {
  assert.equal(p('80 auto yesterday').input.date, '2026-12-10');
  assert.equal(p('80 auto day before yesterday').input.date, '2026-12-09');
  assert.equal(p('50 metro 3 days ago').input.date, '2026-12-08');
  assert.equal(p('150 movie on monday').input.date, '2026-12-07');
  assert.equal(p('150 movie last friday').input.date, '2026-12-04');
  assert.equal(p('60 pen 5 dec').input.date, '2026-12-05');
  assert.equal(p('60 pen 5/12').input.date, '2026-12-05');
  assert.equal(p('60 pen 25 dec').input.date, '2025-12-25'); // no year + future -> last year
  assert.equal(p('70 lunch tomorrow').input.date, '2026-12-12'); // core.validateEntry rejects this later
});
test('impossible date and negative amount are errors', () => {
  assert.equal(p('40 chai 31 feb').dateError, "That date doesn't exist.");
  assert.equal(p('-40 chai').kind, 'error');
});
test('amount formats', () => {
  assert.equal(p('rs 49.50 juice').input.amount, '49.50');
  assert.equal(p('1,200 shoes').input.amount, '1,200');
  assert.equal(p('1.5k jacket').input.amount, '1500');
  assert.equal(p('2 samosas for 40').input.amount, '40');
  assert.equal(p('40/- chai').input.amount, '40');
});
test('unknown category asks', () => {
  assert.equal(p('99 something').missing, 'category');
});
test('questions', () => {
  assert.equal(p('where did my money go?').intent, 'where');
  assert.deepEqual([p('how much did I spend on food this week?').intent, p('how much did I spend on food this week?').category, p('how much did I spend on food this week?').period], ['catspend', 'food', 'week']);
  assert.equal(p('how am I doing').intent, 'balance');
  assert.equal(p('show my goals').intent, 'goals');
  assert.equal(p('any tips?').intent, 'tips');
  assert.equal(p('find samosa').intent, 'search');
  assert.equal(p('find samosa').q, 'samosa');
  assert.equal(p('hello').intent, 'hello');
  assert.equal(p('chai').intent, 'noamount');
});
test('budget and goal commands', () => {
  assert.deepEqual(p('budget 2000'), { kind: 'budget', amount: '2000' });
  assert.equal(p('remove budget').kind, 'budget-clear');
  const g = p('goal cycle 5000 by 31 jan');
  assert.equal(g.kind, 'goal'); assert.deepEqual(g.input, { name: 'Cycle', target: '5000', deadline: '2027-01-31' });
  assert.equal(p('goal trip 3000 in 2 months').input.deadline, '2027-02-11');
});
