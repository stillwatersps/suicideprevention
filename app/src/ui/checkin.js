// The quick check-in: (Calm only) one breath, a mood, optional tags and a note, done. A very low
// mood shows crisis support options right away instead of the usual ending. Nothing typed here is read, scored, or sent anywhere.
import { CONFIG } from '../core/config.js';
import { t } from './words.js';
import { style, profile, isQuiet } from './state.js';
import { devLog } from '../core/dev.js';
import { choiceGroup, toTop } from './components.js';
import { haptic } from './haptics.js';
import { isLowMood, isHeavyFeeling } from '../logic/safety.js';

const $ = (sel, scope) => (scope || document).querySelector(sel);
const $$ = (sel, scope) => Array.from((scope || document).querySelectorAll(sel));
let timers = [];
let faces = null;
let tags = null;
let shellRef = null;
let onSupport = false; // the support step is showing, after a very low mood
let ctx = null;
// True while the check-in is for yesterday, opened from the welcome back on Home. It is kept on
// yesterday's date and counts toward nothing; support after a very low mood is the same.
let forYesterday = false;
export function checkInForYesterday() { forYesterday = true; }

// The horizon above the check-in: light arrives as the person goes. It only ever grows; skipping
// a step never dims it. It is not a score.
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
  // The horizon is for ordinary check-ins. On the support step there is no light and no decoration.
  $('#tl-flow-horizon').hidden = name === 'support';
}
function clearTimers() { timers.forEach(clearTimeout); timers = []; }
function later(fn, ms) { timers.push(setTimeout(fn, ms)); }

function start() {
  clearTimers();
  // Back from a screen opened from the support step (the safety plan, what happens at 988) returns
  // to the support step as it was. It never starts a new check-in in its place.
  if (onSupport && shellRef && shellRef.isBack()) { step('support'); return; }
  onSupport = false;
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

async function finish() {
  const mood = Number(faces.get());
  if (!mood) return;
  const labels = tags.get().map((id) => t('tag.' + id));
  // If the phone can't save it, the app says so elsewhere (save-note.js). Support must still come.
  const yesterday = forYesterday;
  forYesterday = false;
  try { await ctx.addQuickCheckIn({ mood, moodLabel: t('mood.' + mood), tagIds: tags.get(), tags: labels, note: $('#tl-flow-note').value.trim().slice(0, CONFIG.checkIn.noteMaxLength), yesterday }); } catch (e) { devLog('check-in not saved', e); }
  if (isLowMood(mood)) {
    // Support comes first: no celebration, no streak, and the screen stays until the person leaves it.
    onSupport = true;
    step('support');
    const box = $('#tl-flow-support');
    toTop(); // at once: support is never left part-way down the page
    box.focus({ preventScroll: true });
    return;
  }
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
  // The check-in is finished: the Check-in tab opens on its own first screen next time, not on a new check-in.
  if (shellRef) shellRef.forget('flow');
}

export function initCheckin(shell, context) {
  shellRef = shell;
  ctx = context;
  const flow = $('#tl-flow');
  if (!flow) return;
  faces = choiceGroup($('#tl-flow-faces'), { onChange: () => { $('#tl-flow-more').hidden = false; arrive(0.6); } });
  tags = choiceGroup($('#tl-flow-tags'), { multiple: true, onChange: () => arrive(0.75) });
  $('#tl-flow-skip').addEventListener('click', () => { clearTimers(); step('mood'); arrive(0.3); });
  $('#tl-flow-breathe').addEventListener('click', () => ctx.startReset());
  $('#tl-flow-done').addEventListener('click', finish);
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

