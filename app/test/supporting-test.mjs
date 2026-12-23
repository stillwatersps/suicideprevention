// The trust circle on both sides, on the phone only (Option A, chosen by one founder on December 8, 2026):
// the person's "Let them know" note to someone in their circle, and "People I support" on a supporter's phone.
//   node test/supporting-test.mjs      (after a build; part of `npm test`)
// Desktop Chromium with stand-ins for the phone. Not a phone. Nothing is sent: the message link is caught by a
// stand-in, and no request leaves the app.
import { tab, serve, counter, pagePath, SEEDED, openPanel, readBack } from './helpers.mjs';
import { openBrowser } from './quiet.mjs';

const { base, close } = await serve();
const { check, tally } = counter();
const KEY = 'tidelight.supporting.v1';
const DOLLARS = "Ca$$h $& O$'Neil $`"; // a name can hold what a script's replace() gives a meaning of its own
const CIRCLE = { people: [{ name: 'Ana Example', phone: '555-010-0001' }, { name: DOLLARS, phone: '555-010-0002' }], log: [] };
const name = (lang) => (lang === 'es' ? 'Spanish' : 'English');
const stored = async (page) => JSON.parse((await readBack(page, KEY)) || 'null');

async function newPage(browser, lang) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const errors = []; const outside = [];
  await context.route((url) => !url.href.startsWith(base), (route) => { outside.push(route.request().url()); return route.abort(); });
  await context.addInitScript(() => { window.__sms = []; window.__tidelight = { clockRate: 1, calls: [], onSms: (link) => window.__sms.push(link), onShareFile: (o) => { window.__shared = o; return { completed: true }; } }; });
  await context.addInitScript(SEEDED);
  await context.addInitScript((circle) => { try { if (!localStorage.getItem('tidelight.circle.v1')) localStorage.setItem('tidelight.circle.v1', JSON.stringify(circle)); } catch (e) { /* first load */ } }, CIRCLE);
  const page = await context.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(base + pagePath(lang));
  await page.waitForSelector('html.app-ready.app-extras-ready');
  return { context, page, errors, outside };
}

const browser = await openBrowser();
for (const lang of ['en', 'es']) {
  console.log(`\nThe person's side: "Let them know", ${name(lang)}`);
  let { context, page, errors, outside } = await newPage(browser, lang);
  await tab(page, 'friends');
  await page.click('#app-circle .app-circle-invite');
  const sms = await page.evaluate(() => window.__sms.slice());
  const note = await page.evaluate(() => { const n = document.querySelector('.app-circle-invited'); return n && !n.hidden ? n.textContent : ''; });
  check(sms.length === 1 && /^sms:/.test(sms[0]) && sms[0].includes('5550100001'), `one tap opens Messages to that one person only (${(sms[0] || '').slice(0, 30)}…)`);
  check(/Tidelight/.test(decodeURIComponent(sms[0] || '')) && !/suicid|crisis|988/i.test(decodeURIComponent(sms[0] || '')), 'the note names the app and says nothing about suicide, crisis, or 988');
  check(/Ana Example/.test(note) && note.length > 20, 'the screen says Messages opened and nothing is sent until Send: "' + note + '"');
  await page.locator('#app-circle .app-circle-invite').nth(1).click();
  const line = await page.evaluate(() => { const n = document.querySelector('.app-circle-invited'); return { text: n.textContent, words: n.getAttribute('data-words') }; });
  check(line.text === line.words.split('{name}').join(DOLLARS), 'a name with dollar signs in it is shown as it is: "' + line.text + '"');
  await tab(page, 'home'); await tab(page, 'friends');
  check(await page.evaluate(() => { const n = document.querySelector('.app-circle-invited'); return n.hidden && !n.textContent; }), 'the line that says a name is gone when the tab is opened again');

  console.log(`\nThe supporter's side: "People I support", ${name(lang)}`);
  check(await page.isVisible('#tl-supporting-start') && !(await page.isVisible('#tl-supporting-on')), 'off until the person turns it on, with one button to start');
  check((await stored(page)) === null, 'and nothing is saved before then');
  await page.click('#tl-supporting-start');
  check(await page.isVisible('#tl-supporting-on') && (await page.evaluate(() => { const n = document.querySelector('#tl-supporting-see'); const r = n.getBoundingClientRect(); const bar = document.querySelector('.crisis-bar').getBoundingClientRect(); return document.activeElement === n && r.top >= bar.bottom - 1 && r.bottom <= innerHeight; })), 'turning it on shows the list and starts at what a supporter will and won\'t see, on screen and below the crisis strip');
  check(await page.isVisible('#tl-supporting-on a[href="tel:911"]') && await page.isVisible('#tl-supporting-on a[href="tel:988"]') && await page.isVisible('#tl-supporting-on a[href^="sms:988"]'), 'it says the supporter isn\'t on call, with 911, 988 by call, and 988 by text as links');
  await page.click('#tl-supporting-add');
  check(await page.isVisible('#tl-supporting-status') && (await stored(page)).people.length === 0, 'an empty name adds nobody, and says why');
  await page.fill('#tl-supporting-name', '<b>Jo</b> 🌊'); await page.press('#tl-supporting-name', 'Enter');
  await page.fill('#tl-supporting-name', 'Sam'); await page.click('#tl-supporting-add');
  let kept = await stored(page);
  check(kept.on === true && kept.people.map((p) => p.name).join('|') === '<b>Jo</b> 🌊|Sam', 'two people are saved, by name, exactly as typed');
  check((await page.evaluate(() => document.querySelectorAll('#tl-supporting-list b').length)) === 0, 'and a name is shown as text, never as markup');
  const field = page.locator('#tl-supporting-list .tl-supporting-person').nth(1).locator('textarea');
  await field.fill('Walks, not phone calls. Text first.');
  await page.locator('#tl-supporting-list .tl-supporting-person').nth(1).locator('.tl-supporting-save').click();
  const labelled = await page.evaluate(() => { const f = document.querySelectorAll('#tl-supporting-list textarea')[1]; return f.labels.length === 1 && /Sam/.test(f.labels[0].textContent); });
  check(labelled, 'each "what helps" field is labelled with that person\'s name');
  await page.reload(); await page.waitForSelector('html.app-ready.app-extras-ready'); await tab(page, 'friends');
  const after = await page.evaluate(() => Array.from(document.querySelectorAll('#tl-supporting-list .tl-supporting-person')).map((li) => [li.querySelector('.tl-supporting-who').textContent, li.querySelector('textarea').value]));
  check(JSON.stringify(after) === JSON.stringify([['<b>Jo</b> 🌊', ''], ['Sam', 'Walks, not phone calls. Text first.']]), 'after the app is closed and opened, the list and the notes are still there');
  await page.locator('#tl-supporting-list .tl-supporting-person').first().locator('.tl-supporting-remove').click();
  kept = await stored(page);
  check(kept.people.length === 1 && kept.people[0].name === 'Sam', 'Remove takes one person off, and only that one');
  for (let i = 0; i < 12; i += 1) { await page.fill('#tl-supporting-name', 'Person ' + i); await page.click('#tl-supporting-add', { timeout: 1000 }).catch(() => {}); }
  check((await stored(page)).people.length === 10 && await page.isDisabled('#tl-supporting-add'), 'the list stops at 10 people');
  // A backup holds the list; Delete everything clears it.
  await tab(page, 'home'); await page.click('#tl-home [data-tl-push="settings"]'); await page.click('#tl-set-backup-make'); await page.waitForTimeout(500);
  const backup = await page.evaluate(() => { const f = window.__shared; return f ? (f.text || f.data || JSON.stringify(f)) : ''; });
  check(backup.includes('tidelight.supporting.v1') && backup.includes('Walks, not phone calls'), 'a backup file includes the list');
  await page.click('#tl-supporting-stop').catch(async () => { await tab(page, 'friends'); await page.click('#tl-supporting-stop'); });
  await page.click('#tl-supporting-stop-no');
  check((await stored(page)).people.length === 10, '"Keep the list" keeps it');
  await page.click('#tl-supporting-stop'); await page.click('#tl-supporting-stop-yes');
  kept = await stored(page);
  check(kept.on === false && kept.people.length === 0 && await page.isVisible('#tl-supporting-start'), '"Remove the list" empties it on this phone and turns it off');
  await page.click('#tl-supporting-start'); await page.fill('#tl-supporting-name', 'Again'); await page.click('#tl-supporting-add');
  await openPanel(page, 'ci-journey'); await page.click('.ci-erase-start'); await page.click('.ci-erase-yes'); await page.waitForTimeout(600);
  check((await stored(page)) === null || (await stored(page)).people.length === 0, 'Delete everything clears the list too');
  check(errors.length === 0, 'no script errors' + (errors.length ? ': ' + errors.join(' | ') : ''));
  check(outside.length === 0, 'nothing was requested from outside the app, and nothing was sent');
  await context.close();
}
await browser.close();
close();
console.log(`\n${tally.passes} passed, ${tally.failures} failed. Desktop Chromium with stand-ins for the phone; nothing was sent. Not a phone.`);
process.exit(tally.failures ? 1 : 0);
