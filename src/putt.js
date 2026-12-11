// putt.js — self-contained, reusable PUTT ENGINE (swipe -> inputs -> deterministic outcome).
// Pure functions + a tiny class so a future Paper-Toss-style mini-putt mode can drop this in with no game-state deps.
// The *only* inputs are the swipe vector and the distance; same swipe path + distance => same result, always.
import { simulatePutt, puttWindow, puttBestLoft, PUTT } from './physics.js?v=3';
export { simulatePutt, puttWindow, puttBestLoft, PUTT };

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

// swipe: { dx, dy, dist, speed, curve }  — screen px; dy<0 is upward; speed in px/ms; curve is the path's normalised arc.
// ctx:   { refLen (px of upward pull for full power), refSpeed (px/ms for a brisk flick) }
// returns { power(0..1), angleDeg(loft), yawDeg(line, + = right) }  — all from the swipe alone.
export function puttSwipeToInputs(swipe, ctx = {}) {
  const refLen = ctx.refLen || 300;
  const refSpeed = ctx.refSpeed || 2.4;
  const up = Math.max(0, -(swipe.dy || 0));
  const speedN = Math.min(1.3, (swipe.speed || 0) / refSpeed);
  // POWER: how far + how fast you pull upward (distance control)
  const power = clamp((up / refLen) * (0.85 + 0.15 * speedN), 0, 1);
  // LINE: net sideways component of the swipe — tight, so "keep it straight" is rewarded
  const yawDeg = clamp(Math.atan2(swipe.dx || 0, Math.max(8, up)) * 180 / Math.PI * PUTT.yawGain, -14, 14);
  // LOFT: the arc of the swipe. A dead-straight flick = flat money putt; an arced/lofted swipe = a high lob.
  const curve = swipe.curve || 0;
  const angleDeg = clamp(PUTT.baseLoft + Math.abs(curve) * PUTT.loftPerCurve + curve * 0, PUTT.loftMin, PUTT.loftMax);
  return { power, angleDeg, yawDeg };
}

// A drop-in engine instance for any mode (game putt view today, mini-putt mode later).
export class PuttEngine {
  constructor(ctx = {}) { this.ctx = ctx; }
  setContext(ctx) { this.ctx = { ...this.ctx, ...ctx }; }
  inputs(swipe) { return puttSwipeToInputs(swipe, this.ctx); }
  // resolve a shot: returns { inputs, result }. result is the full simulatePutt() record.
  resolve(swipe, distM) {
    const inputs = this.inputs(swipe);
    const result = simulatePutt({ distM, ...inputs });
    return { inputs, result };
  }
  // preview the arc for a live (in-progress) swipe without committing a stroke.
  preview(swipe, distM) {
    const inputs = this.inputs(swipe);
    const r = simulatePutt({ distM, ...inputs });
    return { inputs, path: r.path, latM: r.lateralM, crossZ: r.crossZ, outcome: r.outcome };
  }
}
