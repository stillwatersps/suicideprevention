// Something removed, or everything deleted, is nowhere on the page any more: not in the field it was written in, not in a
// line that says a name, not on a screen opened earlier and hidden since. A made-up person with something in every part of
// the app looks at every screen first, so whatever a screen puts together is there. Then one thing is removed at a time,
// the way a person would, and the whole page is searched for its words: text, fields, and attributes. Found by the second
// security round of December 23, 2026. A new screen, or a new Remove, is covered or fails here.
//   node test/leftovers-test.mjs      (after a build; part of `npm test`)
// Desktop Chromium, muted, with made-up people. Not a phone. No call or text is made.
import { readFile } from 'node:fs/promises';
import { counter, serve, pagePath } from './helpers.mjs';
import { openBrowser } from './quiet.mjs';
import { usedLife } from './made-up-life.mjs';

const { check, tally } = counter();
const { base, close } = await serve();
const browser = await openBrowser();
const day = (back) => { const d = new Date(); d.setDate(d.getDate() - back); return d.toISOString(); };
// Every saved thing has a made-up word of its own, so it can be told from the rest wherever it turns up.
const note = (word, back) => ({ t: day(back), slot: 'midday', feeling: word, needs: [], kind: 'quick', mood: 4, tags: ['Zqtag'], note: word + ' note' });
const LIFE = Object.assign(usedLife(), {
  'tidelight.profile': { name: 'Zqname', door: 'now' },
  'tidelight.log.v1': [note('Zqolder', 2), note('Zqyesterday', 1), note('Zqearlier', 1), Object.assign(note('Zqtoday', 0), { tags: ['Zqonlytoday'] })],
  'tidelight.checkin.v1': { feeling: '', feelingLabel: '', needs: [], checkins: [day(0)], reflections: { try: { question: 'A made-up question?', answer: 'Zqreflection' } }, explore: ['Zqexplore'], enjoyed: ['Zqenjoyed'], learned: ['Zqlearned'],
    entries: [{ id: 1, text: 'Zqjournal', prompt: 'Zqprompt', mood: '', moodValue: '', date: day(0) }], editing: null, prompt: '', step: 0, nextId: 2 },
  'tidelight.plan.v1': { signs: ['Zqsign'], coping: ['Zqcoping'], distract: ['Zqdistract'], people: [{ name: 'Zqperson', phone: '555-0100' }], pros: [{ name: 'Zqclinic', phone: '555-0101' }], safer: ['Zqsafer'], updatedAt: day(1) },
  'tidelight.letter.v1': { text: 'Zqletter', updatedAt: day(1) },
  'tidelight.reach.v1': { message: 'Zqreach', updatedAt: day(1) },
  'tidelight.good.v1': { days: [{ day: day(3).slice(0, 10), things: ['Zqgood'] }] },
  'tidelight.settings': { readAloud: true },
  'tidelight.hope.v1': [{ id: 'a', kind: 'reason', text: 'Zqhope', when: 1 }],
  'tidelight.circle.v1': { people: [{ name: 'Zqfriend', phone: '555-0102' }, { name: 'Zqother', phone: '555-0103' }], log: [{ when: Date.now(), preview: 'Zqsent' }] },
  'tidelight.places.v1': { enabled: true, places: [{ id: 'p', name: 'Zqplace', latitude: 1, longitude: 1, radius: 150 }], contacts: [{ name: 'Zqcontact', phone: '555-0104' }], dwellMinutes: 10, countdownSeconds: 30, message: 'Zqmessage', showPlaceOnLockScreen: false },
  'tidelight.supporting.v1': { on: true, people: [{ id: 'x1', name: 'Zqsupported', helps: 'Zqhelps', added: day(3) }] },
  'tidelight.visit.v1': { notes: ['Zqvisit'], at: '' },
  'tidelight.follow.v1': { who: 'Zqfollow', at: '' },
});

async function person(lang) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce', serviceWorkers: 'block' });
  const errors = [];
  await context.addInitScript((life) => {
    window.__tidelight = { clockRate: 1, onSms: () => {}, onReadAloud: () => {} };
    if (sessionStorage.getItem('made')) return;
    sessionStorage.setItem('made', '1');
    Object.keys(life).forEach((key) => localStorage.setItem(key, typeof life[key] === 'string' ? life[key] : JSON.stringify(life[key])));
  }, LIFE);
  const page = await context.newPage();
  page.setDefaultTimeout(5000);
  page.on('pageerror', (error) => errors.push(String(error)));
  await page.goto(base + pagePath(lang));
  await page.waitForSelector('html.app-ready');
  return { context, page, errors };
}
// Opens a screen by its name, or one of the older sections, as the button for it does.
const open = async (page, name, attribute = 'data-tl-push') => {
  await page.evaluate(([to, by]) => { const button = document.createElement('button'); button.setAttribute(by, to); document.querySelector('#tl-app').append(button); button.click(); button.remove(); }, [name, attribute]);
  await page.waitForTimeout(20);
};
const section = (page, id) => open(page, id, 'data-tl-legacy');
async function lookRound(page) {
  const screens = await page.evaluate(() => Array.from(document.querySelectorAll('.tl-screen')).map((s) => s.id.slice(3)).filter((name) => name !== 'onboarding' && name !== 'player'));
  for (const name of screens) {
    await open(page, name);
    if (name === 'summary') await page.evaluate(() => document.querySelectorAll('#tl-summary input[type="checkbox"]').forEach((box) => { if (!box.checked) box.click(); }));
  }
  // A few things a person may have done on the way: a note to a friend, and a journal entry opened to share, then not sent.
  await open(page, 'friends');
  await page.click('.app-circle-person:first-child .app-circle-invite');
  await section(page, 'ci-journal');
  await page.click('.ci-entry .app-share');
  await page.click('.app-share-cancel');
  return screens.length;
}
// Everywhere a word is: in the page's text, in a field, in an attribute, and in what is saved.
const where = (page, word) => page.evaluate((w) => {
  const found = [];
  const name = (el) => (el.id ? '#' + el.id : '.' + String(el.className).split(' ')[0]) + ' on ' + ((el.closest('.tl-screen, #app-share-panel, #app-place-alert') || {}).id || 'the page');
  const texts = document.createTreeWalker(document.documentElement, NodeFilter.SHOW_TEXT);
  while (texts.nextNode()) if (texts.currentNode.data.includes(w)) found.push('text in ' + name(texts.currentNode.parentElement));
  document.querySelectorAll('input, textarea').forEach((field) => { if (field.value.includes(w)) found.push('the field ' + name(field)); });
  document.querySelectorAll('*').forEach((el) => Array.from(el.attributes).forEach((a) => { if (a.value.includes(w)) found.push(a.name + ' of ' + name(el)); }));
  Object.keys(localStorage).forEach((key) => { if (localStorage.getItem(key).includes(w)) found.push('saved under ' + key); });
  return found;
}, word);

// The person makes something here and now, so the field it was written in is still on the page.
async function checkIn(page) {
  await open(page, 'home');
  await page.click('#tl-home [data-tl-quick="checkin"]:visible, #tl-home-next:visible');
  if (await page.isVisible('#tl-flow-skip')) await page.click('#tl-flow-skip');
  await page.click('#tl-flow-faces [data-value="4"]');
  await page.fill('#tl-flow-note', 'Zqjustnow');
  await page.click('#tl-flow-done');
  await page.waitForTimeout(400);
  await open(page, 'checkin');
}
// What can be removed: how to get there, the control, and the words that go with it. `first` is tapped before it, `then`
// after it, where the app asks once.
const REMOVALS = [
  ['a kept reflection', 'Zqreflection', (page) => section(page, 'ci-journey'), '.ci-list-reflections .ci-remove-item'],
  ['something to try', 'Zqexplore', (page) => section(page, 'ci-journey'), '.ci-list-explore .ci-remove-item'],
  ['something enjoyed', 'Zqenjoyed', (page) => section(page, 'ci-journey'), '.ci-list-enjoyed .ci-remove-item'],
  ['something learned', 'Zqlearned', (page) => section(page, 'ci-journey'), '.ci-list-learned .ci-remove-item'],
  ['a check-in, in Your journey', 'Zqtoday', (page) => section(page, 'ci-journey'), '.app-log-remove'],
  ['a check-in, on the Check-in tab', 'Zqonlytoday', (page) => open(page, 'checkin'), '.tl-today-remove'],
  ['a check-in made just now', 'Zqjustnow', checkIn, '.tl-today-item:has-text("Zqjustnow") .tl-today-remove'],
  ['a journal entry', 'Zqjournal', (page) => section(page, 'ci-journal'), '.ci-delete-entry'],
  ['a journal entry open to change', 'Zqprompt', (page) => section(page, 'ci-journal'), '.ci-delete-entry', { first: '.ci-edit-entry' }],
  ['words in the Hope box', 'Zqhope', (page) => section(page, 'app-hope'), '.app-hope-words .app-hope-remove'],
  ['a sign in the plan', 'Zqsign', (page) => open(page, 'plan'), '[data-plan-part="signs"] [data-plan-remove]'],
  ['a person in the plan', 'Zqperson', (page) => open(page, 'plan'), '[data-plan-part="people"] [data-plan-remove]'],
  ['someone in My circle', 'Zqfriend', (page) => open(page, 'friends'), '.app-circle-person:first-child .app-circle-remove'],
  ['the list of what was sent', 'Zqsent', (page) => open(page, 'friends'), '.app-circle-log-clear'],
  ['someone the person supports', 'Zqsupported', (page) => open(page, 'friends'), '.tl-supporting-remove'],
  ['a day of good things', 'Zqgood', (page) => open(page, 'good'), '[data-good-remove]'],
  ['a note for an appointment', 'Zqvisit', (page) => open(page, 'visit'), '[data-visit-remove]'],
  ['a name for a reminder', 'Zqfollow', (page) => open(page, 'follow'), '#tl-follow-remove'],
  ['the letter', 'Zqletter', (page) => open(page, 'letter'), '#tl-letter-remove', { then: '#tl-letter-remove-yes' }],
  ['a hard place', 'Zqplace', (page) => open(page, 'location'), '.app-place-remove'],
  ['a person for a hard place', 'Zqcontact', (page) => open(page, 'location'), '.app-person-remove'],
];

// Each Remove the app knows of (src/ui/repeat-tap.js) is tried here, but for a session in the history, which holds no words.
const known = /export const REMOVES = '([^']+)'/.exec(await readFile(new URL('../src/ui/repeat-tap.js', import.meta.url), 'utf8'))[1].split(', ');
const untried = known.filter((control) => control !== '.tl-history-remove' && !REMOVALS.some((one) => one[3].includes(control)));
check(known.length > 10 && untried.length === 0, `each kind of Remove is tried${untried.length ? ': not ' + untried.join(', ') : ''}`);

for (const lang of ['en', 'es']) {
  console.log(`\nRemoving one thing (${lang})`);
  for (const [what, word, go, control, { first, then } = {}] of REMOVALS) {
    const { context, page, errors } = await person(lang);
    await lookRound(page);
    await go(page);
    const before = (await where(page, word)).length;
    if (first) await page.click(first);
    if (then) await page.click(control);
    // "Read aloud", on a screen that has it, is reading these words. It stops on the very tap that takes them away.
    const read = page.locator('.tl-read:visible');
    const reads = (await read.count()) > 0;
    if (reads) await read.click();
    const reading = reads && (await read.getAttribute('aria-pressed')) === 'true';
    await page.evaluate(() => { document.addEventListener('click', () => { window.stillReading = document.querySelectorAll('.tl-read[aria-pressed="true"]').length; }, { once: true }); });
    await page.click(then || control);
    if (reads) check(reading && (await page.evaluate(() => window.stillReading)) === 0, `${what}: the voice reading that screen stops at once`);
    await page.waitForTimeout(300);
    await open(page, 'home');
    const left = await where(page, word);
    check(before > 0 && left.length === 0 && !errors.length, `${what}: its words are nowhere${left.length ? ': ' + left.join('; ') : ''}${errors.join(' ')}`);
    await context.close();
  }
  {
    // Words written in the same box since, and not kept yet, are the person's own and stay.
    const { context, page } = await person(lang);
    await section(page, 'ci-rediscover');
    await page.fill('.ci-card[data-reflection="try"] textarea', 'Zqnewer');
    await section(page, 'ci-journey');
    await page.click('.ci-list-reflections .ci-remove-item');
    await page.waitForTimeout(400);
    check((await where(page, 'Zqreflection')).length === 0 && (await where(page, 'Zqnewer')).join() === 'the field #ci-r3 on tl-legacy', 'a kept reflection, with something newer in its box: only the newer words are left');
    await context.close();
  }

  // Words opened to share are under every tab until they are put away. Each way of leaving them, then what they came from is
  // taken away. While the person stays where they were, the words stay too.
  const shared = (page) => page.evaluate(() => ({ open: document.querySelector('#app-share-panel').getClientRects().length > 0, words: document.querySelector('#app-share-text').value }));
  const kept = (is, word) => is.open && is.words.includes(word);
  for (const [what, word, go, share, remove] of [
    ['a journal entry', 'Zqjournal', (page) => section(page, 'ci-journal'), '.ci-entry .app-share', '.ci-delete-entry'],
    ['today\'s check-ins', 'Zqonlytoday', (page) => open(page, 'friends'), '#app-circle [data-days]', null],
  ]) {
    const { context, page, errors } = await person(lang);
    await go(page);
    await page.click(share);
    const opened = await shared(page);
    await page.click('.app-circle-send:visible');
    await page.waitForTimeout(200);
    const after = await shared(page);
    if (remove) await page.click(remove); else await open(page, 'home');
    await page.waitForTimeout(300);
    const gone = await shared(page);
    check(kept(opened, word) && kept(after, word) && !gone.open && gone.words === '' && !errors.length, `${what}, sent to my circle and not closed: the words stay while the person does, and go ${remove ? 'when it is deleted' : 'on another screen'}${kept(opened, word) && kept(after, word) && !gone.open ? "" : " " + JSON.stringify([opened, after, gone])}${errors.join(' ')}`);
    // What was sent stays in the list of what was sent, a record for the person with a Clear button of its own.
    const left = remove ? (await where(page, word)).filter((place) => !/\.app-circle-log|\.v1$|on tl-friends/.test(place) || /checkin\.v1/.test(place)) : [];
    check(left.length === 0, `${what}: its words are nowhere but in the list of what was sent${left.length ? ': ' + left.join('; ') : ''}`);
    await context.close();
  }

  console.log(`\nDelete everything (${lang})`);
  const { context, page, errors } = await person(lang);
  const screens = await lookRound(page);
  const before = (await where(page, 'Zq')).length;
  await section(page, 'ci-journey');
  await page.click('.tl-read:visible');
  await page.click('.ci-erase-start');
  const reading = await page.evaluate(() => { document.addEventListener('click', () => { window.stillReading = document.querySelectorAll('.tl-read[aria-pressed="true"]').length; }, { once: true }); return document.querySelectorAll('.tl-read[aria-pressed="true"]').length; });
  await page.click('.ci-erase-yes');
  check(reading === 1 && (await page.evaluate(() => window.stillReading)) === 0, 'the voice reading the screen stops on the tap that deletes everything');
  await page.waitForFunction(() => { const line = document.querySelector('.ci-erase-done'); return line.getClientRects().length && line.textContent.trim(); });
  const left = await where(page, 'Zq');
  check(screens > 40 && before > 60 && left.length === 0, `${screens} screens looked at first, ${before} places with something of the person's; after it says "deleted", none${left.length ? ': ' + left.join('; ') : ''}`);
  check(!errors.length, 'no errors ' + errors.join(' '));
  await context.close();
}
await browser.close();
close();
console.log(`\n${tally.passes} passed, ${tally.failures} failed. Desktop Chromium only; not a phone.`);
process.exit(tally.failures ? 1 : 0);
