// A performance budget, so the app can't quietly get slower or start reaching outside itself.
//   node test/budget-test.mjs      (after a build; part of `npm test`)
// Sizes are ceilings a little above where the app is today (see notes/LAUNCH-READINESS.md,
// "Performance"). Raise one only on purpose, and write down why.
// The timings are desktop Chromium on whatever computer runs this: they catch a large slip, and
// are not what a phone would measure.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve, counter, pagePath, SEEDED } from './helpers.mjs';
import { openBrowser } from './quiet.mjs';

const { check, tally } = counter();
const www = fileURLToPath(new URL('../www/', import.meta.url));
const KB = 1024;
const walk = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]));
const size = (file) => statSync(file).size;
const total = (files) => files.reduce((n, f) => n + size(f), 0);
const kb = (bytes) => Math.round(bytes / KB);

// ---------- sizes ----------
console.log('Sizes of what the phone loads');
const files = walk(www);
const assets = files.filter((f) => f.includes('/assets/'));
const BUDGET = [
  // Raised on purpose on November 16, 2026, from 150 and 185: the script was at 149 KB when a founder
  // asked for forty more features, and each screen adds 2 to 3 KB. "No single file over 300 KB" below
  // is the hard stop: before the script reaches it, the newer screens move to a file of their own.
  // notes/LAUNCH-READINESS.md has the reason.
  // Raised on December 24, 2026, from 260 and 295, on app/joined-live-and-hardening only: the live fixes and the
  // hardening each fit alone; together the script is 68 bytes over and the four scripts 626 bytes over.
  // notes/LAUNCH-READINESS.md has the reason.
  ['the app\'s own script (assets/app.js)', [join(www, 'assets', 'app.js')], 261],
  ['every script the Daily check-in page loads', ['app.js', 'check-in.js', 'menu.js', 'app-return.js'].map((n) => join(www, 'assets', n)), 296],
  // Raised on purpose on November 16, 2026, from 175: "Darker at night" needs every dark rule a second
  // time (about 12 KB), and the forty features' screens need styles too. notes/LAUNCH-READINESS.md has the reason.
  // Raised on purpose on December 10, 2026, from 230: the Veterans and LGBTQ+ youth cards in Get Support Now and the
  // under-13 stop page. notes/LAUNCH-READINESS.md has the reason.
  // Raised on December 20, 2026, from 232, on the app/fewer-features proposal only: Simple Home, the shelf, and long
  // words in choices. notes/LAUNCH-READINESS.md has the reason.
  ['every stylesheet', assets.filter((f) => extname(f) === '.css'), 234],
  ['the bundled font', assets.filter((f) => extname(f) === '.woff2'), 60],
  // Raised on purpose on December 7, 2026, from 2,100: the website the app carries grew by four pages, the
  // signage stylesheet, and the welcome screen. notes/LAUNCH-READINESS.md has the reason.
  // Raised on purpose on December 10, 2026, from 2,300: the same two cards on all 29 pages the app carries. The unused
  // Literata font (52 KB, unused since the app moved to Signage) can go once both founders agree, which recovers it.
  // Raised again on December 10, 2026, from 2,310: the fixes from the 35-persona proposal (Helping, Get Support Now's
  // emergency-services line, teens, After a loss) on the pages the app carries. notes/LAUNCH-READINESS.md has the reason.
  // Raised on December 12, 2026, from 2,330, on the app/know-you prototype only: Make Tidelight yours (its screen and
  // words in both languages). notes/LAUNCH-READINESS.md has the reason.
  // Raised on December 15, 2026, from 2,350, on the app/hard-moment-simplify prototype only: Go through my plan, Is this
  // helping?, and a simpler Home, in both languages. The licenses moved to assets/licenses.js to keep each page under
  // 300 KB. notes/LAUNCH-READINESS.md has the reason.
  // Raised on December 22, 2026, from 2,380: the domestic violence screen and its card in Get Support Now, in both
  // languages. notes/LAUNCH-READINESS.md has the reason.
  ['the whole app folder', files, 2384],
];
for (const [name, list, ceiling] of BUDGET) check(total(list) <= ceiling * KB, `${name}: ${kb(total(list))} KB, within its ${ceiling} KB budget`);
check(!/Capacitor(Http|Cookies)/.test(readFileSync(join(www, 'assets', 'app.js'), 'utf8')), 'the framework\'s own web requests and cookies, which nothing here uses, are left out of the script (tools/build.mjs)');
const big = files.filter((f) => size(f) > 300 * KB).map((f) => `${f.slice(www.length)} (${kb(size(f))} KB)`);
check(big.length === 0, 'no single file is over 300 KB' + (big.length ? ': ' + big.join(', ') : ''));

// Trimming the page to fit once dropped a closing tag, and the support panel ended up inside a hidden part of setup
// (December 22, 2026, never shared). Every opened tag must be closed by its own closing tag, on every page.
const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr']);
function firstUnclosed(html) {
  const open = [];
  const text = html.replace(/<!--[\s\S]*?-->/g, '').replace(/(<(script|style|textarea)\b[^>]*>)[\s\S]*?(<\/\2>)/g, '$1$3');
  for (const m of text.matchAll(/<(\/?)([a-z][a-z0-9-]*)\b(?:"[^"]*"|'[^']*'|[^'">])*?(\/?)>/gi)) {
    const name = m[2].toLowerCase();
    if (m[3] || VOID.has(name)) continue;
    if (!m[1]) open.push(name);
    else if (open[open.length - 1] === name) open.pop();
    else return `</${name}> closes <${open[open.length - 1] || 'nothing'}>`;
  }
  return open.length ? `<${open[open.length - 1]}> never closes` : '';
}
const broken = files.filter((f) => extname(f) === '.html').map((f) => [f.slice(www.length), firstUnclosed(readFileSync(f, 'utf8'))]).filter(([, why]) => why);
check(broken.length === 0, 'every tag on every page closes where it should' + (broken.length ? ': ' + broken.map((b) => b.join(' ')).join('; ') : ''));

// ---------- start-up ----------
console.log('\nStart-up');
const { base, close } = await serve();
const browser = await openBrowser();
{
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await context.addInitScript(SEEDED);
  const requested = [];
  const outside = [];
  // In a desktop browser the website's offline helper (sw.js) also fetches the site's other pages
  // in the background. It can't run inside the phone app, so its fetches are not counted here.
  context.on('request', (r) => { if (r.serviceWorker()) return; if (r.url().startsWith(base)) { const path = r.url().slice(base.length); if (!requested.includes(path)) requested.push(path); } else if (!/^(data|blob):/.test(r.url())) outside.push(r.url()); });
  await context.route((url) => !url.href.startsWith(base), (route) => route.abort());
  const page = await context.newPage();
  await page.goto(base + pagePath('en'));
  await page.waitForSelector('html.app-ready');
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(300);
  check(outside.length === 0, 'opening the app asks for nothing from outside itself (0 network requests)' + (outside.length ? ': ' + outside.join(', ') : ''));
  check(requested.length <= 24, `opening the app loads ${requested.length} of its own files (budget: 24)`);
  const fonts = requested.filter((r) => r.endsWith('.woff2'));
  check(fonts.length <= 1, `only the one bundled font is loaded (${fonts.join(', ') || 'none yet'})`);
  await context.close();
}
{
  // The crisis strip is in the very first paint: it is on screen while the app's own script is
  // still on its way, and its links already work.
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await context.addInitScript(SEEDED);
  await context.route('**/assets/app.js', async (route) => { await new Promise((ok) => setTimeout(ok, 1500)); await route.continue(); });
  await context.route((url) => !url.href.startsWith(base), (route) => route.abort());
  const page = await context.newPage();
  const started = Date.now();
  await page.goto(base + pagePath('en'), { waitUntil: 'commit' });
  await page.waitForSelector('.crisis-bar a[href="tel:988"]', { state: 'visible', timeout: 5000 });
  const stripAt = Date.now() - started;
  const early = await page.evaluate(() => ({ ready: document.documentElement.classList.contains('app-ready'), links: ['tel:988', 'sms:988', 'tel:911'].every((href) => { const a = document.querySelector(`.crisis-bar a[href^="${href}"]`); return a && a.getBoundingClientRect().height >= 43.5; }), exit: Boolean(document.querySelector('.crisis-bar .quick-exit')) }));
  check(!early.ready && early.links && early.exit, `the crisis strip is on screen and usable (${stripAt} ms here) before the app's own script has arrived`);
  await page.waitForSelector('html.app-ready', { timeout: 8000 });
  await context.close();
}
{
  // How long until the app can be used, here. Five fresh loads, the middle one.
  const times = [];
  for (let i = 0; i < 5; i += 1) {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
    await context.addInitScript(SEEDED);
    const page = await context.newPage();
    await page.goto(base + pagePath('en'));
    await page.waitForSelector('html.app-ready');
    times.push(await page.evaluate(() => { const paint = performance.getEntriesByName('first-contentful-paint')[0]; return { paint: paint ? Math.round(paint.startTime) : null, ready: Math.round(performance.now()) }; }));
    await context.close();
  }
  const mid = (list) => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)];
  const paint = mid(times.map((t) => t.paint).filter((n) => n !== null));
  const ready = mid(times.map((t) => t.ready));
  check(paint <= 1500, `first paint here: ${paint} ms (median of 5; a slip past 1,500 ms on a desktop means something large went wrong)`);
  check(ready <= 2500, `ready to use here: ${ready} ms (median of 5; budget 2,500 ms on a desktop)`);
}
await browser.close();
close();
console.log(`\n${tally.passes} passed, ${tally.failures} failed. File sizes are exact; timings are desktop Chromium, not a phone.`);
process.exit(tally.failures ? 1 : 0);
