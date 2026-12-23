// What the redesign keeps on the phone, loaded once and held here: one source of truth for
// settings, the person's name, onboarding, the home spot, days, the streak, sessions, and presets.
// Everything is saved through the storage layer. Nothing here sends anything anywhere.
import { store } from '../core/device-storage.js';
import { KEYS } from '../core/storage.js';
import { defaultSettings } from '../core/migrations.js';
import { profileFor } from '../logic/style-profile.js';
import { dateKey, addDays } from '../logic/streaks.js';
import { isQuietDay } from '../logic/safety.js';
import { emptyPlan } from '../logic/plan.js';
import { emptyVisit } from '../logic/visit.js';
import { emptyOnce } from '../logic/once.js';
import { emptyToolkit } from '../logic/tools.js';
import { emptyCourse } from '../logic/course.js';
import { emptyLetter } from '../logic/letter.js';
import { emptyReach } from '../logic/reach.js';
import { emptyGood } from '../logic/good.js';
import { emptySupporting } from '../logic/supporting.js';
import { emptyTally } from '../logic/growth.js';
import { emptyYours } from '../logic/yours.js';
import { emptyHelped } from '../logic/helped.js';
import { readClean } from '../logic/clean.js';
import { devLog } from '../core/dev.js';

export const state = {
  settings: defaultSettings(),
  profile: { name: '' },
  onboarding: { completed: false, setupCelebrated: false },
  home: null, // { latitude, longitude, savedAt }
  days: {},
  streak: null,
  sessions: [],
  presets: [],
  plan: emptyPlan(), // the safety plan (src/logic/plan.js)
  visit: emptyVisit(), // for my next appointment (src/logic/visit.js)
  follow: emptyOnce(), // a reminder to check in on someone (src/logic/once.js)
  toolkit: emptyToolkit(), // tools pinned to Home (src/logic/tools.js)
  course: emptyCourse(), // a first week (src/logic/course.js)
  letter: emptyLetter(), // a letter to myself (src/logic/letter.js)
  reach: emptyReach(), // a message for a hard moment (src/logic/reach.js)
  good: emptyGood(), // three good things (src/logic/good.js)
  supporting: emptySupporting(), // people I support (src/logic/supporting.js)
  activity: emptyTally(), // how often, never what (src/logic/growth.js)
  yours: emptyYours(), // make Tidelight yours: choice ids only (src/logic/yours.js)
  helped: emptyHelped(), // is this helping: the person's own answers (src/logic/helped.js)
};

const DEFAULTS = {
  settings: () => defaultSettings(),
  profile: () => ({ name: '' }),
  onboarding: () => ({ completed: false, setupCelebrated: false }),
  home: () => null,
  days: () => ({}),
  streak: () => null,
  sessions: () => [],
  presets: () => [],
  plan: () => emptyPlan(),
  visit: () => emptyVisit(),
  follow: () => emptyOnce(),
  toolkit: () => emptyToolkit(),
  course: () => emptyCourse(),
  letter: () => emptyLetter(),
  reach: () => emptyReach(),
  good: () => emptyGood(),
  supporting: () => emptySupporting(),
  activity: () => emptyTally(),
  yours: () => emptyYours(),
  helped: () => emptyHelped(),
};
const listeners = [];

export function onChange(fn) { listeners.push(fn); }
function tell(what) { changes[what] = changesTo(what) + 1; listeners.forEach((fn) => fn(what)); }
// How many times something has changed or been cleared since the app opened: how a slow answer from the phone
// (the home spot) can tell that the person has since cleared it.
const changes = {};
export function changesTo(what) { return changes[what] || 0; }

export async function loadState() {
  // Whatever was stored comes back whole or empty, never broken (logic/clean.js): the plan and the letter are read in
  // a hard moment, and one damaged value anywhere here used to stop these screens from starting.
  for (const name of Object.keys(DEFAULTS)) state[name] = await readClean(store, name);
  applyStyle();
}
// Nothing on screen waits for the phone: what is loaded changes at once, and the write follows, in order
// (src/core/ordered.js). A screen that waited could still offer an entry just removed, and a second tap then
// removed the next one. A failed write has been reported by the storage layer, which tries it again.
function written(work) { work.catch((e) => devLog('not saved yet', e)); }
// save('settings', { checkInsPerDay: 4 }) lays the change over what's there; arrays and null replace.
export async function save(name, change) {
  const current = state[name];
  const plain = (v) => Boolean(v) && typeof v === 'object' && !Array.isArray(v);
  if (plain(current) && plain(change)) {
    Object.keys(change).forEach((key) => {
      current[key] = plain(current[key]) && plain(change[key]) ? Object.assign({}, current[key], change[key]) : change[key];
    });
  } else {
    state[name] = change;
  }
  written(store.set(KEYS[name], state[name]));
  if (name === 'settings') applyStyle();
  tell(name);
}
// Puts a whole new value in place (days, the streak, sessions, presets).
export async function replace(name, value) {
  state[name] = value;
  written(store.set(KEYS[name], value));
  tell(name);
}
export async function clear(name) {
  state[name] = DEFAULTS[name]();
  written(store.remove(KEYS[name]));
  tell(name);
}

// A day with a very low check-in is "quiet": nothing celebrates for the rest of it. The day is
// kept on the phone with the onboarding record, so closing and reopening the app doesn't forget.
export const todayKey = () => dateKey(new Date());
// After Delete everything the rest of the day is calm too (`calmDay`), so nothing gives away which it was.
export const isQuiet = () => isQuietDay(state.onboarding.quietDay, todayKey()) || isQuietDay(state.onboarding.calmDay, todayKey());
// Once that day is over its date says only that a hard day happened, and is of no more use: it goes.
export function forgetPastQuietDay() {
  for (const day of ['quietDay', 'calmDay']) {
    const kept = state.onboarding[day];
    // Kept only for today and, for someone who has just flown west, tomorrow: a date further off is a clock put right.
    if (kept && (typeof kept !== 'string' || kept < todayKey() || kept > addDays(todayKey(), 1))) save('onboarding', { [day]: null });
  }
}
export async function goQuiet() { if (!isQuiet()) await save('onboarding', { quietDay: todayKey() }); }

export const style = () => state.settings.checkInStyle;
export const profile = () => profileFor(state.settings.checkInStyle);
export function reducedMotion() {
  return Boolean(state.settings.reduceMotion) || (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
}

// The style and motion choices reach the stylesheet as classes and one speed number.
export function applyStyle() {
  const root = document.documentElement;
  const p = profile();
  root.classList.toggle('tl-style-calm', p.id === 'calm');
  root.classList.toggle('tl-style-straightforward', p.id === 'straightforward');
  root.classList.toggle('tl-reduce', Boolean(state.settings.reduceMotion));
  root.style.setProperty('--tl-speed', String(p.speed));
}
