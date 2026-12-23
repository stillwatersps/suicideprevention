// Midnight, the two clock changes, the new year, a leap day, and a phone carried to another time zone.
//   node test/clock-test.mjs      (after a build; part of `npm test`)
// Desktop Chromium with a pretend clock and time zone, muted. Not a phone, and the computer's own clock isn't touched.
import { counter, serve, pagePath, readStored, tab, SEEDED } from './helpers.mjs';
import { openBrowser } from './quiet.mjs';

const { check, tally } = counter();
const { base, close } = await serve();
const browser = await openBrowser();
const press = (page, sel) => page.evaluate((s) => { const el = Array.from(document.querySelectorAll(s)).find((n) => n.getClientRects().length); if (el) el.click(); return Boolean(el); }, sel);
async function phone(lang, zone, at, storage) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce', serviceWorkers: 'block', timezoneId: zone, storageState: storage });
  const errors = [];
  await context.addInitScript(SEEDED);
  const page = await context.newPage();
  page.on('pageerror', (error) => errors.push(String(error)));
  await page.clock.install({ time: new Date(at) });
  await page.goto(base + pagePath(lang));
  await page.waitForSelector('html.app-ready');
  await page.clock.runFor(1000);
  return { context, page, errors };
}
async function checkIn(page, mood) {
  await tab(page, 'checkin');
  if (!(await page.isVisible('#tl-checkin'))) await tab(page, 'checkin');
  await press(page, '#tl-checkin-quick');
  await page.clock.runFor(600);
  await press(page, '#tl-flow-skip');
  await page.clock.runFor(600);
  await press(page, `#tl-flow-faces [data-value="${mood}"]`);
  await page.clock.runFor(600);
  await press(page, '#tl-flow-done');
  await page.clock.runFor(1500);
}
const todayCount = async (page) => { await tab(page, 'checkin'); if (!(await page.isVisible('#tl-checkin'))) await tab(page, 'checkin'); await page.clock.runFor(500); return page.evaluate(() => document.querySelectorAll('.app-log > li').length); };
const back = async (page) => { await page.evaluate(() => { for (const v of ['hidden', 'visible']) { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => v }); document.dispatchEvent(new Event('visibilitychange')); } delete document.visibilityState; }); await page.clock.runFor(800); };

for (const lang of ['en', 'es']) {
  // [what, zone, before midnight, how long until the next check-in, the two days]
  for (const [what, zone, at, wait, days] of [
    ['an ordinary midnight', 'America/New_York', '2026-12-10T23:57:00-05:00', 8, ['2026-12-10', '2026-12-11']],
    ['the night the clocks go forward', 'America/New_York', '2027-03-13T23:57:00-05:00', 8, ['2027-03-13', '2027-03-14']],
    ['the night the clocks go back', 'America/New_York', '2026-10-31T23:57:00-04:00', 8, ['2026-10-31', '2026-11-01']],
    ['the new year', 'America/Los_Angeles', '2026-12-31T23:57:00-08:00', 8, ['2026-12-31', '2027-01-01']],
    ['a leap day', 'America/Chicago', '2028-02-28T23:57:00-06:00', 8, ['2028-02-28', '2028-02-29']],
    ['the hour that happens twice', 'America/New_York', '2026-11-01T01:30:00-04:00', 60, ['2026-11-01']],
  ]) {
    const { context, page, errors } = await phone(lang, zone, at);
    await checkIn(page, 4);
    const first = await todayCount(page);
    await page.clock.fastForward(wait * 60000);
    await back(page);
    const crossed = await todayCount(page);
    await checkIn(page, 5);
    const log = (await readStored(page, 'tidelight.log.v1')) || [];
    const kept = Object.keys((await readStored(page, 'tidelight.days')) || {}).sort();
    const same = days.length === 1;
    check(first === 1 && crossed === (same ? 1 : 0) && (await todayCount(page)) === (same ? 2 : 1), `${lang}: ${what}: Today starts empty after midnight, and holds only that day's check-ins (${first}, ${crossed})`);
    check(log.length === 2 && days.every((d) => kept.includes(d)) && kept.length === days.length, `${lang}: ${what}: both are kept, on the right days (${kept.join(', ')})`);
    // Opened again on a phone in another time zone, further west: nothing is lost and nothing breaks.
    const west = await phone(lang, 'Pacific/Honolulu', new Date(new Date(at).getTime() + (wait + 10) * 60000).toISOString(), await context.storageState());
    const text = await west.page.evaluate(() => document.body.innerText);
    check(((await readStored(west.page, 'tidelight.log.v1')) || []).length === 2 && !/undefined|NaN|Invalid Date/.test(text) && !west.errors.length && !errors.length, `${lang}: ${what}: opened in another time zone, both are still there` + [...errors, ...west.errors].join(' '));
    await west.context.close();
    await context.close();
  }
  // The clock was wrong (far ahead) for one check-in, then put right.
  const wrong = await phone(lang, 'America/New_York', '2031-05-05T12:00:00-04:00');
  await checkIn(wrong.page, 1);
  const right = await phone(lang, 'America/New_York', '2026-12-15T12:00:00-05:00', await wrong.context.storageState());
  await checkIn(right.page, 4);
  check((await todayCount(right.page)) === 1 && !(((await readStored(right.page, 'tidelight.onboarding')) || {}).quietDay) && !right.errors.length, `${lang}: a clock that was years ahead and put right: today works, and the date left behind is cleared`);
  await wrong.context.close();
  await right.context.close();
}
await browser.close();
close();
console.log(`\n${tally.passes} passed, ${tally.failures} failed. Desktop Chromium with a pretend clock; not a phone.`);
process.exit(tally.failures ? 1 : 0);
