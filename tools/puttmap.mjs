import { simulatePutt } from '../src/physics.js';
const H=600;
function mapSwipe(L, durationMs, dx=3){
  const up=L; const dist=Math.hypot(dx,L);
  const lenF=Math.min(1, dist/(H*0.6));
  const speed=dist/durationMs; const spF=Math.min(1, speed/2.2);
  const power=Math.max(0.05, Math.min(1, lenF*(0.65+0.35*spF)));
  const screenAngle=Math.atan2(Math.max(1,up), Math.abs(dx)+1)*180/Math.PI;
  const angleDeg=Math.max(22, Math.min(54, 22+screenAngle*0.20));
  return {power, angleDeg};
}
for(const d of [2,3,4,6,7,8.5,10]){
  const makes=[];
  for(let L=20; L<=400; L+=4) for(const dur of [45,70,110,170,250]){
    const {power,angleDeg}=mapSwipe(L,dur);
    if(simulatePutt({distM:d,power,angleDeg}).outcome==='make') makes.push({L,dur,power:+power.toFixed(2)});
  }
  if(makes.length){
    const Ls=makes.map(m=>m.L); const ps=makes.map(m=>m.power);
    console.log(`${d}m: ${makes.length} make-swipes  swipeLen ${Math.min(...Ls)}-${Math.max(...Ls)}px  power ${Math.min(...ps).toFixed(2)}-${Math.max(...ps).toFixed(2)}`);
  } else console.log(`${d}m: NO MAKE via mapping`);
}
