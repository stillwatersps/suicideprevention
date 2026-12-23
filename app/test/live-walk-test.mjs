// tools/live-walk.mjs opens a port on the developer's own computer while made-up people are walked through the app. Any web
// page open there can send something to it, so it must obey only what isn't from a web page, write only in its own folder,
// open only the app's own pages, and carry on after something garbled. Found by the third attack on the app, December 23, 2026.
//   node test/live-walk-test.mjs      (after a build; part of `npm test`)
// Desktop Chromium, muted. No call or text is made.
import { spawn } from 'node:child_process';
import { mkdir, mkdtemp, readdir, rm } from 'node:fs/promises';
import { request } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { counter } from './helpers.mjs';

const { check, tally } = counter();
const folder = await mkdtemp(join(tmpdir(), 'tidelight-walk-'));
const inside = join(folder, 'a', 'b'); // so that a way out of its folder is still inside the test's own
await mkdir(inside, { recursive: true });
const tool = spawn(process.execPath, [fileURLToPath(new URL('../tools/live-walk.mjs', import.meta.url))], { env: { ...process.env, PORT: '0', TMPDIR: inside }, stdio: ['ignore', 'pipe', 'inherit'] });
let gone = null;
const left = new Promise((done) => tool.on('exit', (code) => { gone = code === null ? 'killed' : code; done(gone); }));
const port = await new Promise((done, stop) => { let said = ''; tool.stdout.on('data', (d) => { said += d; const m = /ready on (\d+)/.exec(said); if (m) done(Number(m[1])); }); tool.on('exit', () => stop(new Error('the tool stopped before it was ready'))); });
const JSON_TYPE = { 'content-type': 'application/json' };
const send = (body, headers = JSON_TYPE, method = 'POST') => new Promise((done) => {
  const q = request({ host: '127.0.0.1', port, method, headers }, (r) => { let d = ''; r.on('data', (x) => { d += x; }); r.on('end', () => done({ code: r.statusCode, text: d })); });
  q.on('error', (e) => done({ code: 0, text: String(e) }));
  q.end(typeof body === 'string' ? body : JSON.stringify(body));
});
const pictures = async () => (await readdir(folder, { recursive: true })).filter((name) => name.endsWith('.png'));

console.log('\nWhat a web page could send');
const started = { id: 'ruth', start: {} };
check((await send(started, { ...JSON_TYPE, origin: 'http://127.0.0.1:9' })).code === 403, 'something with an Origin is refused');
check((await send(started, { ...JSON_TYPE, origin: 'null' })).code === 403, 'and with an Origin of "null"');
check((await send(started, { 'content-type': 'text/plain;charset=UTF-8' })).code === 403, 'something sent as plain text is refused, as a page can send without being asked');
check((await send(started, {})).code === 403, 'and something that doesn\'t say what it is');
check((await send(started, { ...JSON_TYPE, 'sec-fetch-site': 'cross-site' })).code === 403, 'and what the browser itself says is from another site');
check((await send(started, { ...JSON_TYPE, host: 'made-up.example:' + port })).code === 403, 'and what was meant for another name');
check((await send('', {}, 'GET')).code === 403, 'opening its address does nothing');

console.log('\nWhat it is asked for');
for (const id of ['../../outside', '..', 'a/b', '', 'Ruth!', 'x'.repeat(41), 7, null, '__proto__']) check((await send({ id, start: {} })).code === 400, 'the id ' + JSON.stringify(id).slice(0, 20) + ' is refused');
for (const path of ['https://example.com/', '//example.com/', 'file:///etc/hosts', 'javascript:alert(1)', 5]) check((await send({ id: 'ruth', start: { path } })).code === 400, 'the page ' + JSON.stringify(path) + ' is refused');
for (const body of ['', '{', 'null', '[]', '"x"', '{"id":"ruth","start":3}', '{"id":"ruth","acts":"tap:1"}', '{"id":"ruth","acts":[1]}', '{"id":"ruth","acts":["down"]}']) check((await send(body)).code === 400, 'garbled: ' + (body || 'nothing at all'));
check((await send('{"id":"' + 'x'.repeat(200000) + '"}')).code !== 200, 'something endless is not read to its end');
check((await pictures()).length === 0, 'none of it opened the app or wrote a picture');

console.log('\nWhat it is for');
check(gone === null, 'it is still running after all of that');
const seen = await send(started);
check(seen.code === 200 && seen.text.includes('--- ruth #1') && seen.text.includes('988'), 'a made-up person opens the app and sees it');
const went = await send({ id: 'ruth', acts: ['down', 'nonsense', 'tap:9999'] });
check(went.code === 200 && went.text.includes('> down') && went.text.includes('FAILED'), 'moves on the screen, and a tap on nothing says so');
const drawn = await pictures();
check(drawn.length > 1 && drawn.every((name) => name.startsWith(join('a', 'b', 'tidelight-live', 'ruth-'))), 'pictures are in its own folder: ' + drawn.length);
tool.kill('SIGTERM');
check((await Promise.race([left, new Promise((done) => setTimeout(() => done('still running'), 5000))])) === 0, 'and it stops when it is told to');
if (gone === null) tool.kill('SIGKILL');
await rm(folder, { recursive: true, force: true });
console.log(`\n${tally.passes} passed, ${tally.failures} failed.`);
process.exit(tally.failures ? 1 : 0);
