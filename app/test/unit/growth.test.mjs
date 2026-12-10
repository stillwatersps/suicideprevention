// My growth (src/logic/growth.js): counts only, by week; never what was said.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { growthWeeks, growthMessage, addToTally, cleanTally, emptyTally, weekRanges } from '../../src/logic/growth.js';

const now = new Date(2026, 11, 8, 15, 0); // December 8, 2026, local time
const at = (daysAgo, hour = 10) => { const d = new Date(2026, 11, 8 - daysAgo, hour); return d; };

test('four weeks, each of seven days, newest last, ending today', () => {
  const r = weekRanges(now, 4);
  assert.equal(r.length, 4);
  assert.equal(r[3].end.getDate(), 8);
  assert.equal(r[3].start.getDate(), 2);
  assert.equal(r[2].end.getDate(), 1);
});

test('counts how often, from what is already saved, and skips anything odd', () => {
  const log = [{ t: at(0).toISOString(), feeling: 'Very low', note: 'private' }, { t: at(0, 18).toISOString() }, { t: at(3).toISOString() }, { t: at(9).toISOString() }, null, { t: 'nonsense' }];
  const sessions = [{ startedAt: at(1).toISOString(), completed: true, completedSeconds: 300 }, { startedAt: at(1).toISOString(), completed: false, completedSeconds: 30 }, 'odd'];
  const journal = [{ date: at(2), text: 'private words' }, { date: 'bad' }];
  const good = { days: [{ day: '2026-12-07', things: ['a walk'] }, { day: '2026-12-06', things: [] }] };
  let tally = emptyTally();
  tally = addToTally(tally, 'hope', at(0), 120);
  tally = addToTally(tally, 'hope', at(0), 120);
  tally = addToTally(tally, 'reflections', at(4), 120);
  tally = addToTally(tally, 'not a kind', at(4), 120);
  const weeks = growthWeeks({ log, sessions, journal, good, tally }, now, 4);
  assert.deepEqual(weeks[3].counts, { checkins: 3, checkinDays: 2, meditations: 1, minutes: 5, journal: 1, goodDays: 1, hope: 2, reflections: 1 });
  assert.equal(weeks[2].counts.checkins, 1);
  assert.ok(!JSON.stringify(weeks).includes('private') && !JSON.stringify(weeks).includes('Very low'), 'no words or moods in the counts');
});

test('the tally keeps only counts, of known kinds, for the newest days', () => {
  const kept = cleanTally({ days: { '2026-12-08': { hope: 2, reflections: -1, words: 5 }, '2025-01-01': { hope: 3 }, nope: {} } }, 120, now);
  assert.deepEqual(kept, { days: { '2026-12-08': { hope: 2 } } });
  for (const odd of [null, 'x', { days: 3 }]) assert.deepEqual(cleanTally(odd, 120, now), emptyTally());
});

test('the message has only the kinds chosen, and only those with something in them', () => {
  const week = { counts: { checkins: 4, checkinDays: 3, meditations: 0, minutes: 0, journal: 1, goodDays: 0, hope: 2, reflections: 0 } };
  const say = (kind, n, m) => `${kind}:${n}${m !== undefined ? '/' + m : ''}`;
  assert.equal(growthMessage(week, ['checkins', 'hope', 'meditations'], { lead: 'My week', none: 'quiet', say }), 'My week\n- checkins:4/3\n- hope:2');
  assert.equal(growthMessage(week, ['meditations'], { lead: 'My week', none: 'quiet', say }), 'My week\nquiet');
});
