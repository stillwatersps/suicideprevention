// The doors first on Home, and the welcome back after a day with no check-in (a founder, December 8,
// 2026). The welcome back offers two choices, both fine: add yesterday's check-in, or leave the day
// blank. Either puts it away for today. A check-in added for yesterday is kept on yesterday.
//   node test/welcome-back-test.mjs      (after a build; part of `npm test`)
// Desktop Chromium at phone size, with stand-ins for the phone. Not a phone.
import { serve, SEEDED, counter } from './helpers.mjs';
import { openBrowser } from './quiet.mjs';

const { base, close } = await serve();
const { check, tally } = counter();
const browser = await openBrowser();

const dayKey = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const daysAgo = (n, hour = 9) => { const d = new Date(); d.setDate(d.getDate() - n); d.setHours(hour, 0, 0, 0); return d; };

async function open(lang, log) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await context.addInitScript(SEEDED);
  await context.addInitScript((saved) => {
    try { if (!localStorage.getItem('tidelight.log.v1')) localStorage.setItem('tidelight.log.v1', saved); } catch (e) { /* first load */ }
  }, JSON.stringify(log));
  const page = await context.newPage();
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(base + (lang === 'es' ? 'es/registro-diario/index.html' : 'check-in/index.html'));
  await page.waitForSelector('html.app-ready');
  await page.waitForTimeout(300);
  return { context, page, errors };
}
const before = [{ t: daysAgo(3).toISOString(), slot: 0, feeling: 'Okay', needs: [], kind: 'quick', mood: 3, tags: [], note: '' }];

for (const lang of ['en', 'es']) {
  // The doors are first on Home: both on screen as it opens, each large, before any other card.
  {
    const { context, page, errors } = await open(lang, []);
    const doors = await page.evaluate(() => {
      const list = Array.from(document.querySelectorAll('#tl-home-doors .tl-door'));
      const cards = Array.from(document.querySelectorAll('#tl-home > .tl-card, #tl-home > button.tl-card')).filter((c) => !c.hidden);
      const firstCard = cards.length ? cards[0].getBoundingClientRect().top : Infinity;
      return { n: list.length, big: list.every((d) => d.getBoundingClientRect().height >= 88), inView: list.every((d) => d.getBoundingClientRect().bottom <= window.innerHeight), first: list.every((d) => d.getBoundingClientRect().top < firstCard) };
    });
    check(doors.n === 2 && doors.big && doors.inView && doors.first, `${lang}: Home opens with both doors on screen, large, above every other card`);
    check(!(await page.isVisible('#tl-home-back')), `${lang}: no welcome back for someone with nothing kept before yesterday`);
    await page.click('#tl-home-doors [data-value="now"]');
    await page.waitForTimeout(300);
    check(await page.isVisible('#tl-home-door') && (await page.getAttribute('#tl-home-doors [data-value="now"]', 'aria-pressed')) === 'true', `${lang}: choosing a door on Home shows its tools below`);
    check(errors.length === 0, `${lang}: no script errors` + (errors.length ? ': ' + errors[0] : ''));
    await context.close();
  }
  // Leave it blank: the card goes for today and stays gone after the app is opened again.
  {
    const { context, page } = await open(lang, before);
    check(await page.isVisible('#tl-home-back'), `${lang}: after a day with no check-in, Home says welcome back`);
    const order = await page.evaluate(() => document.querySelector('#tl-home-doors').getBoundingClientRect().top < document.querySelector('#tl-home-back').getBoundingClientRect().top);
    check(order, `${lang}: the doors still come first, above the welcome back`);
    const words = await page.textContent('#tl-home-back');
    check(!/missed|streak|perdiste|racha/i.test(words), `${lang}: the welcome back never says "missed" or mentions a streak`);
    await page.click('#tl-home-back-blank');
    await page.waitForTimeout(200);
    check(!(await page.isVisible('#tl-home-back')), `${lang}: Leave it blank puts it away`);
    await page.reload();
    await page.waitForSelector('html.app-ready');
    await page.waitForTimeout(300);
    check(!(await page.isVisible('#tl-home-back')), `${lang}: and it stays away for the rest of today`);
    await context.close();
  }
  // Add yesterday: a check-in kept on yesterday's date, which doesn't count as today's.
  {
    const { context, page } = await open(lang, before);
    await page.click('#tl-home-back-add');
    await page.waitForSelector('#tl-flow:not([hidden])');
    await page.waitForSelector('[data-flow="mood"]:not([hidden])', { timeout: 15000 });
    check(await page.isVisible('#tl-flow-for'), `${lang}: the check-in says it is for yesterday`);
    await page.click('#tl-flow-faces [data-value="3"]');
    await page.click('#tl-flow-done');
    await page.waitForTimeout(500);
    const kept = await page.evaluate(() => JSON.parse(localStorage.getItem('tidelight.log.v1') || '[]'));
    const yesterday = dayKey(daysAgo(1));
    const last = kept.filter((item) => item.late);
    check(last.length === 1 && dayKey(new Date(last[0].t)) === yesterday, `${lang}: it is kept on yesterday's date (${last.length ? dayKey(new Date(last[0].t)) : 'nothing kept'})`);
    check(!kept.some((item) => dayKey(new Date(item.t)) === dayKey(new Date())), `${lang}: and nothing is counted for today`);
    await page.goto(page.url());
    await page.waitForSelector('html.app-ready');
    await page.waitForTimeout(300);
    check(!(await page.isVisible('#tl-home-back')), `${lang}: the welcome back doesn't come back`);
    // Starting a check-in from Home afterwards is for today again.
    await page.click('#tl-home-next');
    await page.waitForSelector('#tl-flow:not([hidden])');
    check(!(await page.isVisible('#tl-flow-for')), `${lang}: the next check-in is for today again`);
    await context.close();
  }
  // A very low mood for yesterday still shows support first.
  {
    const { context, page } = await open(lang, before);
    await page.click('#tl-home-back-add');
    await page.waitForSelector('[data-flow="mood"]:not([hidden])', { timeout: 15000 });
    await page.click('#tl-flow-faces [data-value="1"]');
    await page.click('#tl-flow-done');
    await page.waitForTimeout(400);
    check(await page.isVisible('[data-flow="support"]'), `${lang}: a very low mood for yesterday shows support at once, as any check-in does`);
    await context.close();
  }
}

await browser.close();
close();
console.log(`\n${tally.passes} passed, ${tally.failures} failed. Desktop Chromium with stand-ins for the phone; not a phone.`);
process.exit(tally.failures ? 1 : 0);
