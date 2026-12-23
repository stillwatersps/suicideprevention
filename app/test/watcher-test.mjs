// The iPhone's side of "Places that are hard for me": PlaceWatcher.swift, just as it is in the app, on a Mac, with stand-ins
// for the phone's own classes (test/watcher/). Found by the third attack on the app, December 23, 2026.
//   node test/watcher-test.mjs      (part of `npm run test:ios`; needs Xcode)
// Not a phone. No place is watched, nothing is shown or saved, and there is no page.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const app = fileURLToPath(new URL('../', import.meta.url));
const folder = mkdtempSync(join(tmpdir(), 'tidelight-watcher-'));
let passes = 0;
let failures = 0;
try {
  const logic = ['PlacesConfig', 'DwellTracker', 'MessageLocation', 'AppShell'].map((name) => `ios/TidelightLogic/Sources/TidelightLogic/${name}.swift`);
  execFileSync('swiftc', ['-suppress-warnings', '-module-cache-path', join(folder, 'cache'), '-o', join(folder, 'watcher'), 'test/watcher/phone.swift', 'test/watcher/main.swift', 'ios/App/App/PlaceWatcher.swift', ...logic], { cwd: app, stdio: 'inherit' });
  const mornings = [...readFileSync(join(app, 'test/watcher/main.swift'), 'utf8').matchAll(/^case "([\w-]+)":/gm)].map((m) => m[1]);
  for (const morning of mornings) {
    console.log('\n' + morning);
    let said = '  FAIL it stopped';
    try { said = execFileSync(join(folder, 'watcher'), [morning], { encoding: 'utf8' }); } catch (e) { said = `${e.stdout || ''}${said}`; }
    console.log(said.trimEnd());
    passes += (said.match(/^ {2}ok /gm) || []).length;
    failures += (said.match(/^ {2}FAIL /gm) || []).length;
  }
  if (!passes) failures += 1;
} finally { rmSync(folder, { recursive: true, force: true }); }
console.log(`\n${passes} passed, ${failures} failed. PlaceWatcher.swift on a Mac with a pretend phone; not a phone.`);
process.exit(failures ? 1 : 0);
