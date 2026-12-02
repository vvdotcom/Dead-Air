# Van HQ (Dusk): design

## Files
| File | Change |
|---|---|
| `packages/horror-kit/src/run/commands.ts` | `moveItem`, `takeAll` allowed in `dusk` |
| `packages/horror-kit/src/run/bag.ts` | `gridFor`: the van stash opens in `van` and `dusk` |
| `packages/horror-kit/src/run/bag.test.ts` | dusk stash test |
| `games/dead-air/data/game.json` | `duskView` (layout, colours, labels, keys; DRAFT) |
| `games/dead-air/src/scenes/dusk.ts` | the Dusk scene |
| `games/dead-air/src/scenes/dusk-rows.ts` | the rows of each tab from the kit and the data (pure) |
| `games/dead-air/src/scenes/area-bag.ts` | takes a small `BagHost` instead of all of `AreaParts` |
| `games/dead-air/src/scenes/night-run.ts` | `newNightRun()`: the run all night scenes share |
| `games/dead-air/src/data/area-data.ts` | `areaSetup(data, sprites, areaId)`, `playableArea()` |
| `games/dead-air/src/dev/test-hook.ts` | `dusk()` reader |

## Decisions
- D1. One `LiveRun` for the whole run, handed from scene to scene in `init` data (`{ run }`), like the Fight and Sale
  scenes. `newNightRun()` builds it with `explore.start.seed` and the camcorder and light fractions, and no setup.
- D2. `pickCall` starts the drive in the kit, so the spot is picked first and kept by the scene; the Drive scene sends
  `park` with it on arrival.
- D3. The gear screen is the Area's `AreaBag` over its own layer; it needs only `ctx`, `run`, a layer, `hideOsd`,
  `showCaption` and (for searched containers) the area. At dusk it opens with `van`.
- D4. Rows are built by a pure function (`duskRows`) so the hook and the drawing agree.
- D5. The windshield shows one tab at a time (the dashboard has no room for six lists).
- D6. Non-playable calls stay on the list (the scanner hears them) but are dimmed; the slice has one area with rooms.

## Gaps
- Ride-alongs, the roof spotlight, the pager, the CB and the cellphone hotspots are not wired.
- `nightScaling` is not read by the kit (unchanged).
