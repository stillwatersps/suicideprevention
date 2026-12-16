// The open-source notices (#tl-licenses), from assets/licenses.js (made by tools/build-redesign.mjs, shared by both
// languages so each page stays under its size limit). Put on the screen as the app starts, in their original English.
import { el } from './components.js';

export function initLicenses() {
  const box = document.getElementById('tl-licenses-text');
  const parts = typeof window !== 'undefined' && window.__tlLicenses;
  if (!box || box.firstChild || !Array.isArray(parts)) return;
  parts.forEach((part) => {
    const name = el('h3', 'tl-headline tl-license-name', part.names);
    name.lang = 'en';
    const text = el('p', 'tl-license', part.text);
    text.lang = 'en';
    box.append(name, text);
  });
}
