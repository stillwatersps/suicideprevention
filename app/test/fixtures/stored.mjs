// What a real phone could hold: every field the app writes, in the form it writes it, under its name in KEYS
// (src/core/storage.js). All of it is made up. Used by test/unit/clean.test.mjs and test/backup-test.mjs.
import { defaultSettings } from '../../src/core/migrations.js';
import { defaultChoices } from '../../src/logic/generate.js';

export const NOW = new Date(2026, 11, 22, 12);
export const MOOD = { t: '2026-12-21T09:30:00.123Z', slot: 'morning', feeling: 'Very low', needs: [], kind: 'quick', mood: 1, tags: ['Tired', 'Estresado'], note: 'My own words, "quoted" \u{1F30A} שלום' };
export const REAL = {
  checkin: { feeling: 'exhausted', feelingLabel: 'Exhausted', needs: ['rest', 'talk'], checkins: ['2026-12-20T18:00:00.000Z', '2026-12-21T09:30:00.123Z'], reflections: { peace: { question: 'What brings you peace?', answer: 'The sea.\nAnd the dog.' } },
    explore: ['Walk to the water'], enjoyed: ['Cooking'], learned: ['I like mornings'],
    entries: [{ text: 'Second entry.\n\n' + 'long '.repeat(3000), prompt: '', mood: '', moodValue: '', id: 7, date: '2026-12-21T09:35:00.000Z' }, { text: 'First.', prompt: 'What went well?', mood: 'Calm', moodValue: 'calm', id: 3, date: '2026-12-20T18:05:00.000Z' }],
    editing: null, prompt: '', step: 0, nextId: 8 },
  ageGroup: 'teen', textSize: 'large', language: 'es',
  log: [{ t: '2026-12-20T18:00:00.000Z', slot: 'evening', feeling: 'Exhausted', needs: ['Rest', 'Someone to talk to'] }, { t: '2026-12-20T19:00:00.000Z' }, MOOD, Object.assign({ late: true }, MOOD, { t: '2026-12-21T17:00:00.000Z' })],
  places: { enabled: true, dwellMinutes: 1, countdownSeconds: 30, showPlaceOnLockScreen: true, message: 'Please call me.\n\u{1F499}', places: [{ id: 'mhx1abcde', name: 'A made-up bridge', latitude: 39.7061234, longitude: -98.5012345, radius: 120 }, { id: 'b', name: 'Zero', latitude: 0, longitude: 0, radius: 500 }], contacts: [{ name: 'Ana', phone: '+1 (555) 010-0123' }] },
  hope: [{ id: 'a1', kind: 'reason', text: 'My sister\nand her dog', when: 1766300000000 }, { id: 'a2', kind: 'other', text: 'The sea', when: 1766300000001 }],
  circle: { people: [{ name: 'Ana', phone: '555 0100' }, { name: 'Sam', phone: '555 0101' }], log: [{ when: 1766300000000, preview: 'feeling: Okay…' }] },
  settings: Object.assign(defaultSettings(), { circleRemindAt: '20:15', checkInsPerDay: 5, wakeTime: '00:00', sleepTime: '23:59', checkInStyle: 'straightforward', customTimes: ['08:00', '09:00', '10:00', '11:00', '12:00'], reminderWords: 'Water the plants', appLock: true, migratedFrom: 'reminders.v1', meditation: { defaultMinutes: 20, defaultSound: 'brownNoise', voice: false, hapticBreathing: false, countdown: true, ambientVolume: 0 } }),
  profile: { name: 'مريم \u{1F30A} Zoë', door: 'now', welcomeBackSeen: '2026-12-21' },
  onboarding: { completed: true, setupCelebrated: true, firstDay: '2026-11-20', quietDay: null, calmDay: '2026-12-22' },
  home: { latitude: 89.9, longitude: -179.9, savedAt: '2026-12-01T10:00:00.000Z' },
  days: { '2026-12-20': { dateKey: '2026-12-20', checkInsCompleted: 3, checkInGoal: 3, meditationsCompleted: 1, status: 'complete' }, '2026-12-21': { dateKey: '2026-12-21', checkInsCompleted: 0, checkInGoal: 3, meditationsCompleted: 0, status: 'frozen', travel: true } },
  streak: { current: 2, best: 9, freezesAvailable: 1, lastFreezeGrantWeek: '2026-W52', lastEvaluatedDate: '2026-12-21', celebrated: [3, 7], brokenNotice: { was: 4, at: '2026-12-10' }, lastSeenMs: 1766400000123, lastSeenKey: '2026-12-22' },
  sessions: [{ id: '2026-12-21T09:30:00.123Z-breathe-3-box', meditationId: 'breathe-3-box', type: 'breathe', startedAt: '2026-12-21T09:30:00.123Z', totalSeconds: 180, completedSeconds: 180, completed: true, moodAfter: 4 },
    { id: 's2', meditationId: 'custom-5', type: 'custom', startedAt: '2026-12-20T09:30:00.123Z', totalSeconds: 300, completedSeconds: 12, completed: false }],
  presets: [{ id: 'p-1', name: 'On the bus', choices: defaultChoices({ situation: 'sleep', world: 'forest' }) }, { id: 'fav-1', name: 'Breathing, 3 min', favoriteOf: 'breathe-3-box', builtIn: { type: 'breathe', minutes: 3, world: 'ocean', sound: 'none', pattern: 'box' }, choices: null }],
  plan: { signs: ['Not sleeping'], coping: ['Music'], distract: [], people: [{ name: 'Ana', phone: '555 0100' }], pros: [{ name: 'Dr. Made-up', phone: '' }], safer: ['Ask Sam'], updatedAt: '2026-12-01T10:00:00.000Z' },
  visit: { notes: ['Sleep', 'The new dose'], at: '2026-12-30T15:00:00.000Z' },
  follow: { who: 'Lee', at: '2026-12-24T15:00:00.000Z' },
  toolkit: { pinned: ['plan', 'reset'] },
  course: { done: [0, 2, 6] },
  letter: { text: 'Dear me,\n\nYou got through it before.', updatedAt: '2026-12-01T10:00:00.000Z' },
  reach: { message: 'Can you call me tonight? \u{1F499}', updatedAt: '2026-12-01T10:00:00.000Z' },
  good: { days: [{ day: '2026-12-21', things: ['Sun', 'Soup'] }, { day: '2026-12-19', things: ['A walk'] }] },
  activity: { days: { '2026-12-20': { hope: 1 }, '2026-12-21': { hope: 2, reflections: 1 } } },
  helped: { answers: [{ tool: 'ground', day: '2026-12-21', a: 'little' }], overall: [{ day: '2026-12-15', a: 'unsure' }] },
  yours: { calm: ['breathe', 'person'], hard: 'evening', more: ['sleep'], firstDay: '2026-11-20', offer: 'done', answeredAt: '2026-11-21' },
  supporting: { on: true, people: [{ id: 'x1', name: 'Kim', helps: 'A walk', added: '2026-12-01T10:00:00.000Z' }] },
};
