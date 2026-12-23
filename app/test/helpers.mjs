// Shared steps for the browser tests: getting around the redesigned app the way a person would.
import { unpacked } from '../src/core/compact.js';
import { cleanText, CLEANED } from '../src/logic/clean.js';
import { KEYS } from '../src/core/storage.js';
// A saved value, as the app reads it: the compact form (src/core/compact.js) unpacked, then parsed. null when absent.
// What the app reads back goes through src/logic/clean.js, which leaves out any part it has no rule for. So whatever the
// app itself wrote must come through it unchanged: without this, a new field nobody gave a rule is lost, and no test says so.
// (Only what has a rule there: the four older reminders are read once, by the step that brings them over, and left as they are.)
const READ_CLEAN = CLEANED.map((name) => KEYS[name]);
export const lostOnReading = (key, raw) => typeof raw === 'string' && READ_CLEAN.includes(key) && cleanText(key, raw, new Date()) !== raw;
// One stored thing as text, straight from the pretend phone. `damaged` is for tests that put something broken there.
export async function readBack(page, key, { damaged = false } = {}) {
  const raw = await page.evaluate((k) => localStorage.getItem(k), key);
  if (!damaged && lostOnReading(key, raw)) throw new Error(`${key} isn't read back as it was written: a part of it needs a rule in src/logic/clean.js. It holds ${raw.slice(0, 300)}`);
  return raw;
}
export async function readStored(page, key, options) {
  const raw = await readBack(page, key, options);
  try { return JSON.parse(unpacked(key, raw) || 'null'); } catch (e) { return null; }
}
export const tab = (page, id) => page.click(`#tl-tabbar [data-tl-tab-btn="${id}"]`);

// One of the older sections (Today, Journal, Rediscover, Hope box, Your journey), inside Check-in.
export async function openPanel(page, panelId) {
  if (!(await page.isVisible('.ci-tabs'))) {
    await tab(page, 'checkin');
    if (!(await page.isVisible('#tl-checkin'))) await tab(page, 'checkin');
    // Your journey is in Looking back since December 20, 2026; the others are rows on the Check-in tab.
    await page.click(`#tl-checkin [data-tl-legacy="${panelId}"]:not([data-tl-start])`, { timeout: 3000 }).catch(async () => {
      await page.click('#tl-checkin-lookback');
      await page.click('#tl-lookback [data-tl-legacy="ci-journey"]');
    });
  }
  await page.click(`.ci-tabs a[href="#${panelId}"]`);
}
// The five-question Daily check-in, from its first question.
export async function startDaily(page) {
  await tab(page, 'checkin');
  if (!(await page.isVisible('#tl-checkin'))) await tab(page, 'checkin');
  await page.click('#tl-checkin [data-tl-legacy="ci-today"][data-tl-start]');
}
export async function openSettings(page) {
  await tab(page, 'home');
  if (!(await page.isVisible('#tl-home'))) await tab(page, 'home');
  await page.click('#tl-home [data-tl-push="settings"]');
}
// The safety frame that must be on screen everywhere: 988 by call and text, 911, Exit, Get Support
// Now, the Spanish (or English) link, and both review notices.
export async function safetyFrame(page) {
  const need = ['.crisis-bar a[href="tel:988"]', '.crisis-bar a[href^="sms:988"]', '.crisis-bar a[href="tel:911"]', '.crisis-bar .quick-exit',
    '.header-cta', '.lang-switch a', '.review-note:not(.tl-review)', '.tl-review', '#support a[href="tel:988"]', '#support a[href^="sms:988"]'];
  const missing = [];
  for (const selector of need) if (!(await page.isVisible(selector))) missing.push(selector);
  return missing;
}

// A tiny local server for app/www, and a counter of checks, for the redesign's tests.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.json': 'application/json',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.webmanifest': 'application/manifest+json', '.vcf': 'text/vcard', '.mp3': 'audio/mpeg' };

export async function serve() {
  const www = fileURLToPath(new URL('../www/', import.meta.url));
  const server = createServer(async (req, res) => {
    try {
      let path = decodeURIComponent(new URL(req.url, 'http://x').pathname); // a garbled address is not found; it stops nothing
      if (path.endsWith('/')) path += 'index.html';
      const file = join(www, normalize(path));
      const body = await readFile(file); // read first: a missing file or a folder must answer 404, not half a 200
      res.writeHead(200, { 'content-type': TYPES[extname(file)] || 'application/octet-stream' });
      res.end(body);
    } catch { res.writeHead(404); res.end('not found'); }
  });
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
  return { base: `http://127.0.0.1:${server.address().port}/`, close: () => server.close() };
}

export function counter() {
  const tally = { passes: 0, failures: 0 };
  const check = (ok, what) => {
    if (ok) { tally.passes += 1; console.log('  ok   ' + what); } else { tally.failures += 1; console.log('  FAIL ' + what); }
  };
  return { check, tally };
}

export function birthDateYearsAgo(years) {
  const d = new Date();
  d.setFullYear(d.getFullYear() - years);
  d.setDate(d.getDate() - 1);
  return d.toISOString().slice(0, 10);
}
export const pagePath = (lang) => (lang === 'es' ? 'es/registro-diario/' : 'check-in/');
export const noSideways = (page) => page.evaluate(() => document.body.scrollWidth <= window.innerWidth + 1);

// Onboarding: leave every page that can be skipped, then start.
export async function skipOnboarding(page) {
  for (let i = 0; i < 12 && !(await page.isVisible('#tl-ob-start')); i += 1) {
    if (await page.isVisible('#tl-ob-skip')) await page.click('#tl-ob-skip');
    else if (await page.isVisible('.tl-ob-page:not([hidden]) [data-ob-next]')) await page.click('.tl-ob-page:not([hidden]) [data-ob-next]');
    else break;
  }
  await page.click('#tl-ob-start');
}
// For tests that aren't about onboarding: a phone that has already been set up.
export const SEEDED = `try {
  if (!localStorage.getItem('tidelight.agegroup.v1')) localStorage.setItem('tidelight.agegroup.v1', 'adult');
  if (!localStorage.getItem('tidelight.onboarding')) localStorage.setItem('tidelight.onboarding', '{"completed":true,"setupCelebrated":false}');
} catch (e) { /* first load */ }`;

// Simple Home (December 15, 2026, a founder's request) keeps the streak, the toolkit, All tools and the step card
// under "More on Home". Tests that go to those open it first, as a person would.
export async function moreOnHome(page) {
  const more = page.locator('#tl-home-more');
  if (await more.isVisible() && (await more.getAttribute('aria-expanded')) !== 'true') await more.click();
}
