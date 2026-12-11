import { simulatePutt } from '../src/physics.js';
for(const vMin of [6.0,5.0,4.0,3.5]){
  let line=`vMin=${vMin}: `;
  for(const d of [2,3,4,5,6,7,8.5,10]){
    let made=null;
    for(let p=0;p<=1.0001;p+=0.005){
      const r=simulatePutt({distM:d,power:+p.toFixed(3),angleDeg:40,vMin,vMax:15});
      if(r.outcome==='make'){made=+p.toFixed(2);break;}
    }
    line+=`${d}m:${made===null?'NONE':'p'+made} `;
  }
  console.log(line);
}
