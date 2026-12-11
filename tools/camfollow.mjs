// Camera-follow check: tee -> mid-flight -> after land (new lie) -> 2nd throw start -> putt. Needs a server on PORT (default 8123).
import { chromium } from 'playwright';
const PORT = process.env.PORT || 8123;
const b = await chromium.launch({ headless: true });
const p = await b.newPage({ viewport: { width: 960, height: 600 } });
const errs = []; p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); }); p.on('pageerror', e => errs.push('PE:' + e.message));
await p.goto(`http://localhost:${PORT}/index.html`); await p.waitForFunction(() => window.DG_READY === true);
await p.evaluate(() => { window.DG.setHand('R'); window.DG.setThrow('backhand'); window.DG.gotoHole(6); window.DG.beginHole(); window.DG.selectDisc('ridge'); });
const S = '/workspace/discgolf/screenshots/';
const st = () => p.evaluate(() => ({ ...window.DG.state(), cam: window.DG.camPos() }));
async function swipe(x0, y0, x1, y1, steps = 8) { await p.mouse.move(x0, y0); await p.mouse.down();
  for (let i = 1; i <= steps; i++) await p.mouse.move(x0 + (x1 - x0) * i / steps, y0 + (y1 - y0) * i / steps); await p.mouse.up(); }
await p.waitForTimeout(150);
console.log('tee', JSON.stringify(await st()));
await p.screenshot({ path: S + 'cam_1_tee.png' });
let n = (await st()).resolved;
await swipe(480, 500, 486, 180);
await p.waitForTimeout(500); console.log('flight1', JSON.stringify(await st())); await p.screenshot({ path: S + 'cam_2_flight_early.png' });
await p.waitForTimeout(700); console.log('flight2', JSON.stringify(await st())); await p.screenshot({ path: S + 'cam_3_flight_late.png' });
await p.waitForFunction(k => window.DG.state().resolved > k, n, { timeout: 15000 });
await p.waitForTimeout(1500);
console.log('landed', JSON.stringify(await st())); await p.screenshot({ path: S + 'cam_4_after_land_lie.png' });
// second throw
n = (await st()).resolved;
await swipe(480, 500, 486, 200);
await p.waitForTimeout(500); console.log('2nd flight', JSON.stringify(await st())); await p.screenshot({ path: S + 'cam_5_second_flight.png' });
await p.waitForFunction(k => window.DG.state().resolved > k, n, { timeout: 15000 });
await p.waitForTimeout(1500);
console.log('landed2', JSON.stringify(await st())); await p.screenshot({ path: S + 'cam_6_after_land2.png' });
// putt from 6 m, then back to fairway view
await p.evaluate(() => window.DG.enterPuttAt(6)); await p.waitForTimeout(100);
await p.screenshot({ path: S + 'cam_7_putt.png' });
console.log('putt', JSON.stringify(await st()));
await b.close(); console.log('errors: ' + (errs.length ? errs.join(' | ') : '(none)'));
