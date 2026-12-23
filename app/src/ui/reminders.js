// Check-in reminders: one per check-in time, shown by the phone itself. The words are discreet
// (they never mention mood, crisis, or anything about the person) and come from the page.
import { CONFIG } from '../core/config.js';
import { effectiveTimes, planReminders } from '../logic/spread.js';
import { ownWords } from '../logic/reminder-words.js';
import { t } from './words.js';
import { state, style } from './state.js';
import { notificationPermission, setNotifications, takeBackShown, inTurn } from './device.js';

// Every id the app has ever used for a reminder, so stale ones are always cleared.
function allIds() {
  const ids = CONFIG.reminders.oldIds.slice();
  for (let i = 0; i < CONFIG.reminders.maxDays * 5; i += 1) ids.push(CONFIG.reminders.firstId + i);
  return ids;
}

export function reminderWords() {
  // The person's own words, if they wrote some and they are discreet; else the app's.
  const own = ownWords(state.settings.reminderWords, CONFIG.reminders.ownMaxLength);
  return { title: t('rem.title'), body: own || t('rem.body', null, style()), away: own || t('rem.away') };
}

// Sets the reminders again from the settings. Call it whenever a related setting changes, the app
// opens, or a check-in is done (a slot already covered today gets no reminder).
// Returns { set: n } or { blocked: 'denied' | 'prompt' | 'unavailable' }.
// One at a time, each reading the settings as they are when its turn comes, so the last choice is the one that holds.
let doneToday = 0;
export function syncReminders(checkInsToday) {
  doneToday = checkInsToday || 0;
  return inTurn(setFromSettings);
}
async function setFromSettings() {
  const checkInsToday = doneToday;
  const settings = state.settings;
  if (!settings.remindersOn) return { set: 0, refused: !(await setNotifications([], allIds())) };
  const permission = await notificationPermission();
  if (permission !== 'granted') return { blocked: permission, refused: !(await setNotifications([], allIds())) };
  const words = reminderWords();
  const plan = planReminders({
    now: new Date(), times: effectiveTimes(settings), checkInsToday: checkInsToday || 0,
    days: CONFIG.reminders.maxDays, maxPending: CONFIG.reminders.maxPending, firstId: CONFIG.reminders.firstId, easeOff: true,
  });
  // After two days without the app, the softer words (rem.away): no catching up, nothing owed.
  const ok = await setNotifications(plan.map((p) => ({ id: p.id, at: p.at, title: words.title, body: p.away ? words.away : words.body })), allIds());
  return { set: plan.length, refused: !ok };
}

// The check-in reminders already on the lock screen, which hold the person's own words. With `all`, for Delete
// everything, the ones with fixed words too: the circle's, the appointment's, and the one to check in on someone.
export function takeBackReminders(all) {
  const { testId, circleIds, visitId, followId } = CONFIG.reminders;
  return inTurn(() => takeBackShown(allIds().concat(testId, all ? circleIds.concat(visitId, followId) : [])));
}

export async function sendTestReminder() {
  const words = reminderWords();
  const at = new Date(Date.now() + CONFIG.reminders.testDelayMs);
  await setNotifications([{ id: CONFIG.reminders.testId, at, title: words.title, body: words.body }], [CONFIG.reminders.testId]);
}
