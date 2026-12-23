// Every button, link, switch and field on every screen, pressed one at a time from a fresh start by a made-up person
// who has used the whole app. Each must do something a person can notice, without an error, a blank page, a control
// that can't be reached, or the crisis strip going away.
//   node test/press-test.mjs                 everything: `npm run test:press`, about 25 minutes, so not in `npm test`
//   node test/press-test.mjs en settings     one language and one screen; add `list` to see what each one did
// Desktop Chromium, muted, with stand-ins for the phone. Calls, texts and outside pages are never opened: the address is
// read instead. Not a phone.
import { writeFile } from 'node:fs/promises';
import { SCREENS, OTHER_SCREENS } from './app-screens.mjs';
import { counter, serve, pagePath, SEEDED } from './helpers.mjs';
import { openBrowser } from './quiet.mjs';
import { usedLife } from './made-up-life.mjs';

const args = process.argv.slice(2);
const list = args.includes('list');
const langs = ['en', 'es'].filter((l) => !args.some((a) => a === 'en' || a === 'es') || args.includes(l));
const wanted = args.filter((a) => !['en', 'es', 'list'].includes(a) && !a.endsWith('.json'));
const report = args.find((a) => a.endsWith('.json'));
const { check, tally } = counter();
const { base, close } = await serve();
const browser = await openBrowser();

// Screens that are reached from another one.
const FIRST = { share: ['daily-result'], 'player-end': ['player'], 'complete-support': ['complete'], 'ride-step': ['ride'] };
const PAGES = ['', 'about/', 'after-a-loss/', 'after-an-attempt/', 'card/', 'get-help/', 'help-someone/', 'learn/', 'not-sure/', 'research/', 'right-now/', 'safety-plan/', 'teens/'];
const PAGES_ES = ['es/', 'es/acerca-de/', 'es/despues-de-una-perdida/', 'es/despues-de-un-intento/', 'es/tarjeta/', 'es/obtener-ayuda/', 'es/ayudar-a-alguien/', 'es/aprender/', 'es/que-siento/', 'es/investigacion/', 'es/ahora-mismo/', 'es/plan-de-seguridad/', 'es/adolescentes/'];
const LIFE = usedLife();
// Everything a person can press, on screen now. `shell` is the part every screen shares; it is pressed from Home only.
const FIND = `(shell) => {
  const all = Array.from(document.querySelectorAll('button, a[href], input, select, textarea, summary, [role="button"], [role="switch"]'));
  const seen = {};
  return all.filter((el) => {
    const box = el.closest('label') || el;
    if (!box.getClientRects().length || el.disabled || el.type === 'hidden' || el.type === 'file') return false;
    const style = getComputedStyle(box);
    if (style.visibility === 'hidden' || el.closest('[aria-hidden="true"], [inert], .skip-link')) return false;
    // An open menu lies over the screen under it: only what is in the menu and the strip can be pressed then.
    if (document.querySelector('.menu-button[aria-expanded="true"]') && !el.closest('.crisis-bar, header, .site-header, #tl-tabbar')) return false;
    return shell || !el.closest('.crisis-bar, header, .site-header, #tl-tabbar, footer, #support');
  }).map((el) => {
    const label = (el.getAttribute('aria-label') || (el.closest('label') || el).textContent || el.name || '').replace(/\\s+/g, ' ').trim().slice(0, 70);
    const name = [el.tagName.toLowerCase(), el.type || '', el.id, el.getAttribute('href') || '', el.value && el.type !== 'text' ? el.value : '', label].join('|').slice(0, 200);
    seen[name] = (seen[name] || 0) + 1;
    el.setAttribute('data-press', name + '#' + seen[name]);
    return { key: name + '#' + seen[name], tag: el.tagName, type: el.type || '', href: el.getAttribute('href') || '', label, id: el.id };
  });
}`;
const LOOK = `() => {
  const vis = (el) => el.getClientRects().length > 0;
  const text = document.body.innerText || '';
  return {
    at: location.pathname + location.hash, focus: document.activeElement ? (document.activeElement.id || document.activeElement.tagName) : '',
    screen: Array.from(document.querySelectorAll('.tl-screen')).filter(vis).map((s) => s.id).join('+'), scroll: Math.round(window.scrollY), text,
    checked: Array.from(document.querySelectorAll('input:checked, [aria-pressed="true"], [aria-checked="true"], [aria-expanded="true"], [aria-current], option:checked')).filter(vis).length,
    store: JSON.stringify(Object.entries(localStorage).sort()), phone: JSON.stringify([window.__tidelight && window.__tidelight.scheduled, window.pressed]),
    strip: ['a[href="tel:988"]', 'a[href^="sms:988"]', 'a[href="tel:911"]', '.quick-exit'].every((s) => { const el = document.querySelector('.crisis-bar ' + s); return el && vis(el); }),
    bad: document.querySelector('#tl-licenses:not([hidden])') ? '' : (text.match(/.{0,30}(undefined|\\[object|NaN|\\bnull\\b|\\{[a-z]+\\}).{0,20}/) || [''])[0], sideways: document.body.scrollWidth > window.innerWidth + 1,
  };
}`;
const INIT = `(() => {
  window.pressed = [];
  window.moved = 0;
  window.__tidelight = Object.assign(window.__tidelight || {}, {
    grantNotifications: true, grantLocation: true, scheduled: [],
    pickContact: () => ({ name: 'Picked Person', phone: '555-0109' }),
    pickPlace: () => ({ name: 'Picked place', latitude: 2, longitude: 2, radius: 150 }),
    pickPhoto: () => ({ cancelled: true }),
    onShareFile: (o) => { window.pressed.push('file:' + o.name); return { completed: true }; },
  });
  window.open = (url) => { window.pressed.push('open:' + url); return null; };
  window.print = () => { window.pressed.push('print'); };
  try { Object.defineProperty(navigator, 'share', { configurable: true, value: async (o) => { window.pressed.push('share:' + (o.text || '').length); } }); } catch (e) { /* as it is */ }
  // Whatever would leave the page is written down instead.
  window.addEventListener('click', (event) => {
    const link = event.target.closest && event.target.closest('a[href]');
    if (!link || event.defaultPrevented) return;
    const to = new URL(link.getAttribute('href'), location.href);
    if (to.origin === location.origin && to.pathname === location.pathname && to.hash) return;
    event.preventDefault();
    window.pressed.push('goes:' + (to.origin === location.origin ? to.pathname + to.hash : to.href));
  });
  document.addEventListener('DOMContentLoaded', () => new MutationObserver((all) => { window.moved += all.length; }).observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true }));
})()`;

async function open(lang, screen) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce', serviceWorkers: 'block' });
  const errors = [];
  await context.route((url) => url.origin !== new URL(base).origin, (route) => { errors.push('asked for ' + route.request().url()); route.abort(); });
  await context.addInitScript(SEEDED);
  await context.addInitScript(`try { if (!localStorage.getItem('tidelight.log.v1')) { const all = ${JSON.stringify(LIFE)}; Object.keys(all).forEach((k) => localStorage.setItem(k, typeof all[k] === 'string' ? all[k] : JSON.stringify(all[k]))); } } catch (e) { /* first load */ }`);
  await context.addInitScript(INIT);
  const page = await context.newPage();
  page.setDefaultTimeout(6000);
  page.on('pageerror', (error) => errors.push(String(error).slice(0, 200)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text().slice(0, 200)); });
  if (screen.path !== undefined) { await page.goto(base + screen.path); await page.waitForTimeout(250); } else {
    await page.goto(base + pagePath(lang));
    await page.waitForSelector('html.app-ready');
    for (const id of FIRST[screen.id] || []) { await SCREENS.find((s) => s.id === id).go(page); await page.waitForTimeout(200); }
    await screen.go(page);
    await page.waitForTimeout(250);
  }
  return { context, page, errors };
}
const shell = (screen) => screen.id === 'home' || screen.id === 'home-menu-open' || screen.path !== undefined;

async function press(lang, screen, one) {
  const { context, page, errors } = await open(lang, screen);
  const out = { lang, screen: screen.id, label: one.label, key: one.key, did: [], wrong: [] };
  try {
    const now = (await page.evaluate(`(${FIND})(${shell(screen)})`)).find((c) => c.key === one.key);
    if (!now) { out.wrong.push('was not there the second time'); return out; }
    const target = page.locator(`[data-press=${JSON.stringify(one.key)}]`).first();
    // What is inside a closed "Show sources" is opened first, as a person would.
    await target.evaluate((el) => { const summary = el.closest('summary'); for (let d = (summary ? summary.parentElement.parentElement : el).closest('details'); d; d = d.parentElement.closest('details')) d.open = true; });
    // In sight first, and quiet: what the page does by itself doesn't count.
    await target.evaluate((el) => (el.closest('label') || el).scrollIntoView({ block: 'center', behavior: 'instant' }));
    let before = await page.evaluate(`(${LOOK})()`);
    for (let i = 0; i < 12; i += 1) { await page.waitForTimeout(100); const later = await page.evaluate(`(${LOOK})()`); const still = later.store === before.store && later.text === before.text && later.scroll === before.scroll; before = later; if (still && i > 1) break; }
    await page.evaluate(() => { window.moved = 0; });
    try {
      if (one.tag === 'SELECT') await target.selectOption({ index: 1 });
      else if (one.tag === 'TEXTAREA' || (one.tag === 'INPUT' && !['checkbox', 'radio', 'range', 'button', 'submit'].includes(one.type))) {
        await target.fill({ date: '1990-05-05', time: '10:30', 'datetime-local': '2030-05-05T10:30', number: '3', tel: '555-0100' }[one.type] || 'made-up words');
        out.did.push('takes writing');
      } else if (one.type === 'range') { await target.focus(); await page.keyboard.press('ArrowRight'); } else if (['checkbox', 'radio'].includes(one.type)) {
        const label = page.locator('label', { has: target }).first();
        await (await label.count() ? label : target).click({ timeout: 2500 });
      } else await target.click({ timeout: 2500 });
    } catch (e) { out.wrong.push('could not be pressed: ' + String(e.message).split('\n').filter((l) => /intercepts|not visible|outside|Timeout|stable/.test(l)).slice(0, 2).join(' ').slice(0, 220)); return out; }
    await page.waitForTimeout(450);
    const after = await page.evaluate(`(${LOOK})()`);
    const moved = await page.evaluate(() => window.moved);
    const went = await page.evaluate(() => window.pressed);
    if (after.at !== before.at) out.did.push('opens ' + after.at);
    if (after.screen !== before.screen) out.did.push('shows ' + after.screen);
    went.forEach((w) => out.did.push(w));
    if (after.store !== before.store) { const a = new Map(JSON.parse(after.store)); const b = new Map(JSON.parse(before.store)); out.did.push('saves ' + Array.from(new Set([...a.keys(), ...b.keys()])).filter((k) => a.get(k) !== b.get(k)).map((k) => k.replace('tidelight.', '')).join(',')); }
    if (after.checked !== before.checked) out.did.push('is marked');
    if (after.text !== before.text) out.did.push('changes the words');
    if (Math.abs(after.scroll - before.scroll) > 4) out.did.push('scrolls');
    if (after.focus !== before.focus && !out.did.length) out.did.push('moves to ' + after.focus);
    if (!out.did.length && moved > 0) out.did.push('only small changes (' + moved + ')');
    if (!out.did.length && one.type === 'radio') out.did.push('was already chosen');
    if (!out.did.length && /aria-current/.test(await target.evaluate((el) => el.outerHTML.slice(0, 400)).catch(() => ''))) out.did.push('is the page already open');
    if (!out.did.length) out.wrong.push('does nothing a person can notice');
    for (const w of went.filter((x) => x.startsWith('goes:/'))) { const status = await page.evaluate(async (u) => (await fetch(u.split('#')[0])).status, w.slice(5)); if (status !== 200) out.wrong.push(`leads to a page that isn't there: ${w.slice(5)}`); }
    if (!after.strip) out.wrong.push('the crisis strip is gone');
    if (after.bad) out.wrong.push('odd words on screen: ' + after.bad);
    if (after.sideways) out.wrong.push('the page now moves sideways');
    if (!after.text.trim()) out.wrong.push('the page is blank');
  } finally {
    errors.forEach((e) => out.wrong.push('error: ' + e));
    await context.close();
  }
  return out;
}

const jobs = [];
const done = [];
const screensFor = (lang) => [...SCREENS, ...OTHER_SCREENS, ...(lang === 'en' ? PAGES : PAGES_ES).map((path) => ({ id: 'page:' + (path || 'home'), path }))].filter((s) => !wanted.length || wanted.includes(s.id));
const run = async (work, n) => { await Promise.all(Array.from({ length: n }, async () => { while (work.length) await work.shift()(); })); };
const LANES = Number(process.env.PRESS_LANES || 5);
await run(langs.flatMap((lang) => screensFor(lang).map((screen) => async () => {
  let opened;
  try { opened = await open(lang, screen); } catch (e) { done.push({ lang, screen: screen.id, label: '(the screen)', did: [], wrong: ['could not be opened: ' + String(e.message).split('\n')[0]] }); return; }
  const found = await opened.page.evaluate(`(${FIND})(${shell(screen)})`);
  await opened.context.close();
  found.forEach((one) => jobs.push(async () => { done.push(await press(lang, screen, one).catch((e) => ({ lang, screen: screen.id, label: one.label, key: one.key, did: [], wrong: ['stopped: ' + String(e.message).split('\n')[0]] }))); }));
})), LANES);
console.log(`${jobs.length} things to press.`);
await run(jobs, LANES);
await browser.close();
close();

for (const lang of langs) for (const { id } of screensFor(lang)) {
  const here = done.filter((d) => d.lang === lang && d.screen === id);
  const wrong = here.filter((d) => d.wrong.length);
  if (list) here.forEach((d) => console.log(`${lang} ${id} · ${d.label || d.key} → ${d.did.join('; ')}${d.wrong.length ? '  !! ' + d.wrong.join('; ') : ''}`));
  check(here.length > 0 && !wrong.length, `${lang}, ${id}: all ${here.length} work${wrong.map((d) => `\n         ${d.label || d.key}: ${d.wrong.join('; ')}`).join('')}`);
}
if (report) await writeFile(report, JSON.stringify(done, null, 1));
console.log(`\n${tally.passes} passed, ${tally.failures} failed. ${done.length} controls pressed. Desktop Chromium only, with stand-ins; not a phone. No call, text, or outside page was opened.`);
process.exit(tally.failures ? 1 : 0);
