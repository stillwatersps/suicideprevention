// Delete everything is called done only when the phone, read again, holds none of it. Pretend phone, no browser.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ordered } from '../../src/core/ordered.js';
import { eraser } from '../../src/core/erase.js';
import { ERASED, KEPT, SCRUBBED, ERASING_KEY, stillToGo } from '../../src/core/erase-keys.js';
import { KEYS } from '../../src/core/storage.js';
import { dateKey } from '../../src/logic/streaks.js';

const LOG = KEYS.log;
const PLAN = KEYS.plan;
const full = () => ({ [LOG]: '[{"note":"old"}]', [PLAN]: '{"a":"old"}', [KEYS.onboarding]: '{"completed":true,"quietDay":"2026-12-22"}', [KEYS.settings]: '{"alwaysDark":true,"reminderWords":"old"}', [KEYS.ageGroup]: '18-24' });
// A phone whose answers the test gives by hand: refuse(key), or hold(key) and then let it go.
function phoneWith(start) {
  const data = new Map(Object.entries(start));
  const refused = new Set();
  const held = new Map();
  const act = async (key, work) => { if (held.has(key)) await held.get(key).wait; if (refused.has(key)) throw new Error('refused'); work(); };
  return {
    data, refused,
    hold(key) { let go; const wait = new Promise((done) => { go = done; }); held.set(key, { wait }); return () => { held.delete(key); go(); }; },
    read: async (key) => (data.has(key) ? data.get(key) : null),
    get: async (key) => (data.has(key) ? data.get(key) : null),
    set: (key, value) => act(key, () => data.set(key, value)),
    remove: (key) => act(key, () => data.delete(key)),
  };
}
const still = { set: () => 0, clear: () => {} }; // no retries by themselves: each test asks
const start = (phone) => { const order = ordered(phone, { waitMs: 1e6, retryMs: [1], timers: still }); return { order, erase: eraser(order, phone) }; };
const turns = async (n = 40) => { for (let i = 0; i < n; i += 1) await Promise.resolve(); };

test('everything stored is either deleted or left on purpose, never neither', () => {
  const names = Object.keys(KEYS);
  assert.deepEqual(names.filter((name) => !KEPT.includes(name) && !ERASED.includes(KEYS[name])), []);
  assert.deepEqual(KEPT.filter((name) => !names.includes(name)), []);
  assert.deepEqual(KEPT.filter((name) => ERASED.includes(KEYS[name])), []);
});

test('it is done when the phone holds none of it; what stays loses only what tells of a hard day or is in their words', async () => {
  const phone = phoneWith(full());
  const { erase } = start(phone);
  erase.begin();
  assert.equal(await erase.settle(), true);
  assert.deepEqual([...phone.data.keys()].sort(), [KEYS.ageGroup, KEYS.onboarding, KEYS.settings].sort());
  assert.deepEqual(JSON.parse(phone.data.get(KEYS.onboarding)), { completed: true, quietDay: null, calmDay: dateKey(new Date()) });
  assert.deepEqual(JSON.parse(phone.data.get(KEYS.settings)), { alwaysDark: true, reminderWords: '', circleRemindAt: null });
});

test('one refusal is enough for "not done", and only that one is still listed', async () => {
  const phone = phoneWith(full());
  phone.refused.add(LOG);
  const { erase } = start(phone);
  erase.begin();
  assert.equal(await erase.settle(), false);
  await turns();
  assert.deepEqual(erase.left(), [LOG]);
  assert.deepEqual(stillToGo(phone.data.get(ERASING_KEY)).left, [LOG]);
  phone.refused.clear();
  assert.equal(await erase.settle(), true, 'trying again finishes it');
  assert.equal(phone.data.has(LOG) || phone.data.has(ERASING_KEY), false);
});

test('a phone that answers "removed" and still has it is not believed', async () => {
  const phone = phoneWith(full());
  const remove = phone.remove;
  phone.remove = async (key) => (key === LOG ? undefined : remove(key));
  const { erase } = start(phone);
  erase.begin();
  assert.equal(await erase.settle(), false);
  assert.deepEqual(erase.left(), [LOG]);
});

test('a phone that cannot be read is not taken for an empty one', async () => {
  const phone = phoneWith({});
  phone.read = async () => { throw new Error('blocked'); };
  const { erase } = start(phone);
  erase.begin();
  assert.equal(await erase.settle(), false);
});

test('an older save still on its way holds the answer back, and cannot bring the old words back', async () => {
  const phone = phoneWith(full());
  const { order, erase } = start(phone);
  const letGo = phone.hold(LOG);
  order.set(LOG, '[{"note":"slow old save"}]').catch(() => {});
  erase.begin();
  let said = null;
  const answer = erase.settle().then((yes) => { said = yes; });
  await turns();
  assert.equal(said, null, 'nothing is said while it is on its way');
  letGo();
  await answer;
  assert.equal(said, true);
  assert.equal(phone.data.has(LOG), false);
});

test('closed half-way: the next opening reads nothing back and finishes what was left', async () => {
  const phone = phoneWith(Object.assign(full(), { [ERASING_KEY]: JSON.stringify({ since: 5, left: [LOG, KEYS.onboarding] }) }));
  const { order, erase } = start(phone);
  assert.deepEqual(await erase.resume(), [LOG, KEYS.onboarding]);
  assert.equal(await order.get(LOG), null);
  assert.equal(await erase.settle(), true);
  assert.equal(phone.data.has(LOG), false);
  assert.equal(JSON.parse(phone.data.get(KEYS.onboarding)).quietDay, null);
  assert.equal(phone.data.has(PLAN), true, 'what was not on the list is not touched');
});

test('something written after a refused deletion is new: finishing later leaves it alone', async () => {
  const phone = phoneWith(full());
  phone.refused.add(LOG); phone.refused.add(PLAN);
  const { order, erase } = start(phone);
  erase.begin();
  assert.equal(await erase.settle(), false);
  phone.refused.delete(LOG);
  order.set(LOG, '[{"note":"new"}]').catch(() => {});
  await turns(200);
  assert.deepEqual(stillToGo(phone.data.get(ERASING_KEY)).left, [PLAN], 'the new one is off the list at once');
  phone.refused.clear();
  assert.deepEqual(await start(phone).erase.resume(), [PLAN]);
  await turns();
  assert.equal(phone.data.get(LOG), '[{"note":"new"}]');
});

test('photos and reminders count too: one that says no, or fails, keeps it from being done', async () => {
  const phone = phoneWith(full());
  const { erase } = start(phone);
  let photos = false;
  erase.part('photos', async () => photos);
  erase.part('reminders', async () => { if (!photos) throw new Error('no answer'); return true; });
  erase.begin();
  assert.equal(await erase.settle(), false);
  assert.deepEqual(erase.left().sort(), ['photos', 'reminders']);
  photos = true;
  assert.equal(await erase.settle(), true);
});

test('a backup put back while a deletion was unfinished is not deleted at the next opening', async () => {
  const phone = phoneWith(full());
  phone.refused.add(LOG); phone.refused.add(PLAN);
  const order = ordered(phone, { waitMs: 1e6, retryMs: [1], timers: still, always: [ERASING_KEY] });
  const erase = eraser(order, phone);
  let photos = false;
  erase.part('photos', async () => photos);
  erase.begin();
  assert.equal(await erase.settle(), false);
  phone.refused.clear();
  const writing = Promise.all([order.set(LOG, '[{"note":"restored"}]'), order.set(PLAN, '{"a":"restored"}')]);
  order.close(true); // the app is about to start again, and nothing else may be written
  await writing;
  await erase.replaced();
  assert.deepEqual(stillToGo(phone.data.get(ERASING_KEY)).left, ['photos'], 'only what the backup does not replace is still to go');
  assert.deepEqual(await start(phone).erase.resume(), ['photos']);
  await turns();
  assert.equal(phone.data.get(LOG), '[{"note":"restored"}]');
  assert.equal(phone.data.get(PLAN), '{"a":"restored"}');
});

test('finished at a later opening, it still counts from when the person said yes', async () => {
  const phone = phoneWith(full());
  const first = start(phone).erase;
  first.part('photos', async () => false);
  first.begin(1000);
  await first.settle();
  await turns();
  const next = start(phone).erase;
  let from = null;
  next.part('photos', async (since) => { from = since; return true; });
  assert.deepEqual(await next.resume(), ['photos']);
  assert.equal(await next.settle(), true);
  assert.equal(from, 1000);
});

test('a thing saved while its part is still to go is marked with that deletion, and with nothing before or after', async () => {
  const phone = phoneWith(full());
  const { erase } = start(phone);
  let photos = false;
  erase.part('photos', async () => photos);
  assert.equal(erase.mark('photos'), undefined);
  erase.begin(1000);
  assert.equal(erase.mark('photos'), 1000);
  assert.equal(await erase.settle(), false);
  await turns();
  const next = start(phone).erase; // opened again: the same deletion, the same mark
  next.part('photos', async () => photos);
  await next.resume();
  assert.equal(next.mark('photos'), 1000);
  photos = true;
  assert.equal(await next.settle(), true);
  assert.equal(next.mark('photos'), undefined);
});

test('a damaged note about what is left is ignored', async () => {
  for (const bad of ['', 'x', '{}', '[1,null]', 'null', '{"left":"all"}', '{"left":[1,null]}']) {
    const phone = phoneWith(Object.assign(full(), { [ERASING_KEY]: bad }));
    assert.deepEqual(await start(phone).erase.resume(), []);
    assert.equal(phone.data.has(LOG), true);
  }
  assert.ok(Object.keys(SCRUBBED).every((key) => !ERASED.includes(key)));
});

test('streaks start off for one of the two doors: after a deletion the setting no longer tells which', () => {
  const scrub = SCRUBBED['tidelight.settings'];
  assert.equal(scrub({ streaksOn: false }).streaksOn, scrub({ streaksOn: true }).streaksOn);
  assert.equal(scrub({ streaksOn: false, streaksChosen: true }).streaksOn, false, 'the person turned them off themselves: that stays');
  assert.equal(scrub({ streaksOn: true, streaksChosen: true }).streaksOn, true);
});
