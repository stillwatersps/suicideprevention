// "My growth" (#tl-growth, from the My circle tab): how often the person used Tidelight in the last four weeks, never
// what they wrote, chose or felt (src/logic/growth.js), and a message for their circle that they see first and send
// themselves from Messages. Also keeps the small tally the counts need for the Hope box and kept reflections: a number
// per day, never the words. A draft: no licensed reviewer has seen it.
import { Capacitor } from '@capacitor/core';
import { CONFIG } from '../core/config.js';
import { KEYS } from '../core/storage.js';
import { store } from '../core/device-storage.js';
import { growthWeeks, growthMessage, addToTally } from '../logic/growth.js';
import { smsLink } from '../extras-logic.js';
import { state, replace } from './state.js';
import { t } from './words.js';

const $ = (sel, scope) => (scope || document).querySelector(sel);
const $$ = (sel, scope) => Array.from((scope || document).querySelectorAll(sel));
const ROWS = ['checkins', 'meditations', 'hope', 'reflections', 'journal', 'goodDays'];
let ctxRef = null;

async function count(kind) {
  await replace('activity', addToTally(state.activity, kind, new Date(), CONFIG.growth.keepDays));
}

function weeks() {
  const api = ctxRef && ctxRef.api;
  const page = api && api.getState ? api.getState() : {};
  return growthWeeks({ log: ctxRef ? ctxRef.getLog() : [], sessions: state.sessions, journal: page.entries, good: state.good, tally: state.activity }, new Date(), CONFIG.growth.weeks);
}

// One, or more than one: "1 check-in on 1 day", never "1 check-ins on 1 days".
function sayKind(kind, n, extra) {
  if (kind === 'checkins') {
    if (n === 1) return t('growth.say.checkins1');
    return extra === 1 ? t('growth.say.checkinsDay1', { n }) : t('growth.say.checkins', { n, days: extra });
  }
  if (kind === 'meditations') return n === 1 ? t('growth.say.meditations1', { minutes: extra }) : t('growth.say.meditations', { n, minutes: extra });
  return n === 1 ? t('growth.say.' + kind + '1') : t('growth.say.' + kind, { n });
}

function chosen() { return $$('#tl-growth-pick input:checked').map((box) => box.value); }

function message(list) {
  return growthMessage(list[list.length - 1], chosen(), { lead: t('growth.lead'), none: t('growth.none'), say: sayKind });
}

export function renderGrowth() {
  const box = $('#tl-growth');
  if (!box || box.hidden) return;
  const list = weeks();
  const now = list[list.length - 1].counts;
  const rows = $('#tl-growth-list');
  rows.textContent = '';
  ROWS.forEach((kind) => {
    const row = $('#tl-growth-row').content.firstElementChild.cloneNode(true);
    $('.tl-growth-name', row).textContent = t('growth.' + kind);
    // A quiet week reads as words, not a zero.
    let shown = now[kind] ? String(now[kind]) : t('growth.notYet');
    if (kind === 'checkins' && now.checkins) shown += ' ' + (now.checkinDays === 1 ? t('growth.day1') : t('growth.days', { n: now.checkinDays }));
    if (kind === 'meditations' && now.meditations) shown += ', ' + (now.minutes === 1 ? t('growth.minute1') : t('growth.minutes', { n: now.minutes }));
    $('.tl-growth-now', row).textContent = shown;
    row.classList.toggle('is-quiet', !now[kind]);
    const bars = $('.tl-growth-bars', row);
    const values = list.map((w) => w.counts[kind]);
    const top = Math.max(1, ...values);
    values.forEach((v) => { const bar = document.createElement('span'); bar.className = 'tl-growth-bar'; bar.style.setProperty('--h', String(v / top)); bars.appendChild(bar); });
    bars.setAttribute('aria-label', t('growth.bars', { list: values.join(', ') }));
    rows.appendChild(row);
  });
  $('#tl-growth-preview').textContent = message(list);
}

async function circlePhones() {
  try { const circle = JSON.parse((await store.getRaw(KEYS.circle)) || 'null'); return circle && Array.isArray(circle.people) ? circle.people.map((p) => p && p.phone).filter(Boolean) : []; } catch (e) { return []; }
}

export function initGrowth(shell, ctx) {
  ctxRef = ctx;
  // The tally: the Hope box says when something is added; a reflection counts when it is kept with words in it.
  window.addEventListener('tidelight-activity', (event) => { if (event.detail && event.detail.kind) count(event.detail.kind); });
  document.addEventListener('click', (event) => {
    const keep = event.target.closest('.ci-keep-reflection');
    if (!keep) return;
    const card = keep.closest('[data-reflection]');
    const box = card && card.querySelector('textarea');
    if (box && box.value.trim()) count('reflections');
  });
  if (!$('#tl-growth')) return;
  shell.onShow('growth', async () => {
    renderGrowth();
    const none = (await circlePhones()).length === 0;
    $('#tl-growth-send').disabled = none;
    $('#tl-growth-nocircle').hidden = !none;
    $('#tl-growth-status').hidden = true;
  });
  $('#tl-growth-pick').addEventListener('change', () => { $('#tl-growth-preview').textContent = message(weeks()); });
  $('#tl-growth-send').addEventListener('click', async () => {
    const phones = await circlePhones();
    if (!phones.length) return;
    const link = smsLink(phones, message(weeks()), Capacitor.getPlatform());
    const status = $('#tl-growth-status');
    status.textContent = t('growth.opened');
    status.hidden = false;
    const hook = window.__tidelight && window.__tidelight.onSms;
    if (hook) hook(link); else window.location.href = link;
  });
}
