// The parts of the app that run only on a phone, on a pretend iPhone (test/pretend-iphone.mjs): an alert about a hard place
// that is no longer true, reminders already on the lock screen, and a backup file that was chosen. Found by the second
// attack on the app, December 23, 2026.
//   node test/iphone-test.mjs      (after a build; part of `npm test`)
// Desktop Chromium, muted, with made-up people and places. Not a phone. No call or text is made, and Messages never opens.
import { counter, serve, pagePath, safetyFrame, openPanel, openSettings, tab } from './helpers.mjs';
import { openBrowser } from './quiet.mjs';
import { pretendIphone } from './pretend-iphone.mjs';

const { check, tally } = counter();
const { base, close } = await serve();
const browser = await openBrowser();
const PLACE = 'Made-up Quay';
const DUE = { placeId: 'quay', placeName: PLACE, since: 1000, minutes: 10 };
const WORDS = 'Walk with Marisol';
const SAVED = {
  'tidelight.agegroup.v1': 'adult',
  'tidelight.onboarding': '{"completed":true,"setupCelebrated":true}',
  'tidelight.settings': JSON.stringify({ remindersOn: true, reminderWords: WORDS }),
  'tidelight.places.v1': JSON.stringify({ enabled: true, places: [{ id: 'quay', name: PLACE, latitude: 40, longitude: -100, radius: 150 }], contacts: [{ name: 'Made-up Sam', phone: '555-0100' }], dwellMinutes: 10, message: 'Made-up message', showPlaceOnLockScreen: false }),
};
const outside = [];
async function open(lang, { state = {}, address = pagePath(lang), saved = {} } = {}) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce', serviceWorkers: 'block' });
  await context.route((url) => !url.href.startsWith(base), (route) => { outside.push(route.request().url()); return route.abort(); });
  await pretendIphone(context, { ...SAVED, ...saved, 'tidelight.language': lang }, state);
  const page = await context.newPage();
  const errors = [];
  page.setDefaultTimeout(6000);
  page.on('pageerror', (error) => errors.push(String(error)));
  await page.clock.install();
  await page.goto(base + address);
  if (address.startsWith(pagePath(lang))) await page.waitForSelector('html.app-ready');
  return { context, page, errors, done: async () => { check(!errors.length, 'no errors ' + errors.join(' ')); await context.close(); } };
}
const see = (page, state) => page.evaluate((s) => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => s }); document.dispatchEvent(new Event('visibilitychange')); }, state);
const wait = (page, seconds) => page.clock.runFor(seconds * 1000);
const asked = (page, method) => page.evaluate((m) => window.phone.asked(m).map((call) => call.options), method);
const alertUp = (page) => page.isVisible('#app-place-alert');
const seconds = async (page) => Number(await page.textContent('.app-alert-seconds'));
// The phone says an alert is due while the app is open, and the person leaves the app `after` that many seconds.
async function alertThenAway(page, after = 3) {
  await page.evaluate((due) => { window.phone.due = due; window.phone.tell('placeAlert', due); }, DUE);
  await page.waitForSelector('#app-place-alert');
  await wait(page, after);
  await see(page, 'hidden');
}
const back = async (page, due) => { await page.evaluate((d) => { window.phone.due = d; }, due); await see(page, 'visible'); await wait(page, 0.1); };

for (const lang of ['en', 'es']) {
  console.log(`\nAn alert, and the person has left the place before coming back to the app (${lang})`);
  {
    const { page, done } = await open(lang);
    await alertThenAway(page);
    check((await asked(page, 'alertOpened')).length === 1, 'the phone is asked where it is once, when the alert opens');
    await wait(page, 60);
    check((await asked(page, 'composeMessage')).length === 0, 'the countdown doesn\'t run out while the app isn\'t on screen');
    await back(page, null);
    check(!(await alertUp(page)) && !(await page.evaluate((place) => document.body.innerText.includes(place), PLACE)), 'the phone says there is no alert: it is put away');
    await wait(page, 60);
    check((await asked(page, 'composeMessage')).length === 0 && (await asked(page, 'acknowledgeAlert')).length === 0, 'and no message to their people opens by itself, nor is anything answered');
    check((await safetyFrame(page)).length === 0, 'the safety frame is whole');
    await done();
  }

  console.log(`\nAn alert that is still true (${lang})`);
  {
    const { page, done } = await open(lang);
    await alertThenAway(page, 5);
    const left = await seconds(page);
    await back(page, DUE);
    check(await alertUp(page) && left === 25 && (await seconds(page)) === left, 'the alert is still there, and the countdown goes on from where it was');
    check(await page.isVisible('#app-place-alert a[href="tel:988"]') && await page.isVisible('#app-place-alert a[href="tel:911"]'), 'with 988 and 911 on it');
    await wait(page, 26);
    check((await asked(page, 'composeMessage')).length === 1, 'at the end of it the message opens, once');
    await wait(page, 1);
    const answered = await asked(page, 'acknowledgeAlert');
    check(answered.length === 1 && answered[0].placeId === 'quay' && !answered[0].okay && await page.isVisible('.app-alert-sent'), 'and the alert is answered, for that place');
    await done();
  }

  console.log(`\nA phone that can't say, or doesn't answer (${lang})`);
  for (const due of ['error', 'empty', 'silent']) {
    const { page, done } = await open(lang);
    await alertThenAway(page);
    await back(page, due);
    check(await alertUp(page) && await page.isVisible('.app-alert-okay'), `${due}: the alert stays`);
    await wait(page, 32);
    check((await asked(page, 'composeMessage')).length === 1, `${due}: and its countdown still ends, three seconds late at the most`);
    await done();
  }

  console.log(`\nWhile Messages is open (${lang})`);
  {
    const { page, done } = await open(lang);
    await page.evaluate(() => { window.phone.messages = 'open'; });
    await page.evaluate((due) => { window.phone.due = due; window.phone.tell('placeAlert', due); }, DUE);
    await page.click('.app-alert-send');
    await page.click('.app-alert-send');
    await wait(page, 1);
    check((await asked(page, 'composeMessage')).length === 1, 'a second quick tap on Send asks for nothing more');
    await see(page, 'hidden');
    await back(page, null);
    check(await alertUp(page), 'the alert isn\'t put away under it');
    // Another place's alert comes up meanwhile.
    await page.evaluate(() => window.phone.tell('placeAlert', { placeId: 'pier', placeName: 'Made-up Pier', since: 2000, minutes: 10 }));
    await wait(page, 1);
    await page.evaluate(() => window.phone.endMessages('sent'));
    await wait(page, 1);
    const answered = await asked(page, 'acknowledgeAlert');
    check(answered.length === 1 && answered[0].placeId === 'quay', 'when it closes, the place the message was about is answered');
    check(await page.isVisible('.app-alert-okay') && !(await page.isVisible('.app-alert-sent')) && (await page.textContent('.app-alert-place')) === 'Made-up Pier', 'and the other place\'s alert still waits for its own answer');
    await done();
  }

  console.log(`\n"I'm okay" before Messages has opened, and Send again after closing it (${lang})`);
  {
    const { page, done } = await open(lang);
    await page.evaluate(() => { window.phone.messages = 'open'; });
    await page.evaluate((due) => { window.phone.tell('placeAlert', due); }, DUE);
    await page.click('.app-alert-send');
    await page.click('.app-alert-okay');
    await wait(page, 0.1);
    check((await asked(page, 'acknowledgeAlert'))[0].okay === true, 'the phone is told it was "I\'m okay", so it doesn\'t open the message after that');
    await page.evaluate(() => window.phone.endMessages('cancelled'));
    await wait(page, 0.1);
    check(await page.isVisible('.app-alert-okay-done') && !(await page.isVisible('.app-alert-cancelled')), 'and the page says that, and nothing else');
    await page.evaluate((due) => { window.phone.tell('placeAlert', due); }, { ...DUE, since: 5000 });
    await page.click('.app-alert-send');
    await wait(page, 0.1);
    await page.evaluate(() => window.phone.endMessages('cancelled'));
    await page.waitForSelector('.app-alert-cancelled');
    await page.click('.app-alert-send');
    await wait(page, 0.1);
    await page.evaluate(() => window.phone.endMessages('sent'));
    await page.waitForSelector('.app-alert-sent');
    check((await asked(page, 'composeMessage')).length === 3 && !(await page.isVisible('.app-alert-cancelled')), 'closed without sending, it can be sent from there at once, and the page says it was');
    await done();
  }

  // Third round, December 23, 2026: one visit is one alert, whatever brings it, and one word leads to one thing.
  const LAUNCH = '#app-place-alert';
  const SEND = LAUNCH + '-send';
  const count = async (page, method) => (await asked(page, method)).length;
  const launch = (page, word) => page.evaluate((w) => { window.phone.word = w; window.dispatchEvent(new CustomEvent('tidelight-launch', { detail: w })); }, word);
  const NOTHING_SENT = '.app-alert-cancelled';

  console.log(`\n"Send my message" on the notification, with the app closed (${lang})`);
  for (const after of [10, 45]) {
    const { page, done } = await open(lang, { state: { due: DUE, untold: DUE, word: SEND, 'word-about': DUE.since, messages: 'open' } });
    await wait(page, 0.8);
    // An app from before this was mended told the page all of it again, once it was ready, and rang a second time.
    await launch(page, SEND);
    await page.evaluate((due) => { window.phone.tell('placeAlert', due); }, DUE);
    await launch(page, LAUNCH);
    await wait(page, after);
    await page.evaluate(() => window.phone.endMessages('sent'));
    await wait(page, 1);
    const said = await page.isVisible('.app-alert-sent') && !(await page.isVisible(NOTHING_SENT)) && !(await page.isVisible('.app-alert-countdown'));
    await wait(page, 60);
    check(said && (await count(page, 'composeMessage')) === 1 && await page.isVisible('.app-alert-sent'), `sent after ${after} seconds: Messages opened once, and the page says it was sent and nothing else`);
    // Send again, and closed without sending. The first message did go out.
    await page.click('.app-alert-send');
    await wait(page, 0.2);
    await page.evaluate(() => window.phone.endMessages('cancelled'));
    await wait(page, 0.2);
    check((await count(page, 'composeMessage')) === 2 && await page.isVisible('.app-alert-sent') && !(await page.isVisible(NOTHING_SENT)), `sent after ${after} seconds: a second message that is closed doesn't undo that`);
    await done();
  }

  console.log(`\n"Send my message" on the notification, with Get Help open (${lang})`);
  {
    const { page, done } = await open(lang, { address: lang === 'es' ? 'es/obtener-ayuda/' : 'get-help/', state: { messages: 'open' } });
    // What the phone does: keeps the alert and the word for the page, and opens the check-in page at that word.
    await page.evaluate(([due, word]) => { window.phone.due = due; window.phone.tell('placeAlert', due); window.phone.word = word; }, [DUE, SEND]);
    await page.goto(base + pagePath(lang));
    await page.waitForSelector('html.app-ready');
    await wait(page, 1);
    check((await count(page, 'composeMessage')) === 1, 'Messages opens, once');
    check(!(await page.isVisible('.app-alert-nobody')) && (await page.textContent('.app-alert-names')) === 'Made-up Sam', 'the alert under it names the people, who were read first');
    check((await page.evaluate(() => window.phone.word + location.hash)) === '', 'the word is gone from the phone, and isn\'t in the address');
    await page.evaluate((due) => { window.phone.tell('placeAlert', due); }, DUE);
    await launch(page, LAUNCH);
    await wait(page, 45);
    check((await count(page, 'composeMessage')) === 1 && !(await page.isVisible(NOTHING_SENT)), '45 seconds in Messages, and the phone tells of the same visit again: nothing opens, and nothing says "nothing was sent"');
    await page.evaluate(() => window.phone.endMessages('sent'));
    await see(page, 'visible');
    await wait(page, 1);
    check(await page.isVisible('.app-alert-sent') && !(await page.isVisible(NOTHING_SENT)), 'sent: the page says so');
    check((await count(page, 'acknowledgeAlert')) === 1, 'and the alert is answered');
    await wait(page, 60);
    check((await count(page, 'composeMessage')) === 1 && await page.isVisible('.app-alert-sent'), 'a minute later nothing has changed');
    await done();
  }

  console.log(`\nThe app opened with an alert due, and the phone telling of it again (${lang})`);
  {
    const { page, done } = await open(lang, { state: { due: DUE, messages: 'open' } });
    await wait(page, 5);
    const left = await seconds(page);
    await page.evaluate((due) => { window.phone.tell('placeAlert', due); }, DUE);
    await launch(page, LAUNCH);
    await wait(page, 0.2);
    check(left < 30 && (await seconds(page)) === left && (await count(page, 'alertOpened')) === 1, 'the countdown goes on from where it was, and the alert isn\'t drawn again');
    check((await page.evaluate(() => window.phone.word)) === '', 'the word is taken off the phone');
    await launch(page, SEND);
    await wait(page, 0.2);
    check((await count(page, 'composeMessage')) === 1, '"Send my message" on the notification opens Messages with the alert already on screen');
    await launch(page, SEND);
    await wait(page, 5);
    check((await count(page, 'composeMessage')) === 1, 'the same word again, with Messages open, opens nothing');
    await page.click('.app-alert-send');
    await wait(page, 1);
    check((await count(page, 'composeMessage')) === 2 && !(await page.isVisible(NOTHING_SENT)) && (await count(page, 'acknowledgeAlert')) === 0, 'nor is Send, tapped again while it is open, taken for "nothing was sent"');
    await page.evaluate(() => window.phone.endMessages('sent'));
    await wait(page, 0.2);
    check(await page.isVisible('.app-alert-sent'), 'sent: the page says so');
    // Later, another visit. The page is loaded again, as after Get Help, and nothing was tapped on its notification.
    await page.evaluate((due) => { window.phone.due = due; }, { ...DUE, since: 9000 });
    await page.reload();
    await page.waitForSelector('html.app-ready');
    await wait(page, 5);
    check((await count(page, 'composeMessage')) === 0 && await page.isVisible('.app-alert-countdown') && await page.isVisible('.app-alert-okay'), 'the next visit\'s alert counts down, with "I\'m okay" on it: the old word isn\'t used again');
    await done();
  }

  console.log(`\nAn old "Send my message" that nothing used, and another visit (${lang})`);
  {
    const { page, done } = await open(lang, { state: { due: { ...DUE, since: 9000 }, word: SEND, 'word-about': DUE.since } });
    await wait(page, 5);
    check((await count(page, 'composeMessage')) === 0 && (await seconds(page)) < 30 && await page.isVisible('.app-alert-countdown') && await page.isVisible('.app-alert-okay'), 'the alert counts down, with "I\'m okay" on it, and Messages doesn\'t open');
    await done();
  }

  console.log(`\nThe person has left, but the phone finds out only after the app has opened (${lang})`);
  for (const how of ['the phone tells the page', 'the page asks at the end']) {
    const { page, done } = await open(lang, { state: { due: DUE } });
    await wait(page, 1);
    const up = await alertUp(page);
    await page.evaluate((tell) => { window.phone.due = null; if (tell) window.phone.tell('placeAlertOver', {}); }, how === 'the phone tells the page');
    await wait(page, how === 'the phone tells the page' ? 0.2 : 32);
    check(up && !(await alertUp(page)), `${how}: the alert is put away`);
    await wait(page, 60);
    check((await count(page, 'composeMessage')) === 0 && (await count(page, 'acknowledgeAlert')) === 0, `${how}: Messages never opens by itself, and nothing is answered`);
    await done();
  }
  for (const due of ['error', 'empty', 'silent']) {
    const { page, done } = await open(lang, { state: { due: DUE } });
    await wait(page, 5);
    await page.evaluate((d) => { window.phone.due = d; }, due);
    await wait(page, 29);
    check((await count(page, 'composeMessage')) === 1, `${due}: a phone that can't say changes nothing, and Messages opens three seconds late at the most`);
    await done();
  }
  {
    const { page, done } = await open(lang, { state: { due: DUE } });
    await wait(page, 1);
    await page.click('.app-alert-okay');
    await page.evaluate(() => window.phone.tell('placeAlertOver', {}));
    await wait(page, 0.2);
    check(await page.isVisible('.app-alert-okay-done'), 'an alert that has been answered isn\'t taken away');
    await done();
  }

  console.log(`\nThe phone tells of an alert before the page is ready, and then can't say (${lang})`);
  {
    const { page, done } = await open(lang, { state: { due: 'error', untold: DUE } });
    await wait(page, 0.2);
    check(await alertUp(page) && (await page.textContent('.app-alert-names')) === 'Made-up Sam' && await page.isEnabled('.app-alert-send'), 'the alert is shown, with the people and with Send');
    await done();
  }

  console.log(`\nThe phone loads the page again while Messages is open (${lang})`);
  {
    const { page, done } = await open(lang, { state: { due: DUE, messages: 'open' } });
    await page.click('.app-alert-send');
    await wait(page, 0.2);
    await page.reload();
    await page.waitForSelector('html.app-ready');
    await wait(page, 40);
    check((await count(page, 'composeMessage')) === 1 && await alertUp(page) && !(await page.isVisible(NOTHING_SENT)) && (await count(page, 'acknowledgeAlert')) === 0, 'the new page doesn\'t say that nothing was sent, nor answer for the person');
    await page.evaluate(() => { window.phone.endMessages('sent'); window.phone.tell('placeAlertOver', {}); });
    await wait(page, 0.2);
    check(!(await alertUp(page)), 'sent: the phone says it is over, and the alert goes');
    await done();
  }

  console.log(`\n"Save 988 to your contacts" on the website's pages inside the app (${lang})`);
  for (const address of lang === 'es' ? ['es/obtener-ayuda/', 'es/adolescentes/', 'es/tarjeta/', 'es/acerca-de/'] : ['get-help/', 'teens/', 'card/', 'about/']) {
    const { page, done } = await open(lang, { address });
    const files = [];
    page.on('request', (request) => { if (request.url().endsWith('.vcf')) files.push(request.url()); });
    const link = page.locator('a[href$=".vcf"]');
    await link.click();
    await wait(page, 0.2);
    const cards = await asked(page, 'shareContactCard');
    check((await link.count()) === 1 && cards.length === 1 && cards[0].spanish === (lang === 'es') && Object.keys(cards[0]).length === 1, `${address}: the phone is handed the card, by language and nothing else`);
    check(files.length === 0 && page.url() === base + address && await page.isVisible('.crisis-bar a[href="tel:988"]') && await page.isVisible('.crisis-bar a[href="tel:911"]') && await page.isVisible('.crisis-bar .quick-exit'), `${address}: and the page stays, with the crisis strip and Exit`);
    await page.evaluate(() => { window.phone.noCard = true; });
    await Promise.all([page.waitForRequest((request) => request.url().endsWith('.vcf')), link.click(), wait(page, 0.2)]);
    check(files.length === 1 && files[0].startsWith(base), `${address}: a phone that can't is left with the link`);
    await done();
  }

  // Reminders come up on the lock screen, with an alert about a place and the appointment's reminder among them.
  const onLockScreen = (page) => page.evaluate(() => {
    window.phone.shown = window.phone.waiting.slice(0, 3).concat({ id: 205, body: 'Walk with Marisol' }, { id: 299, body: 'Walk with Marisol' }, { id: 297, body: 'A reminder you set.' }, { id: 281, body: 'A reminder you set.' }, { id: 'tidelight.place.quay', body: 'A place alert' });
  });
  const shown = (page) => page.evaluate(() => window.phone.shown.map((n) => n.id));
  const inWords = (page) => page.evaluate((words) => window.phone.shown.concat(window.phone.waiting).filter((n) => n.body === words).length, WORDS);

  console.log(`\nReminders already shown, when the person changes their words (${lang})`);
  {
    const { page, done } = await open(lang);
    await page.waitForFunction(() => window.phone.waiting.length > 3);
    await onLockScreen(page);
    check((await inWords(page)) > 5, 'reminders with the person\'s words are waiting, and on the lock screen');
    await openSettings(page);
    await page.fill('#tl-set-rem-words', lang === 'es' ? 'Regar las plantas' : 'Water the plants');
    await page.click('#tl-set-rem-words-save');
    await page.waitForSelector('#tl-set-rem-words-status:not([hidden])');
    check((await inWords(page)) === 0, 'saving other words takes the old ones off the lock screen');
    check(String(await shown(page)) === '297,281,tidelight.place.quay', 'the alert about a place, and the reminders with fixed words, stay');
    await done();
  }

  console.log(`\nReminders already shown, and Delete everything (${lang})`);
  {
    const { page, done } = await open(lang);
    await page.waitForFunction(() => window.phone.waiting.length > 3);
    await onLockScreen(page);
    await openPanel(page, 'ci-journey');
    await page.click('.ci-erase-start');
    await page.click('.ci-erase-yes');
    await page.waitForFunction(() => { const line = document.querySelector('.ci-erase-done'); return line.getClientRects().length && line.textContent.trim(); });
    check((await inWords(page)) === 0 && (await shown(page)).length === 0, 'when it says deleted, none of the app\'s notifications is on the lock screen');
    await done();
  }

  // The three below were seen in the iPhone Simulator, December 23, 2026.
  console.log(`\nWhat became of an alert is said in one place, and in sight (${lang})`);
  for (const height of [844, 568]) {
    const { page, done } = await open(lang, { state: { messages: 'cancelled' } });
    await page.setViewportSize({ width: height === 844 ? 390 : 320, height });
    await page.evaluate((due) => { window.phone.due = due; window.phone.tell('placeAlert', due); }, DUE);
    await page.waitForSelector('#app-place-alert');
    const gaps = () => page.$$eval('#app-place-alert > *', (all) => { const seen = all.filter((el) => el.getClientRects().length).map((el) => el.getBoundingClientRect()); return Math.min(...seen.slice(1).map((r, i) => r.top - seen[i].bottom)); });
    const inSight = (line) => page.$eval(line, (el) => { const r = el.getBoundingClientRect(); const top = document.querySelector('.crisis-bar').getBoundingClientRect().bottom; const end = document.querySelector('#tl-tabbar').getBoundingClientRect().top; return r.top >= top - 1 && r.bottom <= end + 1; });
    const answers = () => page.$$eval('.app-alert-okay-done, .app-alert-sent, .app-alert-cancelled, .app-alert-fallback', (all) => all.filter((el) => el.getClientRects().length).length);
    check(await gaps() >= 12, `its lines, boxes and buttons stand apart at ${height} (${await gaps()})`);
    await page.click('.app-alert-send');
    await page.waitForSelector('.app-alert-cancelled');
    check(await inSight('.app-alert-cancelled') && await page.isVisible('.app-alert-okay'), `closed without sending: the line that says so is in sight at ${height}`);
    await page.click('.app-alert-okay');
    await page.waitForSelector('.app-alert-okay-done');
    check(await answers() === 1 && !(await page.isVisible('.app-alert-intro')), `"I'm okay": one answer, and no question beside it at ${height}`);
    check(await inSight('.app-alert-okay-done') && await page.isVisible('.app-alert-crisis') && await page.isVisible('.app-alert-close'), `it is in sight, with the three crisis lines and Close still there at ${height}`);
    await done();
  }

  console.log(`\nClosing an alert goes back to where the person was (${lang})`);
  for (const [what, end] of [['Close', async (page) => { await page.click('.app-alert-okay'); await page.click('.app-alert-close'); }], ['the phone says it is over', async (page) => { await page.evaluate(() => { window.phone.due = { none: true }; window.phone.tell('placeAlertOver', {}); }); }]]) {
    const { page, done } = await open(lang);
    await tab(page, 'meditate');
    await page.evaluate(() => window.scrollTo({ top: 240, behavior: 'instant' }));
    const was = await page.evaluate(() => window.scrollY);
    await page.evaluate((due) => { window.phone.due = due; window.phone.tell('placeAlert', due); }, DUE);
    await page.waitForSelector('#app-place-alert');
    check((await page.evaluate(() => window.scrollY)) > was + 200, 'the alert is brought into sight at once');
    await end(page);
    await page.waitForSelector('#app-place-alert', { state: 'hidden' });
    const now = await page.evaluate(() => ({ top: window.scrollY, on: document.activeElement.id || document.activeElement.localName }));
    check(was > 100 && Math.abs(now.top - was) < 2 && now.on !== 'body', `${what}: the page is where it was (${was}, ${now.top}), and VoiceOver goes on from there (${now.on})`);
    await done();
  }

  console.log(`\nAn alert that was answered and left open goes with its place (${lang})`);
  for (const [what, take] of [['its place is removed', '.app-place-remove'], ['places are turned off', '.app-places-on']]) {
    const { page, done } = await open(lang);
    await page.evaluate((due) => { window.phone.due = due; window.phone.tell('placeAlert', due); }, DUE);
    await page.waitForSelector('#app-place-alert');
    // One that still waits for an answer, with its three crisis lines, never goes for a change to the places.
    const answer = what === 'places are turned off';
    if (answer) await page.click('.app-alert-okay');
    check((await page.textContent('.app-alert-names')) === '' === answer, answer ? 'answered: the names of the people are off the page' : 'not answered: the people are named');
    if (!answer) {
      await tab(page, 'location');
      await page.click(take);
      check(await alertUp(page) && await page.isVisible('.app-alert-crisis'), 'not answered yet: it stays, whatever happens to its place');
      await page.click('.app-alert-okay');
      await page.click('.app-alert-close');
    } else {
      await tab(page, 'location');
      await page.click(take);
      await page.waitForTimeout(100);
      check(!(await alertUp(page)) && (await page.textContent('#app-place-alert')).includes(PLACE) === false, `answered: it goes when ${what}`);
    }
    await done();
  }

  console.log(`\nA long summary for an appointment: the first tap on Share counts (${lang})`);
  {
    const { page, done } = await open(lang, { saved: { 'tidelight.log.v1': JSON.stringify(Array.from({ length: 120 }, (_, i) => ({ t: new Date(Date.now() - (i / 4) * 86400000).toISOString(), slot: 'morning', feeling: 'Okay', needs: [], tags: ['Sleep', 'Work'], kind: 'quick', mood: 3, note: 'made-up words' }))) } });
    await tab(page, 'checkin');
    await page.click('#tl-checkin-summary');
    await page.locator('input[name="tl-summary-days"]').last().evaluate((choice) => choice.click());
    await page.click('#tl-summary-ask');
    await page.keyboard.type('Made-up question');
    const long = await page.$eval('#tl-summary-preview', (el) => el.textContent.length);
    // Down to Share as a thumb goes: what is on the way is drawn as it comes, and moves the button a little each time.
    for (let i = 0; i < 40; i += 1) {
      await page.$eval('#tl-summary-share', (el) => window.scrollBy({ top: el.getBoundingClientRect().top - 400, behavior: 'instant' }));
      await page.waitForTimeout(30);
    }
    const at = await page.locator('#tl-summary-share').boundingBox();
    await page.mouse.click(at.x + at.width / 2, at.y + at.height / 2); // one tap, where the button is: nothing scrolls to it
    await page.waitForTimeout(200);
    check(long > 5000 && at.y > 100 && at.y < 740 && (await asked(page, 'shareFile')).length === 1, `${long} characters: shared on the first tap`);
    await done();
  }

  console.log(`\nA phone that can't watch places (${lang})`);
  {
    const { page, done } = await open(lang, { state: { cannotWatch: true } });
    await tab(page, 'location');
    await page.waitForSelector('.app-places-unavailable');
    check(await page.$$eval('.app-places-perm-state [data-auth], .app-places-allow', (all) => all.every((el) => !el.getClientRects().length)), 'it says so, and nothing beside it says that places can be noticed');
    await done();
  }

  console.log(`\nA backup file that was chosen (${lang})`);
  {
    const { page, done } = await open(lang);
    await openSettings(page);
    const cleared = async () => (await asked(page, 'closeScreens')).length;
    const give = (text) => page.setInputFiles('#tl-set-restore-file', { name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(text) });
    const before = await cleared();
    await give('just some words');
    await page.waitForSelector('#tl-set-restore-note:not([hidden])');
    check((await cleared()) === before + 1, 'not a backup: the phone\'s copy of it is cleared all the same');
    await give(JSON.stringify({ kind: 'tidelight-backup', version: 1, schema: 1, made: '2026-12-01T00:00:00.000Z', data: { 'tidelight.letter.v1': '{"text":"made-up words"}' } }));
    await page.waitForSelector('#tl-set-restore-ask:not([hidden])');
    check((await cleared()) === before + 2, 'a backup: its copy is cleared before the person has answered');
    await page.click('#tl-set-restore-no');
    await done();
  }
}
console.log('\nRestoring another backup: the reminders from before go with what they were about');
for (const lang of ['en', 'es']) {
  const settings = (words) => ({ 'tidelight.settings': JSON.stringify({ remindersOn: true, reminderWords: words }) });
  const pushTo = (page, name) => page.evaluate((to) => { const b = document.createElement('button'); b.setAttribute('data-tl-push', to); document.querySelector('#tl-app').append(b); b.click(); b.remove(); }, name);
  const theirs = await open(lang, { saved: { ...settings('Water the made-up fern'), 'tidelight.good.v1': JSON.stringify({ days: [{ day: '2026-12-20', things: ['made up'] }] }) } });
  await pushTo(theirs.page, 'settings');
  await theirs.page.click('#tl-set-backup-make');
  await wait(theirs.page, 1);
  await theirs.page.waitForFunction(() => window.phone.asked('shareFile').length > 0);
  const file = await theirs.page.evaluate(() => window.phone.asked('shareFile').pop().options.text);
  await theirs.done();
  const at = (id, body) => ({ id, title: 'Tidelight', body, schedule: { at: new Date(Date.now() + 3 * 864e5).toISOString() } });
  const { page, done } = await open(lang, { saved: settings('A made-up walk'), state: { waiting: [at(297, 'visit'), at(298, 'follow')], shown: [at(201, 'A made-up walk'), at(297, 'visit')] } });
  const held = () => page.evaluate(() => ({ timed: window.phone.waiting.filter((n) => n.id === 297 || n.id === 298).length, words: [...new Set(window.phone.waiting.filter((n) => n.id < 280).map((n) => n.body))], shown: window.phone.shown.length }));
  const before = await held();
  await pushTo(page, 'settings');
  await page.setInputFiles('#tl-set-restore-file', { name: 'made-up.json', mimeType: 'application/json', buffer: Buffer.from(file) });
  await page.waitForSelector('#tl-set-restore-ask:not([hidden])');
  await page.evaluate(() => { window.earlier = true; });
  await page.click('#tl-set-restore-yes');
  await page.waitForFunction(() => !window.earlier);
  await page.waitForSelector('html.app-ready');
  await wait(page, 2);
  await page.waitForTimeout(300);
  const after = await held();
  check(before.timed === 2 && before.shown === 2 && after.timed === 0 && after.shown === 0, `${lang}: the two set for a time and those on the lock screen are taken back (${JSON.stringify(after)})`);
  check(after.words.length > 0 && !after.words.includes('A made-up walk') && after.words.includes('Water the made-up fern'), `${lang}: the check-in reminders of the file that was given back are set, in its own words`);
  await done();
}
check(outside.length === 0, 'nothing was requested from outside the app');

await browser.close();
await close();
console.log(`\n${tally.passes} passed, ${tally.failures} failed. Desktop Chromium with a pretend iPhone around the page; not a phone. No call, text, or chat was started.`);
process.exit(tally.failures ? 1 : 0);
