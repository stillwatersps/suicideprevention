// The welcome back after a day with no check-in, and reminders that ease off (src/logic/missed.js,
// src/logic/spread.js). A founder asked for both on December 8, 2026: a gentle prompt to come back,
// the choice to add yesterday or leave it blank, and reminders that never feel overbearing.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { showWelcomeBack, yesterdayNoon } from '../../src/logic/missed.js';
import { planReminders, easedSlots } from '../../src/logic/spread.js';
import { dateKey } from '../../src/logic/streaks.js';

const at = (y, m, d, h = 9) => new Date(y, m - 1, d, h, 0, 0, 0);
const entry = (date) => ({ t: date.toISOString() });
const now = at(2026, 12, 8, 10);

test('a welcome back shows after a day with no check-in, for someone who was here before', () => {
  assert.equal(showWelcomeBack({ log: [entry(at(2026, 12, 6))], now }), true);
  assert.equal(showWelcomeBack({ log: [], now, firstDay: '2026-12-01' }), true);
});

test('never on a day already checked in, after a day that was checked in, or once answered today', () => {
  assert.equal(showWelcomeBack({ log: [entry(at(2026, 12, 6)), entry(at(2026, 12, 8, 8))], now }), false);
  assert.equal(showWelcomeBack({ log: [entry(at(2026, 12, 7, 20))], now }), false);
  assert.equal(showWelcomeBack({ log: [entry(at(2026, 12, 6))], now, seenKey: '2026-12-08' }), false);
});

test('never in the first days: set up yesterday or today, with nothing kept before', () => {
  assert.equal(showWelcomeBack({ log: [], now }), false);
  assert.equal(showWelcomeBack({ log: [], now, firstDay: '2026-12-07' }), false);
  assert.equal(showWelcomeBack({ log: [], now, firstDay: '2026-12-08' }), false);
});

test('a check-in added for yesterday lands on yesterday, across a month and a year', () => {
  assert.equal(dateKey(yesterdayNoon(now)), '2026-12-07');
  assert.equal(dateKey(yesterdayNoon(at(2027, 1, 1, 0))), '2026-12-31');
  assert.equal(dateKey(yesterdayNoon(at(2026, 3, 1, 23))), '2026-02-28');
});

test('reminders: every time today and tomorrow, one a day to day 6, then every third day', () => {
  assert.deepEqual([0, 1, 2, 3, 6, 7, 8, 9, 10, 13].map((day) => easedSlots(day, 3)), [3, 3, 1, 1, 1, 1, 0, 0, 1, 1]);
  const plan = planReminders({ now: at(2026, 12, 8, 6), times: ['09:00', '14:00', '19:00'], days: 14, maxPending: 57, easeOff: true });
  const perDay = {};
  plan.forEach((p) => { perDay[p.day] = (perDay[p.day] || 0) + 1; });
  assert.deepEqual(perDay, { 0: 3, 1: 3, 2: 1, 3: 1, 4: 1, 5: 1, 6: 1, 7: 1, 10: 1, 13: 1 });
  assert.equal(plan.length, 14, 'two weeks unopened: 14 reminders, not 42');
  assert.ok(plan.every((p) => p.away === p.day >= 2), 'from day 2 the softer words');
  assert.ok(plan.filter((p) => p.day >= 2).every((p) => p.slot === 0), 'the quieter ones come at the first check-in time');
});

test('without easeOff, reminders are as before', () => {
  const plan = planReminders({ now: at(2026, 12, 8, 6), times: ['09:00', '14:00', '19:00'], days: 4 });
  assert.equal(plan.length, 12);
  assert.ok(plan.every((p) => p.away === false));
});
