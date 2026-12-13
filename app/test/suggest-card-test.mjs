// The meditation suggestion on Home says plainly what it is and why it was picked.
//   node test/suggest-card-test.mjs      (after a build; part of `npm test`)
// Desktop Chromium at phone size, with the app's developer overrides standing in for the clock,
// headphones and home. Not a phone.
import { serve, SEEDED, pagePath, counter } from './helpers.mjs';
import { openBrowser } from './quiet.mjs';

const { base, close } = await serve();
const { check, tally } = counter();
const browser = await openBrowser();
const OUT = process.env.SHOTS;
// [time, headphones, at home] for each rule in src/logic/suggest.js, and the type it picks.
const RULES = [['22:15', 'yes', 'yes', 'sleep'], ['14:00', 'no', 'yes', 'deep'], ['14:00', 'yes', 'no', 'quick'], ['14:00', 'no', 'no', 'silent']];
for (const lang of ['en', 'es']) {
  console.log(`\n${lang === 'es' ? 'Spanish' : 'English'}`);
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, colorScheme: 'dark' });
  await context.addInitScript(SEEDED);
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(base + pagePath(lang));
  await page.waitForSelector('html.app-ready.app-extras-ready');
  const settings = async () => { await page.evaluate(() => document.querySelector('[data-tl-push="settings"]').click()); await page.waitForTimeout(200); };
  await settings();
  for (let i = 0; i < 7; i += 1) await page.click('#tl-version');
  const seen = [];
  for (const [time, headphones, home, type] of RULES) {
    await settings();
    await page.fill('#tl-dev-time', time); await page.dispatchEvent('#tl-dev-time', 'change');
    await page.selectOption('#tl-dev-headphones', headphones);
    await page.selectOption('#tl-dev-home', home);
    await page.waitForTimeout(150);
    await page.click('#tl-tabbar [data-tl-tab-btn="home"]');
    await page.click('#tl-tabbar [data-tl-tab-btn="home"]');
    await page.waitForTimeout(200);
    const card = await page.evaluate(() => {
      const c = document.querySelector('#tl-home-suggest');
      const text = (sel) => c.querySelector(sel).textContent.trim();
      const box = c.getBoundingClientRect();
      const inside = Array.from(c.querySelectorAll('*')).every((k) => { const r = k.getBoundingClientRect(); return !r.width || (r.left >= box.left - 1 && r.right <= box.right + 1 && r.bottom <= box.bottom + 1); });
      return { title: text('[data-suggest-title]'), what: text('[data-suggest-reason]'), why: text('[data-suggest-why]'), label: c.getAttribute('aria-label'), inside, cover: c.querySelector('.tl-cover').getAttribute('data-cover') };
    });
    seen.push(card.what);
    check(card.cover === type, `${time}, headphones ${headphones}, home ${home}: it suggests ${type}`);
    check(/\d/.test(card.title), `the title gives the length: "${card.title}"`);
    check(card.what.split(/\s+/).length >= 8 && /[.]$/.test(card.what), `a full sentence says what it is: "${card.what}"`);
    check(card.why.length > 10 && card.why !== card.what, `and one says why it was picked: "${card.why}"`);
    check(card.label.includes(card.what) && card.label.includes(card.why), 'a screen reader hears both');
    check(card.inside, 'nothing spills out of the card');
    if (OUT) await page.locator('#tl-home-suggest').screenshot({ path: `${OUT}/suggest-${lang}-${type}.png` });
  }
  check(new Set(seen).size === 4, 'each kind of meditation is described in its own words');
  check(errors.length === 0, 'no script errors' + (errors.length ? ': ' + errors.join(' | ') : ''));
  await context.close();
}
await browser.close();
close();
console.log(`\n${tally.passes} passed, ${tally.failures} failed. Desktop Chromium with stand-ins for the phone; not a phone.`);
process.exit(tally.failures ? 1 : 0);
