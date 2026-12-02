# Tasks: exploration

One task = one reviewable diff, about 30 minutes. Run from `dead-air/`. Every task ends with `pnpm typecheck`, `pnpm test` and `pnpm check:kit-boundary` passing; a task that changes data also runs `pnpm validate:data`; a task that touches `games/dead-air/src` also runs `pnpm test:smoke` and leaves the game playable at `/` (Boot → Sandbox until task 6, then Boot → Area, with movement, R and F9 working). Kit tests use generic fixtures. Every Phaser API is checked in Context7 (`/phaserjs/phaser/v4.2.1`) before use. Commits: one per task, files added by explicit path, the human's art and doc changes (README.md, docs/ASSETS.md, PNGs under `games/dead-air/assets`) left unstaged, no push. DRAFT numbers go in the data with a note and in the commit message.

- [x] 1. Data, schemas and the OSD signal outline
  - `areas.json`: exits as objects; measure the exit x / landing positions, the attic walk span and floor, the porch entry and van exit on `bg_farm` / `bg_attic` (design §3.1, DRAFT); `entry`, `placements` (Hat Man), `lights` (porch bulb), the `spare-fuse` interactable with `pickup` (DRAFT, Q6).
  - `game.json`: `boot.firstScene` (unused until task 6), `player` (`runPxPerSecond`, `figure`, `lens` placeholder until task 3, `walkRecordBackFacing`, `anims.walkRecordBack`), `explore` (§3.2), `camcorder.osd.signal.outline`. `entities.json` `figure` (§3.3). `items.json` `fuse`.
  - Schemas (§3.4) and the kit types (`Area.rooms`, `Room`, `Exit`, `Placement`, `ExploreConfig`, `PlayerConfig`).
  - `test/cross-checks.test.ts`, `test/assets.test.ts`: Req 1.5.
  - OSD: the signal bars and label get the 1-px K outline (`stage/osd-draw.ts`); look at `sandbox-farm-live.png` with the Playwright MCP.
  - `.kiro/steering/structure.md`: the kit's `explore/` folder and the Area scene files (one line each).
  - Done when: `pnpm validate:data` exits 0; the tests pass; `pnpm test:smoke` passes; the signal reads over the moon.
  - _Requirements: 1.1–1.5, 12.1_

- [x] 2. Kit: area map, rooms and exits
  - `explore/area-map.ts` (§4.1): `buildAreaMap`, `areaMapOf`, `roomAt`, `spanOf`, `exitInReach`, `AreaMapError` with JSON paths; `explore/pose.ts` (`Pose`, `poseProblem`); signal `spotUnder` (room + x, Q5) in `meters/signal.ts`.
  - The fixture area gets rooms on two floors, a passage, stairs, a door with `requires`, a screen of its own and a van exit.
  - Tests per design §8. Export from `src/index.ts`.
  - Done when: tests pass; `check:kit-boundary` passes.
  - _Requirements: 2.2–2.4, 3.1 (kit), 3.3 (kit), 7.2 (spot rule)_

- [x] 3. Kit: walker, viewfinder and the camera light pool
  - `actor/side-walker.ts` (§4.2): run, facing lock while recording, `walkRecordBack`, Q turn, `moveDir`, `gait`; the Sandbox keeps working with the new fields at their defaults.
  - Measure the lens point on the record frames (12–15, 16–23, 27–34) and set `player.lens` (DRAFT, in the commit message).
  - `explore/viewfinder.ts` (`lensPoint`, `viewfinderRect`, `framedEntities`), `explore/camera-light.ts` (the cone and its `clip` rect as data; `LightPool.clip` is typed here and packed in task 7, so the game's shader is untouched).
  - Tests per design §8, including "no allocation" for the walker, the rect and the pool.
  - Done when: tests pass; the Sandbox walks and turns as before (`pnpm test:smoke`).
  - _Requirements: 2.1 (kit), 4.1–4.5, 5.1, 5.4, 6.1 (kit)_

- [x] 4. Kit: the pose in the run
  - `run/commands.ts` (`tick.at`, `tick.light`, field types), `run/state.ts` + `run/run.ts` (`explore`), `meters/time.ts` (`perStep`), `run/live-pose.ts`, `run/live-record.ts` (viewfinder and scene objects, `firstSeen` log), `explore/scene-objects.ts`; `enterPhase` turns the light off and clears the pose out of the area.
  - `park` and `walkToArea` enter the area before the walk (Req 3.5); the existing run, property and playtest tests keep their costs (fix phase expectations only).
  - GDD §4: light and record drains add up; walking noise adds to recording noise. GDD §3 Park: the walk-in is area time.
  - Tests per design §8, including the replay test.
  - Done when: `pnpm test` and `pnpm test:ui` pass.
  - _Requirements: 2.5, 3.5, 5.3, 6.3, 6.4, 6.5 (kit), 7.1–7.5_

- [x] 5. Kit: exits, interactables, items and the carried list
  - `run/explore.ts` (`takeExit`, `interact`), `useItem` with `on` (`run/area.ts` delegates), `explore/hotspots.ts`, `explore/carried.ts`, `explore/load-plan.ts`, `explore/events.ts` (types).
  - Tests per design §8 (each hotspot kind, reach refusals, `requires`, pickup removes the scene object, carried order and counts).
  - Done when: tests pass.
  - _Requirements: 3.1 (kit), 3.3, 3.6, 7.6, 8.1, 8.3 (kit), 8.6, 9.1, 9.2, 9.5_

- [x] 6. Game: the Area scene replaces the Sandbox
  - `scenes/live-run.ts` (extracted from `sandbox-run.ts`), `data/area-data.ts`, `scenes/area.ts`, `scenes/area-screens.ts` (cutaway + attic, props, porch pool, ambience per screen, unload), `scenes/area-player.ts` (walk, run, floors, spans, crop), `scenes/area-keys.ts`, `scenes/phase-card.ts` (van and sell), `scenes/area-events.ts` (`roomEntered`).
  - Boot starts `explore.firstScene`; `?scene=sandbox` and F2 switch; the Sandbox e2e opens `/?scene=sandbox`. Test hook version 3 with `area()`.
  - Exits: W/S/↑/↓/E at stairs and the ladder, Tab at the porch edge → van card → Tab back.
  - GDD §13: Shift run, W/S stairs, F2 dev. GDD §3 Area: the farmhouse rooms and exits.
  - e2e `area.spec.ts`: boot to the porch, walk in, stairs, ladder, van and back, F2; screenshots `area-live.png`, `area-attic.png`. Look at them with the Playwright MCP against `04_farmhouse.png`.
  - Done when: `pnpm test:smoke` passes with no console errors; `/` opens the farmhouse.
  - _Requirements: 1.6, 2.1–2.3, 2.6, 3.1–3.4, 10.1 (roomEntered), 11.1–11.6, 14.2_

- [x] 7. Game: recording, turning and the camera light in the area
  - The pose in every tick (`live-run.ts`), R with the facing lock, Q, `player-walk-record-back`; the viewfinder corners (`scenes/area-hud.ts`); F and the light cone pool; OSD signal from `spotUnder`.
  - Pool clip in one step: `render/light.ts` (`POOL_FLOATS` 12, `poolHit` with the clip, tests) and `stage/camcorder-filter.ts` (uniforms and GLSL), so the kit and the shader never disagree.
  - `entityFramed` and `entitySeenOnTape` events; the Hat Man sprite in tape view.
  - GDD §5: the viewfinder rectangle (from the lens, clipped to the room) and the camera light; §13 Q.
  - e2e: REC in the bedroom facing the Hat Man → `entity-kept` clip with exposure; walking away while recording shows `player-walk-record-back` with REC still lit; F → pool count +1, battery down by recording + light per step (numbers from `game.json`); the clip probe (a pixel above the room top is not stepped). Screenshots `area-light.png`, `area-tape.png`.
  - Done when: `pnpm test:smoke` passes.
  - _Requirements: 4.1–4.3, 5.2, 5.3, 6.1–6.5 (6.2 kit and shader), 7.3, 7.4, 8.7, 10.1 (framed, seen), 11.3_

- [x] 8. Game: hotspots, close-ups, pickup and the carried strip
  - Prompts and captions (`area-hud.ts`), `scenes/area-inspect.ts`, E → `interact`, the carried strip (SVG icons), I, 1–9 → `useItem`, `interacted` and `itemUsed` events.
  - GDD §13: E, I, 1–9. GDD §8 A: the spare fuse (DRAFT, until Q6 is answered).
  - e2e: the kitchen clock caption, the fuse box close-up in the cellar (live image; tape image in tape view), take the spare fuse → strip shows it and the hotspot is gone, use it on the fuse box → `itemUsed`, coffee from the strip → Nerve up. Screenshots `area-inspect.png`, `area-carried.png`.
  - Done when: `pnpm test:smoke` passes.
  - _Requirements: 8.1–8.6, 9.1–9.6, 10.1–10.3_

- [x] 9. Playtest: the exploration panel
  - `playtest/panels/area-explore.ts` replaces the area stub (design §7); `shell/tick-loop.ts` `lightOn` and the pose; the debug panel's "light on" toggle; light and gait costs in the meters view.
  - `test:ui` case per Req 13.3 with screenshots at 1280×720.
  - Done when: `pnpm test:ui` passes with no console errors or warnings.
  - _Requirements: 13.1–13.3_

- [x] 10. Final check, frame time and log
  - Run `pnpm typecheck`, `pnpm test`, `pnpm validate:data`, `pnpm check:kit-boundary`, `pnpm check:palette`, `pnpm test:ui`, `pnpm test:smoke`, `pnpm test:smoke:dist`.
  - `test/perf/perf-area.spec.ts` (on demand): 60 s in the Area scene (walking, recording, light on, the attic), CPU throttled 4×; report p95 frame time, textures after the area load, heap.
  - Tick each requirement against a test (coverage table below); list anything not covered.
  - `packages/horror-kit/README.md`: the `explore/` rows. `docs/SPEC_QUEUE.md`: row 4 done. `docs/KIRO_USAGE.md`: a row for exploration. `.kiro/steering/tech.md` `test:smoke` row (Q10, if approved).
  - _Requirements: 14.1–14.5, all_

## Coverage (task 10)

Kit tests are under `packages/horror-kit/src`; e2e tests in `games/dead-air/test/e2e/area.spec.ts` ("boots", "the camcorder", "hotspots") and `games/dead-air/playtest/e2e/playtest.spec.ts` ("the exploration panel").

| Req | Test |
|---|---|
| 1.1�1.4 | `pnpm validate:data`; `data/schemas.test.ts` (every data file against its schema) |
| 1.5 | `data/references.test.ts` "checks rooms"; `test/assets.test.ts` "exploration assets" (props, room backgrounds, close-ups, icons, placed entity sheets, figures equal to the PNGs) |
| 1.6 | not tested end to end (`data/area-data.ts` turns an `AreaMapError` into boot-error lines; the kit throw with its path is in `explore/area-map.test.ts`) |
| 2.1 | `actor/side-walker.test.ts` (run); e2e "boots" (gait `run`) |
| 2.2�2.4 | `explore/area-map.test.ts` (spans, `roomAt`, passages); `explore/pose.test.ts`; e2e "boots" (front door passage, room changes) |
| 2.5 | `run/live-pose.test.ts` "adds the gait noise" |
| 2.6 | e2e "hotspots" (crop > 0 in the cellar) |
| 3.1 | `run/explore.test.ts` "takeExit"; e2e "boots" (W / S at the stairs and the ladder, prompts) |
| 3.2 | e2e "boots" (attic background and ambience; the area textures are gone after F2) |
| 3.3 | `run/explore.test.ts` "locked doors"; `explore/area-map.test.ts` "skips a locked exit" |
| 3.4 | e2e "boots" (Tab at the porch edge, the van card, Tab back) |
| 3.5 | `run/live-pose.test.ts` "parking and walking back are area time"; e2e "boots" (clock = walkSeconds � 4 at start) |
| 3.6 | `run/explore.test.ts` (out of reach, outside the area) |
| 4.1�4.5 | `actor/side-walker.test.ts`; e2e "the camcorder" (Q while recording, `player-walk-record-back`, REC lit) |
| 5.1 | `explore/viewfinder.test.ts`; e2e "the camcorder" (the rect from the data) |
| 5.2 | by design and on the screenshots (`area-light.png`: corners C1 / T2); not asserted by pixels |
| 5.3 | `run/live-pose.test.ts` "recording with a pose"; e2e "the camcorder" (entity-kept clip) |
| 5.4 | `explore/viewfinder.test.ts` "framedEntities"; e2e "the camcorder" (`framed` = hat-man) |
| 6.1, 6.2 | `render/light.test.ts` "pool clip"; `explore/viewfinder.test.ts` "cameraLightPool"; e2e "the camcorder" (canvas = kit reference with the clip, and differs without it) |
| 6.3, 6.4 | `run/live-pose.test.ts` "the camera light"; e2e "the camcorder" (drain = light � steps) |
| 6.5 | `run/live-pose.test.ts` "goes out ... when the run leaves the area" |
| 7.1�7.5 | `run/live-pose.test.ts` (pose check, room log once, spot location, firstSeen, replay) |
| 7.6 | `run/explore.test.ts` "closes an open recording" |
| 8.1 | `explore/hotspots.test.ts` |
| 8.2, 8.3 | `run/explore.test.ts` "interact"; e2e "hotspots" (prompts LOOK / TAKE) |
| 8.4, 8.5 | e2e "hotspots" (caption, close-up live and tape, no walking while open) |
| 8.6 | `run/explore.test.ts` "logs a use hotspot with its keys" |
| 8.7 | e2e "the camcorder" (`entitiesVisible` empty live, hat-man in tape view) |
| 9.1, 9.2 | `run/explore.test.ts` "takes a pickup"; `explore/carried.test.ts` |
| 9.3 | e2e "hotspots" (`carriedVisible` after the pickup) |
| 9.4, 9.5 | `run/explore.test.ts` "useItem"; e2e "hotspots" (1 on the fuse box). Coffee from the strip is not seen in e2e (nothing sells coffee before row 8; the kit test covers it) |
| 9.6 | e2e "hotspots"; playtest "the exploration panel" |
| 10.1�10.3 | e2e "boots", "the camcorder", "hotspots" (event counts in the hook) |
| 11.1�11.6 | e2e "boots" (`/` opens the Area scene, F2, the run phase); `test:smoke` and `test:smoke:dist` |
| 12.1 | screenshot `sandbox-farm-live.png` (checked by eye); not asserted by pixels |
| 13.1�13.3 | `playtest/shell/tick-loop.test.ts` (light and pose only in the Area); playtest "the exploration panel" |
| 14.1 | by design (every per-frame call writes into objects made in create; `framedEntities`, `viewfinderRect`, `stepWalker` tests check the outputs are reused) |
| 14.2 | e2e "boots" (textures removed after F2); `explore/load-plan.test.ts` |
| 14.3 | `pnpm check:kit-boundary` |
| 14.4 | `test:smoke` (9 tests), screenshots `area-live.png`, `area-attic.png`, `area-light.png`, `area-tape.png`, `area-carried.png`, `area-inspect.png` |
| 14.5 | `test/perf/perf-area.spec.ts` (on demand): 64.8 s, 3,866 frames, p95 16.8 ms, 27 textures / 28.3 MB after the area load, 42.6 MB heap |