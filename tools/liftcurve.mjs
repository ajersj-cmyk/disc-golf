import { DISCS } from '../src/discs.js';
import { simulateThrow, CONST } from '../src/physics.js';
CONST.launchAngle=18;
function carry(disc,drag){ return simulateThrow({disc:{...disc,drag},power:1,throwType:'backhand',hand:'R',hyzer:0}).distFeet; }
function tune(disc){ let lo=0.0005,hi=1.5; for(let i=0;i<70;i++){const m=(lo+hi)/2; if(carry(disc,m)>disc.targetFeet) lo=m; else hi=m;} return (lo+hi)/2; }
for (const kLift of [0.055,0.07,0.085,0.105]) {
  CONST.kLift=kLift;
  const drag=tune(DISCS.ridge);
  const full=simulateThrow({disc:{...DISCS.ridge,drag},power:1,throwType:'backhand',hand:'R',hyzer:0});
  let line=`kLift=${kLift.toFixed(3)} drag=${drag.toFixed(4)} fullLat=${full.lateralM.toFixed(1)}m maxH=${full.maxHeightM.toFixed(1)} | `;
  for (const p of [0.6,0.7,0.8,0.9,1.0]) line+=`${p}:${simulateThrow({disc:{...DISCS.ridge,drag},power:p,throwType:'backhand',hand:'R',hyzer:0}).distFeet.toFixed(0)} `;
  console.log(line);
}
