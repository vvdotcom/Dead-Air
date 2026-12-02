# Requirements: exploration

Row 4 (**exploration**) of `docs/SPEC_QUEUE.md`, scoped to the Nov 16 slice: the Vance farmhouse, night A. Draft for review.

## Introduction

The player walks the farmhouse cutaway (`bg_farm` / `bg_farm_tape`) with the camcorder on their shoulder: through the rooms and floors of `areas.json`, up and down the stairs, up the ladder to the attic, and out to the van. Recording films what is inside a **viewfinder rectangle** that points the way the camera faces, so turning round while recording (walking backwards) matters. The camera light lights a hard-edged cone and drains the battery. Interactables have a live and a tape state; some open a close-up, some can be picked up into a carried list, and the rest report that they were used, for the rows that give them a rule.

The rules are kit functions (rooms, exits, walker, viewfinder, light, scene objects, carried list), unit-tested without Phaser. The run gets the player's pose once per real second inside the `tick` Command, so a recorded clip holds what the viewfinder really saw and the same Commands replay the same night. A new **Area** scene replaces the Sandbox as the scene the game opens on; the Sandbox stays behind a dev key.

Out of scope (their own rows): the standoff (5), the viewfinder shot (6), the edit bay and its playback tools (7), the gear grid and the van stations (8), the scene flow beyond the area and the van (9), the fuse box, the fifth door, the reel, the room lights and the Hat Man's movement (10). This spec leaves hooks for them (Req 10).

Sources: `docs/GDD.md` §3 (Park, Area), §4 (Battery, Noise), §4a (signal), §5 (live vs tape, the viewfinder rectangle), §8 Night A, §13 (controls, walk speed); `docs/ART_BIBLE.md` (Light); `.kiro/steering/horror-feel.md`, `art-rules.md`, `performance.md`, `playtest.md`; `.kiro/specs/tape-core/design.md` §10 (what exploration passes the recorder); `.kiro/specs/camcorder-view/design.md` D3, §13; concept frame `assets/concept/04_farmhouse.png`. Data: `areas.json` (rooms, floors, exits, interactables, signal, parking), `puzzles.json` (steps the interactables name), `items.json`, `entities.json` (`hat-man`), `game.json` (`player`, `noise`, `meters.battery.drainPerSecond`, `camcorder`), `assets/sprites/anims.json` (`player-walk-record-back`, `props` doorways, `hatman-idle`), `assets/inspect/*`, `assets/ui/icons/*`.

Glossary:
- **Screen:** one background pair (live + tape). The farmhouse has two the player can reach in this slice: the cutaway (`bg_farm`) and the attic (`bg_attic`). The closet (`bg_closet`) is behind the fifth door (row 10).
- **Room:** an `areas.json` room: a rect on its screen and a floor line (`floor`, the y of the feet).
- **Passage:** an exit between two rooms on the same floor of the same screen; the player walks through it.
- **Exit:** an exit with a kind (`stairs`, `ladder`, `door`, `van`); the player takes it with a key at its x.
- **Pose:** `{ room, x, facing, gait }`: where the player stands, which way the camera points, and whether they stand, walk or run.
- **Facing:** the way the camera points. While recording it can differ from the way the player walks.
- **Figure:** the visible box of a character sprite relative to its feet, measured from the PNG (not the frame size).
- **Viewfinder rectangle:** the part of the screen the camera films, in background pixels.
- **Hotspot:** an interactable with a rect or circle that the player can use live.
- **Carried list:** the items the player has on them, with counts.

Numbers marked DRAFT are new data values for the human to confirm. Every one is listed in the design (§3) and in the report.

## Requirement 1: data and schemas

**User story:** As a designer, I want rooms, exits, placements and the exploration tuning in the data files, so I can move a staircase or slow the walk without touching code.

1. THE `areas.json` rooms SHALL list their exits as objects `{ to, kind?, x?, landing?, prop?, requires? }`; an exit without `kind` SHALL be a passage, and an exit with a kind SHALL name the x where it is taken.
2. THE `areas.json` farmhouse SHALL name its entry pose (room, x, facing), its placed entities (entity, room, x, facing, live state) and its light pools; rooms without a rect (the attic) SHALL name their walk span and floor.
3. THE `game.json` SHALL hold the exploration tuning in `explore` (run speed, reach, viewfinder, camera light, prompts, inspect, carried list, labels, the first scene) and the player's figure, lens point, run speed and walk-record-back animation in `player`; `entities.json` SHALL hold each placed entity's figure.
4. THE kit schemas SHALL validate `rooms`, `exits`, `entry`, `placements`, `lights` and `explore`, and `pnpm validate:data` SHALL exit 0.
5. THE data tests SHALL check that every exit names an existing room, that every non-van exit has a matching exit back, that every `prop` is an animation in `anims.json`, that every placed entity has a sprite and a figure, that every `pickup` names an item in `items.json`, and that every `inspect` file exists in `assets/inspect`.
6. IF a room, exit or placement in the data is invalid, THEN THE game SHALL show the boot error overlay naming the file and JSON path, and SHALL not start the Area scene.

## Requirement 2: rooms, floors and walking

**User story:** As a player, I want to walk and run through the house, so moving around costs time and makes noise the way the GDD says.

1. WHILE the player holds A/D or ←/→, THE player SHALL walk at `player.walkPxPerSecond`; WHILE Shift is also held and the player is not recording, THE player SHALL run at `player.runPxPerSecond` (DRAFT) with the walk animation sped up by the same ratio.
2. THE player's feet SHALL stand on the current room's `floor`, and THE player's x SHALL stay inside the walk span of the rooms joined by passages on that floor, inset by half the player's figure width.
3. WHEN the player's x crosses from one room's rect into another's through a passage, THE game SHALL make that room the current room without a key press; a wall between two rooms without a passage SHALL stop the player.
4. THE kit SHALL give the room under a pose with a function that allocates nothing, so the scene can call it every frame.
5. WHILE the player walks or runs, each live clock step SHALL add `noise.walk` or `noise.run` to Noise, on top of the recording noise when recording.
6. WHILE a character stands in a room whose rect is shorter than its figure (the cellar is 92 px, the player 131 px), THE game SHALL crop the sprite at the room's top edge, so it never draws over the floor above (DRAFT rule, see the design's open questions).

## Requirement 3: exits, screens and the van

**User story:** As a player, I want stairs, a ladder and the way back to the van, so the house has floors and I can leave.

1. WHILE the player stands within `explore.reachPx` of a stairs or ladder exit, THE game SHALL show its prompt (`UP` / `DOWN` from `explore.labels`); WHEN the player presses W/↑ (up) or S/↓ (down) or E there, THE game SHALL dispatch `takeExit` and put the player in the target room at the exit's `landing` x.
2. WHEN an exit leads to a room on another screen (the hall ladder to the attic), THE game SHALL show that screen's live or tape background and its own ambience, and back on the cutaway SHALL show the cutaway again; both screens SHALL be loaded with the area and removed from the texture and audio caches when the Area scene shuts down (`performance.md` rule 1).
3. IF an exit has `requires` and the run has not unlocked it (the closet door, row 10), THEN THE game SHALL show no prompt and THE kit SHALL refuse `takeExit` with the reason.
4. WHEN the player stands within reach of the `van` exit (the porch's yard edge) and presses Tab, THE game SHALL dispatch `walkToVan`; WHILE the run is in the van phase, THE game SHALL show the van placeholder (row 8 owns the van), and WHEN the player presses Tab there, THE game SHALL dispatch `walkToArea` and put the player at the van exit.
5. WHEN the run parks, THE kit SHALL enter the area phase before it charges the walk from the van, so the walk-in is logged as area time; WHEN the run walks back from the van, THE kit SHALL also enter the area first. The cost (`parking[].walkSeconds`) SHALL not change.
6. THE `takeExit` Command SHALL be refused unless the pose it carries is within reach of the exit, in the exit's room, in the area phase.

## Requirement 4: facing and turning while recording

**User story:** As a player, I want to keep the camera on something while I back away from it, so I can film behind me (the fifth door needs it, row 10).

1. WHILE the player is not recording, pressing the opposite direction SHALL play the turn (`player-turn`) and then walk, as the Sandbox does today.
2. WHILE the player is recording, THE facing SHALL stay where it is: walking toward the facing SHALL play `player-walk-record`, and walking away from it SHALL play `player-walk-record-back` and move the player backwards at walk speed.
3. WHEN the player presses Q, THE player SHALL turn round in place (the turn animation, no movement), whether recording or not, and the recording SHALL go on.
4. THE walker SHALL report the facing, the move direction and the animation role, and SHALL mirror `player-walk-record-back` from the way its frames face (`player.walkRecordBackFacing`, DRAFT `left`).
5. THE walker SHALL allocate nothing per call.

## Requirement 5: the viewfinder rectangle

**User story:** As a player, I want the camera to film what it points at, so what I record depends on where I stand and which way I face.

1. THE kit SHALL compute the viewfinder rectangle from the pose: it starts at the lens point (`player.lens`, DRAFT, measured from the record frames, mirrored with the facing), extends `explore.viewfinder.width` px in the facing direction, is `explore.viewfinder.height` px high centred on the lens, and is clipped to the current room's rect (rooms without a rect: the screen).
2. WHILE the view is live and the player is in the area, THE game SHALL draw the viewfinder rectangle's corners in the overlay (C1 while REC is lit, T2 otherwise, keys in `explore.viewfinder`), following the facing every frame.
3. WHEN a recording step runs with a pose, THE kit SHALL pass that rectangle and the scene objects of the current screen to the recorder, so the clip's samples hold the tape state of every object inside it.
4. THE kit SHALL report, allocation-free, which entities are inside the viewfinder rectangle for a pose, counting entities that are invisible live (the camera sees what is there).

## Requirement 6: the camera light

**User story:** As a player, I want a light I can switch on, so I can see into dark rooms at a battery cost.

1. WHEN the player presses F in the area, THE camera light SHALL toggle; WHILE it is on, THE camcorder filter SHALL apply one more light pool: a cone from the lens in the facing direction (ramp, strip, half angle and length from `explore.cameraLight`, DRAFT), clipped to the current room's rect.
2. A light pool SHALL take an optional `clip` rect; THE reference function and the filter SHALL step a pixel only if it is inside both the shape and the clip.
3. WHEN a live clock step has the light on for at least `explore.cameraLight.heldFraction` of it (DRAFT, the same rule as Record), THE kit SHALL charge `meters.battery.drainPerSecond.light` for that step, on top of the recording drain when recording.
4. IF the battery is 0, THEN THE light SHALL go off and THE kit SHALL log the refusal once, as it does for Record.
5. WHEN the player leaves the area (van, phase change), THE light SHALL go off.

## Requirement 7: the pose in the run

**User story:** As a developer, I want the run to know where the player stood each second, so recording, signal and replay use the real position.

1. THE `tick` Command SHALL take an optional `at` (pose) and an optional `light` flag; WHEN `at` is present, THE kit SHALL check that the room is a room of the call area and that x lies in its walk span, and SHALL refuse the tick otherwise.
2. WHEN a tick with `at` runs, THE kit SHALL store the pose in `RunState.explore`, SHALL log one entry when the room changed since the last pose, and SHALL set the run's location to the signal spot under the pose (a spot whose `room`, or whose `where` naming a room, is the current room and whose rect spans the pose's x), else to the area.
3. WHEN a recording step has a pose, THE recorder SHALL get the viewfinder rectangle and scene objects of Req 5.3 instead of the full frame; WHEN it has none (the playtest without the panel, the Sandbox), THE kit SHALL record as today.
4. WHEN the recorder reports `firstSeen` for an entity, THE kit SHALL log it with the entity, the clip and the sample, so the clip lists the entity (`entity-kept`, with exposure) and the scene can react.
5. THE same Commands SHALL give the same run state on replay (`runAll`), including the pose, the light and the clips' seen objects.
6. WHEN `takeExit`, `interact` or `useItem` is accepted, THE kit SHALL close an open recording as every other non-tick Command does (camcorder-view D6).

## Requirement 8: interactables, live and tape

**User story:** As a player, I want to look at things and see the truth on tape, so the house holds clues.

1. THE kit SHALL list the hotspots of a room: interactables of that room with a rect or circle that are interactive live (`isInteractive`), each with its kind: `take` (has `pickup`), `look` with a close-up (has `inspect`), `look` with a caption (a text live state), or `use` (has `light`, `banish`, `use` or `standoff`).
2. WHILE the player stands within reach of a hotspot, THE game SHALL show one prompt (`E` and the kind's label) above it; if several are in reach, the nearest by x SHALL win.
3. WHEN the player presses E at a hotspot, THE game SHALL dispatch `interact { id, at }`; THE kit SHALL refuse it unless the hotspot is in the pose's room and within reach.
4. WHEN a `look` hotspot has a close-up, THE game SHALL show the close-up for the current view (the tape image in tape view when there is one, else the live image) at `explore.inspect.scale` in the overlay, and E or Esc SHALL close it; WHEN it has a caption, THE game SHALL show the state text of the current view under the prompt for `explore.caption.seconds` (DRAFT).
5. WHILE a close-up is open, THE player SHALL not move, and the live clock SHALL keep running.
6. WHEN a `use` hotspot is used, THE kit SHALL log it with the interactable id and its keys (`light`, `banish`, `standoff`, `use`) and change nothing else (the rows that own them add the rule).
7. WHILE the view is tape (the dev key T), THE game SHALL draw each placed entity's tape state (the Hat Man in the bedroom, DRAFT from concept 04), and WHILE the view is live it SHALL draw its live state (none for the Hat Man in this slice).

## Requirement 9: pickup and the carried list

**User story:** As a player, I want to pick things up and see what I carry, so items found in the house can be used later.

1. WHEN a `take` hotspot is used, THE kit SHALL add one of its `pickup` item to the run's inventory, add the interactable to `RunState.explore.taken`, and log both; a taken interactable SHALL no longer be a hotspot or a scene object.
2. THE kit SHALL build the carried list from the run: one entry per item with a count above 0, in `items.json` order, with the item's id, name, icon, slots, count and whether it is fixed; the list SHALL be the model van-hq (row 8) uses for its grid.
3. WHEN the carried list changes, and WHILE the player holds I, THE game SHALL show it as a strip (item icon from `assets/ui/icons`, count) at `explore.carried` (DRAFT), for `explore.carried.showSeconds` after a change.
4. WHEN the player presses 1–9, THE game SHALL use the carried item in that position: on the hotspot in reach (`useItem { itemId, on, at }`), else on the player (`useItem { itemId }`, today's rule: coffee gives Nerve).
5. WHEN `useItem` has `on`, THE kit SHALL refuse it unless the item is carried and the hotspot is in reach, and SHALL otherwise log the use and change nothing else (row 10 adds what the fuse box does with a fuse).
6. THE farmhouse SHALL have one pickup reachable in this slice (DRAFT: a spare fuse in the kitchen, item `fuse`; see the design's open questions).

## Requirement 10: hooks for the later rows

**User story:** As the developer of the standoff, the shot and the farmhouse glue, I want events from exploration, so I can add rules without changing this scene.

1. THE game SHALL emit typed area events: `roomEntered { room, from }` WHEN the current room changes; `entityFramed { entity, framed, filming }` WHEN an entity enters or leaves the viewfinder rectangle or recording starts or stops while it is framed; `entitySeenOnTape { entity, clip, sample }` WHEN the kit logs a `firstSeen`; `interacted { id, kind }` WHEN `interact` is accepted; `itemUsed { item, on }` WHEN `useItem` is accepted.
2. THE area events SHALL be emitted by `scenes/area-events.ts` with `on(type, cb)` returning a remover, and per-area glue in `src/areas/` (row 10) SHALL be able to subscribe without editing the Area scene.
3. THE test hook SHALL count each event type, so the e2e test can check them.

## Requirement 11: the Area scene

**User story:** As a player, I want the game to open on the farmhouse, so the slice is the game, not a viewer.

1. WHEN Boot finishes, THE game SHALL start the scene named in `game.json` `explore.firstScene` (`area`); WHEN the page URL has `?scene=sandbox`, THE game SHALL start the Sandbox instead.
2. THE Area scene SHALL run a real kit run (`newRun(explore.start.seed)`, `pickCall`, `debugJump('park')`, `park` at `explore.start.parking`) and put the player at the area's entry pose.
3. THE Area scene SHALL use the camcorder view of camcorder-view (filter, OSD, tape FX, Static bursts), the live clock with held Record, and the signal spot under the player for the OSD bars.
4. WHEN the developer presses F2, THE game SHALL switch between the Area scene and the Sandbox (each starts a fresh run); T SHALL toggle live/tape and F9 the scale mode in both.
5. WHEN the clock reaches the end of the night or Nerve reaches 0, THE Area scene SHALL follow the run's phase (sell placeholder or van placeholder) and SHALL never stop on an error.
6. THE game SHALL stay playable at `/` after every task: Boot, then the Area scene (from task 6 on; the Sandbox before), with movement, Record and F9 working.

## Requirement 12: the OSD signal outline

**User story:** As a player, I want the signal bars to read over the farm's moon.

1. THE OSD signal bars and label SHALL have the same 1-px K outline as the date stamp (`camcorder.osd.signal.outline`, from the stamp's outline width), in live view, on every background.

## Requirement 13: the playtest panel

**User story:** As a designer, I want to play exploration in the playtest page with its costs shown.

1. THE playtest page SHALL register an `area` panel that replaces the stub for every area; for an area with rooms it SHALL add: the pose (room, x, facing, gait), exits from the current room with their `takeExit` buttons, the hotspots of the room with their `interact` buttons, the carried list with `useItem` buttons, and a "light on" toggle next to "REC held" so live ticks carry `light: true` and the pose.
2. Every button SHALL dispatch a Command, so it appears in the input list, the event log and the exported run log; costs SHALL show in the debug panel (battery from the light, noise from the gait).
3. `pnpm test:ui` SHALL pass with a farmhouse case: walk to the porch spot, take the stairs, pick up the spare fuse, film the Hat Man with the light on, and see an `entity-kept` clip with its costs in the log.

## Requirement 14: budgets and boundaries

1. THE Area scene `update()` SHALL allocate nothing per frame: the walker, the pose, the viewfinder rect, the light pool, the framed set and the prompt reuse their objects.
2. THE Area scene SHALL load only the call area's files (its screens' backgrounds, its placed entities' sheets, its exit props, its close-ups, its ambience loops, the item icons) and SHALL remove them on shutdown, except the Boot set.
3. THE kit code SHALL name no DEAD AIR asset, area, room, item or entity (`check:kit-boundary`); kit tests SHALL use generic fixtures.
4. THE smoke tests SHALL pass with no console errors or warnings and SHALL save screenshots of the Area scene (cutaway live and tape, the attic, the light on, a close-up, the carried strip); the existing Sandbox tests SHALL still pass (opened with `?scene=sandbox`).
5. THE final task SHALL report the p95 frame time of the Area scene over 60 s (walking, recording, light on, both screens) with Chrome CPU throttled 4×, and the texture memory after the area load.
