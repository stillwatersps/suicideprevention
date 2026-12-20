// Features set aside for now (December 20, 2026, at a founder's request, to make the app simpler). A shelved feature is
// hidden everywhere and does nothing, but its code and words stay, so it comes back by changing one line in
// CONFIG.shelved. Tests that still check a shelved feature bring it back for themselves with
// window.__tidelight.unshelve = ['streaks', ...]; a real phone never sets that.
import { CONFIG } from './config.js';

const back = () => (typeof window !== 'undefined' && window.__tidelight && Array.isArray(window.__tidelight.unshelve) ? window.__tidelight.unshelve : []);
export const shelved = (name) => Boolean(CONFIG.shelved && CONFIG.shelved[name]) && !back().includes(name);

// The page hides what is marked data-shelf-item="<name>" for each shelved feature (src/redesign.css).
export function applyShelf() {
  if (typeof document === 'undefined') return;
  document.documentElement.setAttribute('data-shelf', Object.keys(CONFIG.shelved || {}).filter(shelved).join(' '));
}
