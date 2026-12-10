// The reminder to share with my circle: when its next few times fall. Pure rules, no browser.
// A time is 'HH:MM' on the 24-hour clock; anything else counts as "off".
export const cleanTime = (value) => (typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value) ? value : null);

// One reminder a day at `time`, for as many days as there are ids, starting today if that time is
// still to come, or tomorrow if it has passed. Returns [{ id, at: Date }].
export function planCircleReminders(now, time, ids) {
  const at = cleanTime(time);
  if (!at) return [];
  const [hour, minute] = at.split(':').map(Number);
  const first = new Date(now.getFullYear(), now.getMonth(), now.getDate(), hour, minute, 0, 0);
  if (first <= now) first.setDate(first.getDate() + 1);
  return ids.map((id, n) => { const day = new Date(first); day.setDate(first.getDate() + n); return { id, at: day }; });
}
