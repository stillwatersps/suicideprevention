// What the phone holds for a made-up person who has used the whole app, last opened `away` days ago. Used by the press
// test and the wandering test. Everything in it is made up, in the same form the app writes it: the wandering test says so if not.
export function usedLife(away = 0) {
  const day = (back) => { const d = new Date(); d.setDate(d.getDate() - back - away); return d; };
  return {
    'tidelight.agegroup.v1': 'adult',
    'tidelight.onboarding': { completed: true, setupCelebrated: true },
    'tidelight.log.v1': [3, 2, 1, 0].map((n) => ({ t: day(n).toISOString(), slot: 'midday', feeling: 'Okay', needs: [], tags: ['made-up'], mood: 3 + (n % 2), note: 'a made-up note' })),
    'tidelight.profile': { name: 'Sam', door: 'now' },
    'tidelight.plan.v1': { signs: ['a made-up sign'], coping: ['a made-up walk'], distract: ['a made-up park'], people: [{ name: 'Made-up Person', phone: '555-0100' }], pros: [{ name: 'Made-up Clinic', phone: '555-0101' }], safer: ['a made-up step'], updatedAt: day(1).toISOString() },
    'tidelight.letter.v1': { text: 'A made-up letter.' },
    'tidelight.hope.v1': [{ id: 'a', kind: 'reason', text: 'made-up words', when: 1 }],
    'tidelight.circle.v1': { people: [{ name: 'Made-up Friend', phone: '555-0102' }, { name: 'Other Friend', phone: '555-0103' }], log: [] },
    'tidelight.places.v1': { enabled: false, places: [{ id: 'p', name: 'A made-up place', latitude: 1, longitude: 1, radius: 150 }], contacts: [{ name: 'Made-up Friend', phone: '555-0102' }], dwellMinutes: 10, message: '', showPlaceOnLockScreen: false },
    'tidelight.supporting.v1': { on: true, people: [{ id: 'x1', name: 'Made-up Person', helps: 'a made-up thing', added: day(3).toISOString() }] },
    'tidelight.visit.v1': { notes: ['a made-up question'], at: '' },
    'tidelight.sessions': [{ id: 's1', type: 'quick', startedAt: day(1).toISOString(), completedSeconds: 60, completed: true }, { id: 's2', type: 'deep', startedAt: day(2).toISOString(), completedSeconds: 600, completed: true }],
  };
}
