// What the live walks found (December 22, 2026), kept fixed: notes/worklogs/2026-12-22-claude-live-persona-walks.md.
//   node test/livefix-test.mjs      (after a build; part of `npm test`)
// Desktop Chromium with stand-ins for the phone, muted. Not a phone.
import { tab, serve, counter, pagePath, SEEDED, noSideways } from './helpers.mjs';
import { openBrowser } from './quiet.mjs';

const { base, close } = await serve();
const { check, tally } = counter();
const browser = await openBrowser();
async function open(lang, { seed = null, viewport = { width: 390, height: 844 } } = {}) {
  const context = await browser.newContext({ viewport });
  await context.route((url) => !url.href.startsWith(base), (route) => route.abort());
  if (seed) await context.addInitScript(seed);
  const page = await context.newPage();
  await page.goto(base + pagePath(lang));
  await page.waitForSelector('html.app-ready');
  return { context, page };
}
const step = (page) => page.textContent('#tl-ob-step');
const total = (words) => Number(words.match(/\d+/g).pop());
for (const lang of ['en', 'es']) {
  console.log(`\nSetup, ${lang}`);
  const { context, page } = await open(lang);
  check(await page.evaluate(() => { const s = document.getElementById('support'); return s.offsetHeight > 0 && !s.closest('.tl-screen, .app-age'); }), 'Get Support Now is on the page during setup, inside no screen');
  const first = total(await step(page));
  check(!(await page.isVisible('#tl-ob-door-learn')), 'nothing about danger before a choice');
  await page.click('#tl-ob-door [data-value="learn"]');
  const help = page.locator('#tl-ob-door-learn a');
  check(await help.isVisible() && !(await page.isVisible('#tl-ob-door-now')), 'choosing to help someone offers what to do now, at once');
  const to = new URL(await help.getAttribute('href'), page.url()).href;
  check(!/required|obligatorio/i.test(await page.textContent('.tl-ob-what')), 'the first screen no longer says nothing is required');
  await page.click('.tl-ob-page[data-ob="welcome"] [data-ob-next]');
  check(total(await step(page)) === first, `the number of steps stays ${first} after that choice`);
  check((await page.locator('.app-age-under13').count()) === 0, 'no line tells under-13s to use the app with an adult');
  const paint = await page.evaluate(() => getComputedStyle(document.querySelector('.app-age-save')).backgroundColor === getComputedStyle(document.querySelector('.tl-ob-page[data-ob="welcome"] [data-ob-next]')).backgroundColor);
  check(paint, 'Continue, under the date of birth, looks like the main button');
  await page.click('.app-age-save');
  check(await page.isVisible('.app-age-problem'), 'no date: the page says so');
  await page.fill('#app-birth-date', '1990-02-02');
  check(!(await page.isVisible('.app-age-problem')), 'and stops saying so once a date is entered');
  await page.click('.app-age-save');
  await page.click('.app-age-yes');
  check(/Settings|Ajustes/.test(await page.textContent('#tl-ob-later-note')), 'what is skipped is said to wait in Settings, where it is');
  await page.goto(to);
  check(await page.isVisible('.urgent a[href="tel:911"]'), 'what to do now opens on the page with 911 and what to do from far away');
  await context.close();
}
for (const lang of ['en', 'es']) {
  console.log(`\nThe check-in and the Hotline, ${lang}`);
  for (const viewport of [{ width: 390, height: 844 }, { width: 320, height: 568 }]) {
    const { context, page } = await open(lang, { seed: SEEDED, viewport });
    await tab(page, 'checkin');
    await page.click('#tl-checkin [data-tl-push="flow"]');
    await page.waitForTimeout(300);
    if (await page.isVisible('#tl-flow-skip')) await page.click('#tl-flow-skip');
    check(!(await page.isVisible('#tl-flow-horizon')), 'no empty bar above the question');
    await page.click('#tl-flow-faces [data-value="1"]');
    await page.waitForTimeout(900);
    const seen = await page.evaluate(() => {
      // Done stays at the bottom of the screen, above the tab bar: a word behind it is not in view.
      const finish = document.getElementById('tl-flow-finish');
      const floor = Math.min(document.getElementById('tl-tabbar').getBoundingClientRect().top, finish.classList.contains('is-staying') ? finish.getBoundingClientRect().top : Infinity);
      const chosen = document.querySelector('#tl-flow-faces [aria-pressed="true"]').getBoundingClientRect();
      const at = document.elementFromPoint(chosen.left + 30, chosen.top + chosen.height / 2);
      return { chosen: Boolean(at && at.closest('[aria-pressed="true"]')), words: Array.from(document.querySelectorAll('#tl-flow-tags .tl-chip')).filter((c) => c.getBoundingClientRect().bottom <= floor).length, done: document.getElementById('tl-flow-done').getBoundingClientRect().bottom <= document.getElementById('tl-tabbar').getBoundingClientRect().top + 1 };
    });
    // On the smallest screen the mood just chosen comes first: it stays in sight with Done, and the words come as far as
    // that allows, which in Spanish, where the moods are a column, is none of them. (Joined with the quick check-in's
    // Done, December 23, 2026; before, the first row of words came into view there and the chosen mood went out of it.)
    check(viewport.width === 320 ? seen.chosen && seen.done : seen.chosen && seen.words === 9 && seen.done, `${viewport.width}px: after a mood, the mood and Done are in view, and the words where there is room (${seen.words} of 9)`);
    const y = await page.evaluate(() => scrollY);
    // The tap is handed straight to the button. A click scrolls to what it clicks, and on the smallest Spanish screen the
    // second mood is under the crisis strip by now (Done stays at the bottom, so the words had further to come): the
    // browser would move the page, and this is about whether the app does.
    await page.dispatchEvent('#tl-flow-faces [data-value="2"]', 'click');
    await page.waitForTimeout(400);
    check(await page.getAttribute('#tl-flow-faces [data-value="2"]', 'aria-pressed') === 'true', 'the mood changes');
    check(Math.abs(await page.evaluate(() => scrollY) - y) < 60, 'changing the mood does not move the page');
    for (const id of ['sad', 'lonely', 'numb']) check(await page.locator(`#tl-flow-tags [data-value="${id}"]`).count() === 1, `there is a word for ${id}`);
    await page.click('#tl-flow-tags [data-value="numb"]');
    await page.click('#tl-flow-done');
    const kept = await page.evaluate(() => JSON.stringify(localStorage));
    check(/Numb|Sin sentir nada/.test(kept), 'and it is kept with the check-in');
    await tab(page, 'checkin');
    if (!(await page.isVisible('#tl-checkin-dv'))) await tab(page, 'checkin');
    await page.click('#tl-checkin-dv');
    const links = await page.$$eval('#tl-dv .tl-site-body a', (list) => list.map((a) => a.getAttribute('href')));
    check(links.join() === 'tel:+18007997233,sms:88788', 'the Check-in tab opens the Hotline: ' + links.join(', '));
    check(await noSideways(page), 'nothing goes off the side');
    await page.click('.header-cta');
    const card = page.locator('#support-dv a');
    check(await card.isVisible(), 'Get Support Now has the Hotline too');
    await card.click();
    // The page scrolls there smoothly, and a long way.
    const landed = await page.waitForFunction(() => { const e = document.getElementById('domestic-violence'); if (!e) return false; const r = e.getBoundingClientRect(); return r.top >= 0 && r.top < innerHeight / 2; }, null, { timeout: 8000 }).then(() => true, () => false);
    check(landed, 'and lands on its card on Get Help');
    await context.close();
  }
}
{
  const { context, page } = await open('en', { seed: SEEDED, viewport: { width: 820, height: 1180 } });
  await page.evaluate(() => { document.documentElement.style.fontSize = '150%'; });
  const gap = await page.evaluate(() => { const a = document.querySelector('.lang-switch a'); const r = document.createRange(); r.selectNodeContents(a.lastChild); return r.getBoundingClientRect().left - a.querySelector('span').getBoundingClientRect().left - (() => { const s = document.createRange(); const t = a.querySelector('span').firstChild; s.setStart(t, 0); s.setEnd(t, t.length - 1); return s.getBoundingClientRect().width; })(); });
  check(gap > 3, `"Leer en español" keeps its space at 150% text (${gap.toFixed(1)} px)`);
  await context.close();
}
await browser.close();
close();
console.log(`\n${tally.passes} passed, ${tally.failures} failed. Desktop Chromium only, with stand-ins for the phone; not a phone.`);
process.exit(tally.failures ? 1 : 0);
