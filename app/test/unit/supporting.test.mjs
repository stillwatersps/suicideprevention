// People I support (src/logic/supporting.js): the list on a supporter's phone stays whole, short, and theirs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { fill } from '../../src/logic.js';
import { emptySupporting, cleanSupporting, addSupported, updateSupported, removeSupported } from '../../src/logic/supporting.js';

const limits = { maxPeople: 3, nameMax: 10, helpsMax: 20 };
const now = new Date('2026-12-08T12:00:00.000Z');

test('anything stored comes back whole or empty, never broken', () => {
  for (const odd of [null, 7, 'text', [], { people: 'no' }]) assert.deepEqual(cleanSupporting(odd, limits), emptySupporting());
  const kept = cleanSupporting({ on: true, people: [null, { id: 'a', name: '  Jo  ' }, { id: 'a', name: 'Twice' }, { id: 'b', name: '' }, { id: 'c', name: 'A very long name indeed', helps: 'x'.repeat(50), extra: 1 }] }, limits);
  assert.deepEqual(kept, { on: true, people: [{ id: 'a', name: 'Jo', helps: '', added: '' }, { id: 'c', name: 'A very lon', helps: 'x'.repeat(20), added: '' }] });
});

test('adding needs a name and stops at the limit', () => {
  let list = emptySupporting();
  assert.equal(addSupported(list, '   ', { id: '1', now, limits }).problem, 'empty');
  for (const n of ['A', 'B', 'C']) list = addSupported(list, n, { id: n, now, limits }).list;
  assert.equal(addSupported(list, 'D', { id: 'D', now, limits }).problem, 'full');
  assert.equal(list.people[0].added, '2026-12-08T12:00:00.000Z');
});

test('notes are kept to their limit, and removing takes out only that person', () => {
  let list = addSupported(emptySupporting(), 'Sam', { id: 's', now, limits }).list;
  list = addSupported(list, 'Jo', { id: 'j', now, limits }).list;
  list = updateSupported(list, 's', 'y'.repeat(40), limits);
  assert.equal(list.people[0].helps.length, 20);
  assert.deepEqual(removeSupported(list, 's').people.map((p) => p.name), ['Jo']);
});

test('a name, or anything else, put into a sentence is put in as it is', () => {
  // replace('{name}', name) gives "$&" and "$'" in a name a meaning of their own. A function's answer is used as it is.
  assert.equal(fill('To {name}.', { name: "A$$ $& $' $`" }), "To A$$ $& $' $`.");
  const src = new URL('../../src/', import.meta.url);
  const loose = readdirSync(src, { recursive: true }).filter((file) => file.endsWith('.js'))
    .filter((file) => /\.replace(All)?\((['"`]\{|\/\\\{)[^,]*,(?!\s*\()/.test(readFileSync(new URL(file, src), 'utf8')));
  assert.deepEqual(loose, []);
});
