import { DISCS } from '../src/discs.js';
import { simulateThrow, CONST } from '../src/physics.js';
function carry(disc,drag){ return simulateThrow({disc:{...disc,drag},power:1,throwType:'backhand',hand:'R',hyzer:0}).distFeet; }
function tune(disc){ let lo=0.001,hi=1.5; for(let i=0;i<70;i++){const m=(lo+hi)/2; if(carry(disc,m)>disc.targetFeet) lo=m; else hi=m;} return (lo+hi)/2; }
for (const launch of [14,17,20,23]) {
  CONST.launchAngle=launch;
  const drag=tune(DISCS.ridge);
  let line=`launch=${launch} ridgeDrag=${drag.toFixed(4)} | `;
  for (const p of [0.5,0.6,0.7,0.8,0.9,1.0]) {
    const r=simulateThrow({disc:{...DISCS.ridge,drag},power:p,throwType:'backhand',hand:'R',hyzer:0});
    line+=`${p}:${r.distFeet.toFixed(0)}ft `;
  }
  console.log(line);
}
