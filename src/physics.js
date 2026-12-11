// physics.js — flight integrator + deterministic putt projectile + basket bands (pure, no DOM).
import { M_TO_FT } from './discs.js?v=3';

export const CONST = {
  g: 9.81,
  dt: 0.01,
  armSpeed: 24.6,      // m/s release at full power (~55 mph, strong intermediate)
  releaseHeight: 1.2,  // m
  launchAngle: 18,     // deg, flat/hyzer-neutral default launch
  kLift: 0.085,        // glide -> lift (keeps disc aloft)
  kTurn: 0.95,         // high-speed turn gain
  kFade: 1.70,         // low-speed fade gain
  kHyzer: 1.35,        // hyzer/anhyzer lateral gain
};

export const BASKET = {
  // vertical collision bands (m) from the references: band(top) > chains(make) > cage(stop)
  cageBottom: 0.00, cageTop: 0.85,
  chainBottom: 0.85, chainTop: 1.25,  // MAKE window
  bandBottom: 1.25,  bandTop: 1.45,   // yellow drum -> spit
  catchRadius: 0.33,                  // x/y radius the disc must be within to interact
};

// mirrorSign: RHBH baseline = +1. Flick mirrors, Lefty mirrors.
export function mirrorSign(hand, throwType) {
  return (hand === 'L' ? -1 : 1) * (throwType === 'flick' ? -1 : 1);
}

// ---- Full flight simulation ----
// opts: { disc, power(0..1), throwType('backhand'|'flick'), hand('R'|'L'),
//         hyzer(-1 anhyzer .. +1 hyzer), aimDeg(heading, + = right),
//         launchAngle?, wrongWay(bool) }
export function simulateThrow(opts) {
  const C = CONST;
  const d = opts.disc;
  let power = clamp(opts.power ?? 1, 0, 1);
  let fadeMul = 1;
  if (opts.wrongWay) { power *= 0.72; fadeMul = 1.8; } // wrong-direction swipe: shorter + early fade

  const sign = mirrorSign(opts.hand || 'R', opts.throwType || 'backhand');
  const launch = (opts.launchAngle ?? C.launchAngle) * Math.PI / 180;
  const aim = ((opts.aimDeg ?? 0) * Math.PI / 180);
  const v0 = C.armSpeed * power;

  let x = 0, y = 0, z = C.releaseHeight, t = 0;
  const vh0 = v0 * Math.cos(launch);
  let vx = vh0 * Math.cos(aim);
  let vy = vh0 * Math.sin(aim);
  let vz = v0 * Math.sin(launch);

  const traj = [{ x, y, z, t }];
  let maxZ = z;
  let guard = 0;

  while (z > 0 && guard < 6000) {
    guard++;
    const v = Math.hypot(vx, vy, vz) || 1e-6;
    const vh = Math.hypot(vx, vy) || 1e-6;

    // drag (quadratic in speed via linear*|v| per component)
    const dragA = d.drag * v;
    let ax = -dragA * vx / v;
    let ay = -dragA * vy / v;
    let az = -C.g - dragA * vz / v + C.kLift * d.glide * vh;

    // lateral turn/fade in the throw frame (relative to heading)
    const sf = vh / C.armSpeed;
    const highW = clamp((sf - 0.72) / 0.28, 0, 1);   // turn: only near release speed
    const lowW  = clamp(1.05 - sf, 0, 1);            // fade: slight baseline, grows as it slows
    const aRight = C.kTurn * (-d.turn) * highW;          // understable turns right (RHBH)
    const aLeft  = C.kFade * d.fade * fadeMul * lowW;    // fade finishes left (RHBH)
    const aHyzer = C.kHyzer * (opts.hyzer ?? 0);         // hyzer -> left (RHBH)
    let aLat = (aRight - aLeft - aHyzer) * sign;         // +y = right

    // apply lateral perpendicular to current horizontal heading
    const hx = vx / vh, hy = vy / vh;        // heading unit
    ax += aLat * (-hy);                       // left-perp of heading rotated: +y right
    ay += aLat * (hx);

    vx += ax * C.dt; vy += ay * C.dt; vz += az * C.dt;
    x += vx * C.dt; y += vy * C.dt; z += vz * C.dt;
    t += C.dt;
    if (z > maxZ) maxZ = z;
    traj.push({ x, y, z, t });
  }
  // interpolate ground crossing
  const n = traj.length;
  if (n >= 2 && traj[n - 1].z < 0) {
    const a = traj[n - 2], b = traj[n - 1];
    const f = a.z / (a.z - b.z);
    traj[n - 1] = { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, z: 0, t: a.t + (b.t - a.t) * f };
  }
  const land = traj[traj.length - 1];
  const dist = Math.hypot(land.x, land.y);
  return {
    trajectory: traj, landing: land,
    distM: dist, distFeet: dist * M_TO_FT,
    downrangeM: land.x, lateralM: land.y,
    maxHeightM: maxZ, flightTime: land.t,
  };
}

// ---- Deterministic PUTT v2 (Paper Toss + real-world distance difficulty) ----
// Vertical-plane projectile toward a basket at downrange distM (any distance ~1..21 m), plus a yaw (line) term.
// Power is EXPONENTIAL in release speed (v0 = vMin*(vMax/vMin)^power), so a fixed *relative* range error is a fixed
// slice of the power meter => the absolute make window (set by the ~0.4 m chain band) shrinks as 1/distance in power
// terms. A tap-in has a ~50% wide power window; a 60-footer ~1%. Same inputs always give the same result.
//   make   : crosses plane in the chains (0.85-1.25 m), within catchR of centre, and slow enough to be caught
//   blow   : in the chain band but too fast/flat (speed > s0 + s1*descentDeg) -> blows through & out the back
//   clang  : below chains (cage) -> stops;  spit : yellow band -> spits;  over : above band -> sails over
//   side   : off the line (|lateral| > catchR) -> clips/misses;   short : dies before the basket
export const PUTT = {
  vMin: 3.0, vMax: 28.0, drag: 0.04, releaseH: 1.0,
  catchR: 0.33,            // lateral tolerance (m) at the basket plane
  s0: 9.0, s1: 0.45,       // catch-speed limit = s0 + s1*descent angle (deg): steeper arrival soaks up more speed
  maxDistM: 21,            // ~66 ft = Circle 2 edge
  loftMin: 8, loftMax: 50, yawGain: 0.26,
  baseLoft: 16, loftPerCurve: 60,   // putt loft = baseLoft + swipe-arc(curve)*loftPerCurve (straight flick = flat money putt)
};
export function puttSpeed(power) { return PUTT.vMin * Math.pow(PUTT.vMax / PUTT.vMin, clamp(power, 0, 1)); }

// opts: { distM, power(0..1), angleDeg(loft), yawDeg(+right, default 0) }
export function simulatePutt(opts) {
  const dt = 0.004, g = CONST.g, P = PUTT;
  const power = clamp(opts.power, 0, 1);
  const v0 = puttSpeed(power);
  const ang = opts.angleDeg * Math.PI / 180;
  const bx = opts.distM;
  const yawDeg = opts.yawDeg || 0;
  const lat = bx * Math.tan(yawDeg * Math.PI / 180);

  let x = 0, z = P.releaseH, t = 0;
  let vx = v0 * Math.cos(ang), vz = v0 * Math.sin(ang);
  const path = [{ x, z, t }];
  let crossed = null, guard = 0;
  while (z > 0 && guard < 4000) {
    guard++;
    const px = x, pz = z, v = Math.hypot(vx, vz) || 1e-6;
    vx += -P.drag * v * vx * dt; vz += (-g - P.drag * v * vz) * dt;
    x += vx * dt; z += vz * dt; t += dt;
    if (px < bx && x >= bx) {                       // crossed the basket plane
      const f = (bx - px) / (x - px);
      crossed = { x: bx, z: pz + (z - pz) * f, t: t - dt * (1 - f), speed: Math.hypot(vx, vz), descDeg: Math.atan2(-vz, vx) * 180 / Math.PI };
      path.push({ x: bx, z: crossed.z, t: crossed.t });
      break;
    }
    path.push({ x, z, t });
    if (z <= 0) break;
  }

  let outcome;
  const al = Math.abs(lat);
  if (!crossed) outcome = 'short';
  else {
    const h = crossed.z;
    if (h > BASKET.bandTop) outcome = 'over';
    else if (h >= BASKET.bandBottom) outcome = 'spit';
    else if (h >= BASKET.chainBottom) {
      if (al > P.catchR) outcome = 'side';
      else if (crossed.speed > P.s0 + P.s1 * Math.max(0, crossed.descDeg)) outcome = 'blow';
      else outcome = 'make';
    } else if (h > 0) outcome = al > P.catchR + 0.3 ? 'side' : 'clang';
    else outcome = 'short';
  }
  return { outcome, v0, angleDeg: opts.angleDeg, yawDeg, lateralM: lat, crossZ: crossed ? crossed.z : null,
    arrivalSpeed: crossed ? crossed.speed : null, descentDeg: crossed ? crossed.descDeg : null,
    reach: !!crossed, path, distM: bx, landX: path[path.length - 1].x };
}

// Make window in POWER (0..1) for a given distance + loft: scans the meter, returns {lo,hi,mid,width} or null.
export function puttWindow(distM, loftDeg, step = 0.0005) {
  let lo = null, hi = null;
  for (let p = 0; p <= 1.0000001; p += step) {
    if (simulatePutt({ distM, power: p, angleDeg: loftDeg }).outcome === 'make') { if (lo == null) lo = p; hi = p; }
  }
  return lo == null ? null : { lo, hi, mid: (lo + hi) / 2, width: hi - lo + step };
}
// Best (widest) loft for a distance among a candidate list.
export function puttBestLoft(distM, lofts = [8, 10, 12, 14, 16, 18, 20, 22, 25, 28, 30, 35, 40, 45, 50]) {
  let best = null;
  for (const l of lofts) { const w = puttWindow(distM, l, 0.001); if (w && (!best || w.width > best.w.width)) best = { loft: l, w }; }
  return best;
}

function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
