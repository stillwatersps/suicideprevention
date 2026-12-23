// An iPhone keeps a list of what was typed, for its own Undo and Redo (a shake, or three fingers). Emptying a field, or
// taking a saved thing away, doesn't touch that list, so Undo and Redo would put the words back on the screen, even after
// Delete everything. Once the app has taken words away, the phone is asked to forget the list. This is the one place that
// asks. For someone who is writing and has taken nothing away, Undo works as it always does.
// Desktop Chromium has no such list, so test/undo-test.mjs also looks in Safari's engine, on a Mac.
import { forgetTyping } from '../native.js';
import { REMOVES } from './repeat-tap.js';

// The buttons that take typed words away at once. One that only asks "are you sure?" isn't here: its Yes is.
// test/unit/forget-typing.test.mjs fails on a new Remove, Delete or Clear that is in neither list.
export const TAKES_AWAY = REMOVES + ', #tl-letter-remove-yes, #tl-supporting-stop-yes, #tl-visit-remove, #tl-follow-remove, #tl-reframe-clear, .app-circle-log-clear, [data-preset="delete-yes"], .ci-erase-yes, .ci-cancel-edit, .ci-skip, .app-share-cancel';

// Called by whatever takes words away without one of those buttons: the lock going up, a screen that keeps nothing
// being left or opened again, a letter saved with nothing in it.
export function wordsGone() { forgetTyping(); }

// After the app's own answer to the tap, which empties the field.
document.addEventListener('click', (event) => { if (event.target.closest(TAKES_AWAY)) wordsGone(); });
document.addEventListener('tidelight-back-from-exit', wordsGone); // Exit
