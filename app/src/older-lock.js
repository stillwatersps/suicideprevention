// The app lock for the older layout: the plain page the app opens in when its newer screens can't start. The lock
// belongs to those newer screens (src/ui/lock.js), so without this a fault in one of them would show everything the
// person saved to whoever holds the phone. It uses the same lock screen, and the same rule: only what was saved is
// covered. The crisis strip, Exit, Get Support Now, Support, and a place alert that needs an answer never are.
import { Tidelight, closeScreens } from './native.js';
import { tellPhone, phoneCoverLifted } from './ui/lock.js';
import { wordsGone } from './ui/forget-typing.js';
import { devLog } from './core/dev.js';

const root = document.documentElement;
const CLASS = 'app-older-locked';

// `load` reads one stored key as text. True when the page is covered.
export async function lockOlderLayout(load, reason) {
  const read = async (key) => { try { return JSON.parse((await load(key)) || '{}') || {}; } catch (e) { return {}; } };
  const screen = document.getElementById('tl-lock');
  if (!screen || !(await read('tidelight.settings')).appLock) return false;
  const button = document.getElementById('tl-lock-open');
  const note = document.getElementById('tl-lock-note');
  const open = () => { root.classList.remove(CLASS); screen.hidden = true; };
  const cover = () => { root.classList.add(CLASS); closeScreens(); wordsGone(); screen.hidden = false; note.hidden = true; };
  // The lock screen stands among the newer screens, which this layout doesn't show.
  document.querySelector('.ci-body').prepend(screen);
  // As in the newer screens: a phone that can no longer check who is holding it lets the person in.
  const check = async () => {
    cover();
    let now = { available: false };
    try { now = await Tidelight.lockStatus(); } catch (e) { devLog('older lock', e); }
    if (!now.available || now.unlocked) open();
  };
  let asking = false;
  button.addEventListener('click', async () => {
    if (asking) return;
    asking = true;
    let ok = false;
    try { const answer = await Tidelight.unlock({ reason }); ok = Boolean(answer && (answer.ok || answer.available === false)); } catch (e) { devLog('older unlock', e); }
    asking = false;
    if (ok) open(); else note.hidden = false;
  });
  document.addEventListener('visibilitychange', () => { if (asking) return; if (document.visibilityState === 'hidden') { cover(); tellPhone(true); } else check().then(phoneCoverLifted); });
  // The phone covers the app in the app switcher too, and closes a map or a share sheet left open.
  await tellPhone(true);
  await check();
  return root.classList.contains(CLASS);
}
