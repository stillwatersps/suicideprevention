// The Home tab: a greeting, then cards. The setup ring, the streak card, and the suggested
// meditation each have their own slot and their own file.
import { effectiveTimes, nextCheckInTime } from '../logic/spread.js';
import { t, clockText } from './words.js';
import { state, isQuiet } from './state.js';
import { picksFor, inHardTime } from '../logic/yours.js';
import { CONFIG } from '../core/config.js';

const $ = (sel, scope) => (scope || document).querySelector(sel);

// Which greeting fits the hour. Exported for the tests.
export function greetingKey(hour) {
  if (hour >= 5 && hour < 12) return 'greet.morning';
  if (hour >= 12 && hour < 18) return 'greet.afternoon';
  if (hour >= 18 && hour < 22) return 'greet.evening';
  return 'greet.late'; // after 10 pm, a plain hello: "Good night" read as goodbye (December 8, 2026)
}

export function renderHome(ctx) {
  const line = $('.tl-greeting');
  if (!line) return;
  const name = (state.profile.name || '').trim();
  // After a very low check-in today (a quiet day), no "Good morning": a plain hello that doesn't ask anything of them.
  if (isQuiet()) line.textContent = name ? t('greet.gentleName', { name }) : t('greet.gentle');
  else {
    const hello = t(greetingKey(new Date().getHours()));
    line.textContent = name ? t('greet.withName', { greeting: hello, name }) : hello;
  }

  // The line under the greeting is the Daily check-in's own headline, already on this page.
  const lineBox = $('#tl-home-line');
  const source = $('#page-title');
  if (lineBox && source && !lineBox.firstChild) {
    const words = source.textContent.trim();
    const lit = t('home.highlight');
    const at = lit ? words.indexOf(lit) : -1;
    if (at === -1) lineBox.textContent = words;
    else {
      const mark = document.createElement('span');
      mark.className = 'tl-highlight';
      mark.textContent = lit;
      lineBox.append(words.slice(0, at), mark, words.slice(at + lit.length));
    }
  }
  const done = ctx.checkInsToday();
  const when = $('#tl-home-next-when');
  if (done >= state.settings.checkInsPerDay) {
    when.textContent = t('home.nextDone');
  } else {
    const next = nextCheckInTime({ now: new Date(), times: effectiveTimes(state.settings), checkInsToday: done });
    when.textContent = next ? t('home.nextAt', { time: clockText(next) }) : t('home.nextAny');
  }
  // One feature card: the check-in while any are left today, then the suggested meditation.
  const left = done < state.settings.checkInsPerDay;
  $('#tl-home-next').classList.toggle('tl-feature', left);
  $('#tl-home-suggest').classList.toggle('tl-feature', !left);
  renderSimpleHome(left);
}

// Simple Home (the default; Settings can show everything): one next small step, the quick actions, and "More on
// Home" for the rest. The step is the check-in while any are left today, then what Make Tidelight yours picked, then
// the suggested meditation. In the part of the day the person said is often harder, their own pick comes first.
export function chooseStep({ checkInLeft, picks, hardTimeNow }) {
  if (picks && hardTimeNow) return 'tl-home-yours';
  if (checkInLeft) return 'tl-home-next';
  return picks ? 'tl-home-yours' : 'tl-home-suggest';
}

function renderSimpleHome(checkInLeft) {
  const home = $('#tl-home');
  const more = $('#tl-home-more');
  if (!home || !more) return;
  const simple = state.settings.homeSimple !== false;
  home.classList.toggle('tl-home-simple', simple);
  more.hidden = !simple;
  const picks = picksFor(state.yours, CONFIG.yours.maxPicks).length > 0;
  const step = chooseStep({ checkInLeft, picks, hardTimeNow: inHardTime(state.yours, new Date().getHours()) });
  Array.from(home.querySelectorAll('[data-home-candidate]')).forEach((card) => card.toggleAttribute('data-home-step', card.id === step));
}

function setMore(open) {
  const home = $('#tl-home');
  const more = $('#tl-home-more');
  home.classList.toggle('tl-home-open', open);
  more.setAttribute('aria-expanded', String(open));
  more.textContent = t(open ? 'home.less' : 'home.more');
}

export function initHome(shell, ctx) {
  const more = $('#tl-home-more');
  if (more) more.addEventListener('click', () => setMore(!$('#tl-home').classList.contains('tl-home-open')));
  renderHome(ctx);
  shell.onShow('home', () => renderHome(ctx));
}
