// Whatever was stored, or came in a backup file, made safe to use: every kept thing comes back in the shape the
// app expects, whatever was there. What a person could really have stays as it was; only what can't be used is left
// out, and a number or a choice the app never writes becomes its usual one. It never throws. Pure, so Node can test it.
// Each thing the app keeps has one line in CLEAN; a new key in KEYS (src/core/storage.js) needs one too, and a unit
// test fails without it. Used wherever saved data is read, and on a backup file before any of it is stored.
import { KEYS } from '../core/storage.js';
import { unpacked } from '../core/compact.js';
import { CONFIG } from '../core/config.js';
import { defaultSettings } from '../core/migrations.js';
import { MAX_PLACES, MAX_PEOPLE, defaultPlacesConfig } from '../logic.js';
import { STYLES } from './style-profile.js';
import { tidyWords, unforced } from './reminder-words.js';
import { tidyPerson } from './phone.js';
import { cleanTime } from './circle-remind.js';
import { cleanDoor } from './door.js';
import { TYPES, SOUNDS } from './meditations.js';
import { cleanChoices, defaultChoices } from './generate.js';
import { dateKey } from './streaks.js';
import { cleanPlan, PARTS } from './plan.js';
import { cleanVisit } from './visit.js';
import { cleanOnce } from './once.js';
import { cleanToolkit } from './tools.js';
import { cleanCourse } from './course.js';
import { cleanLetter } from './letter.js';
import { cleanReach } from './reach.js';
import { cleanGood } from './good.js';
import { cleanSupporting } from './supporting.js';
import { cleanTally } from './growth.js';
import { cleanYours } from './yours.js';
import { cleanHelped } from './helped.js';

const MAX = CONFIG.stored;
const SLOTS = ['morning', 'midday', 'afternoon', 'evening'];
const HOPE_KINDS = ['reason', 'message', 'song', 'other'];
const DAY_STATES = ['inProgress', 'complete', 'completed', 'missed', 'frozen'];
// Kept as plain words, not JSON.
const PLAIN = { ageGroup: ['child', 'teen', 'young', 'adult', 'older'], textSize: ['large', 'regular'], language: ['en', 'es'] };

// ---- Small pieces.
const plain = (v) => Boolean(v) && typeof v === 'object' && !Array.isArray(v);
const record = (v) => (plain(v) ? v : {});
const list = (v) => (Array.isArray(v) ? v : []);
const text = (v, most = Infinity) => (typeof v === 'string' ? v.slice(0, most) : '');
const oneOf = (v, choices, other) => (choices.includes(v) ? v : other);
const flag = (v, other = false) => (typeof v === 'boolean' ? v : other);
// A whole number between two others. Anything else isn't something the app wrote.
const whole = (v, low, high, other) => (typeof v === 'number' && v >= low && v <= high ? Math.round(v) : other);
// A time that can be read, as it was written: from 1970 up to 2200, so counting days from it always ends.
const inTime = (ms) => typeof ms === 'number' && ms >= 0 && ms < 7258118400000;
const moment = (v) => (typeof v === 'string' && v.length <= 60 && inTime(Date.parse(v)) ? v : null);
// A calendar day, "YYYY-MM-DD", that exists.
const day = (v) => (typeof v === 'string' && /^\d{4}-\d\d-\d\d$/.test(v) && moment(v + 'T00:00:00Z') && new Date(v + 'T00:00:00Z').toISOString().slice(0, 10) === v ? v : null);
const lines = (v, most) => list(v).filter((one) => typeof one === 'string' && one.trim()).slice(0, most);
const labels = (v) => lines(v, MAX.labels).map((one) => text(one, MAX.label));
// Every entry gets an id of its own, so that removing one never removes another.
function withIds(items, name) {
  const seen = new Set();
  items.forEach((item, i) => {
    let id = text(item.id, MAX.label);
    if (!id || seen.has(id)) id = name + '-' + i;
    while (seen.has(id)) id += '-';
    seen.add(id);
    item.id = id;
  });
  return items;
}

// First, for everything: no numbers JSON can't hold, no half characters (the phone refuses to save or send them), no
// names that mean something to JavaScript itself, and nothing nested deeper than the app ever nests.
const UNSAFE = ['__proto__', 'constructor', 'prototype', 'toString', 'valueOf', 'toJSON'];
function sound(v, depth = 0) {
  if (typeof v === 'string') return v.replace(/\p{Cs}/gu, '\ufffd');
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  if (typeof v === 'boolean') return v;
  if (!v || typeof v !== 'object' || depth > 8) return null;
  if (Array.isArray(v)) return v.map((one) => sound(one, depth + 1));
  const out = {};
  Object.keys(v).forEach((key) => { if (!UNSAFE.includes(key)) out[key] = sound(v[key], depth + 1); });
  return out;
}

// ---- One check-in in the log. Without a time that can be read it can't be placed, so it is left out.
function checkIn(v) {
  const t = plain(v) && moment(v.t);
  if (!t) return null;
  const out = { t };
  if (v.slot === '' || SLOTS.includes(v.slot)) out.slot = v.slot;
  if ('feeling' in v) out.feeling = text(v.feeling, MAX.label);
  if ('needs' in v) out.needs = labels(v.needs).slice(0, MAX.inOne);
  if (v.kind === 'quick') out.kind = 'quick';
  if ('mood' in v) { const mood = whole(v.mood, 1, 5, 0); if (mood) out.mood = mood; }
  if ('tags' in v) out.tags = labels(v.tags).slice(0, MAX.inOne);
  if ('note' in v) out.note = text(v.note, MAX.note);
  if (v.late === true) out.late = true;
  return out;
}
function cleanLog(v) {
  let from = list(v);
  let over = from.length - MAX.checkIns;
  if (over > 0) { // those dated days from now go first, or a file full of them would push out what is written today
    const soon = Date.now() + 2 * 86400000;
    from = from.filter((one) => { const goes = over > 0 && plain(one) && Date.parse(one.t) > soon; if (goes) over -= 1; return !goes; });
  }
  const perDay = new Map();
  const kept = []; // newest first while counting, so what is over the limit is the oldest
  for (let i = from.length - 1; i >= 0 && kept.length < MAX.checkIns; i -= 1) {
    const item = checkIn(from[i]);
    const on = item && Math.floor(Date.parse(item.t) / 86400000);
    if (!item || (perDay.get(on) || 0) >= MAX.checkInsADay) continue;
    perDay.set(on, (perDay.get(on) || 0) + 1);
    kept.push(item);
  }
  return kept.reverse();
}

// The Daily check-in's own state (assets/check-in.js): the journal, the lists, and the calendar's times.
function cleanCheckin(value) {
  const v = record(value);
  const entries = list(v.entries).filter((one) => plain(one) && typeof one.text === 'string' && one.text).slice(0, MAX.journal).map((one) => ({
    text: one.text, prompt: text(one.prompt), mood: text(one.mood, MAX.label), moodValue: text(one.moodValue, MAX.label), id: whole(one.id, 1, 1e9, 0), date: moment(one.date) || '',
  }));
  const used = new Set();
  let next = 1;
  entries.forEach((one) => { if (used.has(one.id)) one.id = 0; else if (one.id) { used.add(one.id); next = Math.max(next, one.id + 1); } });
  entries.forEach((one) => { if (!one.id) { one.id = next; next += 1; } });
  const reflections = {};
  Object.keys(record(v.reflections)).slice(0, MAX.labels).forEach((key) => {
    const one = record(v.reflections[key]);
    if (text(one.answer)) reflections[key] = { question: text(one.question), answer: one.answer };
  });
  return {
    feeling: text(v.feeling, MAX.label), feelingLabel: text(v.feelingLabel, MAX.label), needs: labels(v.needs),
    checkins: list(v.checkins).filter(moment).slice(-MAX.checkIns), reflections,
    explore: lines(v.explore, MAX.lines), enjoyed: lines(v.enjoyed, MAX.lines), learned: lines(v.learned, MAX.lines),
    entries, editing: null, prompt: '', step: 0, nextId: Math.max(next, whole(v.nextId, 1, 1e9, 1)),
  };
}

const people = (v) => list(v).filter(plain).map((one) => tidyPerson(text(one.name, MAX.label), text(one.phone, MAX.phone))).filter((one) => one.phone.trim()).slice(0, MAX_PEOPLE)
  .map((one) => ({ name: one.name || one.phone, phone: one.phone }));
const onEarth = (v) => plain(v) && typeof v.latitude === 'number' && Math.abs(v.latitude) <= 90 && typeof v.longitude === 'number' && Math.abs(v.longitude) <= 180;

// Places that are hard for me. The phone is handed these numbers at every start, so they are kept inside what the
// phone side accepts (PlaceWatcher.swift, PlacePickerViewController.swift). A wait it can't be is the usual wait: it is
// how long before the person is asked. Nothing in the app changes the countdown, so it is always the usual one. Without a message of its own it has none, and the page's own words are used.
function cleanPlaces(value) {
  const v = record(value);
  const usual = defaultPlacesConfig();
  const out = {
    enabled: flag(v.enabled), dwellMinutes: whole(v.dwellMinutes, 1, 120, usual.dwellMinutes), countdownSeconds: usual.countdownSeconds, showPlaceOnLockScreen: flag(v.showPlaceOnLockScreen),
    places: withIds(list(v.places).filter(onEarth).slice(0, MAX_PLACES).map((one) => ({
      id: one.id, name: unforced(text(one.name, MAX.label)), latitude: one.latitude, longitude: one.longitude, radius: typeof one.radius === 'number' ? Math.min(500, Math.max(100, one.radius)) : 200,
    })), 'place'),
    contacts: people(v.contacts),
  };
  if (typeof v.message === 'string') out.message = text(v.message, MAX.message);
  return out;
}

function cleanSettings(value) {
  const usual = defaultSettings();
  const v = record(value);
  const m = record(v.meditation);
  const switches = (from, over) => Object.fromEntries(Object.keys(over).filter((key) => typeof over[key] === 'boolean').map((key) => [key, flag(from[key], over[key])]));
  const times = list(v.customTimes);
  const { perDayMin, perDayMax } = CONFIG.checkIn;
  const out = Object.assign(usual, switches(v, usual), {
    appLock: Boolean(v.appLock), // a damaged "on" stays on
    checkInsPerDay: whole(v.checkInsPerDay, perDayMin, perDayMax, usual.checkInsPerDay),
    wakeTime: cleanTime(v.wakeTime) || usual.wakeTime,
    sleepTime: cleanTime(v.sleepTime) || usual.sleepTime,
    circleRemindAt: cleanTime(v.circleRemindAt),
    customTimes: times.length && times.length <= perDayMax && times.every(cleanTime) ? times : null,
    checkInStyle: oneOf(v.checkInStyle, STYLES, usual.checkInStyle),
    reminderWords: tidyWords(v.reminderWords, CONFIG.reminders.ownMaxLength),
    meditation: Object.assign(usual.meditation, switches(m, usual.meditation), {
      defaultMinutes: whole(m.defaultMinutes, CONFIG.builder.minMinutes, CONFIG.builder.maxMinutes, usual.meditation.defaultMinutes),
      defaultSound: oneOf(m.defaultSound, SOUNDS, usual.meditation.defaultSound),
      ambientVolume: typeof m.ambientVolume === 'number' && m.ambientVolume >= 0 && m.ambientVolume <= 1 ? m.ambientVolume : usual.meditation.ambientVolume,
    }),
  });
  if (typeof v.migratedFrom === 'string') out.migratedFrom = text(v.migratedFrom, MAX.label); // set by migration 2
  return out;
}

function cleanDays(value) {
  const v = record(value);
  const out = {};
  Object.keys(v).filter((key) => day(key) && plain(v[key])).sort().slice(-MAX.days).forEach((key) => {
    const one = v[key];
    out[key] = { dateKey: key, checkInsCompleted: whole(one.checkInsCompleted, 0, MAX.checkIns, 0), checkInGoal: whole(one.checkInGoal, 1, CONFIG.checkIn.perDayMax, CONFIG.checkIn.perDayDefault),
      meditationsCompleted: whole(one.meditationsCompleted, 0, MAX.checkIns, 0), status: oneOf(one.status, DAY_STATES, 'inProgress') };
    if (one.travel === true) out[key].travel = true;
  });
  return out;
}

function cleanStreak(v) {
  if (!plain(v)) return null;
  const count = (n) => whole(n, 0, 1e6, 0);
  const broken = record(v.brokenNotice);
  return {
    current: count(v.current), best: count(v.best), freezesAvailable: whole(v.freezesAvailable, 0, CONFIG.streak.freezeMax, 0),
    lastFreezeGrantWeek: /^\d{4}-W\d\d$/.test(text(v.lastFreezeGrantWeek)) ? v.lastFreezeGrantWeek : null, lastEvaluatedDate: day(v.lastEvaluatedDate),
    celebrated: list(v.celebrated).filter((n) => CONFIG.streak.milestones.includes(n)).slice(-MAX.labels),
    brokenNotice: day(broken.at) ? { was: count(broken.was), at: broken.at } : null,
    lastSeenMs: inTime(v.lastSeenMs) ? v.lastSeenMs : null, lastSeenKey: day(v.lastSeenKey),
  };
}

const cleanSessions = (v) => withIds(list(v).filter((one) => plain(one) && moment(one.startedAt)).slice(0, CONFIG.meditation.maxSessionsKept).map((one) => {
  const out = { id: one.id, meditationId: text(one.meditationId, MAX.label), type: oneOf(one.type, TYPES, 'custom'), startedAt: one.startedAt,
    totalSeconds: whole(one.totalSeconds, 0, 86400, 0), completedSeconds: whole(one.completedSeconds, 0, 86400, 0), completed: flag(one.completed) };
  const mood = whole(one.moodAfter, 1, 5, 0);
  if (mood) out.moodAfter = mood;
  return out;
}), 'session');

// A preset keeps choices for the builder, or one of the built-in types. With neither there is nothing to play.
function preset(v) {
  if (!plain(v)) return null;
  const out = { id: v.id, name: text(v.name, MAX.label) };
  const b = record(v.builtIn);
  if ('favoriteOf' in v) out.favoriteOf = text(v.favoriteOf, MAX.note);
  if (TYPES.includes(b.type)) {
    out.builtIn = { type: b.type, minutes: whole(b.minutes, CONFIG.builder.minMinutes, CONFIG.builder.maxMinutes, CONFIG.meditation.lengths[b.type][0]) };
    ['world', 'sound', 'pattern'].forEach((name) => { if (typeof b[name] === 'string') out.builtIn[name] = text(b[name], MAX.label); });
  } else if ('builtIn' in v) out.builtIn = null;
  if (plain(v.choices)) {
    const all = cleanChoices(v.choices);
    out.choices = Object.fromEntries(Object.keys(defaultChoices()).map((name) => [name, all[name]]));
  } else if ('choices' in v) out.choices = null;
  return out.builtIn || out.choices ? out : null;
}

// Some fields of a record, only those it has.
function some(from, fields) {
  const out = {};
  Object.keys(fields).forEach((name) => { if (name in from) out[name] = fields[name](from[name]); });
  return out;
}

// What each kept thing becomes. The parts with their own rules (the plan, the letter, and so on) keep them there.
const CLEAN = {
  checkin: cleanCheckin,
  log: cleanLog,
  places: cleanPlaces,
  hope: (v) => withIds(list(v).filter((one) => plain(one) && text(one.text).trim()).slice(-MAX.lines).map((one) => Object.assign({ id: one.id, kind: oneOf(one.kind, HOPE_KINDS, 'other'), text: one.text }, inTime(one.when) ? { when: one.when } : {})), 'word'),
  circle: (v) => ({ people: people(record(v).people), log: list(record(v).log).filter((one) => plain(one) && inTime(one.when) && typeof one.preview === 'string').slice(-MAX.circleLog).map((one) => ({ when: one.when, preview: text(one.preview, MAX.label) })) }),
  settings: cleanSettings,
  // The name's own field holds 30 characters.
  profile: (v) => Object.assign({ name: unforced(text(record(v).name, MAX.label)) }, some(record(v), { door: cleanDoor, welcomeBackSeen: day })),
  // A damaged "yes" to having finished setup is still a yes: the app lock is only used after setup.
  onboarding: (v) => Object.assign({ completed: Boolean(record(v).completed), setupCelebrated: Boolean(record(v).setupCelebrated) }, some(record(v), { firstDay: day, quietDay: day, calmDay: day, startersHidden: (on) => flag(on) })),
  home: (v) => (onEarth(v) ? Object.assign({ latitude: v.latitude, longitude: v.longitude }, moment(v.savedAt) ? { savedAt: v.savedAt } : {}) : null),
  days: cleanDays,
  streak: cleanStreak,
  sessions: cleanSessions,
  presets: (v) => withIds(list(v).map(preset).filter(Boolean).slice(0, CONFIG.builder.presetMax), 'preset'),
  plan: (v) => cleanPlan(v, CONFIG.plan),
  visit: (v) => cleanVisit(v, CONFIG.visit),
  follow: (v) => cleanOnce(v, CONFIG.follow),
  toolkit: (v) => cleanToolkit(v, CONFIG.toolkit),
  course: (v) => cleanCourse(v, CONFIG.course),
  letter: (v) => cleanLetter(v, CONFIG.letter),
  reach: (v) => cleanReach(v, CONFIG.reach),
  good: (v) => cleanGood(v, CONFIG.good),
  supporting: (v) => cleanSupporting(v, CONFIG.supporting),
  activity: (v, now) => cleanTally(v, CONFIG.growth.keepDays, now),
  yours: (v) => cleanYours(v, CONFIG.yours),
  helped: (v, now) => cleanHelped(v, CONFIG.helped, dateKey(now)),
};
export const CLEANED = Object.keys(CLEAN).concat(Object.keys(PLAIN));

// A parsed value for a stored thing (`name` as in KEYS), made safe. Anything at all may be handed in.
export function cleanStored(name, value, now = new Date()) {
  if (PLAIN[name]) return oneOf(value, PLAIN[name], null);
  // Looked over once more on the way out: a line cut to its limit may have been cut in the middle of a character.
  try { return sound(CLEAN[name](sound(value), now)); } catch (e) { return CLEAN[name](null, now); }
}

// The same, read from the phone. What can't be read is as good as not there.
export async function readClean(store, name) {
  let value = null;
  try { value = JSON.parse((await store.getRaw(KEYS[name])) || 'null'); } catch (e) { value = null; }
  return cleanStored(name, value);
}

// Whether the clean value says everything the first one did. It may say more: what is missing gets its usual value.
function agrees(clean, value) {
  if (clean === value) return true;
  if (!clean || !value || typeof clean !== 'object' || typeof value !== 'object' || Array.isArray(clean) !== Array.isArray(value)) return false;
  if (Array.isArray(value) && clean.length !== value.length) return false;
  return Object.keys(value).every((key) => Object.prototype.hasOwnProperty.call(clean, key) && agrees(clean[key], value[key]));
}
// What in each part is the person's own: their words, people, places, and what they recorded or chose. Settings, the age
// group, and the like are not. A part with no field named is all of it (a list).
const OWN = {
  checkin: ['entries', 'checkins', 'reflections', 'explore', 'enjoyed', 'learned'], log: [], places: ['places', 'contacts'], hope: [], circle: ['people'], profile: ['name'], home: [],
  sessions: [], plan: PARTS, visit: ['notes'], follow: ['who'], letter: ['text'], reach: ['message'], good: ['days'], supporting: ['people'],
  presets: [], toolkit: ['pinned'], course: ['done'], yours: ['calm', 'hard', 'more'],
};
// These four point to things the app offers. One it no longer has is left out, and that is not damage.
const OFFERED = ['presets', 'toolkit', 'course', 'yours'];
const something = (v, depth = 0) => (v && typeof v === 'object' ? depth < 9 && Object.values(v).some((one) => something(one, depth + 1)) : typeof v === 'string' ? Boolean(v.trim()) : typeof v === 'number');
const holdsOwn = (name, v) => Boolean(OWN[name]) && something(OWN[name].length && !Array.isArray(v) ? OWN[name].map((field) => v[field]) : v);

// One part of a backup file. `text` is what is safe to put on the phone: exactly as it was when nothing in it needed
// changing. `own` says whether any of it is the person's own. null when it can't be used: it can't be read, it would
// unfold to more than fits, or all that the person had in it is lost to the damage.
export function cleanPart(key, raw, now) {
  const name = Object.keys(KEYS).find((one) => KEYS[one] === key);
  if (PLAIN[name]) return PLAIN[name].includes(raw) ? { text: raw, own: false } : null;
  if (!CLEAN[name] || typeof raw !== 'string') return null;
  let value;
  try { value = JSON.parse(unpacked(key, raw, true)); } catch (e) { return null; } // the file may hold it as the phone packs it
  if (!value || typeof value !== 'object') return null;
  const clean = cleanStored(name, value, now);
  if (clean === null) return null;
  const own = holdsOwn(name, clean);
  if (!own && !OFFERED.includes(name) && holdsOwn(name, value)) return null;
  return { text: agrees(clean, value) ? raw : JSON.stringify(clean), own };
}
export const cleanText = (key, raw, now) => (cleanPart(key, raw, now) || { text: null }).text;
