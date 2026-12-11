import { readFileSync, writeFileSync } from 'fs';
import { DISCS } from '../src/discs.js';
import { simulateThrow } from '../src/physics.js';
function carry(disc,drag){ return simulateThrow({disc:{...disc,drag},power:1,throwType:'backhand',hand:'R',hyzer:0}).distFeet; }
function tune(disc){ let lo=0.0005,hi=1.5; for(let i=0;i<80;i++){const m=(lo+hi)/2; if(carry(disc,m)>disc.targetFeet) lo=m; else hi=m;} return (lo+hi)/2; }
const drags={};
for(const id of ['ridge','quill','bell']){ drags[id]=tune(DISCS[id]); }
console.log('tuned drags:',drags);
// write into discs.js
let s=readFileSync('src/discs.js','utf8');
s=s.replace(/drag: [0-9.]+,(\s*\/\/ calibrated[^\n]*)/,(m)=>m); // noop safety
s=s.replace(/(\bridge:[\s\S]*?drag: )[0-9.]+/, `$1${drags.ridge.toFixed(4)}`);
s=s.replace(/(\bquill:[\s\S]*?drag: )[0-9.]+/, `$1${drags.quill.toFixed(4)}`);
s=s.replace(/(\bbell:[\s\S]*?drag: )[0-9.]+/, `$1${drags.bell.toFixed(4)}`);
writeFileSync('src/discs.js',s);
console.log('baked into discs.js');
