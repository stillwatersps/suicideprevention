// While someone is typing: a hard-place alert that arrives is in sight once the keyboard has gone, and words typed but not
// saved yet stay when another button on the same screen is used. And after Delete everything, nothing left on the phone
// tells which of the two doors was chosen. Found by the sixth attack on our own app, December 23, 2026.
//   node test/typing-test.mjs      (after a build; part of `npm test`)
// Desktop Chromium, muted, with a pretend iPhone where one is needed. Not a phone. No call, text or chat is ever started.
import { counter, serve, pagePath, openPanel, tab } from './helpers.mjs';
import { SCREENS } from './app-screens.mjs';
import { openBrowser } from './quiet.mjs';
import { pretendIphone } from './pretend-iphone.mjs';

const { check, tally } = counter();
const { base, close } = await serve();
const browser = await openBrowser();
const errors = [];
const PLACE = 'Made-up Quay';
const DUE = { placeId: 'quay', placeName: PLACE, since: 1000, minutes: 10 };
const SET_UP = { 'tidelight.agegroup.v1': 'adult', 'tidelight.onboarding': '{"completed":true,"setupCelebrated":true}' };
const PLACES = JSON.stringify({ enabled: true, places: [{ id: 'quay', name: PLACE, latitude: 40, longitude: -100, radius: 150 }], contacts: [{ name: 'Made-up Sam', phone: '555-0100' }], dwellMinutes: 10, message: 'Made-up message' });
const day = (ago) => { const d = new Date(); d.setDate(d.getDate() - ago); return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-'); };
const go = (page, id) => SCREENS.find((screen) => screen.id === id).go(page);

async function open(lang, { saved = {}, size = [390, 844], iphone = false } = {}) {
  const context = await browser.newContext({ viewport: { width: size[0], height: size[1] }, reducedMotion: 'reduce', serviceWorkers: 'block' });
  await context.route((url) => !url.href.startsWith(base), (route) => route.abort());
  const all = { ...SET_UP, 'tidelight.language': lang, ...saved };
  if (iphone) await pretendIphone(context, all, {});
  else {
    await context.addInitScript((kept) => {
      window.__tidelight = { clockRate: 1 };
      if (sessionStorage.getItem('made-up.seeded')) return;
      sessionStorage.setItem('made-up.seeded', '1');
      Object.keys(kept).forEach((key) => localStorage.setItem(key, kept[key]));
    }, all);
  }
  const page = await context.newPage();
  page.setDefaultTimeout(6000);
  page.on('pageerror', (error) => errors.push(String(error)));
  await page.goto(base + pagePath(lang));
  await page.waitForSelector('html.app-ready');
  return { context, page };
}

console.log('A hard-place alert that arrives while someone is typing, with the phone on its side');
for (const lang of ['en', 'es']) {
  for (const [width, height, room, text] of [[874, 402, 142, '17px'], [874, 402, 142, '33px'], [667, 375, 118, '28px']]) {
    const { context, page } = await open(lang, { size: [width, height], iphone: true, saved: { 'tidelight.places.v1': PLACES } });
    await page.evaluate((size) => { document.documentElement.style.setProperty('font-size', size, 'important'); document.documentElement.style.overflowAnchor = 'none'; document.body.style.overflowAnchor = 'none'; }, text);
    await page.evaluate(() => document.querySelector('[data-tl-push="letter"]').click());
    await page.locator('#tl-letter-text').focus();
    await page.setViewportSize({ width, height: room });
    await page.evaluate(() => window.dispatchEvent(new CustomEvent('tidelight-keyboard', { detail: true })));
    await page.waitForTimeout(150);
    await page.evaluate((due) => { window.phone.due = due; window.phone.tell('placeAlert', due); }, DUE);
    await page.waitForTimeout(80);
    await page.setViewportSize({ width, height });
    await page.evaluate(() => window.dispatchEvent(new CustomEvent('tidelight-keyboard', { detail: false })));
    await page.waitForTimeout(300);
    const seen = await page.evaluate(() => {
      const box = (s) => document.querySelector(s).getBoundingClientRect();
      return { sight: Math.round(Math.min(box('#app-place-alert').bottom, box('#tl-tabbar').top) - Math.max(box('#app-place-alert').top, box('.crisis-bar').bottom)), on: document.activeElement.id };
    });
    check(seen.sight > 60 && seen.on === 'app-place-alert', `${lang}, ${width} by ${height}, text ${text}: the alert is in sight once the keyboard has gone (${seen.sight} points, focus on ${seen.on})`);
    // Someone who then scrolls away isn't pulled back.
    if (text === '17px') {
      await page.waitForTimeout(1600);
      await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
      await page.setViewportSize({ width, height: height - 20 });
      await page.waitForTimeout(200);
      check(await page.evaluate(() => window.scrollY) < 40, `${lang}: and someone who scrolls away later isn't pulled back to it`);
    }
    await context.close();
  }
}

console.log('\nWords typed and not saved yet, when another button on the same screen is used');
for (const lang of ['en', 'es']) {
  {
    const { context, page } = await open(lang);
    await tab(page, 'friends');
    await page.click('#tl-supporting-start');
    const add = async (name) => { await page.fill('#tl-supporting-name', name); await page.click('#tl-supporting-add'); await page.waitForTimeout(120); };
    const helps = () => page.$$eval('.tl-supporting-helps', (fields) => fields.map((field) => field.value));
    await add('Ana');
    await page.fill('.tl-supporting-helps', 'made-up: a walk');
    await add('Ben');
    check((await helps()).join('|') === 'made-up: a walk|', `${lang}: People I support: adding someone keeps what was being typed for another`);
    await page.locator('.tl-supporting-remove').nth(1).click();
    await page.waitForTimeout(120);
    check((await helps()).join('|') === 'made-up: a walk', `${lang}: and so does removing someone`);
    await page.reload();
    await page.waitForSelector('html.app-ready');
    check((await helps()).join('|') === '', `${lang}: it was never saved without a tap on Save`);
    await context.close();
  }
  {
    const { context, page } = await open(lang, { saved: { 'tidelight.good.v1': JSON.stringify({ days: [{ day: day(1), things: ['yesterday, made up'] }] }) } });
    await go(page, 'good');
    const fields = page.locator('[data-good-thing]');
    await fields.nth(0).fill('a made-up good thing');
    await page.click('[data-good-remove]');
    await page.waitForTimeout(150);
    check(await fields.nth(0).inputValue() === 'a made-up good thing' && !(await page.locator('[data-good-remove]').count()), `${lang}: Three good things: removing an earlier day keeps what is being typed for today`);
    await context.close();
  }
  {
    const { context, page } = await open(lang);
    await go(page, 'visit');
    const at = day(-3) + 'T10:00';
    await page.fill('#tl-visit-when', at);
    await page.fill('#tl-visit-new', 'made-up question');
    await page.click('#tl-visit-add');
    await page.waitForTimeout(150);
    const kept = await page.inputValue('#tl-visit-when');
    await page.click('[data-visit-remove]');
    await page.waitForTimeout(150);
    check(kept === at && await page.inputValue('#tl-visit-when') === at, `${lang}: For my next appointment: a time chosen and not set yet stays while notes are added and removed`);
    await context.close();
  }
}

console.log('\nThree good things left open past midnight, and a person whose name in a backup file is a word of the language the app is written in');
{
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce', serviceWorkers: 'block' });
  await context.route((url) => !url.href.startsWith(base), (route) => route.abort());
  await context.addInitScript((kept) => { window.__tidelight = { clockRate: 1 }; if (!localStorage.length) Object.keys(kept).forEach((key) => localStorage.setItem(key, kept[key])); },
    { ...SET_UP, 'tidelight.good.v1': JSON.stringify({ days: [{ day: '2026-12-20', things: ['made up, the 20th'] }] }), 'tidelight.supporting.v1': JSON.stringify({ on: true, people: [{ id: 'toString', name: 'Ana', helps: 'a made-up walk' }] }) });
  const page = await context.newPage();
  page.setDefaultTimeout(6000);
  page.on('pageerror', (error) => errors.push(String(error)));
  await page.clock.install({ time: new Date(2026, 11, 22, 21, 0) });
  await page.goto(base + pagePath('en'));
  await page.waitForSelector('html.app-ready');
  await go(page, 'good');
  const first = page.locator('[data-good-thing]').first();
  await first.fill('made up, the 22nd');
  await page.click('#tl-good-save');
  await page.clock.runFor(11 * 3600 * 1000);
  await page.locator('[data-good-remove]').first().click();
  await page.clock.runFor(500);
  check(await first.inputValue() === '', 'after midnight, yesterday\'s words don\'t stay in today\'s fields once an earlier day is removed');
  await tab(page, 'friends');
  await page.clock.runFor(300);
  check(await page.inputValue('.tl-supporting-helps') === 'a made-up walk', 'what helps someone shows as it was written, whatever the name it is kept under');
  await context.close();
}

console.log('\nAfter Delete everything, nothing on the phone tells which door was chosen');
for (const lang of ['en', 'es']) {
  const left = {};
  for (const door of ['now', 'learn']) {
    const { context, page } = await open(lang);
    await page.evaluate((value) => document.querySelector(`#tl-home-doors [data-value="${value}"]`).click(), door);
    await page.waitForFunction((value) => (localStorage.getItem('tidelight.profile') || '').includes(value), door);
    await page.waitForTimeout(150);
    await openPanel(page, 'ci-journey');
    await page.click('.ci-erase-start');
    await page.click('.ci-erase-yes');
    await page.waitForFunction(() => { const line = document.querySelector('.ci-erase-done'); return line.getClientRects().length && line.textContent.trim(); });
    await page.waitForTimeout(300);
    await page.reload();
    await page.waitForSelector('html.app-ready');
    await page.waitForTimeout(200);
    left[door] = await page.evaluate(() => JSON.stringify(['tidelight.settings', 'tidelight.profile', 'tidelight.onboarding'].map((key) => localStorage.getItem(key))));
    await context.close();
  }
  check(left.now === left.learn, `${lang}: the settings, the profile and the setup note left behind are the same for both${left.now === left.learn ? '' : ': ' + left.now + ' / ' + left.learn}`);
}

check(!errors.length, 'no script errors' + (errors.length ? ': ' + errors.slice(0, 2).join(' | ') : ''));
await browser.close();
await close();
console.log(`\n${tally.passes} passed, ${tally.failures} failed. Desktop Chromium only, with a pretend iPhone for the alert; not a phone. No call, text, or chat was started.`);
process.exit(tally.failures ? 1 : 0);
