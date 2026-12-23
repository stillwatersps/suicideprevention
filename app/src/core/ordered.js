// Puts writes to the phone in order. Without it, a slow save that started first could finish last and lie over
// what came after it: a check-in just removed came back, and a newer one was lost.
//   - One write at a time for each thing kept. While one is under way only the newest waits behind it, and it
//     is what stays.
//   - A write that failed is tried again, quietly: after a moment, when another write works, and when the app
//     comes back. Something newer always takes its place, so an old value is never tried after a new one.
//   - What was asked for last is what is read back, even before the phone has finished with it.
//   - When the app is leaving the screen nothing waits: whatever is still waiting is handed over at once.
// This file has no browser or phone code in it, so Node can test it with a pretend clock.

const clock = { set: (work, ms) => setTimeout(work, ms), clear: (id) => clearTimeout(id) };

export function ordered(backend, { waitMs, retryMs, onFail = () => {}, timers = clock, always = [] }) {
  const lines = new Map(); // one for each key with anything not yet safely on the phone
  const watched = new Map(); // what Delete everything is waiting for: the last thing asked for since, by key
  let onLanded = () => {};
  let leaving = false;
  let closed = false;

  const lineFor = (key) => {
    if (!lines.has(key)) lines.set(key, { asked: 0, value: null, sent: 0, landed: 0, flying: 0, stuck: false, failed: false, tries: 0, waiting: [], quiet: [], timer: null, again: null });
    return lines.get(key);
  };

  // Hands the newest value over, if there is one to hand over and nothing in front of it. A write the phone
  // hasn't answered for a long time (`stuck`) no longer holds the others up.
  function step(key, line) {
    if (line.sent === line.asked || line.failed) return;
    if (line.flying && !line.stuck && !leaving) return;
    const mine = line.asked;
    const value = line.value;
    line.sent = mine;
    line.flying += 1;
    line.stuck = false;
    timers.clear(line.timer);
    line.timer = timers.set(() => { line.stuck = true; step(key, line); }, waitMs);
    let work;
    try { work = value === null ? backend.remove(key) : backend.set(key, value); } catch (e) { work = Promise.reject(e); }
    Promise.resolve(work).then(() => finished(key, line, mine, null), (error) => finished(key, line, mine, error || new Error('not saved')));
  }

  // Tells whoever waits for the whole line to be quiet (`landed`), not only for one write.
  function settle(line, error) { line.quiet.splice(0).forEach((one) => { if (error) one.reject(error); else one.resolve(); }); }
  function answer(line, upTo, error) {
    const due = line.waiting.filter((one) => one.n <= upTo);
    line.waiting = line.waiting.filter((one) => one.n > upTo);
    due.forEach((one) => { if (error) one.reject(error); else one.resolve(); });
  }

  function finished(key, line, mine, error) {
    line.flying -= 1;
    if (!line.flying) { timers.clear(line.timer); line.stuck = false; }
    if (error) {
      // Only the newest matters: if something newer is waiting or on its way, that is the answer.
      if (mine === line.asked && line.landed < mine) {
        const first = line.tries === 0;
        line.failed = true;
        if (first) onFail(key);
        answer(line, mine, error.quiet ? null : error);
        settle(line, error);
        if (line.tries < retryMs.length) line.again = timers.set(() => retry(key, line), retryMs[line.tries]);
        line.tries += 1;
      }
    } else if (mine < line.landed) {
      line.sent = line.landed - 1; // an older one finished after a newer one and may lie over it: the newest goes again
      line.landed = line.sent;
    } else {
      line.landed = mine;
      answer(line, mine, null);
      if (mine === line.asked) {
        line.failed = false;
        line.tries = 0;
        retryAll(key); // the phone is saving again
      }
    }
    step(key, line);
    if (!line.flying && line.landed === line.asked && !line.waiting.length && lines.get(key) === line) { lines.delete(key); settle(line, null); if (watched.has(key)) onLanded(key); }
  }

  function retry(key, line) {
    if (!line.failed) return;
    timers.clear(line.again);
    line.failed = false;
    line.sent = line.landed;
    step(key, line);
  }
  function retryAll(except) { Array.from(lines).forEach(([key, line]) => { if (key !== except) retry(key, line); }); }

  function put(key, value) {
    if (closed && !always.includes(key)) return Promise.resolve();
    if (watched.has(key)) watched.set(key, value);
    const line = lineFor(key);
    line.asked += 1;
    line.value = value;
    line.failed = false;
    line.tries = 0;
    timers.clear(line.again);
    return new Promise((resolve, reject) => {
      line.waiting.push({ n: line.asked, resolve, reject });
      step(key, line);
    });
  }

  return {
    async get(key) { return lines.has(key) ? lines.get(key).value : backend.get(key); },
    set: (key, value) => put(key, String(value)),
    remove: (key) => put(key, null),
    // The app is leaving the screen, or is back on it.
    leave() { leaving = true; Array.from(lines).forEach(([key, line]) => step(key, line)); },
    back() { leaving = false; retryAll(); },
    // From here on nothing new is written; what was already asked for still is.
    close(on = true) { closed = on; },
    // For Delete everything (erase.js). From `watch` on, the last thing asked for each key is remembered.
    watch(keys, landed) { onLanded = landed; watched.clear(); keys.forEach((key) => watched.set(key, undefined)); },
    asked: (key) => watched.get(key) !== undefined,
    again: () => retryAll(),
    // Once nothing for this key is waiting, on its way or refused: an older save still under way counts too.
    landed(key) {
      const line = lines.get(key);
      if (!line) return Promise.resolve();
      if (line.failed) return Promise.reject(new Error('not saved'));
      return new Promise((resolve, reject) => line.quiet.push({ resolve, reject }));
    },
    // Whether the phone itself, read again, holds exactly what was last asked for since `watch`, and nothing older.
    async holds(key, read) { return watched.get(key) !== undefined && !lines.has(key) && (await read(key)) === watched.get(key); },
    // How many things are not yet safely on the phone.
    unsaved: () => lines.size,
  };
}
