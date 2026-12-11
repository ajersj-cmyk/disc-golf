// trainer.js — PLACEHOLDER hook for a future swipe tutorial / trainer mode. Not wired into the UI yet.
// It only describes the swipes in words so a later mode (or coach overlay) can teach them; it changes no state.
export const TRAINER_LESSONS = [
  { id: 'backhand', name: 'Right-hand backhand', tip: 'A powerful full-motion swipe straight up — long and fast for max distance.' },
  { id: 'flick',    name: 'Forehand / flick',    tip: 'Pick Flick, then a full straight swipe. Flick mirrors the backhand curve.' },
  { id: 'shape',    name: 'Hyzer / anhyzer',     tip: 'Lean the swipe sideways or arc it to bend the flight. A hard left-to-right swipe flies wild.' },
  { id: 'putt',     name: 'Putting',             tip: 'Short straight flick for tap-ins; pull higher/arc it for long lofts. Keep it straight — long putts are tight.' },
];
// Stub: given resolved swipe inputs, return a one-line coaching note. Fleshed out when the trainer ships.
export function describeSwipe() { return null; }
