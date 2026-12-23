// The storage backend on a real device: the phone's Preferences in the app, and the browser's
// localStorage when the app is tried in a desktop browser. On this phone only; nothing is sent.
import { Preferences } from '@capacitor/preferences';
import { Capacitor } from '@capacitor/core';
import { createStore } from './storage.js';
import { MIGRATIONS } from './migrations.js';
import { saveFailed } from './save-note.js';
import { ordered } from './ordered.js';
import { eraser } from './erase.js';
import { ERASING_KEY } from './erase-keys.js';
import { CONFIG } from './config.js';

const native = Capacitor.isNativePlatform();
// A test pretends a slow or a failing phone with window.__tidelight.storage = { delayMs, fail }: every
// write or removal then waits that long, and a failing one is refused the way the phone's own storage refuses it.
// `only: 'log|letter'` does it for those keys alone.
async function pretend(key) {
  const acting = (!native && typeof window !== 'undefined' && window.__tidelight && window.__tidelight.storage) || null;
  if (acting && acting.only && !new RegExp(acting.only).test(key)) return;
  if (acting && acting.delayMs) await new Promise((done) => { setTimeout(done, acting.delayMs); });
  if (acting && acting.fail) throw new Error('not saved');
}
// A browser that blocks storage keeps nothing, and the app carries on: whoever asked is not stopped by it.
const refused = () => Object.assign(new Error('storage refused'), { quiet: true });

export const deviceBackend = {
  async get(key) {
    if (native) return (await Preferences.get({ key })).value;
    try { return window.localStorage.getItem(key); } catch (e) { return null; }
  },
  // The phone read directly. Unlike `get`, it says so when it can't be read: Delete everything must not take that for empty.
  async read(key) {
    if (native) return (await Preferences.get({ key })).value;
    return window.localStorage.getItem(key);
  },
  async set(key, value) {
    await pretend(key);
    if (native) return Preferences.set({ key, value });
    try { window.localStorage.setItem(key, value); } catch (e) { throw refused(); }
    return undefined;
  },
  async remove(key) {
    await pretend(key);
    if (native) return Preferences.remove({ key });
    try { window.localStorage.removeItem(key); } catch (e) { throw refused(); }
    return undefined;
  },
};

// Every write goes through here, in order (ordered.js). One that fails is reported (the person is told, once)
// and then tried again by itself.
// While Delete everything waits for its first answer, a refusal is its to report: it says on the page that not
// everything has been deleted, and the general line would lie over that and speak of what the person enters.
let deleting = false;
export const reportsItself = (on) => { deleting = on; };
const inOrder = ordered(deviceBackend, Object.assign({ onFail: () => { if (!deleting) saveFailed(); }, always: [ERASING_KEY] }, CONFIG.saving));
if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') inOrder.leave(); else inOrder.back(); });
  window.addEventListener('pagehide', () => inOrder.leave());
  window.addEventListener('pageshow', () => inOrder.back());
}

// Delete everything (erase.js). If the app was closed before a deletion was finished, it goes on here, before
// anything saved is read, so nothing the person deleted comes back on screen.
export const erasing = eraser(inOrder, deviceBackend);
export const resumed = erasing.resume().catch(() => []);

export const store = createStore(Object.assign({}, inOrder, { get: async (key) => { await resumed; return inOrder.get(key); } }), MIGRATIONS);
// After a backup is put back the page starts again. Until it does, nothing it still holds may be written over
// what was just restored.
export const stopSaving = (on) => inOrder.close(on);
