// render.js — asset-based watercolor compositor (Canvas2D, GPU-light).
// Background + tint + cold-press paper grain are baked once per hole into offscreen buffers;
// the basket sprite and the live physics-driven disc are drawn crisp on top each frame.
import { BASKET } from './physics.js?v=3';

function cover(ctx, img, W, H) {
  const ir = img.width / img.height, cr = W / H;
  let dw, dh; if (ir > cr) { dh = H; dw = H * ir; } else { dw = W; dh = W / ir; }
  ctx.drawImage(img, (W - dw) / 2, (H - dh) / 2, dw, dh);
}

export class World {
  constructor(cam, images) { this.cam = cam; this.img = images; this.sharp = null; this.blur = null; this.hole = null; }

  build(hole) {
    const cam = this.cam, W = cam.w, H = cam.h, IMG = this.img;
    const bg = IMG['hole' + hole.n] || IMG.hole1;
    // 1) the painting at native resolution with tint + paper grain baked in. The fairway view draws a
    //    zoomed window of this one image per frame (single drawImage, no per-frame compositing).
    const iw = bg ? bg.width : 720, ih = bg ? bg.height : 1280;
    const pb = document.createElement('canvas'); pb.width = iw; pb.height = ih;
    const pc = pb.getContext('2d');
    if (bg) pc.drawImage(bg, 0, 0); else { pc.fillStyle = '#dfe7cf'; pc.fillRect(0, 0, iw, ih); }
    if (hole.tint) {
      pc.save(); pc.globalCompositeOperation = 'soft-light';
      const warm = (hole.tint.l || 0) >= 0;
      pc.fillStyle = warm ? 'rgba(255,224,170,0.16)' : 'rgba(165,190,235,0.16)';
      pc.fillRect(0, 0, iw, ih); pc.restore();
    }
    if (IMG.paper) { pc.save(); pc.globalCompositeOperation = 'multiply'; pc.globalAlpha = 0.5;
      for (let y = 0; y < ih; y += 256) for (let x = 0; x < iw; x += 256) pc.drawImage(IMG.paper, x, y, 256, 256);
      pc.restore(); }
    this.paint = pb;
    // 2) tee framing for THIS screen: cover-fit, then slide the crop vertically so the basket's painted spot
    //    is on screen at every aspect (a landscape phone/TV only shows a horizontal band of the portrait art).
    const [au, av] = hole.anchor || [0.5, 0.645];
    const k = Math.max(W / iw, H / ih), dw = iw * k, dh = ih * k;
    const ox = (W - dw) / 2;
    const oy = Math.max(H - dh, Math.min(0, H * 0.6 - av * dh));
    this.base = { k, dw, dh, ox, oy, ax: ox + au * dw, ay: oy + av * dh, au, av };
    // 3) screen-size tee view (used as the putt backdrop) + pre-blurred copy for the rack-focus
    const buf = document.createElement('canvas'); buf.width = W; buf.height = H;
    buf.getContext('2d').drawImage(pb, ox, oy, dw, dh);
    this.sharp = buf;
    const bb = document.createElement('canvas'); bb.width = W; bb.height = H;
    const bc = bb.getContext('2d');
    try { bc.filter = 'blur(7px)'; bc.drawImage(buf, 0, 0); bc.filter = 'none'; }
    catch { bc.drawImage(buf, 0, 0); }
    bc.fillStyle = 'rgba(40,46,60,0.14)'; bc.fillRect(0, 0, W, H);
    this.blur = bb; this.hole = hole;
  }

  // ---- the painting is the source of truth ----
  // Viewpoint (vx, vy) in world metres (camera sits there, eye height cam.pos[2], looking downrange).
  // Zoom the painting about the basket's painted spot by s ~ (tee distance / current distance), size the
  // basket by the same s, then fit a pinhole camera that puts the basket exactly on that spot so the
  // live disc is drawn in the same frame. The basket can't slide off the painted grass by construction.
  view(vx, vy) {
    const cam = this.cam, W = cam.w, H = cam.h, B = this.base, b = this.hole.basket, Z = cam.pos[2] || 2.2;
    const NEAR = 8;                                   // the lie sits NEAR m in front of the camera
    // From the tee the camera looks straight downrange and sees the basket at angle th0 (= its painted spot).
    // From any other spot you face the basket the same way: yaw keeps the basket at that same bearing.
    const th0 = Math.atan2(b.y, b.x + NEAR);
    let dist = Math.hypot(b.x - vx, b.y - vy);
    if (dist < 18) { const k = 18 / Math.max(0.01, dist); vx = b.x - (b.x - vx) * k; vy = b.y - (b.y - vy) * k; dist = 18; }
    const yaw = Math.atan2(b.y - vy, b.x - vx) - th0;
    const dv = dist * Math.cos(th0);                  // basket depth along the view axis
    const dTee = b.x + NEAR;                          // tee viewpoint -> basket depth
    const raw = Math.max(1, dTee / dv), SMAX = 3.6;
    const s = 1 + (SMAX - 1) * (1 - Math.exp(-(raw - 1) / (SMAX - 1)));   // ~linear early, soft-capped
    // basket size: readable at every aspect; tied to the painting scale (geometric mean with screen height)
    const hTee = (0.034 + 1.2 / dTee) * Math.sqrt(B.dh * H);
    const hb = hTee * s;
    // pinhole focal so the lie (NEAR m ahead) lands near the bottom and the basket on its painted spot
    const f = Math.max(H * 0.5, (H * 0.93 - B.ay) / (Z * (1 / NEAR - 1 / dv)));
    // turning to face the basket pans the far painting a little (damped, clamped so it always covers)
    const L0 = B.ax + s * (B.ox - B.ax), R0 = L0 + B.dw * s;
    const pan = Math.max(W - R0, Math.min(-L0, -yaw * f * 0.35));
    const bx = B.ax + pan, by = B.ay;
    cam.set({ pos: [vx, vy, Z], focal: f, yaw, cx: bx - f * Math.tan(th0), hy: by - f * Z / dv });
    return { s, raw, dv, f, pan, hb, bx, by, yaw,
      rect: { x: L0 + pan, y: B.ay + s * (B.oy - B.ay), w: B.dw * s, h: B.dh * s } };
  }

  // ---- fairway / tee view ----
  // vp = viewpoint [x, y] the game wants to look from (eased chase / lie position)
  drawFairway(ctx, disc, opts = {}, vp = null) {
    const cam = this.cam, W = cam.w, H = cam.h, b = this.hole.basket;
    const v = this.view(vp ? vp[0] : cam.pos[0], vp ? vp[1] : cam.pos[1]); this.lastView = v;
    ctx.clearRect(0, 0, W, H);
    ctx.drawImage(this.paint, v.rect.x, v.rect.y, v.rect.w, v.rect.h);
    const beyond = disc && disc.flying && disc.pos[0] > b.x;
    if (beyond) this._discFair(ctx, disc, opts);
    this._basketFair(ctx, v);
    if (!beyond && disc && disc.flying) this._discFair(ctx, disc, opts);
    this._foreground(ctx, opts, Math.max(0, Math.min(1, (v.s - 1) / 1.6)));
  }

  _basketFair(ctx, v) {
    const spr = this.img.full_basket; if (!spr) return;
    const hpx = v.hb, bb = this._sprBox(spr), wpx = hpx * (bb.sw / bb.sh);
    // soft grass-contact shadow, anchored at the painted ground point
    ctx.save(); ctx.globalAlpha = 0.28; ctx.fillStyle = '#2f3a24';
    ctx.beginPath(); ctx.ellipse(v.bx, v.by, wpx * 0.55, Math.max(1.5, wpx * 0.14), 0, 0, 6.3); ctx.fill(); ctx.restore();
    ctx.drawImage(spr, bb.sx, bb.sy, bb.sw, bb.sh, v.bx - wpx / 2, v.by - hpx, wpx, hpx);
    this.basketBox = { x: v.bx - wpx / 2, y: v.by - hpx, w: wpx, h: hpx, baseX: v.bx, baseY: v.by };
  }

  // alpha bounding box of a sprite (cached) — ignores transparent padding
  _sprBox(spr) {
    if (spr._box) return spr._box;
    let box = { sx: 0, sy: 0, sw: spr.width, sh: spr.height };
    try {
      const c = document.createElement('canvas'); c.width = spr.width; c.height = spr.height;
      const x = c.getContext('2d'); x.drawImage(spr, 0, 0);
      const d = x.getImageData(0, 0, c.width, c.height).data;
      let x0 = c.width, y0 = c.height, x1 = 0, y1 = 0;
      for (let yy = 0; yy < c.height; yy += 2) for (let xx = 0; xx < c.width; xx += 2) {
        if (d[(yy * c.width + xx) * 4 + 3] > 24) { if (xx < x0) x0 = xx; if (xx > x1) x1 = xx; if (yy < y0) y0 = yy; if (yy > y1) y1 = yy; }
      }
      if (x1 > x0 && y1 > y0) box = { sx: x0, sy: y0, sw: x1 - x0 + 2, sh: y1 - y0 + 2 };
    } catch { /* keep full-sprite box */ }
    spr._box = box; return box;
  }

  _discFair(ctx, st, opts) {
    const cam = this.cam, p = cam.project(st.pos[0], st.pos[1], st.pos[2]); if (!p.visible) return;
    // paint-stroke trail
    if (!opts.lite && st.trail) this._trail(ctx, st.trail, st.disc, cam);
    const g = cam.project(st.pos[0], st.pos[1], 0);
    if (g.visible) { ctx.save(); ctx.globalAlpha = 0.22; ctx.fillStyle = '#39402a';
      ctx.beginPath(); ctx.ellipse(g.sx, g.sy, Math.max(2, p.scale * 0.12), Math.max(1, p.scale * 0.045), 0, 0, 6.3); ctx.fill(); ctx.restore(); }
    const spr = this.img['disc_' + st.disc.id];
    const sz = Math.max(7, p.scale * st.disc.radius * 2.0);
    this._discSprite(ctx, spr, p.sx, p.sy, sz, st.roll || 0, st.disc, 0.42);
  }

  _trail(ctx, trail, disc, cam) {
    ctx.save();
    for (let i = 0; i < trail.length; i++) {
      const t = trail[i], p = cam.project(t[0], t[1], t[2]); if (!p.visible) continue;
      ctx.globalAlpha = 0.03 + 0.14 * (i / trail.length);
      ctx.fillStyle = disc.color;
      const r = Math.max(1.5, p.scale * disc.radius * 1.1);
      ctx.beginPath(); ctx.ellipse(p.sx, p.sy, r, r * 0.5, 0, 0, 6.3); ctx.fill();
    }
    ctx.restore();
  }

  // squashed disc sprite (edge-on in flight); flatten by how flat it's travelling
  _discSprite(ctx, spr, cx, cy, size, roll, disc, flat) {
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(Math.sin(roll * 0.1) * 0.12);
    const w = size, h = size * flat;
    if (spr && spr.complete && spr.naturalWidth) ctx.drawImage(spr, -w / 2, -h / 2, w, h);
    else { ctx.fillStyle = disc.color; ctx.beginPath(); ctx.ellipse(0, 0, w / 2, h / 2, 0, 0, 6.3); ctx.fill(); }
    ctx.restore();
  }

  _foreground(ctx, opts, prog = 0) {
    const az = this.img.azalea; if (!az) return;
    const W = this.cam.w, H = this.cam.h, s = Math.min(W, H) * 0.42 * (1 + 0.5 * prog);
    const w = s, h = s * (az.height / az.width);
    // azalea corners swell and slide past the edges as you advance downrange (you walk by them)
    const slide = prog * w * 0.55, a = 1 - Math.min(1, prog * 1.15);
    ctx.save(); ctx.globalAlpha = Math.max(0, a);
    if (a > 0.01) {
      ctx.drawImage(az, -w * 0.08 - slide, H - h * 0.92 + prog * h * 0.35, w, h);
      ctx.translate(W, 0); ctx.scale(-1, 1);
      ctx.drawImage(az, -w * 0.08 - slide, H - h * 0.92 + prog * h * 0.35, w, h);
    }
    ctx.restore();
  }

  // ---- Paper Toss putt frame ----
  // putt: { distM }  disc: { flying,pos:[x,_,z],roll,trail,latM }  fx: { type, t }
  // The basket is scaled + placed by distance: a 5-footer is huge and low, a 60-footer is small and far.
  puttGeom(distM, putt) {
    const W = this.cam.w, H = this.cam.h, d = Math.max(1.2, distM);
    const shFrac = Math.max(0.26, Math.min(1.0, 1.45 * Math.pow(d, -0.55)));
    const sh = H * shFrac;
    const spr = this.img.putt_basket;
    const sw = spr ? sh * (spr.width / spr.height) : sh * 0.56;
    const base = H * (0.60 + 0.36 / (1 + (Math.max(d, 1.5) - 1.5) * 0.12));   // pole-base (ground contact) screen Y
    const sy0 = base - 0.95 * sh;
    const bands = this._puttBands(sy0, sh);
    return { W, H, d, sh, sw, sx0: W / 2 - sw / 2, sy0, bands, base, pxPerM: 0.572 * sh, spr, side: putt && putt.side || 1 };
  }
  // world putt coords (x metres toward basket, z height m, latM lateral m) -> screen {x,y,size}
  puttScreen(geom, x, z, latM = 0) {
    const { W, H, d, base, pxPerM, bands } = geom;
    const f = Math.max(0, Math.min(1.04, x / d));
    const ease = Math.pow(Math.min(1, f), 0.85);
    const gy = H * 0.86 + (base - H * 0.86) * ease;                  // ground screen Y at this depth
    const pxStart = Math.min(pxPerM * 3, H * 0.06);              // near the thrower, 1 m of height is only a few px
    const pxm = pxStart + (pxPerM - pxStart) * ease;                 // px per metre at this depth
    const zc = z <= 1.5 ? z : 1.5 + (z - 1.5) * 0.45;                // compress tall lobs so they stay on screen
    let y = gy - zc * pxm;
    if (f > 0.7) { const k = Math.pow((Math.min(1, f) - 0.7) / 0.3, 2); y = y * (1 - k) + this._zToY(z, bands) * k; }
    const side = (geom.side || 1) * W * 0.11 * (1 - ease);          // thrower stands a little off-axis so rising/falling arcs don't overlap
    const sx = W / 2 - side + latM * pxm * Math.min(1, f + 0.02);
    const size = (0.9 * Math.min(W, H) * 0.14) * (1 - ease) + (0.21 * pxPerM * 1.15) * ease;
    return { x: sx, y, size, f };
  }

  drawPutt(ctx, disc, putt, opts = {}) {
    const g = this.puttGeom(putt.distM, putt), { W, H, sh, sw, sx0, sy0, bands, spr } = g;
    ctx.clearRect(0, 0, W, H);
    // rack-focus backdrop (pre-blurred) so the basket pops
    ctx.drawImage(opts.lite ? this.sharp : this.blur, 0, 0);
    // painted ground wash under the pole so the basket sits on the lawn (not floating)
    ctx.save(); ctx.globalAlpha = 0.30; ctx.fillStyle = '#4a5a30';
    ctx.beginPath(); ctx.ellipse(W / 2, g.base, sw * 0.62, Math.max(4, sh * 0.05), 0, 0, 6.3); ctx.fill(); ctx.restore();
    // cream ink bloom behind drum on a chain hit
    if (!opts.lite && disc && disc.flyingDone && (disc.fxType === 'make' || disc.fxType === 'clang' || disc.fxType === 'spit'))
      this._inkBloom(ctx, W / 2, bands.drumTop + sh * 0.06, sw * 0.6, disc.fxT || 0);
    if (spr && spr.complete) ctx.drawImage(spr, sx0, sy0, sw, sh);
    else this._basketFallback(ctx, W / 2, sy0, sw, sh);
    // chain sway ghosts on a hit (fake, no physics)
    if (!opts.lite && disc && disc.flyingDone && (disc.fxType === 'make' || disc.fxType === 'clang' || disc.fxType === 'blow'))
      this._chainSway(ctx, W / 2, bands.chainTop, sw * 0.5, bands.chainBot - bands.chainTop, disc.fxT || 0);
    // aim preview (pencil arc) under the disc
    if (opts.preview) this._puttPreview(ctx, g, opts.preview);
    // disc in flight
    if (disc) this._discPutt(ctx, disc, putt, g, opts);
    // outcome washes
    if (!opts.lite && disc && disc.flyingDone) this._outcomeWash(ctx, disc, W / 2, bands, sw, H);
    this._foreground(ctx, opts);
  }

  // preview: { path:[{x,z}], latM, reveal(0..1 of arc shown), exact(bool) }
  _puttPreview(ctx, g, pv) {
    const pts = pv.path; if (!pts || pts.length < 2) return;
    const n = Math.max(2, Math.floor(pts.length * Math.max(0.15, Math.min(1, pv.reveal))));
    ctx.save(); ctx.setLineDash([6, 6]);
    const trace = () => { ctx.beginPath(); for (let i = 0; i < n; i += 2) { const p = pts[i], q = this.puttScreen(g, p.x, p.z, (pv.latM || 0)); if (i === 0) ctx.moveTo(q.x, q.y); else ctx.lineTo(q.x, q.y); } ctx.stroke(); };
    ctx.strokeStyle = 'rgba(255,250,235,0.75)'; ctx.lineWidth = 5; trace();      // light underlay so the pencil line reads on any art
    ctx.strokeStyle = 'rgba(60,46,34,0.85)'; ctx.lineWidth = 2.2; trace(); ctx.setLineDash([]);
    // fade the tail so a long arc visibly "goes out of focus"
    if (pv.reveal < 1) { const e = pts[n - 1], q = this.puttScreen(g, e.x, e.z, pv.latM || 0);
      ctx.fillStyle = 'rgba(70,55,40,0.35)'; ctx.beginPath(); ctx.arc(q.x, q.y, 5, 0, 6.3); ctx.fill(); }
    // plane marker (where the arc crosses the basket) — only when the whole arc is revealed
    if (pv.reveal >= 1 && pv.cross != null) {
      const q = this.puttScreen(g, g.d, pv.cross, pv.latM || 0);
      ctx.strokeStyle = 'rgba(190,60,90,0.8)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(q.x, q.y, Math.max(5, g.sh * 0.03), 0, 6.3); ctx.stroke();
    }
    ctx.restore();
  }

  _puttBands(sy0, sh) {
    // map sprite fractions (putt_basket.png layout) to screen Y
    return {
      drumTop: sy0 + sh * 0.12, chainTop: sy0 + sh * 0.26,
      chainBot: sy0 + sh * 0.50, cageBot: sy0 + sh * 0.74, poleBase: sy0 + sh * 0.95,
    };
  }
  // physics height z(m) -> screen Y using band anchors (piecewise linear)
  _zToY(z, bands) {
    const pts = [[1.45, bands.drumTop], [1.25, bands.chainTop], [0.85, bands.chainBot], [0.0, bands.poleBase]];
    if (z >= pts[0][0]) return pts[0][1] - (z - 1.45) * (bands.poleBase - bands.drumTop) / 1.45;
    for (let i = 0; i < pts.length - 1; i++) {
      const [z1, y1] = pts[i], [z2, y2] = pts[i + 1];
      if (z <= z1 && z >= z2) { const f = (z - z2) / (z1 - z2); return y2 + (y1 - y2) * f; }
    }
    return bands.poleBase;
  }

  _discPutt(ctx, disc, putt, g, opts) {
    const q = this.puttScreen(g, disc.pos[0], disc.pos[2], (disc.latM || 0));   // idle disc sits at the release point
    const cx = q.x, y = q.y, size = q.size, f = q.f;
    if (!opts.lite && disc.trail) {
      ctx.save();
      for (let i = 0; i < disc.trail.length; i++) {
        const tt = disc.trail[i]; ctx.globalAlpha = 0.04 + 0.16 * (i / disc.trail.length); ctx.fillStyle = DISC_BELL_COLOR;
        const r = size * (0.5 + 0.02 * i);
        ctx.beginPath(); ctx.ellipse(tt.x, tt.y, r, r * 0.6, 0, 0, 6.3); ctx.fill();
      } ctx.restore();
    }
    const spr = this.img.disc_bell;
    const flat = 0.5 + 0.3 * Math.min(1, f);
    this._discSprite(ctx, spr, cx, y, size, disc.roll || 0, { color: DISC_BELL_COLOR, id: 'bell' }, flat);
    disc.screen = { x: cx, y };
  }

  _inkBloom(ctx, cx, cy, r, t) {
    ctx.save(); const a = (1 - t) * 0.5;
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r * (0.6 + t));
    g.addColorStop(0, `rgba(255,250,235,${a})`); g.addColorStop(1, 'rgba(255,250,235,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, r * (0.6 + t), 0, 6.3); ctx.fill(); ctx.restore();
  }
  _chainSway(ctx, cx, top, w, h, t) {
    ctx.save(); ctx.globalAlpha = 0.25 * (1 - t); ctx.strokeStyle = '#9aa0a4'; ctx.lineWidth = 2;
    const n = 7, sway = Math.sin(t * Math.PI * 3) * 6 * (1 - t);
    for (let i = 0; i < n; i++) {
      const x = cx - w / 2 + (i / (n - 1)) * w, off = sway * Math.sin(i * 1.7);
      ctx.beginPath(); ctx.moveTo(x, top); ctx.quadraticCurveTo(x + off, top + h * 0.5, x + off * 0.5, top + h); ctx.stroke();
    } ctx.restore();
  }
  _outcomeWash(ctx, disc, cx, bands, sw, H) {
    const t = disc.fxT || 0;
    if (disc.fxType === 'make') {
      ctx.save(); const r = sw * (0.3 + t * 0.7), a = (1 - t) * 0.6, y = bands.cageBot;
      const g = ctx.createRadialGradient(cx, y, 0, cx, y, r);
      g.addColorStop(0, `rgba(255,225,235,${a})`); g.addColorStop(0.6, `rgba(255,255,255,${a * 0.6})`); g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, y, r, 0, 6.3); ctx.fill(); ctx.restore();
    } else if (disc.fxType && disc.fxType !== 'make') {
      // gentle wash drip
      ctx.save(); ctx.globalAlpha = (1 - t) * 0.35; ctx.strokeStyle = '#9fb0c8'; ctx.lineWidth = 3;
      const x = (disc.screen && disc.screen.x) || cx, y0 = (disc.screen && disc.screen.y) || bands.cageBot;
      ctx.beginPath(); ctx.moveTo(x, y0); ctx.lineTo(x, y0 + 40 * t); ctx.stroke(); ctx.restore();
    }
  }
  _basketFallback(ctx, cx, sy0, sw, sh) {
    ctx.save(); ctx.fillStyle = '#f4b400'; ctx.fillRect(cx - sw / 2, sy0, sw, sh * 0.12);
    ctx.strokeStyle = '#9aa0a4'; ctx.lineWidth = 2;
    for (let i = 0; i < 9; i++) { const x = cx - sw / 2 + (i / 8) * sw; ctx.beginPath(); ctx.moveTo(x, sy0 + sh * 0.12); ctx.lineTo(cx, sy0 + sh * 0.5); ctx.stroke(); }
    ctx.restore();
  }
}

const DISC_BELL_COLOR = '#f4b400';

// kept for compatibility
export function drawFlyingDisc() {}
