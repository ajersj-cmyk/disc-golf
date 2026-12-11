// camera.js — simple pinhole projection (pure math). +x downrange, +y right, +z up.
export class Camera {
  constructor(w, h) { this.resize(w, h); this.set({ pos: [-8, 0, 2.2], focal: null, horizon: 0.40 }); }
  resize(w, h) { this.w = w; this.h = h; }
  // cx / hy (optional, px): principal point override. The fairway view sets these every frame so the
  // projection is locked to the painted backdrop (see World.view in render.js).
  set({ pos, focal, horizon, cx, hy, yaw }) {
    this.yaw = yaw || 0;   // radians, + turns the view toward +y (right)
    if (pos) this.pos = pos;
    if (horizon != null) this.horizon = horizon;
    this.focal = focal != null ? focal : (this.focal || Math.min(this.w, this.h) * 1.2);
    this.cx = cx != null ? cx : null; this.hy = hy != null ? hy : null;
  }
  // world [x,y,z] -> { sx, sy, scale, visible }  (scale = px per meter at that depth)
  project(x, y, z) {
    const ex = x - this.pos[0], ey = y - this.pos[1];
    const c = Math.cos(this.yaw || 0), sn = Math.sin(this.yaw || 0);
    const dx = c * ex + sn * ey, dy = -sn * ex + c * ey;
    const dz = z - this.pos[2];
    if (dx <= 0.05) return { sx: 0, sy: 0, scale: 0, visible: false };
    const f = this.focal;
    const sx = (this.cx != null ? this.cx : this.w / 2) + (f * dy) / dx;
    const sy = (this.hy != null ? this.hy : this.h * this.horizon) - (f * dz) / dx;
    return { sx, sy, scale: f / dx, visible: true };
  }
}
