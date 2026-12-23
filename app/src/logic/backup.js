// A backup file: what the app keeps on the phone, as it is stored, in one file the app can read
// back. Pure rules, no browser and no phone. The file is not locked: the screen says so.
// Photos are not in it (they are not kept with the rest).
import { KEYS } from '../core/storage.js';
import { cleanPart } from './clean.js';

export const BACKUP_KIND = 'tidelight-backup';
export const BACKUP_VERSION = 1;

// values: { storageKey: the stored text, or null }. Only what is stored goes in.
export function buildBackup(values, { schema, made }) {
  const data = {};
  Object.keys(values).sort().forEach((key) => { if (typeof values[key] === 'string') data[key] = values[key]; });
  return JSON.stringify({ kind: BACKUP_KIND, version: BACKUP_VERSION, schema, made, data }, null, 1) + '\n';
}

// Reads a file's text. Returns { ok: true, schema, data } with only the keys this app knows,
// each a piece of text no longer than the limit; or { ok: false, why: 'notOne' | 'newer' }.
// Anyone can write a file like this, so each part is made safe (clean.js) before it can reach the phone's storage. A
// good one comes back exactly as it is in the file. One with nothing of the person's own in it is refused, and so is one
// where a part that held something can't be used: restoring replaces everything, so either would take away what is on
// the phone and put nothing in its place.
export function readBackup(text, { keys, schema, maxBytes, maxValue }) {
  if (typeof text !== 'string' || !text.length || text.length > maxBytes) return { ok: false, why: 'notOne' };
  let file;
  try { file = JSON.parse(text); } catch (e) { return { ok: false, why: 'notOne' }; }
  const plain = (v) => Boolean(v) && typeof v === 'object' && !Array.isArray(v);
  if (!plain(file) || file.kind !== BACKUP_KIND || !plain(file.data) || !Number.isInteger(file.schema) || file.schema < 1) return { ok: false, why: 'notOne' };
  if (file.version !== BACKUP_VERSION || file.schema > schema) return { ok: false, why: file.version > BACKUP_VERSION || file.schema > schema ? 'newer' : 'notOne' };
  const data = {};
  let own = false;
  for (const key of keys) {
    const value = file.data[key];
    if (value === undefined || value === null || value === '' || value === 'null') continue; // nothing was kept there
    const part = typeof value === 'string' && value.length <= maxValue ? cleanPart(key, value) : null;
    if (!part) return { ok: false, why: 'notOne' };
    data[key] = part.text;
    own = own || part.own;
  }
  return own ? { ok: true, schema: file.schema, data } : { ok: false, why: 'notOne' };
}

// What belongs to this phone and not to the file stays as it is here, whatever the file says: the app lock, the age
// group once this phone has one, and whether places are watched (the places and people themselves come back). Nor does a
// file ever turn on showing a place's name on the lock screen (`showing`: whether this phone does). The lock
// is only used once setting up is finished, so with the lock on, that stays too. `data` is what readBackup gave; a
// copy comes back.
export function forThisPhone(data, { locked, ageGroup, watching, showing }) {
  const out = Object.assign({}, data);
  const keep = (key, field, on) => {
    const kept = typeof out[key] === 'string' ? JSON.parse(out[key]) : {};
    if (Boolean(kept[field]) !== on) out[key] = JSON.stringify(Object.assign(kept, { [field]: on }));
  };
  keep(KEYS.settings, 'appLock', Boolean(locked));
  if (locked) keep(KEYS.onboarding, 'completed', true);
  keep(KEYS.places, 'enabled', Boolean(watching));
  if (!showing) keep(KEYS.places, 'showPlaceOnLockScreen', false);
  if (ageGroup) out[KEYS.ageGroup] = ageGroup;
  return out;
}

// A reminder for a time is set on the phone, not in the file: a restored copy says no time is
// set, so the screen never claims a reminder the phone doesn't have.
export function withoutTimes(value) {
  try {
    const kept = JSON.parse(value);
    if (kept && typeof kept === 'object' && !Array.isArray(kept) && 'at' in kept) { kept.at = ''; return JSON.stringify(kept); }
  } catch (e) { /* not JSON: left as it is, and cleaned when the app reads it */ }
  return value;
}
