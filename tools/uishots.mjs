import { chromium } from 'playwright';
const b = await chromium.launch({ headless: true });
const p = await b.newPage({ viewport: { width: 960, height: 600 } });
const errs=[]; p.on('console',m=>{if(m.type()==='error')errs.push(m.text());}); p.on('pageerror',e=>errs.push('PE:'+e.message));
await p.goto('http://localhost:8099/index.html'); await p.waitForFunction(()=>window.DG_READY===true);
const shot=n=>p.screenshot({path:`screenshots/ui_${n}.png`});
await p.waitForTimeout(80); await shot('menu');
await p.click('#btn-play'); await p.waitForTimeout(60); await shot('course');
await p.click('#course-card'); await p.waitForTimeout(60); await shot('hand');
await p.click('#hand-R'); await p.waitForTimeout(80); await shot('intro');
await p.click('#intro-start'); await p.waitForTimeout(120); await shot('play');
// disc chip expand
await p.click('#disc-chip'); await p.waitForTimeout(60); await shot('discchoices');
// drive into holecomplete via DG
await p.evaluate(()=>{window.DG.setThrow('backhand');});
await p.evaluate(()=>{window.DG.enterPuttAt(6);});
await p.waitForTimeout(60); await shot('puttview');
await p.evaluate(()=>{ // find a make and sink it
  for(let a=30;a<=52;a++)for(let pw=0.12;pw<=1;pw+=0.02){ if(window.DG.puttPure({distM:6,power:pw,angleDeg:a})==='make'){ window.DG.puttRaw({power:pw,angleDeg:a}); return; } }
});
await p.waitForFunction(()=>window.DG.state().screen==='holecomplete',{timeout:8000});
await p.waitForTimeout(80); await shot('holecomplete');
await b.close();
console.log('UI screens captured. errors: '+(errs.length?errs.join(' | '):'(none)'));
