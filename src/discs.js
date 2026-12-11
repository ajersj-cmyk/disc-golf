// discs.js — Field & Co. disc definitions (pure, no DOM).
// Flight numbers: speed / glide / turn / fade.
// `drag` is a tuned per-disc coefficient (calibrated so full-power RHBH hits target carry).
// `rim`/`depth` describe shape for rendering (Bell is deeper+blunter, NOT smaller).

export const DISCS = {
  ridge: {
    id: 'ridge', name: 'Ridge', type: 'Overstable Fairway Driver',
    speed: 9, glide: 3, turn: 0, fade: 4,
    color: '#ff7a1a', translucent: true,          // translucent orange
    rim: 0.021, depth: 0.014, radius: 0.107,       // thick rim, shallow
    drag: 0.0182,                                  // calibrated -> ~290 ft
    targetFeet: 290, targetRange: [280, 300],
    blurb: 'Will not turn. Dumps hard at the end.'
  },
  quill: {
    id: 'quill', name: 'Quill', type: 'Neutral Midrange',
    speed: 5, glide: 4, turn: -1, fade: 1,
    color: '#1f8fff', translucent: false,          // cerulean
    rim: 0.013, depth: 0.019, radius: 0.109,
    drag: 0.1685,                                  // calibrated -> ~227 ft
    targetFeet: 227, targetRange: [220, 235],
    blurb: 'Slight turn, then gentle fade. Anhyzer stays right.'
  },
  bell: {
    id: 'bell', name: 'Bell', type: 'Overstable Putter',
    speed: 3, glide: 2, turn: 0, fade: 3,
    color: '#f4b400', translucent: false,          // marigold
    rim: 0.012, depth: 0.025, radius: 0.105,       // deeper + blunter (not smaller)
    drag: 0.1761,                                  // calibrated -> ~150 ft
    targetFeet: 150, targetRange: [142, 158],
    blurb: 'Deeper, blunter. Little glide, firm fade. The putter.'
  }
};

export const DISC_ORDER = ['ridge', 'quill', 'bell'];
export const M_TO_FT = 3.28084;
