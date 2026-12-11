// camera.js — simple pinhole projection (pure math). +x downrange, +y right, +z up.
export class Camera {
  constructor(w, h) { this.resize(w, h); this.set({ pos: [-8, 0, 2.2], focal: null, horizon: 0.40 }); }
  resize(w, h) { this.w = w; this.h = h; }
  set({ pos, focal, horizon }) {
    if (pos) this.pos = pos;
    if (horizon != null) this.horizon = horizon;
    this.focal = focal != null ? focal : this.w * 0.90;
  }
  // world [x,y,z] -> { sx, sy, scale, visible }  (scale = px per meter at that depth)
  project(x, y, z) {
    const dx = x - this.pos[0];
    const dy = y - this.pos[1];
    const dz = z - this.pos[2];
    if (dx <= 0.05) return { sx: 0, sy: 0, scale: 0, visible: false };
    const f = this.focal;
    const sx = this.w / 2 + (f * dy) / dx;
    const sy = this.h * this.horizon - (f * dz) / dx;
    return { sx, sy, scale: f / dx, visible: true };
  }
}
