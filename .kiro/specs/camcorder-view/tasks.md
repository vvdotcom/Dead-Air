# Tasks: camcorder-view

One task = one reviewable diff, about 30 minutes. Run from `dead-air/`. Every task ends with `pnpm typecheck`, `pnpm test` and `pnpm check:kit-boundary` passing; a task that changes data also runs `pnpm validate:data`; a task that touches `games/dead-air/src` also runs `pnpm test:smoke` and leaves the game playable at `/` (Boot → Sandbox, A/D, R, F9). Kit tests use a generic fixture theme and generic ids. Commits: one per task, files added by explicit path, human art and doc changes left unstaged, no push.

- [x] 1. Data, schemas, theme ramps and the Boot set
  - `themes/vhs-1996.json`: `ramps` (design §4.1, DRAFT tables). `theme.schema.json`: `ramps` (§11.3).
  - Kit `render/ramps.ts` `parseRamps` (and `RAMP_IDS`); `parseTheme` reads `ramps` (`Theme.ramps: Ramps | null`). `render/themes.test.ts`: every theme validates against the schema (Ajv).
  - `game.json`: `camcorder` (§11.1, OSD positions left as the 10a measurements to confirm in task 8), `sandbox.backgrounds/seed/call/debug` (§11.2, `lights: []` for now), `boot.sheets` + `fx-static`, `fx-tracking`, `boot.fonts`. `game.schema.json` and the kit `CamcorderConfig` type to match. `SignalSpot.rect`.
  - Boot loads the fonts (`load.bitmapFont`); the Sandbox reads `sandbox.backgrounds[0]` and its area's ambience instead of `sandbox.background` / `sandbox.ambience` (no visible change).
  - `test/assets.test.ts`, `test/cross-checks.test.ts`: Sandbox files exist and are in their area's `background`; fonts exist; fx sheets in the Boot set; `alphaByLevel` length = thresholds + 1.
  - Done when: `pnpm validate:data` exits 0; the tests above pass; the Sandbox looks as before.
  - _Requirements: 1.1, 1.2, 1.4, 8.1, 9.2_

- [x] 2. Kit: colour table, pools and the reference renderer
  - `render/ramps.ts` `colourTable`; `render/light.ts` (`packPools`, `poolHit`); `render/camcorder-ref.ts` (`nearestIndex`, `remapReference`) (design §4.2–4.4).
  - Tests per design §10 (ramps, light, camcorder-ref), including "no allocation" (`packPools` writes the same `out`) and "live scanline rows stay on `mono`".
  - Done when: tests pass; `check:kit-boundary` passes.
  - _Requirements: 1.3, 2.1, 2.2, 3.1, 4.1–4.3, 4.5_

- [x] 3. Kit: OSD model, tape FX and signal spots
  - `render/osd.ts` (`buildOsd`, `tapeCounter`, `splitStamp`), `render/vhs.ts` (`staticLevel`, `tapeFx`), `meters/signal.ts` `spotAt`, `run/osd-input.ts` (design §5). Export from `src/index.ts`.
  - Tests per design §10 (osd, vhs, signal, osd-input; the glitched stamp uses a recording with a fixed RNG state).
  - Done when: tests pass.
  - _Requirements: 5.1–5.3, 5.5, 5.6, 7.2, 7.3, 8.3_

- [x] 4. Kit: live clock, held recording, `debugMeter`, and the playtest toggle
  - `run/live-clock.ts`; `run/live-record.ts` (`canRecord`, `liveRecordStep`, `closeLiveRecording`); `listTape` split out of `recordClip`; `tick.record?`, `debugMeter`, field types `optionalBoolean` and `meter`; the reducer and `enterPhase` close an open recording; `RunState.recRefused` (design §6).
  - Playtest: "REC held" toggle in the debug panel; `TickLoop` passes `record` (§6.4). One `test:ui` case.
  - GDD §5: one step per real second; a step records if Record was held for half of it.
  - Tests per design §10 (live-clock, live-record, replay), and the existing run, scripted-run, property and replay tests unchanged.
  - Done when: `pnpm test` and `pnpm test:ui` pass.
  - _Requirements: 6.2–6.8, 8.4 (kit)_

- [x] 5. Game: the camcorder filter, live and tape
  - `stage/camcorder-filter.ts` (Controller, RenderNode, GLSL, `registerCamcorderFilter`); `stage/camcorder.ts` `mountCamcorder` with the `world` layer and the filter only (overlay camera comes in task 8); the colour table texture; the boot error when the theme has no ramps.
  - Read `BaseFilterShader.run` (4.2.1) for the `outTexCoord` y direction and write the finding in the design.
  - Sandbox: scene objects in `camcorder.world`; `T` (native `keydown`) toggles live/tape. Test hook version 2 with `camcorder()` (view, pools).
  - e2e: the live screenshot uses only mono ramp colours (no OSD yet); T gives the tape view; screenshots `sandbox-live.png`, `sandbox-tape.png`. Look at both with the Playwright MCP against `10a_live.png` / `10b_playback.png`.
  - Done when: `pnpm test:smoke` passes with no console errors.
  - _Requirements: 1.5, 2.1–2.3, 2.5 (scene part), 3.1, 8.2 (view key)_

- [x] 6. Game: light pools and Sandbox backgrounds
  - Measure the pools on `bg_highway` (billboard lamp, van headlights) and `bg_farm` (porch bulb) and add them to `sandbox.backgrounds[].lights` (DRAFT, listed in the commit message and the PR).
  - `Camcorder.setPools` (`packPools` into a reused `Float32Array`; one console error over `maxPools`); `scenes/sandbox-backgrounds.ts` (§9.2): load, show, unload, ambience per area, ground line, van, tape background in tape view; `B` cycles backgrounds.
  - e2e: the pool probe (a pixel inside one pool equals `remapReference` of the PNG pixel); B → farm; T on the farm shows `bg_farm_tape`; the previous background's textures are gone (`textures.exists` via the hook); screenshots `sandbox-farm-live.png`, `sandbox-farm-tape.png`.
  - Done when: `pnpm test:smoke` passes.
  - _Requirements: 3.3, 4.1–4.4, 8.1, 8.2, 9.2_

- [x] 7. Game: the Sandbox runs the kit run
  - `scenes/sandbox-run.ts` (§9.3): `newRun`, `pickCall`, `debugJump('area')`, live clock, `tick { steps: 1, record }`, the threshold watch, `osdInput` with the location from `spotAt` / the highway. Keys `1` and `2` dispatch `debugMeter`.
  - Test hook `run()` and `camcorder().recording`.
  - e2e: hold R 2.5 s → recording, battery down by 2 × `drainPerSecond.recording`, tape down; release → one clip; `1` × 3 → Static 30 and one `threshold` entry in the log.
  - Done when: `pnpm test:smoke` passes.
  - _Requirements: 6.1–6.3, 8.3, 8.4, 8.5 (run part), 9.1_

- [x] 8. Game: the OSD
  - The overlay layer and camera (check `Camera.ignore` with a `Layer` in Context7 first); `stage/osd-draw.ts` (§8): brackets, REC, battery, tape left, counter, view label, Nerve cells, signal bars and label, the stamp with its outline and the R3 year, footers, the tape OSD.
  - Measure the positions in `10a_live.png` / `10b_playback.png` and set `camcorder.osd` (values listed in the commit message).
  - REC lights the moment R goes down (visual only) and goes off if R is released before half a step (Req 6.3a). The battery icon blinks 0.5 s on / 0.5 s off below `lowFraction` of max, no red (Req 5.7).
  - The hook reports `osd` and `osdBounds`. e2e: a short R tap shows REC and leaves no clip; the live palette check becomes "palette colours everywhere, mono colours outside `osdBounds`"; REC shows while recording; `NO SVC` on the farm away from the porch, `1 BARS` on the porch, `3 BARS` on the highway. Compare the screenshots with the concept frames with the Playwright MCP.
  - GDD §4a: the OSD signal (4 bars, `NO SVC`).
  - Done when: `pnpm test:smoke` passes; the screenshots match the concept layout.
  - _Requirements: 2.4, 2.5, 5.1–5.7, 6.3a, 8.3_

- [x] 9. Game: tape FX and Static thresholds
  - `stage/tape-fx.ts` (§8): `fx-static` overlay and `fx-tracking` band in `overlay` under the OSD; `Camcorder.burst()` from the threshold watch; `reduceFlashing` from `save.settingsDefaults`.
  - GDD §4: the camcorder Static effects (a burst at each threshold, steady tape static by level) and the rows that own the other effects.
  - e2e: tape view shows the band and the static at level 0; `1` × 3 → `staticLevel` 1 and `burst` true in live view, false after `burst.seconds`. A kit-level test already covers reduce flashing (task 3); the e2e test does not toggle it.
  - Done when: `pnpm test:smoke` passes with no console errors.
  - _Requirements: 3.2, 3.4, 7.1–7.4, 8.5_

- [x] 10. Final check, frame time and log
  - Run `pnpm typecheck`, `pnpm test`, `pnpm validate:data`, `pnpm check:kit-boundary`, `pnpm check:palette`, `pnpm test:ui`, `pnpm test:smoke`, `pnpm test:smoke:dist`.
  - `test/e2e/perf-sandbox.spec.ts` (on demand): 60 s in the Sandbox, walking and recording, both views, CPU throttled 4× (CDP `Emulation.setCPUThrottlingRate`); report p95 frame time, texture count and size, and heap. Not part of `test:smoke`; the full `test:perf` stays in row 15b.
  - Tick each requirement against a test; list anything not covered.
  - `packages/horror-kit/README.md`: the render rows. `docs/SPEC_QUEUE.md`: rows 2 and 3 done. `docs/KIRO_USAGE.md`: a row for camcorder-view.
  - _Requirements: all_

## Coverage (task 10)

| Req | Test |
|---|---|
| 1.1, 1.2 | `render/ramps.test.ts` |
| 1.3 | `render/camcorder-ref.test.ts` "colourTable" |
| 1.4 | `render/themes.test.ts` |
| 1.5 | not tested end to end (the overlay path is `main.ts`; the kit throw is in `camcorder-ref.test.ts`) |
| 2.1, 2.2, 3.1 | `render/camcorder-ref.test.ts`; e2e "the camcorder filter" (canvas = `remapReference` of the PNG, pixel for pixel, live and tape) |
| 2.3 | by design (one internal camera filter; no pixel reads in `src/`) |
| 2.4, 2.5 | e2e "the camcorder filter" (palette everywhere, mono outside `osdBounds`) |
| 3.2 | e2e "tape FX" (band visible, static at level 0) |
| 3.3 | e2e "B cycles" (farm tape view = `bg_farm_tape` through the reference) |
| 3.4 | by design (filter + `fx-static`; the band is 48 px high) |
| 4.1–4.3, 4.5 | `render/light.test.ts`, `camcorder-ref.test.ts`; e2e reference compare inside the headlight and porch pools |
| 4.4 | not tested (the console error path; no data has more than `maxPools`, `camcorder-data.test.ts` checks that) |
| 5.1–5.3, 5.6 | `render/osd.test.ts`, `run/osd-input.test.ts`; e2e "the OSD" (model fields, NO SVC / 1 BARS / 3 BARS) |
| 5.4 | `colour-literals.test.ts`, `camcorder-data.test.ts` (palette keys in the theme) |
| 5.5 | by design (`buildOsd` change flag; `osd.test.ts` "reports no change") |
| 5.7 | `osd.test.ts` (`batteryLow`, `blinkOn`); not seen in e2e (battery stays above 20 % in the smoke run) |
| 6.1–6.3 | e2e "the Sandbox runs the kit run" |
| 6.3a | e2e "the OSD" (short tap: REC on, off, no clip) |
| 6.4–6.7 | `run/live-record.test.ts`, `run/live-clock.test.ts` |
| 6.8 | `playtest.spec.ts` "REC held at ×1" |
| 7.1, 7.2 | `render/vhs.test.ts`; e2e "tape FX" |
| 7.3 | `render/vhs.test.ts` only (the setting has no toggle until row 9a) |
| 7.4 | by design (logged only) |
| 8.1–8.5 | e2e "B cycles", "the Sandbox runs the kit run", "tape FX"; `camcorder-data.test.ts`, `assets.test.ts` |
| 8.6 | `test:smoke` and `test:smoke:dist` |
| 9.1 | by design (reused objects in `update`; Phaser's `getPaddingCeil` allocates one Rectangle per filter run) |
| 9.2 | e2e "B cycles" (farm textures removed, Boot background kept) |
| 9.3 | `check:kit-boundary` |
| 9.4 | `test:smoke` (6 tests, console clean, screenshots) |
| 9.5 | `test/perf/perf-sandbox.spec.ts` (on demand) |
