// "Make Tidelight yours" (src/logic/yours.js): three optional questions on their own screen
// (#tl-yours), offered once on Home from the second day of use (#tl-home-yours-offer), and always in
// Settings. The answers decide what Home shows first (#tl-home-yours). Every word is on the page;
// only choice ids are saved, on this phone. A prototype: no licensed reviewer has seen it.
import { CONFIG } from '../core/config.js';
import { CALM, MORE, QUESTIONS, PICKS, emptyYours, hasAnswers, offerShows, picksFor, partOfDay, inHardTime, planChoices, missingFromPlan } from '../logic/yours.js';
import { cleanPlan } from '../logic/plan.js';
import { state, save, replace, todayKey, isQuiet } from './state.js';
import { t } from './words.js';
import { el, choiceGroup } from './components.js';
import { openTool } from './toolkit.js';
import { renderPlan } from './plan.js';
import { devLog } from '../core/dev.js';

const $ = (sel, scope) => (scope || document).querySelector(sel);
const $$ = (sel, scope) => Array.from((scope || document).querySelectorAll(sel));
const limits = CONFIG.yours;
let shellRef = null;
let step = 0;
const groups = {};

// A choice's own words, as its button shows them (the export and the safety plan use these too).
export const choiceWords = (question, id) => { const b = $('#tl-yours-' + question + ' [data-value="' + id + '"] .tl-choice-title'); return b ? b.textContent.trim() : ''; };
const questionWords = (question) => { const h = $('#tl-yours-' + question + '-title'); return h ? h.textContent.trim() : ''; };
export const sayYours = (key) => { const [q, id] = key.split('.'); return id === 'q' ? questionWords(q) : choiceWords(q, id); };
const pickName = (id) => (PICKS[id].push ? ($('#tl-' + PICKS[id].push + '-title') || { textContent: '' }).textContent.trim() : t('tool.' + id));

function openPick(id) {
  if (PICKS[id].push) shellRef.pushFrom(PICKS[id].push);
  else openTool(shellRef, PICKS[id].tool);
}
function pickButton(id, cls) {
  const b = el('button', cls || 'tl-btn tl-btn-secondary', pickName(id));
  b.type = 'button';
  b.setAttribute('data-yours-open', id);
  return b;
}

async function keep(change) {
  try { await save('yours', change); } catch (e) { devLog('yours', e); Object.assign(state.yours, change); }
}

// Home: the offer, once, and what the answers show first.
export function renderYoursHome() {
  const offer = $('#tl-home-yours-offer');
  if (!offer) return;
  const today = todayKey();
  if (state.onboarding.completed && !state.yours.firstDay) keep({ firstDay: today });
  offer.hidden = !offerShows(state.yours, today, { onboarded: state.onboarding.completed, quiet: isQuiet() });
  const box = $('#tl-home-yours');
  const picks = picksFor(state.yours, limits.maxPicks);
  box.hidden = !state.onboarding.completed || picks.length === 0;
  if (box.hidden) return;
  const hour = new Date().getHours();
  // In the part of the day they said is often harder, the card says "For this evening", nothing more:
  // someone else glancing at Home learns nothing from it.
  $('#tl-home-yours-title').textContent = inHardTime(state.yours, hour) ? t('yours.home.now.' + partOfDay(hour)) : t('yours.home.picked');
  const list = $('#tl-home-yours-list');
  list.textContent = '';
  picks.forEach((id) => list.appendChild(pickButton(id)));
}

function say(key, values) {
  const status = $('#tl-yours-status');
  status.textContent = key ? t(key, values) : '';
  status.hidden = !key;
}

function showStep(n, focus) {
  step = n;
  QUESTIONS.forEach((q, i) => { $('#tl-yours-step-' + q).hidden = i !== n; });
  $('#tl-yours-done').hidden = n !== QUESTIONS.length;
  $('#tl-yours-intro').hidden = n !== 0;
  if (n === QUESTIONS.length) renderDone();
  if (focus) {
    const target = n === QUESTIONS.length ? $('#tl-yours-done-title') : $('#tl-yours-' + QUESTIONS[n] + '-title');
    if (target) target.focus();
  }
}

function renderDone() {
  const picks = picksFor(state.yours, limits.maxPicks);
  const list = $('#tl-yours-picks');
  list.textContent = '';
  picks.forEach((id) => { const li = el('li'); li.appendChild(pickButton(id)); list.appendChild(li); });
  $('#tl-yours-picks-box').hidden = picks.length === 0;
  $('#tl-yours-none').hidden = picks.length > 0;
  const words = planChoices(state.yours).map((id) => choiceWords('calm', id));
  const missing = missingFromPlan(words, state.plan.coping);
  $('#tl-yours-plan-box').hidden = missing.length === 0;
  $('#tl-yours-plan-words').textContent = missing.join(', ');
  const hard = ['morning', 'afternoon', 'evening', 'night'].includes(state.yours.hard);
  $('#tl-yours-hard-note').hidden = !hard || picks.length === 0;
  if (hard) $('#tl-yours-hard-note').textContent = t('yours.done.hard.' + state.yours.hard);
  $('#tl-yours-forget').hidden = !hasAnswers(state.yours);
}

async function answer(question, value) {
  const change = {};
  change[question] = value;
  await keep(Object.assign(change, { answeredAt: todayKey(), offer: 'done' }));
}

async function addToPlan() {
  const words = missingFromPlan(planChoices(state.yours).map((id) => choiceWords('calm', id)), state.plan.coping);
  if (!words.length) return;
  const next = cleanPlan(Object.assign({}, state.plan, { coping: state.plan.coping.concat(words), updatedAt: new Date().toISOString() }), CONFIG.plan);
  const added = next.coping.length - state.plan.coping.length;
  try { await replace('plan', next); } catch (e) { devLog('yours plan', e); state.plan = next; }
  renderPlan();
  renderDone();
  say(added < words.length ? 'yours.plan.full' : 'yours.plan.added');
  $('#tl-yours-status').focus();
}

async function forget() {
  const firstDay = state.yours.firstDay;
  try { await replace('yours', Object.assign(emptyYours(), { firstDay, offer: 'done' })); } catch (e) { devLog('yours forget', e); }
  QUESTIONS.forEach((q) => groups[q].set([]));
  renderYoursHome();
  showStep(0);
  say('yours.forgotten');
  $('#tl-yours-status').focus();
}

export function initYours(shell) {
  shellRef = shell;
  const screen = $('#tl-yours');
  if (!screen) return;
  groups.calm = choiceGroup($('#tl-yours-calm'), { multiple: true, onChange: (v) => { say(''); return v; } });
  groups.hard = choiceGroup($('#tl-yours-hard'), { onChange: () => say('') });
  groups.more = choiceGroup($('#tl-yours-more'), {
    multiple: true,
    onChange: (picked, button) => {
      say('');
      if (picked.length > limits.maxMore) { button.setAttribute('aria-pressed', 'false'); say('yours.more.max'); }
    },
  });
  screen.addEventListener('click', async (event) => {
    const next = event.target.closest('[data-yours-next]');
    const skip = event.target.closest('[data-yours-skip]');
    const back = event.target.closest('[data-yours-prev]');
    const open = event.target.closest('[data-yours-open]');
    if (open) { openPick(open.getAttribute('data-yours-open')); return; }
    if (back) { say(''); showStep(Math.max(0, step - 1), true); return; }
    if (next || skip) {
      const q = QUESTIONS[step];
      if (skip) groups[q].set([]);
      const value = groups[q].get();
      await answer(q, q === 'hard' ? value : (value || []));
      say('');
      showStep(step + 1, true);
      renderYoursHome();
    }
  });
  $('#tl-yours-plan').addEventListener('click', addToPlan);
  $('#tl-yours-forget').addEventListener('click', forget);
  $('#tl-yours-again').addEventListener('click', () => { say(''); showStep(0, true); });
  const home = $('#tl-home-yours');
  if (home) home.addEventListener('click', (event) => { const open = event.target.closest('[data-yours-open]'); if (open) openPick(open.getAttribute('data-yours-open')); });
  $('#tl-home-yours-later').addEventListener('click', async () => {
    await keep({ offer: 'dismissed' });
    renderYoursHome();
    const note = $('#tl-home-yours-note');
    note.hidden = false;
    note.focus();
  });
  shell.onShow('yours', () => {
    say('');
    groups.calm.set(state.yours.calm);
    groups.hard.set(state.yours.hard ? [state.yours.hard] : []);
    groups.more.set(state.yours.more);
    showStep(hasAnswers(state.yours) ? QUESTIONS.length : 0);
  });
  shell.onShow('home', () => { $('#tl-home-yours-note').hidden = true; renderYoursHome(); });
  renderYoursHome();
}

// Kept for the tests: the lists of choices, so a test can check every one is on the page.
export const YOURS_CHOICES = { calm: CALM.map((c) => c.id), more: MORE.map((c) => c.id) };
