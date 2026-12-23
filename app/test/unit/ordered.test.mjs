// Writes to the phone, in order: src/core/ordered.js, with a pretend phone and a pretend clock.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ordered } from '../../src/core/ordered.js';

const turn = async (n = 12) => { for (let i = 0; i < n; i += 1) await Promise.resolve(); };
// A phone that answers each write only when the test says so.
function phone() {
  const data = {};
  const asked = [];
  const start = (what, key, value) => new Promise((resolve, reject) => {
    asked.push({ what, key, value, ok() { if (what === 'set') data[key] = value; else delete data[key]; resolve(); }, no(quiet) { reject(Object.assign(new Error('full'), { quiet })); } });
  });
  return { data, asked, get: async (key) => (key in data ? data[key] : null), set: (key, value) => start('set', key, value), remove: (key) => start('remove', key, null) };
}
function clock() {
  let now = 0; let id = 0; let due = [];
  return {
    set(work, ms) { id += 1; due.push({ id, at: now + ms, work }); return id; },
    clear(which) { due = due.filter((one) => one.id !== which); },
    async pass(ms) { now += ms; const ready = due.filter((one) => one.at <= now); due = due.filter((one) => one.at > now); for (const one of ready) { one.work(); await turn(); } },
    waiting: () => due.length,
  };
}
function setup() {
  const p = phone(); const c = clock(); const told = [];
  return { p, c, told, store: ordered(p, { waitMs: 8000, retryMs: [2000, 10000], onFail: () => told.push(1), timers: c }) };
}

test('one write at a time: a newer one waits, only the newest is written, and everyone hears', async () => {
  const { p, store } = setup();
  const said = [];
  store.set('log', 'one').then(() => said.push('one'));
  store.set('log', 'two').then(() => said.push('two'));
  store.set('log', 'three').then(() => said.push('three'));
  await turn();
  assert.deepEqual(p.asked.map((w) => w.value), ['one']);
  assert.equal(await store.get('log'), 'three', 'what was asked for last is what is read back');
  p.asked[0].ok(); await turn();
  assert.deepEqual(p.asked.map((w) => w.value), ['one', 'three'], 'the one in between is skipped');
  p.asked[1].ok(); await turn();
  assert.deepEqual(said, ['one', 'two', 'three']);
  assert.equal(p.data.log, 'three');
  assert.equal(store.unsaved(), 0);
});
test('a removal waits its turn, and what was removed stays gone', async () => {
  const { p, store } = setup();
  store.set('letter', 'words'); store.remove('letter');
  await turn(); p.asked[0].ok(); await turn(); p.asked[1].ok(); await turn();
  assert.deepEqual(p.asked.map((w) => w.what), ['set', 'remove']);
  assert.ok(!('letter' in p.data));
  assert.equal(await store.get('letter'), null);
});
test('different things never wait for each other', async () => {
  const { p, store } = setup();
  store.set('a', '1'); store.set('b', '2'); await turn();
  assert.deepEqual(p.asked.map((w) => w.key), ['a', 'b']);
});
test('a failed write is told once, tried again by itself, and then kept', async () => {
  const { p, c, told, store } = setup();
  let refused = null;
  store.set('log', 'one').catch((e) => { refused = e; });
  await turn(); p.asked[0].no(); await turn();
  assert.equal(refused.message, 'full');
  assert.equal(told.length, 1);
  assert.equal(await store.get('log'), 'one', 'still read back while it waits');
  await c.pass(2000); assert.equal(p.asked.length, 2);
  p.asked[1].no(); await turn();
  assert.equal(told.length, 1, 'the person is not told again');
  await c.pass(10000); p.asked[2].ok(); await turn();
  assert.equal(p.data.log, 'one');
  assert.equal(store.unsaved(), 0);
  assert.equal(c.waiting(), 0, 'nothing left on the clock');
});
test('something newer takes the place of a failed write, which is never tried after it', async () => {
  const { p, c, store } = setup();
  store.set('log', 'with the entry').catch(() => {});
  await turn(); p.asked[0].no(); await turn();
  store.set('log', 'without it'); await turn(); p.asked[1].ok(); await turn();
  await c.pass(60000);
  assert.deepEqual(p.asked.map((w) => w.value), ['with the entry', 'without it']);
  assert.equal(p.data.log, 'without it');
});
test('a write that fails with a newer one waiting: the newer one is the answer, and nobody is told', async () => {
  const { p, told, store } = setup();
  const said = [];
  store.set('log', 'one').then(() => said.push('one'), () => said.push('refused'));
  store.set('log', 'two').then(() => said.push('two'));
  await turn(); p.asked[0].no(); await turn(); p.asked[1].ok(); await turn();
  assert.deepEqual(said, ['one', 'two']);
  assert.equal(told.length, 0);
});
test('when one write works again, the failed ones are tried at once; so are they when the app comes back', async () => {
  const { p, store } = setup();
  store.set('a', '1').catch(() => {}); await turn(); p.asked[0].no(); await turn();
  store.set('b', '2'); await turn(); p.asked[1].ok(); await turn();
  assert.equal(p.asked[2].key, 'a');
  p.asked[2].no(); await turn();
  store.back(); await turn(); p.asked[3].ok(); await turn();
  assert.deepEqual(p.data, { a: '1', b: '2' });
});
test('leaving the app hands over what waits; an older write finishing late is written over again', async () => {
  const { p, store } = setup();
  store.set('log', 'old'); store.set('log', 'new'); await turn();
  store.leave(); await turn();
  assert.deepEqual(p.asked.map((w) => w.value), ['old', 'new']);
  p.asked[1].ok(); await turn(); p.asked[0].ok(); await turn();
  assert.equal(p.data.log, 'old', 'the late one lies over it for a moment');
  p.asked[2].ok(); await turn();
  assert.equal(p.data.log, 'new');
  assert.equal(store.unsaved(), 0);
});
test('a write the phone never answers holds the next one up only so long', async () => {
  const { p, c, store } = setup();
  let kept = false;
  store.set('log', 'never answered'); store.set('log', 'next').then(() => { kept = true; });
  await c.pass(7999); assert.equal(p.asked.length, 1);
  await c.pass(1); assert.equal(p.asked.length, 2);
  p.asked[1].ok(); await turn();
  assert.ok(kept);
  store.set('log', 'later'); await c.pass(8000); p.asked[2].ok(); await turn();
  assert.equal(p.data.log, 'later');
});
test('a browser that blocks storage stops nobody', async () => {
  const { p, told, store } = setup();
  const done = store.set('log', 'one'); await turn(); p.asked[0].no(true);
  await done;
  assert.equal(told.length, 1);
});
test('after close, nothing new is written; what was already asked for still is', async () => {
  const { p, store } = setup();
  store.set('log', 'old'); store.set('log', 'restored'); store.close(); store.set('log', 'what the page still held');
  await turn(); p.asked[0].ok(); await turn(); p.asked[1].ok(); await turn();
  assert.equal(p.data.log, 'restored');
  assert.equal(p.asked.length, 2);
});
test('any order of answers and failures ends with the last thing asked for', async () => {
  let seed = 7; const pick = (n) => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed % n; };
  for (let round = 0; round < 300; round += 1) {
    const { p, c, store } = setup();
    let last = null; const open = () => p.asked.filter((w) => !w.over);
    for (let i = 0; i < 12; i += 1) {
      const what = pick(6);
      if (what < 2) { last = 'v' + round + '-' + i; store.set('log', last).catch(() => {}); }
      else if (what === 2) { last = null; store.remove('log').catch(() => {}); }
      else if (what === 3) { if (pick(2)) store.leave(); else store.back(); }
      else if (open().length) { const w = open()[pick(open().length)]; w.over = true; if (pick(3)) w.ok(); else w.no(); }
      await turn();
    }
    for (let i = 0; i < 30 && (open().length || store.unsaved()); i += 1) { open().forEach((w) => { w.over = true; w.ok(); }); await turn(); store.back(); await c.pass(10000); }
    assert.equal(p.data.log === undefined ? null : p.data.log, last, 'round ' + round);
    assert.equal(store.unsaved(), 0, 'round ' + round);
  }
});
