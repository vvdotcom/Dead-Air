# Design: exploration

Requirements: `requirements.md` (this folder). Row 4 of `docs/SPEC_QUEUE.md`, Nov 16 slice (Vance farmhouse, night A).

## 1. Overview

```mermaid
flowchart LR
  data[areas.json rooms, exits, entry, placements, lights<br/>game.json explore, player<br/>entities.json figure] --> map[kit explore/area-map.ts]
  map --> walker[kit actor/side-walker.ts]
  map --> vf[kit explore/viewfinder.ts]
  map --> hs[kit explore/hotspots.ts]
  map --> so[kit explore/scene-objects.ts]
  vf --> light[kit explore/camera-light.ts]
  scene[game scenes/area.ts] --> walker
  scene -->|tick at, light, record| run[kit run: live-pose.ts, live-record.ts]
  scene -->|takeExit, interact, useItem| run
  run --> rec[kit tape/recorder.ts]
  so --> rec
  vf --> rec
  run --> carried[kit explore/carried.ts]
  scene --> events[game scenes/area-events.ts]
  events --> later[rows 5, 6, 10: src/areas/*.ts]
```

The scene moves the player every frame with kit functions (walker, room under the feet, exits and hotspots in reach, viewfinder rectangle, light cone). Once per real second the live clock sends `tick { steps: 1, record?, light?, at }` with the pose; the kit charges the step (gait noise, light drain, recording), records the viewfinder's scene objects, logs room changes and `firstSeen`, and sets the signal location. Exits, hotspots and item use are Commands carrying the pose, so the kit checks reach itself and replay needs nothing but the Command list.

## 2. Decisions

| # | Decision | Why |
|---|---|---|
| D1 | The pose travels in the `tick` Command (`at`), once per real second, and in `takeExit` / `interact` / `useItem`. Movement inside a second is the scene's business. | Every input is a Command (0p), so replay and the exported log hold where the player stood. One pose per step matches the recorder's step (40 samples of one frame). A Command per frame would flood the log. |
| D2 | Passages are walked through; only `stairs`, `ladder`, `door` and `van` exits need a key. The room under the feet comes from x (`roomAt`). | `areas.json` lists plain neighbours without a kind (`"hall"`), kinds only for stairs, ladder, doors. Walking through a doorway with a key press would be slower and unlike the concept frame. |
| D3 | Exits become objects (`{ to, kind?, x?, landing?, prop?, requires? }`). The strings carried no x, and no code reads them yet. | An exit needs a place on the floor. Objects are validated by the schema; `"closet:door-?"` becomes `{ "to": "closet", "kind": "door", "requires": "closet" }`. |
| D4 | While recording, the facing is locked: walking against it walks backwards (`player-walk-record-back`); Q turns in place at any time (`player-turn`). Not recording, the opposite direction turns first, as today. | GDD §13 "Turn around while recording: Q" and §8 the fifth door ("recording, facing backwards"). Without the lock, the only way to film behind you would be to turn, which breaks the puzzle. |
| D5 | The viewfinder rectangle starts at the lens, extends in the facing direction, and is clipped to the current room's rect. | You can't film through walls; a room is the unit the GDD talks about ("one room closer"). The clip also keeps the Hat Man in the bedroom out of a hall shot. |
| D6 | The camera light is one more light pool: a cone from the lens, clipped to the room's rect. `LightPool` gets an optional `clip` rect (12 floats per pool instead of 8). | camcorder-view D3 planned the cone as a pool. Without a clip the cone leaks through the floor above (a ±12° cone over 320 px spreads ±68 px; rooms are 162 px high). |
| D7 | Light drain and gait noise are per-step extras in `advance` (`perStep`), added to the activity's own rates: record + light drains 0.5 + 0.3 per real second; walking while recording adds `noise.walk` to `noise.recordPerSecond`. DRAFT rule. | GDD §4 lists recording and the camera light as separate battery costs, and noise.walk/run as separate noise sources. Adding them keeps one rule per source. |
| D8 | The light counts for a step when it was on for at least `explore.cameraLight.heldFraction` (DRAFT 0.5) of it, like Record. | A light flicked off just before the tick would otherwise be free. Same code path as `heldEnough`. |
| D9 | `park` and `walkToArea` enter the area phase before charging the walk (Req 3.5). The scene shows the player arriving at the porch's yard edge; the van stays off screen down the drive. | The user brief: "walking from the van parking spot to the porch counts as part of the area". The cutaway has no ground the player can walk from the left yard to the porch (the house fills x 330–1130 and the left yard is the van's width). The costs and the playtest stay the same. Open question Q1 has the walkable-yard alternative. |
| D10 | Hotspot kinds come from data keys: `pickup` → take, `inspect` → look (close-up), text live state → look (caption), `light` / `banish` / `use` / `standoff` → use (logged, no rule). | No new data per interactable; the rows that own switches, the cord, the projector and the front door add their rule later. |
| D11 | The carried list is the run's `inventory` (bought at dusk and picked up), shown as icons from `assets/ui/icons` (the item's `icon`, 7×7 cells drawn at 28 px). The 72-px `assets/items/*.png` stay for the van grid. | The 72-px item art is too big for a strip, and halving pixel art drops pixels. The icons are C1 line art, already in the palette. Row 8 decides what stays in the van. |
| D12 | Placed entities are scene objects with bounds from their figure (measured from the PNG), live state from the placement, tape state `{ facingLens: true }`. The Hat Man stands still in this slice. | GDD §5: on tape an entity is present and faces the lens. His rule (moves when unobserved) belongs to rows 6 and 10; they get `entityFramed`. |
| D13 | Area events are a small typed emitter in the game (`scenes/area-events.ts`); the event types live in the kit (`explore/events.ts`). | Rows 5, 6 and 10 subscribe from `src/areas/*.ts` without editing the scene; the types stay generic for the kit. |
| D14 | Boot starts `explore.firstScene` (`area`); `?scene=sandbox` or F2 opens the Sandbox. The Sandbox keeps its own run and keys (1, 2, B). | The brief: the Area scene replaces the Sandbox, which stays reachable by a dev key. The URL switch keeps the existing Sandbox e2e tests and `test:smoke` as they are. |
| D15 | Short rooms crop the sprite at the room's top edge (`setCrop`, checked in Context7). DRAFT rule. | The cellar is 92 px high and the player 131 px; without a crop the head draws over the living-room floor. Open question Q4. |
| D16 | The Area scene's run setup is `newRun`, `pickCall`, `debugJump('park')`, `park`. | Rows 8–9 own Dusk and the drive; `debugJump` is the playtest's own way in, and `park` is the real Command. |

## 3. Data

### 3.1 `areas.json` (farmhouse)

Rooms keep `id`, `rect`, `floor`, `lit`, `background`, `note`, `ambience`; `exits` become objects. Exit x positions are measured on `bg_farm` in task 1 (listed in the commit message); values below marked `DRAFT?` don't exist yet.

```jsonc
{ "id": "living", "rect": [630, 428, 490, 162], "floor": 590, "lit": false,
  "exits": [
    { "to": "kitchen" },                                     // passage
    { "to": "porch", "note": "through the front door" },     // passage (floor 590 -> 584)
    { "to": "hall", "kind": "stairs", "x": "DRAFT?", "landing": "DRAFT?", "prop": "doorway-stairs-up" }
  ] }
{ "id": "hall", "exits": [
    { "to": "nursery" }, { "to": "bedroom" },
    { "to": "living", "kind": "stairs", "x": "DRAFT?", "landing": "DRAFT?", "prop": "doorway-stairs-down" },
    { "to": "closet", "kind": "door", "x": 785, "landing": "DRAFT?", "requires": "closet" },   // tape door 4 centre (760 + 50/2)
    { "to": "attic", "kind": "ladder", "x": "DRAFT?", "landing": "DRAFT?" } ] }
{ "id": "kitchen", "exits": [ { "to": "living" }, { "to": "cellar", "kind": "stairs", "x": "DRAFT?", "landing": "DRAFT?", "prop": "doorway-stairs-down" } ] }
{ "id": "cellar",  "exits": [ { "to": "kitchen", "kind": "stairs", "x": "DRAFT?", "landing": "DRAFT?", "prop": "doorway-stairs-up" } ] }
{ "id": "porch",   "exits": [ { "to": "living" }, { "kind": "van", "x": "DRAFT? (right edge, about 1250)" } ] }
{ "id": "attic", "rect": null, "walk": ["DRAFT?", "DRAFT?"], "floor": "DRAFT?",
  "exits": [ { "to": "hall", "kind": "ladder", "x": "DRAFT? (the hatch, about 330)", "landing": "DRAFT?" } ] }
```

New farmhouse keys:

```jsonc
"entry": { "room": "porch", "x": "DRAFT? (about 1240)", "facing": "left" },
"placements": [
  { "entity": "hat-man", "room": "bedroom", "x": 1020, "facing": "left", "live": null,
    "note": "DRAFT from concept/04_farmhouse.png (\"NOT HERE LIVE\"). Stands still until row 10 gives him his rule." }
],
"lights": [ { "note": "DRAFT, copied from game.json sandbox farm entry: the porch bulb", "ramp": "LIGHT", "strip": 2, "circle": [1190, 470, 70] } ]
```

Interactable additions: `"pickup": "<item id>"` (the spare fuse, DRAFT content, Q6):

```jsonc
{ "id": "spare-fuse", "room": "kitchen", "rect": "DRAFT? (on the counter, about [400, 504, 16, 12])", "live": "a spare fuse in a saucer", "pickup": "fuse",
  "note": "DRAFT: where the fuse for farmhouse-1 comes from (GDD §8 A doesn't say)." }
```

Signal spots: the `porch` spot's `where` is a room id; the `attic window` spot has `"room": "attic"`. Rule (Req 7.2): a spot is under the pose when its room is the pose's room and its rect spans x (y is ignored, so the attic window spot works for a player standing below it). DRAFT rule, Q5.

### 3.2 `game.json`

```jsonc
"boot": { ..., "firstScene": "area" },
"player": { ...,
  "runPxPerSecond": "DRAFT? (240 = 2x walk)",
  "figure": [-26, -131, 62, 131],           // measured: idle frame 0, x 34-95, y 29-159 of 120x160
  "lens": "DRAFT? [dx, dy] from the feet, sheet facing, measured on record frames 12-15 in task 3",
  "walkRecordBackFacing": "left",           // DRAFT: frames 27-34 face left in the sheet
  "anims": { ..., "walkRecordBack": "player-walk-record-back" } },
"explore": {
  "note": "Spec exploration. DRAFT values listed in the PR.",
  "start": { "seed": 1, "call": "vance-farmhouse", "parking": "near" },
  "reachPx": "DRAFT? (24)",
  "viewfinder": { "width": "DRAFT? (320)", "height": "DRAFT? (180)", "arm": "DRAFT? (12)", "thickness": 1, "colours": { "rec": "C1", "idle": "T2" } },
  "cameraLight": { "ramp": "LIGHT", "strip": 2, "halfAngleDeg": "DRAFT? (12)", "length": "DRAFT? (320)", "heldFraction": "DRAFT? (0.5)" },
  "prompt": { "font": "label", "scale": 2, "gap": "DRAFT? (8)", "colour": "C1", "outline": "K" },
  "caption": { "font": "text", "scale": 2, "seconds": "DRAFT? (3)", "colour": "C1", "outline": "K" },
  "inspect": { "scale": 2, "backdrop": "K" },
  "carried": { "at": "DRAFT? [60, 600]", "cell": 28, "gap": "DRAFT? (8)", "showSeconds": "DRAFT? (3)", "font": "label", "scale": 2, "colour": "C1" },
  "labels": { "take": "TAKE", "look": "LOOK", "use": "USE", "up": "UP", "down": "DOWN", "door": "OPEN", "van": "TO VAN", "inVan": "IN THE VAN - TAB TO GO BACK", "nightOver": "6:00 - NIGHT OVER", "cantUse": "NOTHING HAPPENS" }
}
```

`camcorder.osd.signal` gets `"outline": 1` (Req 12, same as `stamp.outline`).

### 3.3 `entities.json` and `items.json`

`entities.json` gets `figure` `[left, top, width, height]` from the feet, measured on frame 0 of the idle animation: `hat-man` `[-30, -163, 60, 163]`, `black-eyed-kids` `[-17, -92, 33, 87]` (the feet sit 5 px above the frame bottom, rows 68–154 of 160), `hitchhiker` `[-15, -126, 32, 126]`. `items.json` gets `fuse` (DRAFT: `"slots": [1, 1]`, `"icon": "fuse"`, no price, no image).

### 3.4 Schemas

`area.schema.json`: `rooms[]` (id, rect | null, floor, walk, lit, background, ambience, exits[] with `kind` enum `stairs | ladder | door | van`), `entry`, `placements[]`, `lights[]` (the pool shape of `game.schema.json`, moved to a shared `$defs` copy), interactable `pickup`, `inspect`. `game.schema.json`: `explore`, `player.runPxPerSecond`, `figure`, `lens`, `walkRecordBackFacing`, `boot.firstScene`, `camcorder.osd.signal.outline`. `entity.schema.json`: `figure`. `items.schema.json`: nothing new.

## 4. Kit: `packages/horror-kit/src/explore/` (new folder) and `actor/`

One file per system, each with its test. No Phaser, no DEAD AIR names; tests use the fixture area of `__fixtures__/kit-data.ts` (extended with rooms, exits, a placement and `explore`).

### 4.1 `explore/area-map.ts`

```ts
export interface ExitGeom { from: string; to: string | null; kind: 'stairs' | 'ladder' | 'door' | 'van'; x: number; landing: number; prop: string | null; requires: string | null }
export interface RoomGeom { id: string; screen: string; rect: Rect; floor: number; run: number; exits: ExitGeom[] }
export interface Screen { id: string; live: string; tape: string | null; ambience: string | null }
export interface AreaMap { areaId: string; rooms: ReadonlyMap<string, RoomGeom>; screens: ReadonlyMap<string, Screen>;
  /** Walk span of each run of rooms joined by passages, inset by the figure half width. */ spans: readonly (readonly [number, number])[] }
export function buildAreaMap(area: Area, figureHalfWidth: number, screenRect: Rect): AreaMap   // throws AreaMapError(path)
export function areaMapOf(area: Area, data: KitData): AreaMap                                  // memoised per area object (WeakMap)
export function roomAt(map: AreaMap, run: number, x: number): string                           // allocation-free; splits at each next room's left edge
export function spanOf(map: AreaMap, room: string): readonly [number, number]
export function exitInReach(map: AreaMap, room: string, x: number, reach: number, unlocked: readonly string[]): ExitGeom | null
```

Screens: rooms with their own `background` form their own screen (id = room id); the rest use the area's `background` (id `main`). A room without a rect gets the screen rect and its `walk` span. Errors name the JSON path (`areas[0].rooms[4].exits[1].x`).

### 4.2 `actor/side-walker.ts` (extended)

`WalkerConfig` gains `runSpeed`, `backFacing` (the way the walk-record-back frames face). `WalkerInput` gains `run` and `turn` (Q pressed this frame). `WalkerState` gains `moveDir` (-1, 0, 1) and `gait` (`still | walk | run`). `WalkerRole` gains `walkRecordBack`. Rules (D4): recording locks the facing; moving against it gives `walkRecordBack` at walk speed; `turn` starts a turn in place in any mode; `run` only when not recording. `walkerView` mirrors `walkRecordBack` from `backFacing`. `minX` / `maxX` stay in the config; the scene writes the span of the current run into them (no allocation).

### 4.3 `explore/viewfinder.ts` and `explore/camera-light.ts`

```ts
export interface Pose { room: string; x: number; facing: Facing; gait: Gait }
export function lensPoint(pose: Pose, floor: number, lens: readonly [number, number], sheetFacing: Facing, out: Point): Point
export function viewfinderRect(lens: Point, facing: Facing, room: Rect, cfg: { width: number; height: number }, out: MutableRect): MutableRect  // clipped, w or h may be 0
export function framedEntities(objects: readonly SceneObject[], rect: Rect, t: number, out: string[]): string[]                              // entity `of`s with a tape state, in frame
export function cameraLightPool(lens: Point, facing: Facing, room: Rect, cfg: CameraLightConfig, out: MutableLightPool): MutableLightPool     // cone + clip
```

### 4.4 `render/light.ts` and `render/camcorder-ref.ts`

`LightPool.clip?: readonly number[]` ([x, y, w, h]). `POOL_FLOATS` 8 → 12; floats 8–11 hold the clip, `w < 0` meaning none. `poolHit` returns false outside the clip; the strip is measured against the shape only (the clip edge is hard). `remapReference` needs no change (it calls `poolHit`).

### 4.5 `explore/scene-objects.ts`, `explore/hotspots.ts`

```ts
export function screenObjects(area: Area, map: AreaMap, screen: string, data: KitData, taken: readonly string[], out: SceneObject[]): SceneObject[]
export type HotspotKind = 'take' | 'look' | 'use';
export interface Hotspot { id: string; room: string; bounds: Rect; kind: HotspotKind; inspect: { live: string | null; tape: string | null } | null; caption: { live: string | null; tape: string | null } | null; pickup: string | null }
export function roomHotspots(area: Area, map: AreaMap, room: string, taken: readonly string[]): Hotspot[]
export function hotspotInReach(list: readonly Hotspot[], x: number, reach: number): Hotspot | null   // nearest centre by x, allocation-free
```

Scene objects: `objectsFromArea` (tape-core) filtered to rooms on the screen, minus `taken`, plus one entity object per placement on the screen (`bounds` = figure at the placement's x and room floor, `live` = placement live, `tape` = `{ facingLens: true }`). The scene and the kit build them only when the screen or `taken` changes.

### 4.6 `explore/carried.ts`, `explore/load-plan.ts`, `explore/events.ts`

```ts
export interface CarriedEntry { itemId: string; name: string; icon: string; slots: readonly [number, number]; count: number; fixed: boolean }
export function carriedList(state: RunState, data: KitData, out?: CarriedEntry[]): CarriedEntry[]
export interface AreaLoadPlan { backgrounds: string[]; sheets: string[]; closeUps: string[]; ambience: string[]; icons: string[] }
export function areaLoadPlan(area: Area, map: AreaMap, data: KitData): AreaLoadPlan       // also the input for the MCP's load_plan (row 0b)
export type AreaEvent =
  | { type: 'roomEntered'; room: string; from: string | null }
  | { type: 'entityFramed'; entity: string; framed: boolean; filming: boolean }
  | { type: 'entitySeenOnTape'; entity: string; clip: string; sample: number }
  | { type: 'interacted'; id: string; kind: HotspotKind }
  | { type: 'itemUsed'; item: string; on: string | null };
```

## 5. Kit: the run

### 5.1 Commands (`run/commands.ts`)

```ts
| { type: 'tick'; steps: number; record?: boolean; light?: boolean; at?: Pose }
| { type: 'takeExit'; to: string; at: Pose }          // to = the exit's target room; the van exit uses walkToVan (Tab)
| { type: 'interact'; id: string; at: Pose }
| { type: 'useItem'; itemId: string; on?: string; at?: Pose }
```

New field types `optionalBoolean` (exists), `pose`, `optionalPose`, `optionalString`. `takeExit` and `interact`: area only. `keepsRecording` is unchanged: the new Commands close an open clip (Req 7.6).

### 5.2 State (`run/state.ts`, `run/run.ts`)

```ts
explore: { at: Pose | null; light: boolean; lightRefused: string | null; taken: string[]; unlocked: string[] }
```

`initialState` sets it empty; `enterPhase` sets `light` false and `at` null when leaving the area. `unlocked` stays empty until row 10.

### 5.3 `run/live-pose.ts` (new) and `run/live-record.ts`

`liveTick` order for a tick with `at`: check the pose (`poseProblem`: room in the call area's map, x inside its span) → store it, log `entered <room>` once when the room changed → set `state.location` from `spotUnder(area, map, pose)` → work out this step's extras (`perStep`: gait noise `noise.walk` / `noise.run`; light drain `drainPerSecond.light` when `light` and the battery is above 0, else log the refusal once in `lightRefused`) → record or passive step as today, with `viewfinder` = `viewfinderRect(...)` and `objects` = `screenObjects(...)` when there is a pose (else `FULL_FRAME` and `[]`, as today) → log each `firstSeen` (`seen <entity> on <tape id> at sample <n>`).

### 5.4 `meters/time.ts`

`AdvanceSpec.perStep?: { meter: 'noise' | 'battery'; amount: number; src: string[] }[]`, applied in each step before the noise decay; summed into the step's meter entries like the activity rates.

### 5.5 `run/explore.ts` (new handlers) and `run/area.ts`, `run/van.ts`

- `takeExit`: pose check; `exitInReach(map, at.room, at.x, reachPx, unlocked)` must name `to`; refuses `requires` not unlocked; sets `explore.at` to `{ room: to, x: landing, facing, gait: 'still' }`; logs `took the <kind> to <room>`.
- `interact`: pose check; the hotspot must be in the pose's room and in reach. `take`: inventory +1, `taken` push, log (`src` = the interactable's `pickup` path). `look`: log the state text of live view. `use`: log the interactable's `light` / `banish` / `use` / `standoff` keys.
- `useItem` with `on`: pose and reach check, item count ≥ 1, log `used <item> on <id>`; no consumption, no effect. Without `on`: unchanged.
- `park`, `walkToArea`: `enterPhase('area')` first, then `walkParking`; a halt during the walk is handled by `applyHalts` as for any area Command.

## 6. Game: `games/dead-air/src`

| File | Does |
|---|---|
| `scenes/area.ts` | The Area scene: preload from `areaLoadPlan` with the Boot loading bar, create (camcorder, screens, player, HUD, run, keys, hook reader), `update` (walker, room, exits, hotspots, viewfinder, light pool, run clock, events). Thin: no rules. |
| `scenes/area-screens.ts` | Images for each screen (live/tape by view), exit props (`doorway-stairs-*`), placed entity sprites (shown by view), the area's light pools + the camera light pool, ambience per screen (`amb_farmhouse`, `amb_attic`), unload on shutdown. |
| `scenes/area-player.ts` | The walker on a sprite: role → animation (`player.anims`), `walkRecordBack` mirroring, run time scale (`anims.timeScale`, checked in Context7), feet on the room floor, crop in short rooms (D15), lens point. |
| `scenes/area-hud.ts` | Viewfinder corners, the prompt, the caption, the carried strip (icons loaded as SVG at 28 px, `load.svg` checked in Context7), all in `camcorder.overlay`, colours from `explore` keys. |
| `scenes/area-inspect.ts` | The close-up overlay (image by view, scale 2, K backdrop), open/close. |
| `scenes/area-events.ts` | The typed emitter (`on`, `emit`, counts for the hook). |
| `scenes/area-keys.ts` | Game keys (A/D/←/→, Shift, R, Q, F, E, W/S/↑/↓, Tab, I, Esc, 1–9) and dev keys (T, F2, F9 through `onDevKeys`). |
| `scenes/live-run.ts` | Extracted from `sandbox-run.ts`: dispatch, live clock (Record and light held time), threshold watch, `firstSeen` watch, OSD input. `SandboxRun` becomes a thin wrapper. |
| `scenes/phase-card.ts` | The van and sell placeholders (Req 3.4, 11.5): one line of text from `explore.labels`, Tab handling in the van. |
| `scenes/boot.ts`, `main.ts` | Start `explore.firstScene` or `?scene=`; register `AreaScene`. |
| `data/area-data.ts` | Typed `explore` config, the farmhouse `AreaMap` (kit), boot error on an `AreaMapError`. |
| `stage/camcorder-filter.ts` | Pool clip uniforms (12 floats per pool), GLSL clip test. |
| `stage/osd-draw.ts` | Signal bars and label outline (Req 12). |
| `dev/test-hook.ts` | Version 3: `area()` reader (room, screen, pose, role and anim, gait, light, viewfinder rect, prompt, caption, close-up, carried list, event counts, pool count). |

Per-frame work in `update` (Req 14.1): `stepWalker`, `roomAt`, `exitInReach`, `hotspotInReach`, `lensPoint`, `viewfinderRect`, `cameraLightPool` + `packPools`, `framedEntities` into a reused array compared with the last one, `stepLiveClock`. Each writes into objects made in `create`.

## 7. Playtest

`playtest/panels/area-explore.ts` registers for the `area` slot and replaces `area-stub.ts` (its sections are kept by importing its builders). For an area with rooms it adds the pose form (room select, x number, facing, gait), "step 1 s here" (`tick` with `at`), the exits of the room (`takeExit`), the hotspots of the room (`interact`; "go to" sets x to the hotspot's centre), the carried list (`useItem`, with `on` when a hotspot is in reach). `shell/tick-loop.ts` gets `lightOn` and an `at` provider (the panel's pose); the debug panel gets a "light on" toggle. A `test:ui` case per Req 13.3, with screenshots.

## 8. Tests

- Kit: `explore/area-map.test.ts` (screens, spans, `roomAt` at gaps, exits in reach, `requires`, path errors), `actor/side-walker.test.ts` (run, lock while recording, back walk, Q turn, view mirroring, no allocation), `explore/viewfinder.test.ts` (rect both facings, clip, framed entities incl. live-invisible), `explore/camera-light.test.ts`, `render/light.test.ts` (clip), `explore/scene-objects.test.ts`, `explore/hotspots.test.ts`, `explore/carried.test.ts`, `explore/load-plan.test.ts`, `run/live-pose.test.ts` (pose check, room log once, location from spot, gait noise, light drain and refusal, recording sees the placed entity → `entity-kept` with exposure), `run/explore.test.ts` (takeExit, interact kinds, useItem on), `run/replay.test.ts` (a walked, lit, recorded night replays equal), `run/run.test.ts` (park walks in the area phase, same costs).
- Game data: `test/cross-checks.test.ts` (Req 1.5), `test/assets.test.ts` (icons, close-ups, props, figures).
- e2e `test/e2e/area.spec.ts`: boot → `area` at the porch; walk into the living room; stairs up and down; ladder to the attic and back (backgrounds swap, attic ambience); R in the bedroom facing the Hat Man → `entity-kept` clip; Q while recording keeps REC and shows `player-walk-record-back` when walking away; F → one more pool, battery down by (recording + light) per step; spare fuse → carried strip; fuse box close-up in the cellar (player cropped); Tab at the porch edge → van card → Tab → back; F2 → Sandbox. Screenshots `area-*.png`. Console clean. `sandbox.spec.ts` opens `/?scene=sandbox`.

## 9. Open questions

| # | Question | Default in this draft |
|---|---|---|
| Q1 | Walk from the van: the cutaway has no ground from the left yard to the porch. Keep the van off screen (the player arrives at the porch's yard edge; the walk-in is charged in the area phase), or add a walkable yard (a new screen or a wider background) where the van stands as in concept 04? | Off screen (D9). |
| Q2 | Where are the stairs? The art shows no living↔hall stairs and the hall is full of doors; the only drawn stair is in the cellar under the living room (x ≈ 920–1090), while `areas.json` says the cellar stairs leave from the kitchen. | Doorway props at measured x; cellar stairs from the kitchen as the data says (JSON wins). |
| Q3 | Q: a toggle-free "turn in place" (any time), and the facing locked while recording? | Yes (D4). |
| Q4 | The cellar is 92 px high, the player 131 px. Crop at the room top, give the cellar its own screen, or repaint it taller? | Crop (D15). |
| Q5 | Signal spots by room and x only (so the attic window spot works for a player under it)? | Yes. |
| Q6 | Which item can be picked up in this slice? Nothing reachable in the data can. | A spare fuse in the kitchen (DRAFT content, Req 9.6). |
| Q7 | The Hat Man's `liveVisibility: "partial"`: what shows live? | Nothing live (concept 04 "NOT HERE LIVE"); tape shows him. |
| Q8 | Can the player run while recording? | No (no run-record animation). |
| Q9 | Walking noise while recording, light drain while recording: added on top (D7)? | Yes. |
| Q10 | `tech.md` describes `test:smoke` as "reach the Sandbox". Keep that test as is (via `?scene=sandbox`) and add the Area scene test next to it? | Yes; the steering text gets "and the Area scene". |

**Review answers (2026-11-10):** design and DRAFT values approved. Q1 van off screen (the highway row owns the van exterior). Q2 the cellar stairs go where the art draws them (living room x 930 down to the cellar at x 1085; `areas.json` updated); the living↔hall link is a doorway prop at a measured x; from now on, for positions the art wins and the data is updated. Q3, Q5, Q7, Q9, Q10 yes. Q4 crop at the room top for now. Q6 the spare fuse in the kitchen. Q8 no running while recording.

Task 1 findings: the sheets on disk still measure as before the human's fix (Hat Man 163 px, kid feet 5 px above the frame bottom); `test/assets.test.ts` compares every `figure` with its PNG, so it fails and names the new values when the fixed sheets land. The hall has no free wall for the `doorway-stairs-down` prop (doors 1–4 fill x 580–860), so its way down is a prompt at x 875 with no prop; the ladder has no hatch art (prompt at x 570).

## 10. For the next specs

- **Standoff (5):** subscribe to `roomEntered` (porch) or `interacted` (`front-door`, kind `use`) and dispatch `triggerLesser`.
- **Viewfinder shot (6):** `entityFramed { filming }` is the "observed" signal; `viewfinderRect` and `framedEntities` are the framing rules.
- **Edit bay (7):** clips now hold real seen objects and rects; the hall-doors clue becomes findable once the hall is filmed.
- **Van HQ (8):** `carriedList` is the grid's model (it has `slots`); the van placeholder is replaced by the van screen.
- **Area farmhouse (10):** `src/areas/farmhouse.ts` adds the room lights (switch `use` → pools), the fuse (`itemUsed` fuse on `fuse-box`), the fifth door (`unlocked: ['closet']`, `framed` + back walk), the Hat Man's moves.

## 11. Out of scope

The concept 04 side panels (objectives, the last-seen map, the bottom meter bar): rows 7 and 10. Gamepad (§13 Pad column). Room lights and `lit` rooms. The closet screen. Saving the pose (row 9b migrates `RunState.explore`).
