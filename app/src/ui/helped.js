// "Is this helping?" (src/logic/helped.js): a short, optional question at the end of some tools, and every two weeks
// on Home, "Is Tidelight helping?". Answers stay on this phone, for the person to look back on in What tends to help.
// Never asked on a day with a very low check-in. Two "Not really" answers in a row bring a gentle note that other help
// may suit them better. Every word is on the page. A draft: no licensed reviewer has seen it.
import { CONFIG } from '../core/config.js';
import { ASKING, addAnswer, addOverall, answeredToday, overallDue, notHelpingTwice, summary } from '../logic/helped.js';
import { offerShows } from '../logic/yours.js';
import { state, replace, todayKey, isQuiet } from './state.js';
import { t, lang } from './words.js';
import { el } from './components.js';
import { devLog } from '../core/dev.js';

const $ = (sel, scope) => (scope || document).querySelector(sel);
const $$ = (sel, scope) => Array.from((scope || document).querySelectorAll(sel));
const limits = CONFIG.helped;

async function keep(next) {
  if (next === state.helped) return;
  try { await replace('helped', next); } catch (e) { devLog('helped', e); state.helped = next; }
}

// Kept from a tool's own question (Ten minutes at a time asks "How are things now?").
export async function recordHelped(tool, answer) {
  if (isQuiet()) return;
  await keep(addAnswer(state.helped, tool, todayKey(), answer, limits));
}

// The question at the end of a tool: shown unless today is a quiet day or it was answered today.
export function showHelped(tool) {
  const slot = $('[data-helped-slot="' + tool + '"]');
  if (!slot || !$('[data-helped-ask]', slot)) return;
  slot.hidden = isQuiet() || answeredToday(state.helped, tool, todayKey());
  $('[data-helped-ask]', slot).hidden = false;
  $('[data-helped-said]', slot).hidden = true;
}

function sayDate(day) {
  const [y, m, d] = day.split('-').map(Number);
  try { return new Date(y, m - 1, d, 12).toLocaleDateString(lang(), { month: 'long', day: 'numeric' }); } catch (e) { return day; }
}

// What tends to help: the person's own answers, in words. No score, no chart.
export function renderHelpedAnswers() {
  const box = $('#tl-helps-said');
  if (!box) return;
  const since = new Date();
  since.setDate(since.getDate() - (limits.showDays - 1));
  const sinceKey = since.getFullYear() + '-' + String(since.getMonth() + 1).padStart(2, '0') + '-' + String(since.getDate()).padStart(2, '0');
  const tools = summary(state.helped, sinceKey);
  const overall = state.helped.overall.filter((x) => x.day >= sinceKey);
  box.hidden = tools.length === 0 && overall.length === 0;
  const list = $('#tl-helps-said-list');
  list.textContent = '';
  tools.forEach((s) => list.appendChild(el('li', '', t('helped.line', { name: t('tool.' + s.tool), yes: s.yes, little: s.little, no: s.no }))));
  list.hidden = tools.length === 0;
  const said = $('#tl-helps-overall-list');
  said.textContent = '';
  overall.forEach((x) => said.appendChild(el('li', '', t('helped.overallLine', { date: sayDate(x.day), answer: t('helped.overall.' + x.a) }))));
  $('#tl-helps-overall').hidden = overall.length === 0;
}

// Home: every two weeks, "Is Tidelight helping?". Not on a quiet day, and not on a day the app already asks something else.
export function renderHelpedHome() {
  const card = $('#tl-home-helping');
  if (!card) return;
  const today = todayKey();
  if (card.getAttribute('data-answered') === today) return; // the thanks, or the gentle note, stays until Home is left
  const otherAsk = offerShows(state.yours, today, { onboarded: state.onboarding.completed, quiet: isQuiet() });
  card.hidden = !(state.onboarding.completed && !isQuiet() && !otherAsk && overallDue(state.helped, state.yours.firstDay, today, limits.everyDays));
}

function resetHomeCard(card) {
  card.removeAttribute('data-answered');
  $('#tl-home-helping-ask').hidden = false;
  $('#tl-home-helping-care').hidden = true;
  $('#tl-home-helping-thanks').hidden = true;
}

export function initHelped(shell) {
  const template = $('#tl-helped-template');
  if (!template) return;
  $$('[data-helped-slot]').forEach((slot) => {
    const tool = slot.getAttribute('data-helped-slot');
    slot.appendChild(template.content.cloneNode(true));
    const q = $('[data-helped-q]', slot);
    q.id = 'tl-helped-q-' + tool;
    $('[role="group"]', slot).setAttribute('aria-labelledby', q.id);
    slot.addEventListener('click', async (event) => {
      const b = event.target.closest('[data-helped-answer]');
      if (!b) return;
      await keep(addAnswer(state.helped, tool, todayKey(), b.getAttribute('data-helped-answer'), limits));
      $('[data-helped-ask]', slot).hidden = true;
      const said = $('[data-helped-said]', slot);
      said.hidden = false;
      said.focus();
    });
  });
  // Tools whose question sits at the foot of the screen.
  ['ground', 'wind', 'kind', 'reframe'].forEach((tool) => shell.onShow(tool, () => showHelped(tool)));
  const card = $('#tl-home-helping');
  if (card) {
    card.addEventListener('click', async (event) => {
      const b = event.target.closest('[data-helping-answer]');
      if (!b) return;
      const today = todayKey();
      await keep(addOverall(state.helped, today, b.getAttribute('data-helping-answer'), limits));
      card.setAttribute('data-answered', today);
      $('#tl-home-helping-ask').hidden = true;
      const note = notHelpingTwice(state.helped) ? $('#tl-home-helping-care') : $('#tl-home-helping-thanks');
      note.hidden = false;
      note.focus();
    });
    shell.onShow('home', () => {
      if (card.getAttribute('data-answered')) resetHomeCard(card);
      renderHelpedHome();
    });
  }
  shell.onShow('helps', renderHelpedAnswers);
  renderHelpedHome();
}

export const HELPED_TOOLS = ASKING;
