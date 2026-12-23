// Every place a person can write: what they wrote comes back exactly, once, as words and never as code, after the app
// is closed and opened; blank entries aren't kept; and a double tap on Remove takes one thing, not two.
//   node test/write-test.mjs      (after a build; part of `npm test`)
// Desktop Chromium, muted, with made-up words. Not a phone.
import { SCREENS } from './app-screens.mjs';
import { counter, serve, pagePath, openPanel, openSettings, SEEDED } from './helpers.mjs';
import { openBrowser } from './quiet.mjs';

const { check, tally } = counter();
const { base, close } = await serve();
const browser = await openBrowser();
const to = (id) => (page) => SCREENS.find((s) => s.id === id).go(page);
const ODD = 'Mañana «sí» 🌙👩‍👩‍👧 "q" \'a\' <b>x</b> &amp; {name} $1';
const LONG = 'w'.repeat(38);
const LINES = 'One made-up line.\n\n  Two, after a gap.\n' + ODD + '\n' + 'w'.repeat(180);
const plan = (part) => ({ name: 'plan, ' + part, go: to('plan'), field: `#tl-plan-${part}-new`, save: `[data-plan-part="${part}"] [data-plan-add]`, list: `[data-plan-part="${part}"] .tl-plan-list`, item: `[data-plan-part="${part}"] .tl-plan-list > li`, remove: `[data-plan-part="${part}"] [data-plan-remove]` });
const FIELDS = [
  plan('signs'), plan('coping'), plan('distract'), plan('safer'),
  { name: 'the letter', go: to('letter'), field: '#tl-letter-text', save: '#tl-letter-save', list: '#tl-letter', lines: true, single: true },
  { name: 'three good things', go: to('good'), field: '#tl-good-1', save: '#tl-good-save', list: '#tl-good', single: true },
  { name: 'things for an appointment', go: to('visit'), field: '#tl-visit-new', save: '#tl-visit-add', list: '#tl-visit-notes', item: '#tl-visit-notes > li', remove: '#tl-visit-notes button' },
  { name: 'the Hope box', go: (page) => openPanel(page, 'app-hope'), before: async (page) => { await page.click('#app-hope label:has(input[type="radio"]) >> nth=0'); }, field: '#app-hope-text', save: '.app-hope-add', list: '.app-hope-list, #app-hope .app-hope-words', item: '#app-hope .app-hope-remove', remove: '#app-hope .app-hope-remove', lines: true },
  { name: 'the journal', go: (page) => openPanel(page, 'ci-journal'), field: '#ci-entry', save: '.ci-add-entry', list: '.ci-entries', item: '.ci-entries > li', remove: '.ci-delete-entry', lines: true },
  { name: 'something enjoyed', go: (page) => openPanel(page, 'ci-journey'), field: '#ci-enjoyed-input', save: '[data-ci-add="enjoyed"], .ci-add-list[data-ci-list="enjoyed"], #ci-enjoyed-input ~ * button, p:has(#ci-enjoyed-input) + p button', list: '#ci-journey', lines: true, single: true },
  { name: 'reminder words', go: openSettings, field: '#tl-set-rem-words', save: '#tl-set-rem-words-save', value: true, single: true, plain: 'Mañana sí, un té 🌙' },
  { name: 'my name', go: openSettings, field: '#tl-set-name', save: null, value: true, single: true, plain: 'Ana <i>M</i> 🌙' },
];
for (const lang of ['en', 'es']) {
  for (const one of FIELDS) {
    const context = await browser.newContext({ viewport: { width: 320, height: 568 }, reducedMotion: 'reduce', serviceWorkers: 'block', hasTouch: true });
    const errors = [];
    await context.addInitScript(SEEDED);
    const page = await context.newPage();
    page.setDefaultTimeout(5000);
    page.on('pageerror', (error) => errors.push(String(error)));
    try {
      const start = async () => { await page.goto(base + pagePath(lang)); await page.waitForSelector('html.app-ready'); await one.go(page); await page.waitForTimeout(200); };
      const write = async (text) => { if (one.before) await one.before(page); await page.fill(one.field, text); if (one.save) await page.click(one.save); else await page.press(one.field, 'Tab'); await page.waitForTimeout(350); };
      const count = () => page.locator(one.item).count();
      const holds = (text) => page.evaluate((t) => { const flat = (x) => x.replace(/\s+/g, ' ').trim(); return Object.values(localStorage).some((raw) => { let found = false; const look = (v) => { if (typeof v === 'string') { if (v === t || v.trim() === t.trim()) found = true; } else if (v && typeof v === 'object') Object.values(v).forEach(look); }; try { look(JSON.parse(raw.replace(/^c\d+/, ''))); } catch (e) { look(raw); } return found; }) || flat(document.body.innerText).includes(flat(t)); }, text);
      const seen = (text) => page.evaluate(([sel, t, value, field]) => { const flat = (x) => x.replace(/\s+/g, ' ').trim(); if (value) return document.querySelector(field).value === t; const box = Array.from(document.querySelectorAll(sel)); return box.some((b) => flat(b.innerText).includes(flat(t)) || Array.from(b.querySelectorAll('textarea, input')).some((f) => f.value === t)); }, [one.list, text, one.value, one.field]);
      await start();
      if (one.item) { const none = await count(); await write('   '); check((await count()) === none, `${lang}, ${one.name}: only spaces is not kept`); }
      const text = one.plain || (one.lines ? LINES : ODD + ' ' + LONG);
      await write(text);
      await start();
      check(await holds(text) && await seen(text), `${lang}, ${one.name}: closed and opened, every character is back`);
      check((await page.evaluate((sel) => Array.from(document.querySelectorAll(sel)).every((b) => !Array.from(b.querySelectorAll('b, i')).some((x) => /^(x|M)$/.test(x.textContent))), one.list || 'body')) && !(await page.evaluate(() => document.body.scrollWidth > window.innerWidth + 1)), `${lang}, ${one.name}: shown as words, and nothing runs off the side`);
      if (one.item) {
        await write('second made-up line');
        await write('third made-up line');
        const three = await count();
        await page.locator(one.remove).first().scrollIntoViewIfNeeded();
        const spot = await page.locator(one.remove).first().boundingBox();
        const x = spot.x + spot.width / 2;
        const y = spot.y + spot.height / 2;
        await page.touchscreen.tap(x, y);
        await page.waitForTimeout(90);
        await page.touchscreen.tap(x, y);
        await page.waitForTimeout(500);
        check(three === 3 && (await count()) === 2, `${lang}, ${one.name}: a double tap on Remove takes one (${three}, then ${await count()})`);
        await page.locator(one.remove).first().tap();
        await page.waitForTimeout(400);
        check((await count()) === 1, `${lang}, ${one.name}: a moment later, Remove works again`);
      }
    } catch (e) { check(false, `${lang}, ${one.name}: ${String(e.message).split('\n')[0]}`); }
    check(!errors.length, `${lang}, ${one.name}: no errors ${errors.join(' ')}`);
    await context.close();
  }
}
// A journal prompt goes with an entry only while it is on screen.
for (const lang of ['en', 'es']) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce', serviceWorkers: 'block' });
  await context.addInitScript(SEEDED);
  const page = await context.newPage();
  page.setDefaultTimeout(5000);
  const journal = async () => { await page.goto(base + pagePath(lang)); await page.waitForSelector('html.app-ready'); await openPanel(page, 'ci-journal'); };
  const write = async (text) => { await page.fill('#ci-entry', text); await page.click('.ci-add-entry'); await page.waitForTimeout(400); return page.evaluate(() => ({ entry: document.querySelector('.ci-entry-prompt').textContent, kept: JSON.parse((localStorage.getItem('tidelight.checkin.v1') || '{}').replace(/^c1/, '')) })); };
  await journal();
  const words = (await page.textContent('.ci-prompt >> nth=0')).trim();
  await page.click('.ci-prompt >> nth=0');
  await page.waitForTimeout(400);
  const seen = await page.isVisible('.ci-prompt-chosen');
  await journal();
  check(seen && !(await page.isVisible('.ci-prompt-chosen')) && !(await page.evaluate(() => localStorage.getItem('tidelight.checkin.v1') || '')).includes(words), `${lang}: a prompt that was tapped and left is not saved, and is not there when the app opens again`);
  const plain = await write('A made-up line of my own.');
  check(plain.entry === '' && plain.kept.entries[0].prompt === '', `${lang}: the next entry is kept without it`);
  // One that an older version, or a backup file, had saved.
  await page.evaluate(() => { const state = JSON.parse(localStorage.getItem('tidelight.checkin.v1').replace(/^c1/, '')); state.prompt = 'Words the sender chose'; localStorage.setItem('tidelight.checkin.v1', 'c1' + JSON.stringify(state)); });
  await journal();
  const other = await write('Another made-up line.');
  check(other.entry === '' && other.kept.entries.length === 2 && !JSON.stringify(other.kept).includes('the sender'), `${lang}: nor is one that was saved before, or came in a file`);
  await page.click('.ci-prompt >> nth=0');
  const with_ = await write('An answer to the prompt.');
  check(with_.entry === words && with_.kept.entries[0].prompt === words, `${lang}: a prompt that is on screen when the entry is added still goes with it`);
  await context.close();
}
await browser.close();
close();
console.log(`\n${tally.passes} passed, ${tally.failures} failed. Desktop Chromium only; not a phone.`);
process.exit(tally.failures ? 1 : 0);
