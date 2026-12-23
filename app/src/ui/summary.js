// "A summary for an appointment": the person ticks what goes on a short page of their own
// records, sees every word of it, and hands it to the phone's share sheet. Put together each time
// from what is on the phone (src/logic/summary.js). Nothing ticked or typed here is kept, and
// nothing leaves unless they send it. A draft.
import { CONFIG } from '../core/config.js';
import { buildSummary, sincePeriod, periodDays, dayLines } from '../logic/summary.js';
import { oneLine, listOf } from '../logic/export.js';
import { PARTS, planLines } from '../logic/plan.js';
import { dateKey } from '../logic/streaks.js';
import { handFile } from './export.js';
import { state } from './state.js';
import { t, lang } from './words.js';
import { wordsGone } from './forget-typing.js';
import { devLog } from '../core/dev.js';
import { $ } from '../core/dom.js';

const heading = (sel) => { const node = $(sel); return node ? node.textContent.trim() : ''; };
const when = (value, options) => {
  const date = new Date(value);
  if (isNaN(date)) return '';
  try { return date.toLocaleString(lang(), options); } catch (e) { return date.toISOString(); }
};

// The records for the days chosen, as lines. Put together when the screen opens and when a choice changes; while the person
// types, the same lines are used again (`ready`): after years of check-ins, doing it for every letter stopped the page.
let ready = null;
function records(ctx) {
  const days = periodDays(($('input[name="tl-summary-days"]:checked') || {}).value, CONFIG.summary.days);
  const since = new Date();
  since.setDate(since.getDate() - (days - 1));
  const sinceKey = dateKey(since);

  const checkins = dayLines(sincePeriod(ctx.logLines(since), (entry) => entry.t, sinceKey, dateKey).map((entry) => ({ day: entry.day, line: oneLine(entry.line) })));

  const page = ctx.api.getState() || {};
  const journal = sincePeriod(listOf(page.entries, (entry) => typeof entry.text === 'string'), (entry) => entry.date, sinceKey, dateKey).map((entry) => [
    [when(entry.date, { year: 'numeric', month: 'long', day: 'numeric' }), oneLine(entry.mood)].filter(Boolean).join(' · '), oneLine(entry.prompt), String(entry.text).trim(),
  ].filter(Boolean).join('\n'));

  const plan = planLines(state.plan, Object.fromEntries(PARTS.map((part) => [part, heading('#tl-plan-' + part + '-title')])));

  return { days, checkins, journal, plan };
}

// The page as it would be shared right now, from what is ticked.
function summaryText(ctx, typing) {
  if (!typing || !ready) ready = records(ctx);
  const { days, checkins, journal, plan } = ready;
  return buildSummary({
    words: {
      title: t('summary.title'),
      made: t('summary.made', { date: when(new Date(), { year: 'numeric', month: 'long', day: 'numeric' }), days }),
      note: t('summary.note'),
      none: t('summary.none'),
      own: t('summary.own'),
      ask: t('summary.ask'),
      checkins: t('export.checkins'),
      journal: heading('#ci-journal-title'),
      plan: t('plan.title'),
    },
    choices: { checkins: $('#tl-summary-checkins').checked, journal: $('#tl-summary-journal').checked, plan: $('#tl-summary-plan').checked },
    checkins,
    journal,
    plan,
    own: $('#tl-summary-own').value,
    ask: $('#tl-summary-ask').value,
    maxAsk: CONFIG.summary.maxAsk,
  });
}

// The page shows every word that would be shared, and offers to share only when there is a page.
function render(ctx, typing) {
  const out = summaryText(ctx, typing);
  $('#tl-summary-empty').hidden = !out.empty;
  $('#tl-summary-out').hidden = out.empty;
  // Drawn again only when it says something else: a long one, drawn anew, moved Share from under the finger.
  const preview = $('#tl-summary-preview');
  if (preview.textContent !== out.text) window.TidelightCheckIn.write(preview, out.text);
  $('#tl-summary-note').hidden = true;
}

// Each visit starts the same way: check-ins ticked, the rest not, and nothing typed. Nothing is
// left on from last time, because none of it is kept.
function startOver() {
  $('#tl-summary-checkins').checked = true;
  $('#tl-summary-journal').checked = false;
  $('#tl-summary-plan').checked = false;
  if ($('#tl-summary-ask').value || $('#tl-summary-own').value) wordsGone();
  $('#tl-summary-ask').value = '';
  $('#tl-summary-own').value = '';
  const first = $('input[name="tl-summary-days"]');
  if (first) first.checked = true;
}

export function initSummary(shell, ctx) {
  const screen = $('#tl-summary');
  if (!screen) return;
  shell.onShow('summary', () => { if (!shell.isBack || !shell.isBack()) startOver(); render(ctx); });
  // The page is put together again each time: a copy on a hidden screen would outlast what it was made from.
  shell.onHide('summary', () => { ready = null; $('#tl-summary-preview').textContent = ''; });
  // Delete everything: what was typed here goes, and the page already put together from the records with it.
  window.addEventListener('tidelight-erased', () => { ready = null; startOver(); $('#tl-summary-preview').textContent = ''; });
  screen.addEventListener('change', () => render(ctx));
  $('#tl-summary-ask').addEventListener('input', () => render(ctx, true));
  $('#tl-summary-own').addEventListener('input', () => render(ctx, true));
  $('#tl-summary-share').addEventListener('click', async () => {
    const note = $('#tl-summary-note');
    note.hidden = true;
    const out = summaryText(ctx);
    if (out.empty) return;
    let outcome = 'failed';
    try { outcome = await handFile(t('summary.fileName'), out.text); } catch (e) { devLog('summary', e); }
    if (outcome === 'cancelled') return; // the sheet was closed: nothing happened, so nothing to say
    note.textContent = t(outcome === 'done' ? 'summary.done' : 'summary.failed');
    note.hidden = false;
  });
}
