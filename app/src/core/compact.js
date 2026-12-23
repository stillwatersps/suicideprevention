// Compact forms for what grows on the phone. Every function here is pure and round-trips exactly: decode(encode(x))
// gives back x, field for field, so the rest of the app never sees the difference. Only how it sits on the phone
// changes: shorter names, times as numbers, and no empty or default fields. Nothing a person wrote is shortened.
import { CONFIG } from './config.js';

export const COMPACT_MARK = 'c1'; // a compact value starts with this, so an older full value is still read as is

// A time, to the millisecond, in base 36: "2026-12-08T21:04:05.123Z" (24 characters) becomes 8.
const t36 = (iso) => { const ms = Date.parse(iso); return Number.isFinite(ms) && new Date(ms).toISOString() === iso ? ms.toString(36) : null; };
const iso36 = (s) => new Date(parseInt(s, 36)).toISOString();
const SLOT = { morning: 'm', midday: 'd', afternoon: 'a', evening: 'e' };
const SLOT_BACK = Object.fromEntries(Object.entries(SLOT).map(([k, v]) => [v, k]));

// One check-in in the log. Fields the app always writes come back with their usual empty values.
const LOG_FIELDS = ['t', 'slot', 'feeling', 'needs', 'kind', 'mood', 'tags', 'note', 'late'];
export function encodeCheckIn(item) {
  const time = t36(item.t);
  const known = Object.keys(item).every((k) => LOG_FIELDS.includes(k));
  if (time === null || !known || (item.slot && !SLOT[item.slot])) return { x: item }; // anything unusual is kept exactly as it was
  const out = { t: time };
  if (item.slot) out.s = SLOT[item.slot];
  if (item.feeling) out.f = item.feeling;
  if (item.needs && item.needs.length) out.n = item.needs;
  if (item.kind === 'quick') {
    out.q = 1;
    if (item.mood !== undefined) out.m = item.mood;
    if (item.tags && item.tags.length) out.g = item.tags;
    if (item.note) out.o = item.note;
  } else if (item.kind !== undefined || item.mood !== undefined || item.tags !== undefined || item.note !== undefined) return { x: item };
  if (item.late) out.l = 1;
  // Keep track of which empty fields the original had, so they come back exactly.
  const shape = (item.slot !== undefined ? 1 : 0) | (item.feeling !== undefined ? 2 : 0) | (item.needs !== undefined ? 4 : 0) | (item.kind === 'quick' && item.tags !== undefined ? 8 : 0) | (item.kind === 'quick' && item.note !== undefined ? 16 : 0);
  if (shape !== 7 + (item.kind === 'quick' ? 24 : 0)) out.h = shape;
  return out;
}
export function decodeCheckIn(c) {
  if (c.x) return c.x;
  const shape = c.h !== undefined ? c.h : 7 + (c.q ? 24 : 0);
  const item = { t: iso36(c.t) };
  if (shape & 1) item.slot = c.s ? SLOT_BACK[c.s] : '';
  if (shape & 2) item.feeling = c.f || '';
  if (shape & 4) item.needs = c.n || [];
  if (c.q) {
    item.kind = 'quick';
    if (c.m !== undefined) item.mood = c.m;
    if (shape & 8) item.tags = c.g || [];
    if (shape & 16) item.note = c.o || '';
  }
  if (c.l) item.late = true;
  return item;
}

// The calendar: one record per day, keyed by the date. The date isn't repeated inside, and zeros aren't kept.
export function encodeDay(key, day) {
  const known = ['dateKey', 'checkInsCompleted', 'checkInGoal', 'meditationsCompleted', 'status'];
  if (!day || day.dateKey !== key || !Object.keys(day).every((k) => known.includes(k))) return { x: day };
  const out = [day.checkInsCompleted, day.checkInGoal];
  const st = { inProgress: 0, complete: 1, completed: 1, missed: 2, frozen: 3 }[day.status];
  if (st === undefined) return { x: day };
  if (day.meditationsCompleted || st) out.push(day.meditationsCompleted || 0);
  if (st) out.push(st);
  // remember the exact status word, in case a status has two spellings
  if (day.status === 'completed') out.push('cd');
  return out;
}
export function decodeDay(key, c) {
  if (!Array.isArray(c)) return c.x;
  const status = c[4] === 'cd' ? 'completed' : ['inProgress', 'complete', 'missed', 'frozen'][c[3] || 0];
  return { dateKey: key, checkInsCompleted: c[0], checkInGoal: c[1], meditationsCompleted: c[2] || 0, status };
}

// Unpacks one entry, or leaves an empty place where it is damaged: one bad entry never takes the others with it.
// (Nothing the app packs has one: `packed` compares what comes back.) The app leaves empty places out when it reads.
const each = (unpack) => (...given) => { try { return unpack(...given); } catch (e) { return null; } };

// A few letters of a made-up packed value could stand for a great many: enough to stop the app each time it opens. So
// how long each check-in would be is worked out before any is unpacked, and the shortest are kept first (of two alike,
// the newer) while there is room. All that anyone could really have fits. `whole`, for a backup file: all of it or none.
const MAX = CONFIG.stored;
const within = (fits, whole) => { if (whole && !fits) throw new RangeError('too long'); };
function thatFit(items, length, whole) {
  let room = MAX.unfolded;
  const kept = new Set(items.map((item, at) => [length(item), at]).sort((a, b) => a[0] - b[0] || b[1] - a[1]).filter(([long]) => { room -= long; return room >= 0; }).map(([, at]) => at));
  within(kept.size === items.length, whole);
  return items.filter((item, at) => kept.has(at));
}

// What is stored for each key, compact, and how it comes back. A value that doesn't start with the mark is an
// older, full value, and is read as it is.
export const CODECS = {
  'tidelight.log.v1': {
    // The app's own labels (a feeling, a need, a tag) repeat thousands of times, so each is kept once, in a list
    // at the front, and each check-in points to it by number. The person's notes are kept as they are.
    encode: (text) => {
      const list = JSON.parse(text);
      if (!Array.isArray(list)) return text;
      const words = []; const at = new Map();
      const ref = (w) => { if (!at.has(w)) { at.set(w, words.length); words.push(w); } return at.get(w); };
      const items = list.map(encodeCheckIn).map((c) => {
        if (c.x) return c;
        const o = Object.assign({}, c);
        if (o.f !== undefined) o.f = ref(o.f);
        if (o.n) o.n = o.n.map(ref);
        if (o.g) o.g = o.g.map(ref);
        return o;
      });
      return COMPACT_MARK + JSON.stringify({ w: words, i: items });
    },
    decode: (text, whole) => {
      const { w, i } = JSON.parse(text.slice(COMPACT_MARK.length));
      const long = w.map((word) => JSON.stringify(word).length + 1);
      // Its own letters, what every check-in has (under 150), and each word it points to.
      const length = (c) => JSON.stringify(c).length + 150 + (c ? [].concat(c.f, c.n, c.g).reduce((sum, k) => sum + (long[k] > 0 ? long[k] : 5), 0) : 0);
      return JSON.stringify(thatFit(i, length, whole).map(each((c) => {
        if (c.x) return decodeCheckIn(c);
        const o = Object.assign({}, c);
        if (o.f !== undefined) o.f = w[o.f];
        if (o.n) o.n = o.n.map((k) => w[k]);
        if (o.g) o.g = o.g.map((k) => w[k]);
        return decodeCheckIn(o);
      })));
    },
  },
  'tidelight.days': {
    encode: (text) => { const days = JSON.parse(text); if (!days || typeof days !== 'object' || Array.isArray(days)) return text; return COMPACT_MARK + JSON.stringify(Object.fromEntries(Object.entries(days).map(([k, d]) => [k, encodeDay(k, d)]))); },
    decode: (text, whole) => {
      const days = Object.entries(JSON.parse(text.slice(COMPACT_MARK.length)));
      within(days.length <= MAX.days, whole);
      return JSON.stringify(Object.fromEntries(days.slice(-MAX.days).map(([k, c]) => [k, each(decodeDay)(k, c)])));
    },
  },
  'tidelight.checkin.v1': {
    // The Daily check-in's own list of check-in times; its journal and lists are left exactly as they are.
    encode: (text) => { const s = JSON.parse(text); if (!s || !Array.isArray(s.checkins)) return text; const times = s.checkins.map((d) => t36(d)); if (times.some((v) => v === null)) return text; return COMPACT_MARK + JSON.stringify(Object.assign({}, s, { checkins: undefined, c36: times.join(',') })); },
    decode: (text, whole) => { const s = JSON.parse(text.slice(COMPACT_MARK.length)); const out = Object.assign({}, s); delete out.c36; const times = s.c36 ? s.c36.split(',') : []; within(times.length <= MAX.checkIns, whole); out.checkins = times.slice(-MAX.checkIns).map(each(iso36)); return JSON.stringify(out); },
  },
};
export function packed(key, text) {
  const codec = CODECS[key];
  if (!codec || typeof text !== 'string' || text.startsWith(COMPACT_MARK)) return text;
  try { const out = codec.encode(text); return out !== text && normal(codec.decode(out)) === normal(text) ? out : text; } catch (e) { return text; } // never store what wouldn't come back the same
}
// What doesn't fit (see thatFit) is left out; with `whole` it is an error instead.
export function unpacked(key, text, whole) {
  const codec = CODECS[key];
  if (!codec || typeof text !== 'string' || !text.startsWith(COMPACT_MARK)) return text;
  return codec.decode(text, whole);
}
// The same data, whatever order its fields were written in.
const sortKeys = (v) => (Array.isArray(v) ? v.map(sortKeys) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, sortKeys(v[k])])) : v);
const normal = (text) => JSON.stringify(sortKeys(JSON.parse(text)));
