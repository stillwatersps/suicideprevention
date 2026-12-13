// "A summary for an appointment": a short page of the person's own records, to bring to a doctor,
// a therapist, or a counselor. Only what they tick goes on it, in the words they recorded.
//
// What this is not, on purpose: nothing is counted, averaged, scored, charted, or interpreted, and
// nothing is added that the person did not record or type. Pure: no browser and no phone in here,
// so Node can test it. A draft. No licensed reviewer has seen the idea or the page it makes.
import { buildExport } from './export.js';

// The items whose time falls on or after the first day that counts. Anything without a readable
// time is left out. `dateKey` turns a Date into the day it belongs to (local time).
export function sincePeriod(items, when, sinceKey, dateKey) {
  return (Array.isArray(items) ? items : []).filter((item) => {
    if (!item || typeof item !== 'object') return false;
    const date = new Date(when(item));
    return !isNaN(date) && dateKey(date) >= sinceKey;
  });
}

// How far back, from what the page says: one of the allowed lengths, or the first of them.
export function periodDays(value, allowed) {
  const days = Number(value);
  return allowed.includes(days) ? days : allowed[0];
}

// One line per day: the day, then each check-in that day, in the person's own words, kept apart by " · ".
// entries: [{ day, line }] in time order. Nothing is counted or left out; only the layout is shorter.
export function dayLines(entries) {
  const out = [];
  (Array.isArray(entries) ? entries : []).forEach((entry) => {
    if (!entry || !entry.line) return;
    const last = out[out.length - 1];
    if (last && last.day === entry.day) last.parts.push(entry.line);
    else out.push({ day: entry.day, parts: [entry.line] });
  });
  return out.map((d) => [d.day, ...d.parts].join(' · '));
}

// words: { title, made, note, none, own, ask, checkins, journal, plan }.
// choices: { checkins, journal, plan }, each true only when the person ticked it.
// checkins, journal, plan: the lines for each, already in the person's words.
// own: what they typed "in my own words" about these weeks, or nothing. It goes first: the one part a
// reader sees before the day-by-day lines, and it is the person's words, never a summary the app made.
// ask: what they typed to ask or say, or nothing.
// Returns { empty, text }. Empty means nothing was ticked and nothing typed: there is no page.
export function buildSummary({ words, choices, checkins, journal, plan, own, ask, maxAsk }) {
  const sections = [];
  const mine = String(own === null || own === undefined ? '' : own).trim().slice(0, maxAsk || 300);
  if (mine) sections.push({ heading: words.own, lines: [mine] });
  const said = String(ask === null || ask === undefined ? '' : ask).trim().slice(0, maxAsk || 300);
  if (said) sections.push({ heading: words.ask, lines: [said] });
  if (choices && choices.checkins === true) sections.push({ heading: words.checkins, lines: checkins });
  if (choices && choices.journal === true) sections.push({ heading: words.journal, lines: journal });
  if (choices && choices.plan === true) sections.push({ heading: words.plan, lines: plan });
  if (!sections.length) return { empty: true, text: '' };
  return { empty: false, text: buildExport({ title: words.title, made: words.made, note: words.note, none: words.none, sections }) };
}
