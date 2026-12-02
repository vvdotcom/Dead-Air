# Requirements: camcorder-view

Rows 2 (**render-palette**) and 3 (**meters-and-clock**) of `docs/SPEC_QUEUE.md`, folded into one spec for the Nov 16 one-night slice. Draft for review.

## Introduction

Everything the player sees goes through the camcorder. In **live** view the scene is the monochrome cream viewfinder; in **tape** view it is the colour playback with tracking bands and static. Light is drawn as hard-edged pools that step colours along a palette ramp. On top sits the camcorder OSD: REC, battery, tape, Nerve, signal and the date stamp, driven by the real kit meters, clock and signal of a real kit run. Static thresholds show up as camcorder effects.

The renderer is a GPU filter in the Phaser game. Its rules are pure kit functions on pixel buffers, so they are unit-tested without Phaser. The Sandbox scene shows all of it: the player walking on `bg_highway` or `bg_farm`, the OSD on top, and a live/tape toggle.

Sources: `docs/GDD.md` §4 (meters, Static thresholds), §4a (signal), §4b (date stamp), §5 (live vs tape); `docs/ART_BIBLE.md` (Light, Two capture modes, HUD, 1996 details); `.kiro/steering/art-rules.md`, `performance.md`, `horror-feel.md`; concept frames `assets/concept/10a_live.png` and `10b_playback.png`. Data: `game.json` (meters, clock, signal, dateStamp, performance, save.settingsDefaults), `areas.json` (signal spots, room floors), `packages/horror-kit/themes/vhs-1996.json`, `assets/sprites/anims.json` (`fx-static`, `fx-tracking`), `assets/fonts/*`.

Glossary:
- **Palette index:** the position (0–15) of a colour in the theme's palette, in the theme's key order (K, D1 … A1).
- **Ramp:** a map from each of the 16 palette keys to a palette key. `LIGHT`, `DARK`, `HEAD`, `SODIUM` and `RED` are light ramps; `live` maps every colour onto the mono ramp.
- **Mono ramp:** the 8 live viewfinder colours `K D1 D3 D5 T1 T2 C1 C2` (ART_BIBLE, Two capture modes).
- **Pool:** a hard-edged light shape (circle, rect or cone) that applies one step of one ramp to every pixel inside it.
- **Camcorder filter:** the one Phaser 4 filter on the scene camera that does the palette work.
- **OSD:** the on-screen display drawn over the filtered scene.

Numbers marked DRAFT in the design are new data values for the human to confirm.

## Requirement 1: theme ramps and the colour table

**User story:** As an artist, I want the light and live ramps to live in the theme, so a different theme (Super 8, CCTV) gets its own look with no code change.

1. THE kit SHALL read an optional `ramps` object from a theme with the maps `live`, `LIGHT`, `DARK`, `HEAD`, `SODIUM`, `RED` and the list `mono`; each map SHALL name all 16 palette keys, and every value of `live` SHALL be a key in `mono`.
2. IF a ramp misses a palette key, names an unknown key, or maps `live` outside `mono`, THEN THE kit SHALL throw an error naming the theme file and the JSON path.
3. THE kit SHALL build a colour table from a theme: 16 columns, one row with the palette colours and one row per map with the target palette index, as RGBA bytes.
4. THE kit tests SHALL validate every file in `packages/horror-kit/themes` against `theme.schema.json`.
5. IF the active theme has no `ramps`, THEN THE game SHALL show the boot error overlay naming the theme and SHALL not start the Sandbox.

## Requirement 2: the live pass

**User story:** As a player, I want the live viewfinder to look like a black-and-white camcorder, so tape playback reads as the truth when it comes back in colour.

1. WHILE the view is live, THE camcorder filter SHALL draw each scene pixel as the mono ramp colour `live[p]`, where `p` is the palette index nearest to the pixel's colour after light pools are applied.
2. THE camcorder filter SHALL darken every scanline row (row period from `game.json`) by one `DARK` step; in live view the result SHALL be mapped through `live` again, so it stays on the mono ramp.
3. THE camcorder filter SHALL run on the GPU as one Phaser 4 filter on the scene camera, and no JavaScript SHALL read or write pixels per frame.
4. THE OSD SHALL be drawn after the camcorder filter and SHALL not be remapped (the REC dot stays red in live view).
5. WHEN a screenshot of the live view is taken, every pixel SHALL be a colour of the active theme palette, and every pixel outside the OSD areas SHALL be a mono ramp colour.

## Requirement 3: the tape pass

**User story:** As a player, I want tape playback to show colour, tracking bands and static, so I know I'm watching the recording.

1. WHILE the view is tape, THE camcorder filter SHALL keep each pixel's own palette colour after light pools, with the same scanline step as live view and no `live` map.
2. WHILE the view is tape, THE game SHALL draw the `fx-tracking` band and the `fx-static` overlay over the scene and under the OSD, using the animations in `anims.json` and the placement, speed and opacity in `game.json`.
3. WHEN the current background has a tape version (for the Sandbox: its entry in `game.json`, checked against `areas.json` `background.tape`), THE tape view SHALL show it; otherwise it SHALL show the live background in colour.
4. THE tape view SHALL use at most two full-screen passes (the camcorder filter and the `fx-static` overlay), as `performance.md` allows.

## Requirement 4: hard-edged light pools

**User story:** As an artist, I want runtime light to look like the banded backgrounds, so lamps and headlights never draw soft gradients over the pixel art.

1. A pool SHALL have a shape (`circle` [cx, cy, r], `rect` [x, y, w, h] or `cone` {x, y, angleDeg, halfAngleDeg, length}), a ramp name (`LIGHT`, `DARK`, `HEAD`, `SODIUM`, `RED`) and a transition strip width from 0 to 4 px (art-rules: dither only in strips up to 4 px). Coordinates are pixels on the 1280×720 background.
2. WHEN a pixel lies inside a pool, THE camcorder filter SHALL replace its palette index with one step of the pool's ramp; overlapping pools SHALL apply in list order, so two stacked pools give two steps.
3. WHEN a pixel lies inside a pool's transition strip (within `strip` px of the edge), THE filter SHALL apply the step only where `(x + y)` is even; no pool SHALL use transparency or blending.
4. IF a scene asks for more pools than `game.json` allows, THEN THE game SHALL log one console error naming the scene and SHALL use the first pools up to the limit.
5. THE kit SHALL provide a reference function that applies the colour table, pools, scanlines and view to an RGBA pixel buffer, and unit tests SHALL define the filter's rules through it.

## Requirement 5: the camcorder OSD

**User story:** As a player, I want the camcorder's own display to tell me if I'm recording, how much battery and tape I have, how I'm holding up and whether I have signal, without floating bars.

1. WHILE the view is live, THE OSD SHALL show: safe-frame brackets; the REC dot and `REC` WHILE the run's deck is recording; the battery icon filled `floor(inner width × battery / battery max)` px; the tape left as `<n> MIN`; the tape counter `h:mm:ss` of cassette time used; the view label; Nerve as a segment bar with one cell per Nerve point up to `meters.nerve.max`; signal bars (as many as `game.json` allows) with `<n> BARS`, or `NO SVC` in R3 at 0 bars; the date stamp; the footer label.
2. WHILE the view is tape, THE OSD SHALL show the play mark and `PLAY`, the tape speed label, the tape counter, the date stamp and the tape footer label, and SHALL hide the battery, tape, Nerve and signal widgets.
3. THE date stamp SHALL be time over date, bottom right, in the 5×7 font at a whole-number scale, cream with a 1-px K outline; WHILE recording, it SHALL show the text of the open recording's current stamp, and WHEN that text carries the glitch year, the year SHALL be drawn in R3.
4. THE OSD SHALL take its positions, scales, labels and palette keys from `game.json` and draw text only with the bitmap fonts in `assets/fonts`; no colour literal SHALL appear in `games/dead-air/src`.
5. THE OSD SHALL redraw only when its model changes (after a Command, a location change or a view change), and SHALL not allocate per frame.
6. Red (R0–R3) SHALL appear in the OSD only for the REC dot, `NO SVC` and the glitched year (art-rules: red means danger).
7. WHILE the battery is below `osd.battery.lowFraction` (DRAFT 0.2) of its max, THE battery icon SHALL blink, on and off for `osd.battery.blinkSeconds` (0.5 s) each, in its normal colours (no red).

## Requirement 6: the live clock and held recording

**User story:** As a player, I want time, battery and tape to run while I play, and holding Record to film one clip, with the same rules the playtest page uses.

1. THE Sandbox SHALL run a real kit run: `newRun(sandbox.seed)`, then `pickCall(sandbox.call)` and `debugJump('area')`, all as Commands.
2. WHILE the run is in the `area` or `van` phase, THE game SHALL count real time and dispatch `tick { steps: 1, record }` once per real second, at most one step per frame.
3. THE `record` flag of a step SHALL be true WHEN Record was held for at least `camcorder.recordHeldFraction` of that step's real time AND `canRecord` allows it.
3a. WHEN Record goes down AND `canRecord` allows it, THE OSD SHALL show the REC dot and `REC` at once (visual only); IF Record is released before the step reaches `recordHeldFraction`, THEN THE OSD SHALL turn REC off at the release and nothing SHALL be recorded for that step.
4. WHEN the kit runs a `tick` with `record: true`, THE kit SHALL charge the step as the `record` Command charges a step (battery, noise, tape minutes) and SHALL add the step to the deck's open recording, so consecutive recording steps make one tape clip.
5. WHEN a `tick` has `record` false or missing, OR any other Command is accepted, OR the phase changes, OR the battery or the tape reaches 0, THE kit SHALL close the open recording and list it as a clip the way the `record` Command lists one (category, minutes, exposure, tape id).
6. IF a `tick` asks to record when `canRecord` refuses (not in the area, no cassette, battery 0, tape full), THEN THE kit SHALL run a passive step and log the reason once, not on every step.
7. THE same Commands SHALL give the same run state on replay (`runAll`), including the open recording and the glitch rolls.
8. THE playtest page SHALL get a "REC held" toggle next to the clock speed, so live ticks carry `record: true`; the clip SHALL appear in the clip table and its costs in the log.

## Requirement 7: Static thresholds on the camcorder

**User story:** As a player, I want rising Static to show on the camcorder, so I feel the van getting haunted before the big effects arrive.

1. WHEN a dispatch logs a `threshold` entry for the `static` meter, THE camcorder SHALL show a static burst (`fx-static` at the burst opacity for the burst time in `game.json`) in live and tape view.
2. WHILE the view is tape, THE `fx-static` overlay opacity SHALL be the value in `game.json` for the current Static level (the number of thresholds at or below the current Static).
3. WHILE the `reduceFlashing` setting is on, THE camcorder SHALL show no static bursts and no tracking band; the steady static overlay stays (horror-feel: "reduce flashing" disables tracking flashes and static bursts).
4. THE other threshold effects (extra frame on tapes, eyes in the back window, recorder starts itself, tape of the van) SHALL stay as log entries; their owners are rows 7 (edit-bay), 8 (van-hq) and 15 (dawn-and-endings).

## Requirement 8: the Sandbox

**User story:** As the developer, I want one scene that shows the whole camcorder view on real art, so each task can be checked by eye and by the smoke test.

1. THE Sandbox SHALL list its backgrounds in `game.json` (`bg_highway`, then `bg_farm` with `bg_farm_tape`); each entry SHALL name its ground line, its van placement (or none), its pools and its location for signal (the highway, or an area id).
2. WHEN the developer presses the view key, THE Sandbox SHALL switch between live and tape; WHEN the developer presses the background key, THE Sandbox SHALL load the next background's images, show them, and remove the previous background's images from the texture manager (except the Boot set).
3. WHILE the background's location is an area, THE OSD signal SHALL use `barsAt` for the area's signal spot under the player (`areas.json` `signal[].rect`), else the area default.
4. WHEN the developer presses the dev meter keys, THE Sandbox SHALL dispatch `debugMeter` Commands (Static up, Nerve down, steps in `game.json`), so thresholds fire through the kit and are logged.
5. THE test hook SHALL report the view, the background, the OSD model, the pool count, the recording state, the Static level and whether a burst is showing.
6. THE game SHALL stay playable at `/` after every task: Boot, then the Sandbox with A/D, R and F9 working.

## Requirement 9: budgets and boundaries

1. THE Sandbox `update()` SHALL allocate nothing per frame: pool uniforms, the OSD model and the live clock reuse their objects.
2. THE Boot set SHALL add only the two fonts and the two `fx-*` sheets; area backgrounds SHALL load with their Sandbox background and unload when it changes (`performance.md` rule 1).
3. THE kit code SHALL name no DEAD AIR asset, area or entity (`check:kit-boundary`); kit tests SHALL use a generic fixture theme.
4. THE smoke test SHALL pass with no console errors or warnings, and SHALL save screenshots of the live and tape views on both backgrounds.
5. THE final task SHALL report the frame time (p95) of the Sandbox over 60 s, walking and recording, with Chrome CPU throttled 4×; the full `test:perf` stays in row 15b.
