// The whole app, walked as four made-up people, one from each age group the app is for, in English and Spanish:
// first setup with every permission refused, Home, check-ins, a meditation, a plan, someone to reach, settings,
// closing and reopening, the other language, Delete everything, and the day after.
//   node test/people-test.mjs [en|es]      (after a build; part of `npm test`)
// Desktop Chromium at phone sizes, with stand-ins for the phone. Not a phone. Everyone in it is made up, and no
// call, text, or chat is started.
import { serve, counter, pagePath, safetyFrame, readStored, openSettings, openPanel, lostOnReading } from './helpers.mjs';
import { root, home, startFlow, setRate } from './app-screens.mjs';
import { openBrowser } from './quiet.mjs';
import { KEYS } from '../src/core/storage.js';

const { base, close } = await serve();
const { check, tally } = counter();
const browser = await openBrowser();
const LANGS = process.argv[2] ? [process.argv[2]] : ['en', 'es'];
const PEOPLE = [
  { who: 'a 15-year-old', age: 15, group: 'teen', door: 'now', name: 'Marlow', width: 375, height: 667, text: 100 },
  { who: 'a 21-year-old', age: 21, group: 'young', door: 'learn', name: 'Indigo', width: 390, height: 844, text: 100 },
  { who: 'a 42-year-old', age: 42, group: 'adult', door: 'now', name: 'Winter', width: 430, height: 932, text: 100 },
  { who: 'a 72-year-old', age: 72, group: 'older', door: 'learn', name: 'Juniper', width: 390, height: 844, text: 150 },
];
const localDay = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
// Born `years` years ago, `shift` days from that birthday (0: the birthday is today; 1: it is tomorrow).
function born(years, shift) { const now = new Date(); return localDay(new Date(now.getFullYear() - years, now.getMonth(), now.getDate() + shift)); }

async function phone(lang, person = {}) {
  const context = await browser.newContext({ viewport: { width: person.width || 390, height: person.height || 844 }, reducedMotion: 'reduce', serviceWorkers: 'block' });
  const problems = [];
  await context.route((url) => !url.href.startsWith(base), (route) => { problems.push('asked for ' + route.request().url()); return route.abort(); });
  await context.addInitScript((text) => {
    window.__tidelight = {
      clockRate: 1, onSms: () => {}, notificationAuthorization: 'notDetermined', grantNotifications: false, locationAuthorization: 'denied',
      pickContact: () => ({ name: 'Rowan (made up)', phone: '555-0100' }),
    };
    document.addEventListener('DOMContentLoaded', () => { document.documentElement.style.fontSize = text === 100 ? '' : text + '%'; });
  }, person.text || 100);
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  page.on('pageerror', (e) => problems.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) problems.push(m.text()); });
  await page.goto(base + pagePath(lang));
  await page.waitForSelector('html.app-ready');
  return { context, page, problems };
}
// What is wrong with the screen in front of the person, if anything.
async function faults(page) {
  const out = await page.evaluate(() => {
    const found = [];
    const text = document.body.innerText;
    const odd = text.match(/\b(undefined|NaN|Invalid Date)\b|\[object |\{[a-zA-Z]+\}/);
    if (odd) found.push('odd words: ' + text.slice(Math.max(0, odd.index - 30), odd.index + 30).replace(/\s+/g, ' '));
    if (document.body.scrollWidth > innerWidth + 1) found.push('runs off the side');
    const screens = Array.from(document.querySelectorAll('.tl-screen')).filter((el) => el.getClientRects().length);
    if (screens.length !== 1) found.push('screens showing: ' + screens.map((el) => el.id).join(', '));
    return found;
  });
  const missing = await safetyFrame(page);
  if (missing.length) out.push('missing ' + missing.join(', '));
  return out;
}

async function walk(lang, person) {
  const label = `${lang}, ${person.who}`;
  const { context, page, problems } = await phone(lang, person);
  const looked = [];
  const look = async (where) => { (await faults(page)).forEach((f) => looked.push(`${where}: ${f}`)); };
  let step = 'first setup';
  try {
    // ---- First setup, with the phone's location and notifications refused.
    await look('welcome');
    await page.click(`#tl-ob-door [data-value="${person.door}"]`);
    if (person.door === 'now') check(await page.isVisible('#tl-ob-door-now a[href="#support"]'), `${label}: "struggling right now" says at once where help is`);
    await page.click('.tl-ob-page:not([hidden]) [data-ob-next]');
    await page.click('.app-age-save');
    check(await page.isVisible('.app-age-problem'), `${label}: no date of birth typed: the app says so and stays`);
    await page.fill('#app-age input[type="date"]', born(person.age, -1));
    await page.click('.app-age-save');
    await look('the age group');
    await page.click('.app-age-yes');
    check((await page.evaluate(() => localStorage.getItem('tidelight.agegroup.v1'))) === person.group, `${label}: is put in their own age group`);
    check(!(await page.evaluate((day) => Object.values(localStorage).some((v) => v.includes(day)), born(person.age, -1))), `${label}: the date of birth is not kept`);
    for (let i = 0; i < 12 && !(await page.isVisible('#tl-ob-start')); i += 1) {
      const at = await page.evaluate(() => { const p = Array.from(document.querySelectorAll('.tl-ob-page')).find((x) => x.getClientRects().length); return p ? p.getAttribute('data-ob') : ''; });
      await look('setup, ' + at);
      if (at === 'name') await page.fill('#tl-ob-name', person.name);
      if (at === 'location' && await page.isVisible('#tl-ob-location')) { await page.click('#tl-ob-location'); check((await page.textContent('#tl-ob-location-note')).trim().length > 10, `${label}: location refused: the page says so and goes on`); }
      if (at === 'notifications' && await page.isVisible('#tl-ob-notify')) { await page.click('#tl-ob-notify'); check((await page.textContent('#tl-ob-notify-note')).trim().length > 10, `${label}: notifications refused: the page says so and goes on`); }
      await page.click('.tl-ob-page:not([hidden]) [data-ob-next]');
    }
    await look('setup, done');
    await page.click('#tl-ob-start');
    check(await page.isVisible('#tl-home') && (await page.textContent('#tl-home')).includes(person.name), `${label}: setup ends on Home, which knows the name they gave`);

    // ---- Nothing recorded yet: every tab, and the screens that look back.
    step = 'empty screens';
    await look('Home, first time');
    for (const tab of ['checkin', 'meditate', 'location', 'friends']) { await root(page, tab); await look(`${tab}, nothing in it`); }
    await root(page, 'checkin'); await page.click('#tl-checkin-lookback'); await look('Looking back, nothing in it');
    for (const id of ['week', 'helps']) { await root(page, 'checkin'); await page.click('#tl-checkin-lookback'); await page.click('#tl-checkin-' + id); await look(`${id}, nothing in it`); }
    await root(page, 'checkin'); await page.click('#tl-checkin-summary'); await look('the summary, nothing in it');

    // ---- A check-in with a note, one left half way, and a very low one.
    step = 'check-ins';
    await startFlow(page);
    await page.click('#tl-flow-faces [data-value="4"]');
    await page.fill('#tl-flow-note', `A made-up note by ${person.name}`);
    await page.click('#tl-flow-done');
    await look('a check-in, finished');
    await startFlow(page);
    await page.click('#tl-flow-faces [data-value="2"]');
    await root(page, 'meditate'); // left before Done
    await home(page);
    check(((await readStored(page, 'tidelight.log.v1')) || []).length === 1, `${label}: a check-in left before Done is not recorded, and the finished one is`);
    await startFlow(page);
    check(!(await page.isVisible('#tl-flow-done')) && (await page.inputValue('#tl-flow-note')) === '', `${label}: the next check-in starts empty`);
    await page.click('#tl-flow-faces [data-value="1"]');
    await page.click('#tl-flow-done');
    check(await page.isVisible('#tl-flow-support a[href="tel:988"]') && await page.isVisible('#tl-flow-support a[href="tel:911"]'), `${label}: a very low check-in shows the support step, with 988 and 911 on it`);
    await look('support');
    await home(page); await look('Home, later that day');

    // ---- A meditation, ended early and then finished.
    step = 'meditation';
    await root(page, 'meditate');
    await page.click('.tl-type[data-type="quick"] [data-type-start]');
    await page.waitForSelector('#tl-stage:not([hidden])');
    await page.click('#tl-stage', { position: { x: 150, y: 260 } });
    await page.click('#tl-player-end'); await page.click('#tl-end-yes');
    await page.waitForFunction(() => !document.documentElement.classList.contains('tl-full'));
    await look('after ending a meditation early');
    await setRate(page, 900);
    await root(page, 'meditate');
    await page.click('.tl-type[data-type="quick"] [data-type-start]');
    await page.waitForSelector('#tl-complete:not([hidden])', { timeout: 15000 });
    await look('a meditation, finished');
    await page.click('#tl-complete [data-player-done]:visible');
    await setRate(page, 1);

    // ---- Their plan, someone they trust, and a letter.
    step = 'plan and people';
    await root(page, 'checkin'); await page.click('#tl-checkin-plan');
    await page.fill('#tl-plan-signs-new', '   ');
    await page.press('#tl-plan-signs-new', 'Enter');
    await page.fill('#tl-plan-signs-new', `A made-up sign for ${person.name}`);
    await page.press('#tl-plan-signs-new', 'Enter');
    check((await page.locator('#tl-plan [data-plan-part="signs"] .tl-plan-list > li').count()) === 1, `${label}: an empty line isn't added to the plan, and a real one is`);
    await look('the plan, with a line');
    await root(page, 'friends');
    await page.click('.app-circle-add');
    await page.waitForSelector('.app-circle-person');
    await look('My circle, with someone in it');
    await page.click('#tl-friends-reach'); await look('Reach someone');
    await root(page, 'checkin'); await page.click('#tl-checkin-letter'); await look('the letter');

    // ---- Settings: every switch on and off again, and back where it was.
    step = 'settings';
    await openSettings(page);
    const before = await page.evaluate(() => localStorage.getItem('tidelight.settings'));
    const switches = await page.evaluate(() => Array.from(document.querySelectorAll('#tl-settings input[type="checkbox"]')).filter((el) => el.getClientRects().length && !el.disabled && el.id).map((el) => el.id));
    const stuck = [];
    for (const id of switches) {
      const was = await page.isChecked('#' + id);
      await page.evaluate((i) => document.getElementById(i).click(), id); await page.waitForTimeout(30);
      await look('Settings, ' + id);
      if ((await page.isChecked('#' + id)) !== was) { await page.evaluate((i) => document.getElementById(i).click(), id); await page.waitForTimeout(30); }
      if ((await page.isChecked('#' + id)) !== was) stuck.push(id);
    }
    check(switches.length > 5 && !stuck.length, `${label}: each of the ${switches.length} switches in Settings goes on and off again` + (stuck.length ? ', but not ' + stuck.join(', ') : ''));
    void before;
    await page.click('#tl-settings-privacy'); await look('Your privacy');

    // ---- Closed and opened again, then in the other language.
    step = 'coming back';
    await page.reload(); await page.waitForSelector('html.app-ready');
    check(await page.isVisible('#tl-home') && ((await readStored(page, 'tidelight.log.v1')) || []).length === 2, `${label}: closed and opened again: Home, with both check-ins kept`);
    await page.click('.lang-switch a'); await page.waitForSelector('html.app-ready');
    const other = await page.evaluate(() => document.documentElement.lang);
    await look('the other language');
    await root(page, 'checkin'); await page.click('#tl-checkin-plan');
    check(other !== lang && (await page.textContent('#tl-plan')).includes(`A made-up sign for ${person.name}`), `${label}: in the other language the plan is still theirs, and setup isn't asked again`);
    await page.goto(base + (other === 'es' ? 'es/obtener-ayuda/' : 'get-help/'));
    check((await page.evaluate(() => document.documentElement.classList.contains('app-large-text'))) === (person.group === 'older'), `${label}: the Get Help page, opened in the app, uses the same text size choice as the app`);
    await page.goto(base + pagePath(other)); await page.waitForSelector('html.app-ready');

    // ---- Delete everything, and what is left.
    step = 'Delete everything';
    // Something typed or kept in every place that can hold words, one of them still open on the page.
    const said = (what) => `A made-up ${what} by ${person.name}`;
    await root(page, 'checkin'); await page.click('#tl-checkin-letter');
    await page.fill('#tl-letter textarea', said('letter')); await page.locator('#tl-letter button.tl-btn-primary').first().click();
    await root(page, 'checkin'); await page.click('#tl-checkin-visit');
    await page.fill('#tl-visit-new', said('question')); await page.click('#tl-visit-add');
    await root(page, 'checkin'); await page.click('#tl-checkin-good');
    await page.locator('#tl-good input[type="text"], #tl-good textarea').first().fill(said('good thing'));
    await root(page, 'checkin'); await page.click('#tl-checkin-reframe');
    await page.locator('#tl-reframe textarea').first().fill(said('thought'));
    await root(page, 'checkin'); await page.click('#tl-checkin-summary');
    await page.fill('#tl-summary-own', said('line for the doctor')); await page.fill('#tl-summary-ask', said('thing to ask'));
    await root(page, 'friends'); await page.click('#tl-friends-reach');
    await page.locator('#tl-reach textarea').first().fill(said('message'));
    await openPanel(page, 'app-hope');
    await page.fill('#app-hope-text', said('reason')); await page.click('.app-hope-add');
    await openPanel(page, 'ci-journal');
    await page.locator('#ci-journal textarea').first().fill(said('entry')); await page.click('.ci-add-entry');
    await page.locator('#ci-journal textarea').first().fill(said('entry not added yet'));
    await openPanel(page, 'ci-rediscover');
    const field = page.locator('#ci-rediscover textarea').first(); // one of its cards opens a field
    if (!(await field.isVisible())) await page.locator('#ci-rediscover .ci-card button:visible').first().click();
    await page.locator('#ci-rediscover textarea:visible').first().fill(said('reflection'));
    await root(page, 'friends'); await page.click('.app-circle-days[data-days="7"]');
    const held = await page.evaluate((name) => Object.entries(localStorage).filter(([, v]) => v.includes(name)).length, person.name);
    check(held >= 5, `${label}: their own words are kept in ${held} places before Delete everything`);
    const wrote = await page.evaluate(() => Object.fromEntries(Object.entries(localStorage)));
    const kept = Object.values(KEYS).filter((key) => typeof wrote[key] === 'string');
    const lost = kept.filter((key) => lostOnReading(key, wrote[key]));
    check(kept.length >= 12 && !lost.length, `${label}: all ${kept.length} things the app saved are read back just as they were written` + (lost.length ? ', but not ' + lost.join(', ') : ''));
    await openPanel(page, 'ci-journey');
    await page.click('.ci-erase-start'); await page.click('.ci-erase-no');
    check(((await readStored(page, 'tidelight.log.v1')) || []).length === 2, `${label}: Delete everything, then "Keep it": nothing is deleted`);
    await page.click('.ci-erase-start'); await page.click('.ci-erase-yes');
    await page.waitForTimeout(400);
    const left = await page.evaluate((name) => Object.entries(localStorage).filter(([, v]) => v.includes(name) || /made.up|555-0100/i.test(v)).map(([k]) => k), person.name);
    check(!left.length, `${label}: after Delete everything, nothing they typed or chose is left` + (left.length ? ': ' + left.join(', ') : ''));
    const onPage = await page.evaluate((name) => {
      const has = (v) => typeof v === 'string' && (v.includes(name) || /made.up|inventad/i.test(v));
      return Array.from(document.querySelectorAll('body *')).filter((el) => has(el.value) || (!el.children.length && has(el.textContent) && !/^(SCRIPT|STYLE|TEMPLATE)$/.test(el.tagName))).map((el) => { let up = el; while (up && !up.id) up = up.parentElement; return (up ? '#' + up.id : '') + ' ' + el.tagName.toLowerCase() + '.' + el.className; });
    }, person.name);
    check(!onPage.length, `${label}: and none of it is left on the page, in a field or a list` + (onPage.length ? ': ' + Array.from(new Set(onPage)).slice(0, 8).join(', ') : ''));
    const words = await page.evaluate(async () => {
      const held = [];
      if (document.getElementById('app-share-text').value) held.push('the share panel still holds the check-ins');
      if (document.querySelector('#app-share-panel:not(.ci-off)')) held.push('the share panel is still open');
      if (document.querySelector('.app-log li')) held.push("today's list");
      if (document.querySelector('.app-circle-person')) held.push('someone in My circle');
      for (const { name } of await indexedDB.databases()) {
        const db = await new Promise((ok) => { const r = indexedDB.open(name); r.onsuccess = () => ok(r.result); r.onerror = () => ok(null); });
        for (const store of db ? Array.from(db.objectStoreNames) : []) {
          const n = await new Promise((ok) => { const r = db.transaction(store).objectStore(store).count(); r.onsuccess = () => ok(r.result); r.onerror = () => ok(-1); });
          if (n) held.push(`${n} in ${name}/${store}`);
        }
        if (db) db.close();
      }
      return held;
    });
    check(!words.length, `${label}: nor in the share panel, today's list, My circle, or the photos` + (words.length ? ': ' + words.join(', ') : ''));
    await look('after Delete everything');
    await home(page);
    check(!(await page.textContent('#tl-home')).includes(person.name), `${label}: and Home no longer knows the name`);
    await page.goto('about:blank'); await page.goto(base + pagePath(lang)); await page.waitForSelector('html.app-ready'); // closed, then opened from its icon
    const showing = await page.evaluate(() => Array.from(document.querySelectorAll('.tl-screen')).filter((el) => el.getClientRects().length).map((el) => el.id).join());
    check(showing === 'tl-home', `${label}: opened again after that: Home, not setup, as the privacy screen says (${showing})`);
    await look('Home, after Delete everything');
  } catch (e) { check(false, `${label}: ${step}: ${String(e.message).split('\n').slice(0, 3).join(' ')}`); }
  check(!looked.length, `${label}: every screen on the way is whole` + (looked.length ? ': ' + Array.from(new Set(looked)).slice(0, 5).join(' | ') : ''));
  check(!problems.length, `${label}: no script errors, and nothing asked of the internet` + (problems.length ? ': ' + problems.slice(0, 3).join(' | ') : ''));
  await context.close();
}

// The age groups change on the birthday itself, and a date that can't be right is refused.
async function edges(lang) {
  const { context, page } = await phone(lang);
  await page.click('.tl-ob-page:not([hidden]) [data-ob-next]');
  const wrong = [];
  for (const [years, shift, group] of [[13, 1, 'child'], [13, 0, 'teen'], [18, 1, 'teen'], [18, 0, 'young'], [25, 1, 'young'], [25, 0, 'adult'], [65, 1, 'adult'], [65, 0, 'older'], [120, 0, 'older']]) {
    await page.fill('#app-age input[type="date"]', born(years, shift));
    await page.click('.app-age-save');
    const shown = await page.evaluate(() => { const el = Array.from(document.querySelectorAll('.app-age-confirm [data-age-group]')).find((n) => n.getClientRects().length); return el ? el.getAttribute('data-age-group') : ''; });
    if (shown !== group) wrong.push(`${years} ${shift ? 'tomorrow' : 'today'}: ${shown || 'nothing'}, not ${group}`);
    await page.click('.app-age-redo');
  }
  check(!wrong.length, `${lang}: turning 13, 18, 25 or 65 today or tomorrow gives the right age group` + (wrong.length ? ': ' + wrong.join('; ') : ''));
  const kept = [];
  for (const value of [born(121, -1), born(0, 1), '']) {
    await page.fill('#app-age input[type="date"]', value);
    await page.click('.app-age-save');
    if (!(await page.isVisible('.app-age-problem')) || await page.isVisible('.app-age-yes')) kept.push(value || 'no date');
  }
  check(!kept.length && !(await page.evaluate(() => localStorage.getItem('tidelight.agegroup.v1'))), `${lang}: 121 years ago, tomorrow, and no date at all are refused, and nothing is kept` + (kept.length ? ': ' + kept.join(', ') : ''));
  await context.close();
}

await Promise.all(LANGS.flatMap((lang) => [edges(lang), ...PEOPLE.map((person) => walk(lang, person))]));
await browser.close();
close();
console.log(`\n${tally.passes} passed, ${tally.failures} failed. Desktop Chromium at phone sizes; not a phone. Everyone in it is made up. No call, text, or chat was started.`);
process.exit(tally.failures ? 1 : 0);
