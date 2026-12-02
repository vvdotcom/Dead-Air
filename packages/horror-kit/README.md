# Horror Kit

Everything DEAD AIR is built on, with no DEAD AIR in it. Make a found-footage horror game by writing JSON, drawing a few sprites and picking a theme.

## What's in it

| Module | Does | Spec |
|---|---|---|
| `tape` | Live/tape dual state for every object (`objectsFromArea`, `liveView`, `tapeView`); `recordTick` every frame: 10 samples per game second of what is in the viewfinder, stored as spans, with the date stamp and its seeded glitch; clips on cassettes, frozen once closed; trims as edits (hide, cut, undo), burn, sold lock; exposure per entity minute and the buyer view priced by `economy`; playback tools (play, pause, frame-step, reverse, slow ½ ¼, audio-only, zoom 2×) with clue detection; the run bridge for the `record` / `trim` / `burn` / `sell` Commands | `tape-core` (built) |
| `standoff` | Turn-based encounters: Hold, Reach, Want, shown intents, 2 actions per round, items and companions, gone / following / inside / got-want | `standoff` |
| `shot` | Real-time viewfinder confrontation: framing, shot quality, battery drain, nerve shake, entity rule hooks, Cut / Banish / Run | `viewfinder-shot` |
| `puzzle` | Puzzle chains whose steps are unlocked by clues found on tape | `tape-core`, area specs |
| `core` | Seeded RNG (mulberry32, exact `intBelow`), data hash, log entry types (every number logged with its data source) | `playtest` |
| `meters` | Nerve, battery (per pack), tape (per cassette), gas, static (thresholds, max ends the run), conscience, cash (whole cents), noise (with decay); the night clock and price drop; time in whole steps (`advance`); signal bars by location and the signal spot under a point (`spotAt`) | `playtest` (built), `camcorder-view` (wired into the Sandbox) |
| `explore` | Side-view exploration: the area map from `rooms` (screens, runs of rooms joined by passages with one walk span, exits taken with a key, `roomAt`, `exitInReach`), the pose (`room`, `x`, `facing`, `gait`) that `tick`, `takeExit`, `interact` and `useItem` carry; the viewfinder rectangle from the lens, clipped to the room (`viewfinderRect`, `framedEntities`); the camera light cone with a clip rect; the scene objects of a screen (interactables plus placed entities by their measured `figure`); hotspots (take / look / use from data keys); the carried list; the area load plan; area event types. `actor` holds the side-view walker (run, facing locked while recording, walking backwards, turn in place) | `exploration` |
| `economy` | Clips; offers per buyer (price, Static, no-offer reasons, deadlines); sales by phone and live; trim and burn; the shop (through game bindings); upgrades | `playtest` |
| `road` | Road events: requirements (`rider:`, `item:`, `signal>=`), the deck (uniform, without replacement), rolls with exact odds, outcome effects | `playtest` |
| `run` | The run state machine: `reduce(state, command, context)` for every phase (Dusk → Drive → Park → Area ⇄ Van → Confrontation → Sell → Dawn), halts, endings, debug Commands (incl. `debugMeter`), Preview, export and replay; the live clock (`stepLiveClock`: one step per real second) and held recording (`tick { record: true }` steps make one clip, `canRecord`); `osdInput` reads the OSD numbers from a run | `playtest` (built), `night-loop` (wired into scenes) |
| `render` | Canvas fit (`fitScale`), theme colours; camcorder ramps from the theme (`parseRamps`) and the 16×7 colour table (`colourTable`); hard-edged light pools (circle, rect, cone; one ramp step each, dither only in ≤ 4 px strips: `poolHit`, `packPools`); the reference renderer that defines the camcorder filter on RGBA buffers (`remapReference`: nearest palette index → pools → live mono map → scanline DARK step); the OSD model (`buildOsd`: REC, battery, tape, counter, Nerve cells, signal bars / NO SVC, date stamp with the glitch year); the tape FX schedule (`tapeFx`, `staticLevel`: steady static by level, bursts, tracking band, reduce flashing). The Phaser 4 filter and OSD drawing live in the game (`games/dead-air/src/stage`) until row 16 moves them to `render/phaser` | `camcorder-view` (built) |
| `save` | Local saves only: a versioned, checksummed envelope, migrations, slot ids, and `SaveStore` backends for `localStorage`, the Electron desktop shell (files in user data) and memory (tests); settings store | `save-load` |
| `data` | Data types per role; validates JSON against `schemas/` (Ajv, draft 2020-12, strict) through a game's file-to-role manifest; cross-file reference checks | `playtest` |

Alongside the kit: `tools/horror-kit-mcp`, an MCP server that lets an AI IDE (Kiro) query any kit game's data, assets, palette and memory cost (`horror-kit-mcp` spec), and `apps/desktop`, an Electron shell that turns any kit game's web build into an offline Windows/macOS/Linux app (`desktop-build` spec).

All systems are plain TypeScript with an injected seeded RNG, no Phaser dependency, and are unit- and property-tested. `render/phaser` is the only module that touches Phaser.

## Data model

- `schemas/game.schema.json`: resolution, theme, nights, clock, starting kit, meters.
- `schemas/area.schema.json`: background (live + tape), parking, rooms or screens, interactables with live and tape states, the puzzle chain.
- `schemas/entity.schema.json`: kind (`main`, `lesser`, `omen`), `origin` credit (required), `rule.type` from a closed set, `shot` for main horrors, `standoff` for lesser ones, field guide entry.
- `schemas/puzzle.schema.json`: steps with a clue type (`tape-visual`, `frame-step`, `slow`, `reverse`, `audio-only`) and what each unlocks.
- `schemas/standoff.schema.json`: actions, intents, outcomes.
- `schemas/theme.schema.json`: 16 keyed colours + capture device, and optional camcorder `ramps` (`mono`, `live`, `LIGHT`, `DARK`, `HEAD`, `SODIUM`, `RED`; every map names all 16 keys). The camcorder view needs them.

### Rule types (entity behaviours)

| `rule.type` | Behaviour |
|---|---|
| `moves-when-unobserved` | Advances only while not in frame (or when the camera blinks: battery flicker, refocus, look-away). Optionally blocked by light. |
| `hunts-sound` | Moves toward noise above a threshold; leaves a visible warning (frost) at a radius. |
| `exist-only-in-frame` | Not in live view at all; exists and moves only inside the viewfinder while recording. |
| `moves-when-looked-back` | Changes position each time the player turns away. |
| `one-more-turns-per-look-away` | A group; one more member faces the player each look-away. |
| `noise-multiplier` | Multiplies noise for a time when triggered. |
| `omen` | Never acts; marks where an event will happen. |

New behaviours: add to the schema enum, implement in the kit with tests, document here.

## Themes

`themes/*.json`: the same 16 keys, different colours and capture device. Every DEAD AIR asset is drawn on these keys, so a theme swap is an exact palette swap.

| `vhs-1996` | `super8-1978` | `cctv-1987` |
|---|---|---|
| ![](themes/previews/vhs-1996__01_key_art.png) | ![](themes/previews/super8-1978__01_key_art.png) | ![](themes/previews/cctv-1987__01_key_art.png) |

## Making a new game

1. Copy `games/home-movies` as a template.
2. Write `data/game.json`, `areas.json`, `entities.json`, `puzzles.json` (validate with `pnpm validate:data`).
3. Pick or write a theme.
4. Draw backgrounds (live + tape) and sprite sheets on the 16 keys; list animations in `anims.json`.
5. In Kiro: `/new-horror <name> <kind> <rule-type>` scaffolds an entity.

## Boundary

Kit code never imports from `games/` and never names game content (enforced by the `kit-boundary` hook). License: MIT (code), CC BY 4.0 (themes and previews).
