// The phone's own screens that the app opens over the page (the map for a hard place, the pickers, the share sheet)
// and the app lock, Exit, and Delete everything. The page can't cover them, so it has to ask the phone to end them;
// an answer that arrives while the app is locked may not be the person's, and changes nothing.
//   node test/lock-screens-test.mjs      (after a build; part of `npm test`)
// Desktop Chromium only, with stand-ins for the phone (src/native.js); not a phone. What the phone does when it is asked
// is in the Swift, which test/unit/native-fixes.test.mjs reads; that each screen really goes only a real phone can show.
import { counter, serve, tab, openPanel, openSettings, safetyFrame, pagePath, readStored, SEEDED } from './helpers.mjs';
import { openBrowser } from './quiet.mjs';

const { base, close } = await serve();
const { check, tally } = counter();
const browser = await openBrowser();

const PLACES = { enabled: true, dwellMinutes: 20, countdownSeconds: 30, showPlaceOnLockScreen: false, message: 'A made-up message',
  places: [{ id: 'a1', name: 'Made-up bridge', latitude: 40, longitude: -100, radius: 200 }], contacts: [{ name: 'Made-up friend', phone: '555-0100' }] };

// Scripts run before the page's own, for a phone in someone else's hands, with something saved in every older section.
const SOMEONE_ELSE = "if (sessionStorage.getItem('someone-else')) Object.assign(window.__tidelight.lock, { unlocked: false, allow: false }); if (sessionStorage.getItem('alert-due')) window.__tidelight.pendingAlert = { placeId: 'a1', placeName: 'the bridge', minutes: 10 };\n";
const SAVED_WORDS = `if (!localStorage.getItem('tidelight.hope.v1')) {
  const now = new Date().toISOString();
  localStorage.setItem('tidelight.hope.v1', JSON.stringify([{ id: 'h', kind: 'other', text: 'Made-up hope', when: 1 }]));
  localStorage.setItem('tidelight.circle.v1', JSON.stringify({ people: [{ name: 'Made-up circle', phone: '555-0102' }], log: [] }));
  localStorage.setItem('tidelight.log.v1', JSON.stringify([{ t: now, slot: 'midday', feeling: 'Made-up feeling', needs: [], kind: 'quick', mood: 4, tags: [], note: '' }]));
  localStorage.setItem('tidelight.checkin.v1', JSON.stringify({ feeling: '', feelingLabel: '', needs: [], checkins: [now], reflections: { try: { question: 'A question?', answer: 'Made-up answer' } }, explore: [], enjoyed: ['Made-up joy'], learned: [], entries: [{ id: 1, text: 'Made-up journal', prompt: '', mood: '', moodValue: '', date: now }], editing: null, prompt: '', step: 0, nextId: 2 }));
}\n`;
// Looks at every change to the page from its first moment, not only at the frames that happen to be painted here.
const WATCH = `window.sawWords = []; window.wentWithout = []; window.looks = 0;
window.shownWords = () => { const shown = []; const can = (el) => el.checkVisibility({ visibilityProperty: true }); const texts = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (texts.nextNode()) { const el = texts.currentNode.parentElement; if (/Made-up/.test(texts.currentNode.data) && !el.closest('#app-place-alert') && can(el)) shown.push(texts.currentNode.data.trim()); }
  document.querySelectorAll('input, textarea').forEach((field) => { if (/Made-up/.test(field.value) && can(field)) shown.push(field.value); });
  return shown; };
new MutationObserver(() => {
  if (!document.body || !document.documentElement.classList.contains('app')) return;
  window.looks += 1;
  window.sawWords.push(...window.shownWords());
  ['.crisis-bar a[href="tel:988"]', '.crisis-bar a[href^="sms:988"]', '.crisis-bar a[href="tel:911"]', '.crisis-bar .quick-exit', '.header-cta', '#support a[href="tel:988"]', '#support a[href^="sms:988"]'].forEach((control) => { const el = document.querySelector(control); if (!el || !el.checkVisibility({ visibilityProperty: true })) window.wentWithout.push(control); });
}).observe(document, { subtree: true, childList: true, characterData: true, attributes: true });\n`;
const privateWords = (page) => page.evaluate(() => { const shown = []; const texts = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); while (texts.nextNode()) if (/Made-up/.test(texts.currentNode.data) && texts.currentNode.parentElement.checkVisibility({ visibilityProperty: true })) shown.push(texts.currentNode.data.trim()); return shown; });
async function phone(lang, { locks = true, before = '' } = {}) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce', serviceWorkers: 'block' });
  const errors = [];
  await context.addInitScript(SEEDED);
  await context.addInitScript(([places, lock]) => {
    // A screen of the phone's that stays open until the test answers it, or the app ends it.
    const waiting = (name) => (options) => new Promise((answer) => { window.opened.push({ name, options }); window.answer = answer; });
    window.opened = [];
    window.__tidelight = { clockRate: 1, lock: { unlocked: true, allow: true }, pickPlace: waiting('map'), pickContact: waiting('contacts'), onShareFile: waiting('share') };
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    localStorage.setItem('tidelight.places.v1', JSON.stringify(places));
    if (lock) localStorage.setItem('tidelight.settings', '{"appLock":true}');
  }, [PLACES, locks]);
  if (before) await context.addInitScript(before);
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  page.on('pageerror', (error) => errors.push(String(error)));
  await page.goto(base + pagePath(lang));
  await page.waitForSelector('html.app-ready');
  return { context, page, errors };
}
const asked = (page) => page.evaluate(() => window.__tidelight.closedScreens || 0);
const opened = (page, count) => page.waitForFunction((n) => window.opened.length === n, count);
const isLocked = (page) => page.evaluate(() => document.documentElement.classList.contains('tl-locked'));
const settle = (page) => page.waitForTimeout(250); // anything wrongly kept would have been saved by now
const savedPlaces = async (page) => JSON.stringify(((await readStored(page, 'tidelight.places.v1')) || {}).places);
const savedPeople = async (page) => JSON.stringify(((await readStored(page, 'tidelight.places.v1')) || {}).contacts);
// The app goes away, and someone the phone doesn't confirm opens it again.
const leave = (page) => page.evaluate(() => {
  Object.assign(window.__tidelight.lock, { unlocked: false, allow: false });
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
  document.dispatchEvent(new Event('visibilitychange'));
});
const someoneElseOpens = async (page) => {
  await page.evaluate(() => { delete document.visibilityState; document.dispatchEvent(new Event('visibilitychange')); });
  await page.waitForSelector('#tl-lock-note:not([hidden])');
};
const openMap = async (page) => { await tab(page, 'location'); await page.click('.app-place-edit'); await opened(page, 1); };
const stripEnds = (page) => page.evaluate(() => Math.round(document.querySelector('.crisis-bar').getBoundingClientRect().bottom));

for (const lang of ['en', 'es']) {
  const name = lang === 'es' ? 'Spanish' : 'English';
  {
    console.log(`\nThe app lock, with the map open (${name})`);
    const { context, page, errors } = await phone(lang);
    await openMap(page);
    const before = await asked(page);
    await leave(page);
    check(await isLocked(page) && (await asked(page)) === before + 1, 'leaving the app locks it and asks the phone to end its open screens');
    await someoneElseOpens(page);
    check((await asked(page)) === before + 1, 'once is enough: coming back, still locked, doesn\'t ask again');
    await page.evaluate(() => window.answer({ name: 'Moved by someone else', latitude: 1, longitude: 2, radius: 100 }));
    await settle(page);
    check((await savedPlaces(page)) === JSON.stringify(PLACES.places), 'the map was closed as cancelled, so the place is as it was');
    const missing = await safetyFrame(page);
    check(missing.length === 0, 'locked, with every crisis control still on screen' + (missing.length ? ': missing ' + missing.join(', ') : ''));
    check(!errors.length, 'no errors ' + errors.join(' '));
    await context.close();
  }
  {
    console.log(`\nAn answer that arrives while the app is locked (${name})`);
    const { context, page } = await phone(lang);
    await page.evaluate(() => { window.__tidelight.screensStay = true; });
    await openMap(page);
    await leave(page);
    await someoneElseOpens(page);
    await page.evaluate(() => window.answer({ name: 'Moved by someone else', latitude: 1, longitude: 2, radius: 100 }));
    await settle(page);
    check(await isLocked(page) && (await savedPlaces(page)) === JSON.stringify(PLACES.places), 'Save on a map that stayed open changes nothing');
    await context.close();
    // The same for a person, wherever one is chosen.
    for (const [where, start] of [
      ['Places', async (p) => { await tab(p, 'location'); await p.click('.app-person-add'); }],
      ['My circle', async (p) => { await tab(p, 'friends'); await p.click('.app-circle-add'); }],
    ]) {
      const other = await phone(lang);
      await other.page.evaluate(() => { window.__tidelight.screensStay = true; });
      await start(other.page);
      await opened(other.page, 1);
      await leave(other.page);
      await someoneElseOpens(other.page);
      await other.page.evaluate(() => window.answer({ name: 'Added by someone else', phone: '555-0199' }));
      await settle(other.page);
      const all = await other.page.evaluate(() => JSON.stringify(Object.values(localStorage)));
      check(!all.includes('someone else') && (await savedPeople(other.page)) === JSON.stringify(PLACES.contacts), `${where}: a person chosen while the app is locked is not added`);
      await other.context.close();
    }
  }
  {
    console.log(`\nThe map and the pickers still work (${name})`);
    const { context, page } = await phone(lang);
    await openMap(page);
    await page.evaluate(() => window.answer({ name: 'Renamed by the person', latitude: 41, longitude: -101, radius: 300 }));
    await page.waitForFunction(() => /Renamed by the person/.test(localStorage.getItem('tidelight.places.v1')));
    await page.click('.app-person-add');
    await opened(page, 2);
    await page.evaluate(() => window.answer({ name: 'A second made-up friend', phone: '555-0101' }));
    await page.waitForFunction(() => /A second made-up friend/.test(localStorage.getItem('tidelight.places.v1')));
    check(true, 'with the lock on and the app open, a changed place and a chosen person are kept');
    await context.close();
  }
  {
    console.log(`\nExit, with the map open (${name})`);
    const { context, page, errors } = await phone(lang, { locks: false });
    await openMap(page);
    const before = await asked(page);
    await page.click('.crisis-bar .quick-exit');
    await page.waitForSelector('#tl-home:not([hidden])');
    check((await asked(page)) === before + 1, 'Exit goes Home and asks the phone to end the map, which is in front of the page');
    await page.evaluate(() => window.answer({ name: 'Too late', latitude: 1, longitude: 2, radius: 100 }));
    await settle(page);
    check((await savedPlaces(page)) === JSON.stringify(PLACES.places), 'and what was on the map is not kept');
    // The older layout has no doors: Exit opens the doors' page in place of this one.
    await page.click('#tl-tabbar [data-tl-tab-btn="location"]');
    await page.evaluate(() => { Object.defineProperty(window.__tidelight, 'closedScreens', { get: () => 0, set: () => sessionStorage.setItem('asked-on-the-way', '1') }); window.tidelightShowDoors = undefined; });
    await Promise.all([page.waitForEvent('load'), page.click('.crisis-bar .quick-exit')]);
    check((await page.evaluate(() => sessionStorage.getItem('asked-on-the-way'))) === '1', 'where Exit opens another page instead, it asks before it goes');
    check(!errors.length, 'no errors ' + errors.join(' '));
    await context.close();
  }
  {
    console.log(`\nA copy of the data, and the share sheet (${name})`);
    const { context, page } = await phone(lang);
    await openSettings(page);
    await page.evaluate(() => { const button = document.querySelector('#tl-set-export'); button.click(); button.click(); });
    await opened(page, 1);
    await page.evaluate(() => document.querySelector('#tl-set-backup-make').click());
    await settle(page);
    check((await page.evaluate(() => window.__tidelight.filesAsked)) === 1, 'two quick taps, and then one on "Make a backup file", ask the phone for one share sheet');
    check(!(await page.isVisible('#tl-set-export-note')) && !(await page.isVisible('#tl-set-backup-note')), 'and nothing is said about the others');
    await leave(page);
    await someoneElseOpens(page);
    check((await page.evaluate(() => document.querySelector('#tl-set-export-note').hidden)), 'locked with the sheet open: it is ended as cancelled, and the app doesn\'t say a copy was made');
    await page.evaluate(() => { window.__tidelight.lock.allow = true; });
    await page.click('#tl-lock-open');
    await page.waitForFunction(() => !document.documentElement.classList.contains('tl-locked'));
    await page.click('#tl-set-export');
    await opened(page, 2);
    await page.evaluate(() => window.answer({ completed: true }));
    await page.waitForSelector('#tl-set-export-note:not([hidden])');
    check(true, 'unlocked again, a copy can be made');
    await context.close();
  }
  {
    console.log(`\nTurning the phone (${name})`);
    const { context, page } = await phone(lang);
    const told = () => page.evaluate(() => window.__tidelight.lock.top);
    const upright = await stripEnds(page);
    check((await told()) === upright, `upright, the phone is told where the crisis strip ends: ${upright}`);
    await page.setViewportSize({ width: 852, height: 393 });
    await page.waitForFunction(() => window.__tidelight.lock.top === Math.round(document.querySelector('.crisis-bar').getBoundingClientRect().bottom)).catch(() => {});
    const side = await stripEnds(page);
    check(side !== upright && (await told()) === side, `turned on its side, it is told again, so its cover leaves no band of the app showing: ${side}`);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForFunction((n) => window.__tidelight.lock.top === n, upright).catch(() => {});
    check((await told()) === upright && (await page.evaluate(() => window.__tidelight.lock.enabled)) === true, 'and turned back, so a cover or a map never hides part of the strip');
    await context.close();
  }
  {
    console.log(`\nDelete everything, and a file left behind (${name})`);
    const { context, page } = await phone(lang, { locks: false, before: 'window.__tidelight.shareFolderStuck = true;' });
    const before = await asked(page);
    await openPanel(page, 'ci-journey');
    await page.click('.ci-erase-start');
    await page.click('.ci-erase-yes');
    await page.waitForSelector('.app-erase-left', { state: 'visible' });
    check((await asked(page)) > before && !(await page.isVisible('.ci-erase-done')), 'while a shared file is still on the phone, the page doesn\'t say "deleted"');
    await page.evaluate(() => { window.__tidelight.shareFolderStuck = false; });
    await page.click('.app-erase-again');
    await page.waitForFunction(() => { const line = document.querySelector('.ci-erase-done'); return line.getClientRects().length && line.textContent.trim(); });
    check(!(await page.isVisible('.app-erase-left')), 'once the phone says the folder is gone, it does');
    await context.close();
  }
  {
    console.log(`\nSetup started again from the hidden Developer section (${name})`);
    const { context, page, errors } = await phone(lang, { before: SOMEONE_ELSE });
    await openSettings(page);
    for (let i = 0; i < 7; i += 1) await page.click('#tl-version');
    await page.click('#tl-dev-onboarding');
    await page.waitForSelector('#tl-onboarding:not([hidden])');
    const settings = await readStored(page, 'tidelight.settings');
    check(settings.appLock === true && (await readStored(page, 'tidelight.onboarding')).completed === false, 'setup is to be done again, and the lock is still on');
    await leave(page);
    check(await isLocked(page), 'leaving the app covers it, as before');
    await someoneElseOpens(page);
    check(await isLocked(page) && !(await page.isVisible('#tl-onboarding')) && (await privateWords(page)).length === 0, 'someone else opens it: locked, with nothing of the person\'s on screen');
    await page.evaluate(() => sessionStorage.setItem('someone-else', '1'));
    await page.reload();
    await page.waitForSelector('html.app-ready');
    await page.waitForSelector('#tl-lock-note:not([hidden])');
    check(await isLocked(page) && !(await page.isVisible('#tl-onboarding')) && (await privateWords(page)).length === 0, 'closed and opened again by someone else: locked');
    const missing = await safetyFrame(page);
    check(missing.length === 0, 'with every crisis control on screen' + (missing.length ? ': missing ' + missing.join(', ') : ''));
    await page.evaluate(() => { window.__tidelight.lock.allow = true; });
    await page.click('#tl-lock-open');
    await page.waitForFunction(() => !document.documentElement.classList.contains('tl-locked'));
    check(await page.isVisible('#tl-onboarding'), 'the phone confirms the person: setup is there');
    // Even with the note of setup itself lost, what a person saved is behind the lock they set.
    await page.evaluate(() => localStorage.removeItem('tidelight.onboarding'));
    await page.reload();
    await page.waitForSelector('html.app-ready');
    check(await isLocked(page) && !(await page.isVisible('#tl-onboarding')), 'with the note of setup lost, but things saved: still locked');
    check(!errors.length, 'no errors ' + errors.join(' '));
    await context.close();
  }
  {
    console.log(`\nOpened at a section's own address, with the lock on (${name})`);
    const { context, page, errors } = await phone(lang, { before: SOMEONE_ELSE + SAVED_WORDS + WATCH });
    const at = async (hash) => { await page.goto(base + pagePath(lang) + '?opened=' + Math.random() + hash); await page.waitForSelector('html.app-ready'); await settle(page); };
    await at('#ci-journal');
    check(await page.isVisible('#ci-journal') && (await privateWords(page)).some((words) => /journal/.test(words)), 'the person opens the app at the journal: it is there');
    await page.evaluate(() => sessionStorage.setItem('someone-else', '1'));
    for (const [hash, older] of [['#ci-journal'], ['#ci-journey'], ['#app-hope'], ['#app-places'], ['#app-circle'], ['#ci-today'], [''], ['#ci-journal', true], ['#ci-journey', true]]) {
      await page.evaluate((on) => { if (on) sessionStorage.setItem('tidelight.older-layout', '1'); else sessionStorage.removeItem('tidelight.older-layout'); }, Boolean(older));
      await at(hash);
      const saw = await page.evaluate(() => ({ words: Array.from(new Set(window.sawWords)), without: Array.from(new Set(window.wentWithout)), looks: window.looks }));
      const where = `${hash || 'no address'}${older ? ', the older layout' : ''}`;
      check(saw.looks > 10 && saw.words.length === 0 && await page.isVisible('#tl-lock-open'), `${where}: nothing saved is drawn at any moment before the lock is up${saw.words.length ? ': ' + saw.words.join(' | ') : ''}`);
      check(saw.without.length === 0, `${where}: the crisis strip, Exit, Get Support Now, and Support are there at every moment${saw.without.length ? ': not ' + saw.without.join(', ') : ''}`);
    }
    await page.evaluate(() => { sessionStorage.removeItem('tidelight.older-layout'); sessionStorage.setItem('alert-due', '1'); });
    await at('#ci-journal');
    check(await page.isVisible('#app-place-alert') && await page.isVisible('#tl-lock-open') && (await page.evaluate(() => window.sawWords.length)) === 0, 'an alert about a hard place that is due shows over the lock, as before');
    check(!errors.length, 'no errors ' + errors.join(' '));
    await context.close();
    // The address goes at Exit, so a page the phone has to load again after that opens on Home.
    const other = await phone(lang, { locks: false });
    await openPanel(other.page, 'ci-journal');
    const before = await other.page.evaluate(() => location.hash);
    await other.page.click('.crisis-bar .quick-exit');
    await other.page.waitForSelector('#tl-home:not([hidden])');
    const after = await other.page.evaluate(() => location.hash);
    await other.page.reload();
    await other.page.waitForSelector('html.app-ready');
    check(before === '#ci-journal' && after === '' && await other.page.isVisible('#tl-home') && !(await other.page.isVisible('#ci-journal')), 'after Exit from the journal, a page loaded again opens on Home');
    await other.context.close();
  }
}
await browser.close();
close();
console.log(`\n${tally.passes} passed, ${tally.failures} failed. Desktop Chromium only, with stand-ins for the phone's own screens; not a phone.`);
process.exit(tally.failures ? 1 : 0);
