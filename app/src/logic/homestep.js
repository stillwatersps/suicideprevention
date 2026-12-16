// Simple Home's one next small step (src/ui/home.js). Pure rules, no browser and no phone. A prototype: no licensed
// reviewer has seen it.

// The step is the check-in while any are left today, then what Make Tidelight yours picked, then the suggested
// meditation. In the part of the day the person said is often harder, their own pick comes first. Each answer is the
// id of the Home card that is the step.
export function chooseStep({ checkInLeft, picks, hardTimeNow }) {
  if (picks && hardTimeNow) return 'tl-home-yours';
  if (checkInLeft) return 'tl-home-next';
  return picks ? 'tl-home-yours' : 'tl-home-suggest';
}
