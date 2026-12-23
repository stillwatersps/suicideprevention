// The app's one storage layer. Everything kept on the phone goes through here, as JSON under a
// `tidelight.` key, with a schema version so a stored shape can change through a migration.
// Nothing here sends anything anywhere: the backend is the phone's own Preferences (or the
// browser's localStorage when the app is tried in a desktop browser).
// This file has no browser or phone code in it, so Node can test it with an in-memory backend.

import { packed, unpacked, CODECS } from './compact.js';

export const SCHEMA_KEY = 'tidelight.schema';
// 1: before the redesign (no schema key stored). 2: the redesign (settings, days, streak, ...).
export const SCHEMA_VERSION = 2;

// Every key the app stores, old and new. The older keys keep their names and shapes.
export const KEYS = Object.freeze({
  checkin: 'tidelight.checkin.v1', // the Daily check-in's state (journal, lists, calendar)
  ageGroup: 'tidelight.agegroup.v1', // plain text, not JSON
  textSize: 'tidelight.textsize.v1', // plain text, not JSON
  log: 'tidelight.log.v1', // one line per check-in
  oldReminders: 'tidelight.reminders.v1', // the four older reminders; read once by the migration
  places: 'tidelight.places.v1',
  hope: 'tidelight.hope.v1',
  circle: 'tidelight.circle.v1',
  settings: 'tidelight.settings',
  profile: 'tidelight.profile',
  onboarding: 'tidelight.onboarding',
  home: 'tidelight.home',
  days: 'tidelight.days',
  streak: 'tidelight.streak',
  sessions: 'tidelight.sessions',
  presets: 'tidelight.presets',
  language: 'tidelight.language', // plain text
  plan: 'tidelight.plan.v1', // the safety plan: six short lists in the person's own words
  visit: 'tidelight.visit.v1', // for my next appointment: things to bring up, in the person's own words, and a time to be reminded
  follow: 'tidelight.follow.v1', // a reminder to check in on someone: a name the person may type, and the time
  toolkit: 'tidelight.toolkit.v1', // my toolkit: which tools (up to four) the person pinned to Home
  course: 'tidelight.course.v1', // a first week: which of its seven steps the person ticked
  letter: 'tidelight.letter.v1', // a letter to myself: one letter in the person's own words
  good: 'tidelight.good.v1', // three good things: up to three short lines a day, in the person's own words
  reach: 'tidelight.reach.v1', // a message for a hard moment, if the person changed the words
  activity: 'tidelight.activity.v1', // how often things were added to the Hope box or reflections kept, per day; never what
  helped: 'tidelight.helped.v1', // is this helping: a tool's id, a day and an answer (yes, a little, no), never anything typed
  yours: 'tidelight.yours.v1', // make Tidelight yours: the ids of up to three sets of choices, never anything typed
  supporting: 'tidelight.supporting.v1', // people I support: names and what helps them, on the supporter's own phone
});

export function memoryBackend(initial) {
  const data = new Map(Object.entries(initial || {}));
  return {
    async get(key) { return data.has(key) ? data.get(key) : null; },
    async set(key, value) { data.set(key, String(value)); },
    async remove(key) { data.delete(key); },
    dump() { return Object.fromEntries(data); },
  };
}

// migrations: { 2: async (store) => {...}, 3: ... }, run in order from the stored version + 1.
export function createStore(backend, migrations = {}, version = SCHEMA_VERSION) {
  const store = {
    // What grows on the phone (check-ins, the calendar, the Daily check-in's times) is kept in a compact form
    // (src/core/compact.js). Everything above this layer, backups included, sees the ordinary form.
    // A compact value too damaged to unpack comes back as it is stored, and whoever reads it finds it can't be read.
    async getRaw(key) {
      const raw = await backend.get(key);
      try { return unpacked(key, raw); } catch (e) { return raw; }
    },
    setRaw: (key, value) => backend.set(key, packed(key, String(value))),
    remove: (key) => backend.remove(key),
    // JSON get: the fallback comes back when nothing is stored or it can't be read. When the
    // fallback is a plain object, stored fields are laid over it, so new fields get their defaults.
    async get(key, fallback) {
      let value;
      try { value = JSON.parse(unpacked(key, await backend.get(key)) ?? 'null'); } catch (e) { value = null; }
      if (value === null || value === undefined) return clone(fallback);
      if (isPlain(fallback)) return isPlain(value) ? merge(clone(fallback), value) : clone(fallback);
      if (Array.isArray(fallback)) return Array.isArray(value) ? value : clone(fallback);
      return typeof value === typeof fallback || fallback === null || fallback === undefined ? value : clone(fallback);
    },
    async set(key, value) { await backend.set(key, packed(key, JSON.stringify(value))); },
    // Rewrites what is already saved in the compact form, once, at start. A value that is already compact, or
    // that wouldn't come back exactly, is left as it is.
    async compact() {
      for (const key of Object.keys(CODECS)) {
        const raw = await backend.get(key);
        const out = packed(key, raw);
        if (typeof raw === 'string' && out !== raw) await backend.set(key, out);
      }
    },
    async schemaVersion() {
      const stored = Number(await backend.get(SCHEMA_KEY));
      return Number.isInteger(stored) && stored > 0 ? stored : 1;
    },
    // Brings stored data up to this build's version. Returns the versions it ran.
    async migrate() {
      const from = await store.schemaVersion();
      const ran = [];
      for (let v = from + 1; v <= version; v += 1) {
        if (migrations[v]) await migrations[v](store);
        await backend.set(SCHEMA_KEY, String(v));
        ran.push(v);
      }
      if (!ran.length && (await backend.get(SCHEMA_KEY)) === null) await backend.set(SCHEMA_KEY, String(from));
      return ran;
    },
  };
  return store;
}

function isPlain(value) { return Boolean(value) && typeof value === 'object' && !Array.isArray(value); }
function clone(value) { return value === undefined ? undefined : JSON.parse(JSON.stringify(value)); }
function merge(base, over) {
  Object.keys(over).forEach((key) => {
    if (key === '__proto__') return; // a stored field of this name would reach every object in the app
    base[key] = isPlain(base[key]) && isPlain(over[key]) ? merge(base[key], over[key]) : over[key];
  });
  return base;
}
