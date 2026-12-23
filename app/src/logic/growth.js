// My growth: how often the person used Tidelight lately, never what they wrote, chose, or felt. Counts only, by week,
// for the person to look at and, if they want, to share with their circle. Pure, so Node can test it.
// What it counts: check-ins (and the days with one), meditations finished (and their minutes), journal entries, days
// with good things noted, things added to the Hope box, and reflections kept. Not counted: moods, feelings, needs,
// tags, notes, words, places, the safety plan, or anything else about what was said.

export const GROWTH_KINDS = ['checkins', 'checkinDays', 'meditations', 'minutes', 'journal', 'goodDays', 'hope', 'reflections'];
export const TALLY_KINDS = ['hope', 'reflections']; // kept only as a count per day (src/ui/growth.js)

const pad = (n) => String(n).padStart(2, '0');
export const dayKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

// The last `weeks` weeks, each the seven days ending on a day, newest last. Week 0 ends today.
export function weekRanges(now, weeks) {
  const today = startOfDay(now);
  const out = [];
  for (let w = weeks - 1; w >= 0; w -= 1) {
    const end = new Date(today); end.setDate(end.getDate() - 7 * w);
    const start = new Date(end); start.setDate(start.getDate() - 6);
    const after = new Date(end); after.setDate(after.getDate() + 1);
    out.push({ start, end, after });
  }
  return out;
}
const inRange = (t, r) => t >= r.start && t < r.after;
const asDate = (v) => { const d = v instanceof Date ? v : new Date(v); return Number.isNaN(d.getTime()) ? null : d; };

// A tally: { days: { 'YYYY-MM-DD': { hope: 1, reflections: 2 } } }, the newest `keepDays` days.
export function emptyTally() { return { days: {} }; }
export function cleanTally(value, keepDays, now) {
  const out = emptyTally();
  if (!value || typeof value !== 'object' || !value.days || typeof value.days !== 'object') return out;
  const oldest = startOfDay(now); oldest.setDate(oldest.getDate() - keepDays);
  Object.keys(value.days).filter((k) => /^\d{4}-\d\d-\d\d$/.test(k) && new Date(k + 'T00:00') >= oldest).sort().slice(-keepDays - 2).forEach((k) => {
    const day = {};
    TALLY_KINDS.forEach((kind) => { const n = value.days[k] && value.days[k][kind]; if (Number.isInteger(n) && n > 0) day[kind] = Math.min(n, 999); });
    if (Object.keys(day).length) out.days[k] = day;
  });
  return out;
}
export function addToTally(tally, kind, now, keepDays) {
  if (!TALLY_KINDS.includes(kind)) return tally;
  const next = cleanTally(tally, keepDays, now);
  const key = dayKey(now);
  next.days[key] = Object.assign({}, next.days[key], { [kind]: ((next.days[key] || {})[kind] || 0) + 1 });
  return next;
}

// Counts for each of the last `weeks` weeks. Every input is optional and may be anything: odd items are skipped.
export function growthWeeks({ log, sessions, journal, good, tally }, now, weeks = 4) {
  const ranges = weekRanges(now, weeks);
  return ranges.map((r) => {
    const counts = Object.fromEntries(GROWTH_KINDS.map((k) => [k, 0]));
    const days = new Set();
    (Array.isArray(log) ? log : []).forEach((item) => { const t = item && asDate(item.t); if (t && inRange(t, r)) { counts.checkins += 1; days.add(dayKey(t)); } });
    counts.checkinDays = days.size;
    (Array.isArray(sessions) ? sessions : []).forEach((s) => { const t = s && s.completed && asDate(s.startedAt); if (t && inRange(t, r)) { counts.meditations += 1; counts.minutes += Math.round((s.completedSeconds || 0) / 60); } });
    (Array.isArray(journal) ? journal : []).forEach((e) => { const t = e && asDate(e.date); if (t && inRange(t, r)) counts.journal += 1; });
    (good && Array.isArray(good.days) ? good.days : []).forEach((d) => { const t = d && typeof d.day === 'string' && asDate(d.day + 'T12:00'); if (t && inRange(t, r) && Array.isArray(d.things) && d.things.some((l) => typeof l === 'string' && l.trim())) counts.goodDays += 1; });
    Object.entries((tally && tally.days) || {}).forEach(([k, day]) => { const t = asDate(k + 'T12:00'); if (t && inRange(t, r)) TALLY_KINDS.forEach((kind) => { counts[kind] += (day && day[kind]) || 0; }); });
    return { start: dayKey(r.start), end: dayKey(r.end), counts };
  });
}

// The message for the circle: only the kinds the person chose, and only those with something in them this week.
// `say(kind, n)` gives the words for one kind; `lead` and `none` are the opening line and the line for a quiet week.
export function growthMessage(week, chosen, { lead, none, say }) {
  const parts = [];
  const c = week.counts;
  if (chosen.includes('checkins') && c.checkins) parts.push(say('checkins', c.checkins, c.checkinDays));
  if (chosen.includes('meditations') && c.meditations) parts.push(say('meditations', c.meditations, c.minutes));
  if (chosen.includes('hope') && c.hope) parts.push(say('hope', c.hope));
  if (chosen.includes('reflections') && c.reflections) parts.push(say('reflections', c.reflections));
  if (chosen.includes('journal') && c.journal) parts.push(say('journal', c.journal));
  if (chosen.includes('goodDays') && c.goodDays) parts.push(say('goodDays', c.goodDays));
  return parts.length ? lead + '\n' + parts.map((p) => '- ' + p).join('\n') : lead + '\n' + none;
}
