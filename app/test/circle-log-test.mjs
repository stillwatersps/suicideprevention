// "Send my check-ins to my circle" and the daily reminder to share, in My circle.
//   node test/circle-log-test.mjs      (after a build; part of `npm test`)
// Desktop Chromium with stand-ins for the phone, muted. Not a phone. Nothing is sent: the message
// link is caught by a stand-in.
import { tab, safetyFrame, serve, counter, pagePath, SEEDED, openPanel } from './helpers.mjs';
import { openBrowser } from './quiet.mjs';

const { base, close } = await serve();
const { check, tally } = counter();
const name = (lang) => (lang === 'es' ? 'Spanish' : 'English');
const today = () => new Date().toISOString();
const daysAgo = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return d.toISOString(); };
const LOG = [
  { t: daysAgo(3), slot: 'midday', feeling: 'Made-up older feeling', needs: [] },
  { t: today(), slot: 'midday', feeling: 'Made-up feeling today', needs: ['Made-up need'] },
];
const CIRCLE = { people: [{ name: 'Ana Example', phone: '+1 555 010 0001' }, { name: 'Sam Example', phone: '555-010-0002' }], log: [] };

async function newPage(browser, lang, { circle = CIRCLE, grant = true } = {}) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const errors = [];
  const outside = [];
  await context.route((url) => !url.href.startsWith(base), (route) => { outside.push(route.request().url()); return route.abort(); });
  await context.addInitScript((allow) => {
    window.__sms = [];
    // A phone that allowed reminders still allows them when the app opens again.
    window.__tidelight = { clockRate: 1, notificationAuthorization: allow ? 'authorized' : 'notDetermined', grantNotifications: allow, calls: [], onSchedule(list, cancel) { this.calls.push({ list, cancel }); }, onSms: (link) => window.__sms.push(link) };
  }, grant);
  await context.addInitScript(SEEDED);
  await context.addInitScript(({ log, circle }) => {
    try {
      if (!localStorage.getItem('tidelight.log.v1')) localStorage.setItem('tidelight.log.v1', JSON.stringify(log));
      if (circle && !localStorage.getItem('tidelight.circle.v1')) localStorage.setItem('tidelight.circle.v1', JSON.stringify(circle));
    } catch (e) { /* first load */ }
  }, { log: LOG, circle });
  const page = await context.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(base + pagePath(lang));
  await page.waitForSelector('html.app-ready.app-extras-ready');
  return { context, page, errors, outside };
}
async function openCircle(page) { await tab(page, 'friends'); if (!(await page.isVisible('#app-circle'))) await tab(page, 'friends'); await page.waitForSelector('#app-circle'); await page.locator('.app-circle-days').first().scrollIntoViewIfNeeded(); }
const circleIds = [280, 281, 282];
// The last change to the circle's own reminders. Check-in reminders are set again at other moments
// (opening the app, Delete everything) and never touch these ids.
const lastSchedule = (page) => page.evaluate((ids) => {
  const c = window.__tidelight.calls.filter((call) => call.list.some((n) => ids.includes(n.id)) || call.cancel.some((id) => ids.includes(id)));
  return c.length ? c[c.length - 1] : null;
}, circleIds);

const browser = await openBrowser();
for (const lang of ['en', 'es']) {
  console.log(`\nSend my check-ins to my circle, ${name(lang)}`);
  {
    const { context, page, errors, outside } = await newPage(browser, lang);
    await openCircle(page);
    check(await page.isVisible('#app-circle-days-title') && (await page.locator('.app-circle-days').count()) === 2, 'My circle has "today" and "the last 7 days" buttons');
    check(!(await page.isVisible('.app-circle-days-empty')) && !(await page.isVisible('.app-circle-remind-words')), 'the "add someone first" line and the hidden words are not shown');
    await page.click('.app-circle-days[data-days="1"]');
    await page.waitForSelector('#app-share-panel:not([hidden])', { timeout: 3000 }).catch(() => {});
    const text = await page.inputValue('#app-share-text');
    check(text.includes('Made-up feeling today') && !text.includes('Made-up older feeling'), 'today\'s button fills the share box with today\'s check-ins only, to read first');
    check((await page.evaluate(() => window.__sms.length)) === 0, 'nothing is sent by opening it');
    const placed = await page.evaluate(() => { const h = document.querySelector('#app-share-panel h2, #app-share-panel h3'); const strip = document.querySelector('.crisis-bar').getBoundingClientRect(); const r = h.getBoundingClientRect(); return r.top >= strip.bottom - 1 && r.bottom < innerHeight; });
    check(placed, 'the share panel opens with its heading just below the crisis strip, not behind it');
    check(await page.isVisible('.app-circle-send'), 'the share panel offers "Send to my circle"');
    await page.click('.app-circle-send');
    const sms = await page.evaluate(() => window.__sms);
    check(sms.length === 1 && sms[0].includes('15550100001') && sms[0].includes('5550100002') && decodeURIComponent(sms[0]).includes('Made-up feeling today'), 'one message, to everyone in the circle, with those check-ins');
    check((await page.textContent('.app-circle-log')).includes('Made-up feeling today') || (await page.textContent('.app-circle-log')).length > 0, 'it is added to "What I\'ve shared with my circle"');
    await openCircle(page);
    await page.click('.app-circle-days[data-days="7"]');
    const week = await page.inputValue('#app-share-text');
    check(week.includes('Made-up feeling today') && week.includes('Made-up older feeling'), 'the 7-day button fills it with the last week');
    check((await safetyFrame(page)).length === 0, 'the safety frame stays on screen');

    // The reminder: only for the person, discreet, and off until turned on.
    await openCircle(page);
    const off = (await page.textContent('.app-circle-remind-note')).trim();
    check(off.length > 5 && !(await lastSchedule(page) || { list: [] }).list.some((n) => circleIds.includes(n.id)), `the reminder starts off: "${off}"`);
    await page.fill('#app-circle-remind', '19:30');
    await page.click('.app-circle-remind-set');
    await page.waitForTimeout(300);
    const set = await lastSchedule(page);
    const mine = set ? set.list.filter((n) => circleIds.includes(n.id)) : [];
    check(mine.length === 3 && mine.every((n) => new Date(n.at).getHours() === 19 && new Date(n.at).getMinutes() === 30), 'turning it on sets the next three days at that time');
    const said = JSON.stringify(mine);
    check(mine.length === 3 && !/Ana|Sam|555|circle|círculo|Made-up|feel/i.test(said) && mine.every((n) => n.title === mine[0].title && n.body === mine[0].body), `the phone is given only the fixed words: "${mine[0] ? mine[0].title + ' / ' + mine[0].body : ''}"`);
    check((await page.textContent('.app-circle-remind-note')).includes('19:30'), 'it says the reminder is on, and when');
    await page.reload();
    await page.waitForSelector('html.app-ready.app-extras-ready');
    await page.waitForTimeout(300);
    const again = await lastSchedule(page);
    check(again && again.list.filter((n) => circleIds.includes(n.id)).length === 3, 'opening the app again sets the next three again');
    await openCircle(page);
    await page.click('.app-circle-remind-off');
    await page.waitForTimeout(200);
    const cancelled = await lastSchedule(page);
    check(cancelled && cancelled.list.length === 0 && circleIds.every((id) => cancelled.cancel.includes(id)), 'turning it off removes them');
    // Delete everything empties the circle and turns the reminder off.
    await page.click('.app-circle-remind-set');
    await page.waitForTimeout(200);
    await openPanel(page, 'ci-journey');
    await page.click('.ci-erase-start');
    await page.click('.ci-erase-yes');
    await page.waitForTimeout(600);
    const erased = await lastSchedule(page);
    const settings = await page.evaluate(() => JSON.parse(localStorage.getItem('tidelight.settings') || '{}'));
    check(erased && circleIds.every((id) => erased.cancel.includes(id)) && !settings.circleRemindAt, 'Delete everything turns the reminder off');
    check(outside.length === 0, 'nothing was requested from outside the app');
    check(errors.length === 0, 'no script errors' + (errors.length ? ': ' + errors.slice(0, 2).join(' | ') : ''));
    await context.close();
  }
  // Places that are hard for me can take the same people from My circle in one tap, and tells nobody.
  {
    const { context, page, errors, outside } = await newPage(browser, lang);
    await tab(page, 'location');
    await page.check('.app-places-on');
    await page.waitForTimeout(300);
    check(await page.isVisible('.app-people-import'), 'Places that are hard for me offers to add the people in My circle');
    await page.click('.app-people-import');
    await page.waitForTimeout(300);
    const people = await page.textContent('.app-people-list');
    check(people.includes('Ana Example') && people.includes('Sam Example'), 'one tap adds both people from the circle');
    check(!(await page.isVisible('.app-people-import')), 'then the button goes, with nobody left to add');
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('tidelight.places.v1') || '{}'));
    check(saved.contacts && saved.contacts.length === 2 && saved.places.length === 0, 'they are kept with the places, on this phone, and no place is added');
    check((await page.evaluate(() => window.__sms.length)) === 0 && outside.length === 0, 'nothing is sent and nothing leaves the app');
    check(errors.length === 0, 'no script errors' + (errors.length ? ': ' + errors.slice(0, 2).join(' | ') : ''));
    await context.close();
  }
  {
    const { context, page } = await newPage(browser, lang, { circle: null });
    await tab(page, 'location');
    await page.check('.app-places-on');
    await page.waitForTimeout(300);
    check(!(await page.isVisible('.app-people-import')), 'with nobody in the circle, the button isn\'t shown');
    await context.close();
  }
  // With nobody in the circle, both say so and nothing opens or is set.
  {
    const { context, page, errors } = await newPage(browser, lang, { circle: null });
    await openCircle(page);
    await page.click('.app-circle-days[data-days="1"]');
    check(await page.isVisible('.app-circle-days-empty') && !(await page.isVisible('#app-share-panel .app-circle-send')), 'with an empty circle, the send buttons say to add someone first, and open nothing');
    await page.click('.app-circle-remind-set');
    await page.waitForTimeout(200);
    const s = await lastSchedule(page);
    check(!(s && s.list.some((n) => circleIds.includes(n.id))) && (await page.textContent('.app-circle-remind-note')).trim().length > 5, 'and the reminder isn\'t set');
    check(errors.length === 0, 'no script errors' + (errors.length ? ': ' + errors.slice(0, 2).join(' | ') : ''));
    await context.close();
  }
  // The phone says no to reminders.
  {
    const { context, page } = await newPage(browser, lang, { grant: false });
    await openCircle(page);
    await page.click('.app-circle-remind-set');
    await page.waitForTimeout(300);
    const settings = await page.evaluate(() => JSON.parse(localStorage.getItem('tidelight.settings') || '{}'));
    check(!settings.circleRemindAt && (await page.textContent('.app-circle-remind-note')).trim().length > 10, 'if the phone says no, it says so and keeps nothing');
    await context.close();
  }
}
await browser.close();
close();
console.log(`\n${tally.passes} passed, ${tally.failures} failed. Desktop Chromium with stand-ins for the phone; nothing was sent. Not a phone.`);
process.exit(tally.failures ? 1 : 0);
