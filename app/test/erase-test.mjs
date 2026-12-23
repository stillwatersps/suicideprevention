// Delete everything: "deleted" is on screen, or spoken, only once the phone itself holds none of it.
//   node test/erase-test.mjs      (after a build; part of `npm test`). `node test/erase-test.mjs refused,older` runs only those parts.
// Desktop Chromium, muted, with a stand-in for a slow or refusing phone (window.__tidelight.storage). Not a phone.
import { execFile } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { counter, serve, openPanel, openSettings, readStored, SEEDED } from './helpers.mjs';
import { openBrowser } from './quiet.mjs';

const PATHS = { en: 'check-in/', es: 'es/registro-diario/' };
const PARTS = ['works', 'refused', 'partial', 'slow', 'older', 'repeated', 'closed', 'newer', 'restore', 'midway', 'photos', 'reminders', 'calm', 'ages', 'large'];
const LAST = 'Desktop Chromium only, with a stand-in for a slow or refusing phone; not a phone. No call, text, or chat was started.';
const only = (process.argv[2] || '').split(',').filter(Boolean);
if (!only.length) {
  const one = (name) => new Promise((done) => execFile(process.execPath, [fileURLToPath(import.meta.url), name], { maxBuffer: 1 << 24 }, (error, out, err) => done({ name, out: out + err, code: error ? 1 : 0 })));
  const queue = PARTS.slice();
  const results = [];
  await Promise.all(Array.from({ length: 4 }, async () => { while (queue.length) results.push(await one(queue.shift())); }));
  const sum = (word) => results.reduce((n, r) => n + Number((r.out.match(new RegExp('(\\d+) ' + word)) || [0, 0])[1]), 0);
  results.sort((x, y) => PARTS.indexOf(x.name) - PARTS.indexOf(y.name)).forEach((r) => console.log(r.out.replace(/\n\d+ passed, .*\n?$/, '')));
  const stopped = results.filter((r) => r.code && !/\d+ passed, [1-9]/.test(r.out)).length;
  console.log(`\n${sum('passed')} passed, ${sum('failed') + stopped} failed. ${LAST}`);
  process.exit(results.some((r) => r.code) ? 1 : 0);
}
const part = (name) => only.includes(name);
const { check, tally } = counter();
const { base, close } = await serve();
const browser = await openBrowser();
const ERASING = 'tidelight.erasing';
const SECRET = 'madeup-secret';
const day = (back = 0) => { const d = new Date(); d.setDate(d.getDate() - back); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
// A made-up person who has used every part that holds words. `mood` 1 made the day quiet; 4 didn't.
const life = (mood, group = 'adult') => ({
  'tidelight.agegroup.v1': group,
  'tidelight.onboarding': { completed: true, setupCelebrated: true, quietDay: mood < 3 ? day() : null },
  'tidelight.log.v1': [{ t: new Date().toISOString(), kind: 'quick', mood, note: SECRET }],
  'tidelight.profile': { name: SECRET, door: 'now' },
  'tidelight.plan.v1': { signs: [SECRET] },
  'tidelight.letter.v1': { text: SECRET },
  'tidelight.hope.v1': [{ id: 'a', kind: 'words', text: SECRET, when: 1 }],
  'tidelight.circle.v1': { people: [{ name: SECRET, phone: '555 0100' }], log: [] },
  'tidelight.places.v1': { enabled: false, places: [{ id: 'p', name: SECRET, latitude: 1, longitude: 1, radius: 150 }], contacts: [{ name: SECRET, phone: '555 0101' }], dwellMinutes: 10, message: SECRET, showPlaceOnLockScreen: false },
  'tidelight.supporting.v1': { on: true, people: [{ id: 'k', name: SECRET, helps: SECRET }] }, // the app always gives each an id
  'tidelight.visit.v1': { notes: [SECRET], at: null },
  'tidelight.settings': { alwaysDark: true, reminderWords: SECRET },
});
async function person(lang, { mood = 1, group = 'adult', extra = {}, size = { width: 390, height: 844 }, before = '' } = {}) {
  const context = await browser.newContext({ viewport: size, reducedMotion: 'reduce', serviceWorkers: 'block' });
  const errors = [];
  await context.addInitScript(SEEDED);
  // Every moment the "deleted" line is on screen is written down, however short.
  await context.addInitScript(() => { window.saidDeleted = 0; const look = () => { const line = document.querySelector('.ci-erase-done'); if (line && line.getClientRects().length && line.textContent.trim()) window.saidDeleted += 1; requestAnimationFrame(look); }; requestAnimationFrame(look); new MutationObserver(() => { const line = document.querySelector('.ci-erase-done'); if (line && line.getClientRects().length && line.textContent.trim()) window.saidDeleted += 1; }).observe(document, { subtree: true, attributes: true, childList: true }); });
  if (before) await context.addInitScript(before);
  const page = await context.newPage();
  page.on('pageerror', (error) => errors.push(String(error)));
  await page.goto(base + PATHS[lang]);
  await page.waitForSelector('html.app-ready');
  await page.evaluate((all) => { Object.entries(all).forEach(([key, value]) => localStorage.setItem(key, typeof value === 'string' ? value : JSON.stringify(value))); }, Object.assign(life(mood, group), extra));
  const again = async () => { await page.reload(); await page.waitForSelector('html.app-ready'); };
  await again();
  return { context, page, errors, again };
}
const phoneIs = (page, storage) => page.evaluate((s) => { window.__tidelight = Object.assign(window.__tidelight || {}, { storage: s }); }, storage);
const kept = (page) => page.evaluate(() => Object.fromEntries(Object.entries(localStorage)));
const secretsIn = async (page) => Object.entries(await kept(page)).filter(([, value]) => value.includes('madeup-secret')).map(([key]) => key);
const says = (page) => page.evaluate(() => { const on = (sel) => { const el = document.querySelector(sel); return Boolean(el && el.getClientRects().length && el.textContent.trim()); }; return { done: on('.ci-erase-done'), wait: on('.app-erase-wait'), left: on('.app-erase-left'), again: on('.app-erase-again') }; });
const erase = async (page) => { await openPanel(page, 'ci-journey'); await page.click('.ci-erase-start'); await page.click('.ci-erase-yes'); };
const isDone = (page, timeout = 8000) => page.waitForFunction(() => { const el = document.querySelector('.ci-erase-done'); return el.getClientRects().length && el.textContent.trim(); }, null, { timeout }).then(() => true, () => false);
const isLeft = (page, timeout = 4000) => page.waitForSelector('.app-erase-left', { state: 'visible', timeout }).then(() => true, () => false);

const press = (page, selector) => page.evaluate((s) => { const el = Array.from(document.querySelectorAll(s)).find((n) => n.getClientRects().length); if (el) el.click(); return Boolean(el); }, selector);
const showing = (page, selector) => page.evaluate((s) => { const el = document.querySelector(s); return Boolean(el && !el.hidden && el.getClientRects().length); }, selector);
async function checkIn(page, mood, note) {
  await press(page, '#tl-tabbar [data-tl-tab-btn="checkin"]');
  if (!(await showing(page, '#tl-checkin'))) await press(page, '#tl-tabbar [data-tl-tab-btn="checkin"]');
  await press(page, '#tl-checkin [data-tl-push="flow"]');
  await press(page, '#tl-flow-skip');
  await page.waitForSelector('#tl-flow [data-flow="mood"]:not([hidden])', { state: 'attached' });
  await press(page, `#tl-flow-faces [data-value="${mood}"]`);
  await page.evaluate((n) => { document.getElementById('tl-flow-note').value = n; }, note);
  await press(page, '#tl-flow-done');
}

for (const lang of ['en', 'es']) {
  if (part('works')) {
    console.log(`\nA phone that works (${lang})`);
    const { context, page, errors, again } = await person(lang);
    await erase(page);
    check(await isDone(page) && !(await says(page)).left, 'it says everything has been deleted');
    check((await secretsIn(page)).length === 0, 'and nothing the person wrote is on the phone');
    const now = await kept(page);
    check(!(ERASING in now), 'no note about deleting is left behind');
    check(!JSON.parse(now['tidelight.onboarding']).quietDay, 'the day of the very low check-in is gone');
    check(now['tidelight.agegroup.v1'] === 'adult' && JSON.parse(now['tidelight.settings']).alwaysDark === true && JSON.parse(now['tidelight.onboarding']).completed === true, 'the age group, the settings and "setup is done" stay');
    await again();
    check((await secretsIn(page)).length === 0 && ((await readStored(page, 'tidelight.log.v1')) || []).length === 0, 'opened again, it is still gone');
    check(!errors.length, 'no errors: ' + errors.join(' '));
    await context.close();
  }
  if (part('refused')) {
    console.log(`\nA phone that refuses (${lang})`);
    const { context, page } = await person(lang);
    await phoneIs(page, { fail: true });
    await erase(page);
    check(await isLeft(page), 'it says not everything has been deleted yet');
    check((await says(page)).again, 'with a way to try again');
    check((await page.evaluate(() => document.querySelector('.app-erase-left').closest('[role="status"]') !== null)), 'in a place a screen reader speaks');
    await page.click('.app-erase-again');
    check((await page.evaluate(() => document.activeElement.id)) === 'ci-erase-title', 'trying again keeps the place on the page');
    check(await isLeft(page) && (await page.evaluate(() => window.saidDeleted)) === 0, '"deleted" was never on screen, not for a moment');
    await phoneIs(page, null);
    await page.click('.app-erase-again');
    check(await isDone(page) && !(await says(page)).left && (await secretsIn(page)).length === 0, 'when the phone works again, trying again deletes it and says so');
    await context.close();
    const other = await person(lang);
    await phoneIs(other.page, { fail: true });
    await erase(other.page);
    await isLeft(other.page);
    await phoneIs(other.page, null);
    check(await isDone(other.page) && (await secretsIn(other.page)).length === 0, 'left alone, it finishes by itself and says so then');
    await phoneIs(other.page, null); await other.again();
    check((await secretsIn(other.page)).length === 0, 'and it stays gone');
    await other.context.close();
    const shut = await person(lang);
    await phoneIs(shut.page, { fail: true });
    await erase(shut.page);
    await isLeft(shut.page);
    check((await shut.page.evaluate(() => window.saidDeleted)) === 0, 'closed while the phone still refuses: it never said "deleted"');
    await shut.again();
    await erase(shut.page);
    check(await isDone(shut.page) && (await secretsIn(shut.page)).length === 0, 'opened again, deleting works as usual');
    await shut.context.close();
  }
  if (part('partial')) {
    console.log(`\nA phone that deletes some of it (${lang})`);
    const { context, page, again } = await person(lang);
    await phoneIs(page, { fail: true, only: 'log|letter' });
    await erase(page);
    check(await isLeft(page) && (await page.evaluate(() => window.saidDeleted)) === 0, 'it does not say "deleted"');
    check((await secretsIn(page)).sort().join() === 'tidelight.letter.v1,tidelight.log.v1', 'the rest is gone');
    await page.waitForFunction((key) => (JSON.parse(localStorage.getItem(key) || '{}').left || []).length === 2, ERASING);
    check(!(await kept(page))[ERASING].includes(SECRET), 'the note about what is left has names only');
    await again();
    check((await page.textContent('.app-log-section')).includes(SECRET) === false, 'opened again, nothing that was deleted is on screen');
    await openPanel(page, 'ci-journey');
    check(await isDone(page) && (await secretsIn(page)).length === 0 && !(ERASING in (await kept(page))), 'it finishes by itself, and says so');
    await context.close();
  }
  if (part('slow')) {
    console.log(`\nA slow phone (${lang})`);
    const { context, page } = await person(lang);
    await phoneIs(page, { delayMs: 1500 });
    await erase(page);
    await page.waitForSelector('.app-erase-wait', { state: 'visible', timeout: 1200 });
    check((await page.evaluate(() => window.saidDeleted)) === 0 && (await secretsIn(page)).length > 0, 'while the phone is still at it, it says it is deleting, not "deleted"');
    await page.click('.site-header a[href="#support"]').catch(() => {});
    check(await page.isVisible('.crisis-bar a[href="tel:988"]') && await page.isVisible('.crisis-bar a[href="tel:911"]'), 'crisis help never waits for it');
    check(await isDone(page, 12000) || (await secretsIn(page)).length === 0, 'then it says so');
    check((await secretsIn(page)).length === 0, 'and it is true');
    await context.close();
    const stuck = await person(lang);
    await phoneIs(stuck.page, { delayMs: 60000 });
    await erase(stuck.page);
    check(await isLeft(stuck.page, 12000) && (await stuck.page.evaluate(() => window.saidDeleted)) === 0, 'a phone that never answers: after ten seconds it says it is not finished');
    await stuck.context.close();
  }
  if (part('older')) {
    console.log(`\nAn older save still on its way (${lang})`);
    const { context, page, again } = await person(lang, { mood: 4 });
    await phoneIs(page, { delayMs: 6500 });
    await checkIn(page, 4, SECRET);
    await phoneIs(page, null);
    await erase(page);
    check(((await readStored(page, 'tidelight.log.v1')) || []).length === 1, 'the new check-in is still being saved when everything is deleted');
    await page.waitForTimeout(600);
    check((await page.evaluate(() => window.saidDeleted)) === 0, '"deleted" waits for the older save too');
    check(await isDone(page) && (await secretsIn(page)).length === 0, 'and is true when it comes');
    await page.waitForTimeout(1500);
    await again();
    check((await secretsIn(page)).length === 0 && ((await readStored(page, 'tidelight.log.v1')) || []).length === 0, 'the older save brought nothing back');
    await context.close();
  }
  if (part('repeated')) {
    console.log(`\nDeleting again and again (${lang})`);
    const { context, page, errors } = await person(lang);
    await phoneIs(page, { delayMs: 700 });
    await erase(page);
    for (let i = 0; i < 3; i += 1) { await page.click('.ci-erase-start'); await page.click('.ci-erase-yes'); await page.waitForTimeout(150); }
    check((await page.evaluate(() => window.saidDeleted)) === 0, 'it does not say "deleted" in between');
    check(await isDone(page, 9000) && (await secretsIn(page)).length === 0, 'it ends in one true answer');
    await phoneIs(page, null);
    await page.click('.ci-erase-start'); await page.click('.ci-erase-yes');
    check(await isDone(page) && !errors.length, 'with nothing left to delete it still works: ' + errors.join(' '));
    await page.click('.ci-erase-start'); await page.click('.ci-erase-no');
    check(!(await says(page)).left && !(await page.isVisible('.ci-erase-confirm')), '"Keep it" still only puts the question away');
    await context.close();
  }
  if (part('closed')) {
    console.log(`\nClosed half-way (${lang})`);
    const { context, page, again } = await person(lang);
    await phoneIs(page, { delayMs: 60000, only: 'log|plan|letter|onboarding|settings' });
    await erase(page);
    await page.waitForTimeout(700);
    check((await page.evaluate(() => window.saidDeleted)) === 0 && (await secretsIn(page)).length > 0, 'closed before the phone was done, and it had not said "deleted"');
    await again();
    const seen = await page.evaluate(() => document.body.textContent.includes('madeup-secret'));
    check(!seen, 'opened again, none of it is on any screen');
    await openPanel(page, 'ci-journey');
    check(await isDone(page) && (await secretsIn(page)).length === 0, 'the deletion was finished, and it says so');
    const now = await kept(page);
    check(!JSON.parse(now['tidelight.onboarding']).quietDay && JSON.parse(now['tidelight.onboarding']).completed === true && JSON.parse(now['tidelight.settings']).alwaysDark === true, 'the day of the very low check-in went with it; the settings stayed');
    await again();
    await openPanel(page, 'ci-journey');
    check(!(await says(page)).done, 'the time after that, there is nothing left to say');
    await context.close();
  }
  if (part('newer')) {
    console.log(`\nSomething new after a deletion that wasn't finished (${lang})`);
    const { context, page, again } = await person(lang);
    await phoneIs(page, { fail: true, only: 'letter' });
    await erase(page);
    await isLeft(page);
    await checkIn(page, 4, 'kept since');
    await page.waitForFunction(() => (localStorage.getItem('tidelight.log.v1') || '').includes('kept since'));
    await again();
    await openPanel(page, 'ci-journey');
    check(await isDone(page) && (await secretsIn(page)).length === 0, 'what was left goes');
    check(((await kept(page))['tidelight.log.v1'] || '').includes('kept since'), 'what was written since stays');
    await context.close();
  }
  if (part('restore')) {
    console.log(`\nA backup put back while a deletion isn't finished (${lang})`);
    const { context, page, again } = await person(lang);
    const file = await page.evaluate(() => { const data = {}; Object.keys(localStorage).filter((k) => k.startsWith('tidelight.') && k !== 'tidelight.schema').forEach((k) => { data[k] = localStorage.getItem(k).split('madeup-secret').join('put back'); }); return JSON.stringify({ kind: 'tidelight-backup', version: 1, schema: 2, made: new Date().toISOString(), data }); });
    await phoneIs(page, { fail: true, only: 'log|letter|plan' });
    await erase(page);
    await isLeft(page);
    await page.setInputFiles('#tl-set-restore-file', { name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(file) });
    await page.waitForTimeout(250);
    await phoneIs(page, null);
    await page.evaluate(() => { window.__old = true; document.getElementById('tl-set-restore-yes').click(); });
    check(await page.waitForFunction(() => !window.__old, null, { timeout: 8000 }).then(() => true, () => false), 'the backup is put back and the app starts again');
    await page.waitForSelector('html.app-ready');
    await again();
    const now = await kept(page);
    check(['tidelight.log.v1', 'tidelight.letter.v1', 'tidelight.plan.v1'].every((key) => (now[key] || '').includes('put back')) && !(ERASING in now), 'and what was put back is still there after opening again');
    await context.close();
  }
  if (part('midway')) {
    console.log(`\nThings that happen while it isn't finished (${lang})`);
    // The language is changed, which opens the other page.
    const { context, page } = await person(lang);
    await phoneIs(page, { fail: true, only: 'log|letter' });
    await erase(page);
    await isLeft(page);
    await page.evaluate(() => document.querySelector('.lang-switch a').click());
    await page.waitForFunction((l) => document.documentElement.lang.slice(0, 2) !== l && document.documentElement.classList.contains('app-ready'), lang, { timeout: 15000 });
    await openPanel(page, 'ci-journey');
    check(await isDone(page) && (await secretsIn(page)).length === 0 && !(ERASING in (await kept(page))), 'the language is changed: it finishes on the other page, and says so there');
    await context.close();
    // A setting is changed: the change stays, and the person's own reminder words still go.
    const other = await person(lang);
    await phoneIs(other.page, { fail: true, only: 'settings|letter' });
    await erase(other.page);
    await isLeft(other.page);
    await openSettings(other.page);
    await other.page.uncheck('#tl-set-dark');
    await phoneIs(other.page, null);
    await openPanel(other.page, 'ci-journey');
    await press(other.page, '.app-erase-again'); // unless it has already finished by itself
    await isDone(other.page);
    const settings = JSON.parse((await kept(other.page))['tidelight.settings']);
    check(settings.alwaysDark === false && !settings.reminderWords && (await secretsIn(other.page)).length === 0, 'a setting changed meanwhile keeps the change, and the reminder words are gone: ' + JSON.stringify([settings.alwaysDark, settings.reminderWords]));
    // Things written just before, still being saved: a journal entry and the plan.
    await other.context.close();
    const late = await person(lang);
    await phoneIs(late.page, { delayMs: 2500, only: 'checkin' });
    await openPanel(late.page, 'ci-journal');
    await late.page.fill('#ci-entry', SECRET + ' journal');
    await late.page.click('.ci-add-entry');
    await phoneIs(late.page, null);
    await erase(late.page);
    await late.page.waitForTimeout(3200);
    await isDone(late.page);
    await late.again();
    check((await secretsIn(late.page)).length === 0 && !(await late.page.evaluate(() => document.body.textContent.includes('madeup-secret'))), 'a journal entry still being saved does not come back');
    // The phone fails a second time while it is finishing after being closed.
    await late.context.close();
    const twice = await person(lang, { before: "if (sessionStorage.getItem('fail-now')) window.__tidelight = { storage: { fail: true, only: 'letter' } };" });
    await phoneIs(twice.page, { fail: true, only: 'log|letter' });
    await erase(twice.page);
    await isLeft(twice.page);
    await twice.page.evaluate(() => sessionStorage.setItem('fail-now', '1'));
    await twice.again();
    await openPanel(twice.page, 'ci-journey');
    check(await isLeft(twice.page, 6000) && (await secretsIn(twice.page)).join() === 'tidelight.letter.v1', 'it fails again after reopening: still "not finished", with only that part left');
    await twice.page.evaluate(() => sessionStorage.removeItem('fail-now'));
    await twice.again();
    await openPanel(twice.page, 'ci-journey');
    check(await isDone(twice.page) && (await secretsIn(twice.page)).length === 0, 'and the time after that it is done');
    await twice.context.close();
  }
  if (part('photos')) {
    console.log(`\nPhotos the phone won't let go of (${lang})`);
    const refuse = 'window.realDelete = IDBObjectStore.prototype.delete; IDBObjectStore.prototype.delete = function (id) { if (window.keepPhotos) throw new Error("refused"); return window.realDelete.call(this, id); };';
    const { context, page } = await person(lang, { before: refuse });
    const photos = () => page.evaluate(async () => { const names = await indexedDB.databases(); const db = await new Promise((done) => { const open = indexedDB.open(names[0].name); open.onsuccess = () => done(open.result); }); const n = await new Promise((done) => { const all = db.transaction('photos').objectStore('photos').count(); all.onsuccess = () => done(all.result); }); db.close(); return n; });
    await page.evaluate(async () => { const names = await indexedDB.databases(); const db = await new Promise((done) => { const open = indexedDB.open(names[0].name); open.onsuccess = () => done(open.result); }); await new Promise((done) => { const tx = db.transaction('photos', 'readwrite'); tx.objectStore('photos').put({ id: 'one', blob: new Blob(['made up'], { type: 'image/png' }), when: 1 }); tx.oncomplete = done; }); db.close(); window.keepPhotos = true; });
    await erase(page);
    check(await isLeft(page) && (await photos()) === 1 && (await page.evaluate(() => window.saidDeleted)) === 0, 'a photo still there means it is not deleted yet');
    await page.evaluate(() => { window.keepPhotos = false; });
    await page.click('.app-erase-again');
    check(await isDone(page) && (await photos()) === 0, 'and it says so once the photo is gone');
    await context.close();

    // The phone's clock was wrong once. A time can't say which photos were there when the person said yes.
    console.log(`\nPhotos, and a clock that was wrong (${lang})`);
    const PNG = await readFile(new URL('../../assets/icon-180.png', import.meta.url));
    const HOUR = 3600000;
    const clock = 'const realNow = Date.now; Date.now = () => realNow() + (window.clockBy || 0);' + refuse;
    const setClock = (p, by) => p.evaluate((ms) => { window.clockBy = ms; }, by);
    const inStore = (p) => p.evaluate(async () => { const db = await new Promise((done) => { const open = indexedDB.open('tidelight-hope'); open.onsuccess = () => done(open.result); }); const all = await new Promise((done) => { const get = db.transaction('photos').objectStore('photos').getAll(); get.onsuccess = () => done(get.result); }); db.close(); return all.map((one) => one.id); });
    const add = async (p) => { const had = await inStore(p); await p.setInputFiles('#app-hope-photo', { name: 'photo.png', mimeType: 'image/png', buffer: PNG }); for (let i = 0; i < 60; i += 1) { const fresh = (await inStore(p)).filter((id) => !had.includes(id)); if (fresh.length) return fresh[0]; await p.waitForTimeout(50); } return null; };
    for (const [what, adding, deleting] of [['right', 0, 0], ['a day ahead when the photo was added', 24 * HOUR, 0], ['an hour behind when it was deleted', 0, -HOUR]]) {
      const one = await person(lang, { before: clock });
      await setClock(one.page, adding);
      const added = await add(one.page);
      await setClock(one.page, deleting);
      await erase(one.page);
      check(Boolean(added) && (await isDone(one.page)) && (await inStore(one.page)).length === 0, 'the clock was ' + what + ': the photo is gone when the page says so');
      await one.again();
      check((await inStore(one.page)).length === 0 && (await one.page.locator('.app-hope-photo img').count()) === 0, 'and it is not there when the app is opened again');
      await one.context.close();
    }
    // Something added while a deletion isn't finished is new, whatever the clock says. Then the same, with the app closed in between.
    for (const closed of [false, true]) {
      const one = await person(lang, { before: clock });
      const old = await add(one.page);
      await one.page.evaluate(() => { window.keepPhotos = true; });
      await erase(one.page);
      await isLeft(one.page);
      await setClock(one.page, -2 * HOUR);
      const fresh = await add(one.page);
      if (closed) { await one.again(); await openPanel(one.page, 'ci-journey'); } else { await one.page.evaluate(() => { window.keepPhotos = false; }); await openPanel(one.page, 'ci-journey'); await press(one.page, '.app-erase-again'); }
      check(Boolean(old && fresh) && (await isDone(one.page)) && (await inStore(one.page)).join() === fresh, 'a photo added since' + (closed ? ', before the app was closed,' : '') + ' stays, and the one from before is gone');
      await one.context.close();
    }
  }
  if (part('reminders')) {
    console.log(`\nReminders the phone won't cancel (${lang})`);
    const { context, page } = await person(lang, { before: 'window.__tidelight = { permission: "granted", reminderPhone: { delayMs: 5, set: [{ id: 298 }, { id: 297 }], refuses: false } };' });
    await page.evaluate(() => { window.__tidelight.reminderPhone.set = [{ id: 298, title: 'x', body: 'y' }]; window.__tidelight.reminderPhone.refuses = true; });
    await erase(page);
    check(await isLeft(page) && (await page.evaluate(() => window.saidDeleted)) === 0, 'a reminder still set means it is not finished');
    await page.evaluate(() => { window.__tidelight.reminderPhone.refuses = false; });
    await page.click('.app-erase-again');
    check(await isDone(page) && (await page.evaluate(() => window.__tidelight.reminderPhone.set.length)) === 0, 'and it says so once it is cancelled');
    await context.close();
  }
  if (part('calm')) {
    console.log(`\nCalm afterward, and nothing that tells which day it was (${lang})`);
    const after = [];
    for (const mood of [1, 4]) {
      const { context, page, again } = await person(lang, { mood });
      await erase(page);
      await isDone(page);
      await again();
      const greeting = await page.evaluate(() => document.querySelector('.tl-greeting').textContent.trim());
      after.push({ kept: (await kept(page))['tidelight.onboarding'], settings: (await kept(page))['tidelight.settings'], greeting, party: await page.isVisible('#tl-setup-done') });
      if (mood === 1) {
        await page.evaluate((yesterday) => { const o = JSON.parse(localStorage.getItem('tidelight.onboarding')); o.calmDay = yesterday; localStorage.setItem('tidelight.onboarding', JSON.stringify(o)); }, day(1));
        await again();
        await page.waitForFunction(() => !JSON.parse(localStorage.getItem('tidelight.onboarding')).calmDay, null, { timeout: 3000 }).catch(() => {});
        check(!JSON.parse((await kept(page))['tidelight.onboarding']).calmDay, 'the note that keeps the day calm goes the next day');
      }
      await context.close();
    }
    check(after[0].kept === after[1].kept && after[0].settings === after[1].settings, 'what stays on the phone is the same after a very low day and a good one');
    check(after[0].greeting === after[1].greeting && !after[0].party && !after[1].party, 'so is Home, with nothing celebrated: ' + after[0].greeting);
    const { context, page } = await person(lang, { mood: 1 });
    check(JSON.parse((await kept(page))['tidelight.onboarding']).quietDay === day(), 'with nothing deleted, a very low day stays quiet as before');
    await context.close();
  }
  if (part('ages')) {
    console.log(`\nEvery age group (${lang})`);
    for (const group of ['teen', 'young', 'adult', 'older']) {
      const { context, page } = await person(lang, { group });
      await phoneIs(page, { fail: true });
      await erase(page);
      const honest = await isLeft(page) && (await page.evaluate(() => window.saidDeleted)) === 0;
      await phoneIs(page, null);
      await page.click('.app-erase-again');
      check(honest && await isDone(page) && (await secretsIn(page)).length === 0 && (await kept(page))['tidelight.agegroup.v1'] === group, `${group}: refused, then deleted, and the age group stays`);
      await context.close();
    }
  }
  if (part('large')) {
    console.log(`\nLarge text (${lang})`);
    const axe = await readFile(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');
    for (const [width, height, text] of [[320, 568, 100], [320, 568, 200], [320, 568, 310], [390, 844, 200], [390, 844, 310]]) {
      const { context, page } = await person(lang, { size: { width, height } });
      await page.evaluate((size) => { document.documentElement.style.fontSize = size + '%'; window.dispatchEvent(new Event('resize')); }, text);
      await phoneIs(page, { fail: true });
      await erase(page);
      await isLeft(page);
      const seen = await page.evaluate(() => { const r = document.querySelector('.app-erase-left').getBoundingClientRect(); const top = document.querySelector('.crisis-bar').getBoundingClientRect().bottom; const low = document.querySelector('#tl-tabbar').getBoundingClientRect().top; const at = document.elementFromPoint(innerWidth / 2, Math.max(r.top, top) + 12); return { starts: r.top >= top - 1 && r.top < low - 20, onTop: Boolean(at && at.closest('.ci-erase')), note: !document.getElementById('tl-save-note').hidden }; });
      check(seen.starts && seen.onTop && !seen.note, `${width} by ${height} at ${text}%: the answer is in sight, with nothing over it`);
      const fit = await page.evaluate(() => { const inside = (el) => { const r = el.getBoundingClientRect(); return r.left >= -1 && r.right <= innerWidth + 1 && el.scrollWidth <= el.clientWidth + 1; }; const button = document.querySelector('.app-erase-again'); return { words: inside(document.querySelector('.app-erase-left')), button: inside(button), tall: button.getBoundingClientRect().height, sideways: (() => { window.scrollTo({ left: 200, top: scrollY, behavior: 'instant' }); const moved = scrollX; window.scrollTo({ left: 0, top: scrollY, behavior: 'instant' }); return moved > 1; })() }; });
      check(fit.words && fit.button && fit.tall >= 44 && !fit.sideways, `${width} by ${height} at ${text}%: the words and the button fit (${Math.round(fit.tall)} points tall)${fit.words && fit.button ? '' : ' ' + JSON.stringify(fit)}`);
      if (process.env.SHOT) { await page.screenshot({ path: `${process.env.SHOT}/erase-${lang}-${width}-${text}.png` }); }
      if (text === 100) {
        await page.evaluate(axe);
        const found = await page.evaluate(async () => (await window.axe.run('.ci-erase')).violations.filter((v) => ['serious', 'critical'].includes(v.impact)).map((v) => v.id));
        check(!found.length, 'no serious accessibility finding: ' + found.join());
      }
      await context.close();
    }
  }
}
await browser.close();
close();
console.log(`\n${tally.passes} passed, ${tally.failures} failed. ${LAST}`);
process.exit(tally.failures ? 1 : 0);
