// Where a screen reader or a keyboard is left after every button. When a button takes itself off the screen and nothing
// else takes focus, VoiceOver starts again at the top of the page, and a keyboard loses its place.
//   node test/focus-test.mjs            (after a build; part of `npm test`)
//   node test/focus-test.mjs es plan    one language, one screen
// Desktop Chromium with stand-ins for the phone, muted. Not a phone, and not a person using VoiceOver.
import { serve, counter, pagePath, SEEDED } from './helpers.mjs';
import { openBrowser } from './quiet.mjs';
import { SCREENS as LISTED, OTHER_SCREENS, startFlow } from './app-screens.mjs';
import { usedLife } from './made-up-life.mjs';

const { check, tally } = counter();
const { base, close } = await serve();
const browser = await openBrowser();
const LANES = 6;
const SCREENS = LISTED.concat(OTHER_SCREENS);
const only = process.argv[3];
const LIFE = Object.fromEntries(Object.entries(usedLife()).map(([key, value]) => [key, typeof value === 'string' ? value : JSON.stringify(value)]));
const FIRST = { share: ['daily-result'], 'player-end': ['player'], 'complete-support': ['complete'], 'ride-step': ['ride'] }; // screens reached through another

async function phone(lang) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce', serviceWorkers: 'block' });
  await context.route((url) => url.origin !== new URL(base).origin, (route) => route.abort());
  await context.addInitScript(SEEDED);
  await context.addInitScript((life) => {
    if (!sessionStorage.getItem('made')) { sessionStorage.setItem('made', '1'); Object.keys(life).forEach((key) => localStorage.setItem(key, life[key])); }
    window.__tidelight = Object.assign(window.__tidelight || {}, {
      grantNotifications: true, onSms: () => {}, onShareFile: () => {}, lock: { unlocked: true, allow: true },
      pickContact: () => ({ name: 'Made-up New', phone: '555-0109' }), pickPlace: () => ({ name: 'A made-up place', latitude: 1, longitude: 1, radius: 150 }),
    });
  }, LIFE);
  const page = await context.newPage();
  page.setDefaultTimeout(6000);
  await page.goto(base + pagePath(lang));
  await page.waitForSelector('html.app-ready');
  return { context, page };
}
const screenOf = (id) => SCREENS.find((s) => s.id === id);
async function open(lang, screen) {
  const it = await phone(lang);
  for (const id of (FIRST[screen.id] || []).concat(screen.id)) await screenOf(id).go(it.page);
  await it.page.waitForTimeout(150);
  return it;
}
// Every button on screen, apart from the frame round every screen, numbered so it can be found again.
const BUTTONS = () => Array.from(document.querySelectorAll('button')).filter((b) => b.getClientRects().length && !b.disabled && !b.closest('.crisis-bar, .site-header, .tl-tabbar, .site-nav'))
  .map((b, i) => { b.dataset.focusTest = String(i); return (b.getAttribute('aria-label') || b.textContent).trim().replace(/\s+/g, ' ').slice(0, 50); });
// '' when focus is on something that can be seen.
const lostAt = (page) => page.evaluate(() => { const a = document.activeElement; return !a || a === document.body ? 'nothing' : a.getClientRects().length ? '' : 'something hidden'; });
const focusIn = (page, selector) => page.evaluate((sel) => { const box = document.querySelector(sel); return Boolean(box && box.contains(document.activeElement)); }, selector);

async function everyButton(lang) {
  const jobs = [];
  const lost = [];
  let pressed = 0;
  const list = SCREENS.filter((s) => !only || s.id === only);
  const lanes = (work) => Promise.all(Array.from({ length: LANES }, work));
  const screens = [...list];
  await lanes(async () => {
    while (screens.length) {
      const screen = screens.shift();
      const { context, page } = await open(lang, screen);
      (await page.evaluate(BUTTONS)).forEach((name, i) => jobs.push({ screen, i, name }));
      await context.close();
    }
  });
  await lanes(async () => {
    while (jobs.length) {
      const { screen, i, name } = jobs.shift();
      const { context, page } = await open(lang, screen);
      try {
        await page.evaluate(BUTTONS);
        await page.focus(`[data-focus-test="${i}"]`);
        await page.keyboard.press('Enter');
        await page.waitForTimeout(350);
        const where = await lostAt(page);
        if (where) lost.push(`${screen.id}, "${name}": ${where}`);
        pressed += 1;
      } catch (e) { lost.push(`${screen.id}, "${name}": ${String(e.message).split('\n')[0]}`); }
      await context.close();
    }
  });
  check(pressed > (only ? 0 : 400) && !lost.length, `${lang}: after each of ${pressed} buttons on ${list.length} screens, focus is on something that can be seen` + (lost.length ? ', but not: ' + lost.slice(0, 8).join('; ') : ''));
}

// The steps of a quick check-in, which the list above meets before a mood is picked.
async function quickCheckIn(lang) {
  for (const mood of [4, 1]) {
    const { context, page } = await phone(lang);
    await startFlow(page); // through the breath before it, when there is one
    await page.waitForTimeout(200); // a button that is hidden lets go of focus a moment later
    check(await focusIn(page, '#tl-flow'), `${lang}: the mood question takes focus when it opens`);
    await page.focus(`#tl-flow-faces [data-value="${mood}"]`);
    await page.keyboard.press('Enter');
    await page.focus('#tl-flow-done');
    await page.keyboard.press('Enter');
    await page.waitForTimeout(200);
    check(await focusIn(page, mood === 1 ? '#tl-flow-support' : '[data-flow="done"]'), `${lang}: Done moves focus to ${mood === 1 ? 'support' : 'the thank-you'}`);
    await context.close();
  }
}

// The row about privacy stands under the lock screen. It used to do nothing there.
async function whileLocked(lang) {
  const { context, page } = await open(lang, screenOf('locked'));
  await page.click('.app-privacy-open:visible, [data-tl-push="share-privacy"]:visible');
  check(await page.isVisible('#tl-share-privacy .ci-privacy') && await page.isVisible('.crisis-bar a[href="tel:988"]'), `${lang}: locked, "What happens to what you share here" opens`);
  const others = await page.evaluate(() => Array.from(document.querySelectorAll('.tl-screen:not(#tl-share-privacy)')).filter((s) => s.getClientRects().length).map((s) => s.id));
  check(!others.length && await page.isVisible('#tl-lock'), `${lang}: and every other screen stays behind the lock` + (others.length ? ', but not ' + others.join(', ') : ''));
  await page.click('#tl-share-privacy [data-tl-back]');
  check(!(await page.evaluate(() => Array.from(document.querySelectorAll('.tl-screen')).some((s) => s.getClientRects().length))) && await page.isVisible('#tl-lock'), `${lang}: Back returns to the lock screen, and to nothing else`);
  await context.close();
}

const langs = process.argv[2] ? [process.argv[2]] : ['en', 'es'];
for (const lang of langs) {
  if (lang === langs[0]) await everyButton(lang);
  if (!only) { await quickCheckIn(lang); await whileLocked(lang); }
}
await browser.close();
close();
console.log(`${tally.passes} passed, ${tally.failures} failed. Desktop Chromium only, with stand-ins for the phone; not a phone, and not a person using VoiceOver.`);
if (tally.failures) process.exit(1);
