// "People I support" (#tl-supporting, on the My circle tab): the other side of a trust circle, on the supporter's own
// phone. Turned on by "Someone added me to their circle". A short list of names, each with what helps them, in the
// supporter's words. Saved on this phone only (src/logic/supporting.js); never sent, and nobody is told.
// A draft: no licensed reviewer has seen it.
import { CONFIG } from '../core/config.js';
import { addSupported, updateSupported, removeSupported } from '../logic/supporting.js';
import { state, replace } from './state.js';
import { t } from './words.js';
import { $, $$ } from '../core/dom.js';

const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

function say(key, values) {
  const status = $('#tl-supporting-status');
  status.textContent = key ? t(key, values) : '';
  status.hidden = !key;
}

// `typing`: someone else on the list changed, so words typed for the others and not saved yet stay in their fields.
export function renderSupporting(typing) {
  const box = $('#tl-supporting');
  if (!box) return;
  const kept = state.supporting;
  $('#tl-supporting-off').hidden = kept.on;
  $('#tl-supporting-on').hidden = !kept.on;
  const list = $('#tl-supporting-list');
  const typed = new Map();
  if (typing) $$('.tl-supporting-person', list).forEach((item) => { typed.set(item.dataset.id, $('.tl-supporting-helps', item).value); });
  list.textContent = '';
  kept.people.forEach((person) => {
    const item = $('#tl-supporting-person').content.firstElementChild.cloneNode(true);
    item.dataset.id = person.id;
    $('.tl-supporting-who', item).textContent = person.name;
    const field = $('.tl-supporting-helps', item);
    const fieldId = 'tl-supporting-helps-' + person.id;
    field.id = fieldId;
    window.TidelightCheckIn.fill(field, typed.has(person.id) ? typed.get(person.id) : person.helps);
    const label = $('.tl-supporting-helps-label', item);
    label.setAttribute('for', fieldId);
    label.textContent = t('supporting.helpsFor', { name: person.name });
    list.appendChild(item);
  });
  $('#tl-supporting-empty').hidden = kept.people.length > 0;
  $('#tl-supporting-add').disabled = kept.people.length >= CONFIG.supporting.maxPeople;
}

export function initSupporting(shell) {
  const box = $('#tl-supporting');
  if (!box) return;
  const limits = CONFIG.supporting;
  $('#tl-supporting-start').addEventListener('click', async () => {
    await replace('supporting', Object.assign({}, state.supporting, { on: true }));
    renderSupporting();
    // First what they will and won't see, on screen and read out, then the name field below it. Focusing
    // the field instead scrolled that line out of sight with larger text (the test with every bot).
    const see = $('#tl-supporting-see');
    see.setAttribute('tabindex', '-1');
    see.focus({ preventScroll: true });
    see.scrollIntoView({ block: 'center', behavior: 'instant' });
  });
  const add = async () => {
    const input = $('#tl-supporting-name');
    const { list, problem } = addSupported(state.supporting, input.value, { id: newId(), now: new Date(), limits });
    if (problem) { say(problem === 'full' ? 'supporting.full' : 'supporting.empty'); input.focus(); return; }
    await replace('supporting', list);
    const name = list.people[list.people.length - 1].name;
    input.value = '';
    renderSupporting(true);
    say('supporting.added', { name });
    input.focus();
  };
  $('#tl-supporting-add').addEventListener('click', add);
  $('#tl-supporting-name').addEventListener('keydown', (event) => { if (event.key === 'Enter') { event.preventDefault(); add(); } });
  $('#tl-supporting-list').addEventListener('click', async (event) => {
    const item = event.target.closest('.tl-supporting-person');
    if (!item) return;
    const id = item.dataset.id;
    const person = state.supporting.people.find((p) => p.id === id);
    if (!person) return;
    if (event.target.closest('.tl-supporting-save')) {
      await replace('supporting', updateSupported(state.supporting, id, $('.tl-supporting-helps', item).value, limits));
      say('supporting.saved');
    }
    if (event.target.closest('.tl-supporting-remove')) {
      await replace('supporting', removeSupported(state.supporting, id));
      renderSupporting(true);
      say('supporting.removed', { name: person.name });
      $('#tl-supporting-title').focus({ preventScroll: true });
    }
  });
  $('#tl-supporting-stop').addEventListener('click', () => { $('#tl-supporting-stop-ask').hidden = false; $('#tl-supporting-stop-no').focus(); });
  $('#tl-supporting-stop-no').addEventListener('click', () => { $('#tl-supporting-stop-ask').hidden = true; $('#tl-supporting-stop').focus(); });
  $('#tl-supporting-stop-yes').addEventListener('click', async () => {
    await replace('supporting', { on: false, people: [] });
    $('#tl-supporting-stop-ask').hidden = true;
    say('');
    renderSupporting();
    $('#tl-supporting-title').focus({ preventScroll: true });
  });
  // Two lines on this tab say someone's name: this one, and "Messages opened" (src/extras.js). Neither waits there for
  // whoever opens the tab next. Exit leaves the tab too.
  shell.onHide('friends', () => {
    say('');
    const opened = $('.app-circle-invited');
    if (opened) { opened.textContent = ''; opened.hidden = true; }
  });
  renderSupporting();
}
