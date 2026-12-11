import { simulatePutt } from '../src/physics.js';
for(const d of [1.5,2,2.5,3,4,5]){
  const f={};
  for(let power=0.0;power<=1.0001;power+=0.01)for(let angle=12;angle<=75;angle+=1){
    const r=simulatePutt({distM:d,power:+power.toFixed(2),angleDeg:angle});
    if(!f[r.outcome])f[r.outcome]={power:+power.toFixed(2),angle};
  }
  console.log(`${d}m:`, Object.entries(f).map(([k,v])=>`${k}(p${v.power},${v.angle}°)`).join(' '));
}
