// The two doors on screen: the choice on the welcome page (src/ui/onboarding.js keeps it), the same
// choice in Settings, and the card on Home that puts that door's tools first. The card's title
// never names the door, so a person looking over a shoulder learns nothing from it. Words are in
// src/text; nothing here sends anything anywhere.
import { t } from './words.js';
import { state, save, onChange } from './state.js';
import { el, icon, choiceGroup } from './components.js';
import { cleanDoor, toolsForDoor } from '../logic/door.js';
import { CONFIG } from '../core/config.js';

const $ = (sel, scope) => (scope || document).querySelector(sel);
let shellRef = null;
let settingsGroup = null;
let homeGroup = null;

export const chosenDoor = () => cleanDoor(state.profile && state.profile.door);

// Keeps a door, or clears it with null. Used by the welcome page and by Settings.
export async function keepDoor(door) {
  await save('profile', { door: cleanDoor(door) });
  // For someone who chose "I'm struggling right now", a streak and its zero can read as failing (a walkthrough as
  // someone severely depressed, December 8, 2026), so streaks start off for them. The other door, or no door, starts
  // with the usual setting. Once the person turns streaks on or off in Settings, their choice is kept.
  if (!state.settings.streaksChosen) await save('settings', { streaksOn: cleanDoor(door) === 'now' ? false : CONFIG.streak.enabledDefault });
}

function openDoorTool(tool) {
  if (tool.legacy) shellRef.openLegacy(tool.legacy);
  else if (tool.go) shellRef.go(tool.go);
  else shellRef.pushFrom(tool.push);
}

export function renderDoor() {
  const card = $('#tl-home-door');
  if (card) {
    const door = chosenDoor();
    const list = $('#tl-home-door-list');
    list.textContent = '';
    toolsForDoor(door).forEach((tool) => {
      const button = el('button', 'tl-btn tl-btn-secondary');
      button.type = 'button';
      button.setAttribute('data-door-open', tool.id);
      button.append(icon(tool.icon), el('span', '', t('door.tool.' + tool.id)));
      list.appendChild(button);
    });
    $('#tl-home-door-title').textContent = door ? t('door.home.' + door) : '';
    card.hidden = !door;
  }
  if (settingsGroup) settingsGroup.set(chosenDoor() || 'none');
  if (homeGroup) homeGroup.set(chosenDoor() || '');
}

// Exit brings a person here: Home, scrolled to the top, with the two doors ready.
export function showDoors() {
  if (!shellRef) return;
  shellRef.home();
  window.scrollTo({ top: 0, behavior: 'instant' });
  const title = $('#tl-home-doors-title');
  if (title) title.focus({ preventScroll: true });
}

export function initDoor(shell) {
  shellRef = shell;
  const list = $('#tl-home-door-list');
  if (list) {
    list.addEventListener('click', (event) => {
      const button = event.target.closest('[data-door-open]');
      const tool = button && toolsForDoor(chosenDoor()).find((one) => one.id === button.getAttribute('data-door-open'));
      if (tool) openDoorTool(tool);
    });
  }
  // The doors on Home: choosing one keeps it, as on the welcome page, and its tools appear below.
  const doors = $('#tl-home-doors');
  if (doors) {
    homeGroup = choiceGroup(doors, {
      onChange: async (value) => {
        if (!value) return;
        await keepDoor(value);
        const card = $('#tl-home-door');
        if (card && !card.hidden) card.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      },
    });
  }
  const box = $('#tl-set-door');
  if (box) settingsGroup = choiceGroup(box, { onChange: (value) => keepDoor(value === 'none' ? null : value) });
  // Delete everything clears the profile, and with it the door; the card and Settings follow.
  onChange((what) => { if (what === 'profile') renderDoor(); });
  renderDoor();
}
