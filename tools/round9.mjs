import { chromium } from 'playwright';
const FT = 3.28084;
const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 960, height: 600 } });
const errors = [];
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', e => errors.push('PE:' + e.message));
await page.goto('http://localhost:8099/index.html');
await page.waitForFunction(() => window.DG_READY === true);
const R = (fn, a) => page.evaluate(fn, a);
const st = () => R(() => window.DG.state());
const settle = async (fn, a) => {
  const b = (await st()).resolved;
  await R(fn, a);
  await page.waitForFunction(n => window.DG.state().resolved > n, b, { timeout: 12000 });
  await page.waitForTimeout(30);
  return st();
};

await R(() => { window.DG.setHand('R'); window.DG.setThrow('backhand'); });

// discs ordered long->short with their approx max carry (m)
const DISC_MAX = { ridge: 88, quill: 70, bell: 46 };

// pick power on a disc so carry ~= target meters (binary search on throwPure)
async function powerFor(disc, targetM) {
  return R(async (a) => {
    window.DG.selectDisc(a.disc);
    let lo = 0.12, hi = 1.0, best = 1.0;
    for (let i = 0; i < 22; i++) {
      const mid = (lo + hi) / 2;
      const f = window.DG.throwPure({ power: mid });
      const m = f.distFeet / 3.28084;
      if (m > a.targetM) hi = mid; else lo = mid;
      best = mid;
    }
    const f = window.DG.throwPure({ power: best });
    return { power: best, carryM: f.distFeet / 3.28084, lat: f.lateralM };
  }, { disc, targetM });
}

// find a make putt (power, loft) for a given distance using the model's own window search (best loft = widest window)
async function makePutt(distM) {
  return R((a) => {
    const b = window.DG.puttBestLoft(a.distM);
    if (!b) return null;
    return { power: b.w.mid, angleDeg: b.loft, yawDeg: 0 };
  }, { distM });
}

const summary = [];
for (let h = 0; h < 9; h++) {
  await R(i => { window.DG.setThrow('backhand'); window.DG.gotoHole(i); window.DG.beginHole(); }, h);
  let s = await st();
  const holeName = s.hole, par = (await R(() => window.DG.state().scores)) && 0;
  // tee screenshot
  await page.waitForTimeout(60);
  await page.screenshot({ path: `screenshots/hole${h + 1}_tee.png` });

  let shots = 0, puttShotTaken = false, firstPutt = true;
  while (shots < 14) {
    s = await st();
    if (s.screen === 'holecomplete') break;
    const remM = s.distM;
    if (s.putt) {
      // capture a putt frame on the first putt of hole
      if (firstPutt) { await page.screenshot({ path: `screenshots/hole${h + 1}_putt.png` }); firstPutt = false; }
      const mk = await makePutt(remM);
      if (!mk) { summary.push(`Hole ${h + 1}: NO MAKE SOLUTION at ${remM.toFixed(1)}m`); break; }
      s = await settle(a => window.DG.puttRaw({ power: a.power, angleDeg: a.angleDeg, yawDeg: 0 }), mk);
      shots++;
      continue;
    }
    // fairway throw: choose disc by remaining, aim to counter fade toward basket.y
    let disc = remM > 72 ? 'ridge' : remM > 48 ? 'quill' : 'bell';
    // leave ~6m short so we land in putt range, never blow past basket
    let target = Math.min(DISC_MAX[disc], Math.max(8, remM - 6));
    const pf = await powerFor(disc, target);
    // aim: need lateral ~= basketY ; throw lands at lat=pf.lat (fade). basket.y approximated via geometry:
    const by = await R(() => { const b = window.DG.state(); return 0; }); // basket.y not exposed; use aim search
    // search aimDeg so landing y ~ basket y (pull lie+traj). Use throwPure lateral is for aim 0; approximate aim to cancel fade+reach basketY
    const aim = await R((a) => {
      // estimate basket.y from current lie & distM via state? not available; sweep aim to minimize |finalY - targetY|
      // we can read landing via throwPure? throwPure ignores aim offset to basket; just counter fade: aim opposite of lat
      const f0 = window.DG.throwPure({ power: a.power });
      // aim degrees to shift lateral by -lat over downrange f0.downrangeM
      const shift = -f0.lateralM; // bring back to centerline
      const deg = Math.atan2(shift, Math.max(5, f0.downrangeM)) * 180 / Math.PI;
      return deg;
    }, { power: pf.power });
    s = await settle(a => window.DG.throwRaw({ power: a.power, aimDeg: a.aim }), { power: pf.power, aim });
    shots++;
  }
  s = await st();
  const scores = await R(() => window.DG.state().scores);
  const done = s.screen === 'holecomplete';
  summary.push(`Hole ${h + 1} (${holeName}): ${done ? 'HOLED in ' + scores[h] + ' strokes' : 'DID NOT FINISH (' + shots + ' shots)'}`);
  // advance off the holecomplete screen state for next iteration (gotoHole resets anyway)
}

// full scorecard via playing is captured in scores; also grab round totals by forcing roundComplete if finished all
const finalScores = await R(() => window.DG.state().scores);
await browser.close();
console.log('=== 9-HOLE PLAYTHROUGH ===');
summary.forEach(l => console.log('  ' + l));
console.log('  scores array: [' + finalScores.join(', ') + ']');
const total = finalScores.filter(x => x != null).reduce((a, b) => a + b, 0);
console.log(`  total strokes (completed holes): ${total} vs par 30`);
console.log('=== CONSOLE ERRORS: ' + (errors.length ? errors.join(' | ') : '(none)') + ' ===');
