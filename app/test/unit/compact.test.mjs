// The compact form of what grows on the phone (src/core/compact.js): every value comes back exactly.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { packed, unpacked, COMPACT_MARK, encodeCheckIn, decodeCheckIn } from '../../src/core/compact.js';

const LOG = 'tidelight.log.v1';
const same = (a, b) => assert.deepEqual(JSON.parse(a), JSON.parse(b));
let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const pick = (list) => list[Math.floor(rnd() * list.length)];

test('a thousand random check-ins, of every kind the app writes, come back exactly', () => {
  const list = [];
  for (let i = 0; i < 1000; i += 1) {
    const t = new Date(Date.UTC(2026, 0, 1) + Math.floor(rnd() * 3e10)).toISOString();
    const slot = pick(['morning', 'midday', 'afternoon', 'evening']);
    if (rnd() < 0.5) list.push({ t, slot, feeling: pick(['Very low', 'Okay', 'Muy bajo', '']), needs: [], kind: 'quick', mood: 1 + Math.floor(rnd() * 5), tags: rnd() < 0.5 ? [pick(['Tired', 'Work', 'Sueño'])] : [], note: rnd() < 0.3 ? 'My own words, "quoted", with emoji 🌊 and a\nnew line.' : '', ...(rnd() < 0.1 ? { late: true } : {}) });
    else list.push({ t, slot, feeling: pick(['Calm', 'Angry', '']), needs: rnd() < 0.5 ? ['Rest', 'Someone to talk to'] : [] });
  }
  const text = JSON.stringify(list);
  const stored = packed(LOG, text);
  assert.ok(stored.startsWith(COMPACT_MARK) && stored.length < text.length * 0.6, `smaller: ${stored.length} of ${text.length}`);
  same(unpacked(LOG, stored), text);
});

test('an older, full value is read as it is, and a compact value is never packed twice', () => {
  const full = JSON.stringify([{ t: '2026-12-08T10:00:00.000Z', slot: 'morning', feeling: 'Okay', needs: [] }]);
  assert.equal(unpacked(LOG, full), full);
  const once = packed(LOG, full);
  assert.equal(packed(LOG, once), once);
});

test('anything unusual is kept exactly as it was: unknown fields, odd times, other shapes', () => {
  for (const item of [{ t: 'not a time', feeling: 'Okay' }, { t: '2026-12-08T10:00:00Z', slot: 'morning' }, { t: '2026-12-08T10:00:00.000Z', slot: 'night', feeling: 'x' }, { t: '2026-12-08T10:00:00.000Z', extra: 1 }]) {
    same(JSON.stringify([decodeCheckIn(encodeCheckIn(item))]), JSON.stringify([item]));
  }
  for (const odd of ['null', '{}', '"text"', 'not json']) assert.equal(packed(LOG, odd), odd);
});

test('the person\'s own words are kept character for character', () => {
  const note = 'Ünïcödé, "quotes", \\ backslashes, tabs\tand  double  spaces ';
  const text = JSON.stringify([{ t: '2026-12-08T10:00:00.000Z', slot: 'evening', feeling: 'Low', needs: [], kind: 'quick', mood: 2, tags: [], note }]);
  assert.equal(JSON.parse(unpacked(LOG, packed(LOG, text)))[0].note, note);
});

test('the calendar and the Daily check-in come back with the same content', () => {
  const days = { '2026-12-07': { dateKey: '2026-12-07', checkInsCompleted: 3, checkInGoal: 3, meditationsCompleted: 1, status: 'complete' }, '2026-12-08': { dateKey: '2026-12-08', checkInsCompleted: 0, checkInGoal: 3, meditationsCompleted: 0, status: 'inProgress' }, odd: { something: 'else' } };
  same(unpacked('tidelight.days', packed('tidelight.days', JSON.stringify(days))), JSON.stringify(days));
  const state = { feeling: 'calm', checkins: ['2026-12-07T10:00:00.000Z', '2026-12-08T11:30:00.123Z'], entries: [{ id: 1, text: 'Mine.' }], step: 0 };
  same(unpacked('tidelight.checkin.v1', packed('tidelight.checkin.v1', JSON.stringify(state))), JSON.stringify(state));
});

test('keys the format doesn\'t cover are stored exactly as given', () => {
  const text = JSON.stringify({ name: 'Sky' });
  assert.equal(packed('tidelight.profile', text), text);
  assert.equal(unpacked('tidelight.profile', text), text);
});

test('the largest history a person could have still comes back whole: 40,000 of the fullest check-ins', () => {
  const list = [];
  for (let i = 0; i < 40000; i += 1) {
    const t = new Date(Date.UTC(2004, 0, 1) + i * 17280000).toISOString(); // five a day for twenty-two years
    if (i % 2) list.push({ t, slot: 'afternoon', feeling: 'Muy abrumado/a', needs: [], kind: 'quick', mood: 1, tags: ['Cansado/a', 'Estresado/a', 'Feliz', 'Concentrado/a', 'Ansioso/a', 'Agradecido/a'], note: '"ñ'.repeat(60), late: true });
    else list.push({ t, slot: 'afternoon', feeling: 'Desconectado/a', needs: Array.from({ length: 8 }, (_, k) => 'Un descanso de mis pensamientos ' + k) });
  }
  const text = JSON.stringify(list);
  const stored = packed(LOG, text);
  assert.ok(stored.startsWith(COMPACT_MARK));
  same(unpacked(LOG, stored), text);
  same(unpacked(LOG, stored, true), text);
});
