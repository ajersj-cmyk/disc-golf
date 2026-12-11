// throwswipe.js — pure, deterministic mapping from a swipe to a full-flight throw's inputs.
// POWER = swipe length + flick speed.  RELEASE ANGLE/LINE = swipe direction (sideways = wild).
// Same swipe path => same throw. Backhand/flick (mirror) is chosen outside this module.
const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

// swipe: { dx, dy, dist, speed, curve }   ctx: { refLen, refSpeed, canvasH }
// returns { power, aimDeg, hyzer, wrongWay }
export function throwSwipeToInputs(swipe, ctx = {}) {
  const refLen = ctx.refLen || 360;          // px of swipe length for full power (≈ 0.6 * canvasH)
  const refSpeed = ctx.refSpeed || 2.2;      // px/ms for a brisk full-motion swipe
  const dist = swipe.dist || Math.hypot(swipe.dx || 0, swipe.dy || 0);
  const up = Math.max(1, -(swipe.dy || 0));
  const lenF = Math.min(1, dist / refLen);
  const spF = Math.min(1, (swipe.speed || 0) / refSpeed);
  // POWER: length * (base + speed bonus). A full fast straight swipe = 1.0 (keeps 290/227/150 ft calibration).
  const power = Math.max(0.05, Math.min(1, lenF * (0.65 + 0.35 * spF)));
  // RELEASE HEADING: angle of the swipe from vertical. Straight up = 0. A big sideways component => big off-line launch.
  const thetaDeg = Math.atan2(swipe.dx || 0, up) * 180 / Math.PI;      // + = right
  const aimDeg = clamp(thetaDeg * 1.15, -85, 85);                      // strong, NOT a tidy window
  // DISC ANGLE: a left-to-right (or curved) swipe tilts the disc -> turn-and-burn / wild shape.
  const horiz = clamp((swipe.dx || 0) / Math.max(1, dist), -1, 1);
  const hyzer = clamp(-horiz * 1.8 + (swipe.curve || 0) * 3, -2.6, 2.6);
  const wrongWay = up < (ctx.canvasH || 600) * 0.04;                   // basically a sideways/backward nudge
  return { power, aimDeg, hyzer, wrongWay };
}
