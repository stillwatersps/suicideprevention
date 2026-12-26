// Runs every browser test in app/test, three files at a time, and prints each file's whole output as it finishes. One after
// another they came to over 75 minutes, GitHub's limit for the job (December 26, 2026). Every *-test.mjs file is found by
// itself, so a new one can't be left out. A failure never stops the rest, and any failure fails the run.
import { spawn } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const AT_ONCE = 3;
const app = fileURLToPath(new URL('..', import.meta.url));
// The longest start first, so none of them is left running by itself at the end.
const LONGEST = ['a11y-test.mjs', 'crisis-test.mjs', 'ipad-test.mjs', 'redesign-test.mjs', 'livefix-test.mjs', 'safety-test.mjs'];
// These run by themselves at the end: one measures time, and the other can fail on a busy computer.
const ALONE = ['budget-test.mjs', 'nearby-test.mjs'];

const found = readdirSync(new URL('../test/', import.meta.url)).filter((name) => name.endsWith('-test.mjs')).sort();
const missing = [...LONGEST, ...ALONE].filter((name) => !found.includes(name));
if (missing.length) { console.error(`Not in app/test: ${missing.join(', ')}. Correct the lists in tools/test-all.mjs.`); process.exit(1); }
const together = [...LONGEST, ...found.filter((name) => !LONGEST.includes(name) && !ALONE.includes(name))];
const failed = [];
let done = 0;

function run(name) {
  const started = Date.now();
  return new Promise((resolve) => {
    const child = spawn(process.execPath, [`test/${name}`], { cwd: app, stdio: ['ignore', 'pipe', 'pipe'] });
    const output = [];
    child.stdout.on('data', (part) => output.push(part));
    child.stderr.on('data', (part) => output.push(part));
    child.on('error', (error) => output.push(Buffer.from(String(error))));
    child.on('close', (code) => {
      done += 1;
      if (code !== 0) failed.push(name);
      const seconds = Math.round((Date.now() - started) / 1000);
      process.stdout.write(`\n===== ${name}: ${code === 0 ? 'passed' : `FAILED (exit ${code})`} in ${seconds}s =====\n${Buffer.concat(output).toString('utf8')}`);
      resolve();
    });
  });
}
async function runAll(names, atOnce) {
  const waiting = names.slice();
  await Promise.all(Array.from({ length: atOnce }, async () => { while (waiting.length) await run(waiting.shift()); }));
}

await runAll(together, AT_ONCE);
await runAll(ALONE, 1);
console.log(`\n${done} of ${found.length} browser test files ran. ${failed.length ? `FAILED: ${failed.join(', ')}` : 'Every one passed.'}`);
if (failed.length || done !== found.length) process.exitCode = 1;
