// Large text on small and ordinary phones, on every screen: no word is broken into pieces when it would fit
// on a line of its own, nothing is cut off or runs off the side, no control lies over another, and every
// control can be brought into view with nothing on top of it.
//   node test/bigtext-test.mjs     (after a build; part of `npm test`). `node test/bigtext-test.mjs es` runs one language.
// Desktop Chromium with the page's text made larger, the way an iPhone's text size does it. Not a phone.
import { readFile, readdir } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { counter, SEEDED } from './helpers.mjs';
import { openBrowser } from './quiet.mjs';
import { walk, walkFirstLaunch } from './app-screens.mjs';

const www = fileURLToPath(new URL('../www/', import.meta.url));
const BASE = 'http://tidelight.test/';
const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2', '.vcf': 'text/vcard' };
const PATHS = { en: 'check-in/', es: 'es/registro-diario/' };
const SIZES = [
  // The sizes in between: a small phone, and "Larger text" (19 points), which is on by default at 65 and over.
  { width: 320, height: 568, text: '100%' }, { width: 320, height: 568, text: '118.75%' }, { width: 390, height: 844, text: '118.75%' }, { width: 390, height: 844, text: '150%' },
  { width: 320, height: 568, text: '200%' }, { width: 320, height: 568, text: '310%' },
  { width: 390, height: 844, text: '100%' }, { width: 390, height: 844, text: '200%' }, { width: 390, height: 844, text: '310%' },
];
const { check, tally } = counter();
const browser = await openBrowser();
const langs = process.argv[2] ? [process.argv[2]] : ['en', 'es'];

async function open(lang, seeded) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', reducedMotion: 'reduce' });
  await context.route('**/*', async (route) => {
    const url = new URL(route.request().url());
    if (url.origin + '/' !== BASE) return route.abort();
    let file = decodeURIComponent(url.pathname);
    if (file.endsWith('/')) file += 'index.html';
    try { return route.fulfill({ status: 200, contentType: TYPES[extname(file)] || 'application/octet-stream', body: await readFile(join(www, normalize(file))) }); } catch (e) { return route.fulfill({ status: 404, body: '' }); }
  });
  await context.addInitScript(() => { window.__tidelight = { clockRate: 1 }; });
  if (seeded) await context.addInitScript(SEEDED);
  const page = await context.newPage();
  await page.goto(BASE + PATHS[lang]);
  await page.waitForSelector('html.app-ready');
  return { context, page };
}

// What is wrong with the layout of what is on screen now.
const look = (page) => page.evaluate(() => {
  const wide = document.documentElement.clientWidth;
  const root = document.scrollingElement;
  const shown = (el) => { if (!el.checkVisibility()) return false; /* in a closed "Show sources", say */ for (let n = el; n && n.nodeType === 1; n = n.parentElement) { const cs = getComputedStyle(n); if (n.hidden || cs.display === 'none' || cs.visibility === 'hidden' || cs.clipPath !== 'none' || cs.clip === 'rect(0px, 0px, 0px, 0px)') return false; } return el.getClientRects().length > 0; };
  const nameOf = (el) => { const own = (n) => (n.id ? '#' + n.id : n.tagName.toLowerCase() + (n.classList.length ? '.' + Array.from(n.classList).slice(0, 2).join('.') : '')); const near = el.closest('[id]'); return (near && near !== el ? '#' + near.id + ' ' : '') + own(el); };
  const out = { broken: [], cut: [], off: [], over: [], hidden: [] };
  // Words in pieces.
  const texts = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  const seen = new Map();
  for (let node = texts.nextNode(); node; node = texts.nextNode()) {
    if (!/[^\s]/.test(node.data) || !node.parentElement || node.parentElement.closest('script, style, template, option, textarea, #tl-licenses-text')) continue; // (the licenses are other people's text)
    if (!seen.has(node.parentElement)) seen.set(node.parentElement, shown(node.parentElement));
    if (!seen.get(node.parentElement)) continue;
    for (const word of node.data.matchAll(/[\p{L}\p{N}'’]{2,}/gu)) {
      // An address, such as 988lifeline.org, is divided wherever it has to be.
      const from = node.data.slice(0, word.index).search(/\S*$/);
      const token = node.data.slice(from).match(/^\S*/)[0];
      if (/[\p{L}\p{N}][./@][\p{L}\p{N}]/u.test(token)) continue;
      // Words the page ties together ("dónde empezar →", with spaces that don't break) are one run, too long for a line here.
      const run = node.data.slice(node.data.slice(0, word.index).search(/[^ \n\t]*$/)).match(/^[^ \n\t]*/)[0];
      if (/\u00a0/.test(run) && run.length >= 12) continue;
      range.setStart(node, word.index); range.setEnd(node, word.index + word[0].length);
      const rects = Array.from(range.getClientRects()).filter((r) => r.width > 0.5);
      const tops = new Set(rects.map((r) => Math.round(r.top / 4)));
      if (rects.length < 2 || tops.size < 2) continue;
      // The room the word had: its own block, less the space inside it. A long word may be divided once, with
      // a hyphen; one wider than its block has to be, into pieces that can still be read.
      let block = node.parentElement;
      while (/^inline/.test(getComputedStyle(block).display) && !/inline-(flex|grid|block)/.test(getComputedStyle(block).display) && block.parentElement) block = block.parentElement;
      const cs = getComputedStyle(block);
      const room = block.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      const whole = rects.reduce((sum, r) => sum + r.width, 0);
      const letters = word[0].length;
      const fine = whole > room ? letters / tops.size >= 4 : token.length >= 10 && tops.size === 2;
      const squeezed = whole > room && whole <= wide * 0.6;
      if (!fine || squeezed) out.broken.push(`"${word[0]}" in ${tops.size} pieces, ${nameOf(node.parentElement)}`);
    }
  }
  const boxes = Array.from(document.querySelectorAll('body *')).filter((el) => shown(el));
  boxes.forEach((el) => {
    const cs = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    if (r.width && el.textContent.trim() && !el.closest('svg') && (r.right > wide + 1.5 || r.left < -1.5)) out.off.push(nameOf(el));
    if (/hidden|clip/.test(cs.overflowX + cs.overflowY) && el !== document.body && el.textContent.trim() && r.width > 2 && (el.scrollWidth > el.clientWidth + 2 || el.scrollHeight > el.clientHeight + 2)) out.cut.push(nameOf(el));
  });
  // Controls: none over another, and each can be brought into view with nothing on top of it.
  const fixed = (el) => { for (let n = el; n && n.nodeType === 1; n = n.parentElement) if (/fixed|sticky/.test(getComputedStyle(n).position)) return true; return false; };
  // The website's menu, opened on purpose, lies over the page under it.
  const menu = document.querySelector('.menu-button[aria-expanded="true"]');
  const controls = menu ? [] : boxes.filter((el) => el.matches('a[href], button, select, textarea, summary, input:not([type="hidden"])') && !el.disabled && !fixed(el) && !el.matches('.skip-link'));
  const rects = controls.map((el) => el.getBoundingClientRect());
  controls.forEach((a, i) => { for (let j = i + 1; j < controls.length; j += 1) { const b = controls[j]; if (a.contains(b) || b.contains(a) || (a.closest('label') && a.closest('label') === b.closest('label'))) continue; const w = Math.min(rects[i].right, rects[j].right) - Math.max(rects[i].left, rects[j].left); const h = Math.min(rects[i].bottom, rects[j].bottom) - Math.max(rects[i].top, rects[j].top); if (w > 4 && h > 4 && getComputedStyle(a).display !== 'inline' && getComputedStyle(b).display !== 'inline') out.over.push(`${nameOf(a)} and ${nameOf(b)}`); } });
  const at = root.scrollTop;
  document.documentElement.style.scrollBehavior = 'auto';
  // The room between the crisis strip and the tab bar, whichever is on screen.
  const strip = document.querySelector('.crisis-bar');
  const bar = document.getElementById('tl-tabbar');
  const from = strip && /fixed|sticky/.test(getComputedStyle(strip).position) ? strip.offsetHeight : 0;
  const to = window.innerHeight - (bar && bar.getClientRects().length ? bar.offsetHeight : 0);
  controls.forEach((el) => {
    const first = Array.from(el.getClientRects())[0];
    window.scrollTo({ top: root.scrollTop + first.top + Math.min(first.height, to - from) / 2 - (from + to) / 2, behavior: 'instant' });
    const r = Array.from(el.getClientRects())[0];
    const x = Math.min(wide - 2, Math.max(1, r.left + r.width / 2));
    const y = r.top + Math.min(r.height, to - from) / 2;
    const hit = document.elementFromPoint(x, y);
    const label = el.labels && el.labels[0];
    if (!hit || !(el.contains(hit) || hit.contains(el) || (label && label.contains(hit)))) out.hidden.push(`${nameOf(el)} under ${hit ? nameOf(hit) : 'nothing'}`);
  });
  window.scrollTo({ top: at, behavior: 'instant' });
  Object.keys(out).forEach((k) => { out[k] = Array.from(new Set(out[k])); });
  return out;
});
const WHAT = { broken: 'no word is in pieces when it would fit on a line', cut: 'nothing is cut off', off: 'nothing runs off the side', over: 'no control lies over another', hidden: 'every control can be reached with nothing on top of it' };

for (const lang of langs) {
  console.log(`\nLarge text, ${lang === 'es' ? 'Spanish' : 'English'}`);
  const found = {}; // "size, what" -> { where -> screens }
  let screens = 0;
  const moving = new Set(); // what still moves on a phone set to Reduce Motion
  const each = async (screen, page, problem) => {
    if (problem) { check(false, `${screen.name}: ${problem}`); return; }
    screens += 1;
    (await page.evaluate(() => document.getAnimations().filter((a) => a.playState !== 'finished' && a.effect && a.effect.getKeyframes().some((k) => k.transform && k.transform !== 'none')).map((a) => a.animationName || 'a transition'))).forEach((name) => moving.add(`${name} on ${screen.id}`));
    for (const size of SIZES) {
      await page.setViewportSize({ width: size.width, height: size.height });
      await page.evaluate((text) => { document.documentElement.style.fontSize = text; window.dispatchEvent(new Event('resize')); }, size.text);
      await page.waitForTimeout(60);
      const result = await look(page);
      Object.entries(result).forEach(([what, list]) => list.forEach((where) => { const key = `${size.width} by ${size.height}, text ${size.text}|${what}`; found[key] = found[key] || {}; (found[key][where] = found[key][where] || []).push(screen.id); }));
    }
    await page.setViewportSize({ width: 390, height: 844 });
    await page.evaluate(() => { document.documentElement.style.fontSize = ''; window.dispatchEvent(new Event('resize')); });
  };
  const first = await open(lang, false);
  await walkFirstLaunch(first.page, each, { settle: 40 });
  await first.context.close();
  const { context, page } = await open(lang, true);
  await walk(page, each, { settle: 40 });
  // The website's own pages, as they are inside the app: Get help, Not sure, For teens, and the rest.
  const pages = (await readdir(www, { recursive: true })).filter((f) => f.endsWith('index.html') && f.startsWith('es/') === (lang === 'es') && f !== PATHS[lang] + 'index.html').map((f) => f.slice(0, -'index.html'.length));
  for (const path of pages) { await page.goto(BASE + path); await page.waitForTimeout(80); await each({ id: '/' + path, name: '/' + path }, page, null); }
  check(pages.length > 10, `${lang}: and ${pages.length} of the website's pages, as the app shows them`);
  await context.close();
  check(screens > 40, `${screens} screens looked at`);
  // The menu. At the largest text its list opened behind the tab bar, so a tap on Menu seemed to do nothing.
  const { context: menuContext, page: menuPage } = await open(lang, true);
  for (const path of [PATHS[lang], lang === 'es' ? 'es/obtener-ayuda/' : 'get-help/']) for (const [w, h, text] of [[320, 568, 100], [390, 844, 100], [320, 568, 200], [390, 844, 200], [320, 568, 310], [390, 844, 310], [844, 390, 200]]) {
    await menuPage.setViewportSize({ width: w, height: h });
    await menuPage.goto(BASE + path);
    await menuPage.waitForTimeout(150);
    await menuPage.evaluate((t) => { document.documentElement.style.fontSize = t + '%'; dispatchEvent(new Event('resize')); }, text);
    await menuPage.waitForTimeout(150);
    const before = await menuPage.evaluate(() => scrollY);
    const seen = await menuPage.evaluate(async () => {
      document.querySelector('.menu-button').click();
      await new Promise((ok) => setTimeout(ok, 120));
      const strip = document.querySelector('.crisis-bar'); const s = strip.getBoundingClientRect();
      const bar = document.getElementById('tl-tabbar').getBoundingClientRect();
      const link = document.querySelector('#site-nav a'); const r = link.getBoundingClientRect();
      const hit = document.elementFromPoint(r.left + 12, r.top + r.height / 2);
      return { open: document.querySelector('.menu-button').getAttribute('aria-expanded'), first: r.top >= s.bottom - 1 && r.bottom <= bar.top + 1, clear: link.contains(hit), stripAt: Math.round(s.top), y: scrollY };
    });
    check(seen.open === 'true' && seen.first && seen.clear && seen.stripAt === 0 && (text > 100 || seen.y === before), `${lang} /${path} ${w} by ${h}, ${text}% text: a tap on Menu shows its first link, between the crisis strip and the tab bar`);
  }
  await menuContext.close();
  check(!moving.size, `${lang}: with Reduce Motion on, nothing slides or grows as a screen opens` + (moving.size ? ': ' + Array.from(moving).slice(0, 6).join('; ') : ''));
  for (const size of SIZES) for (const what of Object.keys(WHAT)) {
    const name = `${size.width} by ${size.height}, text ${size.text}`;
    const list = Object.entries(found[`${name}|${what}`] || {});
    check(!list.length, `${lang}, ${name}: ${WHAT[what]}` + (list.length ? `\n         ${list.length}: ` + list.slice(0, process.env.ALL ? 999 : 12).map(([where, on]) => `${where} [${on.length > 3 ? on.length + ' screens' : on.join(', ')}]`).join('\n         ') : ''));
  }
}
await browser.close();
console.log(`\n${tally.passes} passed, ${tally.failures} failed. Desktop Chromium only, with the page's text made larger; not a phone. No call, text, or chat was started.`);
process.exit(tally.failures ? 1 : 0);
