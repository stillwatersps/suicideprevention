// Saves that overlap: an older, slower save never undoes a newer one, and what was removed or deleted
// stays gone, after the app is closed and opened again.
//   node test/order-test.mjs      (after a build; part of `npm test`). `node test/order-test.mjs remove,erase` runs only those parts.
// Desktop Chromium, muted, with a stand-in for a slow or failing phone (window.__tidelight.storage). Not a phone.
import { execFile } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { counter, SEEDED, readStored } from './helpers.mjs';
import { openBrowser } from './quiet.mjs';

const www = fileURLToPath(new URL('../www/', import.meta.url));
const BASE = 'http://tidelight.test/';
const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2', '.vcf': 'text/vcard' };
const PATHS = { en: 'check-in/', es: 'es/registro-diario/' };
const PARTS = ['remove', 'second', 'erase', 'refused', 'rapid', 'close', 'others', 'restore'];
const LAST = 'Desktop Chromium only, with a stand-in for a slow or failing phone; not a phone. No call, text, or chat was started.';
const only = (process.argv[2] || '').split(',').filter(Boolean);
// Most of the time here is spent waiting for a pretend slow phone, so with no part named they run side by side.
if (!only.length) {
  const one = (name) => new Promise((done) => execFile(process.execPath, [fileURLToPath(import.meta.url), name], { maxBuffer: 1 << 24 }, (error, out, err) => done({ name, out: out + err, code: error ? 1 : 0 })));
  const queue = PARTS.slice();
  const results = [];
  await Promise.all(Array.from({ length: 4 }, async () => { while (queue.length) results.push(await one(queue.shift())); }));
  const sum = (word) => results.reduce((n, r) => n + Number((r.out.match(new RegExp('(\\d+) ' + word)) || [0, 0])[1]), 0);
  results.sort((x, y) => PARTS.indexOf(x.name) - PARTS.indexOf(y.name)).forEach((r) => console.log(r.out.replace(/\n\d+ passed, .*\n?$/, '')));
  // A part that stopped early counts as a failure even if it had not failed a check yet.
  const stopped = results.filter((r) => r.code && !/\d+ passed, [1-9]/.test(r.out)).length;
  console.log(`\n${sum('passed')} passed, ${sum('failed') + stopped} failed. ${LAST}`);
  process.exit(results.some((r) => r.code) ? 1 : 0);
}
const part = (name) => only.includes(name);
const { check, tally } = counter();
const browser = await openBrowser();

async function open(lang) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  const errors = [];
  await context.route('**/*', async (route) => {
    const url = new URL(route.request().url());
    if (url.origin + '/' !== BASE) return route.abort();
    let file = decodeURIComponent(url.pathname);
    if (file.endsWith('/')) file += 'index.html';
    try { return route.fulfill({ status: 200, contentType: TYPES[extname(file)] || 'application/octet-stream', body: await readFile(join(www, normalize(file))) }); } catch (e) { return route.fulfill({ status: 404, body: '' }); }
  });
  await context.addInitScript(() => { window.__tidelight = { clockRate: 1 }; });
  await context.addInitScript(SEEDED);
  const page = await context.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(BASE + PATHS[lang]);
  await page.waitForSelector('html.app-ready');
  return { context, page, errors };
}
const pretend = (page, storage) => page.evaluate((s) => { window.__tidelight.storage = s; }, storage);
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
const toList = async (page) => { await press(page, '#tl-tabbar [data-tl-tab-btn="checkin"]'); if (!(await showing(page, '#tl-checkin'))) await press(page, '#tl-tabbar [data-tl-tab-btn="checkin"]'); };
const listed = (page) => page.evaluate(() => Array.from(document.querySelectorAll('#tl-today-list > li')).map((li) => (li.textContent.match(/made-up [a-z]+/) || ['?'])[0]).join(', '));
const notes = async (page) => ((await readStored(page, 'tidelight.log.v1')) || []).map((item) => item.note).join(', ');
const reopen = async (page) => { await page.reload(); await page.waitForSelector('html.app-ready'); await page.waitForTimeout(300); await toList(page); };
const SLOW = 3500;

for (const lang of part('remove') ? ['en', 'es'] : []) {
  console.log(`\n${lang}: a check-in removed while it is still being saved`);
  const { context, page, errors } = await open(lang);
  await pretend(page, { delayMs: SLOW });
  await checkIn(page, 1, 'made-up one');
  check(await showing(page, '#tl-flow-support'), 'support is on screen at once, before anything is saved');
  await pretend(page, null);
  await toList(page);
  check((await listed(page)) === 'made-up one', `it is in today's list (${await listed(page)})`);
  await press(page, '#tl-today-list button');
  await page.waitForTimeout(100);
  await press(page, '#tl-today-list .tl-btn-danger, #tl-today-list [data-confirm]');
  await page.waitForTimeout(100);
  check((await listed(page)) === '', `Remove takes it out of the list (${(await listed(page)) || 'empty'})`);
  await page.waitForTimeout(SLOW * 2 + 1000);
  check((await notes(page)) === '', `it is not on the phone once the slow save is over (${(await notes(page)) || 'nothing'})`);
  await reopen(page);
  check((await listed(page)) === '', `and it doesn't come back when the app is opened again (${(await listed(page)) || 'empty'})`);
  check(errors.length === 0, 'no script errors' + (errors.length ? ': ' + errors[0] : ''));
  await context.close();
}

for (const lang of part('second') ? ['en', 'es'] : []) {
  console.log(`\n${lang}: a second check-in, saved quickly, while the first is still being saved`);
  const { context, page, errors } = await open(lang);
  await pretend(page, { delayMs: SLOW });
  await checkIn(page, 4, 'made-up one');
  await pretend(page, null);
  await checkIn(page, 5, 'made-up two');
  await toList(page);
  check((await listed(page)) === 'made-up one, made-up two', `both are listed (${await listed(page)})`);
  await page.waitForTimeout(SLOW * 2 + 1000);
  check((await notes(page)) === 'made-up one, made-up two', `both are on the phone once the slow save is over (${(await notes(page)) || 'nothing'})`);
  await reopen(page);
  check((await listed(page)) === 'made-up one, made-up two', `and both are there when the app is opened again (${(await listed(page)) || 'empty'})`);
  check(errors.length === 0, 'no script errors' + (errors.length ? ': ' + errors[0] : ''));
  await context.close();
}

// Everything the app keeps, as it is on the phone, for finding words that should be gone.
const kept = (page) => page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('tidelight.')).map((k) => k + '=' + localStorage.getItem(k)).join('\n'));
const eraseAll = async (page) => { await press(page, '.ci-erase-start'); await page.evaluate(() => document.querySelector('.ci-erase-yes').click()); };
const FILLED = { 'tidelight.plan.v1': { signs: ['made-up sign'] }, 'tidelight.letter.v1': { text: 'made-up letter' }, 'tidelight.profile': { name: 'made-up name' }, 'tidelight.hope.v1': [{ id: 'a', kind: 'other', text: 'made-up hope', when: 1 }], 'tidelight.circle.v1': { people: [{ name: 'made-up friend', phone: '555-0100' }], log: [] } };
const fill = async (page) => { await page.evaluate((all) => { Object.entries(all).forEach(([k, v]) => localStorage.setItem(k, JSON.stringify(v))); }, FILLED); await page.reload(); await page.waitForSelector('html.app-ready'); await page.waitForTimeout(200); };

for (const lang of part('erase') ? ['en', 'es'] : []) {
  for (const [how, during, after] of [['slow', { delayMs: SLOW }, null], ['failing, then working again', { fail: true }, null]]) {
    console.log(`\n${lang}: Delete everything while a check-in is still being saved, on a phone that is ${how}`);
    const { context, page, errors } = await open(lang);
    await fill(page);
    check((await kept(page)).includes('made-up letter'), 'there is a plan, a letter, a name, a Hope box and a circle to delete');
    await pretend(page, { delayMs: SLOW });
    await checkIn(page, 1, 'made-up one');
    await pretend(page, during);
    await eraseAll(page);
    await toList(page);
    check((await listed(page)) === '', 'nothing is listed, at once');
    await page.waitForTimeout(150);
    await pretend(page, after);
    await page.waitForTimeout(SLOW * 2 + 800);
    const left = (await kept(page)).match(/made-up [a-z]+/g) || [];
    check(left.length === 0, `nothing written is left on the phone (${left.join(', ') || 'nothing'})`);
    await reopen(page);
    check((await listed(page)) === '' && !(await kept(page)).includes('made-up'), 'and nothing comes back when the app is opened again');
    check(errors.length === 0, 'no script errors' + (errors.length ? ': ' + errors[0] : ''));
    await context.close();
  }
}

for (const lang of part('refused') ? ['en', 'es'] : []) {
  console.log(`\n${lang}: a phone that refuses to save for a while`);
  const { context, page, errors } = await open(lang);
  await pretend(page, { fail: true });
  await checkIn(page, 2, 'made-up one');
  check(await showing(page, '#tl-flow-support'), 'support is on screen at once');
  await page.waitForTimeout(150);
  check(await showing(page, '#tl-save-note'), 'the person is told the phone can\'t save');
  await press(page, '#tl-save-note-ok');
  await checkIn(page, 3, 'made-up two');
  await toList(page);
  await press(page, '#tl-today-list button');
  await page.waitForTimeout(150);
  check((await listed(page)) === 'made-up two', `the first is removed from the list (${await listed(page)})`);
  check(!(await showing(page, '#tl-today-removed')), '"Removed" is not said while the phone still refuses');
  await pretend(page, null);
  await page.waitForTimeout(2600);
  check((await notes(page)) === 'made-up two', `once the phone saves again, it is tried again by itself (${(await notes(page)) || 'nothing'})`);
  await reopen(page);
  check((await listed(page)) === 'made-up two', `and only that one is there when the app is opened again (${(await listed(page)) || 'empty'})`);
  check(errors.length === 0, 'no script errors' + (errors.length ? ': ' + errors[0] : ''));
  await context.close();
}

for (const lang of part('rapid') ? ['en', 'es'] : []) {
  console.log(`\n${lang}: five check-ins one after another, with the phone slow, quick and refusing in turn, moving between tabs`);
  const { context, page, errors } = await open(lang);
  const turns = [{ delayMs: 1500 }, null, { delayMs: 700 }, { fail: true }, { delayMs: 100 }];
  const words = ['one', 'two', 'three', 'four', 'five'];
  for (let i = 0; i < 5; i += 1) {
    await pretend(page, turns[i]);
    await checkIn(page, 3 + (i % 3), 'made-up ' + words[i]);
    await press(page, `#tl-tabbar [data-tl-tab-btn="${['home', 'meditate', 'location', 'friends', 'home'][i]}"]`);
  }
  await pretend(page, null);
  await toList(page);
  const all = words.map((w) => 'made-up ' + w).join(', ');
  check((await listed(page)) === all, `all five are listed (${await listed(page)})`);
  await page.waitForTimeout(4000);
  check((await notes(page)) === all, `all five are on the phone, in order (${await notes(page)})`);
  const days = Object.values((await readStored(page, 'tidelight.days')) || {});
  check(days.length === 1 && days[0].checkInsCompleted === 5, `the day counts five (${days.map((d) => d.checkInsCompleted).join()})`);
  await reopen(page);
  check((await listed(page)) === all, 'and all five are there when the app is opened again');
  check(errors.length === 0, 'no script errors' + (errors.length ? ': ' + errors[0] : ''));
  await context.close();
}

for (const lang of part('close') ? ['en', 'es'] : []) {
  console.log(`\n${lang}: the app closed while something is still being saved`);
  const { context, page, errors } = await open(lang);
  await checkIn(page, 4, 'made-up one');
  await checkIn(page, 4, 'made-up two');
  await page.waitForTimeout(200);
  await pretend(page, { delayMs: SLOW });
  await checkIn(page, 4, 'made-up three');
  await reopen(page);
  check(['made-up one, made-up two', 'made-up one, made-up two, made-up three'].includes(await listed(page)), `closed at once: what was already kept is whole (${await listed(page)})`);
  // The phone is slow with one save when a removal follows, and the app leaves the screen: the removal is handed over then.
  await pretend(page, { delayMs: 1500 });
  await checkIn(page, 4, 'made-up four');
  await pretend(page, null);
  await toList(page);
  await press(page, '#tl-today-list button');
  await page.evaluate(() => { Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
  await page.waitForTimeout(150);
  check(!(await notes(page)).includes('made-up one'), `leaving the app: the removal does not wait for the slow save (${await notes(page)})`);
  await page.waitForTimeout(1800);
  check(!(await notes(page)).includes('made-up one') && (await notes(page)).includes('made-up four'), `and the slow save does not undo it (${await notes(page)})`);
  check(errors.length === 0, 'no script errors' + (errors.length ? ': ' + errors[0] : ''));
  await context.close();
}

for (const lang of part('others') ? ['en', 'es'] : []) {
  console.log(`\n${lang}: the other lists on a slow phone: the plan, my next appointment, the Hope box`);
  const { context, page, errors } = await open(lang);
  await page.evaluate(() => {
    localStorage.setItem('tidelight.plan.v1', JSON.stringify({ signs: ['a', 'b', 'c'].map((x) => 'made-up sign ' + x) }));
    localStorage.setItem('tidelight.visit.v1', JSON.stringify({ notes: ['made-up note a', 'made-up note b', 'made-up note c'], at: '' }));
  });
  await page.reload(); await page.waitForSelector('html.app-ready');
  await pretend(page, { delayMs: 1500 });
  const rows = (selector) => page.evaluate((s) => Array.from(document.querySelectorAll(s)).map((n) => (n.textContent.match(/made-up (?:sign|note) [abc]/) || ['?'])[0].slice(-1)).join(''), selector);
  const removeFirst = (selector) => page.evaluate((s) => { document.querySelector(s).click(); }, selector);
  await removeFirst('#tl-plan [data-plan-remove="0"]');
  check((await rows('#tl-plan [data-plan-part="signs"] .tl-plan-list > li')) === 'bc', `one line of the plan goes at once, so a second tap can't take the next by mistake (${await rows('#tl-plan [data-plan-part="signs"] .tl-plan-list > li')} left)`);
  await removeFirst('#tl-visit [data-visit-remove="0"]');
  check((await rows('#tl-visit-notes > li')) === 'bc', `so does one line for my next appointment (${await rows('#tl-visit-notes > li')} left)`);
  await page.evaluate(() => { document.getElementById('app-hope-text').value = 'made-up hope'; const add = document.querySelector('.app-hope-add'); add.click(); add.click(); });
  await page.waitForTimeout(100);
  check((await page.evaluate(() => document.querySelectorAll('.app-hope-words > *').length)) === 1, 'adding to the Hope box, tapped twice, keeps one');
  await page.waitForTimeout(3300);
  const plan = await readStored(page, 'tidelight.plan.v1');
  check(plan.signs.length === 2 && (await readStored(page, 'tidelight.hope.v1')).length === 1 && (await readStored(page, 'tidelight.visit.v1')).notes.length === 2, 'and the phone has the same');
  check(errors.length === 0, 'no script errors' + (errors.length ? ': ' + errors[0] : ''));
  await context.close();
}

for (const lang of part('restore') ? ['en', 'es'] : []) {
  console.log(`\n${lang}: a backup put back while an older save is still under way, and one that fails part-way`);
  const { context, page, errors } = await open(lang);
  await fill(page);
  const file = await page.evaluate(() => { const data = {}; Object.keys(localStorage).filter((k) => k.startsWith('tidelight.') && k !== 'tidelight.schema').forEach((k) => { data[k] = localStorage.getItem(k); }); data['tidelight.letter.v1'] = JSON.stringify({ text: 'restored letter' }); return JSON.stringify({ kind: 'tidelight-backup', version: 1, schema: Number(localStorage.getItem('tidelight.schema')), made: new Date().toISOString(), data }); });
  const pick = async () => { await page.setInputFiles('#tl-set-restore-file', { name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(file) }); await page.waitForTimeout(200); return page.evaluate(() => !document.getElementById('tl-set-restore-ask').hidden); };
  check(await pick(), 'the file is read');
  await pretend(page, { fail: true });
  await page.evaluate(() => document.getElementById('tl-set-restore-yes').click());
  await page.waitForTimeout(200);
  await pretend(page, null);
  await page.waitForTimeout(2500);
  check((await kept(page)).includes('made-up letter') && !(await kept(page)).includes('restored letter'), 'a restore that fails leaves what was there before, whole');
  await pretend(page, { delayMs: 1200 });
  await checkIn(page, 4, 'made-up late');
  await pick();
  await page.evaluate(() => { window.__old = true; document.getElementById('tl-set-restore-yes').click(); });
  await page.waitForTimeout(400);
  await pretend(page, null);
  await page.waitForFunction(() => !window.__old, null, { timeout: 15000 });
  await page.waitForSelector('html.app-ready');
  await page.waitForTimeout(300);
  check((await kept(page)).includes('restored letter') && !(await kept(page)).includes('made-up late'), 'a restore that works is what the app opens with, and the older save does not lie over it');
  check(errors.length === 0, 'no script errors' + (errors.length ? ': ' + errors[0] : ''));
  await context.close();
}

await browser.close();
console.log(`\n${tally.passes} passed, ${tally.failures} failed. ${LAST}`);
process.exit(tally.failures ? 1 : 0);
