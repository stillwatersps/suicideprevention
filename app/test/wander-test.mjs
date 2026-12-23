// Someone wandering through the app with no plan: real taps on whatever is on screen, some twice, with writing, scrolling,
// Back, Exit, the other language, larger text, a slow or refusing phone, and closing the app, in an order chosen by a
// seed. After every step the crisis strip must be on screen and uncovered, with no error, no blank page, nothing running
// off the side and no odd words. At the end, what the phone holds must be what the app shows after opening again.
//   node test/wander-test.mjs                    a short run (part of `npm test`)
//   node test/wander-test.mjs seeds=40 steps=300 a long one; `seed=7` repeats one, `log` prints every step
// Desktop Chromium, muted, with stand-ins for the phone. No call, text or outside page is opened. Not a phone.
import { serve, pagePath, SEEDED, counter, lostOnReading } from './helpers.mjs';
import { SCREENS as LISTED, OTHER_SCREENS } from './app-screens.mjs';
import { usedLife } from './made-up-life.mjs';
import { openBrowser } from './quiet.mjs';
import { unpacked } from '../src/core/compact.js';

const SCREENS = LISTED.concat(OTHER_SCREENS);
const arg = (name, other) => { const a = process.argv.find((x) => x.startsWith(name + '=')); return a ? Number(a.split('=')[1]) : other; };
const STEPS = arg('steps', 120);
const LANES = arg('lanes', 4);
const from = arg('from', 1);
const seeds = arg('seed', 0) ? [arg('seed', 0)] : Array.from({ length: arg('seeds', 6) }, (_, i) => from + i);
const log = process.argv.includes('log');
const { check, tally } = counter();
const { base, close } = await serve();
const browser = await openBrowser();

// The same numbers for the same seed, every time.
function dice(seed) {
  let a = (seed * 2654435761) >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const SIZES = [[390, 844], [320, 568], [375, 667], [430, 932], [402, 874], [768, 1024]];
const TEXTS = [100, 100, 118, 150, 200, 310];
const INIT = `(() => {
  if (location.protocol === 'about:') return;
  window.outside = [];
  const kept = JSON.parse(sessionStorage.getItem('made-up.storage') || 'null');
  window.__tidelight = Object.assign(window.__tidelight || {}, {
    grantNotifications: true, grantLocation: true, scheduled: [], clockRate: 6,
    pickContact: () => ({ name: 'Picked Person', phone: '555-0109' }), pickPlace: () => ({ name: 'Picked place', latitude: 2, longitude: 2, radius: 150 }),
    pickPhoto: () => ({ cancelled: true }), onShareFile: () => ({ completed: true }), onSms: () => {},
  });
  if (kept) window.__tidelight.storage = kept;
  window.open = () => null; window.print = () => {};
  try { Object.defineProperty(navigator, 'share', { configurable: true, value: async () => {} }); } catch (e) { /* as it is */ }
  window.addEventListener('click', (event) => {
    const link = event.target.closest && event.target.closest('a[href]');
    if (!link) return;
    const to = new URL(link.getAttribute('href'), location.href);
    if (to.origin !== location.origin) { event.preventDefault(); window.outside.push(to.href); }
  }, true);
  const size = sessionStorage.getItem('made-up.text');
  const grow = () => { if (size && document.documentElement) document.documentElement.style.fontSize = size + '%'; };
  grow(); document.addEventListener('DOMContentLoaded', grow);
})()`;
// What can be tapped now, by its place on the screen and only where a finger would really reach it.
const FIND = `() => {
  const out = [];
  document.querySelectorAll('button, a[href], label, input, select, textarea, summary').forEach((el) => {
    if (el.disabled || el.type === 'file' || el.type === 'hidden') return;
    const box = Array.from(el.getClientRects()).find((r) => r.width > 4 && r.height > 4 && r.bottom > 2 && r.top < innerHeight - 2 && r.right > 2 && r.left < innerWidth - 2);
    if (!box) return;
    const x = Math.min(innerWidth - 3, Math.max(3, box.left + box.width / 2)); const y = Math.min(innerHeight - 3, Math.max(3, box.top + box.height / 2));
    const top = document.elementFromPoint(x, y);
    if (!top || !(el === top || el.contains(top))) return;
    const frame = el.closest('.crisis-bar, header, #tl-tabbar, footer');
    out.push({ x, y, frame: Boolean(frame), type: el.tagName === 'INPUT' ? el.type : el.tagName.toLowerCase(), words: (el.getAttribute('aria-label') || el.textContent || el.id || '').replace(/\\s+/g, ' ').trim().slice(0, 60), id: el.id || el.className.toString().slice(0, 40) });
  });
  return out;
}`;
const LOOK = `() => {
  if (!document.body) return { at: location.pathname, covered: [], blank: true, sideways: false, bad: '' }; // between two pages: looked at again
  const text = document.body.innerText;
  const covered = ['a[href="tel:988"]', 'a[href^="sms:988"]', 'a[href="tel:911"]', '.quick-exit'].filter((s) => {
    const el = document.querySelector('.crisis-bar ' + s); if (!el) return true;
    return !Array.from(el.getClientRects()).some((r) => { const x = r.left + r.width / 2; const y = r.top + r.height / 2; const top = document.elementFromPoint(x, y); return y > 0 && y < innerHeight && top && (el === top || el.contains(top)); });
  });
  return { at: location.pathname, covered, blank: !text.trim(), sideways: document.body.scrollWidth > innerWidth + 1, outside: location.origin,
    bad: document.querySelector('#tl-licenses:not([hidden])') ? '' : (text.match(/.{0,30}(undefined|\\[object|NaN|\\bnull\\b|Invalid Date|\\{[a-z]+\\}).{0,20}/) || [''])[0] };
}`;
// The only taps that may make a saved check-in go: Remove on one of them, or yes to Delete everything. However late a slow
// phone does it, each one that goes needs a tap of its own.
const TAKES_ONE = /tl-today-remove|app-log-remove/;
const TAKES_ALL = /ci-erase-yes|app-erase-again|tl-set-restore-yes/;
const TYPED = ['made-up words', 'ñandú, ¿qué tal? “sí”', 'a\nb\n\nc', '   ', '🌊🌿', 'x'.repeat(400), "it's <b>made up</b> & \"quoted\""];

async function wander(seed) {
  const roll = dice(seed);
  const pick = (all) => all[Math.floor(roll() * all.length)];
  let lang = roll() < 0.5 ? 'en' : 'es';
  const [width, height] = pick(SIZES);
  const text = pick(TEXTS);
  const context = await browser.newContext({ viewport: { width, height }, hasTouch: true, reducedMotion: roll() < 0.5 ? 'reduce' : 'no-preference', colorScheme: roll() < 0.3 ? 'dark' : 'light', serviceWorkers: 'block' });
  const wrong = [];
  const trail = [];
  let steps = 0;
  const say = (what) => { trail.push(what); if (log) console.log(`  ${seed}.${steps} ${what}`); };
  await context.route((url) => url.origin !== new URL(base).origin, (route) => { wrong.push(`asked for ${route.request().url()}`); route.abort(); });
  // Some have used the app for days, some come back after weeks, some have only set it up, some have never opened it.
  const past = roll();
  const life = past < 0.35 ? usedLife() : past < 0.5 ? usedLife(40) : null;
  if (past < 0.85) await context.addInitScript(SEEDED);
  if (life) await context.addInitScript(`try { if (!sessionStorage.getItem('made-up.life') && !localStorage.getItem('tidelight.log.v1')) { sessionStorage.setItem('made-up.life', '1'); const all = ${JSON.stringify(life)}; Object.keys(all).forEach((k) => localStorage.setItem(k, typeof all[k] === 'string' ? all[k] : JSON.stringify(all[k]))); } } catch (e) { /* a blank page */ }`);
  await context.addInitScript(INIT);
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  page.on('pageerror', (error) => wrong.push(`step ${steps}, after "${trail[trail.length - 1]}": ${String(error).slice(0, 160)}`));
  page.on('dialog', (dialog) => dialog.dismiss());
  const ready = () => page.waitForSelector('html.app-ready, body:not(:has(.ci-body))', { state: 'attached' });
  const stored = async () => { const raw = await page.evaluate(() => localStorage.getItem('tidelight.log.v1')); try { return JSON.parse(unpacked('tidelight.log.v1', raw) || '[]'); } catch (e) { return []; } };
  await page.goto(base + pagePath(lang));
  await ready();
  await page.evaluate((t) => { sessionStorage.setItem('made-up.text', t); document.documentElement.style.fontSize = t + '%'; }, String(text));
  let had = [];
  let mayGo = 0; // how many saved check-ins the taps so far may still take away
  for (steps = 1; steps <= STEPS && wrong.length < 3; steps += 1) {
    const what = roll();
    // Now and then, or when stuck on one of the website's pages, straight to a screen of the app picked at random.
    const outsideApp = !/check-in|registro-diario/.test(page.url());
    try {
      if (steps % 12 === 1 || (outsideApp && roll() < 0.25)) {
        const screen = pick(SCREENS);
        say('goes to ' + screen.id);
        if (outsideApp) { await page.goto(base + pagePath(lang)); await ready(); }
        page.setDefaultTimeout(700);
        await screen.go(page).catch(() => { trail.push('  as far as it got'); }); // setup, a lock or an open panel may be in the way
        page.setDefaultTimeout(8000);
      } else if (what < 0.76) {
        const all = await page.evaluate(`(${FIND})()`);
        const inner = all.filter((c) => !c.frame);
        const one = inner.length && roll() < 0.85 ? pick(inner) : pick(all);
        if (!one) { say('nothing to tap'); await page.mouse.wheel(0, 400); continue; }
        if (TAKES_ONE.test(one.id)) mayGo += 1;
        if (TAKES_ALL.test(one.id)) mayGo = Infinity;
        say(`taps ${one.type} "${one.words}"`);
        if (['text', 'tel', 'search', 'textarea'].includes(one.type)) { await page.mouse.click(one.x, one.y); await page.keyboard.insertText(one.type === 'tel' ? '555-0100' : pick(TYPED)); } else if (roll() < 0.12) { say('  twice'); await page.mouse.click(one.x, one.y); await page.mouse.click(one.x, one.y); } else await page.mouse.click(one.x, one.y);
      } else if (what < 0.88) { const by = Math.round((roll() - 0.35) * 1400); say('scrolls ' + by); await page.mouse.wheel(0, by); } else if (what < 0.91) { say('Back'); await page.goBack({ timeout: 3000 }).catch(() => {}); if (page.url() === 'about:blank') await page.goto(base + pagePath(lang)); } else if (what < 0.95) {
        const how = pick([null, null, { delayMs: 700 }, { fail: true }]);
        say('the phone is ' + (how ? JSON.stringify(how) : 'well'));
        await page.evaluate((h) => { if (h) sessionStorage.setItem('made-up.storage', JSON.stringify(h)); else sessionStorage.removeItem('made-up.storage'); if (window.__tidelight) window.__tidelight.storage = h || undefined; }, how);
      } else if (what < 0.98) { say('closes and opens the app'); lang = roll() < 0.8 ? lang : (lang === 'en' ? 'es' : 'en'); await page.goto(base + pagePath(lang)); } else { say('waits'); await page.waitForTimeout(600); }
      await page.waitForLoadState('domcontentloaded');
      await page.waitForTimeout(40 + Math.floor(roll() * 160));
      if (/check-in|registro-diario/.test(page.url())) await ready();
      let look = await page.evaluate(`(${LOOK})()`);
      if (look.covered.length || look.blank) { await page.waitForTimeout(700); look = await page.evaluate(`(${LOOK})()`); }
      const after = `step ${steps}, after "${trail[trail.length - 1]}" (${look.at}, ${width}x${height}, ${text}%)`;
      if (look.covered.length) wrong.push(`${after}: not reachable in the strip: ${look.covered.join(', ')}`);
      if (look.blank) wrong.push(`${after}: a blank page`);
      if (look.bad) wrong.push(`${after}: odd words: ${look.bad}`);
      if (look.sideways && text <= 200) wrong.push(`${after}: runs off the side`);
      const now = await stored();
      const gone = had.filter((e) => !now.some((n) => n.t === e.t));
      if (gone.length > mayGo) wrong.push(`${after}: ${gone.length} check-in(s) lost, and the taps on Remove explain ${mayGo}`);
      mayGo = now.length ? Math.max(0, mayGo - gone.length) : 0;
      const times = now.map((e) => Date.parse(e.t)).sort((a, b) => a - b);
      if (times.some((t, i) => i && t - times[i - 1] < 300)) wrong.push(`${after}: one check-in saved twice`);
      had = now;
      const held = await page.evaluate(() => Object.entries(localStorage));
      const lost = held.filter(([key, raw]) => lostOnReading(key, raw)).map(([key, raw]) => key + ' ' + raw.slice(0, 200));
      if (lost.length) wrong.push(`${after}: not read back as it was written: ${lost.join('; ')}`);
    } catch (e) {
      const said = String(e.message).split('\n')[0];
      if (/context was destroyed|navigat/i.test(said)) { await page.waitForTimeout(400); continue; } // the tap opened another page
      wrong.push(`step ${steps}, after "${trail[trail.length - 1]}": ${said}`);
    }
  }
  // The phone is well again: what it holds is what the app opens with.
  await page.evaluate(() => { sessionStorage.removeItem('made-up.storage'); if (window.__tidelight) window.__tidelight.storage = undefined; }).catch(() => {});
  await page.goto(base + pagePath(lang)).catch(() => {});
  await ready();
  await page.waitForTimeout(500);
  const before = await page.evaluate(() => JSON.stringify(Object.keys(localStorage).filter((k) => !/schema|days|streak|onboarding|erasing/.test(k)).sort().map((k) => [k, localStorage.getItem(k)])));
  await page.goto(base + pagePath(lang));
  await ready();
  await page.waitForTimeout(500);
  const again = await page.evaluate(() => JSON.stringify(Object.keys(localStorage).filter((k) => !/schema|days|streak|onboarding|erasing/.test(k)).sort().map((k) => [k, localStorage.getItem(k)])));
  if (before !== again) wrong.push('opening the app again changed what is saved');
  await context.close();
  return { seed, wrong, trail, steps: steps - 1, how: `${lang}, ${width} by ${height}, text ${text}%, ${past < 0.35 ? 'has used it' : past < 0.5 ? 'back after weeks' : past < 0.85 ? 'just set up' : 'first opening'}` };
}

let total = 0;
const work = [...seeds];
await Promise.all(Array.from({ length: LANES }, async () => {
  while (work.length) {
    const seed = work.shift();
    const out = await wander(seed).catch((e) => ({ seed, wrong: ['stopped: ' + String(e.message).split('\n')[0]], trail: [], steps: 0, how: '' }));
    total += out.steps;
    check(!out.wrong.length, `seed ${out.seed} (${out.how}): ${out.steps} steps${out.wrong.length ? '\n         ' + out.wrong.join('\n         ') + '\n         before that: ' + out.trail.slice(-7).join(' | ') : ''}`);
  }
}));
await browser.close();
close();
console.log(`\nwander ${tally.passes} passed, ${tally.failures} failed. ${total} steps. Desktop Chromium only, with stand-ins; not a phone. No call, text, or outside page was opened.`);
process.exit(tally.failures ? 1 : 0);
