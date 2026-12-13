// A gentle welcome back after a day with no check-in. Pure, so Node can test it without a phone.
// The card on Home asks nothing of the person: they can add yesterday's check-in, or leave the day
// blank, and either way it goes away for today. It never says "missed", never counts, and never
// shows on a day the person has already checked in.
import { dateKey, addDays } from './streaks.js';

// log: the saved check-ins, each with `t`, an ISO time. firstDay: the day setup was finished
// ("YYYY-MM-DD"), or null for a phone set up before that was kept. seenKey: the day the person last
// answered the card, either way.
export function showWelcomeBack({ log = [], now = new Date(), firstDay = null, seenKey = null }) {
  const today = dateKey(now);
  const yesterday = addDays(today, -1);
  if (seenKey === today) return false;
  const keys = log.map((item) => dateKey(new Date(item.t)));
  if (keys.includes(today) || keys.includes(yesterday)) return false;
  // Only for someone who was already using the app before yesterday: never on the first days.
  return Boolean((firstDay && firstDay < yesterday) || keys.some((key) => key < yesterday));
}

// When a check-in for yesterday is kept: midday yesterday, local time, so it lands on that day
// whatever the time zone or daylight saving.
export function yesterdayNoon(now = new Date()) {
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1, 12, 0, 0, 0);
}
