// The welcome back on Home, after a day with no check-in (logic/missed.js decides when). Two
// choices, both fine: add yesterday's check-in, or leave the day blank. Either one puts the card
// away for today. Nothing is counted and nothing is sent.
import { state, save, todayKey } from './state.js';
import { showWelcomeBack } from '../logic/missed.js';
import { checkInForYesterday } from './checkin.js';

const $ = (sel) => document.querySelector(sel);

export function renderWelcomeBack(ctx) {
  const card = $('#tl-home-back');
  if (!card) return;
  card.hidden = !showWelcomeBack({
    log: ctx.getLog(), now: new Date(),
    firstDay: state.onboarding.firstDay || null, seenKey: state.profile.welcomeBackSeen || null,
  });
}

export function initWelcomeBack(shell, ctx) {
  const card = $('#tl-home-back');
  if (!card) return;
  const answered = async () => {
    await save('profile', { welcomeBackSeen: todayKey() });
    card.hidden = true;
  };
  $('#tl-home-back-add').addEventListener('click', async () => {
    await answered();
    checkInForYesterday();
    shell.push('flow');
  });
  $('#tl-home-back-blank').addEventListener('click', async () => {
    await answered();
    const title = $('#tl-home-doors-title');
    if (title) title.focus({ preventScroll: true });
  });
  shell.onShow('home', () => renderWelcomeBack(ctx));
}
