import { chromium } from 'playwright';
import { readFileSync } from 'fs';

const BASE = 'http://localhost:8099';
const SHOTS = '/workspace/discgolf/screenshots';

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 960, height: 600 }, deviceScaleFactor: 1 });

const errors = [];
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', e => errors.push('PAGEERROR: ' + e.message));

await page.goto(BASE + '/index.html');
await page.waitForFunction(() => window.DG_READY === true, { timeout: 10000 });

const R = (fn, arg) => page.evaluate(fn, arg);

// ---------- 1. distance tests (full clean RHBH) ----------
await R(() => { window.DG.setHand('R'); window.DG.setThrow('backhand'); window.DG.startHole(); });
const discTargets = { ridge: [280, 300], quill: [220, 235], bell: [142, 158] };
const distResults = {};
for (const id of ['ridge', 'quill', 'bell']) {
  await R((d) => window.DG.selectDisc(d), id);
  const r = await R(() => window.DG.throwPure({ power: 1, hyzer: 0, aimDeg: 0 }));
  distResults[id] = r;
}

// ---------- 2. lefty mirror ----------
await R(() => { window.DG.setHand('L'); window.DG.selectDisc('ridge'); window.DG.setThrow('backhand'); });
const leftyBH = await R(() => window.DG.throwPure({ power: 1, hyzer: 0, aimDeg: 0 }));
await R(() => window.DG.setThrow('flick'));
const leftyFlick = await R(() => window.DG.throwPure({ power: 1, hyzer: 0, aimDeg: 0 }));
await R(() => { window.DG.setHand('R'); window.DG.setThrow('backhand'); });
const rightyBH = await R(() => window.DG.throwPure({ power: 1, hyzer: 0, aimDeg: 0 }));

// ---------- 3. putt matrix (deterministic) ----------
const FTM = 1 / 3.28084;
const puttResults = {};
for (const ft of [5, 10, 20, 33, 50, 66]) {
  const d = ft * FTM, L = 20;
  const r = await R((a) => {
    const w = window.DG.puttWindow(a.d, a.L, 0.001);
    if (!w) return { w: null };
    const tol = Math.atan(0.33 / a.d) * 180 / Math.PI;
    const P = (power, yawDeg = 0) => window.DG.puttPure({ distM: a.d, power, angleDeg: a.L, yawDeg });
    return { w, make: P(w.mid), makeAgain: P(w.mid), low: P(Math.max(0.005, w.lo - 0.06)), high: P(Math.min(1, w.hi + 0.06)),
             side: P(w.mid, tol * 1.5), width: w.width };
  }, { d, L });
  puttResults[ft + ' ft'] = r;
}
const widthsOk = (() => { const ws = Object.values(puttResults).map(r => r.width).filter(x => x != null); return ws.every((w, i) => i === 0 || w < ws[i - 1]); })();

// ---------- 4. hand-choice persistence ----------
const handState = await R(() => window.DG.state().hand);

// ---------- 5. swipe-driven sanity (uses input mapping) ----------
await R(() => { window.DG.setHand('R'); window.DG.startHole(); window.DG.selectDisc('ridge'); });
const swipeThrow = await R(() => new Promise(res => {
  window.DG.swipe({ dx: 4, dy: -520, durationMs: 140, curve: 0 });
  setTimeout(() => res(window.DG.lastFlight()), 60);
}));

// ---------- screenshots ----------
await R(() => { window.DG.setHand('R'); window.DG.startHole(); });
await page.waitForTimeout(200);
await page.screenshot({ path: SHOTS + '/01_tee.png' });

// mid-flight: throw ridge then pose at apex
await R(() => { window.DG.selectDisc('ridge'); window.DG.throwPure({ power: 1 }); window.DG.poseFlightFrac(0.45); });
await page.waitForTimeout(80);
await page.screenshot({ path: SHOTS + '/02_flight.png' });

// putt frame at 7 m
await R(() => window.DG.enterPuttAt(10 / 3.28084));
await page.waitForTimeout(120);
await page.screenshot({ path: SHOTS + '/03_putt.png' });

// basket close (putt at 6m) for visual check
await R(() => window.DG.enterPuttAt(50 / 3.28084));
await page.waitForTimeout(120);
await page.screenshot({ path: SHOTS + '/04_putt6.png' });

await browser.close();

// ---------- report ----------
console.log('\n=== CONSOLE ERRORS ===');
console.log(errors.length ? errors.join('\n') : '(none)');
console.log('\n=== DISTANCES (full clean RHBH) ===');
for (const id of ['ridge', 'quill', 'bell']) {
  const r = distResults[id], [lo, hi] = discTargets[id];
  const ok = r.distFeet >= lo && r.distFeet <= hi;
  console.log(`  ${id.padEnd(6)} ${r.distFeet.toFixed(0)} ft  (target ${lo}-${hi})  lat=${r.lateralM.toFixed(1)}m  ${ok ? 'PASS' : 'FAIL'}`);
}
console.log('\n=== LEFTY MIRROR ===');
console.log(`  RHBH lat=${rightyBH.lateralM.toFixed(1)}  LHBH lat=${leftyBH.lateralM.toFixed(1)} (should be opposite)  LH-flick lat=${leftyFlick.lateralM.toFixed(1)}`);
console.log(`  hand persisted as: ${handState}`);
console.log('\n=== PUTT v2 (distance-driven difficulty, deterministic) ===');
let allOk = true;
for (const [k, r] of Object.entries(puttResults)) {
  if (!r.w) { console.log(`  ${k}: no make window at loft 20`); continue; }
  const ok = r.make === 'make' && r.makeAgain === 'make' && ['clang', 'short'].includes(r.low) && ['over', 'spit', 'blow'].includes(r.high) && r.side === 'side';
  if (!ok) allOk = false;
  console.log(`  ${k.padStart(6)}: window ${(r.w.lo*100).toFixed(1)}-${(r.w.hi*100).toFixed(1)}% (w=${(r.width*100).toFixed(1)}%)  mid=${r.make} low=${r.low} high=${r.high} off-line=${r.side}  ${ok ? '✓' : '✗'}`);
}
console.log(`  make window narrows monotonically with distance: ${widthsOk ? 'YES' : 'NO'}`);
console.log(`  putt model: ${allOk && widthsOk ? 'ALL PASS' : 'SOME FAIL'}`);
console.log('\n=== SWIPE-DRIVEN THROW (input mapping) ===');
console.log(`  full up-swipe ridge -> ${swipeThrow ? swipeThrow.distFeet.toFixed(0) + ' ft' : 'null'}`);
console.log('\nscreenshots: 01_tee 02_flight 03_putt(10ft) 04_putt6(50ft)');
