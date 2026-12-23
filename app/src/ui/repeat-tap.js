// A thumb that taps twice. Where the first tap changes the screen, the second would press whatever has just come
// into the same spot: the next step after Done, or the next thing in a list after Remove. Only a tap in that spot,
// straight after, is let go. Touch only: a mouse, a key, a switch, and a screen reader are never held back.
import { CONFIG } from '../core/config.js';

// A crisis link, Exit, Get Support Now, and the tab bar are never held back, not even for a moment.
const NEVER_HELD = '.crisis-bar, .site-header, .tl-tabbar, #support, a[href^="tel:"], a[href^="sms:"]';
// What takes one thing out of a list. After one of these, only another of these is held back.
export const REMOVES = '[data-plan-remove], [data-visit-remove], [data-good-remove], .tl-today-remove, .tl-supporting-remove, .tl-history-remove, .app-log-remove, .app-hope-remove, .app-circle-remove, .app-place-remove, .app-person-remove, .ci-delete-entry, .ci-remove-item';

let tapped = null;
let touching = false;
// `only`: hold back a repeat on that part alone. Without it, on anything that isn't NEVER_HELD.
export function noteTap(event, only) {
  if (!event || !event.detail || !touching) return;
  const now = Date.now();
  tapped = { x: event.clientX, y: event.clientY, first: now, last: now, only };
}
function letRepeatsGo(event) {
  if (tapped) {
    const now = Date.now();
    const near = Math.hypot(event.clientX - tapped.x, event.clientY - tapped.y) <= CONFIG.checkIn.repeatTapPoints;
    if (!event.detail || !touching || !near || now - tapped.last > CONFIG.checkIn.repeatTapMs || now - tapped.first > CONFIG.checkIn.repeatTapMaxMs) tapped = null;
    else if (!event.target.closest(NEVER_HELD) && (!tapped.only || event.target.closest(tapped.only))) {
      tapped.last = now;
      event.preventDefault();
      event.stopPropagation();
      return;
    }
  }
  if (event.target.closest(REMOVES)) noteTap(event, REMOVES);
}
document.addEventListener('pointerdown', (event) => { touching = event.pointerType === 'touch'; }, true);
document.addEventListener('click', letRepeatsGo, true);
