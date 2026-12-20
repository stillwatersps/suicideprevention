// Fewer features (December 20, 2026, a founder's request): what was set aside is gone from every screen, "Finish
// setting up" is in Settings, Home shows one recommendation, and Looking back gathers four ways to look back.
//   node test/fewer-test.mjs      (after a build; part of `npm test`)
// Desktop Chromium with stand-ins for the phone. Not a phone.
import { tab, openSettings, serve, counter, pagePath, SEEDED } from './helpers.mjs';
import { openBrowser } from './quiet.mjs';

const { base, close } = await serve();
const { check, tally } = counter();
const shown = (page, sel) => page.evaluate((s) => Array.from(document.querySelectorAll(s)).some((e) => e.getClientRects().length > 0), sel);
const goHome = async (page) => { await tab(page, 'home'); if (!(await page.isVisible('#tl-home'))) await tab(page, 'home'); };

async function newPage(browser, lang, storage = {}) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const errors = [];
  await context.route((url) => !url.href.startsWith(base), (route) => route.abort());
  // The phone's own hooks for Apple Health and the Lock Screen are there, as on an iPhone: shelved, they still never show.
  await context.addInitScript((stored) => {
    window.__tidelight = { clockRate: 1, onActivity() {}, health: { status: 'notDetermined', written: [], removed: 0 } };
    try { if (!sessionStorage.getItem('seeded')) { Object.keys(stored).forEach((k) => localStorage.setItem(k, stored[k])); sessionStorage.setItem('seeded', '1'); } } catch (e) { /* first load */ }
  }, storage);
  await context.addInitScript(SEEDED);
  const page = await context.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(base + pagePath(lang));
  await page.waitForSelector('html.app-ready');
  return { context, page, errors };
}

const browser = await openBrowser();
for (const lang of ['en', 'es']) {
  console.log(`\nFewer features, ${lang === 'es' ? 'Spanish' : 'English'}`);
  // Streaks were on before: set aside, nothing of them shows anywhere.
  const { context, page, errors } = await newPage(browser, lang, { 'tidelight.settings': JSON.stringify({ streaksOn: true }) });
  await goHome(page);
  check((await page.getAttribute('html', 'data-shelf')).split(' ').sort().join() === 'builder,health,live,step,streaks', 'set aside: streaks, the meditation builder, Apple Health, the Lock Screen session, and One small thing for today');
  check(!(await shown(page, '[data-tl-quick="checkin"]')) && await shown(page, '#tl-home-next'), 'on Simple Home, Check in shows once: as the one next step, not again as a quick button');
  await page.click('#tl-home-more');
  check(!(await shown(page, '#tl-home-streak, #tl-streak-card, #tl-milestone, #tl-streak-fresh')), 'no streak on Home, even with streaks on before');
  check(!(await shown(page, '#tl-home-step')), 'no One small thing for today on Home');
  check(!(await shown(page, '#tl-home #tl-home-setup')), 'Finish setting up is not on Home');
  await tab(page, 'meditate');
  check(!(await shown(page, '#tl-presets, #tl-build-card')) && await shown(page, '#tl-history-card'), 'Meditate has no presets or Build your own; History stays');
  await openSettings(page);
  check(!(await shown(page, '#tl-set-streaks')), 'Settings has no Streaks switch');
  check(!(await shown(page, '#tl-set-health-box, #tl-set-live-box')), 'Settings offers neither Apple Health nor the Lock Screen session, even where the phone could');
  check(await shown(page, '#tl-settings #tl-setup-open'), 'Finish setting up is in Settings');
  // Looking back: one row on the Check-in tab, four ways inside.
  await tab(page, 'checkin');
  if (!(await page.isVisible('#tl-checkin'))) await tab(page, 'checkin');
  check(!(await shown(page, '#tl-checkin [data-tl-push="week"], #tl-checkin [data-tl-push="helps"], #tl-checkin [data-tl-legacy="ci-journey"]')) && await shown(page, '#tl-checkin-lookback'), 'the Check-in tab has one Looking back row in place of three');
  await page.click('#tl-checkin-lookback');
  const rows = await page.$$eval('#tl-lookback [data-tl-push], #tl-lookback [data-tl-legacy]', (l) => l.map((b) => b.getAttribute('data-tl-push') || b.getAttribute('data-tl-legacy')));
  check(rows.join() === 'week,helps,growth,ci-journey', 'Looking back gathers My week, What tends to help, My growth, and Your journey: ' + rows.join());
  check(await shown(page, '#tl-lookback .tl-draft-tag'), 'it is marked Draft for review');
  check(errors.length === 0, 'no script errors' + (errors.length ? ': ' + errors.join('; ') : ''));
  await context.close();
}
// One recommendation: with picks from Make Tidelight yours, the suggested meditation leaves Home, even showing everything.
{
  const d = new Date(Date.now() - 3 * 864e5);
  const day = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const { context, page } = await newPage(browser, 'en', { 'tidelight.settings': JSON.stringify({ homeSimple: false }), 'tidelight.yours.v1': JSON.stringify({ firstDay: day, calm: ['breathe'], offer: 'done' }) });
  await goHome(page);
  check(await shown(page, '#tl-home-yours') && !(await shown(page, '#tl-home-suggest')), 'with picks, Home shows them and not the suggested meditation');
  await context.close();
  const none = await newPage(browser, 'en', { 'tidelight.settings': JSON.stringify({ homeSimple: false }) });
  await goHome(none.page);
  check(await shown(none.page, '#tl-home-suggest'), 'without picks, the suggested meditation stays');
  await none.context.close();
}
await browser.close();
close();
console.log(`\n${tally.passes} passed, ${tally.failures} failed. Desktop Chromium only, with stand-ins for the phone; not a phone.`);
process.exit(tally.failures ? 1 : 0);
