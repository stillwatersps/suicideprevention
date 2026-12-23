// Delete everything, and how the app knows it is true. It is true only when the phone has answered for every
// thing that goes, nothing older is still on its way, and reading the phone again finds none of it.
// This file has no browser or phone code in it, so Node can test it with a pretend phone.
//   order    every write goes through it, in order (ordered.js)
//   phone    the phone's own storage, read directly: never what the app remembers asking for
import { ERASED, SCRUBBED, ERASING_KEY, stillToGo } from './erase-keys.js';

const isStored = (name) => name.startsWith('tidelight.');

export function eraser(order, phone) {
  const parts = new Map(); // what isn't in the storage: photos, the phone's reminders, its list of places
  let left = new Set();
  let since = 0; // when the person said yes. It is this deletion's name, never compared with a clock (see `mark`)
  const note = () => { (left.size ? order.set(ERASING_KEY, JSON.stringify({ since, left: [...left] })) : order.remove(ERASING_KEY)).catch(() => {}); };
  const gone = (name) => { if (left.delete(name)) note(); };

  // Asks for all of it at once, waiting for nothing. From here on, reading gives nothing back.
  function ask(list) {
    left = new Set(list);
    note();
    // A thing written again since (a new check-in) is no longer something to delete: it is taken off the list as
    // soon as the phone has it, so finishing later can't take the new one.
    order.watch(list.filter(isStored), (key) => { check(key).catch(() => {}); });
    list.filter((name) => ERASED.includes(name)).forEach((key) => { order.remove(key).catch(() => {}); });
  }
  // The settings and the setup record stay, without the two things in them that go.
  async function scrub(key) {
    let kept = null;
    try { kept = JSON.parse((await order.get(key)) || 'null'); } catch (e) { kept = null; }
    if (order.asked(key)) return; // the app has just written it, already without them
    order.set(key, JSON.stringify(SCRUBBED[key](kept && typeof kept === 'object' && !Array.isArray(kept) ? kept : {}))).catch(() => {});
  }
  async function check(key) {
    for (let look = 0; look < 3 && left.has(key); look += 1) { // something may be written while it is being read
      if (SCRUBBED[key] && !order.asked(key)) await scrub(key);
      await order.landed(key);
      if (await order.holds(key, phone.read)) gone(key);
    }
  }
  // A part answers true once everything it held when the person said yes is gone.
  async function clear(name) {
    const part = parts.get(name);
    if (!part || (await part(since)) === true) gone(name);
  }

  return {
    part(name, work) { parts.set(name, work); },
    // What a part writes on a thing saved from now on, so that the deletion still at work leaves it alone, now or when the
    // app is opened again. undefined when none is. Times can't tell: the phone's clock may have been put right in between.
    mark: (name) => (left.has(name) ? since : undefined),
    begin(now = Date.now()) { since = now; ask([...ERASED, ...Object.keys(SCRUBBED), ...parts.keys()]); },
    // The app was closed before it was finished: the same again, for what was left. Answers with what that is.
    async resume() {
      const kept = stillToGo(await phone.read(ERASING_KEY));
      const list = kept.left;
      if (!list.length) return [];
      since = kept.since;
      ask(list);
      await Promise.all(Object.keys(SCRUBBED).filter((key) => left.has(key)).map(scrub));
      return list;
    },
    // Tries what is left, and answers true only when none of it is on the phone any more.
    async settle() {
      order.again();
      await Promise.all([...left].map((name) => (isStored(name) ? check(name) : clear(name)).catch(() => {})));
      if (left.size) return false;
      try { await order.landed(ERASING_KEY); return (await phone.read(ERASING_KEY)) === null; } catch (e) { return false; }
    },
    // A backup has just been put back in place of everything stored: none of that is to be deleted any more.
    async replaced() {
      await Promise.all([...left].filter(isStored).map((key) => check(key).catch(() => {})));
      await order.landed(ERASING_KEY);
    },
    left: () => [...left],
  };
}
