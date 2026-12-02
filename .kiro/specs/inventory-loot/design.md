# Design: inventory-loot

Requirements: `requirements.md` (this folder). Row 4b of `docs/SPEC_QUEUE.md`.

**Status:** implemented on 10 Nov 2026 from `docs/COMBAT_AND_LOOT_DESIGN.md` §A, before this spec was written. Kiro reviewed the code against this spec on 10 Nov 2026; what is built is marked done in `tasks.md`, the gaps are open tasks there (§9 below lists them by requirement).

## 1. Overview

```mermaid
flowchart LR
  D[items.json bag, loot, weights<br/>areas.json search blocks<br/>game.json bagView] --> G[kit inventory/grid.ts<br/>shapes, fits, firstFit, weight, load]
  D --> L[kit inventory/loot.ts<br/>rollLoot: fixed + weighted rolls, odds]
  G --> B[kit run/bag.ts<br/>reconcileBag, search, moveItem, takeAll]
  L --> B
  B --> S[RunState: inventory (counts), bag, stash, explore.containers]
  S --> V[game scenes/area-bag.ts<br/>the camera bag view]
  V -- moveItem / takeAll / search / useItem / sellTape / burnTape --> B
```

The counts in `RunState.inventory` stay the truth every older rule reads (standoff items, coffee, the fuse). After every accepted Command the reducer calls `reconcileBag`, which adds placements for new units in `bag.fill` order and removes the last-placed ones for units that left. Moving an item between a carried container and a world container or the stash changes the count.

## 2. Decisions (as built)

| # | Decision | Why |
|---|---|---|
| D1 | `inventory` counts stay the source of truth; `bag` follows them (`reconcileBag` after each accepted Command, in the reducer). | Every rule that reads counts keeps working; replay stays exact (deterministic placement). |
| D2 | A hand is a 1×3 container flagged `hand`: it holds any one item whatever its shape, always unturned (wide items stand upright in the view). | One rule for "what you hold" without special shapes. |
| D3 | Pockets are flagged `small` (1×1 items only). | Design A.1. |
| D4 | Units with no room go to `loose` (carried, weighed, shown as a row); a move can't target `loose`. | A pickup never fails silently for lack of room. |
| D5 | Loot tables live in `items.json` `loot.tables`, not a separate `loot.json`. | One less data role; deviates from the plan (confirm, §8 Q1). |
| D6 | A world container is an interactable with `search { minutes, noise, table, grid, nerve }`; its hotspot kind is `search`. The finds go into the container's own grid (`explore.containers[id]`), not straight into the bag. | You choose what to take (design: search, then carry); the grid size per container is an extra the seed didn't name. |
| D7 | `search` is an RNG Command (never previewed). | A preview must not reveal a roll. |
| D8 | The van stash is the container `van`, open only in the van phase; `RunState.stash` sits outside `explore`, so it survives areas and nights. | Design A.4. |
| D9 | The bag view is a camera bag drawn in the world layer (through the camcorder filter), with masking-tape labels and the viewfinder brackets as the focus. | docs/UI_HAUNTING.md. |

## 3. Data

### 3.1 `items.json`

- `items[].weight` (kg): all fifteen DRAFT weights of A.1 are in, plus `cassette-bait` 0.2 and `house-key` 0.1; fixed items (van keys, cellphone, pager) have none and are never in the bag.
- `bag.containers`: `left-hand`, `right-hand` (1×3, `hand`), `belt` 4×1, `pocket-1`, `pocket-2` (2×1, `small`), `backpack` 5×4. `bag.fill`: pocket-1, pocket-2, belt, backpack. `bag.carry`: limit 10, max 14, slowFactor 0.75. `bag.van`: 6×4.
- `loot.tables`: the eight tables of A.3. Differences: `fridge` lacks the note entry (weight 1); `cellar-shelves` lacks the fixed `fuse`; `the-body`'s "hall key" is `house-key`.
- Schema: `items.schema.json` has `bag`, `loot` and `weight`.

### 3.2 `areas.json` (farmhouse containers)

| Design id (ART_NOTES) | Data id | Minutes / Noise / Nerve | Table | Grid |
|---|---|---|---|---|
| kitchen-counter-drawers | `kitchen-drawers` | 2 / 1 / 0 | kitchen-drawers | 4×3 |
| fridge | `fridge` | 1 / 0 / 0 | fridge | 2×3 |
| bathroom-medicine-cabinet | `mirror` (the existing hotspot) | 1 / 1 / 0 | medicine | 3×2 |
| bathroom-toilet-tank | `toilet-tank` | 1 / 1 / 0 | toilet-tank | 3×2 |
| bedroom-dresser | `dresser` | 2 / 1 / 0 | dresser | 4×3 |
| living-tv-cabinet | `tv` (the existing hotspot) | 1 / 0 / 0 | tv-cabinet | 3×2 |
| cellar-shelves | `cellar-shelves` | 2 / 2 / 0 | cellar-shelves | 4×4 |
| the-body | `the-body` | 2 / 0 / 1 | the-body | 3×3 |

`area.schema.json` has no `search` property yet (§9).

### 3.3 `game.json` `bagView`

Cell 72 px; `at` per container, `open`, `loose`, `info`, `title`; colours (theme keys); labels (`title`, `searching`, `min`, `kg`, `heavy`, `full`, `nothing`, `loose`, `hints`, `vanHints`, `empty`). `explore.labels.search` is the prompt word.

## 4. Kit

### 4.1 `inventory/grid.ts`

`Stowed {item, c, x, y, rot}`, `GridSpec {id, cols, rows, hand, small}`, `LOOSE`, `VAN`, `shapeOf`, `bagConfig`, `carriedContainers`, `isCarried`, `bagGrid`, `fits`, `shapesOf` (cached), `footprint`, `firstFit` (unturned first), `placementAt`, `carriedKg`, `loadOf` (`full` at ≥ max, `heavy` over the limit).

### 4.2 `inventory/loot.ts`

`rollLoot(rng, rngState, table): { items, odds, rngState }`: the fixed items, then `rolls` weighted picks (null entries find nothing); `odds` are lines like `lighter (3 in 9)`.

### 4.3 `run/bag.ts`

- `reconcileBag(state, ctx)` (D1), `carriedWeight(state, data)`.
- Handlers: `search {id, at}` (area): pose in reach, not searched yet, table exists → time step (source `search/minutes`), Noise, Nerve, roll, finds into `explore.containers[id]`, `explore.searched`, log with odds and source `items#/loot/tables/<id>`. `moveItem {item, from, fx, fy, to, tx, ty, rot}` (area, van): the container must be reachable (`gridFor`: a bag container; the van in the van phase; a searched container in reach), the item must fit, a pickup must stay under the max. `takeAll {from}` (area, van).
- `explore/hotspots.ts`: `SearchSpec`, `searchOf()` (default grid 4×3 in code, §9), hotspot kind `search` after `hide`.

### 4.4 State

`RunState.bag: Stowed[]`, `RunState.stash: Stowed[]`, `ExploreState.containers: Record<string, Stowed[]>`, `ExploreState.searched: string[]`.

## 5. Game

| File | Does |
|---|---|
| `scenes/area-bag.ts` (`AreaBag`) | The camera bag: compartments and labels from `bagView`, the open container (a searched one, or the van stash), focus brackets, lift/turn/drop, take all, use (U), burn/sell a cursed tape in the van (B/M), the search beat (`SEARCHING... N MIN`), cursed tapes twitching and staining, the weight line, a click on a cell. |
| `scenes/area-interact.ts` | A `search` hotspot sends `search`, then opens the bag on the container; a searched one reopens without time. |
| `scenes/area.ts` | I opens the bag; in the van the bag opens on the stash; heavy load → `player.setSlow(slowFactor)`. |
| `scenes/area-reader.ts`, `dev/test-hook.ts` | `bag {open, container, focus, held, note, kg, items, stash, containers}`, `searched`. |

## 6. Tests (as built)

- Kit: `inventory/grid.test.ts` (shapes, fits, hands and pockets, load, rollLoot); `run/bag.test.ts` (fill order and turning, leaving units, search costs and odds, the body's Nerve, refusals, replay, moving into a hand, over the max, takeAll, the van stash); fixture `__fixtures__/bag.ts`.
- `run/body-key.test.ts` still covers the farmhouse-v2 `gives` path (a `look` body), which the real data no longer uses (§9).
- e2e `test/e2e/loot.spec.ts`: the kitchen drawers (minutes pass, the knife, G), the bag (I, a hand and back); screenshots `loot-drawers.png`, `loot-taken.png`, `bag.png`.

## 7. Requirement coverage

| Req | Status |
|---|---|
| 1.1–1.3 | built (`items.json` bag, `reconcileBag`) |
| 1.4 camera slot | missing |
| 1.5 two-handed in the bag | missing (combat only) |
| 1.6 belt in fights | missing (combat uses any carried count) |
| 2.1–2.4 | built |
| 2.5 mouse drag | partial (click only) |
| 3.1 | built |
| 3.2 no running when heavy | partial (slower walk and run) |
| 3.3 max for every arrival; ≥ vs > | partial |
| 3.4 | built |
| 4.1 schema and references | missing |
| 4.2 cost before the search | missing |
| 4.3–4.5 | built (the beat is a fixed 1.2 s in code) |
| 4.6 | built (ids differ from ART_NOTES, §3.2) |
| 5.1–5.3 | built |
| 5.4 | partial (fridge note, cellar fuse) |
| 6.1–6.2 | built |
| 6.3 sell/burn from the stash | missing (the kit checks carried counts only) |
| 7.1 | built |
| 7.2 hum | partial (no hum) |
| 7.3 reduce flashing | missing |
| 7.4 numbers in data | partial (timings and offsets in code) |
| 8.1 | built |
| 8.2 playtest | missing |
| 8.3 GDD | missing |
| 9.2 | partial (kit default grid 4×3) |
| 9.3 | partial (no stash screenshot) |

## 8. Deviations to confirm

| # | Seed says | Code does | Proposal |
|---|---|---|---|
| Q1 | `loot.json` | `items.json` `loot` | Keep (one role fewer); fix the plan's wording. |
| Q2 | Container ids from ART_NOTES (`kitchen-counter-drawers`, `bathroom-medicine-cabinet`, `living-tv-cabinet` …) | Short ids; the cabinet and the TV cabinet reuse the `mirror` and `tv` hotspots | Keep the short ids; note the mapping in `areas.json`. |
| Q3 | Hands: one slot each | Hands are 1×3 grids that take any one item | Keep. |
| Q4 | Search shows the cost before you start | The prompt is only `E SEARCH` | Build it (task 11). |
| Q5 | — | The body's `gives` (farmhouse-v2) and its search both exist in the kit | Drop `gives` from the kit and the data now that the body is a container (task 16). |

## 9. Gaps found in the review

Open tasks 10–21 in `tasks.md`.
