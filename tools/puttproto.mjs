// prototype: putt model v2 — explore windows + Monte Carlo make rate vs distance
const g = 9.81;
export function sim({ d, p, loft, yaw = 0, P }) {
  const v0 = P.vMin * Math.pow(P.vMax / P.vMin, Math.pow(p, P.alpha));
  const a = loft * Math.PI / 180, dt = 0.004;
  let x = 0, z = 1.0, vx = v0 * Math.cos(a), vz = v0 * Math.sin(a), t = 0;
  let crossed = null;
  while (z > 0 && t < 8) {
    const px = x, pz = z, v = Math.hypot(vx, vz);
    vx += -P.drag * v * vx * dt; vz += (-g - P.drag * v * vz) * dt;
    x += vx * dt; z += vz * dt; t += dt;
    if (px < d && x >= d) { const f = (d - px) / (x - px); crossed = { z: pz + (z - pz) * f, v: Math.hypot(vx, vz), desc: Math.atan2(-vz, vx) * 180 / Math.PI }; break; }
  }
  if (!crossed) return { o: 'short', landX: x };
  const lat = d * Math.tan(yaw * Math.PI / 180);
  const h = crossed.z, al = Math.abs(lat);
  if (h > P.bandTop) return { o: 'over', c: crossed };
  if (h >= P.bandBot) return { o: 'spit', c: crossed };
  if (h >= P.chainBot) {
    if (al > P.catchR + P.edge) return { o: 'side', c: crossed };
    if (al > P.catchR) return { o: 'side', c: crossed };
    if (crossed.v > P.s0 + P.s1 * Math.max(0, crossed.desc)) return { o: 'blow', c: crossed };
    return { o: 'make', c: crossed };
  }
  if (h > 0) return { o: al > P.catchR + P.edge ? 'side' : 'clang', c: crossed };
  return { o: 'short', landX: x };
}
export const P0 = { vMin: 3.2, vMax: 19, alpha: 1.0, drag: 0.05, bandTop: 1.45, bandBot: 1.25, chainBot: 0.85, catchR: 0.33, edge: 0.3, s0: 9, s1: 0.45 };
if (process.argv[1].endsWith('puttproto.mjs')) {
  const P = { ...P0, ...(process.argv[2] ? JSON.parse(process.argv[2]) : {}) };
  const ft = [5, 10, 20, 33, 50, 66];
  for (const f of ft) {
    const d = f / 3.28084;
    let out = [];
    for (const loft of [12, 20, 30, 40]) {
      // find p window of make
      let lo = null, hi = null, n = 0;
      for (let i = 0; i <= 4000; i++) { const p = i / 4000; if (sim({ d, p, loft, P }).o === 'make') { if (lo == null) lo = p; hi = p; n++; } }
      out.push(`loft${loft}: ${lo == null ? '--' : (lo * 100).toFixed(1) + '-' + (hi * 100).toFixed(1) + ' (w=' + (n / 40).toFixed(2) + '%)'}`);
    }
    console.log(String(f).padStart(3) + ' ft  ' + out.join(' | '));
  }
}
