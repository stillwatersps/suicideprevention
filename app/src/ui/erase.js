// Delete everything, on screen. The website's page says "deleted" as soon as it has emptied itself, which is all
// there is to empty there. In the app something is saved too, so that line is held back until the phone has
// confirmed it (src/core/erase.js); until then the page says it is still working, or that it isn't finished.
import { erasing, resumed, reportsItself } from '../core/device-storage.js';
import { CONFIG } from '../core/config.js';

// `putAway` empties what the older screens hold in memory. The rest of the app listens for `tidelight-erased`.
export function initErase(putAway) {
  const box = document.querySelector('.ci-erase');
  if (!box) return;
  const $ = (sel) => box.querySelector(sel);
  const done = $('.ci-erase-done');
  const lines = { wait: $('.app-erase-wait'), left: $('.app-erase-left') };
  const again = $('.app-erase-again');
  const words = done.textContent;
  let run = 0; // only the newest deletion says how it went
  let timer = null;
  let asked = false; // the person is waiting for this answer, here

  // The answer is no use below the tab bar or under the crisis strip, where large text can put it.
  function bringIntoSight(line) {
    if (!asked || !line.getClientRects().length) return;
    asked = false;
    const strip = document.querySelector('.crisis-bar');
    const bar = document.getElementById('tl-tabbar');
    const { top, bottom } = line.getBoundingClientRect();
    const lowest = bar && bar.getClientRects().length ? bar.getBoundingClientRect().top : window.innerHeight;
    if (top < (strip ? strip.getBoundingClientRect().bottom : 0) || bottom > lowest) line.scrollIntoView({ block: 'start', behavior: 'instant' });
  }
  function say(state) {
    Object.keys(lines).forEach((name) => lines[name].classList.toggle('ci-off', name !== state));
    again.parentElement.classList.toggle('ci-off', state !== 'left');
    if (state !== 'done') return;
    // Put in as new words, so a screen reader speaks them now and not before.
    done.textContent = '';
    done.classList.remove('app-erase-held', 'ci-off');
    requestAnimationFrame(() => { done.textContent = words; });
  }
  async function work(mine, tries) {
    clearTimeout(timer);
    let answered = false;
    // A quick phone answers before there is anything to say.
    const soon = setTimeout(() => { if (mine === run && !answered) say('wait'); }, CONFIG.erase.sayMs);
    const slow = setTimeout(() => { if (mine !== run || answered) return; reportsItself(false); say('left'); bringIntoSight(lines.left); }, CONFIG.erase.slowMs);
    const gone = await erasing.settle().catch(() => false);
    answered = true;
    clearTimeout(soon);
    clearTimeout(slow);
    if (mine !== run) return;
    reportsItself(false);
    say(gone ? 'done' : 'left');
    if (tries === 0) bringIntoSight(gone ? done : lines.left);
    const waits = CONFIG.erase.retryMs;
    if (!gone) timer = setTimeout(() => work(mine, tries + 1), waits[Math.min(tries, waits.length - 1)]);
  }
  const retry = () => { run += 1; work(run, 0); };

  // Before the page's own answer to the tap, so its line is never on screen or spoken too early.
  document.addEventListener('click', (event) => { if (event.target.closest('.ci-erase-yes')) done.classList.add('app-erase-held'); }, true);
  document.addEventListener('click', (event) => {
    if (!event.target.closest('.ci-erase-yes')) return;
    say('');
    asked = true;
    reportsItself(true);
    erasing.begin();
    putAway();
    window.dispatchEvent(new CustomEvent('tidelight-erased'));
    retry();
  });
  again.addEventListener('click', () => {
    say('wait');
    asked = true;
    document.getElementById('ci-erase-title').focus({ preventScroll: true }); // the button is going away
    retry();
  });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && erasing.left().length) retry(); });

  // Closed before it was finished: it goes on by itself, and says how it went in the same place.
  resumed.then((list) => { if (list.length && !run) retry(); });
}
