// What is left behind: after an alert is answered, after Exit, after Remove, after Delete everything, and when the
// newer screens can't start on a phone with the app lock on. Found by the security round of December 23, 2026.
//   node test/traces-test.mjs      (after a build; part of `npm test`)
// Desktop Chromium, muted, with made-up people and places. Not a phone. No call or text is made.
import { counter, serve, pagePath, readStored, safetyFrame, tab, openPanel, openSettings, SEEDED } from './helpers.mjs';
import { openBrowser } from './quiet.mjs';

const { check, tally } = counter();
const { base, close } = await serve();
const browser = await openBrowser();
const PLACE = 'Made-up Quay';
const FRIEND = 'Marisol Made-up';
const FEELING = { en: 'Overwhelmed', es: '' };
const SAVED = {
  'tidelight.places.v1': JSON.stringify({ enabled: true, places: [{ id: 'p1', name: PLACE, latitude: 1, longitude: 1, radius: 150 }], contacts: [{ name: FRIEND, phone: '555-0100' }], dwellMinutes: 10, countdownSeconds: 30, message: 'Made-up message', showPlaceOnLockScreen: false }),
  'tidelight.hope.v1': JSON.stringify([{ id: 'h', kind: 'other', text: 'A made-up reason', when: 1 }]),
};
async function person(lang, { lock = null, older = false, alert = false } = {}) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce', serviceWorkers: 'block' });
  const errors = [];
  await context.addInitScript(SEEDED);
  await context.addInitScript(([saved, lockIt, olderLayout, due]) => {
    if (!sessionStorage.getItem('made')) {
      sessionStorage.setItem('made', '1');
      Object.keys(saved).forEach((key) => localStorage.setItem(key, saved[key]));
      if (lockIt) localStorage.setItem('tidelight.settings', JSON.stringify(Object.assign(JSON.parse(localStorage.getItem('tidelight.settings') || '{}'), { appLock: true })));
      if (olderLayout) sessionStorage.setItem('tidelight.older-layout', '1');
    }
    window.__tidelight = Object.assign(window.__tidelight || {}, { pickContact: () => ({ cancelled: true }) }, lockIt ? { lock: lockIt } : {}, due ? { pendingAlert: { placeId: 'p1', placeName: due, minutes: 10 } } : {});
  }, [SAVED, lock, older, alert ? PLACE : null]);
  const page = await context.newPage();
  page.setDefaultTimeout(6000);
  page.on('pageerror', (error) => errors.push(String(error)));
  await page.goto(base + pagePath(lang));
  await page.waitForSelector('html.app-ready');
  await page.waitForTimeout(200);
  return { context, page, errors };
}
const onPage = (page, word) => page.evaluate((w) => document.body.innerText.includes(w) || Array.from(document.querySelectorAll('input, textarea')).some((f) => f.value.includes(w)), word);
const inPage = (page, word) => page.evaluate((w) => document.documentElement.outerHTML.includes(w) || Array.from(document.querySelectorAll('input, textarea')).some((f) => f.value.includes(w)), word);
const see = (page, state) => page.evaluate((s) => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => s }); document.dispatchEvent(new Event('visibilitychange')); }, state);
const crisis = async (page) => page.evaluate(() => ['a[href="tel:988"]', 'a[href^="sms:988"]', 'a[href="tel:911"]', '.quick-exit'].every((s) => { const el = document.querySelector('.crisis-bar ' + s); return el && el.getClientRects().length > 0; }));

for (const lang of ['en', 'es']) {
  console.log(`\nA place alert (${lang})`);
  {
    const { context, page, errors } = await person(lang, { alert: true, lock: { unlocked: true, allow: true } });
    check(await page.isVisible('#app-place-alert') && await onPage(page, PLACE), 'an alert that is due is on screen');
    await page.evaluate(() => { window.__tidelight.lock.unlocked = false; window.__tidelight.lock.allow = false; });
    await see(page, 'hidden'); await see(page, 'visible');
    await page.waitForTimeout(400);
    check(await page.isVisible('#app-place-alert'), 'locked: an alert that needs an answer is still on screen');
    await page.click('.app-alert-okay');
    await page.waitForTimeout(300);
    check(!(await onPage(page, PLACE)) && !(await onPage(page, FRIEND)), 'locked: once it is answered, the place and the people are not');
    await page.evaluate(() => { window.__tidelight.lock.unlocked = true; });
    await see(page, 'hidden'); await see(page, 'visible');
    await page.waitForTimeout(400);
    check(await page.isVisible('#app-place-alert') && await page.isVisible('.app-alert-okay-done'), 'unlocked: what it said last can be read');
    await page.click('.crisis-bar .quick-exit');
    await page.waitForTimeout(500);
    check(!(await page.isVisible('#app-place-alert')) && !(await onPage(page, FRIEND)), 'Exit takes the answered alert off the page');
    check(!errors.length, 'no errors ' + errors.join(' '));
    await context.close();
  }

  console.log(`\nRemove on a Daily check-in (${lang})`);
  {
    const { context, page, errors } = await person(lang);
    await tab(page, 'checkin');
    await page.click('#tl-checkin [data-tl-legacy="ci-today"]');
    await page.waitForTimeout(300);
    const feeling = page.locator('#ci-step-feeling .ci-choice').nth(1);
    const word = (await feeling.innerText()).trim();
    FEELING[lang] = word;
    await feeling.click();
    for (let i = 0; i < 6; i += 1) {
      const next = page.locator('.ci-step:not(.ci-off) .ci-next');
      if (await page.locator('.ci-step:not(.ci-off) textarea').count()) await page.locator('.ci-step:not(.ci-off) textarea').first().fill('made-up private words');
      if (await page.locator('.ci-step:not(.ci-off) .ci-finish').isVisible().catch(() => false)) { await page.locator('.ci-step:not(.ci-off) input').first().check({ force: true }).catch(() => {}); await page.click('.ci-step:not(.ci-off) .ci-finish'); break; }
      await next.click();
    }
    await page.waitForTimeout(500);
    const before = await readStored(page, 'tidelight.checkin.v1');
    check(before && before.feelingLabel === word, `a check-in of "${word}" is kept`);
    await tab(page, 'checkin');
    if (!(await page.isVisible('#tl-today-list .tl-today-remove'))) await tab(page, 'checkin');
    await page.click('#tl-today-list .tl-today-remove');
    await page.waitForSelector('#tl-today-removed:not([hidden])');
    const kept = await page.evaluate(() => JSON.stringify(Object.entries(localStorage)));
    const after = await readStored(page, 'tidelight.checkin.v1');
    check(!kept.includes(word) && after.feeling === '' && after.needs.length === 0, 'removed: the feeling and the needs are nowhere on the phone');
    check(!(await onPage(page, 'made-up private words')), 'and what was typed with it is off the page');
    await openPanel(page, 'ci-today').catch(() => {});
    check(!(await page.isVisible('#ci-result')) && await page.evaluate(() => !document.querySelector('#ci-today input:checked') && document.querySelector('.ci-fill-feeling').textContent === ''), 'and the page it was made on shows nothing of it');
    check((after.checkins || []).length === (before.checkins || []).length, 'the day stays marked, as the page says');
    check(!errors.length, 'no errors ' + errors.join(' '));
    await context.close();
  }

  console.log(`\nWords typed but not added, then Delete everything (${lang})`);
  {
    const { context, page, errors } = await person(lang);
    const fields = await page.evaluate(() => { let n = 0; document.querySelectorAll('textarea, input[type="text"], input[type="tel"], input[type="search"]').forEach((f) => { f.value = 'Zebulon typed'; f.dispatchEvent(new Event('input', { bubbles: true })); n += 1; }); document.querySelectorAll('.tl-status[id$="-status"]').forEach((s) => { s.textContent = 'Zebulon was added'; s.hidden = false; }); return n; });
    await openSettings(page);
    await page.evaluate(() => { document.querySelector('.ci-erase-start').click(); document.querySelector('.ci-erase-yes').click(); });
    await page.waitForTimeout(900);
    check(fields > 30 && !(await inPage(page, 'Zebulon')), `nothing typed in any of ${fields} boxes is left on any screen`);
    check(!(await inPage(page, FRIEND)) && !(await inPage(page, PLACE)), 'nor the people and the places that were saved');
    check(await page.evaluate(() => document.querySelector('#app-places-message').value.length > 20), 'the message for a hard place is back to its first words');
    check((await safetyFrame(page)).length === 0, 'the safety frame is whole');
    check(!errors.length, 'no errors ' + errors.join(' '));
    await context.close();
  }

  console.log(`\nTurning the app lock off (${lang})`);
  {
    const { context, page, errors } = await person(lang, { lock: { unlocked: true, allow: false } });
    await openSettings(page);
    const lockOn = async () => (await readStored(page, 'tidelight.settings')).appLock;
    const flip = async () => { await page.evaluate(() => document.querySelector('#tl-set-lock').click()); await page.waitForTimeout(400); };
    await flip();
    check((await lockOn()) === true && await page.evaluate(() => document.querySelector('#tl-set-lock').checked), 'the phone says no: the lock stays on, and the switch shows it');
    await page.evaluate(() => { window.__tidelight.lock.allow = true; });
    await flip();
    check((await lockOn()) === false, 'the phone says yes: the lock is off');
    await page.evaluate(() => { window.__tidelight.lock.unlocked = true; });
    await flip();
    check((await lockOn()) === true, 'and it can be turned on again');
    await page.evaluate(() => { window.__tidelight.lock.noPasscode = true; });
    await flip();
    check((await lockOn()) === false, 'a phone that has no passcode any more never traps anyone behind the lock');
    check(!errors.length, 'no errors ' + errors.join(' '));
    await context.close();
  }

  console.log(`\nThe older layout, with the app lock on (${lang})`);
  {
    const { context, page, errors } = await person(lang, { older: true, lock: { unlocked: false, allow: false } });
    check(await page.isVisible('#tl-lock-open') && !(await page.isVisible('#ci-today')) && !(await page.isVisible('.ci-tabs')), 'the lock screen is up, and nothing saved is on screen');
    check(await crisis(page) && await page.isVisible('#support') && await page.isVisible('.header-cta'), 'the crisis strip, Exit, Get Support Now, and Support are all there');
    await page.click('#tl-lock-open');
    await page.waitForTimeout(200);
    check(await page.isVisible('#tl-lock-note') && !(await page.isVisible('#ci-today')), 'the phone says no: still locked, and it says so');
    await page.evaluate(() => { window.__tidelight.lock.allow = true; });
    await page.click('#tl-lock-open');
    await page.waitForTimeout(200);
    check(await page.isVisible('#ci-today') && !(await page.isVisible('#tl-lock-open')), 'the phone says yes: the check-in is there');
    await page.evaluate(() => { window.__tidelight.lock.unlocked = false; });
    await see(page, 'hidden');
    check(!(await page.isVisible('#ci-today')), 'leaving the app covers it again');
    check(!errors.length, 'no errors ' + errors.join(' '));
    await context.close();
    const off = await person(lang, { older: true });
    check(await off.page.isVisible('#ci-today') && !(await off.page.isVisible('#tl-lock-open')), 'with the lock off, the older layout opens as before');
    await off.context.close();
  }
}
await browser.close();
close();
console.log(`\n${tally.passes} passed, ${tally.failures} failed. Desktop Chromium only; not a phone.`);
process.exit(tally.failures ? 1 : 0);
