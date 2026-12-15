// "Is this helping?": the person's own answers, kept on this phone for them to look back on. After a tool: did it
// help, even a little? Every two weeks, on Home: is Tidelight helping? Only the tool's id, the day and the answer are
// kept: never anything typed, and never how they felt. Pure rules, no browser and no phone. A draft: no licensed
// reviewer has seen it.

export const ANSWERS = Object.freeze(['yes', 'little', 'no']);
export const OVERALL = Object.freeze(['yes', 'little', 'no', 'unsure']);
// The tools that ask. Ten minutes at a time, Wind down for sleep, and Another way to see it don't: each promises on
// its own screen that nothing about it is kept (found in a reread, December 15, 2026).
export const ASKING = Object.freeze(['planwalk', 'ground', 'kind']);

const DAY = /^\d{4}-\d{2}-\d{2}$/;
export const emptyHelped = () => ({ answers: [], overall: [] });
const dayNumber = (day) => Date.UTC(Number(day.slice(0, 4)), Number(day.slice(5, 7)) - 1, Number(day.slice(8, 10))) / 864e5;
export const daysBetween = (from, to) => dayNumber(to) - dayNumber(from);

// Whatever was stored comes back clean: unknown tools and answers are dropped, newest first, at most `keep` of each,
// none older than `keepDays` before `today`. One answer per tool per day, and one overall answer per day.
export function cleanHelped(stored, limits, today) {
  const from = stored && typeof stored === 'object' && !Array.isArray(stored) ? stored : {};
  const recent = (day) => typeof day === 'string' && DAY.test(day) && (!today || daysBetween(day, today) <= limits.keepDays);
  const seen = new Set();
  const answers = (Array.isArray(from.answers) ? from.answers : [])
    .filter((x) => x && ASKING.includes(x.tool) && ANSWERS.includes(x.a) && recent(x.day))
    .sort((a, b) => (a.day < b.day ? 1 : -1))
    .filter((x) => { const k = x.tool + x.day; if (seen.has(k)) return false; seen.add(k); return true; })
    .slice(0, limits.keep)
    .map((x) => ({ tool: x.tool, day: x.day, a: x.a }));
  const days = new Set();
  const overall = (Array.isArray(from.overall) ? from.overall : [])
    .filter((x) => x && OVERALL.includes(x.a) && recent(x.day))
    .sort((a, b) => (a.day < b.day ? 1 : -1))
    .filter((x) => { if (days.has(x.day)) return false; days.add(x.day); return true; })
    .slice(0, limits.keep)
    .map((x) => ({ day: x.day, a: x.a }));
  return { answers, overall };
}

export const answeredToday = (helped, tool, today) => helped.answers.some((x) => x.tool === tool && x.day === today);
export function addAnswer(helped, tool, day, a, limits) {
  if (!ASKING.includes(tool) || !ANSWERS.includes(a) || !DAY.test(day)) return helped;
  return cleanHelped({ answers: [{ tool, day, a }].concat(helped.answers.filter((x) => !(x.tool === tool && x.day === day))), overall: helped.overall }, limits, day);
}
export function addOverall(helped, day, a, limits) {
  if (!OVERALL.includes(a) || !DAY.test(day)) return helped;
  return cleanHelped({ answers: helped.answers, overall: [{ day, a }].concat(helped.overall.filter((x) => x.day !== day)) }, limits, day);
}

// Each tool's answers since `sinceDay`, the most helpful first. Tools with no answers are left out.
export function summary(helped, sinceDay) {
  const out = {};
  helped.answers.filter((x) => x.day >= sinceDay).forEach((x) => {
    out[x.tool] = out[x.tool] || { tool: x.tool, yes: 0, little: 0, no: 0 };
    out[x.tool][x.a] += 1;
  });
  return Object.values(out).sort((a, b) => (b.yes * 2 + b.little) - (a.yes * 2 + a.little) || ASKING.indexOf(a.tool) - ASKING.indexOf(b.tool));
}

// The two-weekly question on Home is due two weeks after the first day, then two weeks after the last answer.
export function overallDue(helped, firstDay, today, everyDays) {
  if (!firstDay || !DAY.test(firstDay) || daysBetween(firstDay, today) < everyDays) return false;
  const last = helped.overall[0];
  return !last || daysBetween(last.day, today) >= everyDays;
}

// "Not really" twice in a row: the app says, gently, that other help may suit them better.
export const notHelpingTwice = (helped) => helped.overall.length >= 2 && helped.overall[0].a === 'no' && helped.overall[1].a === 'no';
