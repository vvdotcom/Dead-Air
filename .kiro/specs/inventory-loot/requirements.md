# Requirements: inventory-loot

Row 4b (**inventory-loot**) of `docs/SPEC_QUEUE.md`, `docs/IMPLEMENTATION_PLAN.md` §3 Phase 3. Written after the code (see `design.md`, status line), from `docs/COMBAT_AND_LOOT_DESIGN.md` §A and the code as built.

## Introduction

The carried strip of the exploration spec becomes a grid inventory: items are shapes on grids (a backpack, two pockets, a belt, two hands), they weigh something, and too much weight slows you down. Drawers, cabinets and the body in the cellar are searched: it takes game minutes and makes Noise, the finds come from seeded loot tables (replays match), and they wait in the container until you take them. In the van a 6×4 stash keeps items between areas.

The rules are kit functions (`inventory/`, `run/bag.ts`), driven by Commands. The inventory counts (`RunState.inventory`) stay the source of truth every older rule reads; the bag follows them.

Sources: `docs/COMBAT_AND_LOOT_DESIGN.md` §A; `docs/IMPLEMENTATION_PLAN.md` §3 Phase 3; `docs/UI_HAUNTING.md` (the bag rows); `.kiro/steering/ui-haunting.md`, `playtest.md`, `horror-feel.md`, `performance.md`; `docs/ART_NOTES_farmhouse_v5.json` (containers, item cells). Data: `items.json` (`items[].slots`, `weight`; `bag`; `loot`), `areas.json` (interactables with `search`), `game.json` (`bagView`, `explore.labels`).

Glossary:
- **Container:** a grid that holds placements: a bag container (carried), the van stash, or a searched world container.
- **Placement:** one unit of an item at a cell of a container, maybe turned 90°.
- **Hand:** a container that holds any one item whatever its shape.
- **Loose:** carried units that found no room (they still weigh).
- **Load:** light (at or under the limit), heavy (over the limit), full (at the max).

All numbers are DRAFT data values (design §3).

## Requirement 1: containers on the player

1. THE bag SHALL have the containers of `items.json` `bag.containers`: left and right hand (one item each), a belt 4×1, two pockets 2×1 that take only 1×1 items, and a backpack 5×4.
2. WHEN an item unit arrives in the inventory (a pickup, a purchase, a find taken), THE kit SHALL place it at the first cell that fits in `bag.fill` order (pockets, belt, backpack; hands only by moving), turned if only that fits, else in `loose`.
3. WHEN an item unit leaves the inventory (used up, sold, put down), THE kit SHALL remove the placement placed last for that item.
4. THE bag SHALL have a camera slot holding the camcorder and the cassette in it (the cassette that records).
5. WHERE an item is two-handed (the crowbar), THE bag SHALL let the player hold it only with the other hand empty, unless the camera is down (combat decides the stance).
6. THE belt SHALL hold the items a fight can use without opening the backpack; items in the backpack SHALL not be usable in a fight (combat Req 7).

## Requirement 2: moving and turning items

1. WHEN the player moves an item to a cell of a reachable container, THE kit SHALL refuse it unless the item fits there (inside the grid, no overlap, the pocket and hand rules), and SHALL otherwise move it and log it with the carried weight.
2. WHEN a move takes a unit from a world container or the stash into a bag container, THE kit SHALL add it to the inventory; WHEN it puts a carried unit down, THE kit SHALL remove it from the inventory.
3. THE player SHALL be able to turn the held item 90° (R) before dropping it.
4. THE player SHALL be able to take everything from the open container that fits (G), in `bag.fill` order.
5. THE bag view SHALL work with the keyboard (arrows/WASD move the focus and jump between compartments, E/Enter/Space lift and drop, R turn, G take all, U use, I/Esc close) and with the mouse (click a cell to lift or drop; drag an item to a cell).

## Requirement 3: weight

1. EVERY item that can be carried SHALL have a `weight` in kg (`items.json`).
2. WHILE the carried weight is over `bag.carry.limit`, THE player SHALL walk at `bag.carry.slowFactor` of the walk speed and SHALL not run.
3. IF picking up a unit would bring the carried weight to `bag.carry.max` or over, THEN THE kit SHALL refuse it with the weight in the reason; THE same rule SHALL hold for every way a unit can arrive (moving, a pickup hotspot, a purchase), and the comparison SHALL be the one `loadOf` uses.
4. THE bag view SHALL show the carried weight against the limit, and HEAVY or TOO HEAVY.

## Requirement 4: searching world containers

1. A world container SHALL be an interactable with `search { minutes, noise, table, grid, nerve? }`; THE schema SHALL validate it and THE data tests SHALL check that its table exists and that every item a table names exists.
2. WHILE the player stands at an unsearched container, THE prompt SHALL show the search's cost before it starts (`SEARCH 2 MIN NOISE +1`).
3. WHEN the player searches, THE kit SHALL spend the minutes (a time step with its source), add the Noise, take the Nerve the container costs (the body: 1), roll the table with the run's RNG, put the finds into the container's own grid, and log the finds with the odds.
4. A searched container SHALL stay searched for the night: a second search SHALL be refused, and opening it again SHALL cost nothing.
5. WHEN a container was just searched, THE bag view SHALL show `SEARCHING... N MIN` before the contents (docs/UI_HAUNTING.md), and THE game SHALL show what was found in the container's grid.
6. THE farmhouse containers SHALL be those of design §3.2 (ART_NOTES positions), with the minutes, Noise and tables of `docs/COMBAT_AND_LOOT_DESIGN.md` A.2.

## Requirement 5: loot tables

1. A loot table SHALL have `fixed` items (always found) and `rolls` picks from weighted `entries` (an entry may be nothing).
2. THE same run state SHALL give the same finds (seeded RNG; `search` is never previewed).
3. THE log SHALL print each roll's odds (`lighter (3 in 9)`).
4. THE farmhouse tables SHALL be those of `docs/COMBAT_AND_LOOT_DESIGN.md` A.3, including the fridge's note and the cellar shelves' fuse.

## Requirement 6: the van stash

1. WHILE the run is in the van phase, THE van stash (6×4) SHALL be a container the player can move items to and from.
2. Items in the stash SHALL stay there between areas and nights, and SHALL not count in the carried weight.
3. Cursed tapes in the stash SHALL be sold or burned from the stash as from the bag (finishers Req 5).

## Requirement 7: the haunted bag (docs/UI_HAUNTING.md)

1. THE bag SHALL look like the camera bag of a 1996 stringer: compartments with masking-tape labels, the focus as the viewfinder corner brackets (red while an item is held).
2. A cursed tape SHALL twitch in its slot and stain the cells around it, and hum while the bag is open (it leaks Static).
3. WHEN "reduce flashing" is on, THE twitch and the search beat SHALL become steady (a stained cell and the minutes text stay; nothing jitters).
4. Every position, size, colour, timing and label of the bag view SHALL come from `game.json` `bagView`.

## Requirement 8: hooks, playtest and docs

1. THE test hook SHALL show the bag (open, container, focus, held, weight, placements of the bag, the stash and the containers) and the searched containers.
2. THE playtest area panel SHALL offer search, moveItem and takeAll with their costs, and show the bag, the stash and the containers (playtest.md).
3. THE GDD SHALL describe the bag, the weight rules, searching and the stash.

## Requirement 9: checks

1. `pnpm typecheck`, `pnpm test`, `pnpm validate:data`, `pnpm check:kit-boundary`, `pnpm test:ui` and `pnpm test:smoke` SHALL pass.
2. THE kit SHALL name no DEAD AIR container, item or entity, and SHALL hold no tuning number.
3. THE smoke test SHALL save a screenshot of the bag, a searched container and the van stash.
