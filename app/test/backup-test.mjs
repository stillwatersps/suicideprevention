// A backup file, and restoring from it: one file the person chooses where to put, and can give
// back to the app.
//   node test/backup-test.mjs      (after a build; part of `npm test`)
// Desktop Chromium with a stand-in for the share sheet. No file leaves this computer.
import { tab, safetyFrame, serve, counter, pagePath, SEEDED } from './helpers.mjs';
import { openBrowser } from './quiet.mjs';
import { deepStrictEqual as deepEqual } from 'node:assert/strict';
import { REAL } from './fixtures/stored.mjs';
import { KEYS } from '../src/core/storage.js';
import { packed, unpacked } from '../src/core/compact.js';
import { CONFIG } from '../src/core/config.js';
import { readBackup } from '../src/logic/backup.js';

const { base, close } = await serve();
const { check, tally } = counter();
const name = (lang) => (lang === 'es' ? 'Spanish' : 'English');
const PLAN = JSON.stringify({ signs: ['A made-up warning sign, zqxv'], coping: [], distract: [], people: [{ name: 'A made-up friend', phone: '555 0100' }], pros: [], safer: [], updatedAt: '' });

async function newPage(browser, lang, seed, { colorScheme = 'light', viewport = { width: 390, height: 844 }, before = '' } = {}) {
  const context = await browser.newContext({ viewport, colorScheme });
  const errors = [];
  const outside = [];
  await context.route((url) => !url.href.startsWith(base), (route) => { outside.push(route.request().url()); return route.abort(); });
  await context.addInitScript((stored) => {
    window.__files = [];
    window.__tidelight = { clockRate: 1, onShareFile: (file) => { window.__files.push(file); return { completed: true }; } };
    try { if (stored && !sessionStorage.getItem('seeded')) { Object.keys(stored).forEach((key) => localStorage.setItem(key, stored[key])); sessionStorage.setItem('seeded', '1'); } } catch (e) { /* first load */ }
  }, seed);
  await context.addInitScript(SEEDED);
  if (before) await context.addInitScript(before);
  const page = await context.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(base + pagePath(lang));
  await page.waitForSelector('html.app-ready');
  return { context, page, errors, outside };
}
async function openSettings(page) {
  await tab(page, 'home');
  if (!(await page.isVisible('#tl-home'))) await tab(page, 'home');
  await page.click('#tl-home [data-tl-push="settings"]');
  await page.waitForSelector('#tl-settings:not([hidden])');
}
const note = (page, id) => page.evaluate((i) => { const n = document.getElementById(i); return n.hidden ? '' : n.textContent.trim(); }, id);
const give = (page, fileName, text) => page.setInputFiles('#tl-set-restore-file', { name: fileName, mimeType: 'application/json', buffer: Buffer.from(text) });
const planOnPhone = (page) => page.evaluate(() => localStorage.getItem('tidelight.plan.v1'));

const browser = await openBrowser();
for (const lang of ['en', 'es']) {
  console.log(`\nA backup file, ${name(lang)}`);
  // ---- the old phone: make the file ----
  const old = await newPage(browser, lang, { 'tidelight.plan.v1': PLAN, 'tidelight.profile': JSON.stringify({ name: 'A made-up name' }), 'tidelight.follow.v1': JSON.stringify({ who: 'A made-up person', at: new Date(Date.now() + 86400000).toISOString() }) });
  await openSettings(old.page);
  check((await safetyFrame(old.page)).length === 0, 'the whole safety frame is on screen');
  const box = await old.page.evaluate(() => { const b = document.getElementById('tl-set-backup-box'); return { shown: b.getClientRects().length > 0, warned: /lock|bloquead/i.test(b.textContent), sizes: ['tl-set-backup-make', 'tl-set-restore-file'].map((id) => Math.round(document.getElementById(id).getBoundingClientRect().height)), label: (document.getElementById('tl-set-restore-file').labels[0] || {}).textContent || '', askHidden: document.getElementById('tl-set-restore-ask').hidden }; });
  check(box.shown && box.warned && box.sizes.every((h) => h >= 44) && box.label.length > 8 && box.askHidden, 'Settings has "A backup file": it says the file isn\'t locked, and has a button to make one and a labelled field to restore one');
  await old.page.click('#tl-set-backup-make');
  await old.page.waitForFunction(() => window.__files.length === 1);
  const made = await old.page.evaluate(() => window.__files[0]);
  let parsed = null;
  try { parsed = JSON.parse(made.text); } catch (e) { parsed = null; }
  check(/^[a-z-]+\.json$/.test(made.name) && parsed && parsed.kind === 'tidelight-backup' && parsed.data['tidelight.plan.v1'] === PLAN, `the phone is handed one file, "${made.name}", holding what is stored, as stored`);
  check(Object.keys(parsed.data).every((key) => key.startsWith('tidelight.')) && !Object.keys(parsed.data).includes('tidelight.reminders.v1'), 'only the app\'s own things are in it');
  check((await note(old.page, 'tl-set-backup-note')).length > 20, 'the screen says it was handed over and that no record is kept');
  check(old.errors.length === 0 && old.outside.length === 0, 'no script errors, and nothing was requested from outside the app');
  await old.context.close();

  // ---- another phone: give the file back ----
  const fresh = await newPage(browser, lang, { 'tidelight.plan.v1': JSON.stringify({ signs: ['Something already on this phone'], coping: [], distract: [], people: [], pros: [], safer: [], updatedAt: '' }), 'tidelight.letter.v1': JSON.stringify({ text: 'A letter only on this phone' }) });
  const { page } = fresh;
  await openSettings(page);
  await give(page, 'holiday.json', '{"photos":["not a backup"]}');
  await page.waitForTimeout(250);
  check((await note(page, 'tl-set-restore-note')).length > 20 && !(await page.isVisible('#tl-set-restore-ask')) && /already on this phone/.test(await planOnPhone(page)), `a file that isn't a backup is refused, and nothing changes: "${await note(page, 'tl-set-restore-note')}"`);
  await give(page, 'notes.txt', 'just some words');
  await page.waitForTimeout(250);
  check(!(await page.isVisible('#tl-set-restore-ask')) && /already on this phone/.test(await planOnPhone(page)), 'so is a file of plain words');
  await give(page, made.name, made.text.replace('"schema": 2', '"schema": 99'));
  await page.waitForTimeout(250);
  const newer = await note(page, 'tl-set-restore-note');
  check(!(await page.isVisible('#tl-set-restore-ask')) && newer.length > 20 && /already on this phone/.test(await planOnPhone(page)), `and one from a newer version of the app, with what to do: "${newer}"`);

  await give(page, made.name, made.text);
  await page.waitForSelector('#tl-set-restore-ask:not([hidden])');
  const ask = await page.evaluate(() => ({ words: document.getElementById('tl-set-restore-ask').textContent.replace(/\s+/g, ' ').trim(), sizes: ['tl-set-restore-yes', 'tl-set-restore-no'].map((id) => Math.round(document.getElementById(id).getBoundingClientRect().height)) }));
  check(ask.words.length > 80 && ask.sizes.every((h) => h >= 44) && /already on this phone/.test(await planOnPhone(page)), 'a real backup file is not restored at once: the screen first says it replaces what is here and can\'t be undone');
  await page.click('#tl-set-restore-no');
  await page.waitForTimeout(200);
  check(!(await page.isVisible('#tl-set-restore-ask')) && /already on this phone/.test(await planOnPhone(page)) && (await note(page, 'tl-set-restore-note')).length > 5, '"Keep what is on this phone" changes nothing, and says so');

  await give(page, made.name, made.text);
  await page.waitForSelector('#tl-set-restore-ask:not([hidden])');
  await Promise.all([page.waitForNavigation({ waitUntil: 'load' }), page.click('#tl-set-restore-yes')]);
  await page.waitForSelector('html.app-ready');
  const now = await page.evaluate(() => ({ plan: localStorage.getItem('tidelight.plan.v1'), letter: localStorage.getItem('tidelight.letter.v1'), profile: localStorage.getItem('tidelight.profile'), follow: JSON.parse(localStorage.getItem('tidelight.follow.v1') || 'null') }));
  check(now.plan === PLAN && /made-up name/.test(now.profile || ''), '"Replace what is on this phone" puts the file\'s plan and name here');
  check(now.letter === null, 'and what was only on this phone is gone: nothing of the two is mixed');
  check(now.follow && now.follow.who === 'A made-up person' && now.follow.at === '', 'a reminder time in the file is cleared, since this phone has no such reminder');
  await tab(page, 'checkin');
  if (!(await page.isVisible('#tl-checkin'))) await tab(page, 'checkin');
  await page.click('#tl-checkin-plan');
  await page.waitForSelector('#tl-plan:not([hidden])');
  check((await page.$$eval('#tl-plan .tl-plan-text', (els) => els.map((el) => el.textContent))).includes('A made-up warning sign, zqxv'), 'the app shows the restored plan');
  check(fresh.errors.length === 0, 'no script errors' + (fresh.errors.length ? ': ' + fresh.errors.slice(0, 2).join(' | ') : ''));
  check(fresh.outside.length === 0, 'nothing was requested from outside the app');
  await fresh.context.close();
}
{
  const { context, page } = await newPage(browser, 'es', null, { colorScheme: 'dark', viewport: { width: 320, height: 568 } });
  await openSettings(page);
  await give(page, 'tidelight-respaldo.json', JSON.stringify({ kind: 'tidelight-backup', version: 1, schema: 2, made: '', data: { 'tidelight.letter.v1': '{"text":"Una carta inventada"}' } }));
  await page.waitForSelector('#tl-set-restore-ask:not([hidden])');
  for (const size of ['100%', '200%', '331%']) {
    await page.evaluate((s) => { document.documentElement.style.fontSize = s; }, size);
    await page.waitForTimeout(250);
    const wide = await page.evaluate(() => { const box = document.getElementById('tl-set-backup-box'); const limit = window.innerWidth + 1; return Array.from(box.querySelectorAll('*')).filter((el) => el.getClientRects().length && el.getBoundingClientRect().right > limit).map((el) => el.id || el.className || el.tagName).slice(0, 3); });
    check(wide.length === 0, `Spanish, dark, a small phone, text at ${size}: the box and its question fit` + (wide.length ? ': ' + wide.join(', ') : ''));
  }
  await context.close();
}
// ---- a full backup, and files nobody should trust ----
// What is on the phone when the app starts again, before the app has read any of it; what the app hands the phone's
// place watcher; and, once `test-stranger` is set, a phone that can't confirm who is holding it.
const WATCH = `window.__stored = Object.fromEntries(Object.keys(localStorage).map((k) => [k, localStorage.getItem(k)]));
  window.__places = [];
  Object.assign(window.__tidelight, { notificationAuthorization: 'authorized', onSetPlaces: (config) => window.__places.push(JSON.parse(JSON.stringify(config, (k, v) => (typeof v === 'number' && !Number.isFinite(v) ? String(v) : v)))), lock: { unlocked: !sessionStorage.getItem('test-stranger'), allow: false } });`;
const file = (data) => JSON.stringify({ kind: 'tidelight-backup', version: 1, schema: 2, made: '2026-12-22T10:00:00.000Z', data });
const LETTER = { 'tidelight.letter.v1': '{"text":"A made-up letter in the file"}' }; // a file needs something of the person's own
const READY = { 'tidelight.agegroup.v1': 'adult', 'tidelight.onboarding': '{"completed":true,"setupCelebrated":true}' };
// The app hands the phone its places again whenever one of their settings changes, as it does at every start on a phone.
const handed = async (page) => {
  await page.evaluate(() => document.querySelector('.app-places-lock').click());
  await page.waitForFunction(() => window.__places.length > 0, null, { timeout: 3000 }).catch(() => {});
  return page.evaluate(() => window.__places);
};
async function restore(page, text) {
  await openSettings(page);
  await give(page, 'tidelight-backup.json', text);
  await page.waitForSelector('#tl-set-restore-ask:not([hidden])');
  await Promise.all([page.waitForNavigation({ waitUntil: 'commit' }), page.click('#tl-set-restore-yes')]);
  const from = Date.now();
  const ready = await page.waitForSelector('html.app-ready', { timeout: 10000 }).then(() => true, () => false);
  return ready ? Date.now() - from : Infinity;
}
const onScreen = (page) => page.evaluate(() => {
  const strip = ['a[href="tel:988"]', 'a[href^="sms:988"]', 'a[href="tel:911"]', '.quick-exit'].every((sel) => { const el = document.querySelector('.crisis-bar ' + sel); const box = el && el.getBoundingClientRect(); const at = box && document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2); return Boolean(at && (at === el || el.contains(at))); });
  return { strip, newer: document.documentElement.classList.contains('tl') && !sessionStorage.getItem('tidelight.older-layout'), locked: document.documentElement.classList.contains('tl-locked') && document.getElementById('tl-lock').getClientRects().length > 0, tabs: document.querySelectorAll('#tl-tabbar .tl-tab').length };
});

console.log('\nA full backup comes back exactly');
{
  const data = Object.fromEntries(Object.keys(REAL).map((k) => [KEYS[k], typeof REAL[k] === 'string' ? REAL[k] : JSON.stringify(REAL[k])]));
  // What belongs to the phone and not to the file: the lock, the age group, whether places are watched and their names shown on the lock screen, and reminder times.
  const expected = Object.assign({}, data, { [KEYS.ageGroup]: 'adult', [KEYS.places]: JSON.stringify(Object.assign({}, REAL.places, { enabled: false, showPlaceOnLockScreen: false })), [KEYS.settings]: JSON.stringify(Object.assign({}, REAL.settings, { appLock: false })), [KEYS.follow]: JSON.stringify(Object.assign({}, REAL.follow, { at: '' })), [KEYS.visit]: JSON.stringify(Object.assign({}, REAL.visit, { at: '' })) });
  const { context, page, errors, outside } = await newPage(browser, 'es', READY, { before: WATCH });
  await restore(page, file(data));
  const stored = await page.evaluate(() => window.__stored);
  // What the app stores packed (src/core/compact.js) may come back with its fields in another order; nothing else may differ.
  const alike = (a, b) => { try { deepEqual(JSON.parse(a), JSON.parse(b)); return true; } catch (e) { return false; } };
  const same = (key) => typeof stored[key] === 'string' && (stored[key] === expected[key] || (stored[key].startsWith('c1') && alike(unpacked(key, stored[key]), expected[key])));
  const different = Object.keys(expected).filter((key) => !same(key));
  check(Object.keys(expected).length === Object.keys(KEYS).length - 1, `the file holds all ${Object.keys(expected).length} things the app keeps`);
  check(different.length === 0, 'each one is on this phone as it was in the file (all but the app lock, the age group, whether places are watched and named on the lock screen, and reminder times, which belong to the phone)' + (different.length ? ': not ' + different.join(', ') : ''));
  const seen = await onScreen(page);
  check(seen.newer && seen.strip && !seen.locked, 'the app opens on its usual screens with it, crisis strip and all');
  const places = (await handed(page))[0];
  check(places && places.dwellMinutes === 1 && places.places.length === 2 && places.places[0].latitude === 39.7061234 && places.contacts[0].phone === '+15550100123', 'and the phone is handed the person\'s own places, wait and people, each number as an address for a message');
  check(errors.length === 0 && outside.length === 0, 'no script errors, and nothing was requested from outside the app' + (errors.length ? ': ' + errors[0] : ''));
  await context.close();
}

console.log('\nA file made to do harm');
const PLACE = '{"id":"a","name":"A made-up place","latitude":40,"longitude":-100,"radius":200}';
const HARM = {
  'a check-in count of three million': { 'tidelight.settings': '{"checkInsPerDay":3000000,"remindersOn":true}' },
  'a check-in count of a thousand million': { 'tidelight.settings': '{"checkInsPerDay":1000000000,"remindersOn":true}' },
  'fifty thousand check-in times': { 'tidelight.settings': JSON.stringify({ checkInsPerDay: 50000, remindersOn: true, customTimes: new Array(50000).fill('08:00') }) },
  'a wait no phone can count': { 'tidelight.places.v1': `{"enabled":true,"dwellMinutes":200000000000000000,"countdownSeconds":-1,"message":"","places":[${PLACE}],"contacts":[{"name":"x","phone":"555 0100"}]}` },
  'a wait with no end, and a place nowhere on Earth': { 'tidelight.places.v1': `{"enabled":true,"dwellMinutes":1e999,"countdownSeconds":1e999,"places":[${PLACE},{"id":"b","name":"x","latitude":1e999,"longitude":4e5,"radius":-1e999},null],"contacts":[null,{"name":{},"phone":5}]}` },
  'a name that isn\'t words, and empty places in every list': { 'tidelight.profile': '{"name":{"a":1}}', 'tidelight.sessions': '[null]', 'tidelight.presets': '[null]', 'tidelight.settings': '{"meditation":null}', 'tidelight.places.v1': '{"places":[null],"contacts":[null]}', 'tidelight.log.v1': '[{"t":"2026-12-20T10:00:00.000Z","needs":"text","tags":5,"slot":"x\\"]"}]', 'tidelight.hope.v1': '[{"id":"1","kind":"x\\"]","text":"hello"}]' },
  'names that mean something to the app\'s own code': { 'tidelight.settings': '{"__proto__":{"polluted":true},"constructor":{"prototype":{"polluted":true}}}', 'tidelight.plan.v1': '{"signs":[{"toString":1,"valueOf":1}],"__proto__":{"polluted":true}}' },
  'half characters and packed values that can\'t be unpacked': { 'tidelight.reach.v1': '{"message":"\\ud83d"}', 'tidelight.checkin.v1': 'c1x', 'tidelight.log.v1': 'c1{"w":[],"i":7}', 'tidelight.days': 'c1[]' },
};
// In these, a part that held something can't be used, so the file is refused (src/logic/backup.js).
const CANT_BE_USED = ['a name that isn\'t words, and empty places in every list', 'names that mean something to the app\'s own code', 'half characters and packed values that can\'t be unpacked'];
const everything = (page) => page.evaluate(() => JSON.stringify(Object.keys(localStorage).sort().map((key) => [key, localStorage.getItem(key)])));
async function refused(page, text) {
  if (!(await page.isVisible('#tl-settings'))) await openSettings(page);
  await give(page, 'tidelight-backup.json', text);
  await page.waitForFunction(() => !document.getElementById('tl-set-restore-note').hidden || !document.getElementById('tl-set-restore-ask').hidden, null, { timeout: 5000 }).catch(() => {});
  return !(await page.isVisible('#tl-set-restore-ask')) && (await note(page, 'tl-set-restore-note')).length > 20;
}
for (const [what, data] of Object.entries(HARM)) {
  const { context, page, errors } = await newPage(browser, 'en', READY, { before: WATCH });
  let took;
  if (CANT_BE_USED.includes(what)) {
    const held = await everything(page);
    check(await refused(page, file(Object.assign({}, READY, LETTER, data))) && (await everything(page)) === held, `${what}: the file is refused, and nothing on the phone changes`);
    // The same things already on the phone when the app opens.
    await page.evaluate((all) => Object.keys(all).forEach((key) => localStorage.setItem(key, all[key])), data);
    const from = Date.now();
    await page.reload({ waitUntil: 'commit' });
    took = await page.waitForSelector('html.app-ready', { timeout: 10000 }).then(() => Date.now() - from, () => Infinity);
  } else took = await restore(page, file(Object.assign({}, READY, LETTER, data)));
  if (took === Infinity) { // a page this busy answers nothing, so nothing more can be asked of it
    check(false, `${what}: the app starts at once: it never started`);
    await Promise.race([context.close(), new Promise((ok) => setTimeout(ok, 2000))]);
    continue;
  }
  const seen = await onScreen(page);
  const places = await handed(page);
  const safe = places.length > 0 && places.every((c) => Number.isInteger(c.dwellMinutes) && c.dwellMinutes >= 1 && c.dwellMinutes <= 120 && c.countdownSeconds === 30 && c.places.every((p) => Math.abs(p.latitude) <= 90 && Math.abs(p.longitude) <= 180 && p.radius >= 100 && p.radius <= 500) && c.contacts.every((p) => typeof p.name === 'string' && typeof p.phone === 'string'));
  const clean = await page.evaluate(() => ({}).polluted === undefined);
  await page.reload();
  const again = await page.waitForSelector('html.app-ready', { timeout: 5000 }).then(() => onScreen(page), () => ({}));
  const wrong = [took > 2500 && `took ${took} ms`, !seen.strip && 'no crisis strip', !seen.newer && 'fell back to the older layout', !safe && 'the phone was handed ' + JSON.stringify(places).slice(0, 160), !clean && 'reached the app\'s own objects', !(again.strip && again.newer) && 'not at the next opening', errors.length && errors[0].slice(0, 160)].filter(Boolean);
  check(wrong.length === 0, `${what}: the app starts at once, on its usual screens with the crisis strip, twice, and the phone is only handed numbers it can use` + (wrong.length ? ': ' + wrong.join('; ') : ` (${took} ms)`));
  await context.close();
}
{
  const { context, page } = await newPage(browser, 'en', { 'tidelight.plan.v1': PLAN }, { before: WATCH });
  await openSettings(page);
  await give(page, 'tidelight-backup.json', file({ 'tidelight.plan.v1': 'not a plan', 'tidelight.settings': '7', 'tidelight.language': 'https://example.invalid/', 'tidelight.erasing': '{"left":["tidelight.plan.v1"]}' }));
  await page.waitForTimeout(250);
  check(!(await page.isVisible('#tl-set-restore-ask')) && (await note(page, 'tl-set-restore-note')).length > 20 && (await planOnPhone(page)) === PLAN, 'a file with nothing in it the app can use is refused, and nothing on the phone changes');
  await context.close();
}

{
  // A phone already watching this person's places goes on watching them.
  const { context, page } = await newPage(browser, 'en', Object.assign({ 'tidelight.places.v1': `{"enabled":true,"places":[${PLACE}],"contacts":[{"name":"x","phone":"555 0100"}]}` }, READY, { 'tidelight.agegroup.v1': 'teen' }), { before: WATCH });
  await restore(page, file(Object.assign({}, READY, { 'tidelight.places.v1': JSON.stringify(Object.assign({}, REAL.places, { enabled: false })) })));
  const now = await page.evaluate(() => ({ places: JSON.parse(localStorage.getItem('tidelight.places.v1')), age: localStorage.getItem('tidelight.agegroup.v1') }));
  check(now.places.enabled === true && now.places.places.length === 2 && now.age === 'teen', 'where places were being watched they still are, with the file\'s places and people; and this phone keeps its age group');
  const told = (await handed(page))[0]; // turning it on by hand is the first the phone hears of it
  check(now.places.showPlaceOnLockScreen === false && told.showPlaceOnLockScreen === true, 'a file made with "Show the place\'s name on the lock screen" on doesn\'t turn it on here; the person still can');
  await context.close();
}

console.log('\nA file that would only take things away');
for (const lang of ['en', 'es']) {
  const mine = { 'tidelight.plan.v1': PLAN, 'tidelight.letter.v1': '{"text":"A letter on this phone"}', 'tidelight.hope.v1': '[{"id":"a","kind":"other","text":"The sea"}]', 'tidelight.circle.v1': '{"people":[{"name":"Sam (made up)","phone":"555 0100"}],"log":[]}' };
  const { context, page, errors } = await newPage(browser, lang, Object.assign({}, READY, mine));
  const held = await everything(page);
  const kept = [];
  for (const data of [{}, { 'tidelight.language': 'es' }, READY, Object.assign({ 'tidelight.plan.v1': '{"signs":5}', 'tidelight.letter.v1': '{"text":null}', 'tidelight.hope.v1': '[1,2]', 'tidelight.checkin.v1': '{"entries":7}' }, READY),
    Object.assign({}, LETTER, { 'tidelight.plan.v1': PLAN.slice(0, 40) }), Object.assign({}, LETTER, { 'tidelight.plan.v1': '{"signs":5}' })]) kept.push(await refused(page, file(data)) && (await everything(page)) === held);
  check(kept.every(Boolean) && errors.length === 0, `${name(lang)}: a file with no data, one with only a language, one with only settings, one with every part damaged, and two good ones with a damaged plan are refused, and the plan, letter, Hope box and people stay` + (kept.every(Boolean) ? '' : ': ' + kept.join(', ')));
  await context.close();
}

console.log('\nYears of check-ins, and a part of the phone that is damaged');
{
  const log = Array.from({ length: 14000 }, (_, i) => ({ t: new Date(Date.UTC(2018, 0, 1) + i * 17280000).toISOString(), slot: 'afternoon', feeling: 'Very low', needs: [], kind: 'quick', mood: 1, tags: ['Tired', 'Stressed', 'Anxious', 'Grateful'], note: 'A made-up note, "quoted", as long as a note can be. '.repeat(3).slice(0, 120) }));
  const old = await newPage(browser, 'en', Object.assign({ 'tidelight.log.v1': packed('tidelight.log.v1', JSON.stringify(log)), 'tidelight.plan.v1': PLAN, 'tidelight.good.v1': '{"days":[{"day"' }, READY));
  await openSettings(old.page);
  await old.page.click('#tl-set-backup-make');
  await old.page.waitForFunction(() => window.__files.length === 1);
  const made = await old.page.evaluate(() => window.__files[0].text);
  await old.context.close();
  const fresh = await newPage(browser, 'en', READY, { before: WATCH });
  const took = await restore(fresh.page, made);
  const stored = await fresh.page.evaluate(() => window.__stored);
  let same = false;
  try { deepEqual(JSON.parse(unpacked('tidelight.log.v1', stored['tidelight.log.v1'])), log); same = true; } catch (e) { same = false; }
  check(JSON.stringify(log).length > 4000000 && same && stored['tidelight.plan.v1'] === PLAN, `${log.length} check-ins with full notes, and the plan, come back from a file whole, though another part of the old phone couldn't be read (${Math.round(made.length / 1024)} KB, open in ${took} ms)`);
  check((await onScreen(fresh.page)).strip && fresh.errors.length === 0, 'the app opens with them, crisis strip and all');
  await fresh.context.close();
}

console.log('\nA long journal, and a file that could not be given back');
for (const [what, words] of [['English', 'Today was a little better, and I "walked" by the sea with my sister.\n'], ['Chinese (three bytes a character)', '\u4eca\u5929\u6211\u611f\u89c9\u597d\u4e86\u4e00\u70b9\uff0c\u548c\u59d0\u59d0\u4e00\u8d77\u53bb\u6d77\u8fb9\u6563\u6b65\u3002']]) {
  const entries = Array.from({ length: 10000 }, (_, i) => ({ text: words.repeat(40).slice(0, 1200), prompt: '', mood: 'Calm', moodValue: 'calm', id: 10000 - i, date: new Date(Date.UTC(2026, 11, 20) - i * 43200000).toISOString() }));
  const journal = JSON.stringify({ feeling: '', feelingLabel: '', needs: [], checkins: [], reflections: {}, explore: [], enjoyed: [], learned: [], entries, editing: null, prompt: '', step: 0, nextId: 10001 });
  // More than a desktop browser's own storage holds, so this phone keeps it in memory: for each opening, until it is replaced.
  const roomy = `(() => { const kept = new Map(Object.entries(window.__kept || {})); const get = Storage.prototype.getItem, set = Storage.prototype.setItem, away = Storage.prototype.removeItem;
    Storage.prototype.setItem = function (k, v) { if (this === localStorage && String(v).length > 2000000) { kept.set(k, String(v)); return; } kept.delete(k); set.call(this, k, v); };
    Storage.prototype.getItem = function (k) { return this === localStorage && kept.has(k) ? kept.get(k) : get.call(this, k); };
    Storage.prototype.removeItem = function (k) { kept.delete(k); away.call(this, k); }; window.__big = kept; })();`;
  const old = await newPage(browser, 'en', Object.assign({ 'tidelight.plan.v1': PLAN }, READY), { before: `window.__kept = { 'tidelight.checkin.v1': ${JSON.stringify(journal).replace(/\u2028|\u2029/g, '')} };` + roomy });
  await openSettings(old.page);
  await old.page.click('#tl-set-backup-make');
  await old.page.waitForFunction(() => window.__files.length === 1 || !document.getElementById('tl-set-backup-note').hidden, null, { timeout: 60000 });
  const made = await old.page.evaluate(() => (window.__files[0] || { text: '' }).text);
  await old.context.close();
  const fresh = await newPage(browser, 'en', READY, { before: roomy });
  await openSettings(fresh.page);
  await give(fresh.page, 'tidelight-backup.json', made);
  const asked = await fresh.page.waitForSelector('#tl-set-restore-ask:not([hidden])', { timeout: 60000 }).then(() => true, () => false);
  const back = asked ? readBackup(made, Object.assign({ keys: Object.values(KEYS), schema: 2 }, CONFIG.backup)) : { data: {} };
  check(asked && JSON.stringify(JSON.parse(back.data['tidelight.checkin.v1']).entries) === JSON.stringify(entries) && back.data['tidelight.plan.v1'] === PLAN && fresh.errors.length === 0, `${what}: a journal of 10,000 entries, ${Math.round(journal.length / 1e6)} million characters, goes into a file of ${Math.round(Buffer.byteLength(made) / 1e6)} MB, and the app takes it back whole`);
  await fresh.context.close();
}
for (const lang of ['en', 'es']) {
  // Nothing of the person's own is on this phone, so its file would be refused: the app must not say that it was made.
  const { context, page } = await newPage(browser, lang, READY);
  await openSettings(page);
  await page.click('#tl-set-backup-make');
  await page.waitForSelector('#tl-set-backup-note:not([hidden])');
  const said = await page.evaluate(() => [document.getElementById('tl-set-backup-note').textContent, document.querySelector('.tl-words [data-word="backup.failed"]').textContent, window.__files.length]);
  check(said[0] === said[1] && said[2] === 0, `${name(lang)}: a file the app would refuse is not handed over, and the page says it couldn't be made`);
  await context.close();
}

console.log('\nThe app lock belongs to this phone, not to the file');
const LOCKED = Object.assign({ 'tidelight.settings': '{"appLock":true}', 'tidelight.plan.v1': PLAN }, READY);
for (const [what, data] of Object.entries({
  'a file from before the lock was turned on': Object.assign({ 'tidelight.plan.v1': PLAN, 'tidelight.settings': '{"homeSimple":false}' }, READY),
  'a file that says the lock is off': Object.assign({ 'tidelight.settings': '{"appLock":false}' }, READY),
  'a file with no settings in it': READY,
  'a file that says setting up was never finished': { 'tidelight.agegroup.v1': 'adult', 'tidelight.onboarding': '{"completed":false}', 'tidelight.plan.v1': PLAN },
  'a file with a damaged part': Object.assign({ 'tidelight.settings': '{"appLock":false}', 'tidelight.sessions': '[null]', 'tidelight.presets': '[null]' }, READY),
})) {
  const { context, page, errors } = await newPage(browser, 'en', LOCKED, { before: WATCH });
  const start = await onScreen(page);
  await openSettings(page);
  await page.evaluate(() => sessionStorage.setItem('test-stranger', '1'));
  await give(page, 'tidelight-backup.json', file(Object.assign({}, LETTER, data)));
  await page.waitForSelector('#tl-set-restore-ask:not([hidden])');
  await Promise.all([page.waitForNavigation({ waitUntil: 'load' }), page.click('#tl-set-restore-yes')]);
  await page.waitForSelector('html.app-ready');
  await page.waitForTimeout(300);
  const seen = await onScreen(page);
  check(!start.locked && seen.locked && seen.strip && seen.newer && JSON.parse(await page.evaluate(() => localStorage.getItem('tidelight.settings'))).appLock === true && errors.length === 0, `${what}: the lock is still on after restoring, and the crisis strip works with it` + (seen.locked ? '' : ': it was off') + (errors.length ? ': ' + errors[0] : ''));
  await context.close();
}
{
  const { context, page } = await newPage(browser, 'en', READY, { before: WATCH });
  await restore(page, file(Object.assign({ 'tidelight.settings': '{"appLock":true}' }, LETTER, READY)));
  await page.evaluate(() => sessionStorage.setItem('test-stranger', '1'));
  await page.reload();
  await page.waitForSelector('html.app-ready');
  await page.waitForTimeout(300);
  check(!(await onScreen(page)).locked && JSON.parse(await page.evaluate(() => localStorage.getItem('tidelight.settings'))).appLock === false, 'and a file from a locked phone doesn\'t turn the lock on here, where nobody chose it');
  await context.close();
}
// ---- a phone that hasn't allowed notifications never says a reminder is on ----
{
  const reminders = { 'tidelight.settings': '{"remindersOn":true,"circleRemindAt":"19:00"}', 'tidelight.circle.v1': '{"people":[{"name":"A made-up friend","phone":"555-010-0123"}],"log":[]}' };
  const SAYS = { notDetermined: /^The reminder is off\.$/, denied: /^The phone said no to reminders/, authorized: /^The reminder is on, each day at 19:00\.$/ };
  const circle = async (page) => { await tab(page, 'friends'); await page.waitForTimeout(150); return (await page.textContent('.app-circle-remind-note')).trim(); };
  for (const auth of ['notDetermined', 'denied', 'authorized']) {
    const { context, page, errors } = await newPage(browser, 'en', READY, { before: `window.__tidelight.notificationAuthorization = '${auth}'; window.__tidelight.grantNotifications = true; window.__set = []; window.__tidelight.onSchedule = (list) => window.__set.push(...list.map((n) => n.id));` });
    await restore(page, file(Object.assign({}, LETTER, READY, reminders)));
    const says = await circle(page);
    await openSettings(page);
    const seen = { on: await page.isChecked('#tl-set-reminders'), no: await page.isVisible('#tl-set-rem-denied') };
    const kept = JSON.parse(await page.evaluate(() => localStorage.getItem('tidelight.settings')));
    check(SAYS[auth].test(says) && (auth === 'authorized' ? seen.on && !seen.no : auth === 'denied' ? seen.no : !seen.on && !seen.no) && kept.circleRemindAt === '19:00' && errors.length === 0, `restored where notifications are "${auth}": both screens say what is true, and the time chosen is kept (${says})`);
    if (auth === 'notDetermined') { // turning them on asks the phone, and My circle's comes back with it
      await page.check('#tl-set-reminders');
      await page.waitForTimeout(200);
      const now = await circle(page);
      const set = await page.evaluate(() => window.__set);
      check((await page.isChecked('#tl-set-reminders')) && SAYS.authorized.test(now) && CONFIG.reminders.circleIds.every((id) => set.includes(id)), 'turned on, the phone is asked, and then both say on, with the reminders really set');
    }
    await context.close();
  }
}
await browser.close();
close();
console.log(`\n${tally.passes} passed, ${tally.failures} failed. Desktop Chromium only, with a stand-in for the share sheet; no file left this computer.`);
process.exit(tally.failures ? 1 : 0);
