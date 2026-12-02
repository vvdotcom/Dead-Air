# Requirements: farmhouse-v2

Row 4a (**farmhouse-v2**) of `docs/SPEC_QUEUE.md`, `docs/IMPLEMENTATION_PLAN.md` §3 Phase 2. Draft for review.

## Introduction

The Phase 1 art redraws the Vance farmhouse: the nursery is now a **bathroom**, a **tunnel** is dug behind the broken cellar wall, the four character sheets are redrawn, and the Kid gets a van-window standoff picture. This spec wires that art in (positions follow the art: `docs/ART_NOTES_farmhouse_v5.json` is the source, and the data is updated to match) and adds the house's first rules:

- **Power.** The house is dark. The tape shows which fuse is blown; the player swaps in the spare, throws the main breaker on the same panel, then turns rooms on one switch at a time. Lit rooms drain the house's power; at 0 the house goes dark for the night. The run remembers which rooms are lit, for the combat spec (the Hat Man is weaker in a lit room and can't stand in one).
- **The blood trail.** The trail drawn on `bg_farm` is visible live only where light falls on it. On tape it is always there, and continues into the tunnel.
- **The body** in the cellar: a close-up caption, and a key that opens one locked hall door.
- **Hiding** under the bed and in the bathtub.

The rules are kit functions, unit-tested without Phaser, driven by Commands so the night replays. The existing standoff keeps working on the new art until `combat` (row 4c) replaces it.

Out of scope: the grid inventory and searching containers (4b; the other container rects in ART_NOTES wait for it), combat and the Hat Man's movement (4c), finishers (4d), the fifth door's rule and the reel (row 10), the edit bay (7).

Sources: `docs/IMPLEMENTATION_PLAN.md` §2.10, §3 Phase 2; `docs/ART_NOTES_farmhouse_v5.json`; `docs/GDD.md` §3 (Area), §4, §5, §7, §8 A, §13; `.kiro/steering/horror-feel.md`, `art-rules.md`, `performance.md`, `playtest.md`, `ip-guardrails.md`; `.kiro/specs/exploration/` (rooms, exits, hotspots, the camera light, close-ups); `.kiro/specs/standoff/` (pictures, the van visit). Data: `areas.json`, `puzzles.json` (`farmhouse-1`, `farmhouse-4`), `entities.json`, `items.json`, `game.json` (`player`, `meters`, `noise`, `explore`, `camcorder.light.maxPools`), `assets/sprites/anims.json`, `assets/audio/audio.json` (`fuse_in`, `light_cord_pull`, `lights_hum_loop`, `knock_x3`).

Glossary (terms from the exploration spec keep their meaning):
- **Panel:** the cellar fuse panel (`fuse-box`): three fuse slots and the main breaker.
- **Room light:** a rect light pool the size of the room's rect, on while the room is lit.
- **House power:** a meter (0–max) that lit rooms drain.
- **Lit-only patch:** a rect of the background whose blood-coloured pixels are drawn only where light falls; elsewhere they are drawn in the floor colour under them.
- **Hide spot:** an interactable the player can hide in by holding E.
- **Locked exit:** an exit with `requires` and a `key` item; its prompt shows while locked.

Numbers marked DRAFT are new data values for the human to confirm; every one is listed in the design (§10) and in the report.

## Requirement 1: the redrawn sheets and the Kid

**User story:** As a player, I want the characters to stand, crop and frame correctly on the new art, and the Kid to be one kid.

1. THE `game.json` `player.figure` SHALL be `[-23, -118, 56, 118]` and THE `entities.json` figures SHALL be `hat-man` `[-28, -150, 55, 150]`, `black-eyed-kids` `[-14, -75, 29, 75]`, `hitchhiker` `[-14, -112, 28, 112]`, each with a note saying where it was measured; THE assets test "the data figures match the PNGs" SHALL pass.
2. THE `player.lens` SHALL be re-measured on record frame 12 of the redrawn `player.png` and written with its measurement note.
3. THE player-facing text of the `black-eyed-kids` entity (name, standoff `short`, `want.text`, `lines`, `fieldGuide`) and the GDD SHALL speak of one Kid ("KID", "The Black-Eyed Kid"); the entity id SHALL stay `black-eyed-kids`, and the legend's own name in credits and `origin` SHALL stay as it is.
4. WHILE a character stands in a room shorter than its new figure, THE crop rule of exploration Req 2.6 SHALL use the new figure height.

## Requirement 2: the redrawn house

**User story:** As a designer, I want every position in `areas.json` to match the redrawn art, so prompts, captions and light sit on what is drawn.

1. THE farmhouse rooms, floors, exits, hall doors, the front door, hotspots and lights SHALL take their positions from `docs/ART_NOTES_farmhouse_v5.json`; an exit x already inside the measured range SHALL keep its value; a position that ART_NOTES does not give SHALL keep its current value or be measured on the art, with a note saying which.
2. THE room `nursery` SHALL be renamed `bathroom` everywhere in the data (room id, passages, the pull cord `cord-bathroom` with `light: "bathroom"`, puzzle `farmhouse-4`, the Hat Man's field guide, captions), and the GDD's nursery story beat (the dark room, the cord) SHALL move to the bathroom.
3. THE bathroom SHALL have a `mirror` hotspot (the medicine cabinet rect) whose live caption is a plain mirror and whose tape caption is `LEAVE HIM ONE DARK ROOM` (the tape art's writing); THE tape-only figure behind the shower curtain SHALL be a tape-only interactable in the bathtub rect, so the recorder sees it.
4. THE rooms SHALL be dark by default: the `lit` field SHALL be removed from the rooms and the schema, and no room SHALL get a light except by Req 5.
5. THE e2e tests SHALL read every position they walk to from the data, not from literals.

## Requirement 3: the tunnel

**User story:** As a player, I want to crawl through the broken cellar wall into the tunnel, so I can follow the trail to where the Hat Man waits.

1. THE farmhouse SHALL have a room `tunnel` on its own screen (`bg_tunnel.png` live, `bg_tunnel_tape.png` tape), with floor 640 and the walk span from ART_NOTES (`enter from left x` 100 to `black end from x` 1150).
2. THE cellar SHALL have an exit to the tunnel at the tunnel hole (ART_NOTES `tunnel-hole`), and the tunnel an exit back at its left end; both SHALL show a prompt with their own label (DRAFT `GO IN`, `GO BACK`) instead of the kind's.
3. WHEN the player takes either exit, THE game SHALL switch screens, backgrounds and ambience as for the attic (exploration Req 3.2), and the tunnel's textures SHALL be loaded with the area and removed when the Area scene shuts down.
4. THE tunnel SHALL record its black end (x 1150 to the right edge) and the stand point of the eyes in the tape art in the data, for combat to place the Hat Man; this spec SHALL place nothing there.

## Requirement 4: power, the fuse

**User story:** As a player, I want the tape to tell me which fuse is blown, so comparing live and tape gets the power back.

1. THE farmhouse SHALL have a `power` block naming the panel (`fuse-box`), the fuse item (`fuse`), the number of slots (3, from the panel's live state) and the blown slot (2, from `puzzles.json` `farmhouse-1` `replace-fuse:2`); a data test SHALL check that the blown slot equals the puzzle's.
2. WHEN the player uses the spare fuse at the panel, THE game SHALL open the panel close-up and ask for a slot (keys 1–3); WHEN a slot is chosen, THE game SHALL dispatch `useItem { itemId, on, at, slot }`.
3. WHEN the slot is the blown one, THE kit SHALL use up the fuse, mark the fuse fixed, log it with the `power` source, and THE game SHALL play `fuse_in`.
4. IF the slot is not the blown one, THEN THE kit SHALL refuse the use with a reason, keep the fuse, and THE game SHALL show the `cantUse` caption (DRAFT: no other cost).
5. IF `useItem` names the panel without a slot, THEN THE kit SHALL refuse it.

## Requirement 5: power, the breaker and the room lights

**User story:** As a player, I want to light the house room by room, so I choose which room stays dark.

1. WHILE the fuse is fixed and the breaker is off, THE panel's prompt SHALL read the breaker label (DRAFT `BREAKER`), and WHEN the player presses E there, THE game SHALL dispatch `throwBreaker { at }`; THE kit SHALL refuse it unless the panel is in reach and the fuse is fixed, and SHALL otherwise turn the breaker on and log it.
2. WHEN the player uses a hotspot with `light: <room>` (a wall switch, the bathroom pull cord), THE kit SHALL toggle that room's light IF the breaker is on and the house power is above 0, and SHALL otherwise refuse with a reason; THE game SHALL show the refusal as a caption (DRAFT `NO POWER`) and play `light_cord_pull` for the cord.
3. THE run SHALL keep the list of lit rooms, and THE kit SHALL export `roomLit(state, roomId)` (allocation-free) for later rules; THE test hook SHALL show the lit rooms, the fuse, the breaker and the house power.
4. WHILE a room is lit, THE camcorder filter SHALL apply a rect light pool the size of the room's rect (ramp and strip from `power.roomLight`, DRAFT `LIGHT`, 2) on that room's screen; THE game SHALL update the pools when a light changes, without waiting for a screen change.
5. WHILE at least one room is lit, THE game SHALL play `lights_hum_loop` (`areas.json` `sfx.litRoomsLayer`) under the ambience, and SHALL stop it when none is.
6. THE number of pools that can be on at once on any screen (the area's lights, every switchable room on it and the camera light) SHALL be at most `camcorder.light.maxPools`; a data test SHALL check it.

## Requirement 6: house power

**User story:** As a player, I want lights left on to cost something, so lighting the whole house is a choice.

1. WHEN the run parks at an area with a `power` block, THE kit SHALL set the house power to `power.start` (DRAFT 100) with the fuse not fixed, the breaker off and no room lit; WHEN it walks back from the van, THE kit SHALL change none of them.
2. WHILE at least one room is lit, each clock step SHALL drain the house power by `power.drainPerLitRoomPerSecond` (DRAFT 0.1) times the number of lit rooms, logged with its source, in the area and in the van.
3. WHEN the house power reaches 0, THE kit SHALL turn every room off and log it once; THE game SHALL show a caption (DRAFT `THE LIGHTS DIE`) and the switches SHALL refuse from then on for the night.
4. THE house power SHALL have no on-screen meter in the game (the UI is diegetic: the lights are the meter); THE playtest debug panel and the run log SHALL show it.

## Requirement 7: the blood trail

**User story:** As a player, I want the trail to appear only in my light, so following it means pointing the camera light at the floor.

1. THE farmhouse SHALL list the trail as lit-only patches (rect, room, the trail's source colours, the colour drawn in its place), measured on `bg_farm.png` (design §3.1).
2. WHILE the view is live, THE camcorder filter SHALL draw a patch pixel of a trail colour in the patch's hidden colour, unless light falls on it: a room light or any other rect or circle pool hits it, or the camera light's cone covers its x (from the lens to the cone's length, in the facing direction) and its clip contains the pixel (DRAFT rule: the camera light lands on the floor ahead).
3. WHILE the view is tape, THE trail SHALL be drawn as it is in the art (with the drag marks to the tunnel hole and in the tunnel).
4. THE kit SHALL have a pure reference function for the rule, and THE e2e test SHALL compare a trail pixel on the canvas with it, light off and light on.
5. THE rule SHALL run on the GPU in the existing filter pass (no new full-screen pass, no per-pixel JavaScript per frame).

## Requirement 8: the body and the key

**User story:** As a player, I want to find a key on the body, so the house opens up as I go deeper.

1. THE cellar SHALL have the hotspot `the-body` (ART_NOTES rect); WHEN the player presses E there, THE game SHALL open the close-up overlay with the body's caption for the current view (DRAFT text) instead of an image, and E or Esc SHALL close it.
2. WHEN the body is looked at for the first time, THE kit SHALL give its item (`gives`, DRAFT `house-key`) once, record that the body was searched, and log it; `inventory-loot` (4b) SHALL replace `gives` with its loot table.
3. THE item `house-key` (DRAFT) SHALL be in `items.json` with the existing `key` icon and no price.
4. ONE live hall door SHALL be a locked exit (`requires` an unlock id, `key: "house-key"`, DRAFT: door 4 to the closet, see the design's Q1); WHILE the player stands at it, THE game SHALL show `LOCKED` without the key and `UNLOCK` with it (DRAFT labels).
5. WHEN the player presses E at a locked exit with its key carried, THE game SHALL dispatch `unlockExit { to, at }`; THE kit SHALL refuse it unless the exit is in reach, locked and its key carried, and SHALL otherwise add the unlock id to `explore.unlocked` and log it; from then on THE exit SHALL work as an open exit (exploration Req 3.3).
6. Exits with `requires` and no `key` (the fifth door) SHALL stay invisible, as today.

## Requirement 9: hiding

**User story:** As a player, I want to hide under the bed or in the bathtub, so I can wait for something to pass at a Nerve cost.

1. THE farmhouse SHALL have the hide spots `under-the-bed` (bedroom) and `bathtub` (bathroom) with their ART_NOTES rects; THE kit SHALL list them as hotspots of kind `hide`, with the prompt label DRAFT `HIDE`.
2. WHILE the player holds E at a hide spot, THE player SHALL be hidden: the sprite and the viewfinder corners are not drawn, walking, running, recording, the camera light and item use are off, and each clock step's `tick` SHALL carry `hide: <spot id>`.
3. WHEN the player starts hiding while recording, THE recording SHALL stop (the tick has no `record`); THE kit SHALL refuse a tick with both `hide` and `record` or `light`, or whose pose is not within reach of the spot.
4. WHILE hidden, each clock step SHALL lower Noise by `hide.noisePerSecond` (DRAFT 1, on top of the normal decay) and Nerve by `hide.nervePerSecond` (DRAFT 0.05), logged with their sources.
5. WHEN the player releases E, THE player SHALL come out where they hid; THE kit SHALL log hiding and coming out once each, and keep the hide spot in `explore.hiding` while hidden (null otherwise).

## Requirement 10: the standoff on the new art

**User story:** As a player, I want the Kid's standoff to keep working, at the door and at the van window, until combat replaces it.

1. THE entity schema SHALL allow `standoffScenes` keyed by where the standoff opens (`van`), each with the shape of `standoffScene`; THE game SHALL use `standoffScenes[where]` when there is one, else `standoffScene`.
2. THE Kid SHALL have `standoffScenes.van` = `so_black-eyed-kids-van.png` / sheet `standoff-black-eyed-kids-van` (800×500, 4 frames), with its sheet and animation in `anims.json`; THE standoff assets test SHALL check it as it checks the door picture.
3. THE load plan SHALL load the van picture for each `parking[].vanVisits` entity.
4. THE existing standoff e2e tests SHALL pass on the new art (the door picture at the front door, the van picture at the van).

## Requirement 11: hooks, test hook and playtest

**User story:** As the developer of combat and the loot spec, I want the new state and events exposed, so I can build on them without touching this scene.

1. THE game SHALL emit area events `powerChanged { fuse, breaker, lit, power }` WHEN any of them changes, `hidden { spot | null }` WHEN hiding starts or ends, and `exitUnlocked { to }`; THE test hook SHALL count them (`version` 5).
2. THE playtest area panel SHALL show the fuse, the breaker, the lit rooms, the house power and hiding, and SHALL offer the new Commands (fuse with a slot, `throwBreaker`, the switches, `unlockExit`, a tick with `hide`); the debug panel SHALL show the power meter with its cost per step.
3. WHEN any panel action runs, THE log SHALL show its numbers with `src`, as for every Command.

## Requirement 12: checks

1. `pnpm typecheck`, `pnpm test`, `pnpm validate:data`, `pnpm check:kit-boundary`, `pnpm check:palette`, `pnpm test:ui`, `pnpm test:smoke` and `pnpm test:smoke:dist` SHALL pass after the last task, and the game SHALL be playable at `/` after every task.
2. THE kit SHALL name no DEAD AIR room, item or entity; tests SHALL use the kit fixtures.
3. THE per-frame code SHALL allocate nothing (exploration Req 14.1), including the room pools, the lit-only patches and the hide state.
4. THE `test/perf/perf-area.spec.ts` run SHALL report p95 frame time, textures after the area load (now with the tunnel and the closet) and heap, against `performance.md`.
5. THE GDD (§3 Area, §4, §7, §8 A, §13) SHALL describe the new rules in the task that adds them, and `docs/KIRO_USAGE.md` SHALL get a row for this spec.
