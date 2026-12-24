// The tab bar on the website's pages inside the app is solid, so nothing on the page shows through it.
//   node test/tabbar-pages-test.mjs      (after a build; part of `npm test`)
// Desktop Chromium at phone size, light and dark. Not a phone.
import { serve, SEEDED, counter } from './helpers.mjs';
import { openBrowser } from './quiet.mjs';

const { base, close } = await serve();
const { check, tally } = counter();
const browser = await openBrowser();
const pages = ['get-help/', 'help-someone/', 'not-sure/', 'teens/', 'after-a-loss/', 'after-an-attempt/', 'safety-plan/', 'research/', 'about/', 'privacy/', 'support/', 'card/', 'right-now/', 'learn/',
  'es/obtener-ayuda/', 'es/ayudar-a-alguien/', 'es/que-siento/', 'es/adolescentes/', 'es/despues-de-una-perdida/', 'es/despues-de-un-intento/', 'es/plan-de-seguridad/', 'es/investigacion/', 'es/acerca-de/', 'es/privacidad/', 'es/soporte/', 'es/tarjeta/', 'es/ahora-mismo/', 'es/aprender/'];
for (const scheme of ['light', 'dark']) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, colorScheme: scheme });
  await context.addInitScript(SEEDED);
  const page = await context.newPage();
  const bad = [];
  for (const path of pages) {
    await page.goto(base + path);
    await page.waitForSelector('.tl-tabbar', { timeout: 5000 }).catch(() => {});
    const seen = await page.evaluate(() => {
      const bar = document.querySelector('.tl-tabbar');
      if (!bar) return 'no tab bar';
      const bg = getComputedStyle(bar).backgroundColor;
      const alpha = (bg.match(/rgba\([^)]*,\s*([\d.]+)\)/) || [0, 1])[1];
      if (Number(alpha) < 1) return 'see-through: ' + bg;
      if (bg !== getComputedStyle(document.body).backgroundColor) return `not the page's colour: ${bg}`;
      // The words under the bar are hidden by it: what is on top at the middle of a tab is the tab.
      const r = bar.querySelector('.tl-tab').getBoundingClientRect();
      const top = document.elementFromPoint(r.left + r.width / 2, r.top + 4);
      return bar.contains(top) ? '' : 'something is drawn over it';
    });
    if (seen) bad.push(`${path} ${seen}`);
  }
  check(bad.length === 0, `${scheme}: on all ${pages.length} pages the tab bar is solid, in the page's own colour, and on top` + (bad.length ? ': ' + bad.slice(0, 4).join(' | ') : ''));
  await context.close();
}
await browser.close();
close();
console.log(`\n${tally.passes} passed, ${tally.failures} failed. Desktop Chromium; not a phone.`);
process.exit(tally.failures ? 1 : 0);
