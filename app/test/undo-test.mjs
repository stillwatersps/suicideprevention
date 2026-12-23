// After the app takes words away (Remove, Delete, Clear, Exit, the lock, Delete everything), the phone's own Undo and Redo
// must not put them back in the field they were typed in. Found by the third attack on the app, December 23, 2026.
//   node test/undo-test.mjs      (after a build; part of `npm test`)
// Two parts. Desktop Chromium, muted: the phone is asked to forget what was typed each time something is taken away, and
// not while someone is only writing. Chromium itself has nothing to forget, so on a Mac the same screens are then used in
// WebKit, the iPhone app's engine, with the system's own Undo and Redo (test/undo.swift). Neither is a phone: a shake and a
// three-finger swipe still need a real iPhone. No call or text is made.
import { spawn, spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { counter, serve, pagePath, SEEDED } from './helpers.mjs';
import { openBrowser, QUIET_SOURCE } from './quiet.mjs';

const { check, tally } = counter();
const { base, close } = await serve();
const LOCK = "try{if(!sessionStorage.lk){sessionStorage.lk=1;localStorage.setItem('tidelight.settings','{\"appLock\":true}');}}catch(e){}";
const SUPPORTING = "try{if(!sessionStorage.sp){sessionStorage.sp=1;localStorage.setItem('tidelight.supporting.v1','{\"on\":true,\"people\":[]}');}}catch(e){}";
const see = (state) => `Object.defineProperty(document,'visibilityState',{configurable:true,get:()=>'${state}'});document.dispatchEvent(new Event('visibilitychange'));await wait(150);`;
const ERASE = "await open('ci-journey','data-tl-legacy');await tap('.ci-erase-start');await tap('.ci-erase-yes');await wait(700);";
const FLOW = "await open('flow');if(q('#tl-flow-skip').getClientRects().length)await tap('#tl-flow-skip');await tap('#tl-flow-faces [data-value=\"4\"]');";
// Each: a field, how to reach it, how the app takes the words away, and how someone would come back to the same field.
const SCENES = [
  { name: 'Another way to see it: Clear what I wrote', field: '[data-reframe-answer]', go: "await open('reframe');", away: "await tap('#tl-reframe-clear');" },
  { name: 'Another way to see it: left, and opened again', field: '[data-reframe-answer]', go: "await open('reframe');", away: "await tap('#tl-tabbar [data-tl-tab-btn=home]');", back: "await open('reframe');" },
  { name: 'Another way to see it: Exit, and opened again', field: '[data-reframe-answer]', go: "await open('reframe');", away: "await tap('.crisis-bar .quick-exit');", back: "await open('reframe');" },
  { name: 'A journal entry: added, then deleted', field: '#ci-entry', go: "await open('ci-journal','data-tl-legacy');", away: "await tap('.ci-add-entry');await tap('.ci-delete-entry');" },
  { name: 'A journal entry: Delete everything', field: '#ci-entry', go: "await open('ci-journal','data-tl-legacy');", away: "await tap('.ci-add-entry');" + ERASE, back: "await open('ci-journal','data-tl-legacy');" },
  { name: 'A journal entry not added yet: Delete everything', field: '#ci-entry', go: "await open('ci-journal','data-tl-legacy');", away: ERASE, back: "await open('ci-journal','data-tl-legacy');" },
  { name: 'A Hope box line: Remove', field: '#app-hope-text', go: "await open('app-hope','data-tl-legacy');", away: "await tap('.app-hope-add');await tap('.app-hope-word .app-hope-remove');" },
  { name: 'A line of the safety plan: Remove', field: '#tl-plan-signs-new', go: "await open('plan');", away: "await tap('[data-plan-part=signs] [data-plan-add]');await tap('[data-plan-part=signs] [data-plan-remove]');" },
  { name: 'The letter: removed', field: '#tl-letter-text', go: "await open('letter');", away: "await tap('#tl-letter-save');await tap('#tl-letter-remove');await tap('#tl-letter-remove-yes');" },
  { name: 'The letter: Delete everything', field: '#tl-letter-text', go: "await open('letter');", away: "await tap('#tl-letter-save');" + ERASE, back: "await open('letter');" },
  { name: 'Someone I support: Remove', before: SUPPORTING, field: '#tl-supporting-name', go: "await open('friends');", away: "await tap('#tl-supporting-add');await tap('.tl-supporting-remove');" },
  { name: 'The note on a check-in: Remove', field: '#tl-flow-note', go: FLOW, away: "await tap('#tl-flow-done');await wait(200);await open('checkin');await tap('.tl-today-remove');", back: FLOW },
  { name: 'The lock goes up, then opens', before: LOCK, field: '#ci-entry', go: "await open('ci-journal','data-tl-legacy');", away: `q('#ci-entry').value='';window.__tidelight.lock.unlocked=false;${see('hidden')}window.__tidelight.lock.unlocked=true;${see('visible')}`, back: "await open('ci-journal','data-tl-legacy');" },
];
const WORDS = 'qzx private line';

console.log('\nThe phone is asked to forget (desktop Chromium)');
const browser = await openBrowser();
const HELP = "const q=(s)=>document.querySelector(s);const wait=(m)=>new Promise(r=>setTimeout(r,m));const open=async(to,by='data-tl-push')=>{const b=document.createElement('button');b.setAttribute(by,to);q('#tl-app').append(b);b.click();b.remove();await wait(60);};const tap=async(s)=>{const e=[...document.querySelectorAll(s)].find(e=>e.getClientRects().length);if(!e)throw new Error('not on screen: '+s);e.click();await wait(120);};";
const run = (page, script) => page.evaluate('(async()=>{' + HELP + script + '})()');
async function person(lang, before = '') {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce', serviceWorkers: 'block' });
  await context.addInitScript(SEEDED + 'window.__tidelight={lock:{unlocked:true}};' + before);
  const page = await context.newPage();
  await page.goto(base + pagePath(lang));
  await page.waitForSelector('html.app-ready');
  return { page, done: () => context.close() };
}
const asked = (page) => page.evaluate(() => window.__tidelight.forgotTyping || 0);
for (const lang of ['en', 'es']) {
  for (const scene of SCENES) {
    const { page, done } = await person(lang, scene.before);
    await run(page, scene.go);
    await page.focus(scene.field);
    await page.keyboard.type(WORDS);
    const before = await asked(page);
    await run(page, scene.away);
    check(before === 0 && (await asked(page)) > 0, `${lang}: ${scene.name}`);
    await done();
  }
  const { page, done } = await person(lang);
  await run(page, "await open('ci-journal','data-tl-legacy');");
  await page.fill('#ci-entry', WORDS);
  await run(page, "await tap('.ci-add-entry');await open('app-hope','data-tl-legacy');");
  await page.fill('#app-hope-text', WORDS);
  await run(page, "await tap('.app-hope-add');await open('letter');");
  await page.fill('#tl-letter-text', WORDS);
  await run(page, "await tap('#tl-letter-save');await tap('#tl-letter-remove');await tap('#tl-letter-remove-no');await open('ci-journey','data-tl-legacy');await tap('.ci-erase-start');await tap('.ci-erase-no');await tap('#tl-tabbar [data-tl-tab-btn=home]');");
  check((await asked(page)) === 0, `${lang}: not while someone writes, adds and looks around, nor when they decide to keep something`);
  await run(page, "await open('letter');await tap('#tl-letter-change');");
  await page.fill('#tl-letter-text', '');
  await run(page, "await tap('#tl-letter-save');");
  check((await asked(page)) === 1, `${lang}: a letter saved with nothing in it is a letter taken away`);
  await done();
}
await browser.close();

console.log("\nUndo and Redo, in the iPhone app's engine");
const works = process.platform === 'darwin' && spawnSync('swiftc', ['--version']).status === 0;
if (!works) console.log("  not looked at: this part needs a Mac with Xcode's command line tools");
else {
  const folder = mkdtempSync(join(tmpdir(), 'tidelight-undo-'));
  const before = (more = '') => SEEDED + QUIET_SOURCE + ';' + more;
  const scene = (one, more = {}) => ({ path: pagePath('en'), words: WORDS, asked: true, ...one, before: before(one.before), ...more });
  const KEPT = { field: '#ci-entry', go: "await open('ci-journal','data-tl-legacy');" };
  const all = SCENES.map((one) => scene(one)).concat([
    scene(SCENES[3], { name: 'in Spanish', path: pagePath('es') }),
    scene(KEPT, { name: 'only writing' }),
    scene(SCENES[3], { name: 'after a removal', goAgain: SCENES[3].go, wordsAgain: 'newer words' }),
    scene(SCENES[3], { name: 'never asked', asked: false }),
  ]);
  writeFileSync(join(folder, 'scenes.json'), JSON.stringify(all));
  const built = spawnSync('swiftc', ['-O', fileURLToPath(new URL('./undo.swift', import.meta.url)), '-o', join(folder, 'undo')], { encoding: 'utf8' });
  if (built.status !== 0) check(false, 'test/undo.swift builds: ' + built.stderr.slice(0, 600));
  else {
    // Not spawnSync: this process serves the pages meanwhile.
    const child = spawn(join(folder, 'undo'), [base, join(folder, 'scenes.json')], { stdio: ['ignore', 'pipe', 'ignore'] });
    let said = '';
    child.stdout.on('data', (d) => { said += d; });
    await new Promise((ok) => child.on('exit', ok));
    const found = Object.fromEntries(said.split('\n').filter((line) => line.startsWith('{')).map((line) => JSON.parse(line)).map((one) => [one.name, one]));
    const values = (one) => one.undone.concat(one.redone);
    for (const { name } of all.slice(0, SCENES.length + 1)) {
      const one = found[name];
      check(Boolean(one) && !one.problems.length && one.typed.includes(WORDS) && one.before === '' && !values(one).some((v) => v.includes('qzx')), `${name}: nothing comes back ${one ? one.problems.join(' ') + (values(one).some((v) => v.includes('qzx')) ? JSON.stringify(values(one)) : '') : '(never ran)'}`);
    }
    const writing = found['only writing'];
    check(Boolean(writing) && writing.before === WORDS && writing.undone.at(-1) === '' && writing.redone.at(-1) === WORDS, 'someone only writing still has Undo and Redo');
    const newer = found['after a removal'];
    check(Boolean(newer) && newer.before === 'newer words' && newer.undone.at(-1) === '' && newer.redone.at(-1) === 'newer words', 'and so does whatever is written after a removal');
    const never = found['never asked'];
    if (never && values(never).some((v) => v.includes('qzx'))) console.log('  (without the request to forget, the words do come back in this engine, so this test can see it)');
    else check(false, 'without the request to forget, the words should come back here: this test can no longer see the fault it is for');
  }
  rmSync(folder, { recursive: true, force: true });
}
close();
console.log(`\n${tally.passes} passed, ${tally.failures} failed. Desktop Chromium${works ? ' and WebKit on a Mac' : ''}; not a phone. No call, text, or chat was started.`);
process.exit(tally.failures ? 1 : 0);
