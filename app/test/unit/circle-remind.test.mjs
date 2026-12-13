// The reminder to share with my circle: when it falls, and what it may say.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { cleanTime, planCircleReminders } from '../../src/logic/circle-remind.js';
import { CONFIG } from '../../src/core/config.js';

const read = (path) => readFileSync(new URL('../../' + path, import.meta.url), 'utf8');

test('only a real 24-hour time turns it on', () => {
  for (const ok of ['00:00', '07:05', '19:00', '23:59']) assert.equal(cleanTime(ok), ok);
  for (const bad of [null, undefined, '', '7:00', '24:00', '19:60', '19:00:00', 1900, {}, 'evening']) assert.equal(cleanTime(bad), null);
});

test('three days ahead: today if the time is still to come, otherwise from tomorrow', () => {
  const morning = new Date(2026, 11, 7, 9, 0);
  let plan = planCircleReminders(morning, '19:00', [280, 281, 282]);
  assert.deepEqual(plan.map((r) => [r.id, r.at.getDate(), r.at.getHours(), r.at.getMinutes()]), [[280, 7, 19, 0], [281, 8, 19, 0], [282, 9, 19, 0]]);
  const night = new Date(2026, 11, 7, 21, 0);
  plan = planCircleReminders(night, '19:00', [280, 281, 282]);
  assert.deepEqual(plan.map((r) => r.at.getDate()), [8, 9, 10]);
  const endOfMonth = new Date(2026, 11, 31, 20, 0);
  plan = planCircleReminders(endOfMonth, '08:30', [280, 281, 282]);
  assert.deepEqual(plan.map((r) => [r.at.getMonth(), r.at.getDate()]), [[0, 1], [0, 2], [0, 3]]);
  assert.deepEqual(planCircleReminders(morning, 'bad', [280]), []);
});

test('its ids are its own, and with them the app stays inside the iPhone limit of 64 pending reminders', () => {
  const r = CONFIG.reminders;
  const fixed = [r.testId, r.followId, r.visitId];
  assert.equal(new Set([...r.circleIds, ...fixed]).size, r.circleIds.length + fixed.length);
  for (const id of r.circleIds) assert.ok(id >= r.firstId + r.maxPending, `circle id ${id} could clash with a check-in reminder`);
  assert.ok(r.maxPending + r.circleIds.length + fixed.length <= 64);
});

test('the reminder never carries a name, the circle, or a feeling: only the fixed discreet words', () => {
  const code = read('src/ui/circle-remind.js').replace(/\/\/.*$/gm, '');
  assert.match(code, /onceWords\(\)/);
  assert.ok(!/body:(?!\s*words\.body)/.test(code), 'the body is only onceWords().body');
  assert.ok(!/title:(?!\s*words\.title)/.test(code), 'the title is only onceWords().title');
  assert.ok(!/fetch\(|XMLHttpRequest|sendBeacon|WebSocket|smsLink|location\.href/.test(code), 'it sends nothing and opens nothing');
});
