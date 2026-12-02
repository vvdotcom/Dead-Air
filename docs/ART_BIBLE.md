# Art bible

The look: a 1996 VHS camcorder HUD over night-time pixel art, with the date stamp burned into every recorded frame. Thin cream line work on warm near-black, blood red only for danger. Reference style: retro-futurist instrument HUD (gauges, radar, callouts, waveforms, warning boxes), recoloured.

![UI kit](../games/dead-air/assets/concept/00_ui_kit.png)

## Canvas

- **Native 1280×720.** One art pixel is one screen pixel. Scale the canvas by whole numbers only (2× on a 4K screen); `pixelArt: true`, no smoothing.
- Lines are **1 px**. Text is the bitmap fonts in `assets/fonts` (5×7 for headings at 2–4×, 3×5 for labels at 2×).

## Palette (16)

![palette](../games/dead-air/assets/palette/dead-air-16-swatches.png)

| Key | Hex | Role |
|---|---|---|
| K | #120e0c | void, outlines |
| D1 | #1b1613 | night |
| D2 | #251f1b | ground, UI background |
| D3 | #322922 | panels |
| D4 | #473a30 | rules, empty meter cells |
| D5 | #685645 | dust, dim text |
| T1 | #97815f | tan |
| T2 | #c8b48f | bone, secondary text |
| C1 | #e9dcbf | **cream line work, primary text** |
| C2 | #faf3e1 | paper, highlights, headlight |
| R0 | #3e130f | dried |
| R1 | #86271e | rust |
| R2 | #c63b2c | **blood: the accent** |
| R3 | #f26a4c | ember: accent highlight, eyes |
| A0 | #74501f | umber |
| A1 | #d79c42 | sodium light |

Files: `dead-air-16.gpl` (GIMP, Aseprite), `.hex` (Lospec), `.png` (1-px strip), `.css` (custom properties).

**Colour rules:** red means danger and nothing else (eyes, REC, warnings, choices that cost Conscience). Amber is only sodium light, the billboard, the diner and the gas station. Everything else is the neutral ramp.

## Light

- Light is a **palette remap**, not transparency: lit pixels step up the ramp (`LIGHT`), shadow steps down (`DARK`), headlights use `HEAD`, sodium uses `SODIUM`, red glow uses `RED`.
- Falloff is **banded**: light is a hard-edged pool cut where it's half as bright as the source, one palette step per pool. Stack two pools for a brighter centre. Dither only in a thin transition strip (≤ 4 px), never across a whole wall: on a 16-colour palette big dither areas read as screen-door noise.
- The art pipeline draws this with `DEADAIR_LIGHT=banded` (vignettes are skipped, gradients become flat bands, `dither_rect` becomes a fill or a sparse speckle). The highway, closet, chapel and bell-tower backgrounds use it; older backgrounds still use the dithered falloff.
- Every scene has one strong light source the player controls or relies on: the camera light, the van spotlight, a bare bulb.

## Sprites

- 1 px **K outline**, light from the **upper left**, cel shading by palette steps, rim light on the side facing the main light.
- Fixed cell grids; feet at the bottom centre (origin 0.5, 1.0). A JSON next to every sheet; all animations in `assets/sprites/anims.json`.
- Entities are **silhouettes** with at most two lit pixels for eyes. Suggest, don't show.

![sprites](sprite_contact_sheet.png)

## Two capture modes

| Live viewfinder | Tape playback |
|---|---|
| Monochrome cream ramp (`K D1 D3 D5 T1 T2 C1 C2`), scanlines every other row, safe-frame brackets, REC, timecode, battery | Full colour, scanlines, tracking bands (`fx-tracking`), static (`fx-static`), PLAY/PAUSE OSD |

The kit renders both from the same scene: the live pass remaps colours to the mono ramp; the tape pass adds the tape-only objects and overlays.

## Backgrounds

`assets/backgrounds/` has every area with no characters and no HUD, in a **live** and a **tape** version (the tape version shows what's only on tape: the fifth door and the burned fuse, the painted arrows in the maze, the trail reflectors in the forest).

| Live | Tape |
|---|---|
| ![](../games/dead-air/assets/backgrounds/bg_farm.png) | ![](../games/dead-air/assets/backgrounds/bg_farm_tape.png) |

## HUD

SVG components in `assets/ui/svg` (ring gauge, segment bar, radar, callout, label box, warning box, select list, REC OSD, viewfinder frame, buttons, star, logo) and pixel icons in `assets/ui/icons`. Use them as references for Phaser drawing code, or load them directly for menus.

Layout per screen: objectives top-left, area map top-right, meters along the bottom bar, prompts bottom-right. Nothing floats over a monster.

## 1996 details

- **Date stamp.** Every recorded frame (viewfinder, playback, close-ups) carries the camcorder stamp: time over date, bottom right, 5×7 font at 2–3×, cream with a 1-px K outline (`datestamp()` in the art pipeline, `ui/svg/date-stamp.svg`). At Static ≥ 30% the year sometimes reads **1979** in R3.
- **Signal.** Four bars and a label; zero bars reads **NO SVC** in R3 (`ui/svg/signal*.svg`, icons `cell`, `pager`, `signal`).
- **Buyers.** KLSM rows are cream; The National Eye rows use the accent when it will buy, D5 when it passes (`ui/svg/buyer-card.svg`).

## Endings and close-ups

- `assets/endings/`: five cards (PRIME TIME, STRINGER, DEAD AIR, STATIC, and the ride-along "last word" template).
- `assets/inspect/`: 480×320 close-ups for clues, in live and tape versions where the puzzle needs both (fuse box, map board), plus the home-movie frame and the bell pattern on the waveform.

## The final art pass

- **Attic.** One-point perspective under the gable, lit by the round window (the signal spot). The tape version differs in four places: the coat on the dress form, the hat on the rocking chair, the crayon drawing, and the footprints. Never add a difference that only shows in one place; the player compares.
- **Van variants.** The van tells you which night it is: clean at the farmhouse, rimed with frost at the maze (the Hunger's cold), dusty at Pine Hollow with TURN BACK written in the dust. Roof upgrades show on the sprite. `van-inside` puts two pale faces in the porthole.
- **Standoff scenes.** 800×500, one per lesser horror, four frames that advance one per round. Each escalation is one readable change (a hand, a head, a beak); never animate the eyes of the Kids.
- **Van stations.** The dash and the back are full screens with hotspot rects in `game.json`; the edit bay is built from `ui/parts` plus the UI kit; the roof has no screen.
- **Road events.** 480×320 cards in the same frame as the clue close-ups, with HWY 9 in the corner.
- **Items.** 72 px per slot, drawn to the slot shape so the gear rack reads as Tetris at a glance.

## Wanted (art that doesn't exist yet)

Nothing. Every item on the earlier lists now exists: the attic, the van variants, the animated standoff scenes for all five lesser horrors (not only the Kids), the van stations, the motel, the road event cards, the deputy and cruiser, inventory art, the edit-bay parts, and the second sound pass (road events, standoffs, attic, motel, music).

When you add a horror with the `new-horror` steering, list the art it needs here.
