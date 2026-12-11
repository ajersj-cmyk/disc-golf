import { chromium } from 'playwright';
const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 960, height: 600 } });
const errors=[]; page.on('console',m=>{if(m.type()==='error')errors.push(m.text());}); page.on('pageerror',e=>errors.push('PE:'+e.message));
await page.goto('http://localhost:8099/index.html'); await page.waitForFunction(()=>window.DG_READY===true);
const R=(fn,a)=>page.evaluate(fn,a); const st=()=>R(()=>window.DG.state());
const shoot=async(fn,a)=>{const b=(await st()).resolved; await R(fn,a); await page.waitForFunction(n=>window.DG.state().resolved>n,b,{timeout:9000}); await page.waitForTimeout(60); return st();};
const log=[];
await R(()=>{window.DG.setHand('R'); window.DG.setThrow('backhand'); window.DG.startHole(); window.DG.selectDisc('ridge');});
// clean tee line: full Ridge
let s=await shoot(()=>window.DG.throwRaw({power:1.0,aimDeg:0,hyzer:0}));
log.push(`Tee: full Ridge -> leaves ${s.distFt}ft (${s.distM}m), putt=${s.putt}, strokes=${s.strokes}`);
if(s.putt){
  const d=s.distM; const pw=Math.max(0.2,Math.min(0.9,0.2+(d-6)*(0.46-0.2)/4));
  s=await shoot((a)=>window.DG.puttRaw({power:a.pw,angleDeg:40.5}),{pw:+pw.toFixed(2)});
  log.push(`Putt: d=${d.toFixed(1)}m p=${pw.toFixed(2)} a=40.5 -> ${s.lastResult.putt}, state=${s.state}, strokes=${s.strokes}`);
}
log.push(`RESULT: holed in ${s.strokes} on a Par 3 (${s.state})`);
await browser.close();
console.log(log.join('\n')); console.log('ERRORS: '+(errors.length?errors.join(' | '):'(none)'));
