import { simulatePutt, BASKET } from '../src/physics.js';
const dists=[6,7,8.5,10];
const want=['short','clang','make','spit'];
// For each distance, find a representative (angle,power) for each outcome.
function findFor(distM){
  const found={};
  for(let power=0.05; power<=1.0001; power+=0.01){
    for(let angle=12; angle<=75; angle+=0.5){
      const r=simulatePutt({distM,power:+power.toFixed(2),angleDeg:angle});
      if(!found[r.outcome]) found[r.outcome]={power:+power.toFixed(2),angleDeg:angle,v0:+r.v0.toFixed(2),crossZ:r.crossZ?+r.crossZ.toFixed(3):null};
    }
  }
  return found;
}
for(const d of dists){
  const f=findFor(d);
  console.log(`\n=== ${d} m (${(d*3.28084).toFixed(1)} ft) ===`);
  for(const o of ['short','clang','make','spit','over']){
    if(f[o]) console.log(`  ${o.padEnd(6)}: power=${f[o].power} angle=${f[o].angleDeg}°  v0=${f[o].v0}m/s  crossZ=${f[o].crossZ}`);
    else console.log(`  ${o.padEnd(6)}: (none found)`);
  }
}
// make-window width at each distance (how forgiving)
console.log('\n--- make window (count of make cells in scan) ---');
for(const d of dists){
  let mk=0,tot=0;
  for(let power=0.05;power<=1.0001;power+=0.01)for(let angle=12;angle<=75;angle+=0.5){tot++; if(simulatePutt({distM:d,power:+power.toFixed(2),angleDeg:angle}).outcome==='make')mk++;}
  console.log(`  ${d}m: ${(100*mk/tot).toFixed(1)}% of inputs make`);
}
