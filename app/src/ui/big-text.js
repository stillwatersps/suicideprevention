// Large text on a narrow screen. On iPhone the app follows the phone's text size, and at the larger sizes a
// row made for two things side by side has no room for either: a title beside "Draft for review" was squeezed
// until each letter had a line of its own. Where fewer than this many text-heights fit across the screen, the
// page gets the class `tl-big`: things that stood side by side go under each other, and the empty space round
// the words stops growing (tokens.css and the end of redesign-identity.css). The words keep their size.
// The same on a phone on its side with very large text, where so few lines fit that the space was the problem.
const FEWEST = 18;
const FEWEST_DOWN = 10;

export function markBigText(root = document.documentElement) {
  const size = parseFloat(getComputedStyle(root).fontSize) || 16;
  root.classList.toggle('tl-big', window.innerWidth / size < FEWEST || window.innerHeight / size < FEWEST_DOWN);
}

// "Larger text" in the app is one fixed size (19 points, app.css). On a phone already set larger than that it made
// the words smaller, for the people most likely to need them large: it is on by default at 65 and over. Then the
// page gets the class `tl-phone-text`, and the phone's own size is used. Only an iPhone or iPad can say what its
// size is; anywhere else nothing changes.
const APP_LARGER = 19;
export function phoneTextWins(points) { return Number.isFinite(points) && points > APP_LARGER; }

export function watchPhoneText(root = document.documentElement) {
  const probe = document.createElement('span');
  probe.setAttribute('aria-hidden', 'true');
  probe.style.font = '-apple-system-body';
  if (!probe.style.font) return;
  Object.assign(probe.style, { position: 'absolute', top: '0', left: '0', width: '1em', height: '1em', visibility: 'hidden', pointerEvents: 'none' });
  document.body.appendChild(probe);
  const mark = () => root.classList.toggle('tl-phone-text', phoneTextWins(parseFloat(getComputedStyle(probe).fontSize)));
  mark();
  if (window.ResizeObserver) new ResizeObserver(mark).observe(probe); // the size can change while the app is open
}
