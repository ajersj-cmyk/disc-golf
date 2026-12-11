# Field & Co. Disc Golf — Design Bible

Working title: **Pines** (placeholder). An artsy, watercolor disc-golf game.
Eventually sellable; later ported to Android. Gameplay must hook first; art can be rough,
but the throw and the putt must feel real.

---

## 1. Vision / Look
- **Painterly world, photoreal targets.** The world (pines, dogwood, azalea, sky, fairway) is
  loose watercolor with Monet light and a paper-grain sky. The **basket and the discs stay
  solid/photoreal** against that soft world so the player always reads them clearly.
- **Palette:** warm golden backlight, foggy pine depth, dogwood white, azalea pink, paper-cream sky.
- **No trademarks anywhere.** No Firebird, Buzzz, P3, Innova, Discraft, Discmania, Augusta, or any
  branded disc/course. Ignore logos on reference photos. **No brand text on the basket.** The course
  is "Augusta-feeling" but entirely original.
- **GPU-light.** Runs on budget hardware. Canvas2D, no heavy shaders, cap particle counts.

## 2. The Basket (match reference photos in shape & density)
A permanent course target — NOT a portable traveler, NOT scratched, NOT a flat yellow coin.
Top-to-bottom anatomy (this ordering drives the putt collision):
1. **Solid yellow drum / band** at the very top (the rim). Throws that arrive too high hit this and **spit**.
2. **Dense cone of oval chain links** hanging from under the band to a center gather point —
   many overlapping links, cone-shaped. **The chains are the make window.**
3. **Galvanized wire cage** (basket tray) below the chains: horizontal **hoops** + **vertical bars**.
   Throws that arrive too low hit the cage and **stop** (do not pass through).
4. **One center pole** holding it all up from the ground.

Reference photos studied (logos ignored, no brand text drawn):
- Chains close-up: innovadiscs .../Innova_Discatcher-Tour_feature.jpg
- Full basket in pines: cdn.buttercms.com/I4Hx7mUdRY6QrPISZ9Tv
- Fairway lane / Monet light: rokform .../disc-golf-rangefinder-00-featured...jpg

Basket collision band heights (meters, see physics.js BASKET):
- Ground 0.
- Cage (clang/stop):     0.00 – 0.85
- Chains (MAKE window):  0.85 – 1.25
- Yellow band (spit):    1.25 – 1.45
- Above 1.45:            sails over (miss)
- Basket catch radius (x/y): 0.33 m

## 3. The Discs — brand "Field & Co."
Flight numbers are speed / glide / turn / fade.
(turn negative tends RIGHT for RHBH; fade finishes LEFT for RHBH.)

| Disc  | Type               | Numbers    | Color             | Full clean RHBH target |
|-------|--------------------|------------|-------------------|------------------------|
| Ridge | overstable fairway | 9 / 3 / 0 / 4 | translucent orange | ~290 ft |
| Quill | neutral mid        | 5 / 4 / -1 / 1 | cerulean         | 220–235 ft |
| Bell  | overstable putter  | 3 / 2 / 0 / 3 | marigold         | ~150 ft |

Behavior:
- **Ridge** — will not turn; dumps hard at the end. Short throw dumps early (150–200 ft). Hyzer finishes hard left.
- **Quill** — slight turn then gentle fade; anhyzer stays right.
- **Bell** — deeper & blunter (modeled deeper+blunter, **not smaller**); little glide, firm fade.
  This is the forced putter inside putt range.

Rules: drivers outfly mids outfly putters. Arm = strong intermediate (~55 mph / 24.6 m/s release),
NOT a 450-ft pro. Speed-9 only shows its shape when thrown hard.

## 4. Control Model
- **Handedness chosen once** at start (right or left), stored (localStorage). **Lefty mirrors both throws.**
- Every shot is **Backhand** or **Flick** — both selectors visible on every shot.
- **Swipe up toward the basket.** Power comes from swipe **length + speed**.
- **RHBH:** high-speed **turn drifts right**, low-speed **fade finishes left**. The swipe's own curve IS that motion.
- **Flick** is the mirror: fade finishes **right**.
- **Lefty** mirrors both.
- **Hyzer = the natural swipe** (more fade). **Anhyzer = against it.**
- A **wrong-direction swipe still flies**, but **shorter and with early fade**.
- Mirror sign = (hand R:+1 / L:-1) × (backhand:+1 / flick:-1).

## 5. Physics Model (meters; gravity 9.81; display feet; no wind)
3D integration, dt = 0.01 s. Axes: +x downrange, +y right, +z up. Release at 1.2 m.
Per step:
- **Drag:** a_drag = -disc.drag · |v| · v̂  (per-disc drag tuned to hit distance targets).
- **Lift/glide:** a_z += kLift · disc.glide · v_h  (horizontal-speed-driven lift keeps it aloft).
- **Turn/fade (lateral):** speedFactor sf = v_h / armSpeed.
  - highW = clamp((sf-0.55)/0.45, 0,1); aRight = kTurn · (−turn) · highW
  - lowW  = clamp((0.78-sf)/0.78, 0,1); aLeft  = kFade · fade · lowW
  - hyzer bias: aHyzer_left = kHyzer · hyzer
  - a_lat = (aRight − aLeft − kHyzer·hyzer) × mirrorSign
- Wrong-direction swipe: power scaled down + fade boosted (handled in input mapping).
Calibrated constants live in src/physics.js (CONST) and per-disc `drag` in src/discs.js.

## 6. PUTTING — deterministic "Paper Toss" physics (priority)
Inside **10 m (33 ft)** the camera becomes a Paper-Toss frame: basket large, swipe up with the **putter (Bell, forced)**.
Outcome is 100% determined by swipe **angle + arc + power** via projectile math — **never random**.
Same input from the same lie = same result, every time.
- Projectile in the vertical plane: launch speed from power, launch angle from swipe direction, launch height 1.0 m, light drag.
- Classified by the disc's height where its path crosses the basket's downrange x:
  - path never reaches basket x → **miss short**
  - h in cage band (0–0.85) → **clang** (cage stops it)
  - h in chain band (0.85–1.25) → **MAKE**
  - h in yellow band (1.25–1.45) → **spit** (off the yellow band)
  - h > 1.45 → **sails over** (miss)
- There is a makeable window that rewards the right arc; both power and angle change the result.
See PUTT-MATRIX.md for the reproducible (distance × angle × power → outcome) table.

## 7. Disc Selection UX
- One **chip** shows the disc in hand. **Tap** to open all three.
- Choose one; the others **collapse away**.
- **Backhand** and **Flick** selectors always visible.
- Inside putt range, the **putter is forced** (chip locked to Bell).

## 8. Course — 9 holes, Par 30, "Augusta-feeling" but original
Water & flowers = **penalty lie (stroke + drop)**, not a lost disc. **Trees stop the disc.**
Only **The Allee** is live in this build; the rest are data for later.

| # | Hole           | Dist (ft/m) | Par | Notes |
|---|----------------|-------------|-----|-------|
| 1 | The Allee      | 270 / 82    | 3   | pine corridor, basket finishes left; clean backhand Ridge |
| 2 | Dogwood Shelf  | 226 / 69    | 3   | basket left on a shelf; Quill hyzer; long is flowers |
| 3 | The Creek      | 180 / 55    | 3   | water short; Bell or lay up |
| 4 | Pink Bend      | 384 / 117   | 4   | fairway goes right, creek outside; flick Ridge or turn Quill |
| 5 | Long Needle    | 315 / 96    | 3   | tight tunnel |
| 6 | Azalea Pocket  | 141 / 43    | 3   | soft flick with Bell |
| 7 | The Sweep      | 476 / 145   | 4   | bends left |
| 8 | The Bridge     | 246 / 75    | 3   | creek whole right side; RHBH fades left, not into creek |
| 9 | Flowering Pine | 420 / 128   | 4   | wide tee, small green; long is a flower bed |

## 9. Architecture (clean & modular for Android port)
Plain HTML/CSS/JS, Canvas2D, ES modules. Pure (Node-testable) modules have no DOM.
- `src/discs.js`   — disc definitions + per-disc drag (pure)
- `src/physics.js` — flight integrator + putt projectile + basket bands (pure)
- `src/course.js`  — course/hole data (pure)
- `src/basket.js`  — basket drawing (Canvas) + chain/cage/band geometry for render
- `src/render.js`  — watercolor world + disc rendering (Canvas)
- `src/input.js`   — swipe capture → {power, angle, curve}
- `src/game.js`    — state machine, UI, ties it together
- `index.html`, `css/style.css`
- `tools/` — Node calibration + headless test harnesses (not shipped)

---

## 10. Calibration (final, measured this build)
Flight constants (src/physics.js CONST): g 9.81 · dt 0.01 · armSpeed 24.6 m/s · releaseHeight 1.2 m ·
launchAngle 18° · kLift 0.085 · kTurn 0.95 · kFade 1.70 · kHyzer 1.35.
Per-disc drag (src/discs.js): Ridge 0.0182 · Quill 0.1685 · Bell 0.1761.
Lateral weights: highW = clamp((sf-0.72)/0.28) · lowW = clamp(1.05-sf), sf = v_h/armSpeed.

Measured full clean RHBH (headless): **Ridge 290 ft (lat -6.2 m), Quill 227 ft (-1.7 m), Bell 150 ft (-2.9 m)** — all on target.
Shapes verified: Ridge hyzer -16 m (hard left), Quill anhyzer +7 m (stays right), flick mirrors (+6.2 m),
lefty mirrors both (LHBH +6.2, LH-flick -6.2), wrong-way swipe shorter + early fade.
Power curve (Ridge): p0.6≈77 ft · 0.8≈157 ft · 0.9≈216 ft · 1.0≈290 ft (useful band is upper power; short/approach uses Quill/Bell).

Putt (deterministic, vMin 4.0 / vMax 15.0 m/s, drag 0.055, launch height 1.0 m):
make exists at every 2–10 m at a natural ~40° arc with power scaling 2 m≈0.04 → 10 m≈0.56.
Swipe→putt mapping (game.js): power from swipe length×speed; launch angle = clamp(22 + screenSteepness·0.20, 22..54),
so a natural straight-up swipe ≈40°. Verified via swipe injection: makeable swipe length rises monotonically
2 m (20–44 px) → 10 m (204–256 px); make window narrows 2 m (31) → 10 m (9 inputs) so longer putts are harder.
Full matrix in PUTT-MATRIX.md.

Hole layout (The Allee): basket at (82 m downrange, −6 m left), pine corridor half-width 10 m (trees beyond stop the disc).
A full clean backhand Ridge fades left and finishes ~2 m from the basket — the intended line (tap-in birdie look).

## 11. How to run
- `cd /workspace/discgolf && python3 -m http.server 8099` then open http://localhost:8099/
- Headless tests (needs the server up): `node tools/test.mjs` (distances, matrix, lefty, screenshots),
  `node tools/round.mjs` (full swipe-only hole-out), `node tools/puttmap.mjs` (putt mapping coverage, pure/fast).
- Node-only calibration tools: `tools/tunebake.mjs`, `tools/shapes.mjs`, `tools/genmatrix.mjs`.

## 12. Current build state (what's solid / what's rough / next)
Solid: physics + distances on target; deterministic Paper-Toss putt; photoreal basket (matches refs) in the putt frame;
hand-chosen-once + lefty mirroring; disc chip collapse + forced putter inside 10 m; one fully playable hole; no console errors.
Rough / stubbed: world art is intentionally loose watercolor (canvas blobs), not the final painterly target;
the distant tee basket is represented by a red aim marker (real basket is tiny at 82 m) rather than a big 3D model;
only The Allee is live (other 8 holes are data only); no scorecard across holes, no sound (by design), no settings/lite-effects toggle yet.
Next iteration: (1) richer watercolor passes + a proper distant-basket silhouette; (2) in-flight power/aim meter UI during the swipe;
(3) build hole 2 from the course table to exercise water/flowers penalty + shelf layouts; (4) a lite-effects mode for the onn boxes.

---

## Build state — Phase 2 complete (full 9-hole, art-based)
- **Renderer rebuilt** from painted art assets (watercolor backgrounds + crisp painted basket/disc sprites), composited in Canvas2D. Shared cold-press paper-grain multiply overlay, per-hole tint washes, rack-focus blur buffer for putt view, azalea foreground framing. GPU-light; `lite` toggle skips trails/blur/effects.
- **All 9 holes built** (The Allee, Dogwood Shelf, The Creek, Pink Bend, Long Needle, Azalea Pocket, The Sweep, The Bridge, Flowering Pine; par 30) with per-hole painted background (hole1..hole9.jpg), tee/basket/hazard layout, water + flowers as penalty lies (+1 & drop), trees that stop the disc.
- **Full front end**: menu → course select → hand choice (lefty mirror) → per-hole wooden tee-sign intro → play (backhand/flick toggle, disc chip, aim + power wash bar) → Paper Toss putt view → hole-complete (Ace/Birdie/etc.) → round-complete scorecard vs par 30.
- **Physics preserved** from Phase 1 (unchanged): distances Ridge 290 / Quill 227 / Bell 150 ft, lefty mirror, deterministic putt matrix all pass.
- **Verified headless** (Playwright): no console errors; all 9 holes played start→finish; perfect-aim robot shot 21 (−9), confirming par is reachable and a clean round is achievable while swipe imprecision pushes a human toward par. Screenshots: `screenshots/hole{1..9}_tee.png`, `hole{1..9}_putt.png`, `ui_*.png`.
- Test tools: `tools/test.mjs` (physics + distances + putt matrix + core shots), `tools/round9.mjs` (full 9-hole auto-playthrough), `tools/uishots.mjs` (front-end flow).

---

## Putt model v2 (distance-driven difficulty) — supersedes the Phase 1 putt section
Research calibration: UDisc/PDGA stats — Circle 1 (≤10 m / 33 ft) pros ≈ 88% overall, ~100% inside 3.3 m, C1X (3.3–10 m) 88–94% for the best; Circle 2 (10–20 m / 33–66 ft) field ≈ 19%, best pros 33–40%. Paper Toss: one swipe = line + power; difficulty comes from a farther/smaller target; softer higher lobs are more forgiving of flat blasts.
- Putt range 1–21 m (~3–66 ft). ≤10 m auto-enters the putt view; 10–21 m offers "Putt from here" (and "Throw instead" in putt view).
- Controls: **loft dial** (8–50°, left), **swipe length (upward pull) = power**, **swipe sideways drift = line (yaw ×0.25)**. Deterministic.
- Power meter is exponential in release speed (v0 = 3·(28/3)^power m/s) so the make window in power shrinks ~1/distance: ~19% wide at 5 ft → 1.3% at 66 ft at 20° loft.
- Outcomes: make (chains 0.85–1.25 m, |lateral| ≤ 0.33 m, arrival speed ≤ 9+0.45·descent°), blow-through (chain band but too fast/flat), clang (cage), spit (yellow band), over, side (off line), short. Misses leave a lie (short = where it died; clang ≈ 4.6 ft; blow/over roll past).
- View: basket scaled/placed by distance (huge at 5 ft, small/far at 50 ft), off-axis thrower so arcs read, pencil aim arc whose revealed fraction fades with distance (full ≤4 m, 45% ≥9.5 m), crossing marker only when fully revealed.
- Tools: `tools/puttmatrix.mjs` (writes PUTT-MATRIX.md), `tools/puttrange.mjs` (swipe-driven 3–66 ft), `tools/puttshots.mjs` (pointer-driven screenshots).

---

## Pure-swipe control (supersedes power-meter / loft-dial UI) — the swipe is the whole input
No meters, no sliders, no dials anywhere (removed from HTML/CSS). Deterministic: the same swipe path + distance always reproduces the same throw and the same putt.

**Throws** (`src/throwswipe.js` → `throwSwipeToInputs(swipe, {refLen,refSpeed,canvasH})`):
- POWER = swipe length × flick speed. A full fast straight swipe = power 1.0 (keeps Ridge/Quill/Bell at 290/227/150 ft).
- RELEASE HEADING = swipe angle from vertical × 1.15 (clamped ±85°), *not* a tidy window — a hard left-to-right swipe launches ~71° off-line and flies wild.
- DISC ANGLE (hyzer/anhyzer, turn-and-burn) = sideways component (−horiz×1.8) + path arc (curve×3).
- Backhand/flick stay as the two selectable styles (flick mirrors; lefty mirrors). The live dashed aim arc is drawn from the swipe vector.

**Putts** (`src/putt.js` — self-contained reusable PUTT ENGINE; drop-in for the future mini-putt mode):
- `PuttEngine`/`puttSwipeToInputs(swipe,{refLen,refSpeed})` + re-exported `simulatePutt`/`puttWindow`/`puttBestLoft`/`PUTT`.
- POWER = upward length × flick speed. LINE/yaw = sideways component (tight, ±14°, "keep it straight"). LOFT = swipe arc (curve): straight flick = flat money putt (base 16°), arc it up to lob (curve 0.3 → ~34°).
- Distance difficulty preserved: swipe-length make window shrinks 78 px (5 ft) → 4 px (66 ft). Outcomes unchanged (make/short/clang/spit/over/blow-through/off-line). Basket is distance-scaled in the view; arc preview reveal fades with distance.

**Future hooks (stubbed, not wired):** `src/trainer.js` (`TRAINER_LESSONS`, exposed at `window.DG.trainer`) for a swipe tutorial; the putt engine is self-contained for a Paper-Toss mini-putt mode.

**Tests:** `tools/swipe.mjs` (meter/dial gone, determinism, lateral=wild, swipe putt difficulty), `tools/swipeshots.mjs` (screenshots), `tools/puttmatrix.mjs` (adds §3b swipe-pixel windows). Obsolete meter/dial-era tools: `tools/puttswipe.mjs` (old), and `puttshots.mjs`/`puttrange.mjs` are superseded (kept for raw window math).
