// Onboarding: a few swipeable pages, shown once. Every page but the first can be skipped, except
// the date of birth, which the project's rules require; skipped steps wait in Settings, under Finish setting up.
// The safety frame stays on screen on every page.
import { CONFIG } from '../core/config.js';
import { spreadTimes } from '../logic/spread.js';
import { profileFor } from '../logic/style-profile.js';
import { t, clockText } from './words.js';
import { state, save, applyStyle, todayKey, reducedMotion } from './state.js';
import { stepper, choiceGroup, el, toTop } from './components.js';
import { haptic } from './haptics.js';
import { locationPermission, requestLocationPermission, requestNotificationPermission } from './device.js';
import { saveHomeSpot } from './home-spot.js';
import { syncReminders } from './reminders.js';
import { keepDoor, chosenDoor } from './door.js';
import { $, $$ } from '../core/dom.js';

const ALL = ['welcome', 'age', 'name', 'helper', 'count', 'times', 'style', 'location', 'notifications', 'done'];
// Under 13 (the founders, November 9, 2026: the app isn't offered to under-13s until a lawyer has advised). Never in
// the setup pages: it replaces them, at the age check and at every later launch.
const STOP = 'under13';
let stopped = false;
let pages = ALL;
let index = 0;
let ageOnly = false;
let shellRef = null;
let ctx = null;
let pickedCount = CONFIG.checkIn.perDayDefault;
let pickedStyle = null;
let pickedDoor = null;
let doorGroup = null;
let previewTimer = null;

// The pages for this person: the date of birth only if no age group is kept yet (or the one kept is under 13, while
// a wrong date is being put right), and the one question
// for helpers ("check-ins for yourself too?") only after "I want to learn or help someone".
const pagesFor = (door) => ALL.filter((name) => (name !== 'age' || !ctx.getGroup() || heldBack()) && (name !== 'helper' || door === 'learn'));

const screen = () => $('#tl-onboarding');
const pageEl = (name) => $('.tl-ob-page[data-ob="' + name + '"]', screen());
const current = () => pages[index];

// The times a count, a wake time, and a bedtime give, as small chips. Used here and in Settings.
export function renderTimes(list, times) {
  list.textContent = '';
  times.forEach((time) => list.appendChild(el('li', 'tl-badge', clockText(time))));
}
function refreshPreviews() {
  const times = spreadTimes(pickedCount, $('#tl-ob-wake').value, $('#tl-ob-sleep').value);
  $$('[data-tl-times]', screen()).forEach((list) => renderTimes(list, times));
}

function show(i, focus) {
  // Which way the person is going, for the motion: forward rises from below, back settles from above.
  const before = index;
  index = Math.max(0, Math.min(pages.length - 1, i));
  screen().setAttribute('data-ob-dir', index < before ? 'back' : 'forward');
  const name = current();
  $$('.tl-ob-page', screen()).forEach((page) => { page.hidden = page.getAttribute('data-ob') !== name; });
  const fixed = name === 'welcome' || name === 'done' || name === 'age' || name === 'helper' || name === STOP;
  $('#tl-ob-back').hidden = index === 0 || ageOnly || stopped;
  $('#tl-ob-skip').hidden = fixed;
  // After the door and the date of birth, the rest of setup can wait: one tap goes to Home, and what
  // was skipped waits in Settings, under "Finish setting up".
  $('#tl-ob-later').hidden = fixed || ageOnly;
  $('#tl-ob-later-note').hidden = fixed || ageOnly;
  // They stay on screen from page to page, so their arrival is played again with each new page.
  [$('#tl-ob-later').parentElement, $('#tl-ob-later-note')].forEach((part) => { part.style.animation = 'none'; void part.offsetWidth; part.style.animation = ''; });
  const dots = $('#tl-ob-dots');
  dots.textContent = '';
  dots.hidden = ageOnly || stopped;
  // The helpers' one question isn't a step of its own: it shares the step before it, so the total said on the first
  // page is still true after "I want to learn or help someone" is chosen.
  const steps = pages.filter((page) => page !== 'helper');
  const at = steps.indexOf(name === 'helper' ? pages[index - 1] : name);
  steps.forEach((page, n) => dots.appendChild(el('li', n === at ? 'is-on' : (n < at ? 'is-done' : ''))));
  $('#tl-ob-step').textContent = ageOnly || stopped ? '' : t('ob.step', { step: at + 1, total: steps.length });
  if (name === 'location') refreshLocation();
  if (focus !== false) {
    toTop();
    const heading = $('h2, h3', pageEl(name));
    if (heading) { heading.setAttribute('tabindex', '-1'); heading.focus({ preventScroll: true }); }
  }
}

// Leaving a page forward keeps what was chosen on it.
async function keep(name) {
  // The door is optional: "Let's go" with nothing chosen keeps nothing, and Settings can change it.
  if (name === 'welcome' && pickedDoor) await keepDoor(pickedDoor);
  if (name === 'welcome') pages = pagesFor(pickedDoor);
  if (name === 'name') await save('profile', { name: $('#tl-ob-name').value.trim() });
  // Times the person set by hand (or that came over from the older app) are kept unless this page
  // changes what they depend on.
  const s = state.settings;
  if (name === 'count') await save('settings', { checkInsPerDay: pickedCount, countChosen: true, customTimes: pickedCount === s.checkInsPerDay ? s.customTimes || null : null });
  if (name === 'times') {
    const wakeTime = $('#tl-ob-wake').value || CONFIG.checkIn.wakeDefault;
    const sleepTime = $('#tl-ob-sleep').value || CONFIG.checkIn.sleepDefault;
    await save('settings', { wakeTime, sleepTime, customTimes: wakeTime === s.wakeTime && sleepTime === s.sleepTime ? s.customTimes || null : null });
  }
  if (name === 'style' && pickedStyle) await save('settings', { checkInStyle: pickedStyle, styleChosen: true });
}
async function next(keepIt) {
  if (current() === 'age' || stopped) return; // the date of birth has its own buttons, and can't be skipped
  if (keepIt) await keep(current());
  haptic('select');
  show(index + 1);
}
function back() {
  if (index === 0 || ageOnly || stopped) return;
  haptic('select');
  show(index - 1);
}

async function refreshLocation() {
  const permission = await locationPermission();
  $('#tl-ob-location').hidden = permission === 'granted';
  $('#tl-ob-home').hidden = permission !== 'granted' || Boolean(state.home);
  const note = $('#tl-ob-location-note');
  if (state.home) note.textContent = t('ob.homeSaved');
  else if (permission === 'granted') note.textContent = t('ob.locationGranted');
  else if (permission === 'denied') note.textContent = t('ob.locationDenied');
  else note.textContent = '';
}

function previewStyle(value) {
  const box = $('#tl-ob-style-preview');
  const p = profileFor(value);
  clearTimeout(previewTimer);
  box.style.setProperty('--tl-speed', String(p.speed));
  $('p', box).textContent = t('checkin.prompt', null, value);
  box.classList.remove('is-playing');
  void box.offsetWidth;
  box.classList.add('is-playing');
  previewTimer = setTimeout(() => box.classList.remove('is-playing'), CONFIG.onboarding.stylePreviewMs);
}

async function finish() {
  // However the last page was reached: while the date of birth says under 13, setup ends on the stop page.
  if (heldBack()) { holdBack(); return; }
  // The day setup was finished: the welcome back on Home waits until the person has had a day here.
  await save('onboarding', { completed: true, firstDay: state.onboarding.firstDay || todayKey() });
  haptic('success');
  shellRef.setFull(false);
  shellRef.go('home');
  shellRef.go('home');
  if (ctx.onFinished) ctx.onFinished();
}

// True while the person's age group is under 13: the app shows only the stop page (and the crisis strip above it).
export const heldBack = () => Boolean(ctx && ctx.getGroup && ctx.getGroup() === 'child');
// The stop page, full screen, with no way past it but "My date of birth is wrong". Crisis help stays above it.
export function holdBack() {
  ageOnly = false;
  stopped = true;
  pages = [STOP];
  index = 0;
  shellRef.setFull(true);
  if (screen().hidden) shellRef.push('onboarding');
  show(0);
}

// What each door says at once, before setup asks anything: where help is, or what to do for someone in danger.
function showDoorHelp(door) {
  $('#tl-ob-door-now').hidden = door !== 'now';
  $('#tl-ob-door-learn').hidden = door !== 'learn';
}

export function startOnboarding() {
  if (heldBack()) { holdBack(); return; }
  stopped = false;
  ageOnly = false;
  pickedDoor = chosenDoor();
  pages = pagesFor(pickedDoor);
  pickedCount = state.settings.checkInsPerDay;
  pickedStyle = null;
  if (doorGroup) doorGroup.set(pickedDoor || '');
  showDoorHelp(pickedDoor);
  $('#tl-ob-name').value = state.profile.name || '';
  $('#tl-ob-wake').value = state.settings.wakeTime;
  $('#tl-ob-sleep').value = state.settings.sleepTime;
  countStepper.set(pickedCount);
  refreshPreviews();
  shellRef.setFull(true);
  shellRef.push('onboarding');
  show(0, false);
}
// "Enter my date of birth again", from Settings: the age page alone, then back to Settings.
function startAgeOnly() {
  ageOnly = true;
  pages = ['age'];
  shellRef.setFull(true);
  shellRef.push('onboarding');
  show(0);
}

// Leaving that page without answering (Quick exit, or the phone opening the app somewhere else)
// puts everything back: the tab bar returns, and the age group already saved stays.
export function leaveAgeOnly() {
  if (!ageOnly) return;
  ageOnly = false;
  shellRef.setFull(false);
  document.dispatchEvent(new Event('tidelight-age-left'));
}

let countStepper = null;
export function initOnboarding(shell, context) {
  shellRef = shell;
  ctx = context;
  const box = screen();
  if (!box) return;
  const age = $('#app-age');
  if (age) $('#tl-ob-age-slot').appendChild(age);

  countStepper = stepper($('#tl-ob-count'), {
    min: CONFIG.checkIn.perDayMin, max: CONFIG.checkIn.perDayMax, value: pickedCount,
    onChange: (value) => { pickedCount = value; refreshPreviews(); },
  });
  ['#tl-ob-wake', '#tl-ob-sleep'].forEach((sel) => $(sel).addEventListener('change', refreshPreviews));
  choiceGroup($('#tl-ob-style'), { onChange: (value) => { pickedStyle = value; previewStyle(value); } });
  // The door. Choosing "struggling right now" says at once where help is, with a way to it; it never
  // stands between the person and the crisis strip, which stays on screen above this page.
  doorGroup = choiceGroup($('#tl-ob-door'), { onChange: (value) => {
    pickedDoor = value;
    showDoorHelp(value);
    const go = $('.tl-ob-page[data-ob="welcome"] [data-ob-next]');
    if (go) go.scrollIntoView({ block: 'nearest', behavior: reducedMotion() ? 'instant' : 'smooth' });
  } });

  box.addEventListener('click', (event) => { if (event.target.closest('[data-ob-next]')) next(true); });
  $('#tl-ob-skip').addEventListener('click', () => next(false));
  $('#tl-ob-back').addEventListener('click', back);
  $('#tl-ob-start').addEventListener('click', finish);
  $('#tl-ob-later').addEventListener('click', () => { haptic('select'); finish(); });
  // "My date of birth is wrong": back to the date of birth, then on through setup as usual.
  $('#tl-ob-under13-redo').addEventListener('click', () => {
    haptic('select');
    stopped = false;
    pages = ALL.filter((name) => name !== 'helper' || pickedDoor === 'learn');
    const redo = $('.app-age-redo');
    if (redo) redo.click();
    show(pages.indexOf('age'));
  });
  // "Not now" on the helpers' question: straight to Home. What was skipped waits under Finish setting up.
  $('#tl-ob-helper-no').addEventListener('click', () => { haptic('select'); finish(); });

  // The date of birth: confirming it moves on. Asked again from Settings, it returns there.
  document.addEventListener('click', (event) => {
    if (event.target.closest('.app-age-yes')) {
      // app.js has already taken the group from this tap: under 13, the stop page, wherever the age was asked.
      if (heldBack()) { holdBack(); return; }
      stopped = false;
      if (ageOnly) { ageOnly = false; shell.setFull(false); shell.back(); } else if (current() === 'age' && !screen().hidden) show(index + 1);
    }
    if (event.target.closest('.app-age-change')) startAgeOnly();
  });

  $('#tl-ob-location').addEventListener('click', async () => {
    const permission = await requestLocationPermission();
    if (permission === 'unavailable') $('#tl-ob-location-note').textContent = t('ob.locationUnavailable');
    else await refreshLocation();
    // The Allow button may have gone: keep the person's place on the line that says what happened.
    if ($('#tl-ob-location').hidden) { const where = $('#tl-ob-home').hidden ? $('#tl-ob-location-note') : $('#tl-ob-home'); if (where === $('#tl-ob-location-note')) where.setAttribute('tabindex', '-1'); where.focus({ preventScroll: true }); }
    if (ctx.onPermission) ctx.onPermission();
  });
  $('#tl-ob-home').addEventListener('click', async () => {
    const found = await saveHomeSpot();
    if (found === 'none') $('#tl-ob-location-note').textContent = t('ob.homeFailed');
    if (found === 'saved') { haptic('success'); await refreshLocation(); }
  });
  $('#tl-ob-notify').addEventListener('click', async () => {
    const permission = await requestNotificationPermission();
    const note = $('#tl-ob-notify-note');
    if (permission === 'granted') {
      await save('settings', { remindersOn: true });
      await syncReminders(ctx.checkInsToday());
      note.textContent = t('ob.notifyGranted');
      $('#tl-ob-notify').hidden = true;
      note.setAttribute('tabindex', '-1');
      note.focus({ preventScroll: true });
      haptic('success');
    } else {
      note.textContent = t(permission === 'denied' ? 'ob.notifyDenied' : 'ob.notifyUnavailable');
    }
    if (ctx.onPermission) ctx.onPermission();
  });

  // Swipe: right goes back, left goes on (never past the date of birth).
  let startX = 0;
  let startY = 0;
  box.addEventListener('touchstart', (event) => { startX = event.touches[0].clientX; startY = event.touches[0].clientY; }, { passive: true });
  box.addEventListener('touchend', (event) => {
    if (event.target.closest('input, textarea, select')) return;
    const dx = event.changedTouches[0].clientX - startX;
    const dy = event.changedTouches[0].clientY - startY;
    if (Math.abs(dx) < 60 || Math.abs(dy) > 50) return;
    if (dx > 0) back(); else if (current() !== 'done') next(true);
  }, { passive: true });

  applyStyle();
}
