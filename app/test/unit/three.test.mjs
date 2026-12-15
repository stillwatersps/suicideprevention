// The plan path, "Is this helping?", and a simpler Home with grouped tools: the rules, with no browser and no phone.
import test from 'node:test';
import assert from 'node:assert/strict';
import { walkParts, hasWritten, stepTo } from '../../src/logic/planwalk.js';
import { emptyPlan } from '../../src/logic/plan.js';
import { emptyHelped, cleanHelped, addAnswer, addOverall, answeredToday, summary, overallDue, notHelpingTwice, daysBetween, ASKING } from '../../src/logic/helped.js';
import { EVERY, GROUPS, TOOLS } from '../../src/logic/tools.js';
import { CONFIG } from '../../src/core/config.js';
import { KEYS } from '../../src/core/storage.js';
import { defaultSettings } from '../../src/core/migrations.js';

const limits = CONFIG.helped;
const plan = (o) => Object.assign(emptyPlan(), o);

test('the plan path goes through the parts with something in them, in order, and always part 5 for 988', () => {
  assert.deepEqual(walkParts(plan({ signs: ['a'], people: [{ name: 'S', phone: '' }], safer: ['b'] })), ['signs', 'people', 'pros', 'safer']);
  assert.deepEqual(walkParts(emptyPlan()), ['pros']);
  assert.equal(hasWritten(emptyPlan()), false);
  assert.equal(hasWritten(plan({ coping: ['a walk'] })), true);
  assert.equal(stepTo(0, -1, 4), 0);
  assert.equal(stepTo(3, 1, 4), 4);
  assert.equal(stepTo(4, 1, 4), 4);
});

test('answers keep only a tool, a day and yes / a little / no; one per tool per day; nothing typed', () => {
  let h = addAnswer(emptyHelped(), 'ground', '2026-12-15', 'yes', limits);
  h = addAnswer(h, 'ground', '2026-12-15', 'little', limits);
  h = addAnswer(h, 'made-up', '2026-12-15', 'yes', limits);
  h = addAnswer(h, 'wind', '2026-12-15', 'brilliant', limits);
  h = addAnswer(h, 'ride', '2026-12-15', 'yes', limits); // Ten minutes at a time promises nothing about it is kept
  assert.deepEqual(h.answers, [{ tool: 'ground', day: '2026-12-15', a: 'little' }]);
  assert.equal(answeredToday(h, 'ground', '2026-12-15'), true);
  assert.equal(answeredToday(h, 'wind', '2026-12-15'), false);
  const dirty = cleanHelped({ answers: [{ tool: 'ground', day: '2026-01-01', a: 'yes', note: 'typed words' }, { tool: 'wind', day: '2026-12-10', a: 'no', note: 'typed' }], overall: [{ day: 'x', a: 'yes' }] }, limits, '2026-12-15');
  assert.deepEqual(dirty, { answers: [{ tool: 'wind', day: '2026-12-10', a: 'no' }], overall: [] });
  assert.deepEqual(cleanHelped('broken', limits, '2026-12-15'), emptyHelped());
  assert.equal(KEYS.helped, 'tidelight.helped.v1');
  assert.ok(ASKING.every((tool) => EVERY.some((x) => x.id === tool)), 'every tool that asks is a real tool');
});

test('what helped is listed most helpful first; no score is kept', () => {
  let h = emptyHelped();
  h = addAnswer(h, 'ground', '2026-12-14', 'no', limits);
  h = addAnswer(h, 'wind', '2026-12-14', 'yes', limits);
  h = addAnswer(h, 'wind', '2026-12-15', 'little', limits);
  assert.deepEqual(summary(h, '2026-12-01'), [{ tool: 'wind', yes: 1, little: 1, no: 0 }, { tool: 'ground', yes: 0, little: 0, no: 1 }]);
  assert.deepEqual(summary(h, '2026-12-15'), [{ tool: 'wind', yes: 0, little: 1, no: 0 }]);
});

test('"Is Tidelight helping?" comes two weeks after the first day, then two weeks after each answer', () => {
  assert.equal(daysBetween('2026-12-01', '2026-12-15'), 14);
  assert.equal(overallDue(emptyHelped(), '2026-12-02', '2026-12-15', 14), false);
  assert.equal(overallDue(emptyHelped(), '2026-12-01', '2026-12-15', 14), true);
  assert.equal(overallDue(emptyHelped(), null, '2026-12-15', 14), false);
  const answered = addOverall(emptyHelped(), '2026-12-10', 'little', limits);
  assert.equal(overallDue(answered, '2026-11-01', '2026-12-15', 14), false);
  assert.equal(overallDue(answered, '2026-11-01', '2026-12-24', 14), true);
});

test('two "Not really" answers in a row, and only then, bring the gentle note', () => {
  let h = addOverall(emptyHelped(), '2026-11-15', 'no', limits);
  assert.equal(notHelpingTwice(h), false);
  h = addOverall(h, '2026-11-29', 'little', limits);
  h = addOverall(h, '2026-12-13', 'no', limits);
  assert.equal(notHelpingTwice(h), false);
  h = addOverall(h, '2026-12-27', 'no', limits);
  assert.equal(notHelpingTwice(h), true);
});

test('every tool is in exactly one group of All tools, and none is removed', () => {
  const grouped = GROUPS.flatMap((g) => g.tools);
  assert.equal(new Set(grouped).size, grouped.length);
  assert.deepEqual(grouped.slice().sort(), EVERY.map((t) => t.id).sort());
  assert.ok(TOOLS.some((t) => t.id === 'planwalk' && t.push === 'planwalk'), 'the plan path can be pinned to Home');
});

test('Home is simple unless the person chooses everything', () => {
  assert.equal(defaultSettings().homeSimple, true);
});
