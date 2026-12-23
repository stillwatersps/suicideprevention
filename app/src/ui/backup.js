// Settings, "A backup file": makes one file with what the app keeps on this phone and hands it to
// the phone's share sheet; and reads one back, after asking, in place of what is here. The app
// sends nothing itself and keeps no record of where a file went. A draft.
import { store, stopSaving, erasing } from '../core/device-storage.js';
import { KEYS, SCHEMA_KEY, SCHEMA_VERSION } from '../core/storage.js';
import { CONFIG } from '../core/config.js';
import { buildBackup, readBackup, withoutTimes, forThisPhone } from '../logic/backup.js';
import { cleanStored, cleanText, readClean } from '../logic/clean.js';
import { packed } from '../core/compact.js';
import { handFile } from './export.js';
import { closeScreens } from '../native.js';
import { cancelOnce } from './once.js';
import { takeBackReminders } from './reminders.js';
import { t } from './words.js';
import { state } from './state.js';
import { devLog } from '../core/dev.js';
import { $ } from '../core/dom.js';

// Everything the app stores, except the four older reminders (read once, long ago, by a migration).
const BACKED_UP = Object.keys(KEYS).filter((name) => name !== 'oldReminders').map((name) => KEYS[name]);
const TIMED = ['follow', 'visit'].map((name) => KEYS[name]).filter(Boolean);

const READING = Object.assign({ keys: BACKED_UP, schema: SCHEMA_VERSION }, CONFIG.backup);
const givenBack = (file) => new Blob([file]).size <= READING.maxBytes && readBackup(file, READING).ok;

export async function backupText() {
  const kept = {};
  // A file with a damaged part is refused when it is given back (readBackup), so a part that can't be read here either
  // is left out.
  for (const key of BACKED_UP) kept[key] = cleanText(key, await store.getRaw(key));
  const about = { schema: await store.schemaVersion(), made: new Date().toISOString() };
  // Many years of check-ins go in as the phone packs them, or the file would be too long to give back; if it still is,
  // so does everything that can. The app reads its own file before it says there is one.
  for (const most of [READING.maxValue, 0]) {
    const text = buildBackup(Object.fromEntries(BACKED_UP.map((key) => [key, kept[key] && kept[key].length > most ? packed(key, kept[key]) : kept[key]])), about);
    if (givenBack(text)) return text;
  }
  throw new Error('a file with this in it could not be given back');
}

export function initBackup() {
  const make = $('#tl-set-backup-make');
  const file = $('#tl-set-restore-file');
  if (!make || !file) return;
  const ask = $('#tl-set-restore-ask');
  const note = $('#tl-set-restore-note');
  let waiting = null; // a file that was read and is waiting for the person's answer
  const say = (key) => { note.textContent = key ? t(key) : ''; note.hidden = !key; if (key) note.focus({ preventScroll: true }); };
  const done = () => { waiting = null; ask.hidden = true; file.value = ''; };

  make.addEventListener('click', async () => {
    const made = $('#tl-set-backup-note');
    made.hidden = true;
    let outcome = 'failed';
    try { outcome = await handFile(t('backup.fileName'), await backupText()); } catch (e) { devLog('backup', e); }
    if (outcome === 'cancelled') return; // the sheet was closed: nothing happened, so nothing to say
    made.textContent = t(outcome === 'done' ? 'backup.done' : 'backup.failed');
    made.hidden = false;
  });

  file.addEventListener('change', async () => {
    say('');
    const picked = file.files && file.files[0];
    if (!picked) { done(); return; }
    let text = '';
    try { text = picked.size > READING.maxBytes ? '' : await picked.text(); } catch (e) { text = ''; }
    closeScreens(); // read, or not: the copy of the file that the phone made for the page goes now, whatever comes next
    const read = readBackup(text, READING);
    if (!read.ok) { done(); say(read.why === 'newer' ? 'backup.newer' : 'backup.notOne'); return; }
    waiting = read;
    ask.hidden = false;
    $('#tl-set-restore-yes').focus({ preventScroll: true });
  });
  $('#tl-set-restore-no').addEventListener('click', () => { done(); say('backup.kept'); });
  $('#tl-set-restore-yes').addEventListener('click', async () => {
    const read = waiting;
    done();
    if (!read) return;
    // Replace: a key the file doesn't have is removed, so nothing of the old phone's is mixed in. All of it is
    // asked for at once, and until the app starts again nothing else the page holds may be written over it.
    const put = (values, schema) => Promise.all(BACKED_UP.map((key) => (typeof values[key] === 'string' ? store.setRaw(key, values[key]) : store.remove(key))).concat(store.setRaw(SCHEMA_KEY, String(schema))));
    const before = {};
    let schemaBefore = SCHEMA_VERSION;
    try {
      for (const key of BACKED_UP) before[key] = await store.getRaw(key);
      schemaBefore = await store.schemaVersion();
      const here = await readClean(store, 'places');
      const after = forThisPhone(read.data, { locked: state.settings.appLock, ageGroup: cleanStored('ageGroup', before[KEYS.ageGroup]), watching: here.enabled, showing: here.showPlaceOnLockScreen });
      TIMED.forEach((key) => { if (typeof after[key] === 'string') after[key] = withoutTimes(after[key]); });
      const writing = put(after, read.schema);
      stopSaving(true);
      await writing;
      await erasing.replaced(); // or a deletion left unfinished would take the restored words at the next opening
    } catch (e) {
      // Part of it couldn't be saved: what was there before goes back, never half of each.
      devLog('restore', e);
      stopSaving(false);
      put(before, schemaBefore).catch((again) => devLog('restore, putting back', again));
      say('backup.problem');
      return;
    }
    try { sessionStorage.setItem('tidelight.restored', '1'); } catch (e) { /* the line after reopening is skipped */ }
    // The app starts again from what is now stored, the same way it does when it is opened.
    location.reload();
  });
  // After the restart: say it worked, once, where the person was.
  let restored = false;
  try { restored = sessionStorage.getItem('tidelight.restored') === '1'; sessionStorage.removeItem('tidelight.restored'); } catch (e) { restored = false; }
  if (!restored) return;
  note.textContent = t('backup.restored');
  note.hidden = false;
  // The reminders from before go: the two set for a time, which no screen shows any more, and any on the lock screen in other words.
  [CONFIG.reminders.visitId, CONFIG.reminders.followId].forEach(cancelOnce);
  takeBackReminders(true);
}
