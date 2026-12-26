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
// After a very low check-in the rest of the day is quiet: the calm thanks line, whatever style was chosen.
for (const lang of ['en', 'es']) {
  console.log(`\nThe thanks line, ${lang}`);
  const cheerful = lang === 'es' ? 'Anotado. Bien.' : 'Logged. Nice.';
  const calm = lang === 'es' ? /^Gracias por tomarte este momento contigo/ : /^Thank you for checking in with yourself/;
  const { context, page } = await open(lang, { seed: SEEDED + "\ntry { if (!localStorage.getItem('tidelight.settings')) localStorage.setItem('tidelight.settings', JSON.stringify({ checkInStyle: 'straightforward' })); } catch (e) { /* first load */ }" });
  const checkIn = async (mood) => {
    await tab(page, 'checkin');
    if (!(await page.isVisible('#tl-checkin'))) await tab(page, 'checkin');
    await page.click('#tl-checkin [data-tl-push="flow"]');
    await page.waitForTimeout(300);
    if (await page.isVisible('#tl-flow-skip')) await page.click('#tl-flow-skip');
    await page.click(`#tl-flow-faces [data-value="${mood}"]`);
    await page.click('#tl-flow-done');
    await page.waitForTimeout(300);
  };
  await checkIn(3);
  check((await page.textContent('#tl-flow-thanks')).trim() === cheerful, `an ordinary day, straightforward style: "${cheerful}", as before`);
  await checkIn(1);
  check(await page.isVisible('#tl-flow-support') && !(await page.isVisible('#tl-flow-thanks')), 'a very low check-in: support, and no thanks line');
  await checkIn(3);
  const line = (await page.textContent('#tl-flow-thanks')).trim();
  check(await page.isVisible('#tl-flow-thanks') && calm.test(line) && !(await page.innerText('body')).includes(cheerful), `Okay later that day: "${line}", never "${cheerful}"`);
  await context.close();
}
// Sad, Lonely, or Numb with a higher mood (a founder's choice, December 24, 2026): a quiet ending, and one small way to support.
for (const lang of ['en', 'es']) {
  console.log(`\nHeavy words with a higher mood, ${lang}`);
  for (const [mood, words, gentle] of [[3, ['sad', 'lonely', 'numb'], true], [5, ['happy', 'sad'], true], [4, ['happy', 'tired', 'stressed', 'anxious'], false]]) {
    const { context, page } = await open(lang, { seed: SEEDED });
    await tab(page, 'checkin');
    await page.click('#tl-checkin [data-tl-push="flow"]');
    await page.waitForTimeout(300);
    if (await page.isVisible('#tl-flow-skip')) await page.click('#tl-flow-skip');
    await page.click(`#tl-flow-faces [data-value="${mood}"]`);
    for (const word of words) await page.click(`#tl-flow-tags [data-value="${word}"]`);
    await page.click('#tl-flow-done');
    await page.waitForTimeout(400);
    const what = `mood ${mood} with ${words.join(', ')}`;
    check(await page.isVisible('#tl-flow-thanks') && !(await page.isVisible('#tl-flow-support')), `${what}: the thanks line, and the support screen does not open by itself`);
    check((await page.isVisible('#tl-flow-horizon')) === !gentle, `${what}: ${gentle ? 'no dawn' : 'the dawn, as before'}`);
    check((await page.isVisible('#tl-flow-gentle-open')) === gentle, `${what}: ${gentle ? 'a small way to support' : 'no extra line'}`);
    check(await page.evaluate(() => Boolean(JSON.parse(localStorage.getItem('tidelight.onboarding') || '{}').quietDay)) === gentle, `${what}: ${gentle ? 'the rest of the day is quiet' : 'the day is an ordinary one'}`);
    if (gentle) {
      check(await page.evaluate(() => { const a = document.getElementById('tl-flow-gentle-open').getBoundingClientRect(); return a.height >= 44; }), `${what}: the way to support is easy to tap`);
      await page.click('#tl-flow-gentle-open');
      await page.waitForTimeout(200);
      check(await page.isVisible('#tl-flow-support a.tl-btn[href="tel:988"]') && await page.evaluate(() => document.activeElement.id === 'tl-flow-support' && window.scrollY < 5), `${what}: tapping it opens the support screen from its top`);
    }
    await context.close();
  }
  // After a very low check-in, 988 is in one line above the choices (December 24, 2026); the buttons stay below them.
  const { context, page } = await open(lang, { seed: SEEDED, viewport: { width: 375, height: 667 } });
  await tab(page, 'checkin');
  await page.click('#tl-checkin [data-tl-push="flow"]');
  await page.waitForTimeout(300);
  if (await page.isVisible('#tl-flow-skip')) await page.click('#tl-flow-skip');
  await page.click('#tl-flow-faces [data-value="1"]');
  await page.click('#tl-flow-done');
  await page.waitForSelector('#tl-flow-support:not([hidden])');
  const order = await page.evaluate(() => {
    const box = document.getElementById('tl-flow-support');
    const all = Array.from(box.querySelectorAll('a[href^="tel:988"], a[href^="sms:988"], button')).filter((el) => el.getClientRects().length);
    const first = all.slice(0, 2).map((el) => el.getAttribute('href') || 'button');
    const line = all[0].closest('p').getBoundingClientRect();
    return { first, inView: line.top >= 0 && line.bottom <= window.innerHeight, buttons: box.querySelectorAll('a.tl-btn[href^="tel:988"], a.tl-btn[href^="sms:988"]').length };
  });
  check(order.first[0] === 'tel:988' && /^sms:988/.test(order.first[1]) && (lang !== 'es' || /AYUDA/.test(order.first[1])), `after a very low check-in, call and text 988 come first: ${order.first.join(', ')}`);
  check(order.inView, 'and that line is on a small phone\'s first screen');
  check(order.buttons === 2, 'and the Call 988 and Text 988 buttons are still below');
  await context.close();
}
// "See some support", then a tool, then Back: the support screen again, with its 988 and 911 buttons, not a new check-in
// (a recheck found this lost, December 24, 2026). Every tool the screen can offer is tried, own words and people included.
const OWN = {
  'tidelight.plan.v1': JSON.stringify({ signs: ['A made-up warning sign'], coping: ['Music'], distract: [], people: [], pros: [], safer: [], updatedAt: 'x' }),
  'tidelight.letter.v1': JSON.stringify({ text: 'Dear me, this is made up.', updatedAt: 'x' }),
  'tidelight.circle.v1': JSON.stringify({ people: [{ name: 'Sam (made up)', phone: '(555) 010-0199' }], log: [] }),
};
const THREE_DAYS_AGO = JSON.stringify([{ t: new Date(Date.now() - 3 * 864e5).toISOString(), slot: 0, feeling: 'Okay', needs: [], kind: 'quick', mood: 3, tags: [], note: '' }]);
const withStored = (items) => SEEDED + Object.entries(items).map(([key, value]) => `\ntry { if (!localStorage.getItem('${key}')) localStorage.setItem('${key}', ${JSON.stringify(value)}); } catch (e) { /* first load */ }`).join('');
const TOOLS = ['planwalk', 'plan', 'letter', 'reach', 'ground', 'ride', 'ways', 'expect', 'nearby'];
const answer = async (page, word) => {
  await page.waitForSelector('[data-flow="breath"]:not([hidden]), [data-flow="mood"]:not([hidden])');
  if (await page.isVisible('#tl-flow-skip')) await page.click('#tl-flow-skip');
  await page.click('#tl-flow-faces [data-value="3"]');
  await page.click(`#tl-flow-tags [data-value="${word}"]`);
  await page.click('#tl-flow-done');
  await page.waitForSelector('#tl-flow-gentle-open', { state: 'visible' });
};
const onSupport = (page) => page.evaluate(() => { const box = document.getElementById('tl-flow-support'); return box.getClientRects().length > 0 && ['tel:988', 'sms:988', 'tel:911'].every((to) => Array.from(box.querySelectorAll(`a.tl-btn[href^="${to}"]`)).some((a) => a.getClientRects().length)); });
const firstScreen = (page) => page.evaluate(() => Array.from(document.querySelectorAll('.tl-screen')).filter((s) => !s.hidden).map((s) => s.id).join() === 'tl-checkin');
for (const lang of ['en', 'es']) {
  console.log(`\nSupport from the gentle ending, then Back, ${lang}`);
  const { context, page } = await open(lang, { seed: withStored(OWN) });
  await tab(page, 'checkin');
  await page.click('#tl-checkin [data-tl-push="flow"]');
  await answer(page, 'sad');
  await page.click('#tl-flow-gentle-open');
  const offered = await page.$$eval('#tl-flow-support button[data-tl-push]', (list) => list.filter((b) => b.getClientRects().length).map((b) => b.getAttribute('data-tl-push')));
  check(TOOLS.every((name) => offered.includes(name)) && offered.every((name) => TOOLS.includes(name)), `every tool the support screen can open is tried: ${offered.join(', ')}`);
  for (let i = 0; i < offered.length; i += 1) {
    await page.locator('#tl-flow-support button[data-tl-push]:visible').nth(i).click();
    const opened = await page.isVisible('#tl-' + offered[i]) && !(await onSupport(page));
    await page.click(`#tl-${offered[i]} [data-tl-back]:visible`);
    check(opened && await onSupport(page) && !(await page.isVisible('[data-flow="mood"], [data-flow="breath"]')), `${offered[i]}, then Back: the support screen, with Call 988, Text 988 and Call 911`);
  }
  await page.click('#tl-flow-support [data-tl-push="ground"]');
  await page.click('#tl-ground [data-tl-back]');
  await page.click('#tl-flow [data-tl-back]');
  check(await firstScreen(page), 'Back from support itself: the first screen of the Check-in tab');
  for (const [what, leave] of [['the Home tab', () => tab(page, 'home')], ['a tap on the Check-in tab', () => tab(page, 'checkin')]]) {
    if (!(await firstScreen(page))) await tab(page, 'checkin');
    await page.click('#tl-checkin [data-tl-push="flow"]');
    check(!(await page.isVisible('#tl-flow-support')), 'a new check-in starts from the beginning, not on support');
    await answer(page, 'lonely');
    await page.click('#tl-flow-gentle-open');
    await leave();
    if (what.includes('Home')) await tab(page, 'checkin');
    check(await firstScreen(page), `leaving support by ${what}: the Check-in tab opens on its own first screen`);
  }
  await context.close();
}
// After a very low check-in, leaving for another tab and coming back by the Check-in tab shows support again, not a new
// check-in (a founder's choice, December 25, 2026). Nobody is held there: Back and a second tap on the tab leave it.
for (const lang of ['en', 'es']) {
  for (const [day, items, begin] of [['today', {}, null], ['yesterday', { 'tidelight.log.v1': THREE_DAYS_AGO }, '#tl-home-back-add']]) {
    console.log(`\nA very low check-in for ${day}, another tab, then the Check-in tab, ${lang}`);
    const { context, page } = await open(lang, { seed: withStored({ ...OWN, ...items }) });
    const kept = () => page.evaluate(() => localStorage.getItem('tidelight.log.v1'));
    const veryLow = async () => {
      await page.waitForSelector('[data-flow="breath"]:not([hidden]), [data-flow="mood"]:not([hidden])');
      if (await page.isVisible('#tl-flow-skip')) await page.click('#tl-flow-skip');
      await page.click('#tl-flow-faces [data-value="1"]');
      await page.click('#tl-flow-done');
      await page.waitForSelector('#tl-flow-support:not([hidden])');
    };
    const start = async () => { await tab(page, 'checkin'); if (!(await firstScreen(page))) await tab(page, 'checkin'); await page.click('#tl-checkin [data-tl-push="flow"]'); };
    if (begin) await page.click(begin); else await start();
    await veryLow();
    const saved = await kept();
    const others = await page.$$eval('.tl-tab', (list) => list.map((b) => b.getAttribute('data-tl-tab-btn')).filter((id) => id !== 'checkin'));
    for (const other of others) {
      await tab(page, other);
      check(!(await onSupport(page)), `the ${other} tab opens as usual`);
      await tab(page, 'checkin');
      check(await onSupport(page) && !(await page.isVisible('[data-flow="mood"], [data-flow="breath"]')) && (await page.evaluate(() => window.scrollY)) === 0, `${other}, then Check-in: support again, from its top, with Call 988, Text 988 and Call 911`);
    }
    await page.click('#tl-flow-support [data-tl-push="ground"]');
    await tab(page, 'home');
    await tab(page, 'checkin');
    if (await page.isVisible('#tl-ground')) await page.click('#tl-ground [data-tl-back]');
    check(await onSupport(page), 'Grounding, Home, then Check-in: support again, at most one Back away');
    check(await kept() === saved, 'and coming back saves nothing new');
    await tab(page, 'checkin');
    check(await firstScreen(page), 'a tap on the Check-in tab while on support: its first screen');
    await tab(page, 'home');
    await tab(page, 'checkin');
    check(await firstScreen(page), 'and it stays on the first screen after that');
    await start();
    check(!(await onSupport(page)) && !(await page.isVisible('#tl-flow-for')), 'starting a check-in starts a new one, for today');
    await veryLow();
    await page.click('#tl-flow [data-tl-back]');
    check(await firstScreen(page), 'Back from support: the first screen');
    await start();
    await veryLow();
    await tab(page, 'home');
    await page.click('#tl-home [data-tl-push="flow"]:visible');
    check(!(await onSupport(page)), 'starting a check-in from Home starts a new one, even with support left open');
    await tab(page, 'home');
    await tab(page, 'checkin');
    check(!(await onSupport(page)), 'and support does not come back over that new check-in');
    await context.close();
  }
}
// The gentle ending on a check-in added for yesterday, from the welcome back on Home.
for (const lang of ['en', 'es']) {
  console.log(`\nHeavy words on a check-in for yesterday, ${lang}`);
  for (const word of ['sad', 'lonely', 'numb']) {
    const { context, page } = await open(lang, { seed: withStored({ 'tidelight.log.v1': THREE_DAYS_AGO }) });
    await page.click('#tl-home-back-add');
    await answer(page, word);
    check(await page.isVisible('#tl-flow-thanks') && !(await page.isVisible('#tl-flow-support')) && !(await page.isVisible('#tl-flow-horizon')), `${word}: the quiet ending, and support does not open by itself`);
    const kept = await page.evaluate(() => JSON.parse(localStorage.getItem('tidelight.log.v1')).filter((item) => item.late).map((item) => new Date(item.t).toDateString()));
    check(kept.length === 1 && kept[0] === new Date(Date.now() - 864e5).toDateString(), `${word}: kept once, on yesterday`);
    await page.click('#tl-flow-gentle-open');
    await page.click('#tl-flow-support [data-tl-push="ground"]');
    await page.click('#tl-ground [data-tl-back]');
    check(await onSupport(page), `${word}: support, Grounding, Back: the support screen again`);
    await tab(page, 'home');
    await tab(page, 'checkin');
    check(await firstScreen(page), `${word}: afterwards the Check-in tab opens on its own first screen`);
    await page.click('#tl-checkin [data-tl-push="flow"]');
    check(!(await page.isVisible('#tl-flow-for')), `${word}: and the next check-in is for today`);
    await context.close();
  }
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
      const floor = document.getElementById('tl-tabbar').getBoundingClientRect().top;
      const chosen = document.querySelector('#tl-flow-faces [aria-pressed="true"]').getBoundingClientRect();
      const at = document.elementFromPoint(chosen.left + 30, chosen.top + chosen.height / 2);
      return { chosen: Boolean(at && at.closest('[aria-pressed="true"]')), words: Array.from(document.querySelectorAll('#tl-flow-tags .tl-chip')).filter((c) => c.getBoundingClientRect().bottom <= floor).length, done: document.getElementById('tl-flow-done').getBoundingClientRect().bottom <= floor };
    });
    check(viewport.width === 320 ? seen.words >= 1 : seen.chosen && seen.words === 9, `${viewport.width}px: after a mood, the words come into view (${seen.words}, Done in view: ${seen.done})`);
    const y = await page.evaluate(() => scrollY);
    await page.click('#tl-flow-faces [data-value="2"]');
    await page.waitForTimeout(400);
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
