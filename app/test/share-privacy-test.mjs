// "What happens to what you share here" on a screen of its own, opened from a row where it stood.
//   node test/share-privacy-test.mjs      (after a build; part of `npm test`)
// Desktop Chromium at phone size, with stand-ins for the phone. Not a phone.
import { serve, SEEDED, pagePath, safetyFrame, counter } from './helpers.mjs';
import { openBrowser } from './quiet.mjs';

const { base, close } = await serve();
const { check, tally } = counter();
const browser = await openBrowser();
const words = (page) => page.$eval('.ci-privacy', (a) => a.textContent.replace(/\s+/g, ' ').trim());
for (const lang of ['en', 'es']) {
  console.log(`\n${lang === 'es' ? 'Spanish' : 'English'}`);
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await context.addInitScript(SEEDED);
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(base + pagePath(lang));
  await page.waitForSelector('html.app-ready.app-extras-ready');
  const said = await words(page);
  for (const tab of ['home', 'friends']) {
    await page.click(`#tl-tabbar [data-tl-tab-btn="${tab}"]`);
    await page.waitForTimeout(300);
    check(await page.isVisible('.app-privacy-open button') && !(await page.isVisible('.ci-privacy')), `${tab}: a row in its place, and the card isn't under the tab`);
  }
  const label = (await page.textContent('.app-privacy-open .tl-card-title')).trim();
  check(label === (await page.textContent('#ci-privacy-title')).trim(), `the row says the card's own heading: "${label}"`);
  const row = await page.locator('.app-privacy-open button').boundingBox();
  check(row.height >= 44, 'the row is at least 44 points tall');
  await page.click('.app-privacy-open button');
  await page.waitForTimeout(400);
  check(await page.isVisible('#tl-share-privacy') && await page.isVisible('#tl-share-privacy .ci-privacy'), 'tapping it opens the card on its own screen');
  check((await words(page)) === said, 'every word is there, unchanged');
  check(!(await page.isVisible('.app-privacy-open')), 'the row is hidden on that screen');
  check((await safetyFrame(page)).length === 0, 'the safety frame stays on screen');
  check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'nothing scrolls sideways');
  await page.click('#tl-share-privacy [data-tl-back]');
  await page.waitForTimeout(400);
  check(await page.isVisible('#tl-friends') && await page.isVisible('.app-privacy-open button'), 'Back returns to the tab it was opened from');
  check(errors.length === 0, 'no script errors' + (errors.length ? ': ' + errors.join(' | ') : ''));
  await context.close();
}
await browser.close();
close();
console.log(`\n${tally.passes} passed, ${tally.failures} failed. Desktop Chromium with stand-ins for the phone; not a phone.`);
process.exit(tally.failures ? 1 : 0);
