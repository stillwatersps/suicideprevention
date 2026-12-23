// The quick check-in: what to do next is on screen as soon as a mood is picked, support comes at once
// after a low mood whatever the phone's storage is doing, and one check-in is kept however often Done
// is tapped.
//   node test/quick-test.mjs      (after a build; part of `npm test`)
// Desktop Chromium, muted, with stand-ins for everything a phone does. Not a phone. The app's files
// are answered from disk, nothing outside is reachable, and no call, text, or chat is ever started.
//
// Where Done is, is measured from the page as it stands. Playwright scrolls to whatever it clicks, so a
// click on Done can't show whether a person would have seen it.
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { counter, SEEDED, readStored } from './helpers.mjs';
import { openBrowser } from './quiet.mjs';

const www = fileURLToPath(new URL('../www/', import.meta.url));
const BASE = 'http://tidelight.test/';
const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2', '.vcf': 'text/vcard' };
const PATHS = { en: 'check-in/', es: 'es/registro-diario/' };
const LOG = 'tidelight.log.v1';
const { check, tally } = counter();
const browser = await openBrowser();
// `node test/quick-test.mjs support,taps` runs only the parts named.
const only = (process.argv[2] || '').split(',').filter(Boolean);
const part = (name) => !only.length || only.includes(name);

async function open({ lang = 'en', width = 390, height = 844, text = '', dark = false, touch = false } = {}) {
  const context = await browser.newContext({ viewport: { width, height }, serviceWorkers: 'block', hasTouch: touch, colorScheme: dark ? 'dark' : 'light' });
  const errors = [];
  await context.route('**/*', async (route) => {
    const url = new URL(route.request().url());
    if (url.origin + '/' !== BASE) return route.abort();
    let file = decodeURIComponent(url.pathname);
    if (file.endsWith('/')) file += 'index.html';
    try { return route.fulfill({ status: 200, contentType: TYPES[extname(file)] || 'application/octet-stream', body: await readFile(join(www, normalize(file))) }); } catch (e) { return route.fulfill({ status: 404, body: '' }); }
  });
  await context.addInitScript(() => { window.__tidelight = { clockRate: 1 }; });
  await context.addInitScript(SEEDED);
  const page = await context.newPage();
  page.on('pageerror', (e) => { errors.push(e.message); if (process.env.STACKS) console.log(e.stack); });
  await page.goto(BASE + PATHS[lang]);
  await page.waitForSelector('html.app-ready');
  if (text) { await page.evaluate((size) => { document.documentElement.style.fontSize = size; window.dispatchEvent(new Event('resize')); }, text); await page.waitForTimeout(250); }
  return { context, page, errors };
}

const showing = (page, selector) => page.evaluate((s) => { const el = document.querySelector(s); return Boolean(el && !el.hidden && el.getClientRects().length); }, selector);

// To the quick check-in's mood question, the way a person gets there.
async function toMood(page) {
  // Getting there is not what is measured, so these three are plain clicks, whatever the screen's size.
  const press = (selector) => page.evaluate((s) => { const el = Array.from(document.querySelectorAll(s)).find((n) => n.getClientRects().length); if (el) el.click(); return Boolean(el); }, selector);
  await press('#tl-tabbar [data-tl-tab-btn="checkin"]');
  await page.waitForSelector('#tl-checkin:not([hidden])', { state: 'attached' });
  await press('#tl-checkin [data-tl-push="flow"]');
  await page.waitForSelector('#tl-flow:not([hidden])', { state: 'attached' });
  await press('#tl-flow-skip');
  await page.waitForSelector('#tl-flow [data-flow="mood"]:not([hidden])', { state: 'attached' });
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  await page.waitForTimeout(150);
}

// A tap with the mouse where the thing is. If it is off the screen, the page is scrolled just far enough
// first, as a person would; nothing else is moved.
async function tap(page, selector) {
  const at = await page.evaluate((s) => {
    const el = document.querySelector(s);
    const bar = document.querySelector('.crisis-bar');
    const tabs = document.querySelector('.tl-tabbar');
    const top = bar ? bar.getBoundingClientRect().bottom : 0;
    let bottom = tabs && tabs.getClientRects().length ? tabs.getBoundingClientRect().top : window.innerHeight;
    const line = document.querySelector('.tl-save-note'); // the line about saving, where it is laid over the page
    if (line && line.getClientRects().length && getComputedStyle(line).position === 'fixed') bottom = Math.min(bottom, line.getBoundingClientRect().top);
    // Done, where it stays at the bottom, is in front of what scrolls under it.
    const finish = document.querySelector('.tl-flow-finish.is-staying');
    if (finish && finish.getClientRects().length && !finish.contains(el)) bottom = Math.min(bottom, finish.getBoundingClientRect().top);
    let r = el.getBoundingClientRect();
    // At once: the website's pages scroll smoothly, and a smooth scroll would still be under way at the click.
    if (r.top < top) window.scrollBy({ top: r.top - top - 8, behavior: 'instant' });
    else if (r.bottom > bottom) window.scrollBy({ top: r.bottom - bottom + 8, behavior: 'instant' });
    r = el.getBoundingClientRect();
    const y = Math.min(Math.max(r.top + r.height / 2, top + 4), bottom - 4);
    return { x: r.left + r.width / 2, y };
  }, selector);
  await page.mouse.click(at.x, at.y);
}

// Where a control is right now, with nothing scrolled: how much of it is between the crisis strip and
// whatever sits at the bottom (the tab bar, or the line about saving), and whether a tap there reaches it.
const where = (page, selector) => page.evaluate((s) => {
  const el = document.querySelector(s);
  if (!el || el.hidden || !el.getClientRects().length) return { shown: false, seen: 0, height: 0, whole: false, reached: false };
  const bar = document.querySelector('.crisis-bar');
  const edges = Array.from(document.querySelectorAll('.tl-tabbar, .tl-save-note')).filter((n) => n.getClientRects().length && getComputedStyle(n).position === 'fixed').map((n) => n.getBoundingClientRect().top);
  const top = bar && getComputedStyle(bar).position !== 'static' ? Math.max(0, bar.getBoundingClientRect().bottom) : 0;
  const bottom = Math.min(window.innerHeight, ...edges);
  const r = el.getBoundingClientRect();
  const from = Math.max(r.top, top);
  const to = Math.min(r.bottom, bottom);
  const seen = Math.max(0, to - from);
  const hit = seen > 0 ? document.elementFromPoint(r.left + r.width / 2, from + seen / 2) : null;
  return { shown: true, seen: Math.round(seen), height: Math.round(r.height), whole: seen >= r.height - 1, reached: Boolean(hit && (hit === el || el.contains(hit))), room: Math.round(bottom - top) };
}, selector);
const kept = async (page) => ((await readStored(page, LOG)) || []).filter((item) => item && item.kind === 'quick').length;
const pretend = (page, storage) => page.evaluate((s) => { window.__tidelight.storage = s; }, storage);

const SIZES = [
  { width: 320, height: 568, name: 'a small phone' },
  { width: 375, height: 667, name: 'a phone' },
  { width: 390, height: 844, name: 'an iPhone 17' },
  { width: 430, height: 932, name: 'a large phone' },
  { width: 844, height: 390, name: 'a phone on its side' },
  { width: 768, height: 1024, name: 'an iPad' },
];
const TEXTS = [{ size: '', name: 'usual text' }, { size: '150%', name: 'text at 150%' }, { size: '200%', name: 'text at 200%' }, { size: '310%', name: 'the largest text' }];

if (part('done')) console.log('\nDone is on screen as soon as a mood is picked, with nothing scrolled');
for (const lang of ['en', 'es'].filter((l) => part('done') || only.includes('done-' + l))) {
  for (const size of SIZES) {
    for (const text of TEXTS) {
      const label = `${lang}, ${size.name} (${size.width} by ${size.height}), ${text.name}`;
      const { context, page, errors } = await open({ lang, width: size.width, height: size.height, text: text.size });
      await toMood(page);
      check(!(await showing(page, '#tl-flow-done')), `${label}: no Done before a mood is picked`);
      await tap(page, '#tl-flow-faces [data-value="3"]');
      await page.waitForTimeout(120);
      const done = await where(page, '#tl-flow-done');
      // Enough of it to see and to tap: the whole button, or a full tap target's worth of it.
      check(done.shown && done.reached && done.seen >= done.height - 1, `${label}: Done can be seen and tapped (${done.seen} of ${done.height} points on screen, ${done.room} points of room)`);
      const mood = await where(page, '#tl-flow-faces [aria-pressed="true"]');
      const stays = await page.evaluate(() => Boolean(document.querySelector('.tl-flow-finish.is-staying')));
      if (stays) check(mood.reached && (mood.whole || mood.seen >= 44), `${label}: and the mood just picked is still in sight above it (${mood.seen} of ${mood.height} points)`);
      const strip = await page.evaluate(() => Array.from(document.querySelectorAll('.crisis-bar a[href^="tel:"], .crisis-bar a[href^="sms:"], .crisis-bar .quick-exit')).filter((a) => a.getClientRects().length).map((a) => { const r = a.getBoundingClientRect(); const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return Boolean(hit && (hit === a || a.contains(hit))); }));
      check(strip.length >= 4 && strip.every(Boolean), `${label}: Call 988, Text 988, Call 911 and Exit are still on screen and uncovered`);
      check(errors.length === 0, `${label}: no script errors` + (errors.length ? ': ' + errors[0] : ''));
      await context.close();
    }
  }
}

if (part('change')) console.log('\nThe choices can still be changed, and the optional parts still reached');
for (const lang of part('change') ? ['en', 'es'] : []) {
  for (const size of [SIZES[0], SIZES[2]]) {
    const label = `${lang}, ${size.name}`;
    const { context, page, errors } = await open({ lang, width: size.width, height: size.height });
    await toMood(page);
    await tap(page, '#tl-flow-faces [data-value="2"]');
    await tap(page, '#tl-flow-faces [data-value="4"]');
    const pressed = await page.evaluate(() => Array.from(document.querySelectorAll('#tl-flow-faces [aria-pressed="true"]')).map((b) => b.getAttribute('data-value')).join(','));
    check(pressed === '4', `${label}: a second tap changes the mood (now ${pressed})`);
    check((await where(page, '#tl-flow-done')).reached, `${label}: and Done is still on screen`);
    // Each optional control, brought to the screen the way the keyboard or a screen reader brings it.
    const covered = [];
    for (const selector of ['tired', 'stressed', 'happy', 'focused', 'anxious', 'grateful'].map((v) => `#tl-flow-tags [data-value="${v}"]`).concat('#tl-flow-note')) {
      await page.focus(selector);
      await page.waitForTimeout(450); // the page scrolls smoothly to what has the focus
      if (!(await where(page, selector)).reached) covered.push(selector);
    }
    check(covered.length === 0, `${label}: every optional word and the note can be reached, none under Done or the tab bar` + (covered.length ? ' (covered: ' + covered.join(', ') + ')' : ''));
    await tap(page, '#tl-flow-tags [data-value="tired"]');
    await page.fill('#tl-flow-note', 'A made-up note');
    check((await where(page, '#tl-flow-done')).reached, `${label}: Done is on screen after a word and a note`);
    const order = await page.evaluate(() => { const all = Array.from(document.querySelectorAll('#tl-flow button, #tl-flow input')).filter((el) => el.getClientRects().length); return all.indexOf(document.getElementById('tl-flow-done')) > all.indexOf(document.getElementById('tl-flow-note')); });
    check(order, `${label}: Done comes after the note for a keyboard or a screen reader`);
    await tap(page, '#tl-flow-done');
    await page.waitForTimeout(400);
    const item = ((await readStored(page, LOG)) || []).find((entry) => entry.kind === 'quick') || {};
    check(item.mood === 4 && (item.tags || []).length === 1 && item.note === 'A made-up note', `${label}: the check-in kept is the last mood, the word, and the note`);
    check(errors.length === 0, `${label}: no script errors` + (errors.length ? ': ' + errors[0] : ''));
    await context.close();
  }
}

if (part('support')) console.log('\nSupport comes at once after a low mood, whatever the phone\'s storage is doing');
for (const lang of part('support') ? ['en', 'es'] : []) {
  for (const mood of ['1', '2']) {
    for (const storage of [{ delayMs: 4000 }, { delayMs: 4000, fail: true }, { fail: true }]) {
      const label = `${lang}, mood ${mood}, ${storage.fail ? 'a save that fails' : 'a save'}${storage.delayMs ? ' after 4 seconds' : ''}`;
      const { context, page, errors } = await open({ lang });
      await toMood(page);
      await tap(page, `#tl-flow-faces [data-value="${mood}"]`);
      await pretend(page, storage);
      const before = Date.now();
      await tap(page, '#tl-flow-done');
      const came = await page.waitForSelector('#tl-flow-support:not([hidden])', { timeout: 500 }).then(() => true, () => false);
      check(came, `${label}: the support step is on screen within half a second` + (came ? ` (${Date.now() - before} ms)` : ''));
      if (!came) await page.waitForSelector('#tl-flow-support:not([hidden])', { timeout: 15000 }).catch(() => {});
      const waited = Date.now() - before;
      if (!came) console.log(`       it came after ${waited} ms`);
      const top = await page.evaluate(() => { const box = document.getElementById('tl-flow-support'); const bar = document.querySelector('.crisis-bar'); return Math.round(box.getBoundingClientRect().top - bar.getBoundingClientRect().bottom); });
      check(top >= -1 && top < 400, `${label}: it starts at the top of the screen, under the crisis strip (${top} points below it)`);
      check(await page.evaluate(() => Boolean(document.querySelector('#tl-flow-support a[href="tel:988"]') && document.querySelector('#tl-flow-support a[href^="sms:988"]') && document.querySelector('#tl-flow-support a[href="tel:911"]'))), `${label}: with Call 988, Text 988 and Call 911 on it`);
      check(!(await showing(page, '#tl-flow-done')) && !(await showing(page, '#tl-flow-thanks')), `${label}: and no Done or thanks beside it`);
      check(errors.length === 0, `${label}: no script errors` + (errors.length ? ': ' + errors[0] : ''));
      await context.close();
    }
  }
}

if (part('taps')) console.log('\nOne check-in is kept, however often Done is tapped');
for (const mood of part('taps') ? ['1', '4'] : []) {
  for (const storage of [{ delayMs: 1500 }, { delayMs: 1500, fail: true }, null]) {
    const label = `mood ${mood}, ${!storage ? 'a quick save' : storage.fail ? 'a slow save that fails' : 'a slow save'}`;
    const { context, page, errors } = await open({ touch: true });
    await toMood(page);
    await tap(page, `#tl-flow-faces [data-value="${mood}"]`);
    if (storage) await pretend(page, storage);
    // Five taps where Done is, as fast as a thumb, then five more from a switch or a screen reader.
    const at = await page.evaluate(() => { const r = document.getElementById('tl-flow-done').getBoundingClientRect(); window.scrollBy({ top: Math.max(0, r.bottom - window.innerHeight + 120), behavior: 'instant' }); const now = document.getElementById('tl-flow-done').getBoundingClientRect(); return { x: now.left + now.width / 2, y: now.top + now.height / 2 }; });
    for (let i = 0; i < 5; i += 1) { await page.touchscreen.tap(at.x, at.y); await page.waitForTimeout(60); }
    await page.evaluate(() => { for (let i = 0; i < 5; i += 1) document.getElementById('tl-flow-done').click(); });
    await page.waitForTimeout(storage ? 5000 : 600);
    const inMemory = await page.evaluate(() => document.querySelectorAll('#tl-today-list > li').length);
    check(inMemory === 1, `${label}: ten taps on Done make one check-in in today's list (found ${inMemory})`);
    if (!storage || !storage.fail) check((await kept(page)) === 1, `${label}: and one is saved on the phone (found ${await kept(page)})`);
    check(await showing(page, mood === '1' ? '#tl-flow-support' : '#tl-flow-thanks'), `${label}: and the right ending is on screen`);
    check(errors.length === 0, `${label}: no script errors` + (errors.length ? ': ' + errors[0] : ''));
    await context.close();
  }
}

// A thumb that taps twice. Picking a mood twice is not Done; tapping Done twice is not a choice on the next step.
for (const [lang, size] of part('thumb') ? [['en', SIZES[0]], ['es', SIZES[0]], ['en', SIZES[1]], ['es', SIZES[2]], ['en', SIZES[4]]] : []) {
  for (const mood of ['1', '2', '3', '4', '5']) {
    const label = `${lang}, ${size.name}, mood ${mood}`;
    const { context, page, errors } = await open({ lang, width: size.width, height: size.height, touch: true });
    // What a tap would have started, noted and stopped. No link is ever followed.
    await page.evaluate(() => { window.__pressed = []; window.addEventListener('click', (e) => { const link = e.target.closest('a, button'); if (link) window.__pressed.push(link.id || link.getAttribute('href') || link.textContent.trim().slice(0, 30)); if (link && link.matches('a')) e.preventDefault(); }); });
    await toMood(page);
    const at = await page.evaluate((m) => { const el = document.querySelector(`#tl-flow-faces [data-value="${m}"]`); const tabs = document.querySelector('.tl-tabbar').getBoundingClientRect().top; let r = el.getBoundingClientRect(); if (r.bottom > tabs) window.scrollBy({ top: r.bottom - tabs + 2, behavior: 'instant' }); r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, mood);
    await page.touchscreen.tap(at.x, at.y);
    await page.waitForTimeout(90);
    await page.touchscreen.tap(at.x, at.y);
    await page.waitForTimeout(120);
    check((await kept(page)) === 0 && await showing(page, '#tl-flow-done'), `${label}: tapping the mood twice doesn't finish the check-in`);
    await page.waitForTimeout(700);
    await page.evaluate(() => { window.__pressed.length = 0; });
    const done = await page.evaluate(() => { const r = document.getElementById('tl-flow-done').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
    for (let i = 0; i < 4; i += 1) { await page.touchscreen.tap(done.x, done.y); await page.waitForTimeout(90); }
    const pressed = await page.evaluate(() => window.__pressed.filter((name) => name !== 'tl-flow-done'));
    check(pressed.length === 0, `${label}: tapping Done four times presses nothing on the next step` + (pressed.length ? ` (pressed: ${pressed.join(', ')})` : ''));
    check(await showing(page, Number(mood) <= 2 ? '#tl-flow-support' : '#tl-flow-thanks'), `${label}: and the right ending stays on screen`);
    check((await kept(page)) === 1, `${label}: with one check-in kept`);
    // After a moment, the same place works as usual.
    await page.waitForTimeout(700);
    await page.evaluate(() => { const b = Array.from(document.querySelectorAll('#tl-flow .tl-flow-step:not([hidden]) [data-tl-go="home"]')).find((n) => n.getClientRects().length); b.scrollIntoView({ block: 'center', behavior: 'instant' }); });
    await page.click('#tl-flow .tl-flow-step:not([hidden]) [data-tl-go="home"]');
    check(await showing(page, '#tl-home'), `${label}: "Back to home" works`);
    check(errors.length === 0, `${label}: no script errors` + (errors.length ? ': ' + errors[0] : ''));
    await context.close();
  }
}

if (part('noted')) {
  console.log('\nAfter the phone said it can\'t save, Done is above that line');
  for (const [lang, size] of [['en', SIZES[1]], ['es', SIZES[2]], ['en', SIZES[0]]]) {
    const label = `${lang}, ${size.name}`;
    const { context, page, errors } = await open({ lang, width: size.width, height: size.height });
    await pretend(page, { fail: true });
    await toMood(page);
    await tap(page, '#tl-flow-faces [data-value="3"]');
    await tap(page, '#tl-flow-done');
    await page.waitForTimeout(300);
    check(await showing(page, '#tl-save-note'), `${label}: the app says it can't save`);
    await toMood(page);
    await tap(page, '#tl-flow-faces [data-value="4"]');
    await page.waitForTimeout(150);
    const done = await where(page, '#tl-flow-done');
    check(done.reached && (done.whole || done.seen >= 44), `${label}: in the next check-in, Done can be seen and tapped above that line (${done.seen} of ${done.height} points)`);
    check(errors.length === 0, `${label}: no script errors` + (errors.length ? ': ' + errors[0] : ''));
    await context.close();
  }
}

if (part('leave')) {
  console.log('\nA save that is still going on never holds anyone on the screen');
  const { context, page, errors } = await open();
  await toMood(page);
  await tap(page, '#tl-flow-faces [data-value="4"]');
  await pretend(page, { delayMs: 3000 });
  await tap(page, '#tl-flow-done');
  await page.waitForTimeout(150);
  const held = await page.evaluate(() => Array.from(document.querySelectorAll('#tl-tabbar button, #tl-flow [data-tl-back], #tl-flow [data-tl-go]')).filter((b) => b.getClientRects().length && (b.disabled || b.getAttribute('aria-disabled') === 'true')).length);
  check(held === 0, 'while the phone is saving, no tab, Back, or "Back to home" is switched off');
  await page.click('#tl-tabbar [data-tl-tab-btn="meditate"]');
  check(await showing(page, '#tl-meditate'), 'a tab opens while the phone is still saving');
  await page.click('#tl-tabbar [data-tl-tab-btn="checkin"]');
  await page.waitForTimeout(200);
  // A second check-in, started before the first has finished saving, is a second check-in.
  check(await showing(page, '#tl-checkin'), 'the Check-in tab opens on its own first screen, not on the check-in just finished');
  if (await showing(page, '#tl-checkin')) await toMood(page);
  await tap(page, '#tl-flow-faces [data-value="5"]');
  check((await where(page, '#tl-flow-done')).reached, 'a new check-in can be started straight away, and Done is on screen in it');
  await tap(page, '#tl-flow-done');
  await page.waitForTimeout(7500);
  check((await kept(page)) === 2, `two check-ins, one after the other, are both saved (found ${await kept(page)})`);
  check(errors.length === 0, 'no script errors' + (errors.length ? ': ' + errors[0] : ''));
  await context.close();
}

if (part('back')) {
  console.log('\nComing back from another screen');
  const { context, page, errors } = await open();
  await toMood(page);
  await tap(page, '#tl-flow-faces [data-value="2"]');
  // Left before Done: nothing was submitted, so nothing is kept and no support step is forced.
  await page.click('#tl-tabbar [data-tl-tab-btn="home"]');
  await page.waitForTimeout(200);
  check((await kept(page)) === 0 && !(await showing(page, '#tl-flow-support')), 'a low mood that was picked and left, without Done, keeps nothing');
  await page.click('#tl-tabbar [data-tl-tab-btn="checkin"]');
  await page.waitForTimeout(200);
  if (!(await showing(page, '#tl-flow'))) { await page.click('#tl-checkin [data-tl-push="flow"]'); await page.waitForSelector('#tl-flow:not([hidden])'); }
  if (await page.isVisible('#tl-flow-skip')) await page.click('#tl-flow-skip');
  await page.waitForTimeout(150);
  check(!(await showing(page, '#tl-flow-done')), 'back in the check-in, it starts again: no mood picked, no Done yet');
  await tap(page, '#tl-flow-faces [data-value="1"]');
  await page.waitForTimeout(120);
  check((await where(page, '#tl-flow-done')).reached, 'and Done is on screen again once a mood is picked');
  await pretend(page, { delayMs: 2500 });
  await tap(page, '#tl-flow-done');
  await page.waitForSelector('#tl-flow-support:not([hidden])', { timeout: 500 }).catch(() => {});
  check(await showing(page, '#tl-flow-support'), 'support is on screen while the phone is still saving');
  // A screen opened from the support step, and back, while the save is still going on.
  const opener = await page.evaluate(() => { const b = Array.from(document.querySelectorAll('#tl-flow-support [data-tl-over]')).find((el) => el.getClientRects().length); return b ? b.getAttribute('data-tl-push') : ''; });
  if (opener) {
    await page.click(`#tl-flow-support [data-tl-push="${opener}"]:visible`);
    await page.waitForSelector(`#tl-${opener}:not([hidden])`);
    await page.click(`#tl-${opener} [data-tl-back]`);
    await page.waitForTimeout(250);
  }
  check(Boolean(opener) && await showing(page, '#tl-flow-support'), `Back from a screen opened there (${opener || 'none found'}) returns to the support step`);
  check(!(await showing(page, '#tl-flow-done')), 'and to no Done that could be tapped again');
  await page.waitForTimeout(6000);
  check((await kept(page)) === 1, `one check-in is saved after all of that (found ${await kept(page)})`);
  check(errors.length === 0, 'no script errors' + (errors.length ? ': ' + errors[0] : ''));
  await context.close();
}

await browser.close();
console.log(`\n${tally.passes} passed, ${tally.failures} failed. Desktop Chromium only, with stand-ins for the phone; not a phone. No call, text, or chat was started.`);
process.exit(tally.failures ? 1 : 0);
