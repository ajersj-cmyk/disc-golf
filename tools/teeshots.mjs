import { chromium } from 'playwright';
const b = await chromium.launch({ headless: true });
const p = await b.newPage({ viewport: { width: 960, height: 600 } });
const errs=[]; p.on('console',m=>{if(m.type()==='error')errs.push(m.text());}); p.on('pageerror',e=>errs.push('PE:'+e.message));
await p.goto('http://localhost:8099/index.html'); await p.waitForFunction(()=>window.DG_READY===true);
await p.evaluate(()=>{window.DG.setHand('R');});
for (let h=1; h<=9; h++){
  await p.evaluate(i=>{window.DG.gotoHole(i); window.DG.beginHole();}, h-1);
  await p.waitForTimeout(80);
  await p.screenshot({path:`screenshots/fix_hole${h}_tee.png`});
}
await b.close(); console.log('errors: '+(errs.length?errs.join(' | '):'(none)'));
