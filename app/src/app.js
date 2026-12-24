// Tidelight phone app layer for the Daily check-in. Draft, not reviewed.
// Runs only in the app's copy of the page (app/www), never on the website.
// - Saves the check-in on this phone only (Capacitor Preferences; browser storage when tried in a
//   desktop browser). Nothing is ever sent to Tidelight.
// - Asks for a date of birth once, keeps only the age group, and forgets the date.
// - Shares one entry through the phone's own share sheet, only when the person taps Share.
// - Keeps a line per check-in (time of day, feeling, needs) on this phone, and shares a day's or
//   a week's lines the same way, only when the person taps Share.
// - Check-in reminders moved to the redesign (src/ui/reminders.js): one per check-in time, off
//   until turned on, shown by the phone itself.
// - "Places that are hard for me" (idea E1): the person's own places, people, dwell time, and
//   message, kept on this phone and watched by the phone itself. Off until turned on.
// Every word it shows is already in the page, from app/src/text/*.html.
import { Share } from '@capacitor/share';
import { Capacitor } from '@capacitor/core';
// Places that are hard for me (idea E1): the phone side and the pure logic. A draft.
import { Tidelight, pickContact } from './native.js';
import './extras.js'; // Hope box and My circle, in their own file
import { initRedesign } from './redesign.js'; // tabs, onboarding, streaks, meditation
import { store, erasing } from './core/device-storage.js';
import { initErase } from './ui/erase.js';
import { wordsGone } from './ui/forget-typing.js'; // after words are taken away, the phone's own Undo can't bring them back
import { isLocked } from './ui/lock.js';
import { devLog } from './core/dev.js';
import { yesterdayNoon } from './logic/missed.js';
import { cleanStored, readClean } from './logic/clean.js';
import { CONFIG } from './core/config.js';
import { samePhone, callable } from './logic/phone.js';
import { unforced } from './logic/reminder-words.js';
import { stayPut, drawNumber } from './ui/components.js';
import { REMOVES } from './ui/repeat-tap.js';
import { lockOlderLayout } from './older-lock.js';
import { fill, MAX_PLACES, MAX_PEOPLE, DWELL_CHOICES, defaultPlacesConfig, newId, joinNames } from './logic.js';
import { $, $$ } from './core/dom.js';

const STATE_KEY = 'tidelight.checkin.v1';
const GROUP_KEY = 'tidelight.agegroup.v1';
const TEXT_KEY = 'tidelight.textsize.v1';
const LOG_KEY = 'tidelight.log.v1';
const PLACES_KEY = 'tidelight.places.v1';
const GROUPS = ['child', 'teen', 'young', 'adult', 'older'];

const native = Capacitor.isNativePlatform();

// ---- Storage on this phone only, through the app's one storage layer (core/storage.js).
const load = (key) => store.getRaw(key);
const save = (key, value) => store.setRaw(key, value);
// Saves without anything on screen waiting for it. A failure has already been reported, and is tried again.
const keep = (key, value) => { save(key, value).catch(() => {}); };

// Age in whole years on a given day. Exported for the tests.
export function ageOn(birth, today) {
  let age = today.getFullYear() - birth.getFullYear();
  const m = today.getMonth() - birth.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) age -= 1;
  return age;
}
export function groupFor(age) {
  if (age < 13) return 'child';
  if (age < 18) return 'teen';
  if (age < 25) return 'young';
  if (age < 65) return 'adult';
  return 'older';
}
// Which of the four daily check-ins a time of day belongs to. Exported for the tests.
export function slotFor(date) {
  const hour = date.getHours();
  if (hour >= 5 && hour < 11) return 'morning';
  if (hour >= 11 && hour < 14) return 'midday';
  if (hour >= 14 && hour < 18) return 'afternoon';
  return 'evening';
}

// See the comment where the newer screens are started. Kept for this run of the app only.
const OLDER_LAYOUT_KEY = 'tidelight.older-layout';
// Takes the newer screens' marks off the page, so their half-built parts are hidden and the page's
// own layout shows. Used only when the page can't be reloaded.
function leaveNewerScreens() {
  const root = document.documentElement;
  ['tl', 'tl-full', 'tl-reduce', 'tl-style-calm', 'tl-style-straightforward'].forEach((name) => root.classList.remove(name));
  root.hidden = false;
}

// What the phone's own question says, from the words on the page.
const lockReason = () => { const word = document.querySelector('[data-word="lock.reason"]'); return word ? word.textContent : 'Tidelight'; };

// True when one of the newer screens (or onboarding) is on the page and the tab bar has its tabs.
function newerScreensAreShowing() {
  const showing = (el) => !el.hidden && el.getClientRects().length > 0;
  const screen = Array.from(document.querySelectorAll('#tl-app .tl-screen, #tl-onboarding, #tl-lock')).some(showing);
  return screen && document.querySelectorAll('#tl-tabbar .tl-tab').length >= 2;
}

function start() {
  const api = window.TidelightCheckIn;
  const body = $('.ci-body');
  if (!api || !body) return;
  document.documentElement.classList.add('app');
  // As much as a field takes, so that what is typed is what is kept. Something longer from before stays whole.
  [['#ci-entry', CONFIG.stored.entry], ['#app-places-message', CONFIG.stored.message], ['.ci-body textarea:not([maxlength]):not(#app-share-text)', CONFIG.stored.line]]
    .forEach(([boxes, most]) => $$(boxes).forEach((box) => { if (box.maxLength < 0) box.maxLength = most; }));

  // ---- Age setup.
  const ageBox = $('#app-age');
  const dateInput = $('#app-birth-date');
  const problem = $('.app-age-problem');
  let group = null;

  const askPart = $('.app-age-ask');
  const confirmPart = $('.app-age-confirm');
  let pending = null;

  // Show everything meant for one age group, and hide the others: the box at the top of Today,
  // the card in today's results, and the list of what the app does for that age.
  function applyGroup(which) {
    $$('[data-age-group]').forEach((el) => el.classList.toggle('ci-off', el.getAttribute('data-age-group') !== which));
    const name = $('.app-group-names [data-age-group="' + which + '"]');
    $$('.app-group-name').forEach((el) => { el.textContent = name ? name.textContent : ''; });
  }

  // Larger text: on by default for 65 and over, and anyone can change it.
  let largeText = false;
  function applyText() {
    document.documentElement.classList.toggle('app-large-text', largeText);
    // For this visit only, for the website's pages inside the app, which can't read what is saved (app-return.js).
    try { if (largeText) window.sessionStorage.setItem('tidelight.text-large', '1'); else window.sessionStorage.removeItem('tidelight.text-large'); } catch (e) { /* those pages use the phone's size */ }
  }
  $('.app-text-toggle').addEventListener('click', async (event) => {
    largeText = !largeText;
    stayPut(event.currentTarget, applyText);
    keep(TEXT_KEY, largeText ? 'large' : 'regular');
  });

  function askAge(on) {
    document.documentElement.classList.toggle('app-asking-age', on);
    ageBox.classList.toggle('ci-off', !on);
    askPart.classList.remove('ci-off');
    confirmPart.classList.add('ci-off');
    pending = null;
    if (on) { dateInput.value = ''; problem.classList.add('ci-off'); ageBox.focus(); }
  }
  // "Please enter a date in the past" goes as soon as the date is changed, not at the next tap.
  dateInput.addEventListener('input', () => problem.classList.add('ci-off'));
  $('.app-age-save').addEventListener('click', () => {
    const value = dateInput.value;
    const birth = value ? new Date(value + 'T12:00:00') : null;
    const today = new Date();
    if (!birth || isNaN(birth) || birth > today || ageOn(birth, today) > 120) {
      problem.classList.remove('ci-off');
      dateInput.focus();
      return;
    }
    pending = groupFor(ageOn(birth, today));
    dateInput.value = ''; // The date itself is never stored.
    // Ask the person to check the group before anything is kept, because the right group matters.
    applyGroup(pending);
    askPart.classList.add('ci-off');
    confirmPart.classList.remove('ci-off');
    confirmPart.focus();
  });
  $('.app-age-redo').addEventListener('click', () => {
    applyGroup(group);
    askAge(true);
    dateInput.focus();
  });
  $('.app-age-yes').addEventListener('click', async () => {
    if (!pending) return;
    const first = group === null;
    group = pending;
    keep(GROUP_KEY, group);
    if (first || (await load(TEXT_KEY)) === null) {
      largeText = group === 'older';
      applyText();
    }
    applyGroup(group);
    askAge(false);
    $('#page-title').scrollIntoView({ block: 'start' });
  });
  $('.app-age-change').addEventListener('click', () => { askAge(true); ageBox.scrollIntoView({ block: 'start' }); });
  // "Enter my date of birth again" was left without an answer: the age group already saved stays.
  document.addEventListener('tidelight-age-left', () => { if (group) askAge(false); });

  // ---- Saving: whenever something changes, keep a copy on this phone.
  let lastSaved = '';
  // Nothing is written until what was saved has been read: a save in those first moments (the app
  // hidden as it opens) would put an empty copy over the journal and the lists.
  let loaded = false;
  async function persist() {
    if (!loaded) return;
    const json = JSON.stringify(api.getState());
    if (json === lastSaved) return;
    lastSaved = json;
    await save(STATE_KEY, json);
  }
  let timer = null;
  // Saving by itself, with nobody waiting for it. A failure has already been reported by the storage layer.
  const quietly = () => { persist().catch(() => {}); };
  function soon() { clearTimeout(timer); timer = setTimeout(quietly, 250); }
  body.addEventListener('click', soon, true);
  body.addEventListener('change', soon, true);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') quietly(); else renderLog(); /* a new day may have started */ });

  // ---- Share one entry through the phone's share sheet.
  const panel = $('#app-share-panel');
  const shareText = $('#app-share-text');
  const intro = $('#app-share-intro');
  // An optional last line for the person who receives it: what they can do if they are worried.
  const worry = $('#app-share-worry');
  const copied = $('.app-share-copied');
  let returnTo = null;
  function openShare(text, from) {
    returnTo = from;
    window.TidelightCheckIn.fill(shareText, text);
    intro.checked = false;
    if (worry) worry.checked = false; // never added unless the person asks, each time
    copied.classList.add('ci-off');
    panel.classList.remove('ci-off');
    // At once, just below the pinned crisis strip: a smooth scroll stops part-way when a phone is touched,
    // and the panel's heading used to land behind the strip.
    const strip = document.querySelector('.crisis-bar');
    const below = strip && getComputedStyle(strip).position !== 'static' ? strip.getBoundingClientRect().bottom : 0;
    window.scrollTo({ top: Math.max(0, panel.getBoundingClientRect().top + window.scrollY - below - 8), behavior: 'instant' });
    panel.focus({ preventScroll: true });
  }
  function closeShare() {
    shareText.value = ''; // a copy of an entry, out of sight, would outlast the entry
    panel.classList.add('ci-off');
    if (returnTo) returnTo.focus();
  }
  // After Quick exit nothing the person had open is left on the page, the words to share included.
  const putShareAway = () => { if (shareText.value) wordsGone(); shareText.value = ''; returnTo = null; panel.classList.add('ci-off'); };
  document.addEventListener('tidelight-back-from-exit', putShareAway);
  // Nor once the person has moved on, or taken away what the words were copied from. The panel is under every tab.
  document.addEventListener('tidelight-moved', putShareAway);
  document.addEventListener('click', (event) => { if (event.target.closest(REMOVES + ', .ci-tabs a')) putShareAway(); });
  // Nor after Delete everything: an open panel still held the check-ins, ready to send.
  window.addEventListener('tidelight-erased', putShareAway);
  function textOf(button) {
    const kind = button.getAttribute('data-share');
    if (kind === 'result') {
      const feeling = $('.ci-fill-feeling').textContent.trim();
      return feeling ? $('.app-share-feeling-text').textContent.trim() + ' ' + feeling : '';
    }
    const entry = button.closest('.ci-entry');
    if (entry) {
      return ['.ci-entry-prompt', '.ci-entry-text'].map((s) => $(s, entry).textContent.trim()).filter(Boolean).join('\n\n');
    }
    const item = button.closest('.ci-item');
    return item ? $('.ci-item-text', item).textContent.trim() : '';
  }
  document.addEventListener('click', (event) => {
    const button = event.target.closest('.app-share');
    if (!button) return;
    const text = textOf(button);
    if (text) openShare(text, button);
  });
  $('.app-share-cancel').addEventListener('click', closeShare);
  $('.app-share-go').addEventListener('click', async () => {
    let text = shareText.value.trim();
    if (!text) { shareText.focus(); return; }
    if (intro.checked) text = $('.app-share-intro-text').textContent.trim() + '\n\n' + text;
    if (worry && worry.checked) text = text + '\n\n' + $('.app-share-worry-text').textContent.trim();
    try {
      if (native) await Share.share({ text });
      else if (navigator.share) await navigator.share({ text });
      else { await navigator.clipboard.writeText(text); copied.classList.remove('ci-off'); return; }
      closeShare();
    } catch (e) {
      // Cancelled in the share sheet: leave the panel open so nothing is lost.
    }
  });

  // ---- Today's check-ins: one line per check-in, filed by the time of day, kept on this phone.
  const lang = document.documentElement.lang || 'en';
  let log = [];
  const word = (sel) => { const el = $(sel); return el ? el.textContent.trim() : ''; };
  const slotName = (slot) => { const el = $$('.app-slot').find((one) => one.getAttribute('data-slot') === slot); return el ? el.textContent.trim() : slot; };
  function timeOf(date) {
    try { return date.toLocaleTimeString(lang, { hour: 'numeric', minute: '2-digit' }); } catch (e) { return ''; }
  }
  function dayOf(date) {
    try { return date.toLocaleDateString(lang, { weekday: 'long', month: 'long', day: 'numeric' }); } catch (e) { return date.toDateString(); }
  }
  function sameDay(a, b) {
    return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
  }
  function lineFor(item) {
    const parts = [];
    if (item.feeling) parts.push(word('.app-log-feeling-text') + ' ' + item.feeling);
    if (item.needs && item.needs.length) parts.push(word('.app-log-needs-text') + ' ' + item.needs.join(', '));
    if (item.tags && item.tags.length) parts.push(item.tags.join(', '));
    // An entry from an older backup may not say its part of the day, or hold only its time.
    const when = slotName(item.slot || slotFor(new Date(item.t))) + ', ' + timeOf(new Date(item.t));
    return parts.length ? when + ': ' + parts.join('. ') + '.' : when + '.';
  }
  function renderLog() {
    const list = $('.app-log');
    if (!list) return;
    list.textContent = '';
    const today = new Date();
    const todays = log.filter((item) => sameDay(new Date(item.t), today));
    todays.forEach((item) => {
      const li = document.createElement('li');
      li.className = 'ci-item';
      const text = document.createElement('span');
      text.className = 'ci-item-text';
      window.TidelightCheckIn.write(text, lineFor(item));
      // One check-in can be taken out by itself, without "Delete everything".
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.className = 'app-log-remove';
      remove.textContent = word('.app-log-remove-text');
      remove.addEventListener('click', () => { removeCheckIn(item.t); const title = $('#app-log-title'); if (title) { title.setAttribute('tabindex', '-1'); title.focus(); } });
      li.append(text, ' ', remove);
      list.appendChild(li);
    });
    $('.app-log-empty').classList.toggle('ci-off', todays.length > 0);
  }
  async function saveLog() { await save(LOG_KEY, JSON.stringify(log)); }
  // Takes one check-in's words off the phone. The day stays marked on the calendar and in the
  // streak, which hold no words; the page says so.
  async function removeCheckIn(t) {
    const gone = log.find((item) => item.t === t);
    if (!gone) return false;
    log = log.filter((item) => item.t !== t);
    renderLog();
    // The Daily check-in's own page still holds the feeling and the needs last chosen there. They go with it.
    const daily = (item) => item.kind !== 'quick';
    const lastDaily = daily(gone) && !log.some((item) => daily(item) && item.t > gone.t);
    if (lastDaily && api.forgetChoices) api.forgetChoices();
    const saved = Promise.all([saveLog(), lastDaily ? persist() : null]);
    window.dispatchEvent(new CustomEvent('tidelight-checkin-removed'));
    // The list follows at once. "Removed" is said only when it is off the phone too; true means it is.
    try { await saved; } catch (e) { return false; }
    const note = $('.app-log-removed');
    if (note) note.classList.remove('ci-off');
    return true;
  }
  // The page's own script records the check-in on this same click. This runs after it.
  document.addEventListener('click', (event) => {
    if (!event.target.closest('.ci-finish')) return;
    const current = api.getState();
    const needs = $$('#ci-step-need input:checked').map((input) => {
      const spans = input.parentNode.querySelectorAll('span:not(.ci-light)');
      return spans.length ? spans[spans.length - 1].textContent.trim() : input.value;
    });
    if (!current.feelingLabel && !needs.length) return;
    const now = new Date();
    log.push({ t: now.toISOString(), slot: slotFor(now), feeling: current.feelingLabel || '', needs });
    renderLog();
    // The rest of the app hears about the check-in at once, however long the phone takes to save it.
    keep(LOG_KEY, JSON.stringify(log));
    window.dispatchEvent(new CustomEvent('tidelight-checkin', { detail: { t: now.toISOString(), kind: 'daily', feeling: current.feeling || '' } }));
  });
  // The redesign's quick check-in: a mood, optional tags, and a note, kept the same way.
  // With `yesterday`, from the welcome back on Home, it is kept at midday yesterday and marked late.
  async function addQuickCheckIn(entry) {
    const now = entry.yesterday ? yesterdayNoon(new Date()) : new Date();
    const item = { t: now.toISOString(), slot: slotFor(now), feeling: entry.moodLabel, needs: [], kind: 'quick', mood: entry.mood, tags: entry.tags || [], note: entry.note || '' };
    if (entry.yesterday) item.late = true;
    log.push(item);
    log.sort((a, b) => (a.t < b.t ? -1 : a.t > b.t ? 1 : 0));
    if (api.addCheckIn) api.addCheckIn(now);
    renderLog();
    // The rest of the app hears about it at once, so a very low check-in makes the day quiet, and today's
    // list is right, even while a slow phone is still saving. Both saves are tried, whatever the other does.
    const saves = Promise.allSettled([saveLog(), persist()]);
    window.dispatchEvent(new CustomEvent('tidelight-checkin', { detail: { t: now.toISOString(), kind: 'quick', mood: entry.mood, late: Boolean(entry.yesterday) } }));
    const failed = (await saves).find((one) => one.status === 'rejected');
    if (failed) throw failed.reason;
  }
  const todaysLog = () => { const today = new Date(); return log.filter((item) => sameDay(new Date(item.t), today)); };
  // Delete everything: the log, the places and the people go from memory at once, and the rest of the app hears
  // about it (`tidelight-erased`). src/ui/erase.js says "deleted" only when the phone has confirmed it.
  initErase(() => {
    log = [];
    renderLog();
    keep(LOG_KEY, '[]');
    places = defaultPlacesConfig($('.app-places-message-default').textContent.trim());
    keep(PLACES_KEY, JSON.stringify(places));
    renderPlaces();
    quietly();
  });
  // The phone keeps its own copy of the places and the people, for watching them. A phone without that part of
  // the app (Android) has no copy.
  erasing.part('places', async () => {
    try { placesStatus = Object.assign(placesStatus || {}, await Tidelight.setPlaces({ config: nativeConfig() })); } catch (e) { return Boolean(e && e.code === 'UNIMPLEMENTED'); }
    renderPlaces();
    return true;
  });
  // A day's or a week's check-ins as plain text, which the person reads and can change first.
  function summary(days) {
    const now = new Date();
    const from = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (days - 1));
    const items = log.filter((item) => new Date(item.t) >= from);
    const lines = [word('.app-sum-title') + (days === 1 ? ', ' + dayOf(now) : '')];
    if (!items.length) lines.push(word('.app-sum-none'));
    let lastDay = null;
    items.forEach((item) => {
      const date = new Date(item.t);
      if (days > 1 && (!lastDay || !sameDay(lastDay, date))) { lines.push('', dayOf(date)); lastDay = date; }
      lines.push(lineFor(item));
    });
    lines.push('', word('.app-sum-footer'));
    return lines.join('\n');
  }
  $$('.app-share-days').forEach((button) => {
    button.addEventListener('click', () => openShare(summary(Number(button.getAttribute('data-days')) || 1), button));
  });
  // "Send my check-ins to my circle": the same words as Share, ready in the share panel, where the
  // person reads and can change them, then "Send to my circle" opens one message to everyone in it.
  const circleEmpty = $('.app-circle-days-empty');
  if (circleEmpty) circleEmpty.classList.add('ci-off');
  $$('.app-circle-days').forEach((button) => {
    button.addEventListener('click', () => {
      const anyone = document.querySelectorAll('.app-circle-person').length > 0;
      if (circleEmpty) circleEmpty.classList.toggle('ci-off', anyone);
      if (anyone) openShare(summary(Number(button.getAttribute('data-days')) || 1), button);
    });
  });

  // ---- Places that are hard for me (idea E1). Off until turned on; the app suggests no places.
  const placesBox = $('.app-places');
  const placesOn = $('.app-places-on');
  const placesSetup = $('.app-places-setup');
  const placeWords = {};
  $$('.app-places-words [data-word]').forEach((el) => { placeWords[el.getAttribute('data-word')] = el.textContent.trim(); });
  const mapWords = {};
  Object.keys(placeWords).forEach((key) => {
    if (key.startsWith('map')) mapWords[key.slice(3, 4).toLowerCase() + key.slice(4)] = placeWords[key];
  });
  let places = defaultPlacesConfig($('.app-places-message-default').textContent.trim());
  let placesStatus = null;
  const dwellSelect = $('.app-dwell');
  const placesStatusLine = $('.app-places-status');
  $('.app-places-web').classList.toggle('ci-off', native);
  $('.app-places-notif').classList.add('ci-off');

  function nativeConfig() {
    return {
      enabled: places.enabled,
      dwellMinutes: places.dwellMinutes,
      countdownSeconds: places.countdownSeconds,
      message: places.message,
      showPlaceOnLockScreen: places.showPlaceOnLockScreen,
      places: places.places.map((p) => ({ id: p.id, name: p.name, latitude: p.latitude, longitude: p.longitude, radius: p.radius })),
      contacts: places.contacts.map((c) => ({ name: c.name, phone: callable(c.phone) || c.phone })), // the address a message goes to
      words: {
        title: placeWords.notifTitle, body: placeWords.notifBody, bodyWithPlace: placeWords.notifBodyWithPlace,
        okay: placeWords.notifOkay, send: placeWords.notifSend, call988: placeWords.notifCall988, call911: placeWords.notifCall911,
      },
    };
  }
  function renderPlaces() {
    placesOn.checked = places.enabled;
    placesSetup.classList.toggle('ci-off', !places.enabled);
    const list = $('.app-places-list');
    list.textContent = '';
    const template = $('.app-place-template');
    places.places.forEach((place) => {
      const item = template.content.firstElementChild.cloneNode(true);
      $('.app-place-name', item).textContent = place.name;
      $('.app-place-radius', item).textContent = fill(placeWords.radiusText, { meters: Math.round(place.radius) });
      $('.app-place-edit', item).addEventListener('click', () => editPlace(place));
      $('.app-place-remove', item).addEventListener('click', async () => {
        places.places = places.places.filter((other) => other.id !== place.id);
        await applyPlaces();
        $('.app-place-add').focus();
      });
      list.appendChild(item);
    });
    $('.app-places-empty').classList.toggle('ci-off', places.places.length > 0);
    $('.app-places-full').classList.toggle('ci-off', places.places.length < MAX_PLACES);
    $('.app-place-add').disabled = places.places.length >= MAX_PLACES;

    const people = $('.app-people-list');
    people.textContent = '';
    const personTemplate = $('.app-person-template');
    places.contacts.forEach((contact) => {
      const item = personTemplate.content.firstElementChild.cloneNode(true);
      $('.app-person-name', item).textContent = contact.name;
      drawNumber($('.app-person-phone', item), contact.phone);
      $('.app-person-remove', item).addEventListener('click', async () => {
        places.contacts = places.contacts.filter((other) => other !== contact);
        await applyPlaces();
        $('.app-person-add').focus();
      });
      people.appendChild(item);
    });
    $('.app-people-empty').classList.toggle('ci-off', places.contacts.length > 0);
    $('.app-people-full').classList.toggle('ci-off', places.contacts.length < MAX_PEOPLE);
    $('.app-person-add').disabled = places.contacts.length >= MAX_PEOPLE;
    renderPeopleImport();

    dwellSelect.value = String(places.dwellMinutes);
    $('.app-places-lock').checked = places.showPlaceOnLockScreen;
    window.TidelightCheckIn.fill($('.app-places-message'), places.message);
    renderPlacesStatus();
  }
  function renderPlacesStatus() {
    // On a phone that can't watch places, only that is said: the line on permission promises they "can be noticed".
    const cannot = Boolean(native && placesStatus && placesStatus.monitoringAvailable === false);
    const auth = placesStatus ? placesStatus.locationAuthorization : 'notDetermined';
    $$('.app-places-perm-state [data-auth]').forEach((el) => el.classList.toggle('ci-off', cannot || el.getAttribute('data-auth') !== auth));
    $('.app-places-allow').classList.toggle('ci-off', !native || cannot || auth === 'always' || auth === 'denied' || auth === 'restricted');
    $('.app-places-notif').classList.toggle('ci-off', !(placesStatus && placesStatus.notificationAuthorization === 'denied'));
    $('.app-dwell-test').classList.toggle('ci-off', !(placesStatus && placesStatus.debugBuild));
    $('.app-places-test').classList.toggle('ci-off', !(placesStatus && placesStatus.debugBuild && places.places.length));
    $('.app-places-unavailable').classList.toggle('ci-off', !cannot);
    if (!places.enabled) placesStatusLine.textContent = placeWords.off;
    else if (!places.places.length) placesStatusLine.textContent = placeWords.watchingNone;
    else if (cannot) placesStatusLine.textContent = '';
    else placesStatusLine.textContent = fill(placeWords.watching, { count: placesStatus && native ? placesStatus.monitoredCount : places.places.length });
  }
  async function applyPlaces() {
    keep(PLACES_KEY, JSON.stringify(places)); // the phone hears about the change whatever becomes of the save
    // An alert that was answered and left open goes with its place. One still waiting for an answer never goes for this.
    if (alertInfo && alertAnswered() && !(places.enabled && places.places.some((place) => place.id === alertInfo.placeId))) putAlertAway();
    // The lists follow at once. Drawn only after the phone had answered, a second tap on Remove took out the next person.
    renderPlaces();
    try { placesStatus = Object.assign(placesStatus || {}, await Tidelight.setPlaces({ config: nativeConfig() })); } catch (e) { /* keep the last status */ }
    if (native && places.enabled) {
      // A phone without this part of the app (Android, so far) must still redraw the list below.
      try {
        const asked = await Tidelight.requestNotificationPermission();
        if (placesStatus) placesStatus.notificationAuthorization = asked.granted ? 'authorized' : 'denied';
      } catch (e) { /* keep the last status */ }
    }
    renderPlaces();
  }
  async function refreshPlacesStatus() {
    // On a phone that can't answer (the Android app has no places support yet), say plainly that places
    // can't be watched here, rather than show nothing and let the person think they are watched.
    try { placesStatus = await Tidelight.getStatus(); } catch (e) { placesStatus = native ? { monitoringAvailable: false, monitoredCount: 0 } : null; }
    renderPlacesStatus();
  }
  placesOn.addEventListener('change', async () => {
    places.enabled = placesOn.checked;
    await applyPlaces();
    if (places.enabled && native) {
      const auth = placesStatus && placesStatus.locationAuthorization;
      if (auth === 'notDetermined' || auth === 'whenInUse') { try { placesStatus = await Tidelight.requestLocationPermission(); } catch (e) { /* keep the last status */ } renderPlacesStatus(); }
    }
  });
  $('.app-places-allow').addEventListener('click', async () => {
    try { placesStatus = await Tidelight.requestLocationPermission(); } catch (e) { /* keep the last status */ }
    renderPlacesStatus();
  });
  // Where the crisis strip ends on screen, in points, for a screen of the phone's own laid over the page.
  function stripBottom() {
    const strip = $('.crisis-bar');
    return strip ? Math.max(0, Math.round(strip.getBoundingClientRect().bottom)) : 0;
  }
  async function editPlace(existing) {
    // The map opens below the crisis strip, so the strip stays on screen while it is open.
    const options = { words: mapWords, radius: existing ? existing.radius : 200, top: stripBottom() };
    if (existing) Object.assign(options, { name: existing.name, latitude: existing.latitude, longitude: existing.longitude });
    let picked;
    try { picked = await Tidelight.pickPlace(options); } catch (e) { picked = { cancelled: true }; }
    if (!picked || picked.cancelled || isLocked()) return; // locked meanwhile: whoever answered may not be the person
    picked.name = unforced(picked.name || '');
    if (existing) {
      Object.assign(existing, { name: picked.name, latitude: picked.latitude, longitude: picked.longitude, radius: picked.radius });
    } else {
      places.places.push({ id: newId(), name: picked.name, latitude: picked.latitude, longitude: picked.longitude, radius: picked.radius });
    }
    await applyPlaces();
    const again = existing && document.querySelectorAll('.app-places-list .app-place-edit')[places.places.indexOf(existing)];
    if (again) again.focus(); // the list was drawn again: back to the same place's button
  }
  $('.app-place-add').addEventListener('click', () => { if (places.places.length < MAX_PLACES) editPlace(null); });
  $('.app-person-add').addEventListener('click', async () => {
    if (places.contacts.length >= MAX_PEOPLE) return;
    const picked = await pickContact();
    if (picked.cancelled || !picked.phone || isLocked()) return;
    places.contacts.push({ name: picked.name || picked.phone, phone: picked.phone });
    await applyPlaces();
  });
  // The people in My circle can be added here in one tap, and My circle can add these (src/extras.js).
  // Each list stays the person's own: adding copies names and numbers on this phone, and tells nobody.
  async function circlePeople() {
    const list = (await readClean(store, 'circle')).people;
    return list.filter((p) => !places.contacts.some((mine) => samePhone(mine.phone, p.phone)));
  }
  async function renderPeopleImport() {
    $('.app-people-import').classList.toggle('ci-off', places.contacts.length >= MAX_PEOPLE || (await circlePeople()).length === 0);
  }
  $('.app-people-import').addEventListener('click', async () => {
    (await circlePeople()).forEach((p) => {
      // Looked at again here: a second tap may have added them while the list was being read.
      if (places.contacts.length < MAX_PEOPLE && !places.contacts.some((mine) => samePhone(mine.phone, p.phone))) places.contacts.push({ name: p.name || p.phone, phone: p.phone });
    });
    await applyPlaces();
    $('.app-person-add').focus();
  });
  document.addEventListener('tidelight-circle-changed', renderPeopleImport);
  dwellSelect.addEventListener('change', () => {
    const minutes = Number(dwellSelect.value);
    places.dwellMinutes = DWELL_CHOICES.indexOf(minutes) >= 0 || minutes === 1 ? minutes : 20;
    applyPlaces();
  });
  $('.app-places-test-enter').addEventListener('click', async () => {
    if (places.places.length) { try { await Tidelight.debugEnterPlace({ placeId: places.places[0].id }); } catch (e) { /* not a test build */ } }
  });
  $('.app-places-lock').addEventListener('change', (event) => { places.showPlaceOnLockScreen = event.target.checked; applyPlaces(); });
  let messageTimer = null;
  $('.app-places-message').addEventListener('input', (event) => {
    places.message = event.target.value;
    clearTimeout(messageTimer);
    messageTimer = setTimeout(applyPlaces, 600);
  });
  try { Tidelight.addListener('statusChange', (status) => { placesStatus = Object.assign(placesStatus || {}, status); renderPlacesStatus(); }); } catch (e) { /* web */ }

  // ---- The alert screen: the person has stayed at one of their places for the dwell time.
  const alertBox = $('.app-place-alert');
  alertBox.classList.add('ci-off');
  let alertInfo = null;
  let before = null; // where the person was when the alert opened
  const screenOn = () => $('.tl-screen:not([hidden])');
  let countdown = null;
  let secondsLeft = 0;
  let asking = 0; // the phone is being asked whether the alert still holds: the countdown waits
  const PATIENCE = 2900; // how long a phone that doesn't answer is waited for, in milliseconds
  let patience = PATIENCE;
  let alertsReady = false; // the places and the people have been read and the screens are drawn: an alert can be shown
  let toldEarly = null; // one the phone told of before that
  let messages = 0; // Messages is opening or open
  let sentAt = 0;
  let settled = null; // the alert "I'm okay" was tapped on, or whose message was sent
  const alertAnswered = () => alertBox.classList.contains('app-alert-answered');
  const sameVisit = (a, b) => Boolean(a && b) && a.placeId === b.placeId && a.since === b.since;
  function alertLine(selector, on) { $(selector, alertBox).classList.toggle('ci-off', !on); }
  // What became of the alert: the lines named are shown, and none of the others.
  const sayAnswer = (...shown) => {
    ['okay-done', 'opened', 'fallback', 'sent', 'cancelled', 'close-row'].forEach((name) => alertLine('.app-alert-' + name, shown.includes(name)));
    // Answered, the question goes, and the answer is where the person sees it, not under the tab bar.
    if (shown.includes('okay-done') || shown.includes('sent')) {
      alertLine('.app-alert-intro', false);
      $('.app-alert-names').textContent = '';
    }
    const said = shown.find(Boolean);
    if (said) $('.app-alert-' + said).scrollIntoView({ block: 'nearest', behavior: 'instant' });
  };
  function stopCountdown() { clearInterval(countdown); countdown = null; alertLine('.app-alert-countdown', false); }
  function showAlert(info, sendNow) {
    // One visit is one alert, whatever brings it: it isn't drawn again and its countdown doesn't start again. Send, tapped
    // on the notification, still opens Messages, unless that is open already or the alert has been answered.
    if (sameVisit(info, alertInfo)) {
      if (sendNow && !messages && !alertAnswered() && places.contacts.length) sendAlertMessage();
      return;
    }
    if (!alertInfo) before = { screen: screenOn(), top: window.scrollY, on: document.activeElement };
    alertInfo = info;
    alertBox.classList.remove('app-alert-answered');
    $('.app-alert-place').textContent = info.placeName || '';
    $('.app-alert-minutes').textContent = String(info.minutes != null ? info.minutes : places.dwellMinutes);
    const names = places.contacts.map((c) => c.name);
    $('.app-alert-names').textContent = joinNames(names, placeWords.and);
    const nobody = names.length === 0;
    alertLine('.app-alert-intro', !nobody);
    alertLine('.app-alert-nobody', nobody);
    $('.app-alert-send').disabled = nobody;
    sayAnswer();
    alertLine('.ci-step-buttons', true);
    alertBox.classList.remove('ci-off');
    alertBox.scrollIntoView({ block: 'start', behavior: 'instant' });
    // Someone may be typing: the keyboard goes, and the page gets its room back a moment later, with the alert elsewhere on it.
    const settle = () => requestAnimationFrame(() => requestAnimationFrame(() => {
      if (document.activeElement === alertBox && !alertAnswered()) alertBox.scrollIntoView({ block: 'start', behavior: 'instant' });
    }));
    ['tidelight-keyboard', 'resize'].forEach((name) => {
      window.addEventListener(name, settle);
      setTimeout(() => window.removeEventListener(name, settle), 1500);
    });
    alertBox.focus({ preventScroll: true });
    stopCountdown();
    // The phone finds out where it is now, once, so the message can say so. Nothing here waits for it.
    Tidelight.alertOpened().catch(() => {});
    if (nobody) return;
    if (sendNow && !messages) { sendAlertMessage(); return; }
    secondsLeft = places.countdownSeconds;
    $('.app-alert-seconds').textContent = String(secondsLeft);
    alertLine('.app-alert-countdown', true);
    countdown = setInterval(() => {
      if (asking || messages || document.visibilityState !== 'visible') return;
      secondsLeft = Math.max(0, secondsLeft - 1);
      $('.app-alert-seconds').textContent = String(secondsLeft);
      if (!secondsLeft) sendAtTheEnd();
    }, 1000);
  }
  // Nobody has tapped anything, so Messages opens by itself only once the phone has had the chance to say they have left.
  async function sendAtTheEnd() {
    const about = alertInfo;
    const due = await askPhone();
    if (alertInfo !== about || messages || alertAnswered() || document.visibilityState !== 'visible') return;
    if (due && due.none) putAlertAway(); else sendAlertMessage();
  }
  async function answerAlert(about, okay) {
    if (about && about.placeId) { try { await Tidelight.acknowledgeAlert({ placeId: about.placeId, okay }); } catch (e) { /* web */ } }
  }
  async function sendAlertMessage() {
    stopCountdown();
    if (messages && Date.now() - sentAt < 3000) return; // a second quick tap: the message is on its way
    sentAt = Date.now();
    const about = alertInfo; // another alert may take its place on the page while Messages is open
    let outcome;
    messages += 1;
    try {
      outcome = await Tidelight.composeMessage({ placeId: about ? about.placeId : null, message: places.message, linkLabel: placeWords.linkLabel });
    } catch (e) { outcome = { result: 'failed' }; }
    messages -= 1;
    const sent = outcome.result === 'sent';
    const unsent = outcome.result === 'cancelled' || outcome.result === 'failed';
    // Messages is open already, from an earlier Send or from before the phone loaded this page again: how that one ends is the
    // answer. And what was settled stays so: "I'm okay" tapped before Messages had opened, or a message that did go out.
    if (outcome.result === 'open' || (messages && !sent) || (unsent && sameVisit(settled, about))) return;
    if (sent) settled = about;
    if (sameVisit(alertInfo, about)) { // said before the phone is told, or an alert that is over could be put away without a word
      sayAnswer(sent && 'sent', unsent && 'cancelled', outcome.fallback && 'fallback', 'close-row');
      alertBox.classList.add('app-alert-answered');
    }
    await answerAlert(about);
  }
  $('.app-alert-send').addEventListener('click', () => { if (places.contacts.length) sendAlertMessage(); });
  $('.app-alert-okay').addEventListener('click', () => {
    stopCountdown();
    settled = alertInfo;
    answerAlert(alertInfo, true);
    alertLine('.ci-step-buttons', false);
    sayAnswer('okay-done', 'close-row');
    alertBox.classList.add('app-alert-answered');
    const said = $('.app-alert-okay-done'); // the buttons are gone, and focus with them
    said.tabIndex = -1;
    said.focus({ preventScroll: true });
  });
  // Off the page, words and all: which place it was, and who the people are, stay nowhere on it.
  function putAlertAway() {
    stopCountdown();
    alertBox.classList.add('ci-off');
    alertBox.classList.remove('app-alert-answered');
    ['.app-alert-place', '.app-alert-names'].forEach((sel) => { $(sel, alertBox).textContent = ''; });
    alertInfo = null;
  }
  // The person goes back to where they were: the alert sits at the end of the page, and going, it would leave them there.
  function backToPage() {
    putAlertAway();
    const { screen, top, on: was } = before || {};
    window.scrollTo({ top: screen === screenOn() ? top || 0 : 0, behavior: 'instant' });
    const on = [was, screenOn()].find((el) => el && el !== document.body && el.getClientRects().length);
    if (on) on.focus({ preventScroll: true });
  }
  $('.app-alert-close').addEventListener('click', backToPage);
  // One that has been answered goes with the rest of the page at Exit. One that hasn't stays, as it does over the app lock.
  document.addEventListener('tidelight-back-from-exit', () => { if (alertAnswered()) putAlertAway(); });
  // Delete everything takes the places and the people, so an alert about them goes too, answered or not.
  window.addEventListener('tidelight-erased', putAlertAway);
  // What the phone says is due: an alert, or a clear `none`. null when it can't say. The countdown waits meanwhile, for three
  // seconds at the most: a phone that was waited for once gets only a moment more, until it answers again.
  async function askPhone() {
    asking += 1;
    const due = await Promise.race([Tidelight.getPendingAlert(), new Promise((done) => { setTimeout(done, patience); })]).catch(() => null);
    asking -= 1;
    patience = due ? PATIENCE : 100;
    return due;
  }
  async function checkForAlert(sendNow) {
    // One on screen that waits for an answer is the one that was tapped: the phone told of it first.
    if (alertInfo && !alertAnswered()) { showAlert(alertInfo, sendNow); return; }
    const due = await askPhone();
    const info = due && (due.none || due.placeId) ? due : toldEarly;
    toldEarly = null;
    if (info && info.placeId) showAlert(info, sendNow);
  }
  // Back in the app, or the phone says that an alert is over: is the one on screen still true? The person may have left the
  // place meanwhile, and then their message must not open by itself. Only a clear `none` from the phone puts it away: never an
  // error or an empty answer, never while Messages is open.
  async function lookAgain() {
    if (messages || !alertsReady) return;
    const shown = alertInfo;
    const due = await askPhone();
    if (!due || messages || alertInfo !== shown) return;
    if (due.none) { if (shown && !alertAnswered()) backToPage(); } else if (due.placeId) showAlert(due, false);
  }
  try { Tidelight.addListener('placeAlert', (info) => { if (alertsReady) showAlert(info, false); else toldEarly = info; }); } catch (e) { /* web */ }
  try { Tidelight.addListener('placeAlertOver', lookAgain); } catch (e) { /* web */ }
  // The word that opened the app here is used once: the phone keeps it until it is taken. "-send" is "Send my message", tapped
  // on the notification.
  window.addEventListener('tidelight-launch', (event) => {
    const [, send] = /^#app-place-alert(-send)?$/.exec(event.detail) || [0, 0];
    if (send === 0 || !alertsReady) return; // too early: it waits on the phone, and is taken below
    Tidelight.takeLaunchTarget().catch(() => {});
    checkForAlert(send);
  });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { refreshPlacesStatus(); lookAgain(); } });

  // ---- Load what's saved, then ask for the age group if it isn't known yet.
  (async () => {
    panel.classList.add('ci-off');
    try { await store.migrate(); } catch (e) { /* storage blocked: start with defaults */ }
    try { await store.compact(); } catch (e) { /* left as it is; read the same either way */ }
    // The older layout has its own lock, up before anything saved is drawn (see where the newer screens are started).
    let olderLayout = false;
    try { olderLayout = window.sessionStorage.getItem(OLDER_LAYOUT_KEY) === '1'; } catch (e) { /* no session storage: try the newer screens */ }
    if (olderLayout) await lockOlderLayout(load, lockReason());
    // Whatever was stored, the log is a list of check-ins, each with a time that can be read. A
    // damaged entry is left out here, once, so nothing later has to guard against it: one bad
    // entry used to stop the whole app from starting. The rules are in logic/clean.js.
    log = await readClean(store, 'log');
    renderLog();
    const saved = await load(STATE_KEY);
    if (saved) {
      try { api.setState(cleanStored('checkin', JSON.parse(saved))); lastSaved = saved; } catch (e) { /* unreadable: start fresh */ }
    }
    loaded = true;
    // Places that are hard for me (E1). Its numbers go to the phone below, at every start: never one it can't take.
    places = Object.assign(places, await readClean(store, 'places'));
    await refreshPlacesStatus();
    renderPlaces();
    if (native) {
      // Tell the phone the current settings and words at every start, in case they changed.
      try { placesStatus = Object.assign(placesStatus || {}, await Tidelight.setPlaces({ config: nativeConfig() })); renderPlacesStatus(); } catch (e) { /* no phone */ }
    }
    const kept = await load(GROUP_KEY);
    group = GROUPS.indexOf(kept) >= 0 ? kept : null;
    const textChoice = await load(TEXT_KEY);
    largeText = textChoice === 'large' || (textChoice === null && group === 'older');
    applyText();
    applyGroup(group);
    if (group) askAge(false); else askAge(true);
    // If the newer screens (tabs, onboarding, streaks, meditation) can't start, the person must
    // not be left with a half-built or blank page. The page is opened once more in its older
    // layout, which needs none of that code and has the same crisis strip, Support, and check-in.
    // "Older layout" lasts until the app is next closed; the next launch tries the newer screens again.
    if (!olderLayout) {
      try {
        const started = await initRedesign({
          api, addQuickCheckIn, getGroup: () => group,
          // Anything shared goes through the one notice: who sees it, and that it can't be taken back.
          share: (text, from) => openShare(text, from),
          getLog: () => log, todaysLog, removeCheckIn,
          // Every check-in kept, oldest first, as the words a person reads (for a copy of their data). With `since`, a Date,
          // only those from about then on (never too few): after years of them, putting every one into words takes seconds.
          logLines: (since) => {
            const from = since ? since.getTime() - 2 * 86400000 : -Infinity;
            let day = '';
            let words = '';
            return log.filter((item) => Date.parse(item.t) >= from).map((item) => {
              const date = new Date(item.t);
              if (date.toDateString() !== day) { day = date.toDateString(); words = dayOf(date); }
              return { t: item.t, day: words, line: lineFor(item) + (item.note ? ' ' + item.note : '') };
            });
          },
          todayLines: () => todaysLog().map((item) => ({ t: item.t, line: lineFor(item) + (item.note ? ' ' + item.note : '') })),
        });
        // The page is on its way to the other language: leave everything for the page it opens.
        if (started === 'leaving') return;
        // Starting without an error is not enough: there must be a screen to look at.
        if (started === true && !newerScreensAreShowing()) throw new Error('the newer screens started but none is showing');
      } catch (e) {
        devLog('redesign did not start', e);
        let reloading = false;
        try { window.sessionStorage.setItem(OLDER_LAYOUT_KEY, '1'); reloading = window.sessionStorage.getItem(OLDER_LAYOUT_KEY) === '1'; } catch (e2) { /* can't remember it: fall through */ }
        if (reloading) { window.location.reload(); return; }
        leaveNewerScreens();
        await lockOlderLayout(load, lockReason());
      }
    }
    document.documentElement.classList.add('app-ready');
    // Places that are hard for me (E1): opened from a notification, or with an alert already due.
    alertsReady = true;
    checkForAlert();
    try { const launch = await Tidelight.takeLaunchTarget(); if (launch && launch.target) window.dispatchEvent(new CustomEvent('tidelight-launch', { detail: launch.target })); } catch (e) { /* web */ }
  })().catch((e) => {
    // The app's own start-up failed part-way. Show the page as the website has it (the crisis
    // strip, Support, and the Daily check-in all work there) rather than a page stuck half-ready.
    devLog('the app did not start', e);
    leaveNewerScreens();
    lockOlderLayout(load, lockReason()).catch(() => {});
    ['app', 'app-asking-age'].forEach((name) => document.documentElement.classList.remove(name));
    document.documentElement.classList.add('app-ready');
    alertsReady = true;
    checkForAlert();
  });
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
else start();
