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
import { chooseStep } from '../../src/logic/homestep.js';
import { readFileSync } from 'node:fs';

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
  h = addAnswer(h, 'kind', '2026-12-15', 'brilliant', limits);
  // Ten minutes at a time, Wind down for sleep and Another way to see it promise that nothing about them is kept.
  for (const tool of ['ride', 'wind', 'reframe']) h = addAnswer(h, tool, '2026-12-15', 'yes', limits);
  assert.deepEqual(h.answers, [{ tool: 'ground', day: '2026-12-15', a: 'little' }]);
  assert.equal(answeredToday(h, 'ground', '2026-12-15'), true);
  assert.equal(answeredToday(h, 'kind', '2026-12-15'), false);
  const dirty = cleanHelped({ answers: [{ tool: 'ground', day: '2026-01-01', a: 'yes', note: 'typed words' }, { tool: 'kind', day: '2026-12-10', a: 'no', note: 'typed' }], overall: [{ day: 'x', a: 'yes' }] }, limits, '2026-12-15');
  assert.deepEqual(dirty, { answers: [{ tool: 'kind', day: '2026-12-10', a: 'no' }], overall: [] });
  assert.deepEqual(cleanHelped('broken', limits, '2026-12-15'), emptyHelped());
  assert.equal(KEYS.helped, 'tidelight.helped.v1');
  assert.ok(ASKING.every((tool) => EVERY.some((x) => x.id === tool)), 'every tool that asks is a real tool');
});

test('what helped is listed most helpful first; no score is kept', () => {
  let h = emptyHelped();
  h = addAnswer(h, 'ground', '2026-12-14', 'no', limits);
  h = addAnswer(h, 'kind', '2026-12-14', 'yes', limits);
  h = addAnswer(h, 'kind', '2026-12-15', 'little', limits);
  assert.deepEqual(summary(h, '2026-12-01'), [{ tool: 'kind', yes: 1, little: 1, no: 0 }, { tool: 'ground', yes: 0, little: 0, no: 1 }]);
  assert.deepEqual(summary(h, '2026-12-15'), [{ tool: 'kind', yes: 0, little: 1, no: 0 }]);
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

test('Simple Home\'s one step: the check-in while one is left, then a pick, then the suggestion; in the harder time, the pick', () => {
  assert.equal(chooseStep({ checkInLeft: true, picks: false, hardTimeNow: false }), 'tl-home-next');
  assert.equal(chooseStep({ checkInLeft: true, picks: true, hardTimeNow: false }), 'tl-home-next');
  assert.equal(chooseStep({ checkInLeft: true, picks: true, hardTimeNow: true }), 'tl-home-yours');
  assert.equal(chooseStep({ checkInLeft: false, picks: true, hardTimeNow: false }), 'tl-home-yours');
  assert.equal(chooseStep({ checkInLeft: false, picks: false, hardTimeNow: true }), 'tl-home-suggest');
  assert.equal(chooseStep({ checkInLeft: false, picks: false, hardTimeNow: false }), 'tl-home-suggest');
});

test('no screen that promises to keep nothing asks "Did this help?" (a reread, December 15, 2026)', () => {
  const page = readFileSync(new URL('../../src/text/redesign.en.html', import.meta.url), 'utf8');
  const screen = (id) => { const at = page.indexOf('id="tl-' + id + '"'); return page.slice(at, page.indexOf('</section>', at)); };
  for (const id of ['ride', 'wind', 'reframe', 'ground', 'kind', 'planwalk']) {
    const promises = /nothing (about it |here |you write here )?is kept|not a record/i.test(screen(id).replace(/<!--[\s\S]*?-->/g, ''));
    const asks = screen(id).includes('data-helped-slot');
    assert.ok(!(promises && asks), id + ' promises to keep nothing, yet asks');
    assert.equal(asks, ASKING.includes(id), id + ': asks on the screen only if it is listed as asking, and the other way round');
  }
});

test('features set aside are listed in one place, and a test can bring one back', async () => {
  const { shelved } = await import('../../src/core/shelf.js');
  assert.deepEqual(Object.keys(CONFIG.shelved).sort(), ['builder', 'health', 'live', 'step', 'streaks']);
  assert.equal(shelved('streaks'), true);
  assert.equal(shelved('plan'), false, 'nothing else is shelved');
  globalThis.window = { __tidelight: { unshelve: ['streaks'] } };
  try { assert.equal(shelved('streaks'), false); assert.equal(shelved('builder'), true); } finally { delete globalThis.window; }
});
