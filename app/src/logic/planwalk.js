// "My plan, step by step": the safety plan, one part at a time, in the order it was written, in the person's own words.
// Pure rules, no browser and no phone. A draft: no licensed reviewer has seen it.
import { PARTS } from './plan.js';

// The parts to go through: each part with something in it, in the plan's order. Part 5, professionals and crisis
// lines, is always there, because it always holds 988 and 911.
export const walkParts = (plan) => PARTS.filter((part) => part === 'pros' || (Array.isArray(plan[part]) && plan[part].length > 0));

// True when the person has written anything at all; with nothing written there is nothing to go through yet.
export const hasWritten = (plan) => PARTS.some((part) => Array.isArray(plan[part]) && plan[part].length > 0);

// The step after or before this one, kept inside the walk: -1 never, and past the last part is the end (length).
export const stepTo = (index, delta, length) => Math.max(0, Math.min(length, index + delta));
