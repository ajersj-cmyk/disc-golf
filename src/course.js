// course.js — full 9-hole data (pure). World coords: tee at (0,0), +x downrange, +y right (meters).
// basket.x is derived so straight-line tee->basket distance == hole.m.
// hazards: world-space boxes {type:'water'|'flowers', x0,x1,y0,y1}; landing inside = stroke+drop.
// corridorHalf: |y| beyond this hits trees and the disc stops (no penalty).

function mk(n, id, name, ft, m, par, by, corridorHalf, hazards, bg, tint, notes) {
  const bx = Math.round(Math.sqrt(Math.max(0, m * m - by * by)) * 10) / 10;
  return { n, id, name, ft, m, par, bg, tint, notes,
    tee: { x: 0, y: 0 }, basket: { x: bx, y: by }, corridorHalf, hazards,
    // where the basket stands IN THE PAINTING (fractions of the hole image), as seen from the tee.
    // The fairway view zooms the painting about this point, so the basket is pinned to the painted grass.
    anchor: ANCHOR[n] || [0.5 + 0.6 * by / m, 0.645] };
}
// per-painting overrides where the default spot would land on water or off the fairway
const ANCHOR = { 3: [0.42, 0.648], 4: [0.55, 0.645], 5: [0.5, 0.70], 8: [0.42, 0.648] };

export const COURSE = {
  id: 'pines', name: 'The Pines', par: 30,
  blurb: 'Nine holes through watercolor pines, dogwood and azalea. Augusta-feeling, original.',
  holes: [
    mk(1, 'allee', 'The Allee', 270, 82, 3, -6, 10, [], 'hole1.jpg', null,
       'Pine corridor. Basket finishes left. Clean backhand Ridge.'),
    mk(2, 'dogwood', 'Dogwood Shelf', 226, 69, 3, -6, 10,
       [{ type: 'flowers', x0: 66, x1: 200, y0: -30, y1: 30 }], 'hole2.jpg', { h: 20, s: 6, l: 4 },
       'Basket left on a shelf. Quill hyzer. Long is flowers.'),
    mk(3, 'creek', 'The Creek', 180, 55, 3, 0, 10,
       [{ type: 'water', x0: 8, x1: 20, y0: -30, y1: 30 }], 'hole3.jpg', { h: -6, s: 2, l: 2 },
       'Water short. Bell or lay up.'),
    mk(4, 'pinkbend', 'Pink Bend', 384, 117, 4, 6, 12,
       [{ type: 'water', x0: 45, x1: 200, y0: 8, y1: 60 }], 'hole4.jpg', { h: 12, s: 8, l: 3 },
       'Fairway goes right, creek outside. Flick Ridge or turn Quill.'),
    mk(5, 'longneedle', 'Long Needle', 315, 96, 3, 0, 6, [], 'hole5.jpg', { h: -10, s: -4, l: -6 },
       'Tight tunnel. Keep it straight.'),
    mk(6, 'azalea', 'Azalea Pocket', 141, 43, 3, 0, 7,
       [{ type: 'flowers', x0: 10, x1: 200, y0: 5, y1: 40 }, { type: 'flowers', x0: 10, x1: 200, y0: -40, y1: -5 }],
       'hole6.jpg', { h: 6, s: 10, l: 5 }, 'Soft flick with Bell.'),
    mk(7, 'sweep', 'The Sweep', 476, 145, 4, -8, 12, [], 'hole7.jpg', { h: 16, s: 6, l: 2 },
       'Bends left. A big drive, then an approach.'),
    mk(8, 'bridge', 'The Bridge', 246, 75, 3, -4, 11,
       [{ type: 'water', x0: 10, x1: 200, y0: 5, y1: 60 }], 'hole8.jpg', { h: -8, s: 0, l: 0 },
       'Creek along the whole right side. RHBH fades left, not into the creek.'),
    mk(9, 'floweringpine', 'Flowering Pine', 420, 128, 4, 0, 12,
       [{ type: 'flowers', x0: 126, x1: 220, y0: -40, y1: 40 }], 'hole9.jpg', { h: 24, s: 10, l: 6 },
       'Wide tee, small green. Long is a flower bed.'),
  ],
};

export function holeByIndex(i) { return COURSE.holes[i]; }

// classify a landing point; returns 'water' | 'flowers' | null
export function hazardAt(x, y, hole) {
  for (const h of hole.hazards) {
    if (x >= h.x0 && x <= h.x1 && y >= h.y0 && y <= h.y1) return h.type;
  }
  return null;
}

// penalty drop: pull back toward the tee to a safe fairway lie, keep it fair
export function dropLie(entry, hole) {
  const backX = Math.max(0, entry.x - 6);
  return { x: backX, y: 0 };
}
