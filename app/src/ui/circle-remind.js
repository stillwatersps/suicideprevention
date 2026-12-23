// "Remind me each day to share with my circle" (in My circle). It is off until turned on, and it is
// only for the person: the phone shows "Tidelight" and "A reminder you set.", never a name, a feeling,
// or the circle, and the circle is told nothing. The phone holds the next three (CONFIG.reminders.
// circleIds), set again each time the app opens. It turns off when the circle is emptied, by removing
// everyone or by Delete everything. Words are in the page (extras.*.html).
import { CONFIG } from '../core/config.js';
import { store } from '../core/device-storage.js';
import { state, save } from './state.js';
import { onceWords } from './once.js';
import { notificationPermission, requestNotificationPermission, setNotifications, inTurn } from './device.js';
import { planCircleReminders, cleanTime } from '../logic/circle-remind.js';
import { readClean } from '../logic/clean.js';
import { $ } from '../core/dom.js';

const IDS = CONFIG.reminders.circleIds;
const word = (name) => { const el = $('.app-circle-remind-words .app-circle-remind-' + name); return el ? el.textContent.trim() : ''; };

async function hasPeople() {
  return (await readClean(store, 'circle')).people.length > 0;
}
function say(text) { const note = $('.app-circle-remind-note'); if (note) note.textContent = text; }
// "On" is only said when the phone will ring. Notifications may have been turned off in its Settings since, or never asked for
// on this phone, when the time came in a backup file. The time chosen is kept either way.
let allowed = false; // what the phone said when its reminders were last put in line
async function sayState() {
  const permission = state.settings.circleRemindAt ? await notificationPermission() : '';
  if (permission === 'granted' && !allowed) await sync(); // allowed since, in Settings
  const at = cleanTime(state.settings.circleRemindAt);
  if (at && permission === 'granted') say(word('on').replace('{time}', () => at));
  else say(word(at && permission === 'denied' ? 'denied' : 'offline'));
}
// Puts the phone's reminders in line with the setting, without asking for permission.
const sync = () => inTurn(setFromSetting);
async function setFromSetting() {
  allowed = (await notificationPermission()) === 'granted';
  const at = cleanTime(state.settings.circleRemindAt);
  if (!at || !allowed || !(await hasPeople())) { await setNotifications([], IDS); return; }
  const words = onceWords();
  await setNotifications(planCircleReminders(new Date(), at, IDS).map((r) => ({ id: r.id, at: r.at, title: words.title, body: words.body })), IDS);
}
async function turnOff() {
  if (state.settings.circleRemindAt) await save('settings', { circleRemindAt: null });
  await inTurn(() => setNotifications([], IDS));
}

export function initCircleRemind() {
  const input = $('#app-circle-remind');
  if (!input) return;
  const words = $('.app-circle-remind-words');
  if (words) words.classList.add('ci-off');
  const at = cleanTime(state.settings.circleRemindAt);
  if (at) input.value = at;
  sayState();
  $('.app-circle-remind-set').addEventListener('click', async () => {
    const time = cleanTime(input.value);
    if (!time) { input.focus(); return; }
    if (!(await hasPeople())) { say(word('nobody')); return; }
    let permission = await notificationPermission();
    if (permission !== 'granted' && permission !== 'denied') permission = await requestNotificationPermission();
    if (permission !== 'granted') { say(word('denied')); return; }
    await save('settings', { circleRemindAt: time });
    await sync();
    sayState();
  });
  $('.app-circle-remind-off').addEventListener('click', async () => { await turnOff(); sayState(); });
  // With no reminder set there is nothing to turn off, and nothing to ask the phone for.
  document.addEventListener('tidelight-circle-changed', async () => { if (state.settings.circleRemindAt && !(await hasPeople())) { await turnOff(); sayState(); } });
  window.addEventListener('tidelight-erased', async () => { await turnOff(); sayState(); });
  document.addEventListener('tidelight-moved', () => { if (state.settings.circleRemindAt) sayState(); });
  sync();
}
