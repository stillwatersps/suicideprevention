// Things that arrive late: a reminder the phone was still setting, or a place it was still finding, when the
// person turned it off, removed it, or deleted everything. What the person did last must win.
//   node test/late-test.mjs      (after a build; part of `npm test`)
// Desktop Chromium with stand-ins for a slow phone. Not a phone. No call or text is started.
import { serve, counter, pagePath, SEEDED, openSettings, readStored } from './helpers.mjs';
import { root } from './app-screens.mjs';
import { openBrowser } from './quiet.mjs';

const { base, close } = await serve();
const { check, tally } = counter();
const browser = await openBrowser();
const SLOW = 250; // each step the phone takes, in milliseconds

async function phone(lang, seed = {}) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
  await context.route((url) => !url.href.startsWith(base), (route) => route.abort());
  await context.addInitScript((slow) => {
    window.__tidelight = { clockRate: 1, onSms: () => {}, notificationAuthorization: 'authorized', grantNotifications: true, locationAuthorization: 'whenInUse', position: { latitude: 40, longitude: -75 }, reminderPhone: { delayMs: slow, set: [] } };
  }, SLOW);
  await context.addInitScript(SEEDED);
  await context.addInitScript((s) => { try { if (!sessionStorage.getItem('seeded')) { Object.entries(s).forEach(([k, v]) => localStorage.setItem(k, JSON.stringify(v))); sessionStorage.setItem('seeded', '1'); } } catch (e) { /* first load */ } }, seed);
  const page = await context.newPage();
  await page.goto(base + pagePath(lang));
  await page.waitForSelector('html.app-ready');
  await page.waitForTimeout(SLOW * 4);
  return { context, page };
}
const held = (page) => page.evaluate(() => window.__tidelight.reminderPhone.set.map((n) => `${n.id} ${n.body}`));
const settle = (page) => page.waitForTimeout(SLOW * 14);
async function deleteEverything(page) {
  // At once, without walking there: on a slow phone the walk is quicker than the reminder.
  await page.evaluate(() => document.querySelector('.ci-erase-yes').click());
}
// A time a day from now, as the field writes it.
const tomorrow = () => { const d = new Date(Date.now() + 86400000); const two = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}T10:00`; };

const LANGS = process.argv[2] ? [process.argv[2]] : ['en', 'es'];
await Promise.all(LANGS.map(async (lang) => {
  const jobs = []; // side by side, each on a phone of its own
  jobs.push((async () => {
    const { context, page } = await phone(lang);
    await openSettings(page);
    await page.locator('#tl-set-reminders').scrollIntoViewIfNeeded();
    const flip = () => page.evaluate(() => document.getElementById('tl-set-reminders').click());
    await flip(); await flip();
    await settle(page);
    check(!(await page.isChecked('#tl-set-reminders')) && (await held(page)).length === 0, `${lang}: reminders turned on and straight off again: the phone holds none (${(await held(page)).length})`);
    await flip(); await flip(); await flip();
    await settle(page);
    check((await page.isChecked('#tl-set-reminders')) && (await held(page)).length > 0 && new Set(await held(page)).size === (await held(page)).length, `${lang}: on, off, on: the phone holds them, once each (${(await held(page)).length})`);
    await context.close();
  })());
  jobs.push((async () => {
    const { context, page } = await phone(lang, { 'tidelight.settings': { remindersOn: true } });
    await openSettings(page);
    await page.fill('#tl-set-rem-words', 'A made-up line of my own');
    await page.evaluate(() => document.getElementById('tl-set-rem-words-save').click());
    await deleteEverything(page);
    await settle(page);
    const left = await held(page);
    check(left.length > 0 && !left.some((line) => line.includes('made-up')), `${lang}: Delete everything while reminders were being set: they stay, and no longer in the person's own words`);
    await context.close();
  })());
  [
    ['a reminder to check in on someone', async (page) => { await root(page, 'friends'); await page.click('#tl-friends-follow'); }, '#tl-follow-when', '#tl-follow-set', '#tl-follow-remove', 'tidelight.follow.v1'],
    ['a reminder for an appointment', async (page) => { await root(page, 'checkin'); await page.click('#tl-checkin-visit'); }, '#tl-visit-when', '#tl-visit-set', '#tl-visit-remove', 'tidelight.visit.v1'],
  ].forEach(([name, open, when, set, remove, key]) => jobs.push((async () => {
    const { context, page } = await phone(lang);
    await open(page);
    await page.fill(when, tomorrow());
    await page.click(set);
    await deleteEverything(page);
    await settle(page);
    const kept = await readStored(page, key);
    check((await held(page)).length === 0 && !(kept && kept.at), `${lang}: ${name}, then Delete everything at once: none is left on the phone or in the app`);
    await open(page);
    await page.fill(when, tomorrow());
    await page.click(set);
    await settle(page);
    check((await held(page)).length === 1, `${lang}: ${name} is set`);
    await page.evaluate(([a, b]) => { document.querySelector(a).click(); document.querySelector(b).click(); }, [set, remove]);
    await settle(page);
    const after = await readStored(page, key);
    check((await held(page)).length === 0 && !(after && after.at), `${lang}: ${name}, set again and removed at once: gone from both`);
    await context.close();
  })()));
  jobs.push((async () => {
    // Places that are hard for me: a second tap on Remove, or on "Add people from My circle", before the phone answered.
    const three = ['Alex', 'Sam', 'Jo'].map((name, i) => ({ name, phone: `555010${i}` }));
    const { context, page } = await phone(lang, { 'tidelight.places.v1': { enabled: true, places: [], contacts: three, dwellMinutes: 20, countdownSeconds: 60, message: 'A made-up line', showPlaceOnLockScreen: false } });
    await root(page, 'location');
    await page.evaluate((ms) => { window.__tidelight.placesDelayMs = ms; }, SLOW * 2);
    const people = () => page.evaluate(() => Array.from(document.querySelectorAll('.app-people-list .app-person-name')).map((n) => n.textContent));
    await page.evaluate(() => { const first = document.querySelector('.app-people-list .app-person-remove'); first.click(); first.click(); });
    await settle(page);
    check((await people()).join() === 'Sam,Jo', `${lang}: places: Remove tapped twice on one person takes out that person only (${await people()})`);
    await context.close();
  })());
  jobs.push((async () => {
    const two = ['Alex', 'Sam'].map((name, i) => ({ name, phone: `555010${i}` }));
    const { context, page } = await phone(lang, { 'tidelight.circle.v1': { people: two }, 'tidelight.places.v1': { enabled: true, places: [], contacts: [], dwellMinutes: 20, countdownSeconds: 60, message: 'A made-up line', showPlaceOnLockScreen: false } });
    await root(page, 'location');
    await page.evaluate((ms) => { window.__tidelight.placesDelayMs = ms; }, SLOW * 2);
    await page.waitForSelector('.app-people-import:not(.ci-off)');
    await page.evaluate(() => { const b = document.querySelector('button.app-people-import, .app-people-import button'); b.click(); b.click(); });
    await settle(page);
    const names = await page.evaluate(() => Array.from(document.querySelectorAll('.app-people-list .app-person-name')).map((n) => n.textContent));
    check(names.join() === 'Alex,Sam', `${lang}: places: adding the people from My circle twice adds each once (${names})`);
    await context.close();
  })());
  jobs.push((async () => {
    // Not late, but left behind: the date of a day with a very low check-in is kept for that day only.
    const day = (back) => { const d = new Date(); d.setDate(d.getDate() - back); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
    for (const back of [0, 1]) {
      const { context, page } = await phone(lang, { 'tidelight.onboarding': { completed: true, setupCelebrated: false, quietDay: day(back) } });
      const kept = (await readStored(page, 'tidelight.onboarding')).quietDay;
      check(back ? !kept : kept === day(0), `${lang}: the date of a very low check-in ${back ? 'is gone the day after' : 'stays for the rest of that day'}`);
      await context.close();
    }
  })());
  jobs.push((async () => {
    const { context, page } = await phone(lang);
    await page.evaluate((ms) => { window.__tidelight.locationDelayMs = ms; }, SLOW * 6);
    await openSettings(page);
    await page.evaluate(() => document.getElementById('tl-set-home-save').click());
    await deleteEverything(page);
    await settle(page);
    check(!(await readStored(page, 'tidelight.home')), `${lang}: Delete everything while the phone was still finding the home spot: the place isn't saved afterward`);
    await context.close();
  })());
  await Promise.all(jobs);
}));
await browser.close();
close();
console.log(`\n${tally.passes} passed, ${tally.failures} failed. Desktop Chromium with stand-ins for a slow phone; not a phone. No call, text, or chat was started.`);
process.exit(tally.failures ? 1 : 0);
