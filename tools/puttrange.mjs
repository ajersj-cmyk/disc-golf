// NOTE: superseded by tools/swipe.mjs (control verify) + tools/swipeshots.mjs (screenshots). Kept for the raw window math.
// Swipe-driven putts across 3..66 ft: make at window centre (twice -> deterministic), miss + comeback flow, UI buttons.
import { chromium } from 'playwright';
const b = await chromium.launch({ headless: true });
const p = await b.newPage({ viewport: { width: 960, height: 600 } });
const errs=[]; p.on('console',m=>{if(m.type()==='error')errs.push(m.text());}); p.on('pageerror',e=>errs.push('PE:'+e.message));
await p.goto('http://localhost:8099/index.html'); await p.waitForFunction(()=>window.DG_READY===true);
await p.evaluate(()=>{window.DG.setHand('R'); window.DG.startHole();});
const FT=1/3.28084, st=()=>p.evaluate(()=>window.DG.state());
const settle=async(fn,a)=>{const n=(await st()).resolved; await p.evaluate(fn,a); await p.waitForFunction(k=>window.DG.state().resolved>k,n,{timeout:15000}); await p.waitForTimeout(30); return st();};
let allOk=true; const rows=[];
for (const ft of [3,5,10,20,33,50,66]) {
  const d=ft*FT;
  const w = await p.evaluate(a=>window.DG.puttWindow(a.d,20,0.0005),{d});
  if(!w){ rows.push(`${ft} ft: unreachable at loft 20`); continue; }
  const px = w.mid*300;   // LMAX = 0.5*H = 300 px
  const res=[];
  for (let k=0;k<2;k++){
    await p.evaluate(a=>{window.DG.startHole(); window.DG.enterPuttAt(a.d);},{d});
    const s=await settle(a=>window.DG.swipe({dx:0,dy:-a.px,durationMs:200,curve:0}),{px});
    res.push(s.lastResult.putt);
  }
  // miss: 6% too soft -> comeback flow
  await p.evaluate(a=>{window.DG.startHole(); window.DG.enterPuttAt(a.d);},{d});
  const m=await settle(a=>window.DG.swipe({dx:0,dy:-a.px,durationMs:200,curve:0}),{px:Math.max(8,px*0.88)});
  const tapIn = ft<=5;   // tap-ins are deliberately forgiving: a 12% soft swipe still drops
  const ok = res[0]==='make' && res[1]==='make' && (tapIn || m.lastResult.putt!=='make') && m.strokes===1;
  if(!ok) allOk=false;
  rows.push(`${String(ft).padStart(3)} ft: swipe ${px.toFixed(1)}px -> ${res.join(',')} (deterministic) | 12% soft -> ${m.lastResult.putt}, left ${m.distFt} ft, mode ${m.mode}, strokes ${m.strokes} ${ok?'✓':'✗'}`);
}
// off-line swipe at 20 ft should go 'side'
await p.evaluate(a=>{window.DG.startHole(); window.DG.enterPuttAt(a.d);},{d:20*FT});
const w20=await p.evaluate(a=>window.DG.puttWindow(a.d,20,0.0005),{d:20*FT});
const sd=await settle(a=>window.DG.swipe({dx:a.dx,dy:-a.px,durationMs:200,curve:0}),{px:w20.mid*300,dx:60});
rows.push(`20 ft with 60px sideways drift -> ${sd.lastResult.putt} (yaw ${sd.lastResult.yawDeg.toFixed(1)}deg)`);
// UI: 15 m lie in fairway offers "Putt from here"; putt view offers "Throw instead"
await p.evaluate(()=>{window.DG.startHole();});
await p.evaluate(()=>{ window.DG.enterPuttAt(15); });
const vis = async id => p.evaluate(i=>!document.getElementById(i).classList.contains('hidden'),id);
rows.push(`15 m putt view: Throw-instead visible=${await vis('btn-throw')}, loft dial visible=${await vis('loft-wrap')}`);
await p.click('#btn-throw'); await p.waitForTimeout(50);
rows.push(`after Throw instead: mode=${(await st()).mode}, Putt-from-here visible=${await vis('btn-putt')}`);
await p.click('#btn-putt'); await p.waitForTimeout(50);
rows.push(`after Putt from here: mode=${(await st()).mode}`);
console.log(rows.join('\n')); console.log('ALL OK: '+allOk+'  errors: '+(errs.length?errs.join(' | '):'(none)'));
await b.close();
