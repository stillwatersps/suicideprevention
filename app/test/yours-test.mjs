// "Make Tidelight yours": three optional questions, offered once on Home from the second day, always in Settings.
// Only choice ids are kept; the answers change what Home shows first and nothing else.
//   node test/yours-test.mjs      (after a build; part of `npm test`)
// Desktop Chromium with stand-ins for the phone, muted. Not a phone.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tab, safetyFrame, serve, counter, pagePath, SEEDED, moreOnHome, readBack } from './helpers.mjs';
import { openBrowser } from './quiet.mjs';

const { base, close } = await serve();
const { check, tally } = counter();
const axeSource = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');
const KEY = 'tidelight.yours.v1';
const dayKey = (back) => { const d = new Date(); d.setDate(d.getDate() - back); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };

async function newPage(browser, lang, { storage = {}, colorScheme = 'light' } = {}) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, colorScheme });
  const errors = [];
  const outside = [];
  await context.route((url) => !url.href.startsWith(base), (route) => { outside.push(route.request().url()); return route.abort(); });
  await context.addInitScript((stored) => {
    window.__tidelight = { shared: [], clockRate: 1 };
    try { if (!sessionStorage.getItem('seeded')) { Object.keys(stored).forEach((key) => localStorage.setItem(key, stored[key])); sessionStorage.setItem('seeded', '1'); } } catch (e) { /* first load */ }
  }, storage);
  await context.addInitScript(SEEDED);
  const page = await context.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(base + pagePath(lang));
  await page.waitForSelector('html.app-ready');
  return { context, page, errors, outside };
}
const stored = async (page) => JSON.parse((await readBack(page, KEY)) || 'null');
const audit = async (page) => {
  if (!(await page.evaluate(() => typeof window.axe === 'object'))) await page.evaluate(axeSource);
  // The screen fades in as it opens. Audited part-way, its words read as too faint, so the fade ends first, as in a11y-test.mjs.
  await page.evaluate(() => Promise.all(document.getAnimations().filter((a) => a.effect && a.effect.getComputedTiming().iterations !== Infinity).map((a) => a.finished.catch(() => {}))));
  return page.evaluate(async () => { const r = await window.axe.run('#tl-yours', { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] }, resultTypes: ['violations'] }); return r.violations.filter((v) => ['serious', 'critical'].includes(v.impact)).map((v) => `${v.id} (${v.nodes.length})`); });
};

const browser = await openBrowser();
for (const lang of ['en', 'es']) {
  for (const colorScheme of ['light', 'dark']) {
    console.log(`\nMake Tidelight yours, ${lang === 'es' ? 'Spanish' : 'English'}, ${colorScheme}`);
    // The first day: remembered, never offered.
    const first = await newPage(browser, lang, { colorScheme });
    await tab(first.page, 'home');
    check(!(await first.page.isVisible('#tl-home-yours-offer')), 'not offered on the first day');
    check((await stored(first.page)).firstDay === dayKey(0), 'the first day is remembered, as a date only');
    await first.context.close();

    // The second day.
    const { context, page, errors, outside } = await newPage(browser, lang, { colorScheme, storage: { [KEY]: JSON.stringify({ firstDay: dayKey(1) }) } });
    await tab(page, 'home');
    check(await page.isVisible('#tl-home-yours-offer'), 'offered on Home from the second day');
    check(!(await page.isVisible('#tl-home-yours')), 'Home shows nothing picked before any answer');
    await page.click('#tl-home-yours-start');
    await page.waitForSelector('#tl-yours:not([hidden])');
    check((await safetyFrame(page)).length === 0, 'the whole safety frame is on screen with it open');
    check(await page.isVisible('#tl-yours .tl-draft-tag'), 'the screen is marked "Draft for review"');
    check(await page.isVisible('#tl-yours-step-calm') && !(await page.isVisible('#tl-yours-step-hard')), 'one question at a time, starting with the first');
    const found = await audit(page);
    check(found.length === 0, 'no serious accessibility problems on the first question' + (found.length ? ': ' + found.join(', ') : ''));
    const groups = await page.$$eval('#tl-yours [role="group"]', (gs) => gs.map((g) => ({ label: Boolean(document.getElementById(g.getAttribute('aria-labelledby'))), toggles: Array.from(g.querySelectorAll('button')).every((b) => b.getAttribute('aria-pressed') !== null) })));
    check(groups.length === 3 && groups.every((g) => g.label && g.toggles), 'each question is a labelled group of toggle buttons');

    await page.click('#tl-yours-calm [data-value="breathe"]');
    await page.click('#tl-yours-calm [data-value="write"]');
    await page.click('#tl-yours-step-calm [data-yours-next]');
    check(await page.evaluate(() => document.activeElement.id === 'tl-yours-hard-title'), 'Next moves focus to the next question');
    check((await stored(page)).calm.join() === 'breathe,write', 'each answer is kept as soon as it is given, as ids');
    await page.click('#tl-yours-step-hard [data-yours-skip]');
    check((await stored(page)).hard === null, 'Skip leaves a question unanswered');
    for (const v of ['sleep', 'stress', 'alone', 'grief']) await page.click(`#tl-yours-more [data-value="${v}"]`);
    check(await page.$$eval('#tl-yours-more [aria-pressed="true"]', (l) => l.length) === 3 && await page.isVisible('#tl-yours-status'), 'a fourth "more help with" choice is refused, and the screen says why');
    await page.click('#tl-yours-step-more [data-yours-next]');
    check(await page.evaluate(() => document.activeElement.id === 'tl-yours-done-title'), 'the end says what changes, and focus moves there');
    const picks = await page.$$eval('#tl-yours-picks [data-yours-open]', (l) => l.map((b) => b.getAttribute('data-yours-open')));
    check(picks.join() === 'wind,reset,circle', 'one thing for each answer is shown first: ' + picks.join());
    check(await page.isVisible('#tl-yours-privacy'), 'where the answers are kept, and who can see them, is in view');
    const y = await stored(page);
    check(JSON.stringify(y).replace(/"\d{4}-\d{2}-\d{2}"/g, '') === '{"calm":["breathe","write"],"hard":null,"more":["sleep","stress","alone"],"firstDay":,"offer":"done","answeredAt":}', 'only choice ids and dates are stored');

    // The safety plan, only if asked.
    check((await page.evaluate(() => JSON.parse(localStorage.getItem('tidelight.plan.v1') || '{"coping":[]}').coping.length)) === 0, 'nothing goes into the safety plan without asking');
    await page.click('#tl-yours-plan');
    const coping = await page.evaluate(() => JSON.parse(localStorage.getItem('tidelight.plan.v1')).coping);
    check(coping.length === 2 && await page.isVisible('#tl-yours-status'), 'Add to my safety plan adds the two calm choices, and says so: ' + coping.join(', '));
    check(!(await page.isVisible('#tl-yours-plan-box')), 'and the offer goes, as they are in the plan now');
    check((await audit(page)).length === 0, 'no serious accessibility problems at the end');

    // Home.
    await page.click('#tl-yours-done [data-tl-back]');
    await tab(page, 'home');
    check(!(await page.isVisible('#tl-home-yours-offer')), 'the offer is gone once answered');
    const card = await page.evaluate(() => ({ title: document.getElementById('tl-home-yours-title').textContent.trim(), buttons: Array.from(document.querySelectorAll('#tl-home-yours [data-yours-open]')).map((b) => b.getAttribute('data-yours-open')) }));
    check(card.buttons.join() === 'wind,reset,circle', 'Home shows the same three first');
    check(/^(Picked for you|For this (morning|afternoon|evening)|For tonight|Elegido para ti|Para (esta mañana|esta tarde|esta noche|la madrugada))$/.test(card.title), 'the card\'s title never repeats an answer: ' + card.title);
    await moreOnHome(page);
    await page.click('#tl-home-yours [data-yours-open="wind"]');
    await page.waitForTimeout(300);
    check(await page.isVisible('#tl-wind'), 'a pick opens its tool');

    // Settings, and forgetting.
    await tab(page, 'home');
    await page.click('#tl-home [data-tl-push="settings"]');
    check(await page.isVisible('#tl-set-yours'), 'Settings has the way back to the questions');
    await page.click('#tl-set-yours');
    check(await page.isVisible('#tl-yours-done'), 'opened again, it starts with what changed');
    await page.click('#tl-yours-forget');
    const gone = await stored(page);
    check(!gone.calm.length && !gone.more.length && gone.hard === null && gone.offer === 'done', 'Forget my answers clears them, and the offer doesn\'t come back');
    await tab(page, 'home');
    check(!(await page.isVisible('#tl-home-yours')) && !(await page.isVisible('#tl-home-yours-offer')), 'Home is back to how it was');

    check(errors.length === 0, 'no script errors' + (errors.length ? ': ' + errors.join('; ') : ''));
    check(outside.length === 0, 'nothing was sent anywhere');
    await context.close();
  }
}

// Not now, a quiet day, Delete everything.
{
  console.log('\nNot now, a quiet day, Delete everything');
  const { context, page } = await newPage(browser, 'en', { storage: { [KEY]: JSON.stringify({ firstDay: dayKey(1) }) } });
  await tab(page, 'home');
  await page.click('#tl-home-yours-later');
  check(await page.isVisible('#tl-home-yours-note') && !(await page.isVisible('#tl-home-yours-offer')), 'Not now hides it, and says it is in Settings');
  await page.reload(); await page.waitForSelector('html.app-ready'); await tab(page, 'home');
  check(!(await page.isVisible('#tl-home-yours-offer')), 'and it doesn\'t come back');
  await context.close();
  const quiet = await newPage(browser, 'en', { storage: { [KEY]: JSON.stringify({ firstDay: dayKey(1) }), 'tidelight.onboarding': JSON.stringify({ completed: true, setupCelebrated: false, quietDay: dayKey(0) }) } });
  await tab(quiet.page, 'home');
  check(!(await quiet.page.isVisible('#tl-home-yours-offer')), 'never offered on a day with a very low check-in');
  await quiet.context.close();
  const del = await newPage(browser, 'en', { storage: { [KEY]: JSON.stringify({ firstDay: dayKey(3), calm: ['breathe'], offer: 'done' }) } });
  await tab(del.page, 'checkin');
  await del.page.click('#tl-checkin-lookback').then(() => del.page.click('#tl-lookback [data-tl-legacy="ci-journey"]'));
  await del.page.click('.ci-erase-start');
  await del.page.click('.ci-erase-yes');
  await del.page.waitForTimeout(500);
  const after = await stored(del.page);
  check(after === null || (!after.calm.length && after.offer === 'waiting' && (!after.firstDay || after.firstDay === dayKey(0))), 'Delete everything removes the answers; at most a fresh first day is kept');
  await del.context.close();
}

// Under 13: the app is held back, so the questions never appear.
{
  const { context, page } = await newPage(browser, 'en', { storage: { 'tidelight.agegroup.v1': 'child', [KEY]: JSON.stringify({ firstDay: dayKey(2) }) } });
  check(!(await page.isVisible('#tl-home-yours-offer')) && !(await page.isVisible('#tl-yours')), 'under 13: never offered');
  await context.close();
}

await browser.close();
close();
console.log(`\n${tally.passes} passed, ${tally.failures} failed. Desktop Chromium only, with stand-ins for the phone; not a phone.`);
process.exit(tally.failures ? 1 : 0);
