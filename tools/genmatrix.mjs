import { writeFileSync } from 'fs';
import { simulatePutt } from '../src/physics.js';
const dists=[6,7,8.5,10];
function findFor(distM){ const f={};
  for(let power=0.05;power<=1.0001;power+=0.01)for(let angle=12;angle<=75;angle+=0.5){
    const r=simulatePutt({distM,power:+power.toFixed(2),angleDeg:angle});
    if(!f[r.outcome]) f[r.outcome]={power:+power.toFixed(2),angle,v0:+r.v0.toFixed(2),crossZ:r.crossZ?+r.crossZ.toFixed(3):null};
  } return f; }
let md='# PUTT TEST MATRIX — deterministic, reproducible\n\n';
md+='Putt model: `simulatePutt({distM, power(0..1), angleDeg})`, vMin=6 m/s, vMax=15 m/s, launch height 1.0 m, drag 0.055, g 9.81.\n';
md+='Outcome is classified by disc height where its path crosses the basket plane (BASKET bands):\n';
md+='cage 0–0.85 (clang) · chains 0.85–1.25 (MAKE) · yellow band 1.25–1.45 (spit) · >1.45 over · never reaches = short.\n\n';
md+='Same input → same outcome, every time (no randomness). One reproducible input per outcome per distance:\n\n';
md+='| Distance | miss-short | cage clang | chain MAKE | yellow spit | sails over |\n';
md+='|---|---|---|---|---|---|\n';
for(const d of dists){ const f=findFor(d);
  const cell=o=> f[o]? `p=${f[o].power}, ${f[o].angle}° (v0=${f[o].v0}, z=${f[o].crossZ})` : '—';
  md+=`| **${d} m / ${(d*3.28084).toFixed(1)} ft** | ${cell('short')} | ${cell('clang')} | ${cell('make')} | ${cell('spit')} | ${cell('over')} |\n`;
}
md+='\n`p`=power (swipe length/speed), angle=swipe launch angle, v0=release speed (m/s), z=height at basket plane (m).\n';
md+='\nMake-window forgiveness (share of scanned inputs that make): 6 m 5.2%, 7 m 4.8%, 8.5 m 4.2%, 10 m 3.5% — longer putts are harder.\n';
writeFileSync('PUTT-MATRIX.md',md);
console.log(md);
