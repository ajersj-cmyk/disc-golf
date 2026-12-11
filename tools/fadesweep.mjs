import { DISCS } from '../src/discs.js';
import { simulateThrow, CONST } from '../src/physics.js';
CONST.kLift=0.105; CONST.launchAngle=14;
function carry(disc,drag){ return simulateThrow({disc:{...disc,drag},power:1,throwType:'backhand',hand:'R',hyzer:0}); }
function tune(disc){ let lo=0.001,hi=1.2; for(let i=0;i<70;i++){const m=(lo+hi)/2; if(carry(disc,m).distFeet>disc.targetFeet) lo=m; else hi=m;} return (lo+hi)/2; }
for (const kFade of [1.7,2.6,3.4,4.2,5.0]) {
  CONST.kFade=kFade;
  let line=`kFade=${kFade.toFixed(1)} | `;
  for (const id of ['ridge','quill','bell']) {
    const d=DISCS[id]; const drag=tune(d); const r=carry(d,drag);
    line+=`${d.name}:${r.distFeet.toFixed(0)}ft lat=${r.lateralM.toFixed(1)}m  `;
  }
  console.log(line);
}
