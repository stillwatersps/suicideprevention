// Five screens that are not in the shared list (app-screens.mjs), whose crisis inventory is locked: My plan step by step,
// My growth, Looking back, Make Tidelight yours, and the card about privacy. Each gets the same looks here: crisis help
// there and uncovered, the automated accessibility audit in light and dark, large text on a small phone, and focus.
//   node test/other-screens-test.mjs      (after a build; part of `npm test`)
// Desktop Chromium with stand-ins for the phone, muted. No call or text is ever started.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { serve, counter, pagePath, SEEDED, safetyFrame, noSideways } from './helpers.mjs';
import { OTHER_SCREENS as SCREENS } from './app-screens.mjs';
import { openBrowser } from './quiet.mjs';
import { usedLife } from './made-up-life.mjs';

const axeSource = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');
const { check, tally } = counter();
const { base, close } = await serve();
const browser = await openBrowser();
const LIFE = Object.fromEntries(Object.entries(usedLife()).map(([key, value]) => [key, typeof value === 'string' ? value : JSON.stringify(value)]));

async function open(lang, screen, { width = 390, height = 844, text = '', dark = false } = {}) {
  const context = await browser.newContext({ viewport: { width, height }, colorScheme: dark ? 'dark' : 'light', reducedMotion: 'reduce', serviceWorkers: 'block' });
  await context.route((url) => url.origin !== new URL(base).origin, (route) => route.abort());
  await context.addInitScript(SEEDED);
  await context.addInitScript((life) => { Object.keys(life).forEach((key) => localStorage.setItem(key, life[key])); window.__tidelight = Object.assign(window.__tidelight || {}, {}); }, LIFE);
  const page = await context.newPage();
  page.setDefaultTimeout(6000);
  await page.goto(base + pagePath(lang));
  await page.waitForSelector('html.app-ready');
  if (text) await page.evaluate((size) => { document.documentElement.style.fontSize = size; }, text);
  await screen.go(page);
  await page.waitForSelector(`#tl-${screen.id}:not([hidden])`);
  await page.waitForTimeout(400);
  return { context, page };
}
// Each control of the strip and Get Support Now: big enough, and with nothing on top of it.
const covered = (page) => page.evaluate(() => {
  window.scrollTo(0, 0);
  return ['.crisis-bar a[href="tel:988"]', '.crisis-bar a[href^="sms:988"]', '.crisis-bar a[href="tel:911"]', '.crisis-bar .quick-exit', '.header-cta'].filter((sel) => {
    const el = document.querySelector(sel);
    const line = el.getClientRects()[0];
    const hit = line && document.elementFromPoint(line.left + line.width / 2, line.top + line.height / 2);
    return !hit || !(el === hit || el.contains(hit) || hit.contains(el));
  });
});
async function audit(page) {
  await page.evaluate(axeSource);
  return page.evaluate(async () => (await window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] }, resultTypes: ['violations'] }))
    .violations.filter((v) => ['serious', 'critical'].includes(v.impact)).map((v) => v.id + ' on ' + v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(', ')));
}
// Words cut off or run past the edge of what holds them, on the screen that is open.
const cut = (page, id) => page.evaluate((screen) => Array.from(document.querySelectorAll(`#tl-${screen} *`)).filter((el) => {
  if (!el.getClientRects().length || !Array.from(el.childNodes).some((n) => n.nodeType === 3 && n.textContent.trim()) || el.closest('.visually-hidden, .tl-sr')) return false;
  const r = el.getBoundingClientRect();
  return r.width > 1 && (r.right > window.innerWidth + 1 || r.left < -1 || el.scrollWidth > el.clientWidth + 2 && getComputedStyle(el).display !== 'inline');
}).map((el) => el.textContent.trim().slice(0, 30)), id);

async function look(lang, screen) {
  const name = `${lang}, ${screen.id}`;
  const lines = [];
  for (const dark of [false, true]) {
    const { context, page } = await open(lang, screen, { dark });
    const missing = (await safetyFrame(page)).concat(await covered(page));
    const found = await audit(page);
    lines.push([!missing.length, `${name}, ${dark ? 'dark' : 'light'}: crisis help, Exit, Support and the draft notices are there, and nothing covers them` + (missing.length ? ', but not ' + missing.join(', ') : '')]);
    lines.push([!found.length, `${name}, ${dark ? 'dark' : 'light'}: no serious finding from the accessibility audit` + (found.length ? ', but ' + found.join('; ') : '')]);
    if (!dark) {
      lines.push([await page.evaluate((id) => document.querySelector('#tl-' + id).contains(document.activeElement), screen.id), `${name}: focus is on the screen that opened`]);
      await page.click(`#tl-${screen.id} [data-tl-back]`);
      await page.waitForTimeout(200);
      lines.push([await page.evaluate(() => Boolean(document.activeElement && document.activeElement !== document.body && document.activeElement.getClientRects().length)), `${name}: and Back leaves it on something that can be seen`]);
    }
    await context.close();
  }
  for (const [width, height, text] of [[320, 568, ''], [320, 568, '32px'], [390, 844, '50px']]) {
    const { context, page } = await open(lang, screen, { width, height, text });
    const missing = (await covered(page)).filter((sel) => sel !== '.header-cta'); // at the largest text it can start below the first screenful
    const off = await cut(page, screen.id);
    lines.push([!missing.length && !off.length && await noSideways(page), `${name}, ${width} wide${text ? ' with ' + text + ' text' : ''}: nothing runs off the side or is cut, and the strip is uncovered` + (missing.length || off.length ? ', but ' + missing.concat(off).slice(0, 5).join('; ') : '')]);
    await context.close();
  }
  return lines;
}

const jobs = ['en', 'es'].flatMap((lang) => SCREENS.map((screen) => ({ lang, screen })));
const results = new Array(jobs.length);
let next = 0;
await Promise.all(Array.from({ length: 4 }, async () => { while (next < jobs.length) { const i = next; next += 1; results[i] = await look(jobs[i].lang, jobs[i].screen).catch((e) => [[false, `${jobs[i].lang}, ${jobs[i].screen.id}: ${String(e.message).split('\n')[0]}`]]); } }));
results.flat().forEach(([ok, line]) => check(ok, line));
await browser.close();
close();
console.log(`${tally.passes} passed, ${tally.failures} failed. Desktop Chromium only, with stand-ins for the phone; not a phone.`);
if (tally.failures) process.exit(1);
