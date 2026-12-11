// input.js — swipe capture with live drag preview; also injectSwipe() for headless tests.
export class SwipeInput {
  constructor(el, onSwipe, onDrag, onDragEnd) {
    this.el = el; this.onSwipe = onSwipe; this.onDrag = onDrag; this.onDragEnd = onDragEnd;
    this.active = false; this.pts = [];
    el.addEventListener('pointerdown', e => this._down(e));
    el.addEventListener('pointermove', e => this._move(e));
    el.addEventListener('pointerup', e => this._up(e));
    el.addEventListener('pointercancel', () => { this.active = false; this.onDragEnd && this.onDragEnd(); });
  }
  _pos(e) { const r = this.el.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top, t: performance.now() }; }
  _down(e) { this.active = true; this.pts = [this._pos(e)]; this.el.setPointerCapture?.(e.pointerId); }
  _move(e) {
    if (!this.active) return; const p = this._pos(e); this.pts.push(p);
    if (this.onDrag) { const a = this.pts[0]; this.onDrag({ dx: p.x - a.x, dy: p.y - a.y, dist: Math.hypot(p.x - a.x, p.y - a.y) }); }
  }
  _up(e) { if (!this.active) return; this.active = false; this.pts.push(this._pos(e)); this.onDragEnd && this.onDragEnd(); this._emit(); }
  _emit() {
    const pts = this.pts; if (pts.length < 2) return;
    const a = pts[0], b = pts[pts.length - 1];
    const dx = b.x - a.x, dy = b.y - a.y, dist = Math.hypot(dx, dy), dt = Math.max(1, b.t - a.t);
    let curve = 0;
    if (pts.length > 2) { const m = pts[Math.floor(pts.length / 2)]; const len = Math.max(1, dist);
      curve = ((m.x - a.x) * (-dy / len) + (m.y - a.y) * (dx / len)) / len; }
    this.onSwipe({ dx, dy, dist, dt, speed: dist / dt, curve, start: a, end: b });
  }
  injectSwipe({ dx, dy, durationMs = 180, curve = 0 }) {
    const dist = Math.hypot(dx, dy);
    this.onSwipe({ dx, dy, dist, dt: durationMs, speed: dist / durationMs, curve, start: { x: 0, y: 0 }, end: { x: dx, y: dy } });
  }
}
