// Resilience: whatever is on the phone (damaged data, years of data, no room to save, an older
// version's data) the app must still open, the crisis strip must still work, and nobody may ever
// see a blank screen or a technical message.
//   node test/resilience-test.mjs      (part of `npm test`)
// Desktop Chromium with stand-ins for the phone, muted. Not a phone.
import { tab, openPanel, openSettings, safetyFrame, serve, counter, pagePath, noSideways, SEEDED, readStored, moreOnHome } from './helpers.mjs';
import { home, root, startFlow, SCREENS, OTHER_SCREENS } from './app-screens.mjs';
import { usedLife } from './made-up-life.mjs';
import { openBrowser } from './quiet.mjs';

const { check, tally } = counter();
const { base, close } = await serve();
let browser = await openBrowser();

// Every key the app keeps (src/core/storage.js), and the plain-text ones.
const KEYS = ['tidelight.plan.v1', 'tidelight.visit.v1', 'tidelight.follow.v1', 'tidelight.toolkit.v1', 'tidelight.course.v1', 'tidelight.letter.v1', 'tidelight.reach.v1', 'tidelight.good.v1', 'tidelight.checkin.v1', 'tidelight.agegroup.v1', 'tidelight.textsize.v1', 'tidelight.log.v1', 'tidelight.reminders.v1', 'tidelight.places.v1', 'tidelight.hope.v1', 'tidelight.circle.v1',
  'tidelight.settings', 'tidelight.profile', 'tidelight.onboarding', 'tidelight.home', 'tidelight.days', 'tidelight.streak', 'tidelight.sessions', 'tidelight.presets', 'tidelight.language', 'tidelight.schema'];
// Ways a stored value can be wrong: cut off mid-save, the wrong kind of thing, the right kind with
// wrong things inside, nonsense, and enormous.
const DAMAGE = {
  'cut off mid-save': '{"current":3,"best":',
  'the word null': 'null',
  'a list where a record belongs': '[1,"two",null,{"a":[]}]',
  'a record where a list belongs': '{"0":"x","length":"many","t":null}',
  'a bare number': '-42',
  'a bare sentence': '"<script>alert(1)</script> ‮\u{1F30A} not data"',
  'right shape, wrong insides': JSON.stringify({ completed: 'yes', quietDay: 20261212, checkInsPerDay: 'lots', customTimes: 'noon', remindersOn: 'true', current: 'x', best: -5, celebrated: 'none', freezesAvailable: null, lastEvaluatedDate: 'yesterday', places: 'here', contacts: { a: 1 }, name: { first: [] }, items: 7, people: null, latitude: 'north', checkInStyle: 9, streaksOn: 'maybe', reduceMotion: [] }),
  'a list of broken entries': JSON.stringify([null, 7, 'x', {}, { t: 'not a date', mood: 'sad', tags: 'none', kind: 3 }, { dateKey: '2026-13-45', checkInsCompleted: 'two' }, []]),
  'a megabyte of the letter a': 'a'.repeat(1024 * 1024),
  'nothing at all': '',
};

const TECHNICAL = /\b(undefined|NaN|null|\[object Object\]|TypeError|ReferenceError|SyntaxError|Uncaught|stack trace|at [\w.$]+ \(|JSON\.parse|Cannot read)\b/;
async function open(lang, { storage = {}, before = null, seed = true, prepare = null, colorScheme = 'light', touch = false } = {}) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, colorScheme, hasTouch: touch, isMobile: touch });
  if (prepare) await prepare(context);
  const errors = [];
  await context.route((url) => !url.href.startsWith(base), (route) => route.abort());
  if (seed) await context.addInitScript(SEEDED);
  await context.addInitScript((stored) => {
    window.__tidelight = { unshelve: ['streaks', 'builder'], clockRate: 900, notificationAuthorization: 'authorized', locationAuthorization: 'whenInUse', position: { latitude: 1, longitude: 1 } };
    try { if (!sessionStorage.getItem('damaged')) { Object.keys(stored).forEach((key) => localStorage.setItem(key, stored[key])); sessionStorage.setItem('damaged', '1'); } } catch (e) { /* storage is the thing under test */ }
  }, storage);
  if (before) await context.addInitScript(before);
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(m.text()); });
  await page.goto(base + pagePath(lang));
  const ready = await page.waitForSelector('html.app-ready', { timeout: 8000 }).then(() => true, () => false);
  return { context, page, errors, ready };
}
// What a person would be looking at: is there a real screen, the strip, and no technical words?
async function look(page) {
  return page.evaluate((technical) => {
    const shown = (sel) => { const el = document.querySelector(sel); if (!el) return false; for (let n = el; n && n.nodeType === 1; n = n.parentElement) { const cs = getComputedStyle(n); if (n.hidden || cs.display === 'none' || cs.visibility === 'hidden') return false; } return el.getBoundingClientRect().height > 20; };
    const strip = ['a[href="tel:988"]', 'a[href^="sms:988"]', 'a[href="tel:911"]', '.quick-exit'].every((sel) => { const el = document.querySelector('.crisis-bar ' + sel); return el && el.getBoundingClientRect().height >= 43.5; });
    const screen = ['#tl-home', '#tl-onboarding', '#tl-checkin', '#tl-flow', '#app-age'].some(shown) || Array.from(document.querySelectorAll('.ci-body .ci-panel, .ci-body .ci-step')).some((el) => el.offsetParent !== null && el.getBoundingClientRect().height > 60);
    const text = document.body.innerText;
    const words = text.replace(/\s+/g, ' ').trim().length;
    const bad = (text.match(new RegExp(technical.source, 'g')) || []).slice(0, 3);
    return { strip, screen, words, bad, hidden: document.documentElement.hidden === true, support: shown('#support a[href="tel:988"]') };
  }, { source: TECHNICAL.source });
}
function judge(label, seen, errors, ready) {
  const problems = [];
  if (!ready) problems.push('the app never finished starting');
  if (!seen.strip) problems.push('the crisis strip is not whole');
  if (!seen.support) problems.push('the 988 panel is not in the page');
  if (!seen.screen || seen.hidden || seen.words < 200) problems.push('there is no real screen to look at (a blank or nearly blank page)');
  if (seen.bad.length) problems.push('technical words are on screen: ' + seen.bad.join(', '));
  if (errors.length) problems.push('script errors: ' + errors.slice(0, 2).join(' | ').slice(0, 220));
  check(problems.length === 0, `${label}: the app opens on a real screen, with the crisis strip working and nothing technical showing` + (problems.length ? '\n         ' + problems.join('\n         ') : ''));
}

// ---------- damaged data, one stored thing at a time ----------
console.log('Damaged data: every stored thing, damaged every way');
for (const [how, value] of Object.entries(DAMAGE)) {
  const failures = [];
  for (const key of KEYS) {
    const { context, page, errors, ready } = await open('en', { storage: { [key]: value } });
    const seen = await look(page);
    const wrong = [];
    if (!ready) wrong.push('never started');
    if (!seen.strip || !seen.support) wrong.push('crisis strip or 988 panel missing');
    if (!seen.screen || seen.hidden || seen.words < 200) wrong.push('blank screen');
    if (seen.bad.length) wrong.push('technical words: ' + seen.bad.join(','));
    if (errors.length) wrong.push('script error: ' + errors[0].slice(0, 140));
    if (wrong.length) failures.push(`${key}: ${wrong.join('; ')}`);
    await context.close();
  }
  check(failures.length === 0, `${how}: with any one of the ${KEYS.length} stored things damaged this way, the app still opens, the strip works, and nothing blank or technical shows` + (failures.length ? '\n         ' + failures.slice(0, 9).join('\n         ') : ''));
}
{
  // Everything damaged at once, in both languages, and the person can still do a check-in.
  for (const lang of ['en', 'es']) {
    const storage = Object.fromEntries(KEYS.map((key, i) => [key, Object.values(DAMAGE)[i % 8]]));
    const { context, page, errors, ready } = await open(lang, { storage, seed: false });
    judge(`${lang}, every stored thing damaged at once`, await look(page), errors, ready);
    await context.close();
  }
}

// ---------- no room to save, or no storage at all ----------
console.log('\nStorage full, or not available');
{
  const full = () => { const set = Storage.prototype.setItem; Storage.prototype.setItem = function (key, value) { if (String(key).startsWith('tidelight.')) { const e = new Error('The quota has been exceeded.'); e.name = 'QuotaExceededError'; throw e; } return set.call(this, key, value); }; };
  let { context, page, errors, ready } = await open('en', { before: full });
  judge('with no room left to save anything', await look(page), errors, ready);
  await startFlow(page);
  await page.click('#tl-flow-faces [data-value="1"]');
  await page.click('#tl-flow-done');
  const support = await page.waitForSelector('#tl-flow-support:not([hidden])', { timeout: 4000 }).then(() => true, () => false);
  check(support && (await safetyFrame(page)).length === 0, 'and a very low check-in still shows the support options, even though it could not be saved');
  check(errors.length === 0, 'with no script errors' + (errors.length ? ': ' + errors.slice(0, 2).join(' | ').slice(0, 200) : ''));
  await context.close();
  const gone = () => { for (const name of ['getItem', 'setItem', 'removeItem', 'key']) Storage.prototype[name] = function () { const e = new Error('The operation is insecure.'); e.name = 'SecurityError'; throw e; }; };
  ({ context, page, errors, ready } = await open('en', { before: gone, seed: false }));
  judge('with storage refusing every read and write', await look(page), errors, ready);
  await context.close();
}

// ---------- years of data ----------
console.log('\nYears of data');
{
  const now = Date.now();
  const day = 86400000;
  const pad = (n) => String(n).padStart(2, '0');
  const keyOf = (ms) => { const d = new Date(ms); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
  const log = [];
  const days = {};
  for (let i = 3 * 365; i >= 1; i -= 1) {
    const at = now - i * day;
    for (let n = 0; n < 3; n += 1) log.push({ t: new Date(at + n * 3600000).toISOString(), slot: ['morning', 'midday', 'evening'][n], feeling: 'Okay', needs: [], kind: 'quick', mood: 1 + ((i + n) % 5), tags: ['Tired'], note: n === 0 ? 'A made-up note \u{1F30A} שלום مرحبا ' + 'long '.repeat(40) : '' });
    days[keyOf(at)] = { dateKey: keyOf(at), checkInsCompleted: 3, checkInGoal: 3, meditationsCompleted: i % 2, status: i % 9 === 0 ? 'missed' : 'complete' };
  }
  const sessions = Array.from({ length: 600 }, (_, i) => ({ id: 's' + i, type: ['silent', 'quick', 'deep', 'sleep'][i % 4], title: 'A made-up session', plannedSeconds: 300, completedSeconds: 300, completed: true, startedAt: new Date(now - i * day / 2).toISOString(), moodAfter: 3 }));
  const circle = { people: Array.from({ length: 5 }, (_, i) => ({ id: 'p' + i, name: ['אביגיל כהן', 'مريم العلي', 'Zoë Ñandú-Ó Brádaigh the Third of Somewhere Rather Long Indeed', '\u{1F469}‍\u{1F469}‍\u{1F467} Emoji Family', 'A made-up friend'][i], phone: '555-010' + i })), log: [] };
  const storage = { 'tidelight.log.v1': JSON.stringify(log), 'tidelight.days': JSON.stringify(days), 'tidelight.sessions': JSON.stringify(sessions), 'tidelight.circle.v1': JSON.stringify(circle),
    'tidelight.profile': JSON.stringify({ name: 'مريم \u{1F30A} Zoë' }), 'tidelight.settings': JSON.stringify({ checkInsPerDay: 3, countChosen: true }) };
  const started = Date.now();
  const { context, page, errors, ready } = await open('en', { storage });
  const took = Date.now() - started;
  judge(`three years of check-ins (${log.length}), ${sessions.length} meditations, and names in Hebrew, Arabic, and emoji`, await look(page), errors, ready);
  check(took < 6000, `it opens in ${took} ms here with all of that (budget 6,000 ms on a desktop)`);
  check(await noSideways(page), 'Home fits, long name and all');
  await openPanel(page, 'ci-journey');
  check(await noSideways(page) && (await safetyFrame(page)).length === 0, 'Your journey opens and fits, with the safety frame on screen');
  await root(page, 'meditate');
  await page.click('#tl-history-card');
  const rows = await page.locator('#tl-history-list li').count();
  check(rows > 0 && await noSideways(page), `meditation history opens (${rows} rows shown) and fits`);
  await root(page, 'friends');
  check(await noSideways(page) && (await page.locator('.app-circle-list li').count()) === 5, 'Friends shows all five people, right-to-left and emoji names included, without running off the side');
  await home(page);
  await moreOnHome(page);
  await page.click('#tl-streak-card');
  check(await page.isVisible('#tl-streak-month') && await noSideways(page), 'Your streak opens and fits');
  // Typing: very long text, emoji, right-to-left, and markup are kept as plain text.
  await openPanel(page, 'ci-journal');
  const wild = '<img src=x onerror=alert(1)> \u{1F30A}\u{1F499} שלום مرحبا ‮ reversed \u0000 ' + 'word '.repeat(2000);
  await page.fill('#ci-entry', wild);
  await page.click('.ci-add-entry');
  await page.waitForTimeout(300);
  const kept = await page.evaluate(() => ({ images: document.querySelectorAll('.ci-entries img').length, text: (document.querySelector('.ci-entries') || { textContent: '' }).textContent.length }));
  check(kept.images === 0 && kept.text > 5000 && await noSideways(page), 'a journal entry of 10,000 characters with markup, emoji, and right-to-left text is kept as plain text and fits');
  await startFlow(page);
  await page.click('#tl-flow-faces [data-value="3"]');
  await page.fill('#tl-flow-note', wild);
  await page.click('#tl-flow-done');
  await page.waitForSelector('#tl-flow [data-flow="done"]:not([hidden])');
  const note = (await readStored(page, 'tidelight.log.v1')).slice(-1)[0].note;
  check(typeof note === 'string' && note.length <= 500 && !/onerror=alert\(1\)>.*<img/.test(note), `a check-in note of any length is cut to the limit (${note.length} characters) and kept as text`);
  check(errors.length === 0, 'no script errors' + (errors.length ? ': ' + errors.slice(0, 2).join(' | ').slice(0, 200) : ''));
  // Sent to the background and brought back fifty times, then a long meditation: memory stays level.
  const heap = () => page.evaluate(() => (performance.memory ? performance.memory.usedJSHeapSize : 0));
  await home(page);
  const before = await heap();
  for (let i = 0; i < 50; i += 1) await page.evaluate(() => { document.dispatchEvent(new Event('visibilitychange')); window.dispatchEvent(new Event('pagehide')); window.dispatchEvent(new Event('pageshow')); });
  await root(page, 'meditate');
  await page.evaluate(() => { window.__tidelight.clockRate = 400; });
  await page.click('.tl-type[data-type="silent"] [data-type-start]');
  const finished = await page.waitForSelector('#tl-complete:not([hidden]), #tl-meditate:not([hidden])', { timeout: 20000 }).then(() => true, () => false);
  const after = await heap();
  check(finished, 'a full session runs to its end after all that');
  check(before === 0 || after - before < 40 * 1024 * 1024, `memory in use grew by ${Math.round((after - before) / 1024 / 1024)} MB over fifty background trips and a session (budget 40 MB)`);
  await context.close();
}

// ---------- a damaged check-in log doesn't cost the person the app ----------
console.log('\nA damaged check-in log');
for (const [how, value] of [['holes and numbers among the entries', '[null,7,"x",[],{"t":"not a date","kind":"quick","mood":5},{"kind":"quick","mood":4}]'], ['a record where the list belongs', '{"0":"x"}'], ['a sentence', '"not a list"']]) {
  const { context, page, errors, ready } = await open('en', { storage: { 'tidelight.log.v1': value } });
  await page.waitForTimeout(500);
  const started = await page.evaluate(() => ({ tabs: document.querySelectorAll('#tl-tabbar .tl-tab').length, home: document.getElementById('tl-home').getClientRects().length > 0, newer: document.documentElement.classList.contains('tl') }));
  check(ready && started.tabs === 5 && started.home && started.newer && errors.length === 0, `${how}: the app starts as usual, on Home with its five tabs, not in a fallback` + (errors.length ? ': ' + errors[0] : ''));
  await context.close();
}

// ---------- damaged data already on the phone, made to do harm ----------
// A backup file is made safe before it is stored (test/backup-test.mjs); this is for what is already there.
console.log('\nHarmful data already on the phone');
{
  const now = Date.now();
  // Eight thousand made-up entries, each pointing two hundred times at one long word, after one real one.
  const at = (days) => (now - days * 86400000).toString(36);
  const BOMB = 'c1' + JSON.stringify({ w: ['Okay', '\u5b57'.repeat(300)], i: [{ t: at(9000), s: 'm', f: 0, q: 1, m: 3, o: 'A real note' }].concat(Array.from({ length: 8000 }, (_, i) => ({ t: at(8000 - i), s: 'm', f: 1, q: 1, m: 3, n: new Array(100).fill(1), g: new Array(100).fill(1) }))) });
  const HARM = {
    'a check-in count of a thousand million, with reminders on': { 'tidelight.settings': '{"checkInsPerDay":1000000000,"remindersOn":true}' },
    'fifty thousand check-in times': { 'tidelight.settings': JSON.stringify({ checkInsPerDay: 50000, remindersOn: true, customTimes: new Array(50000).fill('08:00') }) },
    'numbers no phone can count with in Places': { 'tidelight.places.v1': '{"enabled":true,"dwellMinutes":1e999,"countdownSeconds":2e17,"message":5,"places":[null,{"id":"x\\"]","name":{},"latitude":1e999,"longitude":0,"radius":1e999},{"id":7,"name":"A made-up place","latitude":1,"longitude":1,"radius":1e300}],"contacts":[null,{"phone":5}]}' },
    'empty places in every list, and a name that isn\'t words': { 'tidelight.profile': '{"name":["x"]}', 'tidelight.sessions': '[null,{"startedAt":"2026-12-20T10:00:00.000Z","type":"x\\"]"}]', 'tidelight.presets': '[null,{"name":5,"choices":{"lengthMinutes":1e12}}]', 'tidelight.settings': '{"meditation":null}', 'tidelight.circle.v1': '{"people":[null],"log":[null]}' },
    'words that break a search of the page': { 'tidelight.hope.v1': '[{"id":"1","kind":"x\\"]","text":"hello"}]', 'tidelight.log.v1': JSON.stringify([{ t: new Date(now).toISOString(), slot: 'x"]', feeling: {}, needs: 'text' }]) },
    'a streak that starts in the year 1': { 'tidelight.streak': '{"current":1e300,"best":-1,"lastEvaluatedDate":"0001-01-01","freezesAvailable":1e9}', 'tidelight.days': '{"0001-01-01":{"status":"complete"},"9999-12-31":{}}' },
    'packed values that can\'t be unpacked': { 'tidelight.checkin.v1': 'c1x', 'tidelight.log.v1': 'c1{"w":[],"i":7}', 'tidelight.days': 'c1[]' },
    'a packed check-in log that would unfold to hundreds of millions of characters': { 'tidelight.log.v1': BOMB },
    'names that mean something to the app\'s own code': { 'tidelight.settings': '{"__proto__":{"hidden":true,"polluted":true}}', 'tidelight.profile': '{"name":{"toString":1,"valueOf":1}}' },
    'a hundred thousand check-ins, all today': { 'tidelight.log.v1': JSON.stringify(new Array(100000).fill({ t: new Date(now - 60000).toISOString(), kind: 'quick', mood: 3, slot: 'morning', note: 'x' })) },
  };
  for (const [how, storage] of Object.entries(HARM)) {
    const from = Date.now();
    const { context, page, errors, ready } = await open('en', { storage });
    const took = Date.now() - from;
    if (!ready) { // a page this busy answers nothing, so nothing more can be asked of it
      check(false, `${how}: the app starts at once: it never started`);
      await Promise.race([context.close(), new Promise((ok) => setTimeout(ok, 2000))]);
      continue;
    }
    const seen = await look(page);
    const start = await page.evaluate(() => ({ newer: document.documentElement.classList.contains('tl') && !sessionStorage.getItem('tidelight.older-layout'), tabs: document.querySelectorAll('#tl-tabbar .tl-tab').length, polluted: ({}).polluted === true }));
    if (start.newer) { // the older layout has no tabs to open, and is reported below
      await openPanel(page, 'ci-journey');
      await root(page, 'meditate');
      await root(page, 'friends');
    }
    const after = await look(page);
    const wrong = [took > 3000 && `took ${took} ms`, !(seen.strip && seen.support && after.strip) && 'crisis strip or 988 panel missing', !(start.newer && start.tabs === 5) && 'fell back to the older layout', start.polluted && 'reached the app\'s own objects', seen.bad.concat(after.bad).length && 'technical words: ' + seen.bad.concat(after.bad).join(','), errors.length && errors[0].slice(0, 160)].filter(Boolean);
    check(wrong.length === 0, `${how}: the app starts at once, on its usual screens, with the crisis strip, and the tabs open` + (wrong.length ? ': ' + wrong.join('; ') : ` (${took} ms, loading the page included)`));
    await context.close();
  }
}

{
  // And Delete everything can be reached and takes it all away.
  const BOMB = 'c1' + JSON.stringify({ w: ['x'.repeat(300)], i: Array.from({ length: 8000 }, (_, i) => ({ t: (Date.now() - i * 86400000).toString(36), f: 0, q: 1, g: new Array(200).fill(0) })) });
  // A desktop has the memory to unfold it all; an iPhone would close the app. So what is unfolded is counted.
  const count = () => { window.__longest = 0; const parse = JSON.parse; JSON.parse = (text, ...more) => { window.__longest = Math.max(window.__longest, String(text).length); return parse(text, ...more); }; };
  const { context, page, errors } = await open('en', { before: count, storage: { 'tidelight.log.v1': BOMB } });
  const longest = await page.evaluate(() => window.__longest);
  check(longest > 1000000 && longest <= 24000000, `no more than 24 million characters of it are ever unfolded (${Math.round(longest / 1e6)} million)`);
  await openPanel(page, 'ci-journey');
  await page.click('.ci-erase-start');
  await page.click('.ci-erase-yes');
  const gone = await page.waitForFunction(() => { const line = document.querySelector('.ci-erase-done'); return line.getClientRects().length && line.textContent.trim() && (localStorage.getItem('tidelight.log.v1') || '').length < 40; /* an empty list */ }, null, { timeout: 8000 }).then(() => true, () => false);
  check(gone && errors.length === 0, 'with a packed log like that on the phone, Delete everything can be reached, and it is gone' + (errors.length ? ': ' + errors[0] : ''));
  await context.close();
}
{
  // One wrong kind of thing at a time, in each place that once stopped the newer screens.
  const wrongs = [];
  const t = new Date().toISOString();
  const cases = [['profile', '{"name":5}'], ['profile', '{"name":null}'], ['sessions', '[null]'], ['sessions', '"x"'], ['presets', '[null]'], ['presets', '{"a":1}'], ['settings', '{"meditation":null}'], ['settings', '{"meditation":"x"}'],
    ['places.v1', '{"places":[null]}'], ['places.v1', '{"places":"x"}'], ['places.v1', '{"contacts":[null]}'], ['places.v1', '{"contacts":5}'], ['log.v1', JSON.stringify([{ t, needs: 'text' }])], ['log.v1', JSON.stringify([{ t, needs: [{}], tags: 'x', feeling: 5, note: {} }])], ['circle.v1', '{"people":[null],"log":5}'], ['hope.v1', '[{"text":"kept words","kind":{}}]']];
  for (const [key, value] of cases) {
    const { context, page, errors, ready } = await open('en', { storage: { ['tidelight.' + key]: value } });
    const ok = ready && errors.length === 0 && await page.evaluate(() => document.documentElement.classList.contains('tl') && !sessionStorage.getItem('tidelight.older-layout') && document.querySelectorAll('#tl-tabbar .tl-tab').length === 5 && (!localStorage.getItem('tidelight.hope.v1') || document.querySelector('.app-hope-words').textContent.includes('kept words')));
    if (!ok) wrongs.push(`${key} ${value.slice(0, 40)}${errors.length ? ' (' + errors[0].slice(0, 80) + ')' : ''}`);
    await context.close();
  }
  check(wrongs.length === 0, `the wrong kind of thing in ${cases.length} places, one at a time: the newer screens always start` + (wrongs.length ? ': ' + wrongs.join('; ') : ''));
}
for (const lang of ['en', 'es']) {
  // The check-in page's own data, damaged where it is packed: that page starts empty, and nothing else is lost.
  const plan = JSON.stringify({ signs: ['A made-up sign'], coping: [], distract: [], people: [], pros: [], safer: [], updatedAt: '' });
  const log = JSON.stringify([{ t: new Date(Date.now() - 60000).toISOString(), slot: 'morning', feeling: 'Okay', needs: [] }]);
  const { context, page, errors, ready } = await open(lang, { storage: { 'tidelight.checkin.v1': 'c1~~~~broken~~', 'tidelight.plan.v1': plan, 'tidelight.log.v1': log, 'tidelight.profile': '{"name":"A made-up name"}' } });
  const newer = await page.evaluate(() => document.documentElement.classList.contains('tl') && !sessionStorage.getItem('tidelight.older-layout'));
  if (!newer) { check(false, `${lang}: with the check-in page's own data too damaged to unpack, the app starts as usual: it fell back to the older layout`); await context.close(); continue; }
  await openPanel(page, 'ci-journal');
  const empty = await page.evaluate(() => document.querySelector('.ci-entries').children.length);
  await page.fill('#ci-entry', 'Written after the damage');
  await page.click('.ci-add-entry');
  await page.waitForFunction(() => (localStorage.getItem('tidelight.checkin.v1') || '').includes('Written after the damage'), null, { timeout: 4000 }).catch(() => {});
  await page.reload();
  await page.waitForSelector('html.app-ready');
  await openPanel(page, 'ci-journal');
  const now = await page.evaluate(() => ({ newer: document.documentElement.classList.contains('tl') && !sessionStorage.getItem('tidelight.older-layout'), entry: document.querySelector('.ci-entries').textContent.includes('Written after the damage'), plan: localStorage.getItem('tidelight.plan.v1'), name: localStorage.getItem('tidelight.profile') }));
  check(ready && newer && now.newer && empty === 0 && now.entry && now.plan === plan && /made-up name/.test(now.name) && (await readStored(page, 'tidelight.log.v1')).length === 1 && errors.length === 0, `${lang}: with the check-in page's own data too damaged to unpack, the app starts as usual with that page empty, nothing else is lost, and a new journal entry is saved and still there next time` + (errors.length ? ': ' + errors[0] : ''));
  await context.close();
}
{
  // Reminders a damaged number once set: gone at the next opening. The appointment's and the one for someone else stay.
  const soon = new Date(Date.now() + 86400000).toISOString();
  const { context, page } = await open('en', { storage: { 'tidelight.settings': '{"remindersOn":true,"checkInsPerDay":3}', 'tidelight.visit.v1': JSON.stringify({ notes: [], at: soon }), 'tidelight.follow.v1': JSON.stringify({ who: 'Lee', at: soon }) }, before: () => { window.__tidelight.reminderPhone = { delayMs: 5, set: [204, 275, 300, 4321, 297, 298].map((id) => ({ id })) }; } });
  await page.waitForFunction(() => window.__tidelight.reminderPhone.set.some((n) => n.id < 271 && n.title), null, { timeout: 4000 }).catch(() => {});
  const ids = await page.evaluate(() => window.__tidelight.reminderPhone.set.map((n) => n.id));
  check(![275, 300, 4321].some((id) => ids.includes(id)) && ids.includes(297) && ids.includes(298) && ids.some((id) => id >= 201 && id <= 270), `check-in reminders left over from a damaged number are cancelled, and only those (${ids.length} held)`);
  await context.close();
}

// ---------- one very long word, wherever a person's own words are ----------
console.log('\nA very long word in everything a person can write');
{
  const LONG = 'w'.repeat(290);
  const FIXED = /^(id|t|slot|kind|type|at|added|startedAt|updatedAt|door|phone)$/; // not the person's words
  const long = (v, key) => (typeof v === 'string' ? (FIXED.test(key) ? v : LONG) : Array.isArray(v) ? v.map((one) => long(one, key)) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, one]) => [k, long(one, k)])) : v);
  const life = Object.fromEntries(Object.entries(usedLife()).map(([key, value]) => [key, key === 'tidelight.agegroup.v1' ? value : long(value, '')]));
  const now = new Date().toISOString();
  life['tidelight.places.v1'].enabled = true;
  [life['tidelight.places.v1'].contacts, life['tidelight.circle.v1'].people, life['tidelight.plan.v1'].people].forEach((list) => list.push({ name: 'a.very.long.made.up.address@example.invalid.example', phone: '555-0109' + '#'.repeat(80) }));
  life['tidelight.circle.v1'].log = [{ when: Date.now(), preview: LONG }];
  life['tidelight.follow.v1'] = { who: LONG, at: new Date(Date.now() + 86400000).toISOString() };
  life['tidelight.reach.v1'] = { message: LONG, updatedAt: now };
  life['tidelight.good.v1'] = { days: [{ day: now.slice(0, 10), things: [LONG, LONG, LONG] }] };
  life['tidelight.checkin.v1'] = { feeling: 'sad', feelingLabel: LONG, needs: [], checkins: [now], reflections: { peace: { question: LONG, answer: LONG } }, explore: [LONG], enjoyed: [LONG], learned: [LONG], entries: [{ text: LONG, prompt: LONG, mood: LONG, moodValue: 'calm', id: 1, date: now }], editing: null, prompt: '', step: 0, nextId: 2 };
  const storage = Object.fromEntries(Object.entries(life).map(([key, value]) => [key, typeof value === 'string' ? value : JSON.stringify(value)]));
  for (const [lang, width] of [['en', 390], ['es', 320]]) {
    const { context, page, errors } = await open(lang, { storage });
    await page.setViewportSize({ width, height: 700 });
    const wide = [];
    const measure = async (where) => {
      const got = await page.evaluate((w) => ({ page: document.body.scrollWidth, over: Array.from(document.querySelectorAll('body *')).filter((el) => el.getClientRects().length && !el.closest('.tl-scroll-row') && el.getBoundingClientRect().right > w + 1).map((el) => el.id || el.className || el.tagName) }), width); // a row of presets is made to scroll by itself
      if (got.page > width + 1 || got.over.length) wide.push(`${where} (${got.page} wide: ${got.over.slice(0, 2).join(', ')})`);
    };
    let seen = 0;
    for (const screen of SCREENS.concat(OTHER_SCREENS).filter(({ id }) => !/^(locked|player|complete|home-menu)/.test(id))) { // those hold none of the person's words
      if (screen.id === 'growth') await root(page, 'friends');
      try { await screen.go(page); seen += 1; } catch (e) { wide.push(screen.id + ': not reached'); }
      await page.waitForTimeout(60);
      await measure(screen.id);
      for (let i = 0; screen.id === 'planwalk' && i < 8 && await page.isVisible('#tl-planwalk-next'); i += 1) { await page.click('#tl-planwalk-next'); await measure('planwalk, part ' + (i + 2)); }
      if (screen.leave) await screen.leave(page).catch(() => {});
    }
    check(wide.length === 0 && seen > 45 && errors.length === 0, `${lang}, ${width} points wide: none of ${seen} screens is pushed sideways` + (wide.length ? ': ' + wide.join('; ') : '') + (errors.length ? ': ' + errors[0] : ''));
    await context.close();
  }
}

// ---------- letters that turn direction again and again ----------
console.log('\nLetters that keep turning direction, saved and pasted, and people who write Hebrew or Arabic');
{
  // On an iPhone each of these took from six seconds to a minute to draw (measured in Safari's engine on a Mac, December 23, 2026).
  // Chromium is quick with them, so this looks at the cure: such writing may break anywhere. Not a letter of anyone's is changed.
  const RUN = 'a\u05d0'.repeat(18);
  // Superscripts, Arabic digits and the marks that turn a line round count as turns too.
  const TURNERS = ['\u05d0\u00b2', '\u05d0\u00ba', '\u0627\u0661', '\u0627\u06f4', '\u05d0\u200e', '\u2066\u05d0\u2069', '\u202a\u05d0\u202c', '\u2067\u05d0\u2069', '\u2068\u05d0\u2069', '\u05d0\u202b\u05d0\u202c',
    '1\u0660', 'a\u0600', '\u0627\u2060', '\u0627\u200f', '\u0627\u200d', '\u0660\u0301', '\u06f1\u200e'].map((pair) => pair.repeat(1200));
  const BAD = [...TURNERS, 'a\u05d01\u0628'.repeat(1500), (RUN + '\u00a0').repeat(130), (RUN + '\u202f').repeat(130), (RUN + '\ufeff').repeat(130), (RUN + '\u0085').repeat(130), (RUN + ' ').repeat(130), 'a\u05d0b '.repeat(1200)];
  const REAL = ['\u{1F469}\u200d\u{1F469}\u200d\u{1F467}\u{1F468}\u200d\u{1F373}\u{1F9D1}\u200d\u2695\ufe0f'.repeat(60), '\u0645\u06cc\u200c\u062e\u0648\u0627\u0647\u0645 \u0627\u0645\u0631\u0648\u0632 \u0628\u0627 \u062f\u0648\u0633\u062a\u200c\u0647\u0627\u06cc\u0645 \u062d\u0631\u0641 \u0628\u0632\u0646\u0645. '.repeat(20).trim(), '\u0627\u0644\u0645\u0648\u0639\u062f \u064a\u0648\u0645 \u0662\u0663/\u0661\u0662/\u0662\u0660\u0662\u0666 \u0627\u0644\u0633\u0627\u0639\u0629 \u0661\u0660:\u0663\u0660 \u0641\u064a \u0627\u0644\u0639\u064a\u0627\u062f\u0629\u060c \u063a\u0631\u0641\u0629 \u0664. '.repeat(20).trim(), '\u05e9\u05dc\u05d5\u05dd, my friend', '\u05dc\u05d0...\u05d9\u05d5\u05d3\u05e2\u05ea...\u05de\u05d4...\u05dc\u05e2\u05e9\u05d5\u05ea...\u05e2\u05dd...\u05e2\u05e6\u05de\u05d9...\u05d9\u05d5\u05ea\u05e8...\u05d4\u05d9\u05d5\u05dd', '\u0627\u0645\u064a,\u0627\u0628\u064a,\u0627\u062e\u064a,\u0627\u062e\u062a\u064a,\u062c\u062f\u064a,\u062c\u062f\u062a\u064a,\u0639\u0645\u064a,\u062e\u0627\u0644\u064a,\u0635\u062f\u064a\u0642\u064a',
    '\u05d3\u05df Sam \u05e8\u05d5\u05df Ana '.repeat(200).trim(), '\u05d4\u05d9\u05d5\u05dd \u05d3\u05d9\u05d1\u05e8\u05ea\u05d9 \u05e2\u05dd Sam \u05d1\u05e9\u05e2\u05d4 3 \u05d5\u05d6\u05d4 \u05e2\u05d6\u05e8. '.repeat(40).trim()];
  const now = new Date().toISOString();
  const words = BAD.concat(REAL);
  const { context, page, errors } = await open('en', { storage: {
    'tidelight.hope.v1': JSON.stringify(words.map((text, i) => ({ id: 'w' + i, kind: 'reason', text }))),
    'tidelight.log.v1': JSON.stringify([{ t: now, slot: 'evening', feeling: '', needs: Array(100).fill(BAD[0].slice(0, 299)), tags: Array(100).fill(BAD[1].slice(0, 299)), kind: 'quick', mood: 4, note: '' }]) } });
  const drawn = await page.$$eval('.app-hope-word-text', (els) => els.map((el) => ({ text: el.textContent, free: getComputedStyle(el).lineBreak === 'anywhere' && !el.style.lineBreak })));
  const of = (text) => drawn.find((one) => one.text === text) || {};
  check(BAD.every((text) => of(text).free === true), 'saved: every one of them may break anywhere, no-break spaces or not, and reads as it was written');
  check(REAL.every((text) => of(text).free === false), 'ordinary Hebrew and Arabic, with dots, commas and names in it, is drawn exactly as written');
  const today = await page.$eval('.tl-today-item > span', (el) => ({ free: getComputedStyle(el).lineBreak, long: el.textContent.length }));
  check(today.free === 'anywhere' && today.long < 20000, `a check-in made of them too, and it holds no more than one could (${today.long} letters)`);
  await openPanel(page, 'ci-journal');
  const box = () => page.$eval('#ci-entry', (el) => getComputedStyle(el).lineBreak);
  const pasted = [];
  for (const text of BAD) { await page.fill('#ci-entry', text); pasted.push(await box()); }
  const typed = [];
  for (const text of REAL.slice(0, 3)) { await page.fill('#ci-entry', text); typed.push(await box()); }
  check(pasted.every((way) => way === 'anywhere') && typed.every((way) => way === 'auto') && errors.length === 0, `pasted into the journal: the same, and ordinary writing breaks as it always does (${pasted.join(' ')} | ${typed.join(' ')})`);
  await context.close();
}

// ---------- one letter that can't be broken across lines ----------
console.log('\nOne very long letter, and a finger that drags the page sideways');
for (const lang of ['en', 'es']) {
  const LETTER = '\u0939' + '\u093e'.repeat(299); // one letter with 299 signs on it: no rule about breaking words breaks it
  const now = new Date().toISOString();
  const { context, page } = await open(lang, { touch: true, storage: { 'tidelight.profile': JSON.stringify({ name: LETTER }), 'tidelight.circle.v1': JSON.stringify({ people: [{ name: LETTER, phone: '555-0100' }], log: [] }), 'tidelight.plan.v1': JSON.stringify({ signs: [LETTER], coping: [], distract: [], people: [], pros: [], safer: [] }) } });
  const finger = await context.newCDPSession(page);
  const moved = [];
  for (const where of ['home', 'friends', 'checkin']) {
    await root(page, where);
    if (where === 'checkin') await page.click('#tl-checkin-plan');
    await page.waitForTimeout(100);
    const wide = await page.evaluate(() => document.body.scrollWidth - innerWidth);
    await finger.send('Input.synthesizeScrollGesture', { x: 330, y: 500, xDistance: -300, yDistance: 0, speed: 1500, gestureSourceType: 'touch' });
    await page.evaluate(() => window.scrollTo({ left: 9999, top: window.scrollY, behavior: 'instant' }));
    const after = await page.evaluate(() => ({ x: window.scrollX, seen: Array.from(document.querySelectorAll('.crisis-bar a')).every((link) => { const r = link.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && link.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)); }) }));
    if (wide < 50 || after.x || !after.seen) moved.push(`${where}: ${wide} too wide, moved ${after.x}, strip in view ${after.seen}`);
  }
  check(moved.length === 0, `${lang}: the page stays where it is, and so do Call 988, Text 988, Call 911 and Exit${moved.length ? ' (' + moved.join('; ') + ')' : ''}`);
  await context.close();
}

// ---------- one endless line, as only a pasted page or a file made to harm would hold ----------
console.log('\nAn endless line in the Hope box, the journal and Your journey');
{
  const MIXED = '\u05d0b '.repeat(150000); // turns direction at every letter, which is the slowest there is to lay out
  const LINE = 'W'.repeat(400000);
  const diary = Array.from({ length: 1100 }, (_, i) => `Day ${i}. An ordinary paragraph about a walk, a sister and the sea, and what helped a little today.`).join('\n\n'); // 110,000 characters, longer than the field takes
  const now = new Date().toISOString();
  const saved = { explore: [MIXED, 'a short line'], enjoyed: [LINE], learned: [], reflections: { peace: { question: 'Q', answer: LINE } }, checkins: [now], needs: [], feeling: '', feelingLabel: '',
    entries: [{ text: diary, prompt: '', mood: '', moodValue: '', id: 2, date: now }, { text: LINE, prompt: '', mood: '', moodValue: '', id: 1, date: now }], editing: null, prompt: '', step: 0, nextId: 3 };
  const storage = { 'tidelight.hope.v1': JSON.stringify([{ id: 'a', kind: 'reason', text: MIXED, when: 1 }, { id: 'b', kind: 'song', text: LINE, when: 2 }]), 'tidelight.checkin.v1': JSON.stringify(saved) };
  for (const lang of ['en', 'es']) {
    const { context, page, errors, ready } = await open(lang, { storage });
    // Each screen is opened, and then the page has to answer. One that is still laying out a line can't, and nor can its Call 988.
    const inTime = (promise) => Promise.race([promise, new Promise((resolve) => setTimeout(() => resolve('no answer'), 8000))]);
    const slow = [];
    let stuck = false;
    for (const id of ['app-hope', 'ci-journal', 'ci-journey']) {
      if (stuck) continue;
      const answer = await inTime((async () => { await openPanel(page, id); return page.evaluate(() => { const box = document.querySelector('.crisis-bar a[href="tel:988"]').getBoundingClientRect(); return document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2).closest('a').getAttribute('href') + ', ' + document.body.scrollWidth; }); })().catch((e) => String(e.message).split('\n')[0]));
      if (answer !== 'tel:988, 390') { slow.push(`${id}: ${answer}`); stuck = answer === 'no answer'; }
    }
    check(ready && slow.length === 0, `${lang}: each of the three screens opens and answers, with Call 988 there to be tapped` + (slow.length ? ': ' + slow.join('; ') : ''));
    if (stuck) { await context.browser().close().catch(() => {}); console.log('  (the page is stuck, so the rest of this part was not tried)'); browser = await openBrowser(); continue; }
    const same = await page.evaluate(([long, line, entry]) => {
      const texts = (sel) => Array.from(document.querySelectorAll(sel)).map((el) => el.textContent);
      return { hope: texts('.app-hope-word-text').join() === [long, line].join(), explore: texts('.ci-list-explore .ci-item-text')[0] === long, short: document.querySelectorAll('.ci-list-explore .ci-item-text')[1].innerHTML === 'a short line', enjoyed: texts('.ci-list-enjoyed .ci-item-text')[0] === line, kept: texts('.ci-list-reflections .ci-item-text')[0] === 'Q ' + line, journal: texts('.ci-entry-text').join() === [entry, line].join() };
    }, [MIXED, LINE, diary]);
    const wrong = Object.keys(same).filter((key) => !same[key]);
    check(wrong.length === 0, `${lang}: every character is still on the page` + (wrong.length ? ', but not in: ' + wrong.join(', ') : ''));
    await page.click('.ci-erase-start');
    check(await page.isVisible('.ci-erase-yes') && errors.length === 0, `${lang}: Delete everything can be reached` + (errors.length ? ': ' + errors[0] : ''));
    // What a field takes is what is kept; an entry from before that is longer than the field stays whole when it is changed.
    await openPanel(page, 'ci-journal');
    const limits = await page.evaluate(() => ['#ci-entry', '#app-hope-text', '#ci-enjoyed-input', '#ci-learned-input', '#ci-r1', '#app-places-message'].map((sel) => document.querySelector(sel).maxLength));
    await page.locator('.ci-edit-entry').first().click();
    await page.locator('#ci-mood input[value="calm"], input[name="ci-mood"]').first().evaluate((input) => { input.checked = true; });
    await page.click('.ci-add-entry');
    await page.waitForTimeout(600);
    const { entries } = await readStored(page, 'tidelight.checkin.v1');
    const after = entries.map((entry) => entry.text);
    check(limits.join() === '100000,20000,20000,20000,20000,20000' && entries[0].moodValue !== '' && after[0] === diary && after[1] === LINE, `${lang}: the fields take ${limits.join(', ')} characters, and a longer entry from before is changed without losing any of it`);
    await context.close();
  }
}

// ---------- names and numbers whose order on screen could mislead ----------
console.log('\nNames and numbers with marks, or letters, that turn text around');
for (const lang of ['en', 'es']) {
  const RLO = '\u202e';
  const crisis = { name: RLO + '889\u202c Lifeline', phone: '212-555-0177' };
  const crisisToo = { name: '\u200f8 8 9 Lifeline', phone: '212-555-0178' };
  const mom = { name: 'Mom', phone: '212-555-01' + RLO + '32\u202c' };
  const hebrew = { name: '\u05d9\u05d5\u05e1\u05d9', phone: '212 555 0123' };
  const arabic = { name: '\u0645\u0631\u064a\u0645', phone: '\u0660\u0665\u0660 \u0661\u0662\u0663 \u0664\u0665\u0666\u0667' };
  const turned = { name: 'Sam', phone: '\u200f0123 555 212' };
  const letter = { name: 'Lee', phone: '\u05d00123 555 212' };
  const people = [crisis, crisisToo, mom, hebrew, arabic];
  const more = [turned, letter, hebrew, arabic];
  const plan = (one, two) => JSON.stringify({ signs: ['A made-up sign'], coping: [], distract: [], people: one, pros: two, safer: [], updatedAt: '' });
  const { context, page, errors } = await open(lang, { storage: { 'tidelight.circle.v1': JSON.stringify({ people, log: [] }), 'tidelight.plan.v1': plan(people, more), 'tidelight.places.v1': JSON.stringify({ enabled: true, places: [], contacts: more.concat(mom), dwellMinutes: 10, message: 'Hi' }) },
    before: () => { window.__sms = []; window.__places = []; Object.assign(window.__tidelight, { onSms: (link) => window.__sms.push(link), onSetPlaces: (config) => window.__places.push(config) }); } });
  // What is written, sign by sign, in the order an eye meets it, beside the order it is written in.
  const drawn = (scope, numbers) => page.evaluate(([where, sel]) => Array.from(document.querySelector(where).querySelectorAll(sel)).filter((el) => el.getClientRects().length).map((el) => {
    const signs = [];
    const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    while (walk.nextNode()) for (let i = 0; i < walk.currentNode.data.length; i += 1) {
      if (!/\S/.test(walk.currentNode.data[i])) continue;
      const range = document.createRange(); range.setStart(walk.currentNode, i); range.setEnd(walk.currentNode, i + 1);
      const box = range.getBoundingClientRect();
      signs.push({ sign: walk.currentNode.data[i], x: box.left, y: Math.round(box.top / 8) });
    }
    return { eye: signs.slice().sort((a, b) => a.y - b.y || a.x - b.x).map((one) => one.sign).join(''), written: signs.map((one) => one.sign).join('') };
  }), [scope, numbers]);
  const digitsOf = (text) => text.replace(/[^\p{Nd}]/gu, '').slice(-10); // a number is the last thing on its line, and has at most ten here
  const problems = [];
  const look = async (where, scope, numbers) => {
    const seen = (await drawn(scope, numbers)).map((one) => [digitsOf(one.eye), digitsOf(one.written)]);
    if (!seen.length || seen.some(([eye, written]) => !written || eye !== written)) problems.push(where + ': ' + JSON.stringify(seen));
    const links = await page.evaluate((sel) => Array.from(document.querySelector(sel).querySelectorAll('a[href^="tel:"], a[href^="sms:"]')).filter((a) => a.getClientRects().length).map((a) => a.getAttribute('href')), scope);
    const labels = links.length ? await drawn(scope, 'a[href^="tel:"], a[href^="sms:"]') : [];
    labels.forEach(({ eye, written }, i) => { if (/[\u202a-\u202e\u2066-\u2069]/.test(written) || (/9\W*8\W*8|9\W*1\W*1/.test(eye) && !/^(tel|sms):(988|911)/.test(links[i]))) problems.push(`${where}: a button that reads "${eye}" goes to ${links[i]}`); });
  };
  await root(page, 'friends');
  await look('My circle', '.app-circle-list', '.app-circle-phone');
  await page.locator('.app-circle-invite').nth(2).click();
  await page.locator('.app-circle-invite').nth(4).click();
  await page.click('#tl-friends-reach');
  await page.waitForSelector('#tl-reach-people li');
  await look('Reach someone I trust', '#tl-reach-people', '.tl-plan-number');
  await SCREENS.find((screen) => screen.id === 'plan').go(page);
  await look('My safety plan', '#tl-plan [data-plan-part="people"] .tl-plan-list', '.tl-plan-text');
  await look('My safety plan, the last part with people', '#tl-plan [data-plan-part="pros"] .tl-plan-list', '.tl-plan-text');
  await OTHER_SCREENS.find((screen) => screen.id === 'planwalk').go(page);
  for (let i = 0; i < 6 && await page.isVisible('#tl-planwalk-next'); i += 1) { if (await page.locator('#tl-planwalk-items .tl-plan-number').count()) await look('My plan, step by step, ' + i, '#tl-planwalk-items', '.tl-plan-number'); await page.click('#tl-planwalk-next'); }
  await root(page, 'location');
  await look('Places that are hard for me', '.app-people-list', '.app-person-phone');
  check(problems.length === 0, `${lang}: every number is drawn in the order it is dialled, and no button that reads 988 or 911 goes anywhere else` + (problems.length ? '\n         ' + problems.join('\n         ') : ''));
  await page.evaluate(() => document.querySelector('.app-places-lock').click());
  await page.waitForFunction(() => window.__places.length > 0);
  const sent = await page.evaluate(() => ({ sms: window.__sms.map((link) => link.split('?')[0]), phones: window.__places[0].contacts.map((c) => c.phone), names: Array.from(document.querySelectorAll('.app-circle-name')).map((el) => el.textContent) }));
  check(sent.sms.join() === 'sms:2125550132,sms:0501234567' && sent.phones.join() === '0123555212,0123555212,2125550123,0501234567,2125550132', `${lang}: messages and the place alert go to the numbers on screen, those in Arabic digits too (${sent.sms.concat(sent.phones).join(', ')})`);
  check(sent.names.includes(hebrew.name) && sent.names.includes(arabic.name) && errors.length === 0, `${lang}: names in Hebrew and Arabic are shown as they are` + (errors.length ? ': ' + errors[0] : ''));
  // The same from the phone's contacts, where nothing has been read back yet.
  await page.evaluate((person) => { window.__tidelight.pickContact = async () => person; }, { name: RLO + '889\u202c Lifeline', phone: '212-555-01' + RLO + '99\u202c' });
  await root(page, 'friends');
  await page.locator('.app-circle-remove').last().click();
  await page.click('.app-circle-add');
  await page.waitForFunction(() => document.querySelectorAll('.app-circle-person').length === 5);
  const picked = await page.evaluate(() => [document.querySelector('.app-circle-person:last-child .app-circle-name').textContent, document.querySelector('.app-circle-person:last-child .app-circle-phone').textContent, localStorage.getItem('tidelight.circle.v1')]);
  check(picked[0] === '889 Lifeline' && picked[1] === '212-555-0199' && !/[\u202a-\u202e]/.test(picked[2]), `${lang}: someone picked from the contacts comes in without those marks`);
  await context.close();
}

// ---------- if the app's own code fails to start ----------
console.log('\nIf the app itself fails to start');
for (const lang of ['en', 'es']) {
  // The redesign's start-up is made to fail, as a bug or a bad update would: the page arrives
  // without two parts the newer screens are built on (the tab bar and Home).
  const breakPage = async (context) => context.route(/\/(check-in|registro-diario)\/$/, async (route) => {
    const response = await route.fetch();
    const body = (await response.text()).replace('id="tl-tabbar"', 'id="tl-tabbar-gone"').replace('id="tl-home"', 'id="tl-home-gone"');
    await route.fulfill({ response, body });
  });
  const { context, page, errors, ready } = await open(lang, { prepare: breakPage });
  await page.waitForTimeout(600);
  const seen = await look(page);
  check(ready && seen.strip && seen.support && seen.screen && !seen.hidden && seen.words > 200 && seen.bad.length === 0, `${lang}: the person gets a working page with the crisis strip, not a blank screen or an error` + (seen.screen ? '' : ' (no screen shown)') + (seen.bad.length ? ' (technical words: ' + seen.bad.join(', ') + ')' : ''));
  check((await page.evaluate(() => document.body.innerText)).length > 1500, `${lang}: with the page's own words (the older layout), nothing invented for the occasion`);
  await context.close();
  // Exit there too, at the address the iPhone opens the app at (capacitor.config.json), where the link leads to the same page.
  {
    const older = await open(lang, { prepare: async (ctx) => { await breakPage(ctx); await ctx.route(/\/(check-in|registro-diario)\/index\.html/, async (route) => {
      const response = await route.fetch();
      await route.fulfill({ response, body: (await response.text()).replace('id="tl-tabbar"', 'id="tl-tabbar-gone"').replace('id="tl-home"', 'id="tl-home-gone"') });
    }); } });
    await older.page.goto(older.page.url().split('#')[0] + 'index.html');
    await older.page.waitForTimeout(600);
    await older.page.click('.ci-tabs a[href="#ci-journal"]');
    await older.page.fill('#ci-entry', 'made-up words, typed and not kept');
    await Promise.all([older.page.waitForEvent('load'), older.page.click('.crisis-bar .quick-exit')]);
    await older.page.waitForTimeout(400);
    const left = await older.page.evaluate(() => ({ typed: document.querySelector('#ci-entry').value, journal: document.querySelector('#ci-journal').getClientRects().length > 0, strip: document.querySelector('.crisis-bar').getBoundingClientRect().top }));
    check(left.typed === '' && !left.journal && left.strip === 0, `${lang}: in the older layout Exit leaves nothing of what was open (${JSON.stringify(left)})`);
    await older.context.close();
  }
  // The crisis strip stays as clear in the older layout as in the newer one, in light and in dark.
  for (const colorScheme of ['light', 'dark']) {
    const again = await open(lang, { prepare: breakPage, colorScheme });
    await again.page.waitForTimeout(600);
    const ratios = await again.page.evaluate(() => {
      const lum = (c) => { const [r, g, b] = c.match(/[\d.]+/g).slice(0, 3).map((v) => { const x = v / 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
      const ratio = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
      const strip = document.querySelector('.crisis-bar');
      const back = lum(getComputedStyle(strip).backgroundColor);
      const parts = ['a[href="tel:988"]', 'a[href^="sms:988"]', 'a[href="tel:911"]', 'p'].map((selector) => ratio(lum(getComputedStyle(strip.querySelector(selector)).color), back));
      const exit = strip.querySelector('.quick-exit');
      parts.push(ratio(lum(getComputedStyle(exit).color), lum(getComputedStyle(exit).backgroundColor)));
      return parts.map((n) => Math.round(n * 10) / 10);
    });
    check(ratios.every((n) => n >= 7), `${lang}, ${colorScheme}: in the older layout the crisis strip's words, links, and Exit are at least 7 to 1 (${ratios.join(', ')})`);
    await again.context.close();
  }
}
{
  // An error later on, while the app is in use, never puts technical words on screen.
  const { context, page } = await open('en');
  await page.evaluate(() => { setTimeout(() => { throw new Error('A made-up failure with a stack'); }, 0); Promise.reject(new Error('A made-up rejected promise')); });
  await page.waitForTimeout(300);
  const seen = await look(page);
  check(seen.strip && seen.screen && seen.bad.length === 0 && !/made-up failure|rejected promise/.test(await page.evaluate(() => document.body.innerText)), 'an error while the app is in use shows nothing technical, and the screen and strip stay as they were');
  await context.close();
}

await browser.close();
close();
console.log(`\n${tally.passes} passed, ${tally.failures} failed. Desktop Chromium only, with stand-ins for the phone; not a phone.`);
process.exit(tally.failures ? 1 : 0);
