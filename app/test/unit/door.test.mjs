// The two doors: what is kept, and which tools each door puts first.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DOORS, cleanDoor, toolsForDoor, DOOR_TOOLS } from '../../src/logic/door.js';

const read = (path) => readFileSync(new URL('../../' + path, import.meta.url), 'utf8');

test('only a known door is kept; anything else stored comes back as no door', () => {
  assert.deepEqual(DOORS, ['now', 'learn']);
  assert.equal(cleanDoor('now'), 'now');
  assert.equal(cleanDoor('learn'), 'learn');
  for (const bad of [undefined, null, '', 'NOW', 'suicidal', 3, {}, ['now'], true]) assert.equal(cleanDoor(bad), null);
});

test('each door has its own tools, and no door has none', () => {
  assert.deepEqual(toolsForDoor('now').map((tool) => tool.id), ['plan', 'circle', 'places', 'hope', 'ride']);
  assert.deepEqual(toolsForDoor('learn').map((tool) => tool.id), ['helping', 'parents', 'loss']);
  assert.deepEqual(toolsForDoor(null), []);
  assert.deepEqual(toolsForDoor('something else'), []);
});

test('every tool opens one way, and none is a crisis line (those are on every screen)', () => {
  for (const tool of [...DOOR_TOOLS.now, ...DOOR_TOOLS.learn]) {
    assert.equal(['push', 'go', 'legacy'].filter((how) => tool[how]).length, 1, tool.id);
    assert.ok(!/988|911|crisis|support/i.test(JSON.stringify(tool)), tool.id);
  }
});

test('every door tool has its name in English, and the Spanish file has every one of those words', () => {
  const en = read('src/text/redesign.en.html');
  const es = JSON.parse(read('src/text/redesign.es.json')).words;
  for (const id of [...DOOR_TOOLS.now, ...DOOR_TOOLS.learn].map((tool) => tool.id).concat(['home.now', 'home.learn'])) {
    const key = id.startsWith('home.') ? 'door.' + id : 'door.tool.' + id;
    const m = en.match(new RegExp('data-word="' + key.replace(/\./g, '\\.') + '">([^<]+)<'));
    assert.ok(m, key + ' has no English word');
    assert.ok(Object.prototype.hasOwnProperty.call(es, m[1]), key + ' has no Spanish: ' + m[1]);
  }
});

test('the Home card never names the door, and the door is never put in a notification or sent', () => {
  const en = read('src/text/redesign.en.html');
  for (const key of ['door.home.now', 'door.home.learn']) {
    const words = en.match(new RegExp('data-word="' + key.replace(/\./g, '\\.') + '">([^<]+)<'))[1];
    assert.ok(!/struggl|suicid|crisis|learn|help someone|right now/i.test(words), key + ' names the door: ' + words);
  }
  const ui = read('src/ui/door.js') + read('src/logic/door.js');
  assert.ok(!/fetch\(|XMLHttpRequest|sendBeacon|WebSocket|schedule\(|notification/i.test(ui.replace(/\/\/.*$/gm, '')), 'the door code must not send, notify, or schedule anything');
});
