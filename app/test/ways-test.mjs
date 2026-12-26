// "Other ways to reach someone": a screen inside the app that shows the Get Help page's own list
// of other services (Spanish, Deaf or hard of hearing, veterans, LGBTQ+ youth, text lines, 911),
// word for word and link for link, copied when the app is built. Nothing in it is written for
// the app, so it can't drift from the page a reviewer reads.
//   node test/ways-test.mjs      (after a build; part of `npm test`)
// Desktop Chromium with stand-ins for the phone, muted. Not a phone. No call, text, or chat is
// ever started: crisis links are only checked for being there.
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { tab, safetyFrame, serve, counter, pagePath, noSideways, SEEDED } from './helpers.mjs';
import { openBrowser } from './quiet.mjs';

const { base, close } = await serve();
const { check, tally } = counter();
const www = fileURLToPath(new URL('../www/', import.meta.url));
const axeSource = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');
const name = (lang) => (lang === 'es' ? 'Spanish' : 'English');
const SOURCE = { en: 'get-help/index.html', es: 'es/obtener-ayuda/index.html' };
const tidy = (text) => text.replace(/&amp;/g, '&').replace(/&nbsp;/g, ' ').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, ' ').trim();

// The section as the Get Help page has it: its heading, and every paragraph and small heading in order.
function fromPage(lang) {
  const html = readFileSync(join(www, SOURCE[lang]), 'utf8');
  const section = html.match(/<section id="other-ways"[\s\S]*?<\/section>/)[0];
  const title = tidy(section.match(/<h2[^>]*>([\s\S]*?)<\/h2>/)[1].replace(/<[^>]+>/g, ''));
  const body = section.replace(/<summary>[\s\S]*?<\/summary>/, '');
  const lines = [...body.matchAll(/<(h3|p)\b[^>]*>([\s\S]*?)<\/\1>/g)].map((m) => tidy(m[2].replace(/<[^>]+>/g, '')));
  const links = [...section.matchAll(/<a\b[^>]*\bhref="([^"]+)"/g)].map((m) => m[1].replace(/&amp;/g, '&'));
  return { title, lines, links };
}

async function newPage(browser, lang, { colorScheme = 'light', viewport = { width: 390, height: 844 } } = {}) {
  const context = await browser.newContext({ viewport, colorScheme });
  const errors = [];
  const outside = [];
  await context.route((url) => !url.href.startsWith(base), (route) => { outside.push(route.request().url()); return route.abort(); });
  await context.addInitScript(() => { window.__tidelight = { clockRate: 1 }; });
  await context.addInitScript(SEEDED);
  const page = await context.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(base + pagePath(lang));
  await page.waitForSelector('html.app-ready');
  return { context, page, errors, outside };
}
async function lowCheckIn(page) {
  await tab(page, 'home');
  if (!(await page.isVisible('#tl-home'))) await tab(page, 'home');
  await page.click('#tl-home [data-tl-quick="checkin"]:visible, #tl-home-next:visible');
  if (await page.isVisible('#tl-flow-skip')) await page.click('#tl-flow-skip');
  await page.click('#tl-flow-faces [data-value="1"]');
  await page.click('#tl-flow-done');
  await page.waitForSelector('#tl-flow-support:not([hidden])');
}

const browser = await openBrowser();

for (const lang of ['en', 'es']) {
  console.log(`\nOther ways to reach someone, ${name(lang)}`);
  const source = fromPage(lang);
  check(source.lines.length >= 16 && source.links.length >= 15, `the Get Help page has the section (${source.lines.length} paragraphs and headings, ${source.links.length} links): "${source.title}"`);
  const { context, page, errors, outside } = await newPage(browser, lang);

  // ---- the way in: the support screen after a very low check-in ----
  await lowCheckIn(page);
  const way = await page.evaluate(() => { const box = document.getElementById('tl-flow-support'); const open = box.querySelector('[data-tl-push="ways"]'); const order = Array.from(box.querySelectorAll('a.tl-btn, button')).map((el) => el.getAttribute('href') || el.getAttribute('data-tl-push') || 'other'); const r = open ? open.getBoundingClientRect() : { height: 0 }; return { label: open ? open.textContent.replace(/\s+/g, ' ').trim() : '', h: r.height, order }; });
  check(way.label === source.title && way.h >= 44, `the support screen offers it, under the page's own heading: "${way.label}"`);
  // Changed on December 13, 2026, at a founder's request: after a very low check-in, a prompt to call 988 first could
  // come as a shock, so the person's own tools and gentler options come first and the panel's 988 buttons follow.
  // The crisis bar at the top keeps Call 988, Text 988, and Call 911 on screen the whole time, checked here.
  const bar = await page.evaluate(() => ['.crisis-bar a[href="tel:988"]', '.crisis-bar a[href^="sms:988"]', '.crisis-bar a[href="tel:911"]'].every((sel) => { const el = document.querySelector(sel); const r = el && el.getBoundingClientRect(); return r && r.height > 0 && r.top >= 0 && r.bottom <= innerHeight; }));
  check(bar && way.order.includes('tel:988') && way.order.some((h) => h.startsWith('sms:988')) && way.order.includes('tel:911') && way.order.indexOf('ways') < way.order.indexOf('tel:988'), 'among the gentler options, above the panel\'s Call 988, Text 988, and Call 911, with 988 and 911 on screen in the bar at the top');
  await page.click('#tl-flow-support [data-tl-push="ways"]');
  await page.waitForSelector('#tl-ways:not([hidden])');
  await page.waitForTimeout(700);

  // ---- the screen says exactly what the page says ----
  check((await safetyFrame(page)).length === 0, 'the whole safety frame is on screen with it open');
  const seen = await page.evaluate(() => { const screen = document.getElementById('tl-ways'); const lines = Array.from(screen.querySelectorAll('.tl-ways-body h3, .tl-ways-body p')).map((el) => el.textContent.replace(/\s+/g, ' ').trim()); return { title: document.getElementById('tl-ways-title').textContent.replace(/\s+/g, ' ').trim(), lines, folded: screen.querySelectorAll('details, summary').length, draft: Boolean(screen.querySelector('.tl-draft-tag')), ids: Array.from(document.querySelectorAll('[id]')).map((el) => el.id) }; });
  check(seen.title === source.title, 'its title is the page\'s heading');
  check(JSON.stringify(seen.lines) === JSON.stringify(source.lines), `every paragraph and heading is the page's own, in order, word for word (${seen.lines.length})`);
  check(seen.folded === 0, 'nothing in it is folded behind a tap');
  check(seen.draft, 'it is marked "Draft for review", as the page is');
  check(new Set(seen.ids).size === seen.ids.length, 'no two parts of the page share an id');
  // Link for link: the screen leads exactly where the page leads, and nowhere else.
  const hrefs = await page.evaluate(() => Array.from(document.querySelectorAll('#tl-ways .tl-ways-body a')).map((a) => a.getAttribute('href')));
  check(JSON.stringify(hrefs) === JSON.stringify(source.links), `its ${hrefs.length} links are the page's own, in order, and no others`);
  check(['tel:988', 'tel:911'].every((href) => hrefs.includes(href)) && hrefs.some((href) => href.startsWith('sms:988')), '988 by call and text, and 911, are among them');
  const pills = await page.evaluate(() => Array.from(document.querySelectorAll('#tl-ways .tl-ways-body a.pill')).map((a) => { const r = a.getBoundingClientRect(); return { text: a.textContent.trim(), w: r.width, h: r.height }; }).filter((p) => p.w < 43.5 || p.h < 43.5));
  check(pills.length === 0, 'every button in it is at least 44 points' + (pills.length ? ': ' + pills.map((p) => p.text).join(', ') : ''));
  // Every link in it leads to a page that is inside the app, or to 988's own site.
  const links = await page.evaluate(() => Array.from(document.querySelectorAll('#tl-ways .tl-ways-body a')).map((a) => a.getAttribute('href')));
  const broken = links.filter((href) => { if (/^https:\/\//.test(href)) return false; if (/^(tel|sms):/.test(href)) return false; const path = join(www, pagePath(lang), href.split('#')[0]); return !(existsSync(path) || existsSync(join(path, 'index.html'))); });
  check(links.length >= 2 && broken.length === 0, `every link that isn't a call, a text, or another service's own site leads to a page inside the app` + (broken.length ? ': not ' + broken.join(', ') : ''));
  check(await noSideways(page), 'no sideways scrolling');
  await page.evaluate(axeSource);
  const audit = await page.evaluate(async () => { const result = await window.axe.run('#tl-ways', { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] }, resultTypes: ['violations'] }); return result.violations.filter((v) => ['serious', 'critical'].includes(v.impact)).map((v) => `${v.id}: ${v.nodes.slice(0, 2).map((n) => n.target.join(' ')).join(' | ')}`); });
  check(audit.length === 0, 'the automated accessibility audit finds nothing serious' + (audit.length ? ': ' + audit.join('; ') : ''));

  // ---- Back returns to the support screen, which is as it was ----
  await page.click('#tl-ways [data-tl-back]');
  await page.waitForSelector('#tl-flow-support:not([hidden])');
  check(await page.isVisible('#tl-flow-support a[href="tel:988"]'), 'Back returns to the support screen, with Call 988 on it');

  // ---- the other way in: part 5 of the safety plan ----
  await tab(page, 'checkin');
  if (!(await page.isVisible('#tl-checkin'))) await tab(page, 'checkin');
  await page.click('#tl-checkin-plan');
  await page.waitForSelector('#tl-plan:not([hidden])');
  const fromPlan = await page.evaluate(() => { const b = document.querySelector('#tl-plan [data-plan-part="pros"] [data-tl-push="ways"]'); return b ? b.textContent.replace(/\s+/g, ' ').trim() : ''; });
  check(fromPlan === source.title, 'part 5 of the safety plan offers it too, under the same words');
  await page.click('#tl-plan [data-plan-part="pros"] [data-tl-push="ways"]');
  await page.waitForSelector('#tl-ways:not([hidden])');
  check(await page.isVisible('#tl-ways-title'), 'and it opens from there');

  check(errors.length === 0, 'no script errors' + (errors.length ? ': ' + errors.slice(0, 2).join(' | ') : ''));
  check(outside.length === 0, 'nothing was requested from outside the app');
  await context.close();
}

console.log('\nDark mode, a small phone, and the largest text');
for (const lang of ['en', 'es']) {
  const { context, page } = await newPage(browser, lang, { colorScheme: 'dark', viewport: { width: 320, height: 568 } });
  await lowCheckIn(page);
  await page.click('#tl-flow-support [data-tl-push="ways"]');
  await page.waitForSelector('#tl-ways:not([hidden])');
  await page.waitForTimeout(700);
  await page.evaluate(axeSource);
  const audit = await page.evaluate(async () => { const result = await window.axe.run('#tl-ways', { runOnly: { type: 'tag', values: ['wcag2aa', 'wcag21aa', 'wcag22aa'] }, resultTypes: ['violations'] }); return result.violations.filter((v) => ['serious', 'critical'].includes(v.impact)).map((v) => v.id); });
  check(audit.length === 0, `${name(lang)}, dark, a small phone: the audit finds nothing serious` + (audit.length ? ': ' + audit.join(', ') : ''));
  for (const size of ['200%', '331%']) {
    await page.evaluate((s) => { document.documentElement.style.fontSize = s; }, size);
    await page.waitForTimeout(250);
    const wide = await page.evaluate(() => Array.from(document.querySelectorAll('#tl-ways, #tl-ways *')).filter((el) => { const r = el.getBoundingClientRect(); return r.width > 0 && (r.left < -1 || r.right > window.innerWidth + 1); }).length);
    check(wide === 0, `${name(lang)}, text at ${size}: nothing in it runs off the side`);
  }
  await context.close();
}

await browser.close();
close();
console.log(`\n${tally.passes} passed, ${tally.failures} failed. Desktop Chromium only, with stand-ins for the phone; not a phone. No call, text, or chat was started.`);
process.exit(tally.failures ? 1 : 0);
