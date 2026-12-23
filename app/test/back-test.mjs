// The public website's Daily check-in, and Back: after Quick exit, Back never shows what someone wrote. After a look at
// another Tidelight page, it is still there. Found by the security round of December 23, 2026.
//   node test/back-test.mjs      (no build needed; part of `npm test`)
// Full desktop Chromium with its page keeping on, muted. A local page stands in for weather.gov; nothing leaves this
// computer. Not a phone, and not Safari.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { counter } from './helpers.mjs';
import { openBrowser } from './quiet.mjs';

const { check, tally } = counter();
const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webmanifest': 'application/manifest+json' };
const site = createServer(async (request, response) => {
  let path = decodeURIComponent(new URL(request.url, 'http://x').pathname);
  if (path.endsWith('/')) path += 'index.html';
  try { const file = await readFile(join(ROOT, normalize(path))); response.writeHead(200, { 'content-type': TYPES[extname(path)] || 'application/octet-stream' }); response.end(file); } catch (e) { response.writeHead(404); response.end(); }
});
const other = createServer((request, response) => { response.writeHead(200, { 'content-type': 'text/html' }); response.end('<!doctype html><title>A made-up forecast</title><p>Sunny'); });
await new Promise((resolve) => { site.listen(0, '127.0.0.1', resolve); });
await new Promise((resolve) => { other.listen(0, 'localhost', resolve); });
const base = `http://127.0.0.1:${site.address().port}/`;
const away = `http://localhost:${other.address().port}/`;
const browser = await openBrowser({ channel: 'chromium', ignoreDefaultArgs: ['--disable-back-forward-cache'], args: ['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost'] });

const WORDS = 'made-up private entry';
async function write(path) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce', serviceWorkers: 'block' });
  const page = await context.newPage();
  page.setDefaultTimeout(6000);
  await page.goto(base + path);
  await page.click('.ci-tabs a[href="#ci-journal"]');
  await page.fill('#ci-entry', WORDS);
  await page.click('.ci-add-entry');
  await page.fill('#ci-entry', 'half ' + WORDS);
  await page.evaluate(() => window.addEventListener('pageshow', (event) => { window.cameBack = event.persisted ? 'kept' : 'new'; }));
  return { context, page };
}
const exit = async (page) => {
  await page.evaluate((to) => { document.querySelectorAll('.quick-exit').forEach((link) => { link.href = to; }); }, away);
  await page.click('.crisis-bar .quick-exit');
  await page.waitForURL(away + '**');
  await page.waitForTimeout(300);
};
const look = (page) => page.evaluate((words) => ({ path: location.pathname, back: window.cameBack || 'new', left: document.documentElement.outerHTML.includes(words) || Array.from(document.querySelectorAll('textarea')).some((box) => box.value.includes(words)), strip: Boolean(document.querySelector('.crisis-bar a[href="tel:988"]').getClientRects().length) }), WORDS);

for (const [lang, path, menuTo] of [['en', 'check-in/', '../get-help/'], ['es', 'es/registro-diario/', '../obtener-ayuda/']]) {
  const { context, page } = await write(path);
  const open = async () => { await page.click('.menu-button'); await page.click(`#site-nav a[href="${menuTo}"]`); await page.waitForURL((url) => !url.pathname.includes(path)); await page.waitForTimeout(300); };
  await open();
  await page.goBack({ waitUntil: 'commit' });
  await page.waitForTimeout(400);
  let now = await look(page);
  check(now.path.endsWith(path) && now.left === (now.back === 'kept'), `${lang}: Get Help and Back: what was written is still there (${now.back})`);
  check(now.back === 'kept', `${lang}: the browser kept the page, so the next check means something`);
  await page.waitForTimeout(100);
  await open();
  await exit(page);
  await page.goBack({ waitUntil: 'commit' }).catch(() => {});
  await page.waitForTimeout(600);
  now = await look(page);
  check(now.path.endsWith(path) && !now.left, `${lang}: Get Help, Quick exit, and Back: nothing of what was written is on the page (${now.back})`);
  check(now.strip, `${lang}: and the crisis strip is there`);
  await context.close();
  // Two pages on, then Quick exit, then Back three times.
  const far = await write(path);
  await far.page.click('.menu-button'); await far.page.click(`#site-nav a[href="${menuTo}"]`); await far.page.waitForURL((url) => !url.pathname.includes(path)); await far.page.waitForTimeout(300);
  await far.page.click('.menu-button'); await far.page.click('#site-nav a[href*="about"], #site-nav a[href*="acerca"]'); await far.page.waitForTimeout(500);
  await exit(far.page);
  for (let i = 0; i < 3 && !new URL(far.page.url()).pathname.endsWith(path); i += 1) { await far.page.goBack({ waitUntil: 'commit' }).catch(() => {}); await far.page.waitForTimeout(500); }
  now = await look(far.page);
  check(now.path.endsWith(path) && !now.left, `${lang}: two more pages, Quick exit, and Back until the check-in: nothing of it is there (${now.back})`);
  await far.context.close();
  const straight = await write(path);
  await exit(straight.page);
  await straight.page.goBack({ waitUntil: 'commit' }).catch(() => {});
  await straight.page.waitForTimeout(500);
  check(!(await straight.page.content()).includes(WORDS), `${lang}: Quick exit from the check-in itself, and Back: nothing of it is there`);
  await straight.context.close();
}
// What the browser remembers by itself. A page it has let go is loaded anew by Back, with its fields filled in again from
// the browser's own notes: the feeling came back this way in Chromium, and every word in Safari's engine (that one is
// tried by tools/test_webkit.py). Opening a section by its tab is a step of its own, so one Back from Quick exit lands
// on the check-in even when it was left from the check-in itself.
const forgets = await openBrowser({ channel: 'chromium', args: ['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost'] }); // keeps no page
const held = (page) => page.evaluate(() => ({ typed: Array.from(document.querySelectorAll('textarea')).map((box) => box.value).filter(Boolean), chosen: Array.from(document.querySelectorAll('.ci-body input:checked')).map((input) => input.value) }));
const nothing = (what) => what.typed.length === 0 && what.chosen.length === 0;
async function fill(which, path) {
  const context = await which.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce', serviceWorkers: 'block' });
  const page = await context.newPage();
  page.setDefaultTimeout(6000);
  await page.goto(base + 'about/');
  await page.goto(base + path);
  await page.click('.ci-tabs a[href="#ci-journal"]');
  await page.click('label:has(input[name="ci-mood"][value="overwhelmed"])');
  await page.fill('#ci-entry', WORDS);
  await page.click('.ci-tabs a[href="#ci-today"]');
  await page.click('[data-ci-start]:visible');
  await page.click('label:has(input[name="ci-feeling"][value="sad"])');
  await page.click('#ci-step-feeling .ci-next');
  await page.fill('#ci-mind', 'more ' + WORDS);
  await page.click('.ci-tabs a[href="#ci-journey"]');
  return { context, page };
}
// What the fields hold, and whether the page is blank, once the tap on Quick exit has been dealt with: the page says so itself.
async function leave(page, how) {
  const said = [];
  page.on('console', (message) => { if (message.text().startsWith('at exit ')) said.push(JSON.parse(message.text().slice(8))); });
  await page.evaluate((to) => {
    document.querySelector('.quick-exit').href = to;
    window.addEventListener('click', () => console.log('at exit ' + JSON.stringify({ blank: document.documentElement.hidden, typed: Array.from(document.querySelectorAll('textarea')).map((box) => box.value).filter(Boolean), chosen: Array.from(document.querySelectorAll('.ci-body input:checked')).map((input) => input.value) })));
  }, away);
  if (how === 'Escape twice') { await page.keyboard.press('Escape'); await page.keyboard.press('Escape'); } else await page.click('.crisis-bar .quick-exit');
  const left = await page.waitForURL(away + '**').then(() => true, () => false);
  return { left, then: said[0] || {} };
}
for (const [lang, path, menuTo] of [['en', 'check-in/', '../get-help/'], ['es', 'es/registro-diario/', '../obtener-ayuda/']]) {
  for (const [which, name] of [[forgets, 'no page kept'], [browser, 'pages kept']]) {
    for (const how of ['Quick exit', 'Escape twice']) {
      const { context, page } = await fill(which, path);
      const before = await held(page);
      check(before.typed.length === 2 && before.chosen.join() === 'sad,overwhelmed', `${lang}, ${name}: going from section to section leaves what was written and chosen as it was`);
      const { left, then } = await leave(page, how);
      check(left && then.blank && nothing(then), `${lang}, ${name}: ${how} from the check-in: the page is blank and its fields are empty in the same instant`);
      await page.goBack({ waitUntil: 'load' }).catch(() => {});
      await page.waitForTimeout(300);
      const after = await held(page);
      check(page.url().includes(path) && nothing(after), `${lang}, ${name}: and one Back shows none of it (${JSON.stringify(after)})`);
      await context.close();
    }
  }
  // Left from another Tidelight page, and the browser has let the check-in go.
  const { context, page } = await fill(forgets, path);
  await page.click('.menu-button');
  await page.click(`#site-nav a[href="${menuTo}"]`);
  await page.waitForURL((url) => !url.pathname.includes(path));
  await leave(page, 'Quick exit');
  await page.evaluate(() => history.go(-1)).catch(() => {});
  await page.waitForURL((url) => url.pathname.endsWith(path));
  await page.waitForTimeout(300);
  check(nothing(await held(page)), `${lang}: Get Help, Quick exit, and Back, loaded anew: nothing was filled in again`);
  // What is written after coming back stays, even if the page is still loading then.
  await page.click('.ci-tabs a[href="#ci-journal"]');
  await page.fill('#ci-entry', 'new words');
  await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: false })));
  check((await held(page)).typed.join() === 'new words', `${lang}: and what is written there afterwards stays`);
  await page.reload();
  check(nothing(await held(page)), `${lang}: a reload empties it, as the page says`);
  await context.close();
  // Emptying the fields can never stand in the way of leaving.
  for (const how of ['Quick exit', 'Escape twice']) {
    const broken = await fill(browser, path);
    await broken.page.evaluate(() => {
      const fail = () => { window.failed = (window.failed || 0) + 1; throw new Error('a made-up failure'); };
      Object.defineProperty(HTMLTextAreaElement.prototype, 'value', { configurable: true, get: () => '', set: fail });
      Object.defineProperty(HTMLInputElement.prototype, 'checked', { configurable: true, get: () => false, set: fail });
      window.addEventListener('click', () => console.log('failed ' + window.failed));
    });
    let failed = '';
    broken.page.on('console', (message) => { if (message.text().startsWith('failed ')) failed = message.text(); });
    const { left, then } = await leave(broken.page, how);
    check(left && then.blank && failed === 'failed 1', `${lang}: ${how} leaves at once even when emptying the fields fails (${failed})`);
    await broken.context.close();
  }
}
await forgets.close();
// The mark the welcome screen leaves for itself says nothing about Tidelight.
{
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  const page = await context.newPage();
  await page.goto(base);
  await page.waitForTimeout(300);
  const mark = await page.evaluate(() => window.name);
  check(mark !== '' && !/tide|help|988|welcome/i.test(mark), 'the welcome screen remembers it was shown without naming the site');
  await context.close();
}
await browser.close();
site.close();
other.close();
console.log(`\n${tally.passes} passed, ${tally.failures} failed. Full desktop Chromium only; not a phone, and not Safari.`);
process.exit(tally.failures ? 1 : 0);
