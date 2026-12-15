// What the redesign keeps on the phone, loaded once and held here: one source of truth for
// settings, the person's name, onboarding, the home spot, days, the streak, sessions, and presets.
// Everything is saved through the storage layer. Nothing here sends anything anywhere.
import { store } from '../core/device-storage.js';
import { KEYS } from '../core/storage.js';
import { defaultSettings } from '../core/migrations.js';
import { profileFor } from '../logic/style-profile.js';
import { dateKey } from '../logic/streaks.js';
import { isQuietDay } from '../logic/safety.js';
import { emptyPlan, cleanPlan } from '../logic/plan.js';
import { emptyVisit, cleanVisit } from '../logic/visit.js';
import { emptyOnce, cleanOnce } from '../logic/once.js';
import { emptyToolkit, cleanToolkit } from '../logic/tools.js';
import { emptyCourse, cleanCourse } from '../logic/course.js';
import { emptyLetter, cleanLetter } from '../logic/letter.js';
import { emptyReach, cleanReach } from '../logic/reach.js';
import { emptyGood, cleanGood } from '../logic/good.js';
import { emptySupporting, cleanSupporting } from '../logic/supporting.js';
import { emptyTally, cleanTally } from '../logic/growth.js';
import { emptyYours, cleanYours } from '../logic/yours.js';
import { emptyHelped, cleanHelped } from '../logic/helped.js';
import { CONFIG } from '../core/config.js';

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
function tell(what) { listeners.forEach((fn) => fn(what)); }

export async function loadState() {
  for (const name of Object.keys(DEFAULTS)) state[name] = await store.get(KEYS[name], DEFAULTS[name]());
  // The plan is read in a hard moment: whatever was stored, it comes back whole or empty, never broken.
  state.plan = cleanPlan(state.plan, CONFIG.plan);
  state.visit = cleanVisit(state.visit, CONFIG.visit);
  state.follow = cleanOnce(state.follow, CONFIG.follow);
  state.toolkit = cleanToolkit(state.toolkit, CONFIG.toolkit);
  state.course = cleanCourse(state.course, CONFIG.course);
  state.letter = cleanLetter(state.letter, CONFIG.letter); // the same care: it is read in a hard moment too
  state.reach = cleanReach(state.reach, CONFIG.reach);
  state.good = cleanGood(state.good, CONFIG.good);
  state.supporting = cleanSupporting(state.supporting, CONFIG.supporting);
  state.yours = cleanYours(state.yours, CONFIG.yours);
  state.helped = cleanHelped(state.helped, CONFIG.helped, dateKey(new Date()));
  state.activity = cleanTally(state.activity, CONFIG.growth.keepDays, new Date());
  applyStyle();
}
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
  await store.set(KEYS[name], state[name]);
  if (name === 'settings') applyStyle();
  tell(name);
}
// Puts a whole new value in place (days, the streak, sessions, presets).
export async function replace(name, value) {
  state[name] = value;
  await store.set(KEYS[name], value);
  tell(name);
}
export async function clear(name) {
  state[name] = DEFAULTS[name]();
  await store.remove(KEYS[name]);
  tell(name);
}

// A day with a very low check-in is "quiet": nothing celebrates for the rest of it. The day is
// kept on the phone with the onboarding record, so closing and reopening the app doesn't forget.
export const todayKey = () => dateKey(new Date());
export const isQuiet = () => isQuietDay(state.onboarding.quietDay, todayKey());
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
