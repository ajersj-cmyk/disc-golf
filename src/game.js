// game.js — full front end: menu, course/hand select, 9-hole round with scorecard,
// tee-sign intro, shot UI, deterministic Paper-Toss putt, hole/round complete, lite toggle.
import { DISCS, DISC_ORDER, M_TO_FT } from './discs.js?v=3';
import { simulateThrow } from './physics.js?v=3';
import { PuttEngine, simulatePutt, puttWindow, puttBestLoft, PUTT } from './putt.js?v=3';
import { throwSwipeToInputs } from './throwswipe.js?v=3';
import { TRAINER_LESSONS } from './trainer.js?v=3';
import { COURSE, hazardAt, dropLie } from './course.js?v=3';
import { Camera } from './camera.js?v=3';
import { World } from './render.js?v=3';
import { SwipeInput } from './input.js?v=3';

// Screen-height fraction where the PAINTED fairway grass vanishes (the ground plane's horizon).
// The pinhole camera's horizon must match the art, or distant ground objects float up in the trees.
const GROUND_HORIZON = 0.76;
// bump with tools/stamp_build.py (also versions every import + asset URL so phones never mix old/new files)
const BUILD = '3';
const FT = M_TO_FT;
const el = id => document.getElementById(id);
const ASSETS = ['hole1','hole2','hole3','hole4','hole5','hole6','hole7','hole8','hole9',
  'full_basket','putt_basket','disc_ridge','disc_quill','disc_bell','paper','azalea'];
const ASSET_FILE = { paper: 'paper.png', azalea: 'azalea_corner.png',
  full_basket: 'full_basket.png', putt_basket: 'putt_basket.png',
  disc_ridge: 'disc_ridge.png', disc_quill: 'disc_quill.png', disc_bell: 'disc_bell.png' };

const G = {
  screen: 'menu', mode: 'fairway',
  hand: localStorage.getItem('dg_hand') || null,
  lite: localStorage.getItem('dg_lite') === '1',
  throwType: 'backhand', disc: 'ridge',
  holeIndex: 0, hole: COURSE.holes[0],
  lie: { x: 0, y: 0 }, strokes: 0, scores: new Array(9).fill(null),
  discState: { flying: false, pos: [0, 0, 1.2], disc: DISCS.ridge, roll: 0, trail: [] },
  vp: [-8, 0, 2.2], putt: null, anim: null, animating: false, resolved: 0,
  lastFlight: null, lastResult: null,
};

let cam, world, canvas, ctx, input, IMG = {}, DPR = 1;

// ---------- geometry ----------
function distM() { const b = G.hole.basket; return Math.hypot(b.x - G.lie.x, b.y - G.lie.y); }
function distFt() { return distM() * FT; }
function puttRange() { return G.mode === 'putt'; }      // putt view is entered at <=10 m automatically, or by choice out to ~21 m
const PUTT_AUTO_M = 10;

// ---------- camera follow ----------
// Camera sits CAM_BACK m behind a point on the +x axis (the pinhole looks straight downrange), lateral y follows it.
const CAM_BACK = 8, CAM_Z = 2.2, CHASE_BACK = 9.5;
// facing angle at a lie: you turn to face the basket (relative to the tee's straight-downrange view, so the tee is 0)
function faceAngle(lie = G.lie) { const b = G.hole.basket; return Math.atan2(b.y - lie.y, b.x - lie.x) - Math.atan2(b.y, b.x); }
function lieCamPos() { const a = faceAngle(); return [G.lie.x - CAM_BACK * Math.cos(a), G.lie.y - CAM_BACK * Math.sin(a), CAM_Z]; }
function snapCam() { G.vp = lieCamPos(); }
// ease cam.pos toward target; k = stiffness (1/s). frame-rate independent.
// G.vp is the viewpoint the fairway view looks from; World.view() turns it into painting zoom + camera.
function easeCam(t, dt, k) {
  const a = 1 - Math.exp(-k * dt), p = G.vp;
  G.vp = [p[0] + (t[0] - p[0]) * a, p[1] + (t[1] - p[1]) * a, p[2] + (t[2] - p[2]) * a];
}
// after the disc lands: glide the camera to sit behind the new lie, so the next throw is framed from there
function settleCam() {
  if (G.camAnim) cancelAnimationFrame(G.camAnim);
  let last = performance.now();
  const step = () => {
    const now = performance.now(), dt = Math.min(0.05, (now - last) / 1000); last = now;
    const t = lieCamPos();
    easeCam(t, dt, 5);
    const done = Math.abs(G.vp[0] - t[0]) < 0.03 && Math.abs(G.vp[1] - t[1]) < 0.03;
    if (done) { G.vp = t; G.camAnim = null; } else G.camAnim = requestAnimationFrame(step);
    if (G.mode !== 'putt') render();
  };
  G.camAnim = requestAnimationFrame(step);
}

// ---------- canvas ----------
function fit() {
  const wrap = el('stage'); const w = wrap.clientWidth, h = wrap.clientHeight;
  DPR = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = w * DPR; canvas.height = h * DPR; canvas.style.width = w + 'px'; canvas.style.height = h + 'px';
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  cam.resize(w, h); cam.set({ pos: lieCamPos(), horizon: GROUND_HORIZON });
  if (world && G.hole) world.build(G.hole);
  render();
}

// ---------- screens ----------
function showScreen(name) {
  G.screen = name;
  for (const s of ['menu', 'course', 'hand', 'intro', 'hud', 'holecomplete', 'roundcomplete']) {
    const node = el('scr-' + s); if (!node) continue;
    node.classList.toggle('hidden', !(s === name || (name === 'play' && s === 'hud') || (name === 'putt' && s === 'hud')));
  }
}

// ---------- round flow ----------
// ---------- fullscreen (during a round) ----------
function enterFullscreen() {
  const d = document, r = d.documentElement;
  if (d.fullscreenElement || d.webkitFullscreenElement) return;
  const fn = r.requestFullscreen || r.webkitRequestFullscreen;
  try { const p = fn && fn.call(r); if (p && p.catch) p.catch(() => {}); } catch { /* iPhone Safari: no API, CSS fills the viewport */ }
}
function exitFullscreen() {
  const d = document; if (!(d.fullscreenElement || d.webkitFullscreenElement)) return;
  try { const p = (d.exitFullscreen || d.webkitExitFullscreen).call(d); if (p && p.catch) p.catch(() => {}); } catch { /* ignore */ }
}

function startRound() { enterFullscreen(); G.scores = new Array(9).fill(null); G.holeIndex = 0; gotoHole(0, { intro: true }); }
function gotoHole(i, opts = {}) {
  G.holeIndex = i; G.hole = COURSE.holes[i]; G.strokes = 0; G.lie = { x: 0, y: 0 };
  G.disc = 'ridge'; G.lastResult = null; G.putt = null; G.mode = 'fairway';
  G.discState = { flying: false, pos: [0, 0, 1.2], disc: DISCS.ridge, roll: 0, trail: [] };
  if (G.camAnim) { cancelAnimationFrame(G.camAnim); G.camAnim = null; }
  G.vp = lieCamPos(); cam.set({ pos: lieCamPos(), horizon: GROUND_HORIZON });
  world.build(G.hole);
  if (opts.intro) showIntro(); else beginHole();
}
function showIntro() {
  const h = G.hole;
  el('intro-name').textContent = h.name;
  el('intro-meta').textContent = `Hole ${h.n} · Par ${h.par} · ${h.ft} ft`;
  el('intro-notes').textContent = h.notes || '';
  showScreen('intro');
  render();
}
function beginHole() { enterFullscreen(); showScreen('play'); updateHUD(); setBanner(''); render(); }

function holeComplete() {
  G.scores[G.holeIndex] = G.strokes;
  const par = G.hole.par, rel = G.strokes - par;
  const term = G.strokes === 1 ? 'Ace!' : rel <= -2 ? 'Eagle' : rel === -1 ? 'Birdie' : rel === 0 ? 'Par' : rel === 1 ? 'Bogey' : `+${rel}`;
  el('hc-term').textContent = term;
  el('hc-detail').textContent = `${G.hole.name} — holed in ${G.strokes} (Par ${par})`;
  const last = G.holeIndex >= 8;
  el('hc-next').textContent = last ? 'See scorecard' : 'Next hole';
  G.mode = 'fairway'; G.putt = null;
  showScreen('holecomplete'); render();
}
function nextHole() {
  if (G.holeIndex >= 8) return roundComplete();
  gotoHole(G.holeIndex + 1, { intro: true });
}
function roundComplete() {
  let total = 0; const rows = [];
  for (let i = 0; i < 9; i++) { const s = G.scores[i] || 0; total += s;
    rows.push(`<tr><td>${i + 1}. ${COURSE.holes[i].name}</td><td>${COURSE.holes[i].par}</td><td>${G.scores[i] ?? '-'}</td></tr>`); }
  const rel = total - COURSE.par;
  el('rc-total').textContent = `${total} (${rel === 0 ? 'Even' : rel > 0 ? '+' + rel : rel}) · Par ${COURSE.par}`;
  el('rc-table').innerHTML = `<table><tr><th>Hole</th><th>Par</th><th>You</th></tr>${rows.join('')}</table>`;
  showScreen('roundcomplete');
}

// ---------- throw ----------
function doThrow({ power, aimDeg = 0, hyzer = 0, wrongWay = false }) {
  const disc = DISCS[G.disc];
  const flight = simulateThrow({ disc, power, throwType: G.throwType, hand: G.hand, hyzer, aimDeg, wrongWay });
  // the swipe is relative to where you're facing (toward the basket from this lie; 0 on the tee)
  const phi = faceAngle(), c = Math.cos(phi), sn = Math.sin(phi); G.flightPhi = phi;
  const traj = flight.trajectory.map(p => ({ x: G.lie.x + c * p.x - sn * p.y, y: G.lie.y + sn * p.x + c * p.y, z: p.z, t: p.t }));
  let stop = traj.length - 1;
  for (let i = 0; i < traj.length; i++) {
    if (Math.abs(traj[i].y) > G.hole.corridorHalf) { stop = i; break; }
    if (traj[i].x > G.hole.basket.x + 3) { stop = i; break; }
  }
  const hitTree = stop < traj.length - 1;
  const path = traj.slice(0, stop + 1);
  G.strokes++; G.lastFlight = flight;
  animateFlight(path, disc, () => {
    const land = path[path.length - 1];
    let lie = { x: land.x, y: Math.max(-G.hole.corridorHalf, Math.min(G.hole.corridorHalf, land.y)) };
    const haz = hazardAt(lie.x, lie.y, G.hole);
    let msg = `Carry ${Math.round(flight.distFeet)} ft`;
    if (haz) { G.strokes++; lie = dropLie(lie, G.hole); msg += ` — in the ${haz}! +1, drop`; }
    else if (hitTree) msg += ' — into the pines (stopped)';
    G.lie = lie;
    if (G.camAnim) { cancelAnimationFrame(G.camAnim); G.camAnim = null; }
    if (distM() > PUTT_AUTO_M || haz) settleCam(); else snapCam();
    if (distM() <= PUTT_AUTO_M && !haz) { enterPutt(); msg += ` · ${Math.round(distFt())} ft — putt`; }
    else msg += ` · ${Math.round(distFt())} ft to go` + (distM() <= PUTT.maxDistM && !haz ? ' (Putt or throw)' : '');
    G.lastResult = { distFeet: flight.distFeet, hazard: haz, hitTree, remainingFt: Math.round(distFt()) };
    setBanner(msg, haz ? 'miss' : null); updateHUD();
    G.animating = false; G.resolved++; render();
  });
  return flight;
}

function animateFlight(path, disc, done) {
  if (G.anim) cancelAnimationFrame(G.anim);
  G.animating = true;
  G.discState = { flying: true, pos: [path[0].x, path[0].y, path[0].z], disc, roll: 0, trail: [] };
  if (G.camAnim) { cancelAnimationFrame(G.camAnim); G.camAnim = null; }
  const total = path[path.length - 1].t || 0.1, start = performance.now(), speed = 1.7;
  let lastT = start;
  const tick = () => {
    const nowT = performance.now(), dt = Math.min(0.05, (nowT - lastT) / 1000); lastT = nowT;
    const e = (nowT - start) / 1000 * speed;
    // chase cam: ease to ~CHASE_BACK m behind the disc, follow its lateral drift, keep eye height
    const dp = G.discState.pos;
    const ph = G.flightPhi || 0;
    easeCam([dp[0] - CHASE_BACK * Math.cos(ph), dp[1] - CHASE_BACK * Math.sin(ph), CAM_Z], dt, 4.5);
    if (e >= total) { const p = path[path.length - 1]; G.discState.pos = [p.x, p.y, p.z]; render(); G.discState.flying = false; render(); done && done(); return; }
    let i = 1; while (i < path.length && path[i].t < e) i++;
    const a = path[i - 1], b = path[Math.min(i, path.length - 1)], f = b.t === a.t ? 0 : (e - a.t) / (b.t - a.t);
    G.discState.pos = [a.x + (b.x - a.x) * f, a.y + (b.y - a.y) * f, a.z + (b.z - a.z) * f];
    G.discState.roll += 0.6;
    G.discState.trail.push([...G.discState.pos]); if (G.discState.trail.length > 14) G.discState.trail.shift();
    render(); G.anim = requestAnimationFrame(tick);
  };
  G.anim = requestAnimationFrame(tick);
}

// ---------- putt ----------
function enterPutt() {
  G.mode = 'putt'; G.putt = { distM: Math.min(distM(), PUTT.maxDistM), side: G.hand === 'L' ? -1 : 1, preview: null };
  if (G.anim) { cancelAnimationFrame(G.anim); G.anim = null; }
  snapCam();
  G.discState = { flying: false, pos: [0, 0, PUTT.releaseH], disc: DISCS.bell, roll: 0, trail: [], fxType: null, fxT: 0, latM: 0 };   // disc in hand at the lie
  updateHUD();
}
function doPutt({ power, angleDeg, yawDeg = 0 }) {
  const d = G.putt ? G.putt.distM : distM();
  const res = simulatePutt({ distM: d, power, angleDeg, yawDeg });
  G.strokes++;
  animatePutt(res, () => {
    G.lastResult = { putt: res.outcome, distM: d, power, angleDeg, yawDeg };
    G.animating = false; G.resolved++;
    if (res.outcome === 'make') { holeComplete(); return; }
    // where the disc comes to rest, as distance from the basket (always a straight line back to the basket)
    let nd;
    if (res.outcome === 'short') nd = Math.max(1.2, d - res.landX);
    else if (res.outcome === 'clang') nd = 1.4;
    else if (res.outcome === 'spit') nd = 2.0 + 0.04 * d;
    else if (res.outcome === 'side') nd = 1.8 + 0.07 * d;
    else if (res.outcome === 'blow') nd = 2.2 + 0.09 * d;
    else nd = 2.0 + 0.12 * d;                      // over: rolls on past
    nd = Math.min(PUTT.maxDistM, nd);
    const b = G.hole.basket, dir = Math.atan2(b.y - G.lie.y, b.x - G.lie.x);
    G.lie = { x: b.x - Math.cos(dir) * nd, y: b.y - Math.sin(dir) * nd };
    if (distM() <= PUTT.maxDistM) { enterPutt(); } else { G.mode = 'fairway'; G.putt = null; snapCam(); }
    setBanner(puttMsg(res.outcome) + ` · ${Math.round(distFt())} ft left`, 'miss');
    updateHUD(); render();
  });
  return res;
}
function puttMsg(o) { return { make: 'In the chains!', short: 'Short — died in front.', clang: 'Clang! Off the cage.', spit: 'Spit off the yellow band.', over: 'Sailed over the top.', blow: 'Blew through the chains!', side: 'Off line — missed the basket.' }[o] || o; }

function animatePutt(res, done) {
  if (G.anim) cancelAnimationFrame(G.anim);
  G.animating = true;
  const path = res.path, total = path[path.length - 1].t || 0.1, start = performance.now(), speed = 1.4;
  G.discState = { flying: true, flyingDone: false, pos: [0, 0, PUTT.releaseH], roll: 0, trail: [], fxType: res.outcome, fxT: 0, latM: res.lateralM };
  const tick = () => {
    const e = (performance.now() - start) / 1000 * speed;
    if (e >= total) {
      const p = path[path.length - 1]; G.discState.pos = [p.x, 0, p.z]; G.discState.flying = false; G.discState.flyingDone = true;
      // brief fx settle
      const fxStart = performance.now();
      const fxTick = () => { G.discState.fxT = Math.min(1, (performance.now() - fxStart) / 450); render();
        if (G.discState.fxT < 1) requestAnimationFrame(fxTick); else { done && done(); } };
      render(); fxTick(); return;
    }
    let i = 1; while (i < path.length && path[i].t < e) i++;
    const a = path[i - 1], b = path[Math.min(i, path.length - 1)], f = b.t === a.t ? 0 : (e - a.t) / (b.t - a.t);
    G.discState.pos = [a.x + (b.x - a.x) * f, 0, a.z + (b.z - a.z) * f]; G.discState.roll += 0.7;
    if (G.discState.screen) { G.discState.trail.push({ x: G.discState.screen.x, y: G.discState.screen.y }); if (G.discState.trail.length > 12) G.discState.trail.shift(); }
    render(); G.anim = requestAnimationFrame(tick);
  };
  G.anim = requestAnimationFrame(tick);
}

// ---------- render ----------
function render() {
  if (!world || !world.sharp) { ctx.clearRect(0, 0, cam.w, cam.h); return; }
  const opts = { lite: G.lite };
  if (G.mode === 'putt' && G.putt) {
    if (G.drag && !G.animating && G.putt.preview) opts.preview = G.putt.preview;
    world.drawPutt(ctx, G.discState, G.putt, opts);
  }
  else world.drawFairway(ctx, G.discState, opts, G.vp);
  if (G.drag && G.mode !== 'putt' && (G.screen === 'play' || G.screen === 'putt')) drawAim();
}

function drawAim() {
  const d = G.drag; if (!d || d.dist < 12) return;
  ctx.save(); ctx.strokeStyle = 'rgba(70,55,40,0.5)'; ctx.setLineDash([4, 6]); ctx.lineWidth = 2;
  const x0 = cam.w / 2, y0 = cam.h * 0.82, ang = Math.atan2(d.dy, d.dx);
  const len = Math.min(cam.h * 0.4, d.dist);
  ctx.beginPath(); ctx.moveTo(x0, y0);
  ctx.quadraticCurveTo(x0 + Math.cos(ang) * len * 0.5, y0 + Math.sin(ang) * len * 0.5, x0 + Math.cos(ang) * len, y0 + Math.sin(ang) * len);
  ctx.stroke(); ctx.setLineDash([]); ctx.restore();
}

// ---------- UI ----------
function updateHUD() {
  const h = G.hole, putting = puttRange();
  el('hud-hole').textContent = `${h.name} · Par ${h.par}`;
  el('hud-dist').textContent = `${Math.round(distFt())} ft`;
  el('hud-strokes').textContent = `Shot ${G.strokes + 1}`;
  el('hud-hand').textContent = G.hand === 'L' ? 'Lefty' : 'Righty';
  const cur = DISCS[putting ? 'bell' : G.disc];
  el('chip-current').textContent = cur.name; el('disc-chip').style.setProperty('--dc', cur.color);
  el('disc-chip').classList.toggle('locked', putting);
  el('t-backhand').classList.toggle('active', G.throwType === 'backhand');
  el('t-flick').classList.toggle('active', G.throwType === 'flick');
  el('hud-mode').textContent = putting ? `PUTT ${Math.round(distFt())} ft — swipe up: length=power, keep it straight, arc it to loft` : 'Swipe up toward the basket (direction bends the flight)';
  el('btn-putt').classList.toggle('hidden', !(!putting && distM() > PUTT_AUTO_M && distM() <= PUTT.maxDistM && G.screen === 'play'));
  el('btn-throw').classList.toggle('hidden', !(putting && distM() > PUTT_AUTO_M));
  el('hud-score').textContent = scoreSoFar();
}
function scoreSoFar() {
  let played = 0, par = 0, strokes = 0;
  for (let i = 0; i < 9; i++) if (G.scores[i] != null) { played++; par += COURSE.holes[i].par; strokes += G.scores[i]; }
  if (!played) return 'E';
  const rel = strokes - par; return rel === 0 ? 'E' : rel > 0 ? '+' + rel : '' + rel;
}
function setBanner(txt, kind) { const b = el('banner'); b.textContent = txt; b.className = 'banner' + (txt ? ' show' : '') + (kind ? ' ' + kind : ''); }
function openDiscChoices(open) { el('disc-choices').classList.toggle('hidden', !open); }

// ---------- swipe mapping ----------
// ---------- swipe mapping (everything is the swipe — no meters, no dials) ----------
const puttEngine = new PuttEngine({ refLen: 300, refSpeed: 2.4 });
function throwCtx() { return { refLen: cam.h * 0.6, refSpeed: 2.2, canvasH: cam.h }; }

function onSwipe(sw) {
  G.drag = null;
  if (!(G.screen === 'play' || G.screen === 'putt') || G.animating) return;
  if (puttRange()) {
    if (-sw.dy < cam.h * 0.03) return;                       // not an upward putt stroke
    doPutt(puttEngine.inputs(sw));
    return;
  }
  doThrow(throwSwipeToInputs(sw, throwCtx()));
}
// live drag: show the predicted line read straight off the swipe vector (no meter/dial)
function onDrag(d) {
  if (!(G.screen === 'play' || G.screen === 'putt') || G.animating) return;
  G.drag = d;
  if (puttRange() && G.putt) {
    const pv = puttEngine.preview(d, G.putt.distM);
    const dm = G.putt.distM;
    const reveal = Math.max(0.45, Math.min(1, 1.4 - dm * 0.1));   // long putts: only the first part of the arc is shown
    G.putt.preview = { path: pv.path, latM: pv.latM, reveal, cross: pv.crossZ };
  }
  render();
}
function onDragEnd() { G.drag = null; if (G.putt) G.putt.preview = null; render(); }

// ---------- assets ----------
function loadAssets() {
  return Promise.all(ASSETS.map(name => new Promise(res => {
    const im = new Image(); const file = ASSET_FILE[name] || (name + '.jpg');
    im.onload = () => { IMG[name] = im; res(); };
    im.onerror = () => { res(); };
    im.src = 'assets/' + file + '?v=' + BUILD;
  })));
}

// ---------- init ----------
async function init() {
  canvas = el('game'); ctx = canvas.getContext('2d');
  cam = new Camera(10, 10);
  input = new SwipeInput(canvas, onSwipe, onDrag, onDragEnd);
  window.addEventListener('resize', fit);
  document.addEventListener('fullscreenchange', fit); document.addEventListener('webkitfullscreenchange', fit);

  // menu wiring
  el('btn-play').onclick = () => showScreen('course');
  el('course-card').onclick = () => { if (G.hand) startRound(); else showScreen('hand'); };
  el('hand-R').onclick = () => { G.hand = 'R'; localStorage.setItem('dg_hand', 'R'); startRound(); };
  el('hand-L').onclick = () => { G.hand = 'L'; localStorage.setItem('dg_hand', 'L'); startRound(); };
  el('intro-start').onclick = () => beginHole();
  el('disc-chip').onclick = () => { if (!el('disc-chip').classList.contains('locked')) openDiscChoices(el('disc-choices').classList.contains('hidden')); };
  for (const id of DISC_ORDER) el('dc-' + id).onclick = () => { G.disc = id; openDiscChoices(false); updateHUD(); };
  el('t-backhand').onclick = () => { G.throwType = 'backhand'; updateHUD(); };
  el('t-flick').onclick = () => { G.throwType = 'flick'; updateHUD(); };
  el('hc-next').onclick = () => nextHole();
  el('rc-again').onclick = () => startRound();
  el('lite-toggle').onclick = () => { G.lite = !G.lite; localStorage.setItem('dg_lite', G.lite ? '1' : '0'); el('lite-toggle').textContent = 'Effects: ' + (G.lite ? 'Lite' : 'Full'); render(); };
  el('lite-toggle').textContent = 'Effects: ' + (G.lite ? 'Lite' : 'Full');
  el('hud-menu').onclick = () => { exitFullscreen(); showScreen('menu'); };
  el('btn-putt').onclick = () => { if (G.mode === 'fairway' && distM() <= PUTT.maxDistM) { enterPutt(); render(); } };
  el('btn-throw').onclick = () => { G.mode = 'fairway'; G.putt = null; snapCam(); updateHUD(); render(); };

  for (const n of document.querySelectorAll('.build-tag')) n.textContent = 'build ' + BUILD;
  showScreen('menu'); fit();
  await loadAssets();
  world = new World(cam, IMG);
  world.build(G.hole);
  render();

  // ---------- headless test API ----------
  window.DG = {
    state: () => ({ screen: G.screen, mode: G.mode, hand: G.hand, throwType: G.throwType, disc: G.disc,
      hole: G.hole.n, lie: { ...G.lie }, strokes: G.strokes, distFt: Math.round(distFt()), distM: +distM().toFixed(2),
      putt: G.mode === 'putt', animating: G.animating, resolved: G.resolved, lite: G.lite,
      scores: [...G.scores], lastResult: G.lastResult }),
    setHand: h => { G.hand = h; localStorage.setItem('dg_hand', h); },
    setLite: v => { G.lite = !!v; render(); },
    startRound, gotoHole: (i) => gotoHole(i, {}), nextHole,
    startHole: () => { G.scores = new Array(9).fill(null); gotoHole(0, {}); },   // straight into play
    beginHole, showIntro,
    selectDisc: d => { G.disc = d; updateHUD(); },
    setThrow: t => { G.throwType = t; updateHUD(); },
    throwRaw: p => doThrow(p), puttRaw: p => doPutt(p), puttWindow, puttBestLoft, swipe: s => input.injectSwipe(s),
    puttInputs: sw => puttEngine.inputs(sw), throwInputs: sw => throwSwipeToInputs(sw, throwCtx()), trainer: { lessons: TRAINER_LESSONS },
    lastFlight: () => G.lastFlight ? { distFeet: G.lastFlight.distFeet, downrangeM: G.lastFlight.downrangeM, lateralM: G.lastFlight.lateralM } : null,
    throwPure: (o) => { const f = simulateThrow({ disc: DISCS[G.disc], throwType: G.throwType, hand: G.hand, ...o }); G.lastFlight = f; return { distFeet: f.distFeet, lateralM: f.lateralM, downrangeM: f.downrangeM }; },
    puttPure: ({ distM, power, angleDeg, yawDeg }) => simulatePutt({ distM, power, angleDeg, yawDeg }).outcome,
    puttSim: (o) => { const r = simulatePutt(o); return { outcome: r.outcome, crossZ: r.crossZ, speed: r.arrivalSpeed, descentDeg: r.descentDeg, landX: r.landX, lateralM: r.lateralM }; },
    poseFlightFrac: (frac) => { const tr = G.lastFlight ? G.lastFlight.trajectory : null; if (!tr) return false;
      const i = Math.max(0, Math.min(tr.length - 1, Math.floor(frac * (tr.length - 1)))); const p = tr[i];
      G.discState = { flying: true, pos: [G.lie.x + p.x, G.lie.y + p.y, p.z], disc: DISCS[G.disc], roll: 1, trail: [] };
      G.mode = 'fairway'; G.putt = null; render(); return true; },
    enterPutt, enterPuttAt: (d) => { const b = G.hole.basket; G.lie = { x: b.x - d, y: b.y }; enterPutt(); render(); },
    setLie: (x, y) => { G.lie = { x, y }; G.mode = 'fairway'; G.putt = null; snapCam(); updateHUD(); render(); },
    discScreen: () => { const p = G.discState.pos, q = cam.project(p[0], p[1], p[2]); return { x: q.sx, y: q.sy, visible: q.visible, flying: !!G.discState.flying }; },
    finishHole: holeComplete, camPos: () => [...G.vp], build: BUILD,
    view: () => world.lastView ? { s: world.lastView.s, dv: world.lastView.dv, rect: { ...world.lastView.rect }, basket: world.basketBox ? { ...world.basketBox } : null, anchor: [world.base.au, world.base.av] } : null,
  };
  window.DG_READY = true;
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
