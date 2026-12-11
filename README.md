# The Pines — Field & Co. Disc Golf (one-hole web prototype)

Watercolor disc golf. One live hole (The Allee, Par 3). Plain HTML/CSS/JS + Canvas2D, ES modules.

## Run
    cd /workspace/discgolf
    python3 -m http.server 8099
    # open http://localhost:8099/

Pick Right/Left hand (once), then swipe up toward the basket. Tap the disc chip to switch Ridge/Quill/Bell;
Backhand/Flick always visible. Inside 10 m (33 ft) it becomes a Paper-Toss putt frame with the Bell (forced).

## Layout
- `index.html`, `css/style.css`
- `src/` — modular: `discs.js` `physics.js` `course.js` `camera.js` `basket.js` `render.js` `input.js` `game.js`
- `tools/` — Node + Playwright test/calibration harnesses (not shipped)
- `ref/` — reference photos studied for the basket
- `screenshots/` — tee, flight, putt captures
- `DESIGN-BIBLE.md`, `PUTT-MATRIX.md`

See DESIGN-BIBLE.md for the full vision, physics calibration, and the 9-hole course table.
