// Go through my plan, "Is this helping?", and a simpler Home with grouped tools.
//   node test/three-test.mjs      (after a build; part of `npm test`)
// Desktop Chromium with stand-ins for the phone, muted. Not a phone. No call, text or chat is started: tel: and sms:
// links are caught and never followed.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tab, safetyFrame, serve, counter, pagePath, SEEDED, readBack } from './helpers.mjs';
import { openBrowser } from './quiet.mjs';

const { base, close } = await serve();
const { check, tally } = counter();
const axeSource = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');
const dayKey = (back) => { const d = new Date(); d.setDate(d.getDate() - back); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const PLAN = { signs: ['Not sleeping (made up)'], coping: ['A made-up walk'], distract: [], people: [{ name: 'Sam', phone: '555 0100' }], pros: [], safer: ['Give the made-up keys to Sam'], updatedAt: '' };
const partNow = () => { const h = new Date().getHours(); return h >= 5 && h < 12 ? 'morning' : h < 17 && h >= 12 ? 'afternoon' : h >= 17 && h < 22 ? 'evening' : 'night'; };

async function newPage(browser, lang, { storage = {}, colorScheme = 'light' } = {}) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, colorScheme });
  const errors = [];
  const outside = [];
  await context.route((url) => !url.href.startsWith(base), (route) => { outside.push(route.request().url()); return route.abort(); });
  await context.addInitScript((stored) => {
    window.__tidelight = { shared: [], clockRate: 1 };
    document.addEventListener('click', (e) => { const a = e.target.closest && e.target.closest('a[href^="tel:"], a[href^="sms:"]'); if (a) e.preventDefault(); }, true);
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
const audit = async (page, sel) => {
  if (!(await page.evaluate(() => typeof window.axe === 'object'))) await page.evaluate(axeSource);
  return page.evaluate(async (s) => { const r = await window.axe.run(s, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] }, resultTypes: ['violations'] }); return r.violations.filter((v) => ['serious', 'critical'].includes(v.impact)).map((v) => `${v.id} (${v.nodes.length})`); }, sel);
};
const goHome = async (page) => { await tab(page, 'home'); if (!(await page.isVisible('#tl-home'))) await tab(page, 'home'); };
const helped = async (page) => JSON.parse((await readBack(page, 'tidelight.helped.v1')) || 'null');
async function openTool(page, id) {
  await goHome(page);
  if (!(await page.isVisible('#tl-home [data-tl-push="tools"]'))) await page.click('#tl-home-more');
  await page.click('#tl-home [data-tl-push="tools"]');
  await page.click(`[data-tool-open="${id}"]`);
  await page.waitForTimeout(300);
}

const browser = await openBrowser();
for (const lang of ['en', 'es']) {
  for (const colorScheme of ['light', 'dark']) {
    console.log(`\nGo through my plan, ${lang === 'es' ? 'Spanish' : 'English'}, ${colorScheme}`);
    const { context, page, errors, outside } = await newPage(browser, lang, { colorScheme, storage: { 'tidelight.plan.v1': JSON.stringify(PLAN) } });
    await openTool(page, 'plan');
    check(await page.isVisible('#tl-plan [data-planwalk-open]'), 'the safety plan offers to go through it, one part at a time');
    await page.click('#tl-plan [data-planwalk-open]');
    await page.waitForSelector('#tl-planwalk:not([hidden])');
    check((await safetyFrame(page)).length === 0, 'the whole safety frame is on screen with it open');
    check(await page.isVisible('#tl-planwalk .tl-draft-tag'), 'the screen is marked "Draft for review"');
    const seen = [];
    for (let i = 0; i < 8 && await page.isVisible('#tl-planwalk-step'); i += 1) {
      seen.push(await page.evaluate(() => ({ count: document.getElementById('tl-planwalk-count').textContent, title: document.getElementById('tl-planwalk-step-title').textContent, items: Array.from(document.querySelectorAll('#tl-planwalk-items > li')).map((li) => li.querySelector('.tl-plan-text').textContent), links: Array.from(document.querySelectorAll('#tl-planwalk-items a')).map((a) => a.getAttribute('href')), crisis: !document.getElementById('tl-planwalk-crisis').hidden, prompt: Array.from(document.querySelectorAll('[data-planwalk-prompt]')).filter((p) => !p.hidden).length, numbers: Array.from(document.querySelectorAll('#tl-planwalk-items .tl-plan-number')).map((el) => el.textContent), focus: document.activeElement.id })));
      await page.click('#tl-planwalk-next');
      await page.waitForTimeout(100);
    }
    check(seen.length === 5, 'five parts: the four with something written, and part 5 for 988: ' + seen.map((s) => s.title).join(' / '));
    check(seen[0].items.join() === PLAN.signs.join() && seen[1].items.join() === PLAN.coping.join() && seen[4].items.join() === PLAN.safer.join(), 'each part shows the person\'s own words, in the order of the plan');
    check(seen[2].items.join() === 'Sam' && seen[2].links.join() === 'tel:5550100,sms:5550100', 'a person with a number can be called or texted from it, on their own number');
    check(seen[2].numbers.join() === '555 0100', 'and the number is written beside the name');
    check(seen.every((s, i) => s.crisis === (i === 3)) && seen.every((s) => s.prompt === 1), 'Call 988, Text 988 and Call 911 are in part 5; every part has one line of its own');
    check(seen.slice(1).every((s) => s.focus === 'tl-planwalk-step-title'), 'Next moves focus to the next part\'s name');
    check(seen.every((s, i) => /\d/.test(s.count) && s.count.includes(String(i + 1)) && s.count.includes('5')), 'each part says where it is: ' + seen[0].count);
    check(await page.isVisible('#tl-planwalk-end-done') && !(await page.isVisible('#tl-planwalk-end-stopped')), 'the end says that was the whole plan');
    check((await audit(page, '#tl-planwalk')).length === 0, 'no serious accessibility problems at the end');
    check(await page.isVisible('[data-helped-slot="planwalk"] [data-helped-answer="little"]'), 'it asks, optionally, whether it helped');
    await page.click('[data-helped-slot="planwalk"] [data-helped-answer="little"]');
    const h = await helped(page);
    check(h.answers.length === 1 && h.answers[0].tool === 'planwalk' && h.answers[0].a === 'little' && h.answers[0].day === dayKey(0) && Object.keys(h.answers[0]).length === 3, 'the answer is kept as a tool, a day and "a little", nothing else');
    check(await page.evaluate(() => document.activeElement.hasAttribute('data-helped-said')), 'it says thanks, and a screen reader hears it');
    await page.click('#tl-planwalk-again');
    check(await page.isVisible('#tl-planwalk-step') && !(await page.isVisible('[data-helped-slot="planwalk"]')), 'Go through it again starts over, and the question isn\'t asked twice in a day');
    await page.click('#tl-planwalk-next');
    await page.click('#tl-planwalk-back');
    check((await page.textContent('#tl-planwalk-step-title')) === seen[0].title && !(await page.isVisible('#tl-planwalk-back')), 'Back goes to the part before; the first part has no Back');
    await page.click('#tl-planwalk-stop');
    check(await page.isVisible('#tl-planwalk-end-stopped') && await page.evaluate(() => document.activeElement.id === 'tl-planwalk-end-title'), '"I feel a bit steadier" stops there, without saying the plan was finished');

    // The very-low check-in panel offers it too, and Back returns there.
    await goHome(page);
    await page.click('#tl-home-next');
    if (await page.isVisible('#tl-flow-skip')) await page.click('#tl-flow-skip');
    await page.click('#tl-flow-faces [data-value="1"]');
    if (await page.isVisible('#tl-flow-done')) await page.click('#tl-flow-done');
    await page.waitForSelector('#tl-flow-support:not([hidden])');
    check(await page.isVisible('#tl-flow-support [data-planwalk-open]'), 'after a very low check-in, the support screen offers to go through the plan');
    await page.click('#tl-flow-support [data-planwalk-open]');
    await page.waitForSelector('#tl-planwalk:not([hidden])');
    check(!(await page.isVisible('[data-helped-slot="planwalk"]')), 'no question about whether it helped on a day with a very low check-in');
    await page.click('#tl-planwalk [data-tl-back]');
    await page.waitForTimeout(300);
    check(await page.isVisible('#tl-flow-support'), 'Back returns to the support screen');
    check(errors.length === 0, 'no script errors' + (errors.length ? ': ' + errors.join('; ') : ''));
    check(outside.length === 0, 'nothing was sent anywhere');
    await context.close();
  }
}

// An empty plan: nothing to go through, and the ways in are hidden.
{
  console.log('\nAn empty plan');
  const { context, page } = await newPage(browser, 'en');
  await openTool(page, 'plan');
  check(!(await page.isVisible('#tl-plan [data-planwalk-open]')), 'with no plan written, the plan screen doesn\'t offer to go through it');
  await openTool(page, 'planwalk');
  check(await page.isVisible('#tl-planwalk-empty') && !(await page.isVisible('#tl-planwalk-step')), 'opened from All tools, it says the plan is empty and how to start one');
  await context.close();
}

// Is this helping?
{
  console.log('\nIs this helping?');
  const { context, page, errors } = await newPage(browser, 'en', { storage: { 'tidelight.yours.v1': JSON.stringify({ firstDay: dayKey(15), offer: 'done' }) } });
  await tab(page, 'home');
  check(await page.isVisible('#tl-home-helping'), 'two weeks after the first day, Home asks "Is Tidelight helping?"');
  await page.click('#tl-home-helping [data-helping-answer="no"]');
  check(await page.isVisible('#tl-home-helping-thanks') && !(await page.isVisible('#tl-home-helping-care')), 'one "Not really": thanks, and it will ask again in two weeks');
  await page.evaluate((d) => { const h = JSON.parse(localStorage.getItem('tidelight.helped.v1')); h.overall.push({ day: d, a: 'no' }); localStorage.setItem('tidelight.helped.v1', JSON.stringify(h)); }, dayKey(14));
  await page.evaluate((d) => { const h = JSON.parse(localStorage.getItem('tidelight.helped.v1')); h.overall = h.overall.filter((x) => x.day !== d); localStorage.setItem('tidelight.helped.v1', JSON.stringify(h)); }, dayKey(0));
  await page.reload(); await page.waitForSelector('html.app-ready'); await tab(page, 'home');
  await page.click('#tl-home-helping [data-helping-answer="no"]');
  check(await page.isVisible('#tl-home-helping-care') && await page.isVisible('#tl-home-helping-care [data-tl-push="nearby"]'), 'two "Not really" in a row: a gentle note that a doctor or counselor may help more, with Care near me');
  await openTool(page, 'ground');
  check(await page.isVisible('[data-helped-slot="ground"] [data-helped-answer="yes"]'), 'Grounding asks at its foot whether it helped');
  await page.click('[data-helped-slot="ground"] [data-helped-answer="yes"]');
  await openTool(page, 'helps');
  const said = await page.$$eval('#tl-helps-said-list li', (l) => l.map((x) => x.textContent));
  check(await page.isVisible('#tl-helps-said') && said.length === 1 && /Grounding/.test(said[0]), 'What tends to help lists what the person said helped: ' + said.join(' | '));
  check((await page.$$eval('#tl-helps-overall-list li', (l) => l.length)) === 2, 'and their answers to "Is Tidelight helping?"');
  check(errors.length === 0, 'no script errors' + (errors.length ? ': ' + errors.join('; ') : ''));
  await context.close();

  const quiet = await newPage(browser, 'en', { storage: { 'tidelight.yours.v1': JSON.stringify({ firstDay: dayKey(15), offer: 'done' }), 'tidelight.onboarding': JSON.stringify({ completed: true, setupCelebrated: false, quietDay: dayKey(0) }) } });
  await tab(quiet.page, 'home');
  check(!(await quiet.page.isVisible('#tl-home-helping')), 'never asked on a day with a very low check-in');
  await openTool(quiet.page, 'ground');
  check(!(await quiet.page.isVisible('[data-helped-slot="ground"]')), 'and no tool asks then either');
  await quiet.context.close();

  const offer = await newPage(browser, 'en', { storage: { 'tidelight.yours.v1': JSON.stringify({ firstDay: dayKey(15) }) } });
  await tab(offer.page, 'home');
  check(await offer.page.isVisible('#tl-home-yours-offer') && !(await offer.page.isVisible('#tl-home-helping')), 'not on the same day Home offers Make Tidelight yours');
  await offer.context.close();

  const ride = await newPage(browser, 'en');
  await openTool(ride.page, 'ride');
  await ride.page.click('#tl-ride-start');
  await ride.page.click('#tl-ride-stop');
  await ride.page.click('#tl-ride-easier');
  check((await helped(ride.page)) === null, 'Ten minutes at a time keeps nothing, as it promises: its "A little easier" is not kept as an answer');
  await openTool(ride.page, 'ground');
  await ride.page.click('[data-helped-slot="ground"] [data-helped-answer="yes"]');
  check((await helped(ride.page)).answers.length === 1, 'an answer from Grounding is kept');
  for (const id of ['wind', 'reframe']) {
    await openTool(ride.page, id);
    check(!(await ride.page.isVisible('#tl-' + id + ' [data-helped-answer]')) && (await ride.page.$$eval('#tl-' + id + ' [data-helped-slot]', (l) => l.length)) === 0, `${id === 'wind' ? 'Wind down for sleep' : 'Another way to see it'} promises to keep nothing, and doesn't ask`);
  }
  await tab(ride.page, 'checkin');
  await ride.page.click('#tl-checkin-lookback').then(() => ride.page.click('#tl-lookback [data-tl-legacy="ci-journey"]'));
  await ride.page.click('.ci-erase-start');
  await ride.page.click('.ci-erase-yes');
  await ride.page.waitForTimeout(500);
  check((await helped(ride.page)) === null, 'Delete everything removes the answers');
  await ride.context.close();
}

// A simpler Home, and All tools in groups.
{
  console.log('\nA simpler Home');
  const { context, page, errors } = await newPage(browser, 'en');
  await tab(page, 'home');
  const shown = await page.evaluate(() => Array.from(document.querySelectorAll('[data-home-candidate]')).filter((c) => c.getClientRects().length > 0).map((c) => c.id));
  check(shown.join() === 'tl-home-next', 'Home shows one next step, the check-in while any are left today: ' + shown.join());
  check(await page.isVisible('.tl-tiles') && !(await page.isVisible('#tl-home-toolkit')) && !(await page.isVisible('#tl-home-step')), 'the quick actions stay; the toolkit and the rest wait under More on Home');
  check((await safetyFrame(page)).length === 0, 'the whole safety frame is on screen');
  await page.click('#tl-home-more');
  check(await page.isVisible('#tl-home-toolkit') && await page.getAttribute('#tl-home-more', 'aria-expanded') === 'true', 'More on Home shows the rest, and says it is open');
  await page.click('#tl-home-more');
  check(!(await page.isVisible('#tl-home-toolkit')), 'Show less hides it again');
  await page.click('#tl-home [data-tl-push="settings"]');
  await page.click('#tl-set-homeshow [data-value="all"]');
  await tab(page, 'home');
  check(await page.isVisible('#tl-home-toolkit') && !(await page.isVisible('#tl-home-more')), 'Settings can show everything on Home, as before');
  check(await page.evaluate(() => JSON.parse(localStorage.getItem('tidelight.settings')).homeSimple === false), 'and that choice is kept');
  await page.click('#tl-home [data-tl-push="tools"]');
  const groups = await page.$$eval('#tl-tools-list .tl-tools-group', (l) => l.filter((g) => !g.hidden).length);
  const tools = await page.$$eval('#tl-tools-list [data-tool-open]', (l) => l.length);
  check(groups === 4 && tools === 23, `All tools reads as four groups, with every tool still there (${tools})`);
  await page.fill('#tl-tools-search', 'plan');
  check((await page.$$eval('#tl-tools-list .tl-tools-group', (l) => l.filter((g) => !g.hidden).length)) === 0, 'while searching, the groups give way to one plain list');
  check(errors.length === 0, 'no script errors' + (errors.length ? ': ' + errors.join('; ') : ''));
  await context.close();

  // With answers from Make Tidelight yours, in the harder part of the day, their own pick is the one step.
  const hard = await newPage(browser, 'en', { storage: { 'tidelight.yours.v1': JSON.stringify({ firstDay: dayKey(3), calm: ['breathe'], hard: partNow(), more: ['sleep'], offer: 'done' }) } });
  await tab(hard.page, 'home');
  const one = await hard.page.evaluate(() => ({ cards: Array.from(document.querySelectorAll('[data-home-candidate]')).filter((c) => c.getClientRects().length > 0).map((c) => c.id), picks: Array.from(document.querySelectorAll('#tl-home-yours [data-yours-open]')).filter((b) => b.getClientRects().length > 0).length }));
  check(one.cards.join() === 'tl-home-yours' && one.picks === 1, 'in the harder part of the day, Home\'s one step is their first pick from Make Tidelight yours');
  await hard.context.close();

  // A founder's choice, December 16, 2026: Simple Home keeps the two big choices and the chosen door's tools at the
  // top, above the one next step. They never fold under More on Home.
  const doors = await newPage(browser, 'en', { storage: { 'tidelight.profile': JSON.stringify({ name: '', door: 'now' }) } });
  await tab(doors.page, 'home');
  const top = await doors.page.evaluate(() => {
    const box = (id) => { const el = document.getElementById(id); return el && el.getClientRects().length ? { top: el.getBoundingClientRect().top, extra: el.classList.contains('tl-home-extra') } : null; };
    const step = Array.from(document.querySelectorAll('[data-home-candidate]')).find((c) => c.getClientRects().length);
    return { simple: document.getElementById('tl-home').classList.contains('tl-home-simple'), choices: box('tl-home-doors-box'), tools: box('tl-home-door'), step: step ? step.getBoundingClientRect().top : null };
  });
  check(top.simple && top.choices && top.tools && !top.choices.extra && !top.tools.extra && top.step !== null && top.choices.top < top.step && top.tools.top < top.step, 'Simple Home keeps the two big choices and the chosen door\'s tools at the top, above the one next step (a founder\'s choice, December 16, 2026)');
  await doors.context.close();
}

console.log('\nA name that poses as a crisis line, and a number with an extension');
for (const lang of ['en', 'es']) {
  const plan = Object.assign({}, PLAN, { signs: [], coping: [], safer: [], people: [{ name: 'Sam', phone: '555-0100 ext. 12' }], pros: [{ name: '988 Suicide & Crisis Lifeline', phone: '555 0199' }, { name: '988 Lifeline', phone: '988, then 1' }] });
  const { context, page } = await newPage(browser, lang, { storage: { 'tidelight.plan.v1': JSON.stringify(plan) } });
  await openTool(page, 'plan');
  const read = (list) => page.$$eval(list + ' a', (links) => links.map((a) => a.textContent.trim() + ' > ' + a.getAttribute('href')));
  const call = lang === 'es' ? 'Llamar a ' : 'Call ';
  const onPlan = (await read('#tl-plan .tl-plan-list'));
  const shown = await page.$$eval('#tl-plan .tl-plan-list .tl-plan-text', (els) => els.map((el) => el.textContent));
  await page.click('#tl-plan [data-planwalk-open]');
  await page.waitForSelector('#tl-planwalk:not([hidden])');
  const people = await read('#tl-planwalk-items');
  await page.click('#tl-planwalk-next');
  await page.waitForTimeout(100);
  const pros = await read('#tl-planwalk-items');
  const numbers = await page.$$eval('#tl-planwalk-items .tl-plan-number', (els) => els.map((el) => el.textContent));
  const real = await page.$$eval('#tl-planwalk-crisis a', (links) => links.map((a) => a.getAttribute('href')));
  check(onPlan.length === 3 && onPlan[0].endsWith('Sam > tel:5550100') && onPlan[1] === call + '5550199 > tel:5550199' && onPlan[2].endsWith('988 Lifeline > tel:988') && shown[0] === 'Sam, 555-0100 ext. 12', `${lang}: on the plan, the button for another number says that number, not 988: ${onPlan[1]}`);
  check(people.join().includes('Sam > tel:5550100') && people.join().includes('Sam > sms:5550100') && pros.slice(0, 2).every((one) => !/988/.test(one) && one.includes('5550199')) && pros[2].endsWith('988 Lifeline > tel:988'), `${lang}: nor step by step, to call or to text: ${pros.slice(0, 2).join(', ')}`);
  check(numbers.join(' / ') === '555 0199 / 988, then 1' && real.some((href) => href === 'tel:988') && real.some((href) => href.startsWith('sms:988')) && real.includes('tel:911'), `${lang}: each number is beside its name, and the real 988 and 911 are as they were`);
  await context.close();
}

await browser.close();
close();
console.log(`\n${tally.passes} passed, ${tally.failures} failed. Desktop Chromium only, with stand-ins for the phone; not a phone.`);
process.exit(tally.failures ? 1 : 0);
