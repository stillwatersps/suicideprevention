// "Make Tidelight yours": the rules, with no browser and no phone.
import test from 'node:test';
import assert from 'node:assert/strict';
import { emptyYours, cleanYours, hasAnswers, offerShows, picksFor, partOfDay, inHardTime, planChoices, missingFromPlan, yoursLines, CALM, MORE, PICKS } from '../../src/logic/yours.js';
import { CONFIG } from '../../src/core/config.js';
import { KEYS } from '../../src/core/storage.js';
import { TOOLS, MORE as MORE_TOOLS } from '../../src/logic/tools.js';

const limits = CONFIG.yours;
const y = (o) => Object.assign(emptyYours(), o);

test('only known choice ids come back, in the order shown; anything else is dropped', () => {
  const clean = cleanYours({ calm: ['write', 'nonsense', 'breathe', 'write'], hard: 'midnight', more: ['grief', 'sleep', 'stress', 'alone'], firstDay: '2026-12-01', offer: 'sure', typed: 'my words' }, limits);
  assert.deepEqual(clean.calm, ['breathe', 'write']);
  assert.equal(clean.hard, null);
  assert.deepEqual(clean.more, ['sleep', 'stress', 'alone']); // at most three, in the order shown
  assert.equal(clean.offer, 'waiting');
  assert.equal(clean.typed, undefined);
  assert.deepEqual(cleanYours('broken', limits), emptyYours());
  assert.deepEqual(cleanYours(null, limits), emptyYours());
});

test('the offer waits for the second day, and never shows on a quiet day, after Not now, or once answered', () => {
  const day1 = y({ firstDay: '2026-12-12' });
  assert.equal(offerShows(day1, '2026-12-12', { onboarded: true, quiet: false }), false);
  assert.equal(offerShows(day1, '2026-12-13', { onboarded: true, quiet: false }), true);
  assert.equal(offerShows(day1, '2026-12-13', { onboarded: true, quiet: true }), false);
  assert.equal(offerShows(day1, '2026-12-13', { onboarded: false, quiet: false }), false);
  assert.equal(offerShows(y({ firstDay: '2026-12-12', offer: 'dismissed' }), '2026-12-20', { onboarded: true, quiet: false }), false);
  assert.equal(offerShows(y({ firstDay: '2026-12-12', calm: ['breathe'] }), '2026-12-20', { onboarded: true, quiet: false }), false);
  assert.equal(offerShows(y({}), '2026-12-20', { onboarded: true, quiet: false }), false);
});

test('what Home shows first takes one from each answer in turn, so every answer is seen', () => {
  assert.deepEqual(picksFor(y({ more: ['sleep', 'stress', 'alone'] }), 3), ['wind', 'reset', 'circle']);
  assert.deepEqual(picksFor(y({ more: ['moments'], calm: ['breathe', 'write'] }), 3), ['plan', 'reset', 'journal']);
  assert.deepEqual(picksFor(y({ more: ['stress'], calm: ['breathe'] }), 3), ['reset', 'ground']);
  assert.deepEqual(picksFor(y({ calm: ['outside'] }), 3), []);
  assert.deepEqual(picksFor(emptyYours(), 3), []);
  assert.equal(hasAnswers(emptyYours()), false);
  assert.equal(hasAnswers(y({ hard: 'none' })), true);
});

test('every pick opens a real tool or screen, and every choice leads somewhere it can', () => {
  const tools = new Set([...TOOLS, ...MORE_TOOLS].map((t) => t.id));
  Object.values(PICKS).forEach((pick) => assert.ok(pick.push || tools.has(pick.tool), JSON.stringify(pick)));
  [...CALM, ...MORE].forEach((c) => c.picks.forEach((id) => assert.ok(PICKS[id], id)));
});

test('the harder part of the day is only ever named as "this morning", "this evening" and so on', () => {
  assert.deepEqual([4, 5, 11, 12, 16, 17, 21, 22, 23].map(partOfDay), ['night', 'morning', 'morning', 'afternoon', 'afternoon', 'evening', 'evening', 'night', 'night']);
  assert.equal(inHardTime(y({ hard: 'evening' }), 19), true);
  assert.equal(inHardTime(y({ hard: 'evening' }), 9), false);
  assert.equal(inHardTime(y({ hard: 'changes' }), 19), false);
  assert.equal(inHardTime(y({ hard: 'none' }), 3), false);
});

test('only calm choices go to the safety plan, and words already there are not added twice', () => {
  assert.deepEqual(planChoices(y({ calm: ['breathe', 'outside'], more: ['grief'] })), ['breathe', 'outside']);
  assert.deepEqual(missingFromPlan(['Slow breathing', 'Getting outside'], ['slow breathing ']), ['Getting outside']);
});

test('a copy of the data lists the answers in words; the key is its own', () => {
  const say = (k) => ({ 'calm.q': 'Calm?', 'calm.breathe': 'Slow breathing', 'hard.q': 'When?', 'hard.evening': 'Evenings', 'more.q': 'More?', 'more.sleep': 'Sleep' }[k]);
  assert.deepEqual(yoursLines(y({ calm: ['breathe'], hard: 'evening', more: ['sleep'] }), say), ['Calm? Slow breathing', 'When? Evenings', 'More? Sleep']);
  assert.deepEqual(yoursLines(emptyYours(), say), []);
  assert.equal(KEYS.yours, 'tidelight.yours.v1');
});
