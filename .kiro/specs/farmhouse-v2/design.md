# Design: farmhouse-v2

Requirements: `requirements.md` (this folder). Row 4a of `docs/SPEC_QUEUE.md`, Nov 16 slice (Vance farmhouse, night A).

## 1. Overview

```mermaid
flowchart LR
  subgraph data[games/dead-air/data]
    A[areas.json: rooms, tunnel, power, litOnly, hide spots, body, locked door]
    G[game.json: player, meters.power, explore.hide, labels]
    E[entities.json: figures, KID, standoffScenes.van]
  end
  subgraph kit[packages/horror-kit/src]
    P[explore/power.ts: config, room pools]
    L[render/lit-only.ts: reference rule]
    H[run/house.ts: fuse, breaker, switches, drain]
    X[run/explore.ts: gives, unlockExit]
    T[run/live-pose.ts: hide + power per step]
  end
  subgraph game[games/dead-air/src]
    S[scenes/area-power.ts]
    D[scenes/area-hide.ts]
    F[stage/camcorder-filter.ts: lit-only uniforms]
  end
  A --> P & H & X & T
  G --> H & T
  P --> S --> F
  L -. same rule .-> F
  D -- tick hide --> T
  S -- useItem slot / throwBreaker / interact --> H
```

Everything new is a Command or a field of `tick`, so the night replays from its inputs. The scene reads the run state after each Command and pushes pools, patches and sounds; it never decides a rule.

## 2. Decisions

| # | Decision | Why |
|---|---|---|
| D1 | Positions follow ART_NOTES. An exit x that already lies inside the drawn range keeps its value (ladder 570 in 561–574, hall stairs 875 in 873–889, cellar stairs 930/1085 on the drawn stair 920→1090); rects ART_NOTES gives replace the data's; what ART_NOTES doesn't give keeps its value or is measured, with a note. | "The art wins" without churning numbers the e2e tests and the playtest balance already rest on. |
| D2 | House power is a meter (`power`, `game.json meters.power` bounds) reset to `areas[].power.start` by `park`. The fuse, breaker and lit rooms live in `RunState.explore.power`. | The meter machinery gives clamping, `src` logging, the debug panel and threshold logs for free; `park` is the arrival, `walkToArea` is a return. |
| D3 | The fuse is a slot choice (1–3) in the panel close-up; only the blown slot (the tape's) works; a wrong slot is refused and keeps the fuse. | Pillar 1: the tape clue has to matter. A refusal costs nothing (DRAFT, Q5). |
| D4 | The breaker is the same hotspot as the panel: while the fuse is fixed and the breaker is off its prompt reads `BREAKER` and E sends `throwBreaker`; otherwise E opens the close-up. | ART_NOTES draws one panel rect; two hotspots in one rect would fight for the prompt (Q6). |
| D5 | Room switches stay `interact` on `use` hotspots with `light: <room>`; the kit's `interact` now toggles the light. | Exploration left the rule hook in exactly this place (exploration Req 8.6). |
| D6 | A lit room's pool is its room rect, ramp/strip from `power.roomLight`. Pools on a screen = `lights` + lit rooms + the cone; a data test keeps it ≤ `maxPools` (8: porch + 6 rooms + cone). | ART_NOTES rooms are the pools; no new shader loop bound. |
| D7 | The trail is a set of lit-only patches applied in the existing camcorder filter pass: inside a patch, a pixel of a trail colour is replaced by the patch's hidden colour unless light falls on it: its room is lit, a rect or circle pool hits it, or (for a patch in the player's room) the camera cone covers its x (lens to `length`, facing side) inside the clip's x range. Live view only. (Task 6: the floor line and the stair lie on or below the room rect's lower edge, so a lit room counts as a whole and the cone ignores its clip's y.) | The cone (±12°) never reaches the floor line from the lens height, so a plain hit test would never show the trail. No new background, no second pass (performance rules 3–4). |
| D8 | The tunnel is a room with its own background pair and a `walk` span (the attic's pattern). Its two exits are `door` exits with an optional `label` naming an `explore.labels` key. | No new exit kind; the prompt reads GO IN / GO BACK instead of OPEN. |
| D9 | The body is a `look` hotspot with `inspectText` (the close-up overlay with a caption instead of an image) and `gives: "house-key"`, given once (`explore.searched`). | Reuses the overlay; 4b replaces `gives` with a loot table. |
| D10 | A locked exit is an exit with `requires` and `key`; `lockedExitInReach` finds it for the prompt; `unlockExit` adds the `requires` id to `explore.unlocked`; the key is kept. Exits with `requires` and no `key` stay invisible. | `explore.unlocked` already gates `takeExit`; nothing wrote it until now. The fifth door keeps working as today. |
| D11 | Default for the locked door (Q1): live hall door 4 (ART_NOTES 814 + 56/2 = x 842) leads to the closet, made walkable on `bg_closet.png` (one picture for both views). | The only room art behind the hall doors; gives the slice the reel's room. |
| D12 | Hiding is `tick.hide = <spot id>` while E is held at a `hide` hotspot. The kit refuses `hide` with `record` or `light`; the scene stops both when hiding starts. Noise and Nerve change per step (`explore.hide`). | One field on the per-second Command keeps replay exact; a Nerve drain to 0 uses the existing nerve-zero halt. |
| D13 | `standoffScenes` (keyed by where: `van`) beside `standoffScene`; the Standoff scene picks `standoffScenes[pending.where] ?? standoffScene`. | A closed schema with one optional map; the door picture stays the default. |
| D14 | New area events `powerChanged`, `hidden`, `exitUnlocked`; test hook version 5. | For combat (lit rooms, hiding) and the e2e tests. |
| D15 | `area.ts` stays under ~300 lines: power and hide go in `area-power.ts` and `area-hide.ts`, the OSD refresh moves to `area-osd.ts`. | `structure.md` (one file per system, ~300 lines). |
| D16 | Edits to manifests under `games/dead-air/assets` (`sprites/anims.json`) are made but left unstaged for the human to commit (Q12). | The human owns everything under `assets`. |

## 3. Data

### 3.1 `areas.json` (farmhouse)

Room and position changes (ART_NOTES unless marked):

| What | Now | New | Source |
|---|---|---|---|
| room `nursery` | id `nursery` | id `bathroom`, rect `[340,258,210,162]`, floor 420 | ART_NOTES rooms (rect unchanged) |
| rooms `lit` | `false` / `"after-fuse"` | removed (dark by default) | Req 2.4 |
| `hall-doors` live rects | `[580,308,52,108]` … | `[580,280,56,140]`, `[658,280,56,140]`, `[736,280,56,140]`, `[814,280,56,140]` | ART_NOTES (top 280, floor 420) |
| `hall-doors` tape rects | `[574,308,50,108]` … | `[576,280,52,140]`, `[637,…]`, `[698,…]`, `[759,…]`, `[820,…]`; `extra` stays 3 (0-based: the fourth) | ART_NOTES |
| fifth door exit | x 785 | x 785 (= 759 + 52/2, unchanged) | ART_NOTES |
| `front-door` rect | `[1120,460,10,130]` | `[1120,442,10,148]` | ART_NOTES |
| `fuse-box` rect | `[380,614,46,54]` | unchanged | ART_NOTES |
| `cord-nursery` | `[455,258,12,34]`, `light: nursery` | `cord-bathroom`, `[426,258,14,42]`, `light: bathroom`, `banish: hat-man` | review answer Q4: the cord drawn at x 432, y 262–298 |
| `switch-kitchen`, `-living`, `-hall`, `-bedroom` | `[484,436,12,20]`, `[640,470,10,16]`, `[566,300,10,16]`, `[906,300,10,16]` | `[606,496,8,14]`, `[642,496,8,14]`, `[643,330,8,14]`, `[906,330,8,14]` | review answer Q3: switches drawn on `bg_farm` / `bg_farm_tape` |
| `tv` tape caption | "the nursery, from inside the crib" | DRAFT "the bathroom, from behind the shower curtain" | Req 2.2 |
| new `mirror` | — | room bathroom, rect `[408,300,36,44]`, live DRAFT "a cracked mirror", tape "LEAVE HIM ONE DARK ROOM" | ART_NOTES containers + tape_only |
| new `curtain-figure` | — | room bathroom, rect `[456,285,90,131]`, tape only: "a figure behind the shower curtain" | ART_NOTES tape_only |
| new `the-body` | — | room cellar, rect `[846,664,121,26]`, `inspectText` live/tape DRAFT, `gives: "house-key"` | ART_NOTES containers |
| new hide spots | — | `under-the-bed` bedroom `[920,370,150,46]`, `bathtub` bathroom `[456,380,90,36]`, `"hide": true` | ART_NOTES hide_spots |

New room `tunnel` and exits:

```jsonc
{ "id": "tunnel", "rect": null,
  "background": { "live": "bg_tunnel.png", "tape": "bg_tunnel_tape.png" },
  "walk": [100, 1150], "floor": 640,
  "end": { "from": 1150, "eyes": [1206, 1218, 499] },   // Req 3.4, for combat
  "exits": [ { "to": "cellar", "kind": "door", "x": 110, "landing": 768, "label": "back" } ] }   // x DRAFT
// cellar gains: { "to": "tunnel", "kind": "door", "x": 768, "landing": 130, "label": "enter" }   // x = 730 + 76/2; landing DRAFT
```

The player's walk span in the tunnel is 100 + 28 to 1150 − 28 (half the new figure width); the exit at 110 is within reach (24) of the left end 128. No `ambience` on the tunnel (silence; there is no tunnel loop in `audio.json`, Q10).

The locked door (Q1 default): hall gains `{ "to": "closet", "kind": "door", "x": 842, "landing": <closet x>, "requires": "hall-door-4", "key": "house-key" }`; the closet gets `walk`, `floor` and its exit back (`x` at its door, `landing` 842), measured on `bg_closet.png` in task 8 (the floorboards start at y 600; the door with the height marks is at x 60–320).

Power:

```jsonc
"power": {
  "panel": "fuse-box",
  "fuse": { "item": "fuse", "slots": 3, "blown": 2 },        // live "three good fuses"; puzzles farmhouse-1 replace-fuse:2
  "start": 100,                                             // DRAFT
  "drainPerLitRoomPerSecond": 0.1,                          // DRAFT: 6 rooms lit ≈ 167 clock steps
  "roomLight": { "ramp": "LIGHT", "strip": 2 },             // DRAFT, the porch bulb's ramp and strip
  "note": "…"
}
```

Lit-only patches, measured on `bg_farm.png` (task 6 re-runs the measurement as a test fixture). The trail's pixels are R0/R1; the hidden colour is the colour on the rows above and below each band. The live ramp maps R0 to D1 and R1 to D5, so the sparse R0 specks on the D1 wall rows 583–585 are already invisible live and get no patch:

```jsonc
"litOnly": [
  { "room": "living", "rect": [930, 587, 188, 2], "colours": ["R0", "R1"], "hidden": "K",  "note": "the floor line, y 587-588, x 930-1117 (rows 586 and 589 are K)" },
  { "room": "living", "rect": [789, 590, 329, 3], "colours": ["R0", "R1"], "hidden": "D4", "note": "the floor slab top, y 590-592" },
  { "room": "cellar", "rect": [944, 595, 132, 71], "colours": ["R0", "R1"], "hidden": "K",  "note": "drops down the cellar stair, x 944-1075" },
  { "room": "cellar", "rect": [967, 684, 133, 7], "colours": ["R0", "R1"], "hidden": "K",  "note": "the cellar floor from the stair foot to the body (x 967-1099); the body and its pool (846-966) are not masked" }
]
```

The red hand at x 1100–1114, y 515–534 (on the TV cabinet) is in both views and is not part of the trail.

`sfx` gains nothing: `fuseIn`, `lightCord`, `litRoomsLayer` already name `fuse_in`, `light_cord_pull`, `lights_hum_loop`. The breaker and the wall switches have no sound in `audio.json` (Q7).

### 3.2 `game.json`

- `player.figure` `[-23,-118,56,118]` (note: idle frame 0, x 37–92, y 42–159 of 120×160), `player.lens` re-measured on record frame 12 (task 1; first look: front x 85–90 on rows 47–60, so about `[30, -110]`, not yet a value).
- `meters.power` `{ "min": 0, "max": 100, "scope": "area", "atMin": "dark" }` (DRAFT).
- `explore.hide` `{ "noisePerSecond": 1, "nervePerSecond": 0.05 }` (DRAFT).
- `explore.labels` gains `breaker` "BREAKER", `whichFuse` "1 2 3 - WHICH FUSE", `noPower` "NO POWER", `lightsDie` "THE LIGHTS DIE", `locked` "LOCKED", `unlock` "UNLOCK", `hide` "HIDE", `enter` "GO IN", `back` "GO BACK" (all DRAFT).

### 3.3 `entities.json`, `items.json`, `puzzles.json`

- Figures as Req 1.1, notes rewritten (the Kid's feet now reach the frame bottom).
- `black-eyed-kids`: `name` "The Black-Eyed Kid", `short` "KID", `want.text` "To be let in. \"I need to use your phone. It's cold.\"", `lines.ASK` "CAN I COME IN NOW?", `lines.light` "STANDS IN THE LIGHT", `fieldGuide.rule` "Wants to be let in. Light doesn't bother it." (DRAFT wording). `standoffScenes.van` `{ image: so_black-eyed-kids-van.png, sheet: standoff-black-eyed-kids-van, size [800,500], advance (as the door), sfx: knock_x3 (Q11), note }`.
- `hat-man.fieldGuide.answer` "Banish: pull the bathroom cord". `shot.distanceSteps` (DOOR, CRIB, …) is left to combat, which replaces the shot.
- `items.json` `house-key` `{ name: "House key", slots [1,1], icon "key", note DRAFT }`.
- `puzzles.json` `farmhouse-4` `solve` `all-lights-on-except:bathroom`, `unlocks` `confrontation:bathroom` (Q14).

### 3.4 `assets/sprites/anims.json` (left unstaged, D16)

Sheet `standoff-black-eyed-kids-van` (the human's `standoff-black-eyed-kids-van.json`: 800×500, 4 frames, 4 columns, origin 0,0) and anim `standoff-black-eyed-kids-van` (frames 0–3, rate 3, repeat 0, as the door's).

### 3.5 Schemas

- `area.schema.json`: room `walk`/`end`, remove `lit`; exit `label` (string), `key` (item id); `power` (as above); `litOnly[]`; interactable `hide` (boolean), `inspectText` `{ live?, tape? }`, `gives` (item id).
- `game.schema.json`: `meters.power`, `explore.hide`.
- `entity.schema.json`: `standoffScenes` (`propertyNames` `^[a-z0-9-]+$`, values the `standoffScene` shape, moved to `$defs`).
- `items.schema.json`: nothing new.

## 4. Kit

No DEAD AIR names. Tests use `__fixtures__/kit-data.ts`, extended with a panel, two switchable rooms, a lit-only patch, a hide spot, a body with `gives`, a locked exit with a key and a second screen reached by a labelled door.

### 4.1 `explore/power.ts` (new)

```ts
export interface AreaPower { panel: string; fuse: { item: string; slots: number; blown: number }; start: number; drainPerLitRoomPerSecond: number; roomLight: { ramp: LightRampId; strip: number } }
export interface PowerState { fuseFixed: boolean; breakerOn: boolean; lit: string[] }
export function newPowerState(): PowerState;
export function areaPower(area: Area): AreaPower | null;
export function switchableRooms(area: Area): string[];                 // rooms named by a `light` hotspot
/** Writes one rect pool per lit room on `screen` into `out` (reused objects); returns the count. */
export function roomLightPools(map: AreaMap, screen: string, lit: readonly string[], cfg: AreaPower['roomLight'], out: LightPool[]): number;
```

### 4.2 `render/lit-only.ts` (new) and `render/camcorder-ref.ts`

```ts
export interface LitOnlyPatch { rect: readonly number[]; colours: readonly number[]; hidden: number }   // palette indices
export function revealed(pools: readonly LightPool[], x: number, y: number): boolean;   // D7
export function litOnlyIndex(index: number, x: number, y: number, patches: readonly LitOnlyPatch[], pools: readonly LightPool[]): number;
export const LIT_ONLY_FLOATS = 12;   // rect (4), up to 4 colours (−1 = unused), hidden, pad
export function packLitOnly(patches: readonly LitOnlyPatch[], max: number, out: Float32Array): number;
export function litOnlyPatches(area: Area, screen: string, map: AreaMap, table: ColourTable, out: LitOnlyPatch[]): number;
```

`remapReference` gains `litOnly?: LitOnlyPatch[]` (live view only), applied to the source index before the live ramp and the pool steps, so a revealed trail pixel is also stepped by the pool that reveals it.

### 4.3 `explore/hotspots.ts`, `explore/area-map.ts`

- `HotspotKind` gains `hide` (checked first). `Hotspot` gains `inspectText: { live, tape } | null` and `gives: string | null`; `inspectText` makes a `look`.
- `ExitGeom` gains `label: string | null` and `key: string | null`. `lockedExitInReach(map, room, x, reach, unlocked)`: the nearest exit with a `key` whose `requires` is not unlocked (allocation-free). `exitInReach` is unchanged.
- `explore/load-plan.ts`: the van picture of each `vanVisits` entity; the closet and tunnel load as walkable screens.
- `explore/events.ts`: `powerChanged`, `hidden`, `exitUnlocked`.

### 4.4 Run

- `run/state.ts`: `ExploreState` gains `power: PowerState`, `hiding: string | null`, `searched: string[]`. `RunState.meters.power`.
- `meters/bounds.ts`: `MeterId` + `power` (bounds from `game.meters.power`, 0/0 when absent); `AT_MIN` + `power`. `meters/time.ts`: `PerStep.meter` widens to `noise | battery | nerve | power`.
- `run/commands.ts`: `useItem.slot?: int`; `tick.hide?: string`; `throwBreaker { at }` and `unlockExit { to, at }` (area only). New field type `optionalInt`.
- `run/house.ts` (new): `fixFuse(state, slot, at, ctx, log)` (from `useItemOn` when `on` is the panel), `throwBreaker`, `toggleRoomLight(state, room, ctx, log)` (from `interact`), `powerExtras(state, ctx): PerStep[]`, `afterPowerStep(state, ctx, log)` (power 0 → `lit = []`, one log), `roomLit(state, room)`; `resetPower(state, area, ctx, log)` called by `park`.
- `run/explore.ts`: `interact` gives `gives` once and calls `toggleRoomLight` for `light`; `unlockExit` handler.
- `run/live-pose.ts`: `tickExtras` adds `powerExtras` and, with `hide`, the hide check (spot in the pose's room, within reach, no `record`/`light`) and the noise/nerve extras; sets `explore.hiding` and logs the change once. `liveTick` calls `afterPowerStep` after the step.

## 5. Game: `games/dead-air/src`

| File | Does |
|---|---|
| `scenes/area-power.ts` (new) | Watches `explore.power` and the power meter after each Command; recomputes the room pools and pushes them through `AreaCamera.poolsChanged()`; starts/stops `lights_hum_loop`; plays `fuse_in` / `light_cord_pull`; captions `noPower` / `lightsDie`; the slot choice (1–3 while the panel close-up shows `whichFuse`); emits `powerChanged`. |
| `scenes/area-hide.ts` (new) | Held E at a `hide` hotspot → hiding; hides the sprite and the viewfinder, blocks walk/record/light/items; passes `hide` to `LiveRun.update`; emits `hidden`. |
| `scenes/area-osd.ts` (new) | `refreshOsd` moved out of `area.ts` (D15). |
| `scenes/area-interact.ts` | Breaker prompt and press (D4); `inspectText`; hand `hide` hotspots to `area-hide`; refusal captions. |
| `scenes/area-inspect.ts` | `openText(text)`: the backdrop with the caption font centred, same close rules. |
| `scenes/area-exits.ts`, `area.ts` | Exit `label` in the prompt; the locked-exit prompt (`LOCKED` / `UNLOCK`) and `unlockExit`. |
| `scenes/area-screens.ts` | `pools()` = area lights + room pools for the screen; the lit-only patches for the screen to the camcorder. |
| `scenes/area-camera.ts` | `poolsChanged()` (recompute the off/on lists without a screen change). |
| `stage/camcorder-filter.ts`, `stage/camcorder.ts` | `uLitA/B/C[MAX_LIT_ONLY]`, `uLitCount`, live view only; `setLitOnly(patches)`; the GLSL `revealed` mirrors the kit's. |
| `scenes/live-run.ts` | `update(dt, record, light, at, hide)`. |
| `data/standoff-data.ts`, `scenes/standoff.ts` | `standoffSceneOf(data, id, where)` (D13). |
| `dev/test-hook.ts`, `scenes/area-reader.ts` | Version 5: `power { fuseFixed, breakerOn, lit, level }`, `hiding`, `unlocked`, `searched`, `inspectText`, `litOnly` count. |

`MAX_LIT_ONLY` comes from `game.json camcorder.light.maxLitOnly` (DRAFT 4, the four measured patches). Per-frame work allocates nothing: room pools and patches are written into arrays made in `create` and pushed only on a change.

## 6. Playtest

`playtest/panels/area-house.ts` (new, sections added to the area panel): the fuse (slot select + `useItem`), `throwBreaker`, one button per switch (`interact`), the lit rooms and house power, `unlockExit` for locked exits in reach, "step 1 s hidden" (`tick` with `hide`). The debug panel lists `power` with its cost per step (it reads `METER_IDS`). A `test:ui` case: fuse wrong slot (refused), right slot, breaker, two switches, a hidden step; screenshot `area-house.png`.

## 7. Tests

- Kit: `explore/power.test.ts`, `render/lit-only.test.ts` (each pool kind, cone x-range both facings, clip, tape untouched, pack round-trip), `run/house.test.ts` (wrong slot, right slot, breaker refusals, toggles, drain per lit room, dark at 0 once, park reset, walkToArea keeps), `explore/hotspots.test.ts` (hide, inspectText), `explore/area-map.test.ts` (label, key, `lockedExitInReach`), `run/explore.test.ts` (gives once, `unlockExit` refusals and success, then `takeExit`), `run/live-pose.test.ts` (hide refusals, noise/nerve per step, hiding log once), `run/replay.test.ts` (a night with fuse, breaker, switches, hide and unlock replays equal), a fast-check property in `run/house.test.ts` ("power stays in bounds and nothing is lit at 0").
- Data: `test/cross-checks.test.ts` (blown slot = puzzle; every `light` names a room; pools per screen ≤ `maxPools`; patches inside their room rect, colours in the theme, ≤ `maxLitOnly`; hide spots in walkable rooms; exit `key` is an item; `gives` is an item; exit `label` is a label key); `test/assets.test.ts` (figures; `standoffScenes` like `standoffScene`; lit-only patches contain at least one trail pixel on `bg_farm.png`).
- e2e `test/e2e/house.spec.ts` (new): power (wrong slot, right slot, breaker, kitchen switch → pools +1, hum, cord in the bathroom); trail (a patch pixel equals the kit reference light off and light on); body → close-up text → key → hall door UNLOCK → closet → back; cellar → tunnel (backgrounds, live and tape) → back; hide under the bed (sprite hidden, noise down, nerve down, can't walk). Screenshots `area-power.png`, `area-trail-dark.png`, `area-trail-lit.png`, `area-tunnel.png`, `area-tunnel-tape.png`, `area-body.png`, `area-hide.png`. `area.spec.ts`: the fuse assertion becomes "wrong use is refused" or moves to `house.spec.ts`. `standoff.spec.ts`: the van visit shows `standoff-black-eyed-kids-van`; screenshot `standoff-van.png`.

## 8. Docs

GDD §3 (Area: bathroom, tunnel, closet), §4 (house power), §7 (one Kid), §8 A (power chain, trail, body and key, hide, the bathroom as the dark room), §13 (hold E to hide, 1–3 at the panel). `packages/horror-kit/README.md` rows for `explore/power`, `render/lit-only`, `run/house`. `.kiro/steering/structure.md` one line each for the new scene files. `docs/SPEC_QUEUE.md` row 4a done; `docs/KIRO_USAGE.md` row.

## 9. Open questions

Answered in review (2026-11-10): every default accepted, except Q3 and Q4, which the human answered with new art (switch and cord rects in §3.1). All DRAFT values and texts accepted.

| # | Question | Default in this draft |
|---|---|---|
| Q1 | Which hall door is locked, and where does it lead? Only the closet has room art, and the closet is the fifth door's room (tape-only). The bedroom and bathroom doorways can't be locked doors without moving the ladder or the stairs (their exits would sit within reach of each other). | Live door 4 (x 842) → the closet on `bg_closet.png`, the same picture in both views. The fifth door (row 10) stays as is. |
| Q2 | Is the trail masked in tape view too? | No: tape is the truth, the full trail and the drag marks always show on tape. |
| Q3 | No wall switches are drawn. Keep the old rects (kitchen, living, bedroom) and move the hall switch off the ladder? | Yes; hall switch DRAFT `[641,330,10,16]`. Or draw them in a later art pass. |
| Q4 | No pull cord is visible in the bathroom art. Keep `[455,258,12,34]` (top of the curtain rail)? | Yes. |
| Q5 | Wrong fuse slot: free refusal, or a cost (Noise, a shock to Nerve)? | Free refusal, fuse kept. |
| Q6 | Breaker on the panel hotspot (prompt changes) or its own rect? | On the panel hotspot. |
| Q7 | Sounds for the breaker and wall switches? `audio.json` has none. | Silent; the hum loop starts with the first lit room. |
| Q8 | Hold E to hide (prompt `E HIDE`)? The player sprite simply disappears (no hide frames in `player.png`). | Yes. |
| Q9 | Hide rates: Noise −1/s extra, Nerve −0.05/s. | As written, DRAFT. |
| Q10 | Tunnel ambience: silence, the farmhouse loop, or a new loop? | Silence. |
| Q11 | Van-window picture sound per round: `chain_rattle` is the door chain. | `knock_x3` (knocking on the glass). |
| Q12 | May I edit `games/dead-air/assets/sprites/anims.json` (sheet + anim for the van picture) and leave it unstaged for you? | Yes. |
| Q13 | The shared standoff labels (`game.json standoff`: "THEY LEAVE", "THEY FOLLOW YOU", …) serve every entity, the Hitchhiker too. Keep singular "they"? | Keep; only the Kid's own texts change. |
| Q14 | `puzzles.json farmhouse-4` and the GDD put the Hat Man's confrontation in the dark room (now the bathroom), the plan puts his fight at the tunnel end. | Rename nursery → bathroom only; combat (4c) decides where he is fought. |
| Q15 | DRAFT texts: the mirror (live "a cracked mirror"), the body (live "A MAN, FACE DOWN. COLD. A KEY ON HIS BELT.", tape "HIS EYES ARE OPEN. SOMETHING DRAGGED HIM HERE."), the TV tape caption, the new labels. | As written; please rewrite any. |
| Q16 | When the power runs out, is it gone for the night? | Yes (no generator, no reset until the next park). |

## 10. Numbers not found in data (DRAFT unless measured)

| Value | Where | Origin |
|---|---|---|
| `player.figure`, hat-man, kid, hitchhiker figures | game.json, entities.json | given in the request; equal to the PNG measurement |
| `player.lens` | game.json | measured in task 1 on record frame 12 |
| hall door rects (live and tape) | areas.json | ART_NOTES (y 280 + floor 420 → h 140) |
| locked door x 842 | areas.json | ART_NOTES door 4 centre (814 + 28) |
| tunnel walk 100–1150, floor 640, end 1150, eyes 1206–1218 / 499 | areas.json | ART_NOTES |
| cellar → tunnel x 768 | areas.json | ART_NOTES hole centre (730 + 38) |
| tunnel exit x 110, landing 130 | areas.json | DRAFT (within reach of the walk ends) |
| closet walk, floor, exit x, landing | areas.json | measured on `bg_closet.png` in task 8 (DRAFT) |
| switch and cord rects | areas.json | the human's review answers Q3, Q4 (drawn on the art) |
| lit-only patches (4 rects, hidden colours) | areas.json | measured on `bg_farm.png` (§3.1) |
| `power.start` 100, `drainPerLitRoomPerSecond` 0.1, `roomLight` LIGHT/2 | areas.json | DRAFT |
| `power.fuse.slots` 3, `blown` 2 | areas.json | the panel's live text; `puzzles.json` |
| `meters.power` 0–100 | game.json | DRAFT |
| `explore.hide` noise 1, nerve 0.05 | game.json | DRAFT |
| `camcorder.light.maxLitOnly` 4 | game.json | DRAFT (the four patches) |
| labels (BREAKER, NO POWER, …) and captions | game.json, areas.json | DRAFT text |
