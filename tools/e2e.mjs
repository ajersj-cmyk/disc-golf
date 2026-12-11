import { chromium } from 'playwright';
const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 960, height: 600 } });
const errors = [];
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', e => errors.push('PAGEERROR: ' + e.message));
await page.goto('http://localhost:8099/index.html');
await page.waitForFunction(() => window.DG_READY === true);
const R = (fn, a) => page.evaluate(fn, a);
const st = () => R(() => window.DG.state());
// wait until resolved counter grows beyond `n`
const shoot = async (fn, a) => { const before = (await st()).resolved;
  await R(fn, a);
  await page.waitForFunction(n => window.DG.state().resolved > n, before, { timeout: 9000 });
  await page.waitForTimeout(80); return st(); };

const log = [];
await R(() => { window.DG.setHand('R'); window.DG.setThrow('backhand'); window.DG.startHole(); window.DG.selectDisc('ridge'); });
log.push('start distFt=' + (await st()).distFt + ' (Par 3)');

let s = await shoot(() => window.DG.throwRaw({ power: 0.9, aimDeg: 0, hyzer: 0 }));
log.push(`tee Ridge 0.9 -> distFt=${s.distFt} m=${s.distM} putt=${s.putt} strokes=${s.strokes}`);

// lay up with Quill until inside putt range (<=10m)
let guard = 0;
while (!s.putt && guard++ < 5) {
  const pw = Math.max(0.3, Math.min(0.85, s.distM / 75));
  s = await shoot((a) => { window.DG.selectDisc('quill'); window.DG.throwRaw({ power: a.pw, aimDeg: 0, hyzer: 0 }); }, { pw: +pw.toFixed(2) });
  log.push(`layup Quill ${pw.toFixed(2)} -> distFt=${s.distFt} m=${s.distM} putt=${s.putt} strokes=${s.strokes}`);
}

// putt: distance-scaled make input, angle 40.5
guard = 0;
while (s.state !== 'complete' && guard++ < 6) {
  const d = s.distM;
  const pw = Math.max(0.2, Math.min(0.9, 0.2 + (d - 6) * (0.46 - 0.2) / 4));
  s = await shoot((a) => window.DG.puttRaw({ power: a.pw, angleDeg: 40.5 }), { pw: +pw.toFixed(2) });
  log.push(`putt d=${d.toFixed(1)}m p=${pw.toFixed(2)} a=40.5 -> ${s.lastResult.putt} | state=${s.state} strokes=${s.strokes} nextDist=${s.distFt}ft`);
}
log.push(`FINAL state=${s.state} strokes=${s.strokes}`);
await browser.close();
console.log(log.join('\n'));
console.log('\nERRORS: ' + (errors.length ? errors.join(' | ') : '(none)'));
