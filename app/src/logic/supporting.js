// People I support: the other side of a trust circle, kept on the supporter's own phone. A short list of the people
// who added this person to their circle, each with what helps them, in their words. No account and no server: it is
// never sent anywhere, and the person being supported doesn't need to know it exists. A draft: no reviewer has seen it.
// Pure, so Node can test it.

import { unforced } from './reminder-words.js';

export function emptySupporting() {
  return { on: false, people: [] };
}

const text = (value, max) => (typeof value === 'string' ? value.replace(/\s+$/, '').slice(0, max) : '');

// Whatever was stored comes back whole or empty, never broken: unknown fields go, long text is cut to its limit.
export function cleanSupporting(value, limits) {
  const out = emptySupporting();
  if (!value || typeof value !== 'object') return out;
  out.on = value.on === true;
  const seen = new Set();
  (Array.isArray(value.people) ? value.people : []).forEach((p) => {
    if (!p || typeof p !== 'object' || typeof p.id !== 'string' || !p.id || seen.has(p.id)) return;
    const name = unforced(text(p.name, limits.nameMax)).trim();
    if (!name || out.people.length >= limits.maxPeople) return;
    seen.add(p.id);
    out.people.push({ id: p.id, name, helps: text(p.helps, limits.helpsMax), added: typeof p.added === 'string' ? p.added : '' });
  });
  return out;
}

// Adds a person by name. Returns the new list, and why not when it can't.
export function addSupported(current, name, { id, now, limits }) {
  const clean = unforced(name || '').trim().slice(0, limits.nameMax);
  if (!clean) return { list: current, problem: 'empty' };
  if (current.people.length >= limits.maxPeople) return { list: current, problem: 'full' };
  return { list: Object.assign({}, current, { people: current.people.concat([{ id, name: clean, helps: '', added: now.toISOString() }]) }) };
}

export function updateSupported(current, id, helps, limits) {
  return Object.assign({}, current, { people: current.people.map((p) => (p.id === id ? Object.assign({}, p, { helps: text(helps, limits.helpsMax) }) : p)) });
}

export function removeSupported(current, id) {
  return Object.assign({}, current, { people: current.people.filter((p) => p.id !== id) });
}
