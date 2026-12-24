// The quick check-in: (Calm only) one breath, a mood, optional tags and a note, done. A very low
// mood shows crisis support options right away instead of the usual ending. Nothing typed here is read, scored, or sent anywhere.
import { noteTap } from './repeat-tap.js';
import { CONFIG } from '../core/config.js';
import { t } from './words.js';
import { style, profile, isQuiet } from './state.js';
import { devLog } from '../core/dev.js';
import { choiceGroup, toTop } from './components.js';
import { haptic } from './haptics.js';
import { wordsGone } from './forget-typing.js';
import { isLowMood, isHeavyFeeling } from '../logic/safety.js';
import { $, $$ } from '../core/dom.js';

let timers = [];
let faces = null;
let tags = null;
let shellRef = null;
let onSupport = false; // the support step is showing, after a very low mood
let ctx = null;
// True while the check-in is for yesterday, opened from the welcome back on Home. It is kept on
// yesterday's date and counts toward nothing; support after a very low mood is the same.
let forYesterday = false;
// True once Done has been tapped in this check-in: one check-in is kept, however often it is tapped
// and however long the phone takes to save it. The next check-in starts with it false.
let submitted = false;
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
  const parts = $$('.tl-flow-step', $('#tl-flow'));
  const before = parts.find((part) => part.getClientRects().length);
  parts.forEach((part) => { part.hidden = part.getAttribute('data-flow') !== name; });
  // The button that was used goes with its step, so the next step takes focus: a screen reader goes on from there
  // instead of starting again at the top of the page. (Support takes it itself, in finish().)
  const now = parts.find((part) => !part.hidden);
  if (before && now && before !== now && name !== 'support') { now.tabIndex = -1; now.focus({ preventScroll: true }); }
  // Only a finished, ordinary check-in shows it. On the support step there is no light and no decoration.
  $('#tl-flow-horizon').hidden = name !== 'done';
}
function clearTimers() { timers.forEach(clearTimeout); timers = []; }
function later(fn, ms) { timers.push(setTimeout(fn, ms)); }

// Done appears as soon as a mood is picked, and stays at the bottom of the screen, above the tab bar,
// while the optional words and note can still be scrolled to under it. Where the text is so large that
// it would cover most of the screen, it keeps its place in the page and is brought into view instead.
function fitDone(bring) {
  const box = $('#tl-flow-finish');
  const root = document.documentElement;
  const on = !box.hidden && Boolean(box.getClientRects().length);
  let stays = false;
  if (on) {
    const strip = $('.crisis-bar');
    const bar = $('#tl-tabbar');
    const note = $('#tl-save-note');
    const over = note && !note.hidden && !note.classList.contains('tl-save-note-inline') ? note.offsetHeight : 0;
    const bottom = window.innerHeight - (bar ? bar.offsetHeight : 0) - over;
    const room = bottom - (strip ? strip.getBoundingClientRect().bottom : 0);
    stays = box.offsetHeight <= room * CONFIG.checkIn.doneRoomShare;
    box.classList.toggle('is-staying', stays);
    const by = (points) => window.scrollBy({ top: points, behavior: 'instant' });
    if (bring && !stays) by(box.getBoundingClientRect().bottom - bottom);
    // The mood just picked stays in sight above Done, so the person sees what they chose.
    const face = bring && stays ? $('#tl-flow-faces [aria-pressed="true"]') : null;
    const under = face ? face.getBoundingClientRect().bottom - (bottom - box.offsetHeight) : 0;
    if (under > 0) by(under);
  }
  // What is reached with the keyboard or a screen reader scrolls to above Done, not under it.
  root.classList.toggle('tl-done-staying', stays);
  root.style.setProperty('--tl-done', stays ? box.offsetHeight + 'px' : '0px');
}
function showDone(on) {
  $('#tl-flow-more').hidden = !on;
  $('#tl-flow-finish').hidden = !on;
  fitDone(on);
}

function start() {
  clearTimers();
  // Back from a screen opened from the support step (the safety plan, what happens at 988) returns
  // to the support step as it was. It never starts a new check-in in its place.
  if (onSupport && shellRef && shellRef.isBack()) { step('support'); return; }
  onSupport = false;
  submitted = false;
  light = 0;
  $('#tl-flow-horizon').classList.remove('tl-horizon-complete');
  arrive(0.1);
  faces.set([]);
  tags.set([]);
  if ($('#tl-flow-note').value) { $('#tl-flow-note').value = ''; wordsGone(); } // from a check-in that was left
  showDone(false);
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

// Hands the check-in over to be kept. Nothing on screen waits for it: if the phone is slow the person is
// already on the next step, and if it can't save, the app says so elsewhere (save-note.js).
async function keep(mood) {
  const yesterday = forYesterday;
  forYesterday = false;
  try {
    const picked = tags.get();
    const handed = ctx.addQuickCheckIn({ mood, moodLabel: t('mood.' + mood), tagIds: picked, tags: picked.map((id) => t('tag.' + id)), note: $('#tl-flow-note').value.trim().slice(0, CONFIG.checkIn.noteMaxLength), yesterday });
    $('#tl-flow-note').value = ''; // the check-in has it now; left here, it would outlast the check-in if that is removed
    await handed;
  } catch (e) { devLog('check-in not saved', e); }
}

function finish(event) {
  const mood = Number(faces.get());
  if (!mood || submitted) return;
  submitted = true;
  noteTap(event);
  if (isLowMood(mood)) {
    // Support comes first, before the check-in is even handed over to be saved: no celebration, no
    // streak, and the screen stays until the person leaves it.
    onSupport = true;
    step('support');
    const box = $('#tl-flow-support');
    toTop(); // at once: support is never left part-way down the page
    box.focus({ preventScroll: true });
    fitDone();
    keep(mood);
    return;
  }
  keep(mood);
  // An ordinary check-in ends on the full dawn, one warm line, and a choice of two. Nothing is
  // scored and nothing bursts. (After a very low mood this is never reached: support came first.)
  // On a day that already had a very low check-in (a "quiet" day) there is no dawn and no buzz
  // either: the same thanks line and the same two choices, and nothing else.
  const quiet = isQuiet();
  if (!quiet) haptic('success');
  $('#tl-flow-thanks').textContent = t('checkin.done', null, style());
  if (!quiet) { arrive(1); $('#tl-flow-horizon').classList.add('tl-horizon-complete'); }
  step('done');
  $('#tl-flow-horizon').hidden = quiet;
  toTop();
  fitDone();
  // The check-in is finished: the Check-in tab opens on its own first screen next time, not on a new check-in.
  if (shellRef) shellRef.forget('flow');
}

// The first mood tapped opens the rest: words, a note, and Done. Done takes its place first (showDone). The words and
// the note are below the screen on a phone, so they are then brought into view above Done, as far as they can be with
// the mood just chosen still showing: the person sees what they chose before anything else. On a very small screen
// that leaves the words below Done, to be scrolled to. Changing the mood later brings no words anywhere.
// It is put in place at once, never with a slow scroll: Done may be tapped a moment later, and support after a very
// low mood must not be left part-way down the page.
function showMore() {
  const more = $('#tl-flow-more');
  // A later change of mood was tapped where it is, so it is in sight already: Done is fitted again and nothing moves.
  if (!more.hidden) { fitDone(); return; }
  showDone(true);
  const chosen = $('#tl-flow-faces [aria-pressed="true"]');
  const bar = $('#tl-tabbar');
  const done = $('#tl-flow-finish');
  // While Done stays at the bottom of the screen, the words have to clear it, not only the tab bar.
  const floor = done.classList.contains('is-staying') ? done.getBoundingClientRect().top : bar && bar.getClientRects().length ? bar.getBoundingClientRect().top : window.innerHeight;
  const covers = ['.crisis-bar', '.site-header'].map((sel) => $(sel)).filter((el) => el && /sticky|fixed/.test(getComputedStyle(el).position)).map((el) => el.getBoundingClientRect().bottom);
  const room = chosen ? chosen.getBoundingClientRect().top - Math.max(0, ...covers) - 12 : 0;
  const by = Math.min(more.getBoundingClientRect().bottom - floor + 12, room);
  if (by > 0) window.scrollBy({ top: by, behavior: 'instant' });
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
  // The first mood tapped moves the page: Done comes in, and the words are brought up. A thumb that taps twice would
  // then land on Done, on a word, or on another mood, and a very low mood could turn into a different one. So a
  // repeat in the same spot is let go anywhere in the check-in, not only on Done.
  $('#tl-flow-faces').addEventListener('click', (event) => noteTap(event, '#tl-flow'));
  $('#tl-flow-done').addEventListener('click', finish);
  // The room changes when the phone is turned, the text size changes, or the line about saving comes or goes.
  const refit = () => fitDone();
  window.addEventListener('resize', refit);
  if (window.ResizeObserver) { const watch = new ResizeObserver(refit); ['#tl-flow-finish', '.crisis-bar', '#tl-tabbar', '#tl-save-note'].map((s) => $(s)).filter(Boolean).forEach((part) => watch.observe(part)); }
  shell.onHide('flow', () => setTimeout(refit, 0));
  shell.onShow('flow', start);
  shell.onHide('flow', clearTimers);
  // Leaving without finishing: the next check-in is for today again.
  shell.onHide('flow', () => { if (!onSupport) { forYesterday = false; $('#tl-flow-for').hidden = true; } });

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
    window.TidelightCheckIn.write(text, entry.line);
    item.appendChild(text);
    if (remove) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'tl-btn tl-btn-quiet tl-today-remove';
      button.textContent = t('today.remove');
      button.addEventListener('click', async () => {
        const removed = remove(entry.t); // the list is drawn again at once, without it
        $('#tl-today-list-title').focus({ preventScroll: true });
        if (await removed) $('#tl-today-removed').hidden = false;
      });
      item.appendChild(button);
    }
    list.appendChild(item);
  });
  $('#tl-today-empty').hidden = lines.length > 0;
}

