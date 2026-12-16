// "Make Tidelight yours": three optional questions, asked after the first day, never before help.
// Only the ids of the choices are kept, never anything typed, and nothing about who the person is
// (no identity, no diagnosis, no risk). The answers only change which tools are shown first; every
// tool and all crisis help stay where they are for everyone. Pure rules, no browser and no phone.
// A prototype: no licensed reviewer has seen the questions, the choices, or what they change.

// The choices, in the order shown. Each lists the picks it suggests (PICKS, below, says what each opens: a tool
// from src/logic/tools.js or a screen). `plan` means the choice's own words can go into the safety plan's
// "things that help me calm down" part, if the person taps the button that says so.
export const CALM = Object.freeze([
  { id: 'breathe', picks: ['reset'], plan: true },
  { id: 'notice', picks: ['ground'], plan: true },
  { id: 'write', picks: ['journal'], plan: true },
  { id: 'person', picks: ['circle'], plan: true },
  { id: 'quiet', picks: ['meditate'], plan: true },
  { id: 'outside', picks: [], plan: true },
  { id: 'kind', picks: ['kind'], plan: true },
].map(Object.freeze));
export const HARD = Object.freeze(['morning', 'afternoon', 'evening', 'night', 'changes', 'none']);
export const MORE = Object.freeze([
  { id: 'moments', picks: ['plan', 'ride'] },
  { id: 'sleep', picks: ['wind'] },
  { id: 'stress', picks: ['reset', 'ground'] },
  { id: 'alone', picks: ['circle', 'reach'] },
  { id: 'feelings', picks: ['journal', 'reframe'] },
  { id: 'helping', picks: ['helping'] },
  { id: 'grief', picks: ['loss'] },
].map(Object.freeze));
// What a pick opens. Tools open the way their own row does; screens are pushed.
export const PICKS = Object.freeze({
  reset: { tool: 'reset' }, ground: { tool: 'ground' }, journal: { tool: 'journal' }, circle: { tool: 'circle' },
  meditate: { tool: 'meditate' }, kind: { tool: 'kind' }, plan: { tool: 'plan' }, ride: { tool: 'ride' }, wind: { tool: 'wind' },
  reach: { tool: 'reach' }, reframe: { tool: 'reframe' }, helping: { push: 'helping' }, loss: { push: 'loss' },
});
export const QUESTIONS = Object.freeze(['calm', 'hard', 'more']);

const DAY = /^\d{4}-\d{2}-\d{2}$/;
export const emptyYours = () => ({ calm: [], hard: null, more: [], firstDay: null, offer: 'waiting', answeredAt: null });

// Whatever was stored comes back clean: unknown ids are dropped, lists keep the order shown, never broken.
export function cleanYours(stored, limits) {
  const from = stored && typeof stored === 'object' && !Array.isArray(stored) ? stored : {};
  const keep = (list, all, max) => all.map((c) => c.id).filter((id) => Array.isArray(list) && list.includes(id)).slice(0, max);
  return {
    calm: keep(from.calm, CALM, CALM.length),
    hard: HARD.includes(from.hard) ? from.hard : null,
    more: keep(from.more, MORE, limits.maxMore),
    firstDay: typeof from.firstDay === 'string' && DAY.test(from.firstDay) ? from.firstDay : null,
    offer: ['waiting', 'dismissed', 'done'].includes(from.offer) ? from.offer : 'waiting',
    answeredAt: typeof from.answeredAt === 'string' && DAY.test(from.answeredAt) ? from.answeredAt : null,
  };
}

export const hasAnswers = (yours) => yours.calm.length > 0 || yours.more.length > 0 || yours.hard !== null;

// The Home card that offers the questions shows from the second day the app is used, never on a day
// with a very low check-in, and never again once answered or turned down (Settings keeps the way in).
export function offerShows(yours, today, { onboarded, quiet }) {
  if (!onboarded || quiet || yours.offer !== 'waiting' || hasAnswers(yours)) return false;
  return Boolean(yours.firstDay) && yours.firstDay < today;
}

// What is shown first: one from each answer in turn, "more help with" first, then what helps them calm
// down, so every answer is seen. No repeats.
export function picksFor(yours, max) {
  const lists = yours.more.map((id) => MORE.find((c) => c.id === id).picks).concat(yours.calm.map((id) => CALM.find((c) => c.id === id).picks));
  const out = [];
  for (let round = 0; out.length < max && lists.some((l) => l.length > round); round += 1) {
    lists.forEach((l) => { const id = l[round]; if (id && PICKS[id] && !out.includes(id) && out.length < max) out.push(id); });
  }
  return out;
}

// The part of the day a time falls in: morning 5 to noon, afternoon to 5 pm, evening to 10 pm, night after.
export function partOfDay(hour) {
  if (hour >= 5 && hour < 12) return 'morning';
  if (hour >= 12 && hour < 17) return 'afternoon';
  if (hour >= 17 && hour < 22) return 'evening';
  return 'night';
}
// True when now is in the part of the day the person said is often harder.
export const inHardTime = (yours, hour) => ['morning', 'afternoon', 'evening', 'night'].includes(yours.hard) && partOfDay(hour) === yours.hard;

// The calm choices whose words can go into the safety plan, and which of those words aren't there yet.
export const planChoices = (yours) => yours.calm.filter((id) => CALM.find((c) => c.id === id).plan);
export function missingFromPlan(words, planLinesNow) {
  const have = new Set(planLinesNow.map((line) => line.trim().toLowerCase()));
  return words.filter((w) => w && !have.has(w.trim().toLowerCase()));
}

// For a copy of the person's data: the answers as lines, in their words.
export function yoursLines(yours, say) {
  const lines = [];
  if (yours.calm.length) lines.push(say('calm.q') + ' ' + yours.calm.map((id) => say('calm.' + id)).join(', '));
  if (yours.hard) lines.push(say('hard.q') + ' ' + say('hard.' + yours.hard));
  if (yours.more.length) lines.push(say('more.q') + ' ' + yours.more.map((id) => say('more.' + id)).join(', '));
  return lines;
}
