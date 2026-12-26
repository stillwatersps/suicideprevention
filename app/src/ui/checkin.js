// The quick check-in: (Calm only) one breath, a mood, optional tags and a note, done. A very low
// mood shows crisis support options right away instead of the usual ending. Nothing typed here is read, scored, or sent anywhere.
import { CONFIG } from '../core/config.js';
import { t } from './words.js';
import { style, profile, isQuiet, reducedMotion } from './state.js';
import { devLog } from '../core/dev.js';
import { choiceGroup, toTop } from './components.js';
import { haptic } from './haptics.js';
import { isLowMood, isHeavyFeeling, endsGently } from '../logic/safety.js';

const $ = (sel, scope) => (scope || document).querySelector(sel);
const $$ = (sel, scope) => Array.from((scope || document).querySelectorAll(sel));
let timers = [];
let faces = null;
let tags = null;
let shellRef = null;
let onSupport = false; // the support step is showing, after a very low mood or from the gentle ending
let fromGentle = false; // it was opened from the gentle ending, after the check-in was finished
let ctx = null;
// True while the check-in is for yesterday, opened from the welcome back on Home. It is kept on
// yesterday's date and counts toward nothing; support after a very low mood is the same.
let forYesterday = false;
export function checkInForYesterday() { forYesterday = true; }

// The horizon at the end of an ordinary check-in: the full dawn. It is hidden until then, because the strip above the
// question was an empty gray bar on a phone (a live walk, December 22, 2026). It is not a score.
let light = 0;
function arrive(level) {
  const bar = $('#tl-flow-horizon');
  if (!bar) return;
  light = Math.max(light, level);
  bar.style.setProperty('--h-light', String(0.2 + 0.7 * light));
  bar.style.setProperty('--h-width', (18 + 52 * light).toFixed(0) + '%');
}

function step(name) {
  $$('.tl-flow-step', $('#tl-flow')).forEach((part) => { part.hidden = part.getAttribute('data-flow') !== name; });
  // Only a finished, ordinary check-in shows it. On the support step there is no light and no decoration.
  $('#tl-flow-horizon').hidden = name !== 'done';
}
function clearTimers() { timers.forEach(clearTimeout); timers = []; }
function later(fn, ms) { timers.push(setTimeout(fn, ms)); }

function start() {
  clearTimers();
  // Back from a screen opened from the support step (the safety plan, what happens at 988) returns
  // to the support step as it was. It never starts a new check-in in its place.
  // Neither does coming back to the Check-in tab from another tab, after a very low mood (a founder's choice, December 25,
  // 2026). Starting a check-in, from anywhere, still starts a new one.
  if (onSupport && shellRef && (shellRef.isBack() || shellRef.isReturn())) { step('support'); return; }
  onSupport = false;
  fromGentle = false;
  light = 0;
  $('#tl-flow-horizon').classList.remove('tl-horizon-complete');
  arrive(0.1);
  faces.set([]);
  tags.set([]);
  $('#tl-flow-note').value = '';
  $('#tl-flow-more').hidden = true;
  $('#tl-flow-prompt').textContent = forYesterday ? t('checkin.promptYesterday') : t('checkin.prompt', null, style());
  $('#tl-flow-for').hidden = !forYesterday;
  if (profile().breathBeforeCheckIn) {
    $('#tl-flow-breath-word').textContent = t('checkin.breath', null, style());
    step('breath');
    later(() => { step('mood'); arrive(0.3); }, CONFIG.checkIn.breathSeconds * 1000);
  } else {
    step('mood');
    arrive(0.3);
  }
}

// The rule itself lives in logic/safety.js; this keeps the older import path working.
export { isLowMood };

function openSupport() {
  onSupport = true;
  step('support');
  toTop(); // at once: support is never left part-way down the page
  $('#tl-flow-support').focus({ preventScroll: true });
}

// "See some support", on the gentle ending. The finished check-in was taken out of the tab's stack, so it goes back in
// while support is open: Back from Grounding, or anything else opened here, must return to support and its 988 buttons.
function openGentleSupport() {
  fromGentle = true;
  shellRef.remember('flow');
  openSupport();
}

async function finish() {
  const mood = Number(faces.get());
  if (!mood) return;
  const labels = tags.get().map((id) => t('tag.' + id));
  // If the phone can't save it, the app says so elsewhere (save-note.js). Support must still come.
  const yesterday = forYesterday;
  forYesterday = false;
  try { await ctx.addQuickCheckIn({ mood, moodLabel: t('mood.' + mood), tagIds: tags.get(), tags: labels, note: $('#tl-flow-note').value.trim().slice(0, CONFIG.checkIn.noteMaxLength), yesterday }); } catch (e) { devLog('check-in not saved', e); }
  // Support comes first: no celebration, no streak, and the screen stays until the person leaves it.
  if (isLowMood(mood)) { openSupport(); return; }
  // An ordinary check-in ends on the full dawn, one warm line, and a choice of two. Nothing is
  // scored and nothing bursts. (After a very low mood this is never reached: support came first.)
  // On a day that already had a very low check-in (a "quiet" day) there is no dawn and no buzz
  // either: the calm thanks line, whatever style the person chose, the same two choices, and nothing else.
  // Sad, Lonely, or Numb with a higher mood ends the same quiet way, with one small way to support.
  const gentle = endsGently({ kind: 'quick', mood, tagIds: tags.get() });
  const quiet = isQuiet() || gentle;
  if (!quiet) haptic('success');
  $('#tl-flow-thanks').textContent = t('checkin.done', null, quiet ? 'calm' : style());
  if (!quiet) { arrive(1); $('#tl-flow-horizon').classList.add('tl-horizon-complete'); }
  $('#tl-flow-gentle').hidden = !gentle;
  step('done');
  $('#tl-flow-horizon').hidden = quiet;
  toTop();
  // The check-in is finished: the Check-in tab opens on its own first screen next time, not on a new check-in.
  if (shellRef) shellRef.forget('flow');
}

// The first mood tapped opens the rest: words, a note, and Done. On a phone that is below the screen, so it is brought
// into view, as far as it can be with the mood just chosen still showing. On a very small screen that isn't possible,
// so there at least the first row of words shows. Changing the mood later moves nothing.
function showMore() {
  const more = $('#tl-flow-more');
  if (!more.hidden) return;
  more.hidden = false;
  const chosen = $('#tl-flow-faces [aria-pressed="true"]');
  const bar = $('#tl-tabbar');
  const floor = bar && bar.getClientRects().length ? bar.getBoundingClientRect().top : window.innerHeight;
  const covers = ['.crisis-bar', '.site-header'].map((sel) => $(sel)).filter((el) => el && /sticky|fixed/.test(getComputedStyle(el).position)).map((el) => el.getBoundingClientRect().bottom);
  const room = chosen ? chosen.getBoundingClientRect().top - Math.max(0, ...covers) - 12 : 0;
  const row = $('.tl-chip', more).getBoundingClientRect().bottom - floor + 12;
  const by = Math.min(more.getBoundingClientRect().bottom - floor + 12, Math.max(room, row));
  if (by > 0) window.scrollBy({ top: by, behavior: reducedMotion() ? 'instant' : 'smooth' });
}

export function initCheckin(shell, context) {
  shellRef = shell;
  ctx = context;
  const flow = $('#tl-flow');
  if (!flow) return;
  faces = choiceGroup($('#tl-flow-faces'), { onChange: () => { showMore(); arrive(0.6); } });
  tags = choiceGroup($('#tl-flow-tags'), { multiple: true, onChange: () => arrive(0.75) });
  $('#tl-flow-skip').addEventListener('click', () => { clearTimers(); step('mood'); arrive(0.3); });
  $('#tl-flow-breathe').addEventListener('click', () => ctx.startReset());
  $('#tl-flow-done').addEventListener('click', finish);
  $('#tl-flow-gentle-open').addEventListener('click', openGentleSupport);
  shell.onShow('flow', start);
  shell.onHide('flow', clearTimers);
  // Leaving without finishing: the next check-in is for today again.
  shell.onHide('flow', () => { if (!onSupport) { forYesterday = false; $('#tl-flow-for').hidden = true; } });

  // Leaving support for another tab, when it was opened from the gentle ending: the Check-in tab opens on its own first
  // screen next time, as after any finished check-in.
  shell.onHide('flow', () => { if (fromGentle && shell.current().tab !== 'checkin') shell.forget('flow'); });

  // The five-question Daily check-in: a heavy feeling shows support at the top of its results.
  const support = $('#tl-result-support');
  window.addEventListener('tidelight-checkin', (event) => {
    const detail = event.detail || {};
    if (detail.kind !== 'daily' || !support) return;
    const heavy = isHeavyFeeling(detail.feeling);
    support.classList.toggle('ci-off', !heavy);
    if (heavy) { support.scrollIntoView({ block: 'start' }); support.focus({ preventScroll: true }); }
  });
  document.addEventListener('click', (event) => {
    if (support && event.target.closest('.ci-restart, [data-ci-start], .ci-erase-yes')) support.classList.add('ci-off');
  });
}

// Today's check-ins, on the Check-in tab.
// Each line can be removed by itself; `remove(t)` takes that one check-in's words off the phone.
export function renderToday(lines, remove) {
  const list = $('#tl-today-list');
  if (!list) return;
  list.textContent = '';
  lines.forEach((entry) => {
    const item = document.createElement('li');
    item.className = 'tl-sub tl-today-item';
    const text = document.createElement('span');
    text.textContent = entry.line;
    item.appendChild(text);
    if (remove) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'tl-btn tl-btn-quiet tl-today-remove';
      button.textContent = t('today.remove');
      button.addEventListener('click', async () => {
        await remove(entry.t);
        $('#tl-today-removed').hidden = false;
        $('#tl-today-list-title').focus({ preventScroll: true });
      });
      item.appendChild(button);
    }
    list.appendChild(item);
  });
  $('#tl-today-empty').hidden = lines.length > 0;
}

