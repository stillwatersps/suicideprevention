// "My growth" (how often, never what) and the reflections' starter ideas.
//   node test/growth-test.mjs      (after a build; part of `npm test`)
// Desktop Chromium with stand-ins for the phone. Not a phone. Nothing is sent: the message link is caught by a
// stand-in, and no request leaves the app.
import { tab, serve, counter, pagePath, SEEDED, openPanel, readStored } from './helpers.mjs';
import { openBrowser } from './quiet.mjs';

const { base, close } = await serve();
const { check, tally } = counter();
const name = (lang) => (lang === 'es' ? 'Spanish' : 'English');
const ago = (days, hour = 10) => { const d = new Date(); d.setDate(d.getDate() - days); d.setHours(hour, 0, 0, 0); return d.toISOString(); };
const PRIVATE = 'A private note nobody else should see';
const LOG = [
  { t: ago(0), slot: 'morning', feeling: 'Very low', needs: [], kind: 'quick', mood: 1, tags: [], note: PRIVATE },
  { t: ago(1), slot: 'morning', feeling: 'Okay', needs: [], kind: 'quick', mood: 3, tags: [], note: '' },
  { t: ago(1, 18), slot: 'evening', feeling: 'Okay', needs: [], kind: 'quick', mood: 3, tags: [], note: '' },
  { t: ago(10), slot: 'morning', feeling: 'Low', needs: [] },
];
const SESSIONS = [{ id: 'a', meditationId: 'breathe-1-calm', type: 'breathe', startedAt: ago(2), totalSeconds: 600, completedSeconds: 600, completed: true }];
const CIRCLE = { people: [{ name: 'Ana Example', phone: '555-010-0001' }], log: [] };

async function newPage(browser, lang, { circle = CIRCLE } = {}) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const errors = []; const outside = [];
  await context.route((url) => !url.href.startsWith(base), (route) => { outside.push(route.request().url()); return route.abort(); });
  await context.addInitScript(() => { window.__sms = []; window.__tidelight = { clockRate: 1, calls: [], onSms: (link) => window.__sms.push(link) }; });
  await context.addInitScript(SEEDED);
  await context.addInitScript(({ log, sessions, circle }) => {
    try {
      if (!localStorage.getItem('tidelight.log.v1')) localStorage.setItem('tidelight.log.v1', JSON.stringify(log));
      if (!localStorage.getItem('tidelight.sessions')) localStorage.setItem('tidelight.sessions', JSON.stringify(sessions));
      if (circle && !localStorage.getItem('tidelight.circle.v1')) localStorage.setItem('tidelight.circle.v1', JSON.stringify(circle));
    } catch (e) { /* first load */ }
  }, { log: LOG, sessions: SESSIONS, circle });
  const page = await context.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(base + pagePath(lang));
  await page.waitForSelector('html.app-ready.app-extras-ready');
  return { context, page, errors, outside };
}
const rows = (page) => page.evaluate(() => Object.fromEntries(Array.from(document.querySelectorAll('#tl-growth-list .tl-growth-row')).map((r) => [r.querySelector('.tl-growth-name').textContent, r.querySelector('.tl-growth-now').textContent])));
const openGrowth = async (page) => { await tab(page, 'friends'); await page.click('#tl-friends-growth'); await page.waitForSelector('#tl-growth:not([hidden])'); };

const browser = await openBrowser();
for (const lang of ['en', 'es']) {
  console.log(`\nMy growth, ${name(lang)}`);
  let { context, page, errors, outside } = await newPage(browser, lang);
  // Reflections first: the starter ideas, and a kept reflection counted.
  await openPanel(page, 'ci-rediscover');
  const chips = await page.locator('#ci-rediscover .tl-reflect-chip').count();
  check(chips === 18, `each of the six questions has three starter ideas (${chips})`);
  check(/Reflections|Reflexiones/.test(await page.textContent('#ci-rediscover-title')), 'the section is called Reflections, as on its card');
  check(await page.isVisible('#ci-rediscover .tl-reflect-light'), 'and a line saying it is only if they would like');
  const first = page.locator('#ci-rediscover .ci-card:not([hidden])').first();
  check((await page.locator('#ci-rediscover .ci-card:not([hidden])').count()) === 1 && (await first.getAttribute('data-reflection')) === 'try', 'one question at a time, the gentlest first');
  await first.locator('.tl-reflect-chip').first().click();
  const started = await first.locator('textarea').inputValue();
  check(started.length > 3 && !started.includes('…') && started.endsWith(' ') && (await page.evaluate(() => document.activeElement.tagName)) === 'TEXTAREA', `a starter puts its first words in the box, ready to finish: "${started}"`);
  await first.locator('textarea').fill(started + 'the sea.');
  await first.locator('.ci-keep-reflection').click();
  await page.click('#ci-rediscover .tl-reflect-next');
  await page.locator('#ci-rediscover .ci-card:not([hidden]) .ci-keep-reflection').click(); // the next question, empty: not counted
  // The Hope box: one thing added.
  await openPanel(page, 'app-hope');
  await page.fill('#app-hope-text', 'Words kept private'); await page.click('.app-hope-add');
  const kept = await readStored(page, 'tidelight.activity.v1');
  const day = kept && Object.values(kept.days)[0];
  check(day && day.hope === 1 && day.reflections === 1 && !JSON.stringify(kept).includes('private') && !JSON.stringify(kept).includes('sea'), 'the tally keeps only counts: one Hope box addition, one reflection kept (an empty one isn\'t counted)');
  await openGrowth(page);
  const r = await rows(page);
  const values = Object.values(r);
  check(values[0].startsWith('3') && values[1].startsWith('1') && values[2] === '1' && values[3] === '1' && /Not this week|Esta semana no/.test(values[4]), 'this week: 3 check-ins, 1 meditation, 1 Hope box addition, 1 reflection: ' + JSON.stringify(r));
  const bars = await page.evaluate(() => Array.from(document.querySelectorAll('.tl-growth-bars')).map((b) => b.getAttribute('aria-label')));
  check(bars.length === 6 && bars.every((b) => /\d, \d, \d, \d/.test(b)), 'each row has four weeks of bars, with the numbers read out');
  const preview = await page.textContent('#tl-growth-preview');
  check(/3/.test(preview) && !preview.includes(PRIVATE) && !/Very low|Muy bajo|Words kept|sea/.test(preview), 'the message has counts, and no note, mood, or words');
  await page.uncheck('#tl-growth-pick input[value="hope"]');
  const without = await page.textContent('#tl-growth-preview');
  check(without !== preview && !/Hope box|Caja de esperanza/.test(without), 'unticking a kind takes it out of the message');
  await page.click('#tl-growth-send');
  const sms = await page.evaluate(() => window.__sms.slice());
  check(sms.length === 1 && sms[0].includes('5550100001') && decodeURIComponent(sms[0]).includes(without.split('\n')[0]), 'one tap opens Messages to the circle with exactly that message; nothing is sent by the app');
  check(await page.isVisible('#tl-growth-status'), 'and the screen says nothing is sent until Send');
  // Delete everything clears the tally.
  await openPanel(page, 'ci-journey'); await page.click('.ci-erase-start'); await page.click('.ci-erase-yes'); await page.waitForTimeout(500);
  const after = await readStored(page, 'tidelight.activity.v1');
  check(!after || Object.keys(after.days || {}).length === 0, 'Delete everything clears the tally');
  check(errors.length === 0, 'no script errors' + (errors.length ? ': ' + errors.join(' | ') : ''));
  check(outside.length === 0, 'nothing was requested from outside the app');
  await context.close();
  // With nobody in the circle, the button waits and says why.
  ({ context, page } = await newPage(browser, lang, { circle: null }));
  await openGrowth(page);
  check(await page.isDisabled('#tl-growth-send') && await page.isVisible('#tl-growth-nocircle'), 'with nobody in My circle, Open Messages waits, with a way to add someone');
  await context.close();
}
await browser.close();
close();
console.log(`\n${tally.passes} passed, ${tally.failures} failed. Desktop Chromium with stand-ins for the phone; nothing was sent. Not a phone.`);
process.exit(tally.failures ? 1 : 0);
