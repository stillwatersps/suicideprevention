// What Delete everything takes, and what it leaves. Every stored thing is in one list or the other; a unit test
// fails on a new one that is in neither.
import { KEYS } from './storage.js';
import { CONFIG } from './config.js';
import { dateKey } from '../logic/streaks.js';

// Left on purpose, as the page says: the age group, the settings and the saved meditations stay.
export const KEPT = ['ageGroup', 'textSize', 'language', 'settings', 'onboarding', 'presets', 'oldReminders'];
export const ERASED = Object.keys(KEYS).filter((name) => !KEPT.includes(name)).map((name) => KEYS[name]);

// Three things that stay hold something that goes: the day of a very low check-in, the person's own words for their
// reminders, and streaks, which start off for someone who chose "I'm struggling right now" (their own switch stays). The rest of the day is calm after every deletion (`calmDay`), whatever came before it.
export const SCRUBBED = {
  [KEYS.onboarding]: (kept) => Object.assign({}, kept, { quietDay: null, calmDay: dateKey(new Date()) }),
  [KEYS.settings]: (kept) => Object.assign({}, kept, { reminderWords: '', circleRemindAt: null }, 'streaksOn' in kept && !kept.streaksChosen ? { streaksOn: CONFIG.streak.enabledDefault } : {}),
};

// While a deletion isn't finished, the names of what is still to go, and when the person said yes, are kept on the
// phone, so the app can finish if it is closed half-way. Names only (such as "tidelight.log.v1"), never what they
// held. Gone when it is done.
export const ERASING_KEY = 'tidelight.erasing';
export function stillToGo(raw) {
  let kept = null;
  try { kept = JSON.parse(raw || 'null'); } catch (e) { kept = null; }
  const left = kept && Array.isArray(kept.left) ? kept.left.filter((name) => typeof name === 'string') : [];
  return { left, since: kept && typeof kept.since === 'number' ? kept.since : Infinity };
}
