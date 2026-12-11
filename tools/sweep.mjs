import { DISCS } from '../src/discs.js';
import { simulateThrow, CONST } from '../src/physics.js';

function carry(disc, drag, kLift, launch) {
  CONST.kLift = kLift; CONST.launchAngle = launch;
  const r = simulateThrow({ disc: { ...disc, drag }, power: 1, throwType:'backhand', hand:'R', hyzer:0 });
  return r;
}
function tune(disc, kLift, launch) {
  let lo=0.001, hi=1.2;
  for (let i=0;i<70;i++){ const m=(lo+hi)/2; const f=carry(disc,m,kLift,launch).distFeet; if(f>disc.targetFeet) lo=m; else hi=m; }
  return (lo+hi)/2;
}
for (const launch of [14]) for (const kLift of [0.09,0.105,0.12,0.135]) {
  let line=`launch=${launch} kLift=${kLift.toFixed(3)} | `;
  let ok=true;
  for (const id of ['ridge','quill','bell']) {
    const d=DISCS[id]; const drag=tune(d,kLift,launch); const r=carry(d,drag,kLift,launch);
    line+=`${d.name}:drag=${drag.toFixed(4)} ${r.distFeet.toFixed(0)}ft lat=${r.lateralM.toFixed(1)} maxH=${r.maxHeightM.toFixed(1)} t=${r.flightTime.toFixed(1)}  `;
    if(drag<0.005||drag>1.1) ok=false;
  }
  console.log(line, ok?'':'<<range');
}
