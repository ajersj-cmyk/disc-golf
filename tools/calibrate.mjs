import { DISCS, M_TO_FT } from '../src/discs.js';
import { simulateThrow } from '../src/physics.js';

function carryFeet(disc, drag) {
  const d = { ...disc, drag };
  const r = simulateThrow({ disc: d, power: 1, throwType: 'backhand', hand: 'R', hyzer: 0 });
  return r.distFeet;
}

// bisection on drag to hit target feet (drag up => shorter)
function tuneDrag(disc, targetFt) {
  let lo = 0.01, hi = 0.5;
  for (let i = 0; i < 60; i++) {
    const mid = (lo + hi) / 2;
    const f = carryFeet(disc, mid);
    if (f > targetFt) lo = mid; else hi = mid;
  }
  return (lo + hi) / 2;
}

for (const id of ['ridge', 'quill', 'bell']) {
  const disc = DISCS[id];
  const target = disc.targetFeet;
  const drag = tuneDrag(disc, target);
  const got = carryFeet(disc, drag);
  // also check lateral shape + a short throw for ridge
  const full = simulateThrow({ disc: { ...disc, drag }, power: 1, throwType: 'backhand', hand: 'R', hyzer: 0 });
  console.log(`${disc.name.padEnd(6)} drag=${drag.toFixed(4)}  carry=${got.toFixed(1)}ft target=${target}  lateral=${full.lateralM.toFixed(1)}m  maxH=${full.maxHeightM.toFixed(1)}m  t=${full.flightTime.toFixed(1)}s`);
}
