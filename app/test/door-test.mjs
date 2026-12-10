// The two doors: "I'm struggling right now" or "I want to learn or help someone", asked once on the
// welcome page, kept on this phone, and changeable in Settings. Home puts that door's tools first
// without naming the door. Crisis help never waits for the answer.
//   node test/door-test.mjs      (after a build; part of `npm test`)
// Desktop Chromium with stand-ins for the phone, muted. Not a phone.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tab, safetyFrame, serve, counter, pagePath, SEEDED, birthDateYearsAgo, openSettings, openPanel, noSideways } from './helpers.mjs';
import { openBrowser } from './quiet.mjs';

const { base, close } = await serve();
const { check, tally } = counter();
const axeSource = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');
const name = (lang) => (lang === 'es' ? 'Spanish' : 'English');

async function newPage(browser, lang, { seed = null, viewport = { width: 390, height: 844 }, colorScheme = 'light' } = {}) {
  const context = await browser.newContext({ viewport, colorScheme });
  const errors = [];
  const outside = [];
  await context.route((url) => !url.href.startsWith(base), (route) => { outside.push(route.request().url()); return route.abort(); });
  await context.addInitScript(() => { window.__tidelight = { clockRate: 1 }; });
  if (seed) await context.addInitScript(seed);
  const page = await context.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(base + pagePath(lang));
  await page.waitForSelector('html.app-ready');
  return { context, page, errors, outside };
}
const storedDoor = (page) => page.evaluate(() => { try { const p = JSON.parse(localStorage.getItem('tidelight.profile') || '{}'); return p && Object.prototype.hasOwnProperty.call(p, 'door') ? p.door : undefined; } catch (e) { return 'unreadable'; } });
const doorCard = (page) => page.evaluate(() => {
  const card = document.getElementById('tl-home-door');
  const buttons = Array.from(card.querySelectorAll('[data-door-open]'));
  return { shown: !card.hidden && card.getBoundingClientRect().height > 0, title: document.getElementById('tl-home-door-title').textContent.trim(),
    ids: buttons.map((b) => b.getAttribute('data-door-open')), labels: buttons.map((b) => b.textContent.trim()), small: buttons.filter((b) => b.getBoundingClientRect().height < 44).length };
});
async function audit(page, selector) {
  await page.waitForTimeout(600); // screens fade in; colors are measured once they have
  await page.evaluate(axeSource);
  return page.evaluate(async (sel) => { const result = await window.axe.run(sel, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] }, resultTypes: ['violations'] }); return result.violations.filter((v) => ['serious', 'critical'].includes(v.impact)).map((v) => `${v.id} (${v.nodes.length})`); }, selector);
}
// From the welcome page to Home: the date of birth, then every page that can be skipped.
async function finishOnboarding(page) {
  await page.click('.tl-ob-page[data-ob="welcome"] [data-ob-next]');
  for (let i = 0; i < 14 && await page.isVisible('#tl-onboarding'); i += 1) {
    const step = await page.getAttribute('.tl-ob-page:not([hidden])', 'data-ob');
    if (step === 'age') { await page.fill('#app-birth-date', birthDateYearsAgo(30)); await page.click('.app-age-save'); await page.click('.app-age-yes'); } else if (step === 'done') { await page.click('#tl-ob-start'); break; } else if (await page.isVisible('#tl-ob-skip')) await page.click('#tl-ob-skip');
    else await page.click('.tl-ob-page:not([hidden]) [data-ob-next]');
  }
  await page.waitForSelector('#tl-home:not([hidden])');
}
async function home(page) { await tab(page, 'home'); if (!(await page.isVisible('#tl-home'))) await tab(page, 'home'); await page.waitForTimeout(200); }

const browser = await openBrowser();
for (const lang of ['en', 'es']) {
  console.log(`\nThe two doors, ${name(lang)}`);
  // A phone opened for the first time.
  {
    const { context, page, errors, outside } = await newPage(browser, lang);
    check(await page.isVisible('.tl-ob-page[data-ob="welcome"] #tl-ob-door'), 'the welcome page asks which door, with two choices');
    const choices = await page.$$eval('#tl-ob-door .tl-choice', (list) => list.map((b) => ({ pressed: b.getAttribute('aria-pressed'), h: b.getBoundingClientRect().height, words: b.textContent.trim() })));
    check(choices.length === 2 && choices.every((c) => c.pressed === 'false' && c.h >= 44), 'neither is chosen to begin with, and both are full size: ' + choices.map((c) => c.words).join(' | '));
    check((await safetyFrame(page)).length === 0, 'the whole safety frame is on screen while it asks');
    check(await page.isVisible('.tl-ob-page[data-ob="welcome"] [data-ob-next]'), 'the person can go on without choosing');
    check(!(await page.isVisible('#tl-ob-door-now')), 'nothing about getting help is shown before a choice');
    await page.click('#tl-ob-door [data-value="now"]');
    const now = await page.evaluate(() => { const s = document.getElementById('tl-ob-door-now'); const a = s.querySelector('a[href="#support"]'); const r = s.getBoundingClientRect(); return { shown: !s.hidden && r.height >= 16 && s.scrollHeight <= s.clientHeight + 1, link: Boolean(a) && a.getBoundingClientRect().height >= 16, words: s.textContent.trim() }; });
    // Readable, not only present: a stylesheet once squashed this line into a 3 px bar with its words cut off.
    check(now.shown && now.link, `choosing "struggling right now" says at once where help is, readable in full, with a link to it: "${now.words}"`);
    check(await page.isVisible('.crisis-bar a[href="tel:988"]') && await page.isVisible('.crisis-bar a[href="tel:911"]'), 'and Call 988 and Call 911 are still at the top');
    check((await storedDoor(page)) === undefined, 'nothing is kept until the person goes on');
    const findings = await audit(page, '#tl-onboarding');
    check(findings.length === 0, 'no serious accessibility finding on the welcome page' + (findings.length ? ': ' + findings.join(', ') : ''));
    check(await noSideways(page), 'the welcome page does not scroll sideways');
    await finishOnboarding(page);
    check((await storedDoor(page)) === 'now', 'going on keeps the answer on this phone');
    await home(page);
    let card = await doorCard(page);
    check(card.shown && card.ids.join() === 'plan,circle,places,hope,ride' && card.small === 0, 'Home puts the plan, the circle, places, the hope box, and ten minutes at a time first: ' + card.labels.join(' | '));
    check(card.title.length > 3 && !/struggl|suicid|crisis|right now|mal ahora|suicidio|crisis/i.test(card.title), `the card's title doesn't name the door: "${card.title}"`);
    const order = await page.evaluate(() => { const ids = Array.from(document.querySelectorAll('#tl-home > *')).map((n) => n.id); return ids.indexOf('tl-home-door') < ids.indexOf('tl-home-next'); });
    check(order, 'the card comes first, right under the greeting');
    check((await safetyFrame(page)).length === 0, 'the safety frame is on screen on Home');
    await page.click('#tl-home-door [data-door-open="plan"]');
    await page.waitForSelector('#tl-plan:not([hidden])');
    check(await page.isVisible('#tl-plan'), '"My safety plan" opens the plan');
    await home(page);
    await page.click('#tl-home-door [data-door-open="circle"]');
    await page.waitForTimeout(300);
    check(await page.isVisible('#tl-friends'), '"My circle" opens the Friends tab');
    await home(page);
    await page.click('#tl-home-door [data-door-open="places"]');
    await page.waitForTimeout(300);
    check(await page.isVisible('#tl-location'), '"Places that are hard for me" opens the Location tab');
    await home(page);
    const homeFindings = await audit(page, '#tl-home-door');
    check(homeFindings.length === 0, 'no serious accessibility finding on the card' + (homeFindings.length ? ': ' + homeFindings.join(', ') : ''));

    // Settings: change it, or clear it.
    await openSettings(page);
    await page.waitForSelector('#tl-settings:not([hidden])');
    const pressed = () => page.$eval('#tl-set-door [aria-pressed="true"]', (b) => b.getAttribute('data-value')).catch(() => null);
    check((await pressed()) === 'now', 'Settings shows the door that was chosen');
    await page.click('#tl-set-door [data-value="learn"]');
    await page.waitForTimeout(200);
    check((await storedDoor(page)) === 'learn', 'Settings can change it');
    await home(page);
    card = await doorCard(page);
    check(card.shown && card.ids.join() === 'helping,parents,loss', 'and Home then puts helping someone, a child or teen, and after a loss first: ' + card.labels.join(' | '));
    await page.click('#tl-home-door [data-door-open="helping"]');
    await page.waitForTimeout(300);
    check(await page.isVisible('#tl-helping'), '"Helping someone you\'re worried about" opens its screen');
    await openSettings(page);
    await page.click('#tl-set-door [data-value="none"]');
    await page.waitForTimeout(200);
    check((await storedDoor(page)) === null, '"Neither" clears it');
    await home(page);
    check(!(await doorCard(page)).shown, 'and Home has no door card');

    // Delete everything clears it too.
    await openSettings(page);
    await page.click('#tl-set-door [data-value="now"]');
    await page.waitForTimeout(200);
    await openPanel(page, 'ci-journey');
    await page.click('.ci-erase-start');
    await page.click('.ci-erase-yes');
    await page.waitForTimeout(600);
    check((await storedDoor(page)) === undefined || (await storedDoor(page)) === null, 'Delete everything clears the door');
    await home(page);
    check(!(await doorCard(page)).shown, 'and the card goes with it');
    check(outside.length === 0, 'nothing was requested from outside the app');
    check(errors.length === 0, 'no script errors' + (errors.length ? ': ' + errors.slice(0, 2).join(' | ') : ''));
    await context.close();
  }
  // "Let's go" with nothing chosen keeps nothing.
  {
    const { context, page, errors } = await newPage(browser, lang);
    await finishOnboarding(page);
    check((await storedDoor(page)) === undefined, '"Let\'s go" with nothing chosen keeps no door');
    await home(page);
    check(!(await doorCard(page)).shown, 'and Home is as it was, with no door card');
    check(errors.length === 0, 'no script errors' + (errors.length ? ': ' + errors.slice(0, 2).join(' | ') : ''));
    await context.close();
  }
  // A damaged or unknown stored value never shows a card or breaks Home.
  for (const bad of ['"suicidal"', '42', '{"x":1}', '["now"]']) {
    const seed = SEEDED + `\ntry { localStorage.setItem('tidelight.profile', '{"name":"","door":${bad.replace(/'/g, "\\'")}}'); } catch (e) {}`;
    const { context, page, errors } = await newPage(browser, lang, { seed });
    await home(page);
    check(!(await doorCard(page)).shown && errors.length === 0 && (await safetyFrame(page)).length === 0, `a stored door of ${bad} shows no card, no error, and the whole safety frame`);
    await context.close();
  }
  // Dark, and the largest text.
  {
    const seed = SEEDED + `\ntry { localStorage.setItem('tidelight.profile', '{"name":"","door":"now"}'); } catch (e) {}`;
    const { context, page, errors } = await newPage(browser, lang, { seed, colorScheme: 'dark' });
    await home(page);
    const findings = await audit(page, '#tl-home-door');
    check((await doorCard(page)).shown && findings.length === 0, 'in dark mode the card shows, with no serious accessibility finding' + (findings.length ? ': ' + findings.join(', ') : ''));
    await page.evaluate(() => { document.documentElement.style.fontSize = '135%'; });
    await page.waitForTimeout(300);
    check(await noSideways(page) && (await safetyFrame(page)).length === 0, 'at the largest text, nothing runs off the side and the safety frame stays');
    check(errors.length === 0, 'no script errors' + (errors.length ? ': ' + errors.slice(0, 2).join(' | ') : ''));
    await context.close();
  }
}
await browser.close();
close();
console.log(`\n${tally.passes} passed, ${tally.failures} failed. Desktop Chromium with stand-ins for the phone; not a phone.`);
process.exit(tally.failures ? 1 : 0);
