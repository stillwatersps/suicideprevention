// Reflections (the questions in #ci-rediscover): a few starter ideas under each question, only suggestions, so a
// question doesn't feel like a task. Tapping one puts its first words in the box, ready to finish or change; nothing
// is kept until the person taps "Keep this reflection", as before. The words are in redesign.en.html (reflect.*).
// A draft: no licensed reviewer has seen it.
import { t } from './words.js';

const $$ = (sel, scope) => Array.from((scope || document).querySelectorAll(sel));
const ELLIPSIS = '…';

// "Weekends, because…" becomes "Weekends, because " in the box.
function firstWords(words) {
  let begin = words.trim();
  while (begin.endsWith(ELLIPSIS) || begin.endsWith('.')) begin = begin.slice(0, -1).trim();
  return begin + ' ';
}

export function initReflect() {
  const cards = $$('#ci-rediscover .ci-card[data-reflection]');
  if (!cards.length) return;
  const panel = document.getElementById('ci-rediscover');
  const lead = panel && panel.querySelector('.ci-lead');
  if (lead && !panel.querySelector('.tl-reflect-light')) {
    const light = document.createElement('p');
    light.className = 'ci-note tl-reflect-light';
    light.textContent = t('reflect.light');
    lead.insertAdjacentElement('afterend', light);
  }
  cards.forEach((card) => {
    const key = card.getAttribute('data-reflection');
    const box = card.querySelector('textarea');
    if (!box || card.querySelector('.tl-reflect-ideas')) return;
    const starts = [1, 2, 3].map((i) => t('reflect.' + key + '.' + i)).filter((w) => w && !w.startsWith('reflect.'));
    if (!starts.length) return;
    const wrap = document.createElement('div');
    wrap.className = 'tl-reflect-ideas';
    const label = document.createElement('p');
    label.className = 'tl-reflect-label';
    label.id = 'tl-reflect-' + key;
    label.textContent = t('reflect.ideas');
    const row = document.createElement('p');
    row.className = 'tl-row tl-reflect-row';
    row.setAttribute('role', 'group');
    row.setAttribute('aria-labelledby', label.id);
    starts.forEach((words) => {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'tl-chip tl-reflect-chip';
      chip.textContent = words;
      chip.addEventListener('click', () => {
        const begin = firstWords(words);
        box.value = box.value.trim() ? box.value.trimEnd() + '\n' + begin : begin;
        box.focus();
        box.setSelectionRange(box.value.length, box.value.length);
        box.dispatchEvent(new Event('input', { bubbles: true }));
      });
      row.appendChild(chip);
    });
    wrap.append(label, row);
    box.insertAdjacentElement('beforebegin', wrap);
  });
}
