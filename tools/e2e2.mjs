import { chromium } from 'playwright';
const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 960, height: 600 } });
const errors = [];
page.on('console', m => { if (m.type()==='error') errors.push(m.text()); });
page.on('pageerror', e => errors.push('PAGEERROR: '+e.message));
await page.goto('http://localhost:8099/index.html');
await page.waitForFunction(() => window.DG_READY === true);
const R=(fn,a)=>page.evaluate(fn,a); const st=()=>R(()=>window.DG.state());
const shoot=async(fn,a)=>{const b=(await st()).resolved; await R(fn,a);
  await page.waitForFunction(n=>window.DG.state().resolved>n,b,{timeout:9000}); await page.waitForTimeout(60); return st();};
const log=[];

// A) direct make -> hole out, from exactly 7m (known make input p=0.27 a=40.5)
await R(()=>{window.DG.setHand('R'); window.DG.startHole(); window.DG.enterPuttAt(7);});
let s=await shoot(()=>window.DG.puttRaw({power:0.27,angleDeg:40.5}));
log.push(`A) putt from 7m p=0.27 a=40.5 -> ${s.lastResult.putt}, state=${s.state}, strokes=${s.strokes}`);

// B) approach: from 15m, find a Bell power that lands within 10m putt range
await R(()=>{window.DG.setHand('R'); window.DG.startHole();});
// place lie at 15m by using a known throw? use enterPuttAt is for putt. Instead set via throwPure not needed; just throw Bell from tee won't be 15m.
// Simulate a lie at 15m by throwing Ridge to leave ~15m then approach. Easier: use enterPuttAt to position lie then exit putt by throwing? 
// We'll just test approach distances via throwPure at various powers for the human path.
const approach = await R(()=>{ const out=[]; for(const p of [0.5,0.55,0.6,0.65,0.7]){ const f=window.DG.throwPure({power:p,hyzer:0,aimDeg:0}); out.push({p, ft:Math.round(f.distFeet)}); } return out; });
log.push('B) Bell(putter) approach carries: '+approach.map(a=>`p${a.p}:${a.ft}ft`).join(' '));

// C) full round target: tee Ridge near full, then approach, then putt make
await R(()=>{window.DG.setHand('R'); window.DG.startHole(); window.DG.selectDisc('ridge');});
s=await shoot(()=>window.DG.throwRaw({power:0.86,aimDeg:0,hyzer:0}));
log.push(`C) tee Ridge 0.86 -> leaves ${s.distFt}ft (${s.distM}m) putt=${s.putt}`);
// if still outside putt range, Bell approach
if(!s.putt){ s=await shoot(()=>{window.DG.selectDisc('bell'); window.DG.throwRaw({power:0.55,aimDeg:0,hyzer:0});});
  log.push(`   approach Bell 0.55 -> leaves ${s.distFt}ft (${s.distM}m) putt=${s.putt}`); }
// now putt: scale make power to distance
if(s.putt||s.distM<=10){ const d=s.distM; const pw=Math.max(0.2,Math.min(0.9,0.2+(d-6)*(0.46-0.2)/4));
  s=await shoot((a)=>window.DG.puttRaw({power:a.pw,angleDeg:40.5}),{pw:+pw.toFixed(2)});
  log.push(`   putt d=${d.toFixed(1)}m p=${pw.toFixed(2)} -> ${s.lastResult.putt} state=${s.state} strokes=${s.strokes}`); }

await browser.close();
console.log(log.join('\n'));
console.log('\nERRORS: '+(errors.length?errors.join(' | '):'(none)'));
