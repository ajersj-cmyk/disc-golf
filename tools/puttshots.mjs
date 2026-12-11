// NOTE: superseded by tools/swipe.mjs (control verify) + tools/swipeshots.mjs (screenshots). Kept for the raw window math.
// Real pointer-driven putts at a short and a long distance: drag preview, mid-flight, result.
import { chromium } from 'playwright';
const b = await chromium.launch({ headless: true });
const p = await b.newPage({ viewport: { width: 960, height: 600 } });
const errs=[]; p.on('console',m=>{if(m.type()==='error')errs.push(m.text());}); p.on('pageerror',e=>errs.push('PE:'+e.message));
await p.goto('http://localhost:8099/index.html'); await p.waitForFunction(()=>window.DG_READY===true);
await p.evaluate(()=>{window.DG.setHand('R'); window.DG.startHole();});
const FT=1/3.28084;
async function run(ft, name, powerFrac, loft) {
  await p.evaluate(a=>{window.DG.enterPuttAt(a.d);}, {d:ft*FT, loft});
  await p.waitForTimeout(100);
  const L = 300*powerFrac; // px of drag: LMAX = 0.5*H = 300
  const x0=480, y0=520;
  await p.mouse.move(x0,y0); await p.mouse.down(); await p.mouse.move(x0, y0-L*0.5, {steps:4}); await p.mouse.move(x0, y0-L, {steps:4});
  await p.waitForTimeout(80);
  await p.screenshot({path:`screenshots/putt_${name}_1_aim.png`});
  const before=(await p.evaluate(()=>window.DG.state())).resolved;
  await p.mouse.up();
  await p.waitForTimeout(260);
  await p.screenshot({path:`screenshots/putt_${name}_2_flight.png`});
  await p.waitForFunction(n=>window.DG.state().resolved>n, before, {timeout:12000});
  await p.waitForTimeout(150);
  const st = await p.evaluate(()=>window.DG.state());
  await p.screenshot({path:`screenshots/putt_${name}_3_result.png`});
  return st.lastResult;
}
const best = (ft, loft) => p.evaluate(a=>{const w=window.DG.puttWindow(a.d,a.loft,0.0005); return w;}, {d:ft*FT, loft});
const w5 = await best(5,20), w50 = await best(50,20);
console.log('5ft window', w5, '50ft window', w50);
const r5 = await run(5, '5ft', w5.mid, 20);
console.log('5 ft putt result:', JSON.stringify(r5));
await p.evaluate(()=>window.DG.startHole());
const r50 = await run(50, '50ft', w50.mid, 20);
console.log('50 ft putt result (mid-window drag, 1px noise from pixel rounding):', JSON.stringify(r50));
await b.close(); console.log('errors: '+(errs.length?errs.join(' | '):'(none)'));
