// Under 13: the founders decided on November 9, 2026 that the app isn't offered to children under 13 until a lawyer
// has advised. After the age check, an under-13 sees a stop page that still says how to get help now, and every later
// launch, Exit, and reminder tap comes back to it. "My date of birth is wrong" is the only way on.
//   node test/under13-test.mjs      (after a build; part of `npm test`)
// Desktop Chromium with stand-ins for the phone. Not a phone. No call or text is started: the links are only read.
import { serve, counter, pagePath, birthDateYearsAgo } from './helpers.mjs';
import { openBrowser } from './quiet.mjs';

const { base, close } = await serve();
const { check, tally } = counter();
const browser = await openBrowser();
const WORDS = {
  en: { title: 'Thank you for telling me', adult: 'Tell a grown-up you trust, today.', promise: 'this is a promise to break', redo: 'My date of birth is wrong', confirm: 'so it stops after this' },
  es: { title: 'Gracias por decírmelo', adult: 'Cuéntaselo hoy a una persona adulta de confianza.', promise: 'esta es una promesa que debes romper', redo: 'Mi fecha de nacimiento está mal', confirm: 'así que se detiene después de esto' },
};

async function phone(lang, seed) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const outside = []; const errors = [];
  await context.route((url) => !url.href.startsWith(base), (route) => { outside.push(route.request().url()); return route.abort(); });
  await context.addInitScript(() => { window.__tidelight = { clockRate: 1, onSms: () => {} }; });
  if (seed) await context.addInitScript((s) => { try { if (!sessionStorage.getItem('seeded')) { Object.entries(s).forEach(([k, v]) => localStorage.setItem(k, v)); sessionStorage.setItem('seeded', '1'); } } catch (e) { /* first load */ } }, seed);
  const page = await context.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(base + pagePath(lang));
  await page.waitForSelector('html.app-ready');
  return { context, page, outside, errors };
}
const stopShown = (page) => page.isVisible('.tl-ob-page[data-ob="under13"]');
async function stopPage(page, lang, where) {
  const w = WORDS[lang];
  const s = await page.evaluate(() => {
    const box = document.querySelector('.tl-ob-page[data-ob="under13"]');
    const inView = (sel) => Array.from(document.querySelectorAll(sel)).some((a) => { const r = a.getBoundingClientRect(); return r.height > 0 && r.top >= 0 && r.bottom <= innerHeight; });
    const tabbar = document.getElementById('tl-tabbar');
    return {
      text: box ? box.innerText : '',
      links: box ? ['tel:988', 'sms:988', 'tel:911'].every((h) => box.querySelector(`a[href^="${h}"]`)) : false,
      strip: inView('.crisis-bar a[href="tel:988"]') && inView('.crisis-bar a[href="tel:911"]') && inView('.crisis-bar .quick-exit'),
      tabs: !!(tabbar && tabbar.getBoundingClientRect().height > 0 && getComputedStyle(tabbar).visibility !== 'hidden' && !tabbar.hidden),
      others: Array.from(document.querySelectorAll('.tl-ob-page')).filter((p) => !p.hidden && p.getAttribute('data-ob') !== 'under13').length,
      later: !document.getElementById('tl-ob-later').hidden || !document.getElementById('tl-ob-skip').hidden || !document.getElementById('tl-ob-back').hidden,
    };
  });
  check(s.text.includes(w.title) && s.text.includes(w.adult) && s.text.includes(w.promise), `${lang}, ${where}: the stop page says to tell a trusted grown-up, and that a promise not to tell is one to break`);
  check(s.links, `${lang}, ${where}: and it has call 988, text 988, and call 911`);
  check(s.strip, `${lang}, ${where}: the crisis strip and Quick exit stay on screen above it`);
  check(!s.tabs && s.others === 0 && !s.later, `${lang}, ${where}: no tab bar, no other setup page, and no Skip, Back, or "Skip the rest"`);
}

for (const lang of ['en', 'es']) {
  // A 12-year-old setting up for the first time.
  const { context, page, outside, errors } = await phone(lang);
  await page.click('#tl-ob-door [data-value="learn"]');
  await page.click('.tl-ob-page[data-ob="welcome"] [data-ob-next]');
  await page.fill('#app-birth-date', birthDateYearsAgo(12));
  await page.click('.app-age-save');
  const confirm = await page.locator('.app-age-confirm').innerText();
  check(confirm.includes(WORDS[lang].confirm), `${lang}: the age check says, before anything is kept, that the app stops for under-13s`);
  await page.click('.app-age-yes');
  await page.waitForTimeout(300);
  check(await stopShown(page), `${lang}: after "Yes", the stop page, not the next setup page`);
  await stopPage(page, lang, 'after the age check');
  // Swiping on doesn't get past it.
  await page.evaluate(() => { const box = document.getElementById('tl-onboarding'); const t = (x) => new Touch({ identifier: 1, target: box, clientX: x, clientY: 300 }); box.dispatchEvent(new TouchEvent('touchstart', { touches: [t(300)], bubbles: true })); box.dispatchEvent(new TouchEvent('touchend', { changedTouches: [t(100)], bubbles: true })); });
  await page.waitForTimeout(200);
  check(await stopShown(page), `${lang}: a swipe doesn't move past it`);
  check(await page.evaluate(() => localStorage.getItem('tidelight.agegroup.v1') === 'child' && !Object.keys(localStorage).some((k) => /birth/i.test(k)) && !Object.values(localStorage).some((v) => /\b(19|20)\d\d-\d\d-\d\d\b/.test(v) && /birth/i.test(v))), `${lang}: only the age group is kept, never the date`);
  // Opening the app again.
  await page.reload(); await page.waitForSelector('html.app-ready'); await page.waitForTimeout(300);
  check(await stopShown(page), `${lang}: opening the app again shows the stop page`);
  await stopPage(page, lang, 'on the next launch');
  // Quick exit, then back.
  await page.evaluate(() => { if (window.tidelightShowDoors) window.tidelightShowDoors(); }); await page.waitForTimeout(300);
  check(await stopShown(page), `${lang}: after Exit, the stop page again`);
  // A wrong date, then every way out of putting it right: Back, on again, and skipping the rest.
  await page.click('#tl-ob-under13-redo');
  for (let i = 0; i < 6 && await page.isVisible('#tl-ob-back'); i += 1) { await page.click('#tl-ob-back'); await page.waitForTimeout(60); }
  for (let i = 0; i < 12; i += 1) {
    if (await page.isVisible('#tl-home')) break;
    const way = await page.evaluate(() => { const on = (el) => el && !el.disabled && el.getClientRects().length; const next = Array.from(document.querySelectorAll('.tl-ob-page:not([hidden]) [data-ob-next]')).find(on); const later = document.querySelector('#tl-ob-later'); const skip = document.querySelector('#tl-ob-skip'); const go = on(later) ? later : on(next) ? next : on(skip) ? skip : null; if (go) go.click(); return Boolean(go); });
    await page.waitForTimeout(120);
    if (!way) break;
  }
  check(!(await page.isVisible('#tl-home')), `${lang}: "${WORDS[lang].redo}", Back, and on again never reaches the app while the date says under 13`);
  await page.reload(); await page.waitForSelector('html.app-ready'); await page.waitForTimeout(300);
  check(await stopShown(page), `${lang}: and the next launch still shows the stop page`);
  // A wrong date: back to the date of birth, then on through setup.
  await page.click('#tl-ob-under13-redo');
  check(await page.isVisible('#app-birth-date'), `${lang}: "${WORDS[lang].redo}" opens the date of birth again`);
  await page.fill('#app-birth-date', birthDateYearsAgo(30));
  await page.click('.app-age-save'); await page.click('.app-age-yes'); await page.waitForTimeout(300);
  check(!(await stopShown(page)) && await page.isVisible('.tl-ob-page[data-ob="name"]'), `${lang}: with a corrected date of 30, setup goes on to the next page`);
  await page.click('#tl-ob-later'); await page.waitForTimeout(300);
  await page.reload(); await page.waitForSelector('html.app-ready'); await page.waitForTimeout(300);
  check(!(await stopShown(page)) && await page.isVisible('#tl-home'), `${lang}: and the app then opens on Home`);
  check(outside.length === 0 && errors.length === 0, `${lang}: no request left the app, and no script error (${errors[0] || 'none'})`);
  await context.close();
}

// Someone already set up as a child before this change: the next launch stops.
{
  const { context, page } = await phone('en', { 'tidelight.agegroup.v1': 'child', 'tidelight.onboarding': JSON.stringify({ completed: true, setupCelebrated: true, firstDay: '2026-11-01' }), 'tidelight.schema': '2' });
  await page.waitForTimeout(300);
  check(await stopShown(page), 'an under-13 who finished setup before this change sees the stop page at the next launch');
  await stopPage(page, 'en', 'for someone set up before');
  await context.close();
}

await browser.close();
close();
console.log(`\n${tally.passes} passed, ${tally.failures} failed. Desktop Chromium with stand-ins for the phone; not a phone. No call or text was started.`);
process.exit(tally.failures ? 1 : 0);
