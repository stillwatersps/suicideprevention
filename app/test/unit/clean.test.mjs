// Whatever was stored, or came in a backup file, made safe to use (src/logic/clean.js): nothing a person could really
// have is changed, and nothing hostile or damaged gets through. All data here is made up. Run: npm run test:unit
import test from 'node:test';
import assert from 'node:assert/strict';
import { cleanStored, cleanText, readClean, CLEANED } from '../../src/logic/clean.js';
import { readBackup, buildBackup, forThisPhone, BACKUP_KIND } from '../../src/logic/backup.js';
import { createStore, memoryBackend, KEYS } from '../../src/core/storage.js';
import { packed, unpacked } from '../../src/core/compact.js';
import { defaultSettings } from '../../src/core/migrations.js';
import { CONFIG } from '../../src/core/config.js';
import { spreadTimes, effectiveTimes, planReminders, strayReminders } from '../../src/logic/spread.js';
import { evaluate } from '../../src/logic/streaks.js';
import { builtIn } from '../../src/logic/meditations.js';
import { generateMeditation } from '../../src/logic/generate.js';
import { smsLink } from '../../src/extras-logic.js';
import { NOW, MOOD, REAL } from '../fixtures/stored.mjs';

const J = JSON.stringify;
const NAMES = Object.keys(KEYS).filter((name) => name !== 'oldReminders');
const clean = (name, value) => cleanStored(name, value, NOW);

const rawOf = (name) => (typeof REAL[name] === 'string' ? REAL[name] : J(REAL[name]));

test('every key the app stores has a rule here, and an example of what a real phone holds', () => {
  assert.deepEqual([...CLEANED].sort(), [...NAMES].sort());
  assert.deepEqual(Object.keys(REAL).sort(), [...NAMES].sort());
});

test('what a real phone holds is not changed: not when read, and not a character of it in a backup file', () => {
  for (const name of NAMES) {
    assert.deepEqual(clean(name, REAL[name]), REAL[name], name);
    assert.equal(cleanText(KEYS[name], rawOf(name), NOW), rawOf(name), name);
  }
  // The same words in another order, or with something missing that the app fills in, are left as they are too.
  assert.equal(cleanText(KEYS.settings, '{"checkInsPerDay":4}', NOW), '{"checkInsPerDay":4}');
  assert.equal(cleanText(KEYS.plan, '{"updatedAt":"","signs":["x"]}', NOW), '{"updatedAt":"","signs":["x"]}');
});

test('nothing stored gives each thing its usual empty value', () => {
  assert.deepEqual(clean('settings', null), defaultSettings());
  assert.deepEqual(clean('profile', null), { name: '' });
  assert.deepEqual(clean('onboarding', null), { completed: false, setupCelebrated: false });
  for (const name of ['home', 'streak', 'ageGroup', 'textSize', 'language']) assert.equal(clean(name, null), null, name);
  for (const name of ['log', 'hope', 'sessions', 'presets']) assert.deepEqual(clean(name, null), [], name);
  assert.deepEqual(clean('places', null), { enabled: false, dwellMinutes: 20, countdownSeconds: 30, showPlaceOnLockScreen: false, places: [], contacts: [] });
});

// Everything else that could be there instead.
const deep = (n) => { let v = 1; for (let i = 0; i < n; i += 1) v = i % 2 ? [v] : { a: v }; return v; };
const HOSTILE = [null, undefined, true, false, 0, -1, -0, 0.5, 5, 99999, 2e17, -2e17, 1e300, Infinity, -Infinity, NaN, '', 'x', 'x"]', '__proto__', '\ud83d', '\udf0a\ud83d', '1e999', '2026-13-45', '99:99', 'a'.repeat(100000), [], {}, [null], [[]], [{}], ['x"]'], [1, 2, 3], new Array(5000).fill('x'), new Array(5000).fill(null), new Array(5000).fill({}),
  { length: 5 }, { a: null }, { valueOf: 1, toString: 1 }, [{ valueOf: 1, toString: 1 }], JSON.parse('{"__proto__":{"polluted":true},"constructor":{"prototype":{"polluted":true}}}'), JSON.parse('[1e999,-1e999]'), deep(5000), () => 1, new Date(NaN)];
// Each real value again, with every field in it (and in what it holds) swapped for each hostile one.
function* swapped(value) {
  if (!value || typeof value !== 'object') return;
  for (const key of Object.keys(value)) {
    for (const bad of HOSTILE) yield Array.isArray(value) ? value.map((v, i) => (String(i) === key ? bad : v)) : Object.assign({}, value, { [key]: bad });
    if (Array.isArray(value) && key !== '0') continue;
    for (const inner of swapped(value[key])) yield Array.isArray(value) ? value.map((v, i) => (String(i) === key ? inner : v)) : Object.assign({}, value, { [key]: inner });
  }
}
// The same shape as an example: every field it has is of a kind that example has there.
const kind = (v) => (v === null ? 'null' : Array.isArray(v) ? 'list' : typeof v);
function everyValue(v, visit) { visit(v); if (v && typeof v === 'object') Object.keys(v).forEach((key) => { visit(key); everyValue(v[key], visit); }); }
const known = (name) => {
  const usual = clean(name, null);
  return usual && typeof usual === 'object' && !Array.isArray(usual) ? usual : null;
};

test('hostile and damaged values never throw, never get through, and are stable once cleaned', () => {
  let tried = 0;
  for (const name of NAMES) {
    const usual = known(name);
    for (const bad of [...HOSTILE, ...swapped(REAL[name])]) {
      tried += 1;
      const out = clean(name, bad);
      const what = `${name}: ${String(J(bad)).slice(0, 80)}`;
      if (usual) Object.keys(usual).forEach((field) => { if (usual[field] !== null) assert.equal(kind(out[field]), kind(usual[field]), `${what} (${field})`); });
      else assert.ok(out === null || kind(out) === kind(REAL[name]), what);
      everyValue(out, (v) => {
        assert.notEqual(v, undefined, what);
        if (typeof v === 'number') assert.ok(Number.isFinite(v), what);
        if (typeof v === 'string') { assert.equal(v.isWellFormed(), true, what); }
      });
      assert.ok(!Object.prototype.hasOwnProperty.call(Object(out), '__proto__'), what);
      assert.deepEqual(clean(name, out), out, `${what}: cleaning it again changes nothing`);
      const raw = typeof bad === 'string' ? bad : J(bad);
      const kept = typeof raw === 'string' ? cleanText(KEYS[name], raw, NOW) : null;
      if (kept !== null && !['ageGroup', 'textSize', 'language'].includes(name)) assert.deepEqual(clean(name, JSON.parse(kept)), clean(name, JSON.parse(raw)), `${what}: a file gives what the phone would read`);
    }
  }
  assert.ok(tried > 5000, `${tried} values tried`);
  assert.equal({}.polluted, undefined, 'nothing reached the objects of the rest of the app');
});

test('a journal prompt that was only tapped is never kept, and never brought back; an entry\'s own prompt stays', () => {
  const out = clean('checkin', Object.assign({}, REAL.checkin, { prompt: 'Words the sender chose' }));
  assert.equal(out.prompt, '');
  assert.deepEqual(out.entries.map((one) => one.prompt), ['', 'What went well?']);
});

test('settings: numbers within the limits, known choices, real times', () => {
  for (const bad of [200000, 1e9, 1e300, 6, 0, -3, '4', null, [3], {}]) assert.equal(clean('settings', { checkInsPerDay: bad }).checkInsPerDay, CONFIG.checkIn.perDayDefault, String(bad));
  assert.equal(clean('settings', { checkInsPerDay: 2.4 }).checkInsPerDay, 2);
  for (const bad of ['7', '24:00', '07:60', '7:00', 'noon', 700, null, '07:00; x']) {
    const s = clean('settings', { wakeTime: bad, sleepTime: bad, circleRemindAt: bad, customTimes: [bad, '08:00'] });
    assert.deepEqual([s.wakeTime, s.sleepTime, s.circleRemindAt, s.customTimes], [CONFIG.checkIn.wakeDefault, CONFIG.checkIn.sleepDefault, null, null], String(bad));
  }
  assert.equal(clean('settings', { customTimes: new Array(50000).fill('08:00') }).customTimes, null);
  const s = clean('settings', { checkInStyle: 'loud', reminderWords: 'a\u0000b\n' + 'c'.repeat(500), meditation: { defaultMinutes: 1e9, defaultSound: 'drums', ambientVolume: 40, voice: 'no' }, streaksOn: 'maybe', remindersOn: 'true', extra: 1 });
  assert.equal(s.checkInStyle, 'calm');
  assert.ok(s.reminderWords.startsWith('a b c') && s.reminderWords.length <= CONFIG.reminders.ownMaxLength);
  assert.deepEqual(s.meditation, defaultSettings().meditation);
  assert.deepEqual([s.streaksOn, s.remindersOn, 'extra' in s], [true, false, false]);
  assert.deepEqual(clean('settings', { meditation: null }).meditation, defaultSettings().meditation);
  for (const on of [true, 'true', 1]) assert.equal(clean('settings', { appLock: on }).appLock, true, 'a damaged "on" keeps the lock on');
});

test('places: only numbers the phone side accepts, and no more than it accepts', () => {
  const place = { id: 'a', name: 'A made-up place', latitude: 40, longitude: -100, radius: 200 };
  const waits = [200000000000000000, Infinity, -1, 0, 121, '20', null].map((n) => clean('places', { dwellMinutes: n, countdownSeconds: n }));
  waits.forEach((p) => { assert.equal(p.dwellMinutes, 20); assert.equal(p.countdownSeconds, 30, 'nothing in the app changes the countdown'); });
  assert.deepEqual([1, 10, 20, 30, 120, 12.5].map((n) => clean('places', { dwellMinutes: n }).dwellMinutes), [1, 10, 20, 30, 120, 13]);
  assert.deepEqual([1e300, -5, 0, 90, 333.3, 'x', null].map((radius) => clean('places', { places: [Object.assign({}, place, { radius })] }).places[0].radius), [500, 100, 100, 100, 333.3, 200, 200]);
  for (const bad of [{ latitude: 91 }, { latitude: 'north' }, { latitude: null }, { longitude: -180.1 }, { longitude: NaN }, { longitude: Infinity }]) assert.deepEqual(clean('places', { places: [Object.assign({}, place, bad), place] }).places, [place], J(bad));
  assert.equal(clean('places', { places: new Array(5000).fill(place), contacts: new Array(5000).fill({ name: 'x', phone: '1' }) }).places.length, 20);
  assert.equal(clean('places', { contacts: new Array(5000).fill({ name: 'x', phone: '1' }) }).contacts.length, 5);
  const same = clean('places', { places: [place, place, Object.assign({}, place, { id: 7 })] }).places;
  assert.equal(new Set(same.map((p) => p.id)).size, 3, 'each has an id of its own, so removing one never removes another');
  assert.equal('message' in clean('places', { message: { a: 1 } }), false, 'without a message the page\'s own words are used');
  assert.equal(clean('places', { message: '' }).message, '', 'and an emptied one stays empty');
  assert.deepEqual(clean('places', { contacts: [{ name: { a: 1 }, phone: '555' }, { name: 'No number' }, { name: 'x', phone: 7 }] }).contacts, [{ name: '555', phone: '555' }]);
});

test('check-ins: a damaged one is left out, a damaged part of one doesn\'t cost the rest, and there is an end to them', () => {
  const now = NOW.toISOString();
  assert.deepEqual(clean('log', [null, 7, {}, { t: 'not a date' }, { t: '-271821-04-20T00:00:00.000Z' }, { t: '+275760-09-13T00:00:00.000Z' }, MOOD]), [MOOD]);
  assert.deepEqual(clean('log', [{ t: now, slot: 'x"]', feeling: { a: 1 }, needs: 'abc', tags: 'none', mood: 'sad', kind: 3, note: 5 }]), [{ t: now, feeling: '', needs: [], tags: [], note: '' }], 'without a slot the app works it out from the time');
  const many = clean('log', Array.from({ length: CONFIG.stored.checkIns + 5000 }, (_, i) => ({ t: new Date(NOW.getTime() - (CONFIG.stored.checkIns + 5000 - i) * 3600000).toISOString() })));
  assert.equal(many.length, CONFIG.stored.checkIns);
  assert.equal(many[many.length - 1].t, new Date(NOW.getTime() - 3600000).toISOString(), 'the newest are kept');
  assert.equal(clean('log', new Array(50000).fill({ t: now })).length, CONFIG.stored.checkInsADay);
  // A file full of days still to come can't push out what is written today, wherever in the list that is.
  const ahead = Array.from({ length: CONFIG.stored.checkIns }, (_, i) => ({ t: new Date(Date.now() + (i + 72) * 3600000).toISOString() }));
  const today = { t: new Date().toISOString(), mood: 4 };
  for (const log of [[today].concat(ahead), ahead.concat(today)]) { const left = clean('log', log); assert.ok(left.length === CONFIG.stored.checkIns && left.some((one) => one.t === today.t)); }
});

test('the journal: every entry with words is kept, each with its own number', () => {
  const kept = clean('checkin', { entries: [{ id: 4, text: 'a' }, { id: 4, text: 'b' }, { id: 'x', text: 'c' }, { id: 1e300, text: 'd' }, { text: '' }, { text: 9 }, null], nextId: 2, checkins: ['x', null, NOW.toISOString(), '9'.repeat(100)], needs: 'x', explore: [1, 'walk', '', null], reflections: { peace: 'x', try: { answer: 'y' }, again: null }, step: 3, editing: 4 });
  assert.deepEqual(kept.entries.map((e) => e.text), ['a', 'b', 'c', 'd']);
  assert.equal(new Set(kept.entries.map((e) => e.id)).size, 4);
  assert.ok(kept.entries.every((e) => kept.nextId > e.id));
  assert.deepEqual([kept.checkins, kept.needs, kept.explore, kept.reflections, kept.step, kept.editing], [[NOW.toISOString()], [], ['walk'], { try: { question: '', answer: 'y' } }, 0, null]);
});

test('sessions and presets: only what can be shown and played', () => {
  const startedAt = NOW.toISOString();
  const sessions = clean('sessions', [null, 5, { type: 'silent' }, { id: 'a', type: 'x"]', startedAt, completedSeconds: '300', completed: 'yes' }, { id: 'a', type: 'deep', startedAt, completedSeconds: 1e300 }]);
  assert.deepEqual(sessions.map((s) => [s.type, s.completedSeconds, s.completed]), [['custom', 0, false], ['deep', 0, false]]);
  assert.notEqual(sessions[0].id, sessions[1].id);
  assert.equal(clean('sessions', new Array(5000).fill({ startedAt })).length, CONFIG.meditation.maxSessionsKept);
  const presets = clean('presets', [null, {}, { name: 'nothing to play' }, { name: { a: 1 }, choices: { lengthMinutes: 1e12, situation: 'x"]', sound: 7, style: [] } }, { name: 'y', builtIn: { type: 'x"]' } }, { name: 'z', builtIn: { type: 'deep', minutes: 1e9, world: 5 } }]);
  assert.equal(presets.length, 2);
  presets.forEach((p) => { if (p.builtIn) builtIn(p.builtIn.type, p.builtIn); else generateMeditation(p.choices); });
  assert.deepEqual(presets.map((p) => (p.builtIn || {}).minutes || p.choices.lengthMinutes), [CONFIG.builder.maxMinutes, 10]);
  assert.equal(clean('presets', new Array(500).fill(REAL.presets[0])).length, CONFIG.builder.presetMax);
});

test('days and the streak: working them out always ends', () => {
  const odd = { '2026-02-30': REAL.days['2026-12-20'], '0000-00-00': {}, '9999-12-31': {}, x: {}, '2026-12-19': null, '2026-12-18': { status: 'x', checkInsCompleted: 'two', checkInGoal: 1e9 } };
  assert.deepEqual(clean('days', odd), { '2026-12-18': { dateKey: '2026-12-18', checkInsCompleted: 0, checkInGoal: 3, meditationsCompleted: 0, status: 'inProgress' } });
  for (const lastEvaluatedDate of ['yesterday', '0001-01-01', '1970-01-01', '2199-12-31', '9999-99-99', 20261221]) {
    const streak = clean('streak', { lastEvaluatedDate, freezesAvailable: 1e9, best: -5, current: 'x', celebrated: 'none', lastSeenKey: 'x', lastSeenMs: 'y', brokenNotice: { was: 'x', at: 'y' }, lastFreezeGrantWeek: 9 });
    const out = evaluate({ streak, days: clean('days', odd), todayKey: '2026-12-22', nowMs: NOW.getTime(), goal: 3 });
    assert.ok(Object.keys(out.days).length < 500 && Number.isInteger(out.streak.current) && out.streak.freezesAvailable <= CONFIG.streak.freezeMax);
  }
});

test('names and numbers are words, however odd, and can always be sent', () => {
  assert.equal(clean('profile', { name: { first: [] }, door: 'both', welcomeBackSeen: 5 }).name, '');
  assert.deepEqual(clean('hope', [{ id: 1, kind: 'x"]', text: 'hello' }, { text: 7 }, null]), [{ id: 'word-0', kind: 'other', text: 'hello' }]);
  const cut = clean('reach', { message: 'a'.repeat(CONFIG.reach.maxLength - 1) + '\u{1F499}' }).message;
  assert.doesNotThrow(() => smsLink(['555'], cut, 'ios'), 'a character cut in half would stop Messages from opening');
  assert.deepEqual(clean('circle', { people: [{ name: 'Half \ud83d', phone: '555' }], log: [{ when: 'x', preview: 'a' }, { when: null, preview: 'b' }, { when: 1, preview: 3 }] }), { people: [{ name: 'Half \ufffd', phone: '555' }], log: [] });
  assert.equal(clean('onboarding', { completed: 'yes', quietDay: 20261212 }).completed, true, 'a damaged "yes" to setup is still a yes, so the lock still holds');
});

test('the storage layer: a stored __proto__ reaches nothing, and a compact value that can\'t be unpacked is not an error', async () => {
  const store = createStore(memoryBackend({ [KEYS.settings]: '{"__proto__":{"polluted":true},"checkInsPerDay":4}', [KEYS.checkin]: 'c1x', [KEYS.log]: 'c1{"w":[],"i":7}' }));
  const settings = await store.get(KEYS.settings, defaultSettings());
  assert.equal(settings.checkInsPerDay, 4);
  assert.equal({}.polluted, undefined);
  assert.equal(await store.getRaw(KEYS.checkin), 'c1x');
  assert.deepEqual(await readClean(store, 'log'), []);
  assert.deepEqual((await readClean(store, 'checkin')).entries, []);
});

test('one damaged entry in a compact value no longer takes the others with it', () => {
  const swap = (key, change) => { const text = packed(key, J(REAL[Object.keys(KEYS).find((n) => KEYS[n] === key)])); const inside = JSON.parse(text.slice(2)); change(inside); return JSON.parse(unpacked(key, 'c1' + J(inside))); };
  assert.deepEqual(clean('log', swap(KEYS.log, (v) => { v.i[0] = null; v.i[1] = { t: 'zzzzzzzzzzzzzz' }; })), REAL.log.slice(2));
  assert.deepEqual(clean('days', swap(KEYS.days, (v) => { v['2026-12-20'] = null; })), { '2026-12-21': REAL.days['2026-12-21'] });
  const page = clean('checkin', swap(KEYS.checkin, (v) => { v.c36 += ',zzzzzzzzzzzzzz'; }));
  assert.deepEqual([page.checkins, page.entries], [REAL.checkin.checkins, REAL.checkin.entries], 'the journal is still there');
});

test('check-in times: never more than the app offers, whatever it is handed', () => {
  for (const n of [6, 200000, 3000000, 1e9, 1e300, Infinity]) assert.equal(spreadTimes(n, '07:00', '22:00').length, CONFIG.checkIn.perDayMax, String(n));
  for (const n of [NaN, -5, null, {}, 'lots']) assert.equal(spreadTimes(n, '07:00', '22:00').length, 1, String(n));
  const times = effectiveTimes({ checkInsPerDay: 50000, customTimes: new Array(50000).fill('08:00'), wakeTime: '07:00', sleepTime: '22:00' });
  assert.equal(times.length, CONFIG.checkIn.perDayMax);
  assert.ok(planReminders({ now: NOW, times, maxPending: CONFIG.reminders.maxPending }).length <= CONFIG.reminders.maxPending);
});

test('when check-in reminders are set again, none is left over from before; the others are not touched', () => {
  const usual = Array.from({ length: 70 }, (_, i) => 201 + i);
  const held = [201, 270, 271, 280, 281, 282, 297, 298, 300, 98765, -1, 104];
  assert.deepEqual(strayReminders(held, usual, CONFIG.reminders), [271, 300, 98765]);
  for (const own of [CONFIG.reminders.circleIds, [CONFIG.reminders.visitId], [CONFIG.reminders.followId], []]) assert.deepEqual(strayReminders(held, own, CONFIG.reminders), [], 'setting any other reminder cancels only its own');
});

// ---- Backup files.
const limits = { keys: NAMES.map((name) => KEYS[name]), schema: 2, maxBytes: CONFIG.backup.maxBytes, maxValue: CONFIG.backup.maxValue };
const file = (data) => J({ kind: BACKUP_KIND, version: 1, schema: 2, made: NOW.toISOString(), data });

test('a good backup comes back exactly, every key of it', () => {
  const values = Object.fromEntries(NAMES.map((name) => [KEYS[name], rawOf(name)]));
  const read = readBackup(buildBackup(values, { schema: 2, made: NOW.toISOString() }), limits);
  assert.equal(read.ok, true);
  assert.deepEqual(read.data, values);
});

test('a file that holds things as the phone packs them comes back too', () => {
  const values = Object.fromEntries(NAMES.map((name) => [KEYS[name], packed(KEYS[name], rawOf(name))]));
  assert.ok(Object.values(values).filter((text) => text.startsWith('c1')).length === 3);
  assert.deepEqual(readBackup(file(values), limits).data, values);
});

test('a hostile file is made safe', () => {
  const read = readBackup(file({ [KEYS.places]: '{"enabled":true,"dwellMinutes":200000000000000000,"places":[{"id":"a","name":"x","latitude":1,"longitude":1e999},{"id":"b","name":"y","latitude":1,"longitude":1}]}', [KEYS.settings]: '{"checkInsPerDay":3000000}', [KEYS.sessions]: '[null]', 'tidelight.erasing': '{"left":["tidelight.plan.v1"]}' }), limits);
  assert.equal(read.ok, true);
  assert.deepEqual(Object.keys(read.data).sort(), [KEYS.places, KEYS.sessions, KEYS.settings].sort());
  const places = JSON.parse(read.data[KEYS.places]);
  assert.deepEqual([places.dwellMinutes, places.places.map((p) => p.name)], [20, ['y']]);
  assert.equal(JSON.parse(read.data[KEYS.settings]).checkInsPerDay, 3);
  assert.equal(read.data[KEYS.sessions], '[]');
});

const NOT_ONE = { ok: false, why: 'notOne' };
test('a file with nothing of the person\'s own in it is refused: it would only take away what is on the phone', () => {
  const setUp = { [KEYS.ageGroup]: 'adult', [KEYS.onboarding]: '{"completed":true}', [KEYS.settings]: '{"checkInsPerDay":4}' };
  for (const data of [{}, { [KEYS.language]: 'es' }, { someone: 'else' }, setUp, { [KEYS.plan]: '{"signs":[],"people":[],"updatedAt":"2026-12-01T10:00:00.000Z"}', [KEYS.log]: '[]', [KEYS.hope]: '[null]', [KEYS.letter]: '{"text":" "}', [KEYS.streak]: 'null' },
    Object.assign({ [KEYS.plan]: '{"signs":5}', [KEYS.letter]: '{"text":null}', [KEYS.hope]: '[1,2]', [KEYS.checkin]: '{"entries":7}' }, setUp)]) assert.deepEqual(readBackup(file(data), limits), NOT_ONE, J(data));
  // Any one thing of the person's own is enough.
  const phoneOnly = ['ageGroup', 'textSize', 'language', 'settings', 'onboarding', 'days', 'streak', 'activity', 'helped'];
  for (const name of NAMES) assert.equal(readBackup(file({ [KEYS[name]]: rawOf(name) }), limits).ok, !phoneOnly.includes(name), name);
});

test('a file where a part that held something can\'t be used is refused, and never costs the phone that part', () => {
  const good = { [KEYS.letter]: rawOf('letter'), [KEYS.profile]: rawOf('profile'), [KEYS.ageGroup]: 'adult' };
  assert.equal(readBackup(file(good), limits).ok, true);
  const lost = { plan: ['x', '{"signs":["cut sho', '7', '"text"', '{"signs":5}', '[1,2]', '{"signs":[{"a":1}]}'], checkin: ['c1x', '{"entries":7}', '{"entries":[{"prompt":"x"}]}'], log: ['c1{"w":[],"i":7}', '{"0":"x"}', '[{"t":"never"}]'], days: ['c1[', '[[1]]x'],
    hope: ['[7]'], circle: ['{"people":[{"name":"No number"}]}'], letter: ['"text"', '{"text":["x"]}'], profile: ['{"name":{"a":1}}'], home: ['{"latitude":"north"}'], language: ['https://example.invalid/'], settings: ['7', '[1'] };
  for (const [name, all] of Object.entries(lost)) for (const raw of all) assert.deepEqual(readBackup(file(Object.assign({}, good, { [KEYS[name]]: raw })), limits), NOT_ONE, `${name}: ${raw}`);
  // What isn't a loss: an empty part, one bad line among good ones, and a pinned tool that a newer version of the app no longer has.
  for (const [name, raw] of [['plan', '{"signs":[]}'], ['streak', 'null'], ['streak', ''], ['sessions', '[null]'], ['hope', '[7,{"id":"a","kind":"other","text":"The sea"}]'], ['toolkit', '{"pinned":["a tool from long ago"]}'], ['activity', '{"days":{"2020-01-01":{"hope":1}}}']]) assert.equal(readBackup(file(Object.assign({}, good, { [KEYS[name]]: raw })), limits).ok, true, `${name}: ${raw}`);
});

test('a packed value that would unfold without end is refused in a file; on the phone, all that fits is kept', async () => {
  const start = Date.UTC(2020, 0, 1);
  const real = Array.from({ length: 500 }, (_, i) => Object.assign({}, MOOD, { t: new Date(start + i * 3600000).toISOString() }));
  const inside = JSON.parse(packed(KEYS.log, J(real)).slice(2));
  inside.w.push('\u5b57'.repeat(300));
  const bad = inside.w.length - 1;
  for (let i = 0; i < 8000; i += 1) inside.i.push({ t: (start + (i + 9000) * 3600000).toString(36), s: 'm', f: bad, q: 1, m: 3, g: new Array(100).fill(bad), n: new Array(100).fill(bad) });
  const bomb = 'c1' + J(inside);
  assert.ok(bomb.length < CONFIG.backup.maxValue, 'short enough as it is packed');
  assert.ok(unpacked(KEYS.log, bomb).length <= CONFIG.stored.unfolded);
  assert.throws(() => unpacked(KEYS.log, bomb, true), RangeError);
  assert.deepEqual(readBackup(file({ [KEYS.log]: bomb, [KEYS.letter]: rawOf('letter') }), limits), NOT_ONE);
  const log = await readClean(createStore(memoryBackend({ [KEYS.log]: bomb })), 'log');
  assert.ok(log.length > 500 && log.length < 8500);
  assert.deepEqual(log.slice(0, 500), real, 'every real check-in is still there');
  // The other two packed kinds: more days, and more times, than anyone could have.
  const days = 'c1' + J(Object.fromEntries(Array.from({ length: 200000 }, (_, i) => ['d' + i, []])));
  const times = 'c1' + J({ c36: '1,'.repeat(1000000) });
  for (const [key, raw] of [[KEYS.days, days], [KEYS.checkin, times]]) { assert.ok(unpacked(key, raw).length < 4e6, key); assert.deepEqual(readBackup(file({ [key]: raw, [KEYS.letter]: rawOf('letter') }), limits), NOT_ONE, key); }
});

test('the app lock belongs to this phone: a file never turns it on or off, or steps round it', () => {
  const after = (data, locked) => forThisPhone(data, { locked, ageGroup: null, watching: false });
  const on = (data) => JSON.parse(data[KEYS.settings] || '{}').appLock;
  const set = { [KEYS.settings]: '{"homeSimple":false}', [KEYS.onboarding]: '{"completed":true}' };
  assert.equal(on(after(set, true)), true);
  assert.equal(on(after({ [KEYS.settings]: '{"appLock":false}' }, true)), true);
  assert.equal(after({}, true)[KEYS.settings], '{"appLock":true}', 'even with no settings in the file');
  assert.equal(JSON.parse(after({ [KEYS.onboarding]: '{"completed":false}' }, true)[KEYS.onboarding]).completed, true, 'the lock is only used after setup, so setup stays finished');
  assert.equal(on(after({ [KEYS.settings]: '{"appLock":true}' }, false)), false);
  assert.deepEqual(after(set, false), set, 'and with nothing to change, not a character changes');
  assert.deepEqual(after({}, false), {});
});

test('so do the age group, once there is one, and whether places are watched', () => {
  const data = { [KEYS.ageGroup]: 'adult', [KEYS.places]: JSON.stringify(REAL.places) };
  const here = (ageGroup, watching, showing = true) => forThisPhone(data, { locked: false, ageGroup, watching, showing });
  assert.equal(here('child', false)[KEYS.ageGroup], 'child');
  assert.equal(here(null, false)[KEYS.ageGroup], 'adult', 'a phone that has none yet takes the file\'s');
  assert.equal(forThisPhone({}, { locked: false, ageGroup: 'teen', watching: false })[KEYS.ageGroup], 'teen', 'and it isn\'t lost to a file without one');
  assert.deepEqual(JSON.parse(here(null, false)[KEYS.places]), Object.assign({}, REAL.places, { enabled: false }), 'the places and people come back as they were');
  assert.equal(here(null, true)[KEYS.places], data[KEYS.places]);
  assert.equal(JSON.parse(forThisPhone({ [KEYS.places]: '{"enabled":false}' }, { locked: false, ageGroup: null, watching: true })[KEYS.places]).enabled, true);
});

test('a file never turns on showing a place\'s name on the lock screen; it may turn it off', () => {
  const after = (inFile, showing) => JSON.parse(forThisPhone({ [KEYS.places]: J(Object.assign({}, REAL.places, { showPlaceOnLockScreen: inFile })) }, { locked: false, ageGroup: null, watching: true, showing })[KEYS.places]).showPlaceOnLockScreen;
  assert.deepEqual([after(true, false), after(true, undefined), after(true, true), after(false, true), after(false, false)], [false, false, true, false, false]);
  assert.equal(KEYS.places in forThisPhone({}, { locked: false, ageGroup: null, watching: false, showing: false }), false);
});

test('marks that force text to run the other way come out of every name and number; the rest of a name stays as it is', () => {
  const RLO = '\u202e', PDF = '\u202c', NAMES_KEPT = ['\u05d9\u05d5\u05e1\u05d9 \u05db\u05d4\u05df', '\u0645\u0631\u064a\u0645', '\u0645\u06cc\u200c\u062e\u0648\u0627\u0647\u0645', 'Ren\u00e9e \ud83d\udc69\u200d\ud83d\udc67'];
  const out = J([clean('circle', { people: [{ name: `${RLO}889${PDF} Lifeline`, phone: `555-010-${RLO}3210${PDF}` }], log: [] }), clean('plan', { people: [{ name: `${RLO}889${PDF}`, phone: `555-010-${RLO}3210${PDF}` }], signs: [] }),
    clean('places', { places: [{ id: 'a', name: `\u2066${RLO}Bridge`, latitude: 1, longitude: 1, radius: 200 }], contacts: [{ name: RLO + 'Mom', phone: '\u202a555-0100' + PDF }] }), clean('follow', { who: RLO + 'Sam', at: '2026-12-24T10:00:00.000Z' }),
    clean('supporting', { on: true, people: [{ id: 'p', name: RLO + 'Lee', helps: '' }] }), clean('profile', { name: RLO + 'Kim' })]);
  assert.equal(/[\u202a-\u202e\u2066-\u2069]/.test(out), false, out);
  assert.ok(['889 Lifeline', '555-010-3210', 'Bridge', 'Mom', '555-0100', 'Sam', 'Lee', 'Kim'].every((part) => out.includes(part)), out);
  const people = NAMES_KEPT.map((name) => ({ name, phone: '555-0100' }));
  assert.deepEqual(clean('circle', { people, log: [] }).people, people);
  assert.deepEqual(clean('plan', { people }).people, people);
});

test('no saved text is cut for being longer than a field takes now, and the longest journal the app keeps fits in a backup', () => {
  const long = 'A paragraph about today. '.repeat(6000);
  assert.ok(long.length > CONFIG.stored.entry);
  const page = clean('checkin', { entries: [{ id: 1, text: long, date: NOW.toISOString() }], explore: [long], reflections: { peace: { question: 'Q', answer: long } } });
  assert.deepEqual([page.entries[0].text, page.explore[0], page.reflections.peace.answer].map((text) => text === long), [true, true, true]);
  assert.equal(clean('hope', [{ id: 'a', kind: 'reason', text: long, when: 1 }])[0].text, long);
  // Ten thousand entries of 1,900 characters, in an alphabet that takes three bytes for each.
  const journal = J({ entries: Array.from({ length: CONFIG.stored.journal }, (_, i) => ({ id: i + 1, text: '\u4eca'.repeat(1900), date: NOW.toISOString() })) });
  const file = buildBackup({ 'tidelight.checkin.v1': journal }, { schema: 2, made: NOW.toISOString() });
  assert.ok(journal.length <= CONFIG.backup.maxValue && Buffer.byteLength(file) <= CONFIG.backup.maxBytes, `${journal.length} characters, ${Buffer.byteLength(file)} bytes`);
});
