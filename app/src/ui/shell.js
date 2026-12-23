// The app's shell: five bottom tabs, each with its own stack of screens. Adding a tab is one
// line in TABS in icons.js (plus its word and its screen in src/text/redesign.*.html).
// The safety frame (crisis strip, Exit, Get Support Now, the Spanish link, the review notices,
// privacy, Support, and the 988 panel) is outside the shell and is never hidden by it.
import { t } from './words.js';
import { icon, drawIcons, el } from './components.js';
import { haptic } from './haptics.js';
import { TABS } from './icons.js';
import { watchTabBar } from './tabbar-fit.js';
import { watchStrip } from './strip-fit.js';
import { watchTyping } from './typing.js';
import { markBigText, watchPhoneText } from './big-text.js';
import { watchMenu } from './menu-fit.js';
import { $, $$ } from '../core/dom.js';

export { TABS };

const root = document.documentElement;
const stacks = {};
const showHandlers = {};
const hideHandlers = {};
// One screen's fault never stops the change of screen, or what the others put away. It is still reported.
const each = (list) => (list || []).forEach((fn) => { try { fn(); } catch (e) { setTimeout(() => { throw e; }); } });
let active = 'home';
let bar = null;
let goingBack = false;
let cameFrom = null; // { name, tab }: a screen opened from a list on another tab, and that tab

const screenEl = (name) => document.getElementById('tl-' + name);
const top = (tab) => stacks[tab][stacks[tab].length - 1];

function render(focus) {
  const showing = top(active);
  $$('.tl-screen').forEach((screen) => {
    const on = screen.id === 'tl-' + showing;
    if (on && screen.hidden) {
      screen.hidden = false;
      screen.classList.remove('tl-fade');
      void screen.offsetWidth; // restart the fade
      screen.classList.add('tl-fade');
    } else if (!on && !screen.hidden) {
      screen.hidden = true;
      const name = screen.id.slice(3);
      each(hideHandlers[name]);
    }
  });
  $$('.tl-tab', bar).forEach((button) => {
    if (button.getAttribute('data-tl-tab-btn') === active) button.setAttribute('aria-current', 'page');
    else button.removeAttribute('aria-current');
  });
  each(showHandlers[showing]);
  if (focus) {
    // A new screen starts at its top at once. As a slow scroll, a touch in its first moments stopped it
    // part-way on a phone, and the new screen was left scrolled to wherever the last one had been.
    window.scrollTo({ top: 0, behavior: 'instant' });
    document.dispatchEvent(new Event('tidelight-moved'));
    const screen = screenEl(showing);
    if (screen) screen.focus({ preventScroll: true });
  }
}

export const shell = {
  current: () => ({ tab: active, screen: top(active) }),
  onShow(name, fn) { (showHandlers[name] = showHandlers[name] || []).push(fn); },
  onHide(name, fn) { (hideHandlers[name] = hideHandlers[name] || []).push(fn); },
  // Tapping the tab you're on goes back to its first screen and scrolls to the top.
  go(tab) {
    if (!stacks[tab]) return;
    cameFrom = null;
    if (tab === active) stacks[tab].length = 1;
    active = tab;
    render(true);
  },
  push(name) {
    const screen = screenEl(name);
    if (!screen) return;
    const tab = screen.getAttribute('data-tl-tab') || active;
    cameFrom = null;
    active = tab;
    if (name === tab) { stacks[tab].length = 1; render(true); return; }
    const at = stacks[tab].indexOf(name);
    if (at >= 0) stacks[tab].length = at + 1; else stacks[tab].push(name);
    render(true);
  },
  // Opens a screen on top of the one showing, even if it was already open further down this tab's
  // stack, so that Back returns to where the person was. The support step uses it: Back from the
  // safety plan must come back to Call 988, not to wherever the plan was last opened from.
  // Opens a screen from a list on another tab (All tools, My toolkit). Back from it returns to that
  // list, not to the first screen of the tab the tool lives on.
  pushFrom(name) {
    const from = active;
    shell.push(name);
    if (active !== from && stacks[active][stacks[active].length - 1] === name) cameFrom = { name, tab: from };
  },
  pushOver(name) {
    const screen = screenEl(name);
    if (!screen) return;
    cameFrom = null;
    const tab = screen.getAttribute('data-tl-tab') || active;
    active = tab;
    stacks[tab] = stacks[tab].filter((item) => item !== name).concat([name]);
    render(true);
  },
  back() {
    const leaving = stacks[active][stacks[active].length - 1];
    if (stacks[active].length > 1) stacks[active].length -= 1;
    if (cameFrom && cameFrom.name === leaving) active = cameFrom.tab;
    cameFrom = null;
    goingBack = true;
    try { render(true); } finally { goingBack = false; }
  },
  // True while a screen is being shown again because the person tapped Back from the one above it.
  isBack: () => goingBack,
  // Home's first screen, with every tab back at its own first screen. Used after Quick exit, so
  // nothing the person had open is the first thing on screen when the app is opened again.
  home() {
    cameFrom = null;
    Object.keys(stacks).forEach((tab) => { stacks[tab].length = 1; });
    active = 'home';
    render(true);
  },
  // Take a screen out of every tab's stack without changing what is on screen now.
  forget(name) {
    Object.keys(stacks).forEach((tab) => { const at = stacks[tab].indexOf(name); if (at > 0) stacks[tab].splice(at, 1); });
  },
  // A full-screen moment (onboarding, a meditation): the tab bar steps aside. The safety frame stays.
  setFull(on) { root.classList.toggle('tl-full', Boolean(on)); },
  // The older sections (Today, Rediscover, Journal, Hope box, Your journey) open inside Check-in.
  openLegacy(panelId, start) {
    shell.push('legacy');
    if (start) { const go = $('[data-ci-start]'); if (go) go.click(); return; }
    const tab = $('.ci-tabs a[href="#' + panelId + '"]');
    if (tab) tab.click();
  },
  // Show whatever screen holds this element, then scroll to it.
  reveal(target) {
    if (!target) return false;
    const screen = target.closest('.tl-screen');
    if (!screen) return false;
    if (screen.hidden) shell.push(screen.id.slice(3));
    const panel = target.closest('.ci-panel');
    if (panel && panel.classList.contains('ci-off')) {
      const tab = $('.ci-tabs a[href="#' + panel.id + '"]');
      if (tab) tab.click();
    }
    target.scrollIntoView({ block: 'start' });
    return true;
  },
};

function buildTabBar() {
  bar = $('#tl-tabbar');
  const list = el('ul');
  TABS.forEach((tab) => {
    const button = el('button', 'tl-tab');
    button.type = 'button';
    button.setAttribute('data-tl-tab-btn', tab.id);
    button.append(icon(tab.icon), el('span', 'tl-tab-label', t('tab.' + tab.id)));
    button.addEventListener('click', () => { haptic('select'); shell.go(tab.id); });
    const item = el('li');
    item.appendChild(button);
    list.appendChild(item);
    stacks[tab.id] = [tab.id];
  });
  bar.appendChild(list);
  watchTabBar(bar); // icons only when the labels can't fit (tabbar-fit.js)
}

// The older sections keep their own row of tabs. They move, unchanged, into one screen.
function adoptLegacy() {
  const legacy = $('#tl-legacy');
  const body = $('.ci-body');
  $$('.ci-tabs, .ci-panel', body).forEach((part) => { if (part.parentNode === body) legacy.appendChild(part); });
}
// Sections that now have a tab or a screen of their own move there, whole and unchanged.
function relocate(selector, slot) {
  const part = $(selector);
  const home = $(slot);
  if (part && home) home.appendChild(part);
}

export function initShell() {
  root.classList.add('tl');
  // The height of the crisis strip, which stays above everything, for screens that fill the rest.
  const strip = $('.crisis-bar');
  watchPhoneText(); // "Larger text" is never smaller than the phone's own size (big-text.js)
  watchMenu(); // the menu's list is brought into sight at the largest text (menu-fit.js)
  watchTyping();
  watchStrip(strip, () => markBigText()); // smaller words where the strip would take most of a short screen (strip-fit.js)
  const measure = () => { if (strip) root.style.setProperty('--tl-top', strip.offsetHeight + 'px'); };
  measure();
  window.addEventListener('resize', measure);
  // The strip's height also changes with the phone's text size and with the language.
  if (window.ResizeObserver && strip) new ResizeObserver(measure).observe(strip);
  buildTabBar();
  adoptLegacy();
  relocate('.app-places', '#tl-location-slot');
  relocate('.app-circle', '#tl-friends-slot');
  relocate('.app-settings', '#tl-settings-age-slot');
  // "What happens to what you share here" has a screen of its own, opened from a row where it stood under
  // every tab, at a founder's request after seeing it on a phone (December 7, 2026). Every word is kept.
  relocate('.ci-privacy', '#tl-share-privacy-slot');
  const privacyRow = $('.app-privacy-open');
  if (privacyRow) {
    // The row stands under the lock screen too. The card holds nothing the person saved, so it opens there as well.
    const reading = (on) => { privacyRow.hidden = on; document.documentElement.classList.toggle('tl-lock-reading', on); };
    shell.onShow('share-privacy', () => reading(true));
    shell.onHide('share-privacy', () => reading(false));
  }
  drawIcons();

  document.addEventListener('click', (event) => {
    const go = event.target.closest('[data-tl-go]');
    if (go) { shell.go(go.getAttribute('data-tl-go')); return; }
    const push = event.target.closest('[data-tl-push]');
    if (push) {
      const name = push.getAttribute('data-tl-push');
      // data-tl-from: Back returns to the tab the person came from.
      if (push.hasAttribute('data-tl-over')) shell.pushOver(name); else if (push.hasAttribute('data-tl-from')) shell.pushFrom(name); else shell.push(name);
      const anchor = push.getAttribute('data-tl-anchor') && document.getElementById(push.getAttribute('data-tl-anchor'));
      if (anchor) anchor.scrollIntoView({ block: 'start' });
      return;
    }
    const legacy = event.target.closest('[data-tl-legacy]');
    if (legacy) { shell.openLegacy(legacy.getAttribute('data-tl-legacy'), legacy.hasAttribute('data-tl-start')); return; }
    if (event.target.closest('[data-tl-back]')) { shell.back(); return; }
    // A link to something on another screen (for example "Your journey") opens that screen first.
    const link = event.target.closest('a[href^="#"]');
    if (link && link.getAttribute('href').length > 1) {
      const target = document.getElementById(link.getAttribute('href').slice(1));
      const screen = target && target.closest('.tl-screen');
      if (screen && screen.hidden) {
        shell.push(screen.id.slice(3));
        if (!target.closest('.ci-panel')) {
          event.preventDefault();
          target.scrollIntoView({ block: 'start' });
          if (target.hasAttribute('tabindex')) target.focus({ preventScroll: true });
        }
      }
    }
  });
  // The phone opened the app from a check-in reminder.
  window.addEventListener('tidelight-launch', (event) => { if (event.detail === '#ci-today') shell.go('checkin'); });
  const hashTarget = location.hash.length > 1 && document.getElementById(location.hash.slice(1));
  // A link to a tab itself (the tab bar on the website's pages inside the app) opens that tab the
  // way a tap on it does: at the top, with the header and Get Support Now in view.
  const hashTab = hashTarget && TABS.find((tab) => hashTarget.id === 'tl-' + tab.id);
  if (hashTab) {
    // The address loses its "#tl-…" first, or the browser would scroll down to the screen by itself
    // once it shows, past the header.
    try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { /* the address stays; the scroll below still runs */ }
    shell.go(hashTab.id);
    const toTop = () => window.scrollTo({ top: 0, behavior: 'instant' });
    requestAnimationFrame(toTop);
    window.addEventListener('load', toTop, { once: true });
  }
  else if (hashTarget && hashTarget.closest('.tl-screen')) shell.reveal(hashTarget);
  else render(false);
}
