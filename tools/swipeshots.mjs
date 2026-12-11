// Fresh screenshots with pure-swipe control and NO meter/dial: tee mid-swipe, mid-flight, wild L->R, short putt, long putt.
import { chromium } from 'playwright';
const b = await chromium.launch({ headless: true });
const p = await b.newPage({ viewport: { width: 960, height: 600 } });
const errs = []; p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); }); p.on('pageerror', e => errs.push('PE:' + e.message));
await p.goto('http://localhost:8099/index.html'); await p.waitForFunction(() => window.DG_READY === true);
await p.evaluate(() => { window.DG.setHand('R'); window.DG.setThrow('backhand'); });
const FT = 1 / 3.28084, st = () => p.evaluate(() => window.DG.state());
async function dragTo(x0, y0, x1, y1, steps = 6) { await p.mouse.move(x0, y0); await p.mouse.down();
  for (let i = 1; i <= steps; i++) await p.mouse.move(x0 + (x1 - x0) * i / steps, y0 + (y1 - y0) * i / steps); }

// 1) TEE mid-swipe (aim arc drawn live from the swipe vector; no meter)
await p.evaluate(() => { window.DG.startHole(); window.DG.selectDisc('ridge'); });
await p.waitForTimeout(80);
await dragTo(480, 470, 492, 150);                      // nearly straight up, starting over the canvas
await p.waitForTimeout(40);
await p.screenshot({ path: 'screenshots/swipe_1_tee_midswipe.png' });
let n = (await st()).resolved; await p.mouse.up();
await p.waitForTimeout(220);
await p.screenshot({ path: 'screenshots/swipe_2_tee_flight.png' });
await p.waitForFunction(k => window.DG.state().resolved > k, n, { timeout: 12000 });

// 2) WILD left-to-right swipe
await p.evaluate(() => { window.DG.startHole(); window.DG.selectDisc('ridge'); });
await p.waitForTimeout(60);
await dragTo(300, 440, 720, 250, 8);                    // strong left -> right, modest up
await p.waitForTimeout(30);
await p.screenshot({ path: 'screenshots/swipe_3_wild_midswipe.png' });   // diagonal aim arc = angled release
n = (await st()).resolved; await p.mouse.up();
await p.waitForTimeout(70);
await p.screenshot({ path: 'screenshots/swipe_3b_wild_flight.png' });    // disc veering off-line
await p.waitForFunction(k => window.DG.state().resolved > k, n, { timeout: 12000 });
const wildRes = (await st()).lastResult;

// helper: swipe up by `up` px (straight flick) at a putt distance, screenshot mid-flight
async function puttShot(ft, tag) {
  await p.evaluate(() => window.DG.startHole());
  await p.evaluate(a => window.DG.enterPuttAt(a.d), { d: ft * FT });
  await p.waitForTimeout(80);
  // find the swipe-pixel window centre for a straight flick, then swipe exactly that
  const mid = await p.evaluate(a => { let lo = null, hi = null; for (let up = 2; up <= 320; up++) { const i = window.DG.puttInputs({ dx: 0, dy: -up, dist: up, speed: 2.4, curve: 0 }); if (window.DG.puttPure({ distM: a.d, power: i.power, angleDeg: i.angleDeg, yawDeg: i.yawDeg }) === 'make') { if (lo == null) lo = up; hi = up; } } return lo == null ? null : Math.round((lo + hi) / 2); }, { d: ft * FT });
  await dragTo(480, 470, 480, 470 - mid, 6);
  await p.waitForTimeout(40);
  await p.screenshot({ path: `screenshots/swipe_putt_${tag}_aim.png` });
  const b0 = (await st()).resolved; await p.mouse.up();
  await p.waitForTimeout(ft <= 10 ? 150 : 320);
  await p.screenshot({ path: `screenshots/swipe_putt_${tag}_flight.png` });
  await p.waitForFunction(k => window.DG.state().resolved > k, b0, { timeout: 15000 });
  return { mid, result: (await st()).lastResult };
}
const sp5 = await puttShot(5, '5ft');
const sp50 = await puttShot(50, '50ft');

await b.close();
console.log('wild L->R throw result:', JSON.stringify(wildRes));
console.log('short putt (5ft):', JSON.stringify(sp5));
console.log('long putt (50ft):', JSON.stringify(sp50));
console.log('errors:', errs.length ? errs.join(' | ') : '(none)');
