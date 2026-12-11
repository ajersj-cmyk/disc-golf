import { chromium } from 'playwright';
const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 960, height: 600 } });
const errors=[]; page.on('console',m=>{if(m.type()==='error')errors.push(m.text());}); page.on('pageerror',e=>errors.push('PE:'+e.message));
await page.goto('http://localhost:8099/index.html'); await page.waitForFunction(()=>window.DG_READY===true);
const R=(fn,a)=>page.evaluate(fn,a); const st=()=>R(()=>window.DG.state());
const shoot=async(fn,a)=>{const b=(await st()).resolved; await R(fn,a); await page.waitForFunction(n=>window.DG.state().resolved>n,b,{timeout:9000}); await page.waitForTimeout(40); return st();};
const log=[];
await R(()=>{window.DG.setHand('R'); window.DG.setThrow('backhand'); window.DG.startHole(); window.DG.selectDisc('ridge');});
log.push('Tee: full backhand Ridge (swipe straight up, fast)');
// tee: full vertical swipe (big + fast) => full power ridge
let s=await shoot(()=>window.DG.swipe({dx:2,dy:-560,durationMs:120,curve:0}));
log.push(`  -> leaves ${s.distFt}ft (${s.distM}m), putt=${s.putt}, strokes=${s.strokes}`);
// putt: gentle swipe sized to distance. pick swipe length ~ from puttmap (approx 20px/m*? use 26*distM)
let guard=0;
while(s.state!=='complete' && guard++<4){
  const d=s.distM;
  const L=Math.max(20, Math.round(25*d-18));  // from puttmap make-swipe midpoints
  s=await shoot((a)=>window.DG.swipe({dx:3,dy:-a.L,durationMs:70,curve:0}),{L});
  log.push(`Putt: swipe up ${L}px from ${d.toFixed(1)}m -> ${s.lastResult.putt}, state=${s.state}, strokes=${s.strokes}`);
}
log.push(`FINAL: ${s.state==='complete'?('holed in '+s.strokes+' on Par 3'):'state='+s.state}`);
await browser.close();
console.log(log.join('\n')); console.log('ERRORS: '+(errors.length?errors.join(' | '):'(none)'));
