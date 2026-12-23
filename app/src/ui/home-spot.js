// "Save where I am": reads the phone's location once and keeps it as the home spot, on this phone only. If the
// home spot was cleared, or everything was deleted, while the phone was still finding it, nothing is saved.
// Returns 'saved', 'none' (the phone couldn't say), or 'changed'.
import { state, save, changesTo } from './state.js';
import { currentPosition } from './device.js';

export async function saveHomeSpot() {
  const before = changesTo('home');
  const here = await currentPosition();
  if (!here) return 'none';
  if (changesTo('home') !== before) return state.home ? 'saved' : 'changed';
  await save('home', { latitude: here.latitude, longitude: here.longitude, savedAt: new Date().toISOString() });
  return 'saved';
}
