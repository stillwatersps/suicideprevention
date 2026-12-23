// Hope box (idea F9) and My circle (idea E2, the version with no accounts). Draft, not reviewed.
// Kept apart from app.js so two sessions can work without colliding. Runs only in the app.
// - Hope box: words and photos that stay in this app on this phone. Never sent, never shared.
// - My circle: up to 5 chosen people. "Send to my circle" opens the phone's Messages app with
//   those people and the words filled in; the person taps Send. Tidelight receives nothing.
// Every word shown is in app/src/text/extras.*.html.
import { store, erasing, resumed } from './core/device-storage.js';
import { Capacitor } from '@capacitor/core';
import { Tidelight, pickContact } from './native.js';
import { isLocked } from './ui/lock.js';
import { drawNumber } from './ui/components.js';
import { fill } from './logic.js';
import { smsLink, preview, fitInside } from './extras-logic.js';
import { samePhone } from './logic/phone.js';
import { readClean } from './logic/clean.js';
import { $, $$ } from './core/dom.js';

const HOPE_KEY = 'tidelight.hope.v1';
const CIRCLE_KEY = 'tidelight.circle.v1';
const MAX_CIRCLE = 5;
const MAX_LOG = 30;
const PHOTO_EDGE = 1080; // the longest edge of the copy kept; a phone screen shows it full width
const DB_NAME = 'tidelight-hope';

const native = Capacitor.isNativePlatform();
const show = (el, on) => { if (el) el.classList.toggle('ci-off', !on); };

// The app's one storage layer: writes in order, a failed one reported and tried again.
const save = (key, value) => { store.setRaw(key, value).catch(() => {}); }; // nothing on screen waits for it

// ---- Photos live in the app's own database on the phone (IndexedDB).
function photoDb() {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open(DB_NAME, 1);
    open.onupgradeneeded = () => open.result.createObjectStore('photos', { keyPath: 'id' });
    open.onsuccess = () => resolve(open.result);
    open.onerror = () => reject(open.error);
  });
}
async function photoStore(mode, work) {
  const db = await photoDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('photos', mode);
    const request = work(tx.objectStore('photos'));
    tx.oncomplete = () => { db.close(); resolve(request && request.result); };
    tx.onerror = () => { db.close(); reject(tx.error); };
    tx.onabort = () => { db.close(); reject(tx.error); }; // a full phone ends it this way, with no other word
  });
}
// The phone's photo picker is used on iPhone, and in a test that pretends to be one.
const usesPhotoPicker = () => Capacitor.getPlatform() === 'ios' || Boolean(window.__tidelight && window.__tidelight.pickPhoto);
// The picker hands the photo over as text. This turns it back into a picture file, with no request.
function blobOfDataUrl(dataUrl) {
  const found = /^data:(image\/[a-z0-9.+-]+);base64,(.+)$/i.exec(String(dataUrl || ''));
  if (!found) return null;
  const raw = atob(found[2]);
  const bytes = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i += 1) bytes[i] = raw.charCodeAt(i);
  return new Blob([bytes], { type: found[1] });
}

async function smallCopy(file) {
  const bitmap = await createImageBitmap(file);
  const size = fitInside(bitmap.width, bitmap.height, PHOTO_EDGE);
  const canvas = document.createElement('canvas');
  canvas.width = size.width;
  canvas.height = size.height;
  canvas.getContext('2d').drawImage(bitmap, 0, 0, size.width, size.height);
  return new Promise((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('no image'))), 'image/jpeg', 0.8));
}

function start() {
  const hopeBox = $('#app-hope');
  const circleBox = $('#app-circle');
  if (!hopeBox || !circleBox) return;
  const lang = document.documentElement.lang || 'en';
  const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

  // ---- Hope box.
  let words = [];
  let erased = 0; // how often Delete everything was tapped
  const urls = [];
  const kindLabel = (kind) => {
    const input = $$('input[name="app-hope-kind"]', hopeBox).find((one) => one.value === kind);
    return input ? input.parentElement.textContent.trim() : '';
  };
  async function renderHope() {
    const list = $('.app-hope-words', hopeBox);
    list.textContent = '';
    words.forEach((word) => {
      const item = $('.app-hope-word-template', hopeBox).content.firstElementChild.cloneNode(true);
      $('.app-hope-word-kind', item).textContent = kindLabel(word.kind) + ':';
      window.TidelightCheckIn.write($('.app-hope-word-text', item), word.text);
      $('.app-hope-remove', item).addEventListener('click', async () => {
        words = words.filter((other) => other.id !== word.id);
        save(HOPE_KEY, JSON.stringify(words));
        await renderHope();
        $('#app-hope-text').focus();
      });
      list.appendChild(item);
    });
    let photos = [];
    try { photos = (await photoStore('readonly', (store) => store.getAll())) || []; } catch (e) { photos = []; }
    const grid = $('.app-hope-photos', hopeBox);
    urls.splice(0).forEach((url) => URL.revokeObjectURL(url));
    grid.textContent = '';
    photos.sort((a, b) => a.when - b.when).forEach((photo) => {
      const figure = $('.app-hope-photo-template', hopeBox).content.firstElementChild.cloneNode(true);
      const url = URL.createObjectURL(photo.blob);
      urls.push(url);
      $('img', figure).src = url;
      $('.app-hope-remove', figure).addEventListener('click', async () => {
        await photoStore('readwrite', (store) => store.delete(photo.id));
        await renderHope();
        $('#app-hope-photo').focus();
      });
      grid.appendChild(figure);
    });
    show($('.app-hope-empty', hopeBox), words.length === 0 && photos.length === 0);
  }
  $('.app-hope-add', hopeBox).addEventListener('click', async () => {
    const box = $('#app-hope-text');
    const text = box.value.trim();
    if (!text) { box.focus(); return; }
    const kind = ($('input[name="app-hope-kind"]:checked', hopeBox) || {}).value || 'other';
    words.push({ id: newId(), kind, text, when: Date.now() });
    window.dispatchEvent(new CustomEvent('tidelight-activity', { detail: { kind: 'hope' } })); // a count only (My growth)
    save(HOPE_KEY, JSON.stringify(words));
    box.value = '';
    await renderHope();
    box.focus();
  });
  const photoProblem = $('.app-hope-photo-problem', hopeBox);
  async function addPhoto(file) {
    show(photoProblem, false);
    if (!file) return;
    const before = erased;
    try {
      const blob = await smallCopy(file);
      await resumed; // a deletion that goes on from last time has its name by then
      if (erased !== before) return; // Delete everything was tapped meanwhile: this photo is not kept either
      const photo = { id: newId(), blob, when: Date.now() };
      const mark = erasing.mark('photos');
      if (mark !== undefined) photo.after = mark; // added after that deletion was asked for: not one of those it takes
      await photoStore('readwrite', (store) => store.put(photo));
      window.dispatchEvent(new CustomEvent('tidelight-activity', { detail: { kind: 'hope' } })); // a count only (My growth)
      await renderHope();
    } catch (e) {
      show(photoProblem, true);
    }
  }
  $('#app-hope-photo').addEventListener('change', async (event) => {
    await addPhoto(event.target.files && event.target.files[0]);
    event.target.value = '';
  });
  // On an iPhone the page's own file chooser also offers "Take Photo", and the app states no reason
  // for using the camera, so iOS would close it. There the phone's photo picker opens instead: it
  // shows the photo library only, needs no permission, and hands back just the photo chosen.
  $('#app-hope-photo').addEventListener('click', async (event) => {
    if (!usesPhotoPicker()) return;
    event.preventDefault();
    const before = erased; // the picker can hand over a photo late, after Delete everything
    let picked;
    try { picked = await Tidelight.pickPhoto(); } catch (e) { picked = { problem: true }; }
    if (!picked || picked.cancelled || erased !== before) return;
    let blob = null;
    try { blob = blobOfDataUrl(picked.dataUrl); } catch (e) { blob = null; }
    if (!blob) { show(photoProblem, true); return; }
    await addPhoto(blob);
  });

  // ---- My circle.
  let circle = { people: [], log: [] };
  const saveCircle = () => { save(CIRCLE_KEY, JSON.stringify(circle)); document.dispatchEvent(new Event('tidelight-circle-changed')); };
  async function placesPeople() {
    const list = (await readClean(store, 'places')).contacts; // read only, to offer the same people
    return list.filter((p) => !circle.people.some((mine) => samePhone(mine.phone, p.phone)));
  }
  async function renderCircle() {
    const list = $('.app-circle-list', circleBox);
    list.textContent = '';
    circle.people.forEach((person) => {
      const item = $('.app-circle-person-template', circleBox).content.firstElementChild.cloneNode(true);
      $('.app-circle-name', item).textContent = person.name;
      drawNumber($('.app-circle-phone', item), person.phone);
      // "Let them know": Messages opens with a short note to this one person; nothing is sent until they tap Send.
      $('.app-circle-invite', item).addEventListener('click', () => {
        const words = $('.app-circle-invite-text', circleBox).textContent.trim();
        const link = smsLink([person.phone], words, Capacitor.getPlatform());
        const note = $('.app-circle-invited', circleBox);
        note.textContent = fill(note.getAttribute('data-words'), person);
        note.hidden = false;
        const hook = window.__tidelight && window.__tidelight.onSms;
        if (hook) hook(link); else window.location.href = link;
      });
      $('.app-circle-remove', item).addEventListener('click', async () => {
        circle.people = circle.people.filter((other) => other !== person);
        saveCircle();
        const note = $('.app-circle-invited', circleBox); // it says a name
        note.textContent = '';
        note.hidden = true;
        await renderCircle();
        $('.app-circle-add', circleBox).focus();
      });
      list.appendChild(item);
    });
    const full = circle.people.length >= MAX_CIRCLE;
    show($('.app-circle-empty', circleBox), circle.people.length === 0);
    show($('.app-circle-full', circleBox), full);
    $('.app-circle-add', circleBox).disabled = full;
    show($('.app-circle-import', circleBox), !full && (await placesPeople()).length > 0);

    const log = $('.app-circle-log', circleBox);
    log.textContent = '';
    circle.log.slice().reverse().forEach((entry) => {
      const item = document.createElement('li');
      const when = new Date(entry.when).toLocaleDateString(lang, { month: 'long', day: 'numeric' });
      item.textContent = when + ': ' + entry.preview;
      log.appendChild(item);
    });
    show($('.app-circle-log-empty', circleBox), circle.log.length === 0);
    show($('.app-circle-log-clear', circleBox).parentElement, circle.log.length > 0);
    $$('.app-circle-share').forEach((el) => show(el, circle.people.length > 0));
  }
  $('.app-circle-add', circleBox).addEventListener('click', async () => {
    show($('.app-circle-no-phone', circleBox), false);
    const picked = await pickContact();
    if (picked.cancelled || isLocked() || circle.people.length >= MAX_CIRCLE) return;
    if (!picked.phone) { show($('.app-circle-no-phone', circleBox), true); return; }
    if (!circle.people.some((mine) => samePhone(mine.phone, picked.phone))) {
      circle.people.push({ name: picked.name || picked.phone, phone: picked.phone });
      saveCircle();
    }
    await renderCircle();
  });
  $('.app-circle-import', circleBox).addEventListener('click', async () => {
    (await placesPeople()).forEach((p) => {
      if (circle.people.length < MAX_CIRCLE) circle.people.push({ name: p.name || p.phone, phone: p.phone });
    });
    saveCircle();
    await renderCircle();
  });
  $('.app-circle-log-clear', circleBox).addEventListener('click', async () => {
    circle.log = [];
    saveCircle();
    await renderCircle();
  });

  // "Send to my circle" sits in the share panel, next to the phone's share sheet button.
  const sharePanel = $('#app-share-panel');
  const shareGo = $('.app-share-go');
  if (sharePanel && shareGo) {
    const piece = $('.app-circle-share-template').content.firstElementChild.cloneNode(true);
    shareGo.insertAdjacentElement('afterend', piece);
    shareGo.insertAdjacentText('afterend', ' ');
    const opened = $('.app-circle-opened', piece);
    show(opened, false);
    document.addEventListener('click', (event) => { if (event.target.closest('.app-share')) show(opened, false); });
    $('.app-circle-send', piece).addEventListener('click', async () => {
      const box = $('#app-share-text');
      let text = box.value.trim();
      if (!text) { box.focus(); return; }
      if (!circle.people.length) return;
      if ($('#app-share-intro').checked) text = $('.app-share-intro-text').textContent.trim() + '\n\n' + text;
      const worry = $('#app-share-worry');
      if (worry && worry.checked) text = text + '\n\n' + $('.app-share-worry-text').textContent.trim();
      const link = smsLink(circle.people.map((p) => p.phone), text, Capacitor.getPlatform());
      circle.log.push({ when: Date.now(), preview: preview(text) });
      circle.log = circle.log.slice(-MAX_LOG);
      saveCircle();
      await renderCircle();
      show(opened, true);
      const hook = window.__tidelight && window.__tidelight.onSms;
      if (hook) hook(link); else window.location.href = link;
    });
  }

  // ---- Delete everything also empties the hope box and the circle.
  window.addEventListener('tidelight-erased', async () => {
    words = [];
    circle = { people: [], log: [] };
    erased += 1;
    save(HOPE_KEY, '[]');
    saveCircle();
    await renderHope(); // whatever becomes of the photos, the words are off the screen
    await renderCircle();
  });
  // The photos are gone when the phone, looked at again, has none but those added after the person said yes. Those say so
  // themselves; the time on a photo doesn't count, because the phone's clock may have been wrong when it was added.
  erasing.part('photos', async (since) => {
    const older = async () => ((await photoStore('readonly', (store) => store.getAll())) || []).filter((photo) => photo.after !== since);
    const ids = (await older()).map((photo) => photo.id);
    if (ids.length) await photoStore('readwrite', (store) => { ids.forEach((id) => store.delete(id)); return null; });
    const left = await older();
    await renderHope();
    return left.length === 0;
  });

  (async () => {
    show($('.app-hope-photo-problem', hopeBox), false);
    show($('.app-circle-no-phone', circleBox), false);
    // Damaged entries (anything that isn't a kept item with its words) are left out, not shown broken.
    words = await readClean(store, 'hope');
    circle = await readClean(store, 'circle');
    await renderHope();
    await renderCircle();
    document.documentElement.classList.add('app-extras-ready');
  })();
  // The people in "Places that are hard for me" may change while the app is open.
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') renderCircle(); });
  const journeyTab = $('.ci-tabs a[href="#ci-journey"]');
  if (journeyTab) journeyTab.addEventListener('click', () => { renderCircle(); });
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
}
