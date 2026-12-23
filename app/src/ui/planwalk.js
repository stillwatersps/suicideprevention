// "My plan, step by step" (#tl-planwalk): the person's own safety plan, one part at a time, in the order they wrote it,
// for a hard moment. Parts with nothing in them are left out, except part 5, which always holds 988 and 911. The plan
// itself is never changed here; only the optional "Did this help?" at the end is kept (src/ui/helped.js). The crisis
// bar stays at the top the whole time. A draft: no licensed reviewer has seen it.
import { PEOPLE_PARTS } from '../logic/plan.js';
import { callable, calledBy } from '../logic/phone.js';
import { walkParts, hasWritten, stepTo } from '../logic/planwalk.js';
import { state, onChange } from './state.js';
import { t } from './words.js';
import { el, drawNumber } from './components.js';
import { showHelped } from './helped.js';
import { $, $$ } from '../core/dom.js';

let parts = [];
let at = 0;

// A part's name as the plan screen shows it, without its number ("2. Things I can do on my own" → "Things I can do on my own").
const partName = (part) => ($('#tl-plan-' + part + '-title') || { textContent: '' }).textContent.trim().replace(/^\d+\.\s*/, '');

function itemRow(part, item) {
  const li = el('li', 'tl-plan-item');
  if (!PEOPLE_PARTS.includes(part)) { li.appendChild(el('span', 'tl-plan-text', item)); return li; }
  li.appendChild(el('span', 'tl-plan-text', item.name));
  if (item.phone && item.phone !== item.name) li.appendChild(drawNumber(el('span', 'tl-plan-number'), item.phone));
  const number = callable(item.phone);
  if (number) {
    // The person's own people, with their own numbers: never a crisis line, and nothing is dialled until they tap.
    const row = el('span', 'tl-row');
    const name = calledBy(item.name, item.phone);
    const call = el('a', 'tl-btn tl-btn-secondary tl-plan-call', t('plan.call', { name }));
    call.href = 'tel:' + number;
    const text = el('a', 'tl-btn tl-btn-quiet tl-plan-call', t('planwalk.text', { name }));
    text.href = 'sms:' + number;
    row.append(call, text);
    li.appendChild(row);
  }
  return li;
}

function show(index, focus) {
  at = index;
  const done = at >= parts.length;
  $('#tl-planwalk-step').hidden = done;
  $('#tl-planwalk-end').hidden = !done;
  if (done) {
    if (focus) $('#tl-planwalk-end-title').focus();
    showHelped('planwalk');
    return;
  }
  const part = parts[at];
  $('#tl-planwalk-count').textContent = t('planwalk.count', { n: at + 1, total: parts.length });
  $('#tl-planwalk-step-title').textContent = partName(part);
  $$('[data-planwalk-prompt]').forEach((p) => { p.hidden = p.getAttribute('data-planwalk-prompt') !== part; });
  const list = $('#tl-planwalk-items');
  list.textContent = '';
  (state.plan[part] || []).forEach((item) => list.appendChild(itemRow(part, item)));
  list.hidden = list.children.length === 0;
  $('#tl-planwalk-crisis').hidden = part !== 'pros';
  $('#tl-planwalk-back').hidden = at === 0;
  $('#tl-planwalk-next').textContent = t(at === parts.length - 1 ? 'planwalk.finish' : 'planwalk.next');
  if (focus) $('#tl-planwalk-step-title').focus();
}

function start(focus) {
  parts = walkParts(state.plan);
  const written = hasWritten(state.plan);
  $('#tl-planwalk-empty').hidden = written;
  $('#tl-planwalk-step').hidden = !written;
  $('#tl-planwalk-end').hidden = true;
  $('#tl-planwalk-end-done').hidden = false;
  $('#tl-planwalk-end-stopped').hidden = true;
  if (written) show(0, focus);
}

// The ways in are shown only when there is a plan to go through.
export function renderPlanwalkEntries() {
  const written = hasWritten(state.plan);
  $$('[data-planwalk-open]').forEach((button) => { button.hidden = !written; });
}

export function initPlanwalk(shell) {
  const screen = $('#tl-planwalk');
  if (!screen) return;
  $('#tl-planwalk-next').addEventListener('click', () => show(stepTo(at, 1, parts.length), true));
  $('#tl-planwalk-back').addEventListener('click', () => show(stepTo(at, -1, parts.length), true));
  $('#tl-planwalk-stop').addEventListener('click', () => {
    show(parts.length, false);
    $('#tl-planwalk-end-done').hidden = true;
    $('#tl-planwalk-end-stopped').hidden = false;
    $('#tl-planwalk-end-title').focus();
  });
  $('#tl-planwalk-again').addEventListener('click', () => start(true));
  shell.onShow('planwalk', () => start(false));
  shell.onHide('planwalk', () => { $('#tl-planwalk-items').textContent = ''; }); // drawn again each time; no copy waits here
  onChange((what) => { if (what === 'plan') renderPlanwalkEntries(); });
  renderPlanwalkEntries();
}
