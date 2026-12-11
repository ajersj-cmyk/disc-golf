// Swipe-only control verification: determinism, lateral=wild throws, swipe-driven putt difficulty. No meters/dials.
import { chromium } from 'playwright';
const b = await chromium.launch({ headless: true });
const p = await b.newPage({ viewport: { width: 960, height: 600 } });
const errs = []; p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); }); p.on('pageerror', e => errs.push('PE:' + e.message));
await p.goto('http://localhost:8099/index.html'); await p.waitForFunction(() => window.DG_READY === true);
const R = (fn, a) => p.evaluate(fn, a); const st = () => R(() => window.DG.state());
const settle = async (fn, a) => { const n = (await st()).resolved; await R(fn, a); await p.waitForFunction(k => window.DG.state().resolved > k, n, { timeout: 15000 }); await p.waitForTimeout(20); return st(); };
await R(() => { window.DG.setHand('R'); window.DG.setThrow('backhand'); });

// 1) No meter/dial elements exist in the DOM
const uiGone = await R(() => ({ powerBar: !!document.getElementById('power-bar'), powerFill: !!document.getElementById('power-fill'),
  powerLabel: !!document.getElementById('power-label'), loftSlider: !!document.getElementById('loft-slider'), loftWrap: !!document.getElementById('loft-wrap') }));

// 2) Determinism: same swipe path -> identical throw inputs & landing, and identical putt inputs & outcome
const sw = { dx: 40, dy: -480, durationMs: 150, curve: 0.06 };
const t1 = await R(s => window.DG.throwInputs(s), sw), t2 = await R(s => window.DG.throwInputs(s), sw);
const pz = { dx: 10, dy: -150, durationMs: 90, curve: 0 };
const pi1 = await R(s => window.DG.puttInputs(s), pz), pi2 = await R(s => window.DG.puttInputs(s), pz);
await R(() => window.DG.startHole());
const landA = await settle(s => window.DG.swipe(s), sw); const flA = await R(() => window.DG.lastFlight());
await R(() => window.DG.startHole());
const landB = await settle(s => window.DG.swipe(s), sw); const flB = await R(() => window.DG.lastFlight());
const det = JSON.stringify(t1) === JSON.stringify(t2) && JSON.stringify(pi1) === JSON.stringify(pi2)
  && flA && flB && flA.distFeet === flB.distFeet && flA.lateralM === flB.lateralM;

// 3) Straight swipe goes straight; lateral (left->right) swipe flies wild/off-line
await R(() => { window.DG.startHole(); window.DG.selectDisc('ridge'); });
const straightSw = { dx: 2, dy: -520, dist: 520, speed: 2.4, curve: 0 };
const straight = await R(s => window.DG.throwInputs(s), straightSw);
const straightFl = await R(a => { window.DG.throwPure({ power: a.power, aimDeg: a.aimDeg, hyzer: a.hyzer }); return window.DG.lastFlight(); }, straight);
// strong left-to-right swipe (big +dx, modest up)
const wildSw = { dx: 430, dy: -230, dist: Math.hypot(430, 230), speed: 2.4, curve: 0.22 };
const wild = await R(s => window.DG.throwInputs(s), wildSw);
const wildFl = await R(s => { const i = window.DG.throwInputs(s); window.DG.throwPure({ power: i.power, aimDeg: i.aimDeg, hyzer: i.hyzer }); return window.DG.lastFlight(); }, wildSw);
const wildOk = Math.abs(straightFl.lateralM) < 8 && Math.abs(wildFl.lateralM) > 25 && wild.aimDeg > 40;

// 4) Putt difficulty via SWIPE pixels: find up-length window per distance (straight flick), confirm it shrinks
const FT = 1 / 3.28084;
async function swipeMakeWindow(ft) {
  const d = ft * FT;
  return R(a => {
    // straight flick (dx 0, curve 0). sweep upward length; speed held ~ refSpeed by scaling duration.
    let lo = null, hi = null;
    for (let up = 2; up <= 320; up += 1) {
      const sw = { dx: 0, dy: -up, dist: up, speed: 2.4, curve: 0 };
      const inp = window.DG.puttInputs(sw);
      if (window.DG.puttPure({ distM: a.d, power: inp.power, angleDeg: inp.angleDeg, yawDeg: inp.yawDeg }) === 'make') { if (lo == null) lo = up; hi = up; }
    }
    return lo == null ? null : { lo, hi, width: hi - lo + 1, mid: (lo + hi) / 2 };
  }, { d });
}
const swWins = {};
for (const ft of [5, 10, 20, 33, 50, 66]) swWins[ft] = await swipeMakeWindow(ft);
const widths = Object.values(swWins).map(w => w && w.width);
const shrink = widths.every((w, i) => i === 0 || (w != null && w < widths[i - 1]));

await b.close();
const line = (k, v) => console.log(`  ${k.padEnd(34)} ${v}`);
console.log('=== SWIPE-ONLY CONTROL VERIFICATION ===');
console.log('\n[1] meter/dial removed from DOM:');
for (const [k, v] of Object.entries(uiGone)) line(k + ' present?', v ? 'STILL PRESENT ✗' : 'gone ✓');
console.log('\n[2] determinism (same swipe path):');
line('throw inputs identical', JSON.stringify(t1) === JSON.stringify(t2) ? '✓' : '✗');
line('putt inputs identical', JSON.stringify(pi1) === JSON.stringify(pi2) ? '✓' : '✗');
line('two live throws identical', (flA && flB && flA.distFeet === flB.distFeet && flA.lateralM === flB.lateralM) ? `✓ (${flA.distFeet}ft, lat ${flA.lateralM.toFixed(2)})` : '✗');
line('OVERALL deterministic', det ? '✓' : '✗');
console.log('\n[3] lateral swipe = wild, straight = straight:');
line('straight swipe', `aim ${straight.aimDeg.toFixed(1)}°, land lat ${straightFl.lateralM.toFixed(1)} m, ${straightFl.distFeet.toFixed(0)} ft`);
line('left->right swipe', `aim ${wild.aimDeg.toFixed(1)}°, hyzer ${wild.hyzer.toFixed(2)}, land lat ${wildFl.lateralM.toFixed(1)} m, ${wildFl.distFeet.toFixed(0)} ft`);
line('wild is off-line vs straight', wildOk ? '✓' : '✗');
console.log('\n[4] putt difficulty via swipe pixels (straight flick, loft from curve=0):');
for (const ft of [5, 10, 20, 33, 50, 66]) { const w = swWins[ft]; line(`${ft} ft make window`, w ? `${w.lo}-${w.hi}px up (width ${w.width}px, mid ${w.mid}px)` : 'none'); }
line('window shrinks with distance', shrink ? '✓' : '✗');
console.log('\nCONSOLE ERRORS: ' + (errs.length ? errs.join(' | ') : '(none)'));
const allGone = Object.values(uiGone).every(v => !v);
console.log('\nRESULT: ' + (allGone && det && wildOk && shrink && !errs.length ? 'ALL PASS' : 'CHECK ABOVE'));
