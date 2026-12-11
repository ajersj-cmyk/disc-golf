// basket.js — draws the photoreal basket (yellow drum + oval chain cone + wire cage + pole).
// Matches the reference photos in shape/density. NO brand text. Pure Canvas drawing.
import { BASKET } from './physics.js?v=3';

const R = BASKET.catchRadius;           // ~0.33 m visual radius
const FLATTEN = 0.26;                    // ellipse squash for near-horizontal camera

function ellipse(ctx, cx, cy, rx, ry, fill, stroke, lw) {
  ctx.beginPath();
  ctx.ellipse(cx, cy, Math.max(rx, 0.2), Math.max(ry, 0.2), 0, 0, Math.PI * 2);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw || 1; ctx.stroke(); }
}

// Draw at basket ground position (bx,by). `detail` scales chain density.
export function drawBasket(ctx, cam, bx, by, detail = 1) {
  const B = BASKET;
  const pTop = cam.project(bx, by, B.bandTop);
  if (!pTop.visible) return;
  const s = pTop.scale;                  // px per meter at basket depth
  const rx = s * R;                       // horizontal pixel radius
  const ry = rx * FLATTEN;
  const cx = pTop.sx;
  const yAt = (z) => cam.project(bx, by, z).sy;

  const yGround = yAt(0.0);
  const yBandTop = yAt(B.bandTop);
  const yBandBot = yAt(B.bandBottom);
  const yChainTop = yAt(B.chainTop);
  const yGather = yAt(B.chainBottom);     // chains gather toward here
  const yCageTop = yAt(B.cageTop);
  const yCageBot = yAt(0.40);

  ctx.save();
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';

  // ---- center pole (galvanized) ----
  const poleW = Math.max(2, s * 0.045);
  const poleGrad = ctx.createLinearGradient(cx - poleW, 0, cx + poleW, 0);
  poleGrad.addColorStop(0, '#6b6f73'); poleGrad.addColorStop(0.5, '#cfd3d6'); poleGrad.addColorStop(1, '#6b6f73');
  ctx.fillStyle = poleGrad;
  ctx.fillRect(cx - poleW / 2, yBandBot, poleW, yGround - yBandBot);

  // ---- wire cage: back hoop, vertical bars, front hoop ----
  const barColor = '#9aa0a4', barDark = '#6d7276';
  // back rim (cage top) ellipse
  ellipse(ctx, cx, yCageTop, rx, ry, null, barDark, Math.max(1, s * 0.016));
  // vertical bars around the cage
  const bars = Math.round(16 * detail);
  for (let i = 0; i < bars; i++) {
    const a = (i / bars) * Math.PI * 2;
    const ox = Math.cos(a) * rx;
    const depth = Math.sin(a);                 // -1 back .. +1 front
    const topY = yCageTop + ry * Math.sin(a);
    const botY = yCageBot + ry * 0.6 * Math.sin(a);
    ctx.strokeStyle = depth > 0 ? barColor : barDark;
    ctx.lineWidth = Math.max(1, s * 0.012);
    ctx.beginPath(); ctx.moveTo(cx + ox, topY); ctx.lineTo(cx + ox * 0.82, botY); ctx.stroke();
  }
  // horizontal hoops
  for (const [z, k] of [[B.cageTop, 1], [0.63, 0.92], [0.45, 0.8]]) {
    const yy = yAt(z);
    ellipse(ctx, cx, yy, rx * k, ry * k, null, barColor, Math.max(1, s * 0.013));
  }
  // bottom tray cap
  ellipse(ctx, cx, yCageBot, rx * 0.8, ry * 0.8, '#b9bec1', barDark, Math.max(1, s * 0.012));

  // ---- chain cone: dense oval links from band rim to gather point ----
  const rings = [{ r: 1.0, n: Math.round(18 * detail) }, { r: 0.62, n: Math.round(12 * detail) }];
  const gatherX = cx, gatherY = yGather;
  for (const ring of rings) {
    for (let i = 0; i < ring.n; i++) {
      const a = (i / ring.n) * Math.PI * 2 + ring.r * 0.3;
      const rimX = cx + Math.cos(a) * rx * ring.r;
      const rimY = yChainTop + ry * Math.sin(a) * ring.r;
      drawChain(ctx, rimX, rimY, gatherX + Math.cos(a) * rx * 0.08, gatherY, s, Math.sin(a) > -0.2);
    }
  }

  // ---- yellow drum band (solid, on top; spit zone). NO text/logo. ----
  const bandH = yBandBot - yBandTop;
  const bg = ctx.createLinearGradient(0, yBandTop, 0, yBandBot);
  bg.addColorStop(0, '#ffd21a'); bg.addColorStop(0.5, '#f5b400'); bg.addColorStop(1, '#d99200');
  // cylinder body
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.ellipse(cx, yBandTop, rx, ry, 0, Math.PI, Math.PI * 2);
  ctx.lineTo(cx + rx, yBandBot);
  ctx.ellipse(cx, yBandBot, rx, ry, 0, 0, Math.PI);
  ctx.lineTo(cx - rx, yBandTop);
  ctx.closePath(); ctx.fill();
  // top lid ellipse
  ellipse(ctx, cx, yBandTop, rx, ry, '#ffdd3c', '#caa000', Math.max(1, s * 0.01));
  // bottom edge shade
  ctx.strokeStyle = '#b97e00'; ctx.lineWidth = Math.max(1, s * 0.012);
  ctx.beginPath(); ctx.ellipse(cx, yBandBot, rx, ry, 0, 0, Math.PI); ctx.stroke();

  ctx.restore();
}

// one hanging chain: a line of small oval links from (x0,y0) to (x1,y1)
function drawChain(ctx, x0, y0, x1, y1, s, front) {
  const links = 7;
  const lw = Math.max(0.8, s * 0.010);
  ctx.strokeStyle = front ? '#d9dde0' : '#8d9296';
  ctx.lineWidth = lw;
  const linkR = Math.max(1.2, s * 0.018);
  for (let i = 0; i <= links; i++) {
    const t = i / links;
    const x = x0 + (x1 - x0) * t;
    const y = y0 + (y1 - y0) * t;
    const horiz = i % 2 === 0;
    ctx.beginPath();
    if (horiz) ctx.ellipse(x, y, linkR, linkR * 0.55, 0, 0, Math.PI * 2);
    else ctx.ellipse(x, y, linkR * 0.55, linkR, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
}
