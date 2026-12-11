import { sim, P0 } from './puttproto.mjs';
const P = { ...P0, ...(process.argv[2] ? JSON.parse(process.argv[2]) : {}) };
const sym = { short:'.', clang:'c', make:'M', spit:'s', over:'o', blow:'B', side:'x' };
for (const f of [5,10,20,33,50,66]) {
  const d = f/3.28084;
  for (const loft of [10,18,28,40]) {
    let line='', prev='', segs=[];
    for (let i=0;i<=1000;i++){ const o=sim({d,p:i/1000,loft,P}).o; if(o!==prev){segs.push(sym[o]+'@'+(i/10).toFixed(1)); prev=o;} }
    console.log(String(f).padStart(3)+'ft loft'+String(loft).padStart(2)+': '+segs.join(' '));
  }
}
// Monte Carlo: best-loft human with noise
function rng(s){ let a=s; return ()=>{ a|=0; a=a+0x6D2B79F5|0; let t=Math.imul(a^a>>>15,1|a); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; }; }
const R=rng(7); const gauss=()=>{ let u=0,v=0; while(!u)u=R(); while(!v)v=R(); return Math.sqrt(-2*Math.log(u))*Math.cos(2*Math.PI*v); };
const sp = +(process.env.SP||0.006), sy = +(process.env.SY||0.5);
console.log('\nMonte Carlo make% (sigma_p='+sp+', sigma_yaw='+sy+'deg), player picks best loft & aims center of window');
for (const f of [3,5,10,15,20,33,40,50,60,66]) {
  const d=f/3.28084; let best=null;
  for (const loft of [8,12,16,20,25,30,35,40,45,50]) {
    let lo=null,hi=null; for(let i=0;i<=4000;i++){ const p=i/4000; if(sim({d,p,loft,P}).o==='make'){ if(lo==null)lo=p; hi=p; } }
    if(lo!=null){ const w=hi-lo; if(!best||w>best.w) best={loft,pc:(lo+hi)/2,w}; }
  }
  if(!best){ console.log(String(f).padStart(3)+'ft  no make solution'); continue; }
  let ok=0,N=4000; for(let k=0;k<N;k++){ if(sim({d,p:best.pc+gauss()*sp,loft:best.loft,yaw:gauss()*sy,P}).o==='make') ok++; }
  console.log(String(f).padStart(3)+'ft  best loft '+best.loft+' p='+(best.pc*100).toFixed(1)+'% window='+(best.w*100).toFixed(2)+'%  -> '+(100*ok/N).toFixed(0)+'% made');
}
