# Tasks: farmhouse-v2

One task = one reviewable diff, about 30 minutes. Run from `dead-air/`. Every task ends with `pnpm typecheck`, `pnpm test` and `pnpm check:kit-boundary` passing; a task that changes data also runs `pnpm validate:data`; a task that touches `games/dead-air/src` also runs `pnpm test:smoke` and leaves the game playable at `/` (Boot → Area at the porch: walk, stairs, ladder, cellar, the Kid's knock and standoff, van and back). Kit tests use generic fixtures. Every Phaser API is checked in Context7 for the installed Phaser 4 version before use. Commits: one per task, files added by explicit path; never staged: `README.md`, `docs/ASSETS.md`, `docs/ART_NOTES_farmhouse_v5.json`, `docs/IMPLEMENTATION_PLAN.md` and everything under `games/dead-air/assets` (including `anims.json` edits, D16, listed in the task report instead); no push. DRAFT numbers go in the data with a note and in the commit message. Screens are checked by eye with the Playwright MCP against the art at 1280×720.

- [ ] 1. The redrawn sheets, the Kid, and the van-window picture
  - `game.json` `player.figure` and its note; measure `player.lens` on record frame 12 of `player.png` with a throwaway script, write it with the measurement in the note. `entities.json` figures and notes (Req 1.1).
  - The Kid singular (design §3.3): `entities.json` name, `short`, `want.text`, `lines`, `fieldGuide`; GDD §7 and §8 A wording ("the Kid").
  - `standoffScenes` (D13): `entity.schema.json` (`standoffScene` shape to `$defs`), kit types, `standoffSceneOf(data, id, where)`, `scenes/standoff.ts` (preload, picture, sfx by `pendingStandoff.where`), `explore/load-plan.ts` (van picture for `vanVisits`), `test/assets.test.ts` (every `standoffScenes` entry like `standoffScene`). `anims.json`: the van sheet and anim (unstaged). GDD §8 A: drop "uses the front-door picture for now".
  - e2e `standoff.spec.ts`: the van visit shows `standoff-black-eyed-kids-van`; screenshot `standoff-van.png`.
  - Done when: the figure test passes on the new sheets; the door and van standoffs play with their own pictures; `pnpm test:smoke` passes.
  - _Requirements: 1.1–1.4, 10.1–10.4_

- [ ] 2. The redrawn house in the data: the bathroom and the re-measured hotspots
  - `areas.json` per design §3.1: `nursery` → `bathroom` (room, passage, `cord-bathroom`), hall doors (live and tape), front door, the four switches and the cord (review answers Q3, Q4), `mirror`, `curtain-figure`, TV caption, rooms' `lit` removed (schema and types too); every exit x checked against ART_NOTES (D1) with a note.
  - `puzzles.json` `farmhouse-4`, `entities.json` hat-man field guide (Q14).
  - e2e: replace the literal x values in `area.spec.ts` (490, 407, 403) with the hotspots' rects from the data (Req 2.5).
  - GDD §3 Area and §8 A: the bathroom, its mirror, the dark room and the cord.
  - Done when: `pnpm validate:data` exits 0; `pnpm test:smoke` passes; the mirror caption reads in tape view (T); prompts sit on the drawn doors and panel (Playwright MCP).
  - _Requirements: 2.1–2.5_

- [ ] 3. Kit: power I (the panel, the fuse and the breaker)
  - Data: `areas.json` `power` (§3.1), `game.json` `meters.power`, `explore.labels` (`breaker`, `whichFuse`, `noPower`, `lightsDie`); schemas and types.
  - `explore/power.ts` (`areaPower`, `newPowerState`, `switchableRooms`); `meters/bounds.ts` (`power`), `meters/time.ts` (`PerStep` widened); `run/state.ts` (`explore.power`, `meters.power`); `run/commands.ts` (`useItem.slot`, `throwBreaker`, `optionalInt`); `run/house.ts` (`resetPower` from `park`, `fixFuse` from `useItemOn`, `throwBreaker`).
  - `test/cross-checks.test.ts`: blown slot equals `farmhouse-1`'s `replace-fuse:N`.
  - Tests per design §7 (wrong slot, no slot, right slot uses the fuse, breaker refusals, park resets, `walkToArea` keeps).
  - Done when: tests pass. The game is unchanged except the fuse rule (the e2e fuse assertion is updated to the refusal without a slot).
  - _Requirements: 4.1, 4.3–4.5, 5.1 (kit), 6.1_

- [ ] 4. Kit: power II (switches, drain, the dark) and the playtest
  - `run/house.ts` `toggleRoomLight` (from `interact` on `light` hotspots), `powerExtras`, `afterPowerStep`, `roomLit`; `explore/power.ts` `roomLightPools`.
  - `test/cross-checks.test.ts`: every `light` names a room; pools per screen ≤ `camcorder.light.maxPools`.
  - Tests: toggles and refusals, drain = rate × lit rooms per step (area and van), dark at 0 logged once, the fast-check property, the replay test.
  - Playtest: `playtest/panels/area-house.ts` (fuse with slot, breaker, switches, lit rooms, power); the debug panel shows `power`. `test:ui` case, screenshot `area-house.png`.
  - Done when: `pnpm test` and `pnpm test:ui` pass.
  - _Requirements: 5.2 (kit), 5.3 (kit), 5.6, 6.2, 6.3 (kit), 6.4 (playtest), 11.2, 11.3_

- [ ] 5. Game: power in the Area scene
  - `scenes/area-power.ts`, `area-osd.ts` (D15), `area-camera.ts` `poolsChanged()`, `area-screens.ts` `pools()` with room pools; `area-interact.ts` breaker prompt and the slot choice in the panel close-up (1–3); captions; `fuse_in`, `light_cord_pull`, `lights_hum_loop`; `powerChanged` event; test hook version 5 (`power`).
  - e2e `test/e2e/house.spec.ts` "power": take the fuse, wrong slot refused (fuse kept), right slot, breaker, kitchen switch → pools +1 and the hum, cord in the bathroom, switch off → pools −1. Screenshot `area-power.png`.
  - GDD §4 (house power), §8 A (the power chain), §13 (1–3 at the panel).
  - Done when: `pnpm test:smoke` passes with no console errors; a lit room looks like a hard-edged step on the art (Playwright MCP).
  - _Requirements: 4.2, 4.3 (sound), 4.4 (caption), 5.1–5.5, 6.3, 11.1 (powerChanged)_

- [ ] 6. The blood trail
  - `areas.json` `litOnly` (§3.1), `game.json` `camcorder.light.maxLitOnly`, schemas; `render/lit-only.ts`, `remapReference` option; `stage/camcorder-filter.ts` uniforms and GLSL (live view only), `stage/camcorder.ts` `setLitOnly`, `area-screens.ts` per screen.
  - Tests: `render/lit-only.test.ts`; `test/assets.test.ts` (each patch holds trail pixels on `bg_farm.png`); cross-checks (inside the room rect, theme colours, ≤ max).
  - e2e "trail": a patch pixel on the canvas equals the kit reference with the light off (hidden) and on (revealed, cone over it), and in tape view equals the tape art. Screenshots `area-trail-dark.png`, `area-trail-lit.png`.
  - GDD §8 A: the trail.
  - Done when: `pnpm test:smoke` passes; the trail shows only in the light live, always on tape (Playwright MCP).
  - _Requirements: 7.1–7.5_

- [x] 7. The tunnel
  - `areas.json` room `tunnel` and the cellar exit (§3.1), `explore.labels` `enter` / `back`; exit `label` and room `end` in the schema, types and `area-map.ts`; the prompt uses the label (`area-exits.ts`).
  - Tests: `area-map.test.ts` (label, a labelled door to another screen); load plan has the tunnel pair; e2e "tunnel": cellar → GO IN → `bg_tunnel.png` live, `bg_tunnel_tape.png` in tape view, walk to the end of the span → GO BACK → cellar; textures removed after F2. Screenshots `area-tunnel.png`, `area-tunnel-tape.png`.
  - GDD §3 Area, §8 A: the tunnel.
  - Done when: `pnpm test:smoke` passes.
  - _Requirements: 3.1–3.4_

- [ ] 8. The body, the key and the locked door
  - `items.json` `house-key`; `areas.json` `the-body` (`inspectText`, `gives`), the hall's locked exit (Q1 default) and the closet made walkable: measure its floor, walk span and door x on `bg_closet.png`, write them with a note; schemas (`inspectText`, `gives`, exit `key`).
  - Kit: `hotspots.ts` (`inspectText`, `gives`), `area-map.ts` (`key`, `lockedExitInReach`), `run/explore.ts` (gives once into `explore.searched`, `unlockExit`), `explore/events.ts` (`exitUnlocked`). Tests per design §7.
  - Game: `area-inspect.ts` `openText`; the LOCKED / UNLOCK prompt and E → `unlockExit`; test hook `unlocked`, `searched`, `inspectText`. Playtest: `unlockExit` button.
  - e2e "body and key": cellar → E at the body → text close-up → key in the strip → hall door 4 shows UNLOCK → E → OPEN → closet → back. Screenshot `area-body.png`.
  - GDD §8 A: the body and the key.
  - Done when: `pnpm test:smoke` and `pnpm test:ui` pass.
  - _Requirements: 8.1–8.6, 11.1 (exitUnlocked)_

- [ ] 9. Hiding
  - `areas.json` hide spots, `game.json` `explore.hide` and `labels.hide`; schemas.
  - Kit: `hotspots.ts` kind `hide`; `commands.ts` `tick.hide`; `live-pose.ts` hide check, extras, `explore.hiding` and its log; `explore/events.ts` `hidden`. Tests per design §7 (refusals with record/light/out of reach, noise and nerve per step, log once, replay).
  - Game: `scenes/area-hide.ts` (held E, sprite and viewfinder hidden, inputs blocked, recording and light stopped), `live-run.ts` `hide`; test hook `hiding`. Playtest: "step 1 s hidden".
  - e2e "hide": under the bed: hold E → hidden, can't walk, noise falls faster than the plain decay, nerve down by the rate; release → visible where you hid; bathtub prompt. Screenshot `area-hide.png`.
  - GDD §13 (hold E to hide), §8 A.
  - Done when: `pnpm test:smoke` and `pnpm test:ui` pass.
  - _Requirements: 9.1–9.5, 11.1 (hidden)_

- [ ] 10. Final check, frame time and log
  - Run `pnpm typecheck`, `pnpm test`, `pnpm validate:data`, `pnpm check:kit-boundary`, `pnpm check:palette`, `pnpm test:ui`, `pnpm test:smoke`, `pnpm test:smoke:dist`.
  - `test/perf/perf-area.spec.ts` (on demand) gains the tunnel, three lit rooms and the trail; report p95 frame time, textures after the area load, heap.
  - Coverage table below (each requirement against a test; list anything not covered).
  - `packages/horror-kit/README.md` rows (`explore/power`, `render/lit-only`, `run/house`); `.kiro/steering/structure.md` (new scene files); `docs/SPEC_QUEUE.md` row 4a done; `docs/KIRO_USAGE.md` row.
  - _Requirements: 12.1–12.5, all_

## Coverage (task 10)

To be filled in task 10.
