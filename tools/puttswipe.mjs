import { chromium } from 'playwright';
const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 960, height: 600 } });
const errors=[]; page.on('console',m=>{if(m.type()==='error')errors.push(m.text());}); page.on('pageerror',e=>errors.push('PE:'+e.message));
await page.goto('http://localhost:8099/index.html'); await page.waitForFunction(()=>window.DG_READY===true);
const R=(fn,a)=>page.evaluate(fn,a); const st=()=>R(()=>window.DG.state());
const shoot=async(fn,a)=>{const b=(await st()).resolved; await R(fn,a); await page.waitForFunction(n=>window.DG.state().resolved>n,b,{timeout:9000}); await page.waitForTimeout(40); return st();};
await R(()=>{window.DG.setHand('R');});
const log=[];
for(const d of [2,4,6,7,8.5,10]){
  let madeAt=null, results=[];
  for(let L=70; L<=380; L+=10){
    await R((dd)=>{window.DG.startHole(); window.DG.enterPuttAt(dd);}, d);
    // natural vertical up-swipe, fast (dur 60ms) so power ~ length-driven
    const s=await shoot((a)=>window.DG.swipe({dx:3,dy:-a.L,durationMs:60,curve:0}), {L});
    const o=s.lastResult.putt; results.push(o);
    if(o==='make'){ madeAt=L; break; }
  }
  log.push(d+'m: '+(madeAt!==null?('MAKE at swipeLen='+madeAt+'px'):'NO MAKE')+'  (sampled: '+[...new Set(results)].join(',')+')');
}
await browser.close();
console.log(log.join('\n'));
console.log('ERRORS: '+(errors.length?errors.join(' | '):'(none)'));
