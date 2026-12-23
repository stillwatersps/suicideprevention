// One reminder at a time the person picks, shown by the phone itself with fixed, discreet words
// ("A reminder you set."). Used by "A reminder to check in on someone".
import { t, lang } from './words.js';
import { notificationPermission, requestNotificationPermission, setNotifications, inTurn } from './device.js';

export const onceWords = () => ({ title: t('rem.title'), body: t('once.body') });
export function sayWhen(iso) {
  const date = new Date(iso);
  try { return date.toLocaleString(lang(), { weekday: 'long', month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit' }); } catch (e) { return date.toISOString(); }
}
// Sets the phone's reminder `id` for `date`, asking the phone's permission if it hasn't been
// asked. Returns 'set' or 'denied', or 'changed' when it was removed, or set again, while the phone was still at it.
const asked = {}; // how many times each reminder has been set or removed
export async function setOnce(id, date) {
  const mine = asked[id] = (asked[id] || 0) + 1;
  let permission = await notificationPermission();
  if (permission !== 'granted' && permission !== 'denied') permission = await requestNotificationPermission();
  if (asked[id] !== mine) return 'changed';
  if (permission !== 'granted') { await inTurn(() => setNotifications([], [id])); return 'denied'; }
  const words = onceWords();
  await inTurn(() => (asked[id] === mine ? setNotifications([{ id, at: date, title: words.title, body: words.body }], [id]) : null));
  return asked[id] === mine ? 'set' : 'changed';
}
export function cancelOnce(id) {
  asked[id] = (asked[id] || 0) + 1;
  return inTurn(() => setNotifications([], [id]));
}
