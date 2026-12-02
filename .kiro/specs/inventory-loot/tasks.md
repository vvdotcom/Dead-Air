# Tasks: inventory-loot

Tasks 1–9 were built on 10 Nov 2026 before this spec existed; Kiro reviewed them against `requirements.md` and marked them done. Tasks 10–21 are the gaps found in that review (design §7, §8). Same rules as every spec: one task per diff, `pnpm typecheck`, `pnpm test`, `pnpm check:kit-boundary` (and `validate:data`, `test:smoke`, `test:ui` when touched); DRAFT numbers in data with a note; commits by explicit path, never the human's art or docs; no push.

## Built (reviewed 10 Nov 2026)

- [x] 1. Data: item weights and the bag
  - `items.json` `items[].weight` (the fifteen DRAFT weights of A.1, plus cassette-bait and house-key); `bag.containers` (hands, belt, two pockets, backpack), `bag.fill`, `bag.carry` (10 / 14 / 0.75), `bag.van` (6×4); `items.schema.json` `bag`, `weight`.
  - _Requirements: 1.1, 3.1, 6.1_

- [x] 2. Data: loot tables
  - `items.json` `loot.tables` (eight tables of A.3, two entries short: task 12); `items.schema.json` `loot`.
  - _Requirements: 5.1, 5.4 (partial)_

- [x] 3. Kit: the grid
  - `inventory/grid.ts` (`Stowed`, `GridSpec`, `fits`, `firstFit`, `placementAt`, `carriedKg`, `loadOf`, `LOOSE`, `VAN`, hands and pockets); `inventory/grid.test.ts`.
  - _Requirements: 1.1, 2.1, 3.4 (kit)_

- [x] 4. Kit: loot rolls
  - `inventory/loot.ts` `rollLoot` (fixed, weighted rolls, odds lines); tests in `grid.test.ts`.
  - _Requirements: 5.1–5.3_

- [x] 5. Kit: the bag follows the inventory
  - `run/bag.ts` `reconcileBag`, `carriedWeight`; `RunState.bag`, `RunState.stash`; the reducer reconciles after every accepted Command; `run/bag.test.ts` (fill order, turning, leaving units, loose); fixture `__fixtures__/bag.ts`.
  - _Requirements: 1.2, 1.3_

- [x] 6. Kit: search, moveItem, takeAll
  - Commands `search {id, at}`, `moveItem {...}`, `takeAll {from}` (fields, phases, `search` in `RNG_COMMANDS`); `explore/hotspots.ts` kind `search` (`SearchSpec`); `ExploreState.containers`; handlers with time, Noise, Nerve, odds, reach, fit, the max carry, the van only in the van; tests (costs, odds, the body's Nerve, refusals, replay, takeAll, the stash).
  - _Requirements: 2.1, 2.2, 2.4, 4.3, 4.4, 5.2, 5.3, 6.1, 6.2_

- [x] 7. Data: the farmhouse containers
  - `areas.json` `search` on kitchen-drawers, fridge, mirror (medicine cabinet), toilet-tank, dresser, tv (cabinet), cellar-shelves, the-body (minutes, Noise, tables, grids, the body's Nerve).
  - _Requirements: 4.6_

- [x] 8. Game: the camera bag
  - `scenes/area-bag.ts` (compartments and masking-tape labels from `bagView`, focus brackets, lift/turn/drop, G, U, B/M in the van, the search beat, cursed tapes twitch and stain, the weight line, click a cell); `area-interact.ts` (search hotspot → bag on the container); `area.ts` (I, the stash in the van, the heavy walk); test hook `bag`, `searched`.
  - _Requirements: 2.3, 2.5 (keys, click), 3.2 (partial), 3.4, 4.5, 6.1, 7.1, 7.2 (partial), 8.1_

- [x] 9. e2e: searching and the bag
  - `test/e2e/loot.spec.ts`: the kitchen drawers (minutes pass, the knife, G; reopen costs nothing), the bag (I, a hand and back); screenshots `loot-drawers.png`, `loot-taken.png`, `bag.png`.
  - _Requirements: 4.3–4.5, 2.1–2.4, 9.1_

## Gaps (open, from the review)

- [x] 10. Schema and references for containers and loot
  - `area.schema.json` interactable `search { minutes, noise, table, grid, nerve? }` (all required except nerve); `data/references.ts`: every `search.table` exists in `items.json` `loot.tables`, every loot item exists; remove the kit's default grid `[4, 3]` in `explore/hotspots.ts` (`grid` required in data). Tests in `data/references.test.ts`, `schemas.test.ts`.
  - _Requirements: 4.1, 9.2_
  - Done by Kiro (11 Nov 2026, Kiro paused): schema, references (`unknown loot table`, `unknown item` in tables), no default grid; tests in `references.test.ts`, `schemas.test.ts`.

- [x] 11. The search's cost before you start
  - The prompt at an unsearched container reads `E SEARCH 2 MIN NOISE +1` (+ `NERVE -1` for the body), words from `explore.labels`, numbers from the container's `search`; a searched one reads `E LOOK` (or `OPEN`). e2e in `loot.spec.ts`.
  - _Requirements: 4.2_
  - Done by Kiro (11 Nov 2026): `scenes/search-prompt.ts`; `NOISE` and `NERVE` are left out when 0 (the fridge reads `E SEARCH 1 MIN`); labels `searchMinutes`, `searchNoise`, `searchNerve`; `test/search-prompt.test.ts`, e2e in `loot.spec.ts` and `house.spec.ts`.

- [x] 12. The two missing loot entries
  - `fridge`: the note "DON'T OPEN THE CELLAR" (weight 1): a new item (id, 1×1, weight, close-up text) or a caption-only find (decide: an item needs an icon; ask the human for art or use the existing `aid`/`tape` icons, DRAFT). `cellar-shelves`: `fuse` back in `fixed`. Data test: the tables equal design A.3.
  - _Requirements: 5.4_
  - Done by Kiro (11 Nov 2026): decided an item, `cellar-note` (1×1, 0.01 kg, no use), with a bag image drawn in the palette by Kiro (DRAFT until the human draws one) and the `map` strip icon; `test/loot-tables.test.ts` checks the tables equal A.3.

- [x] 13. Weight: no running when heavy; one max rule for every arrival
  - Kit: `canRun(state, data)` (false while `loadOf` is heavy or full); a `tick` with gait `run` while heavy is refused or charged as walk (decide, log it); the game's walker gets `run = false` while heavy. One comparison for the max (`loadOf` uses ≥; `moveItem` uses >): use `loadOf`. Pickups through `interact`, purchases and `debugGrantItem` over the max: refuse pickups and purchases; debug grants still allowed (logged). Tests.
  - _Requirements: 3.2, 3.3_
  - Done by Kiro (11 Nov 2026): decided a heavy run step is taken and charged as a walk step (logged once, `heavyWalk`); `overMax` (grid.ts) is the one rule: an arrival may reach the max, never pass it; `loadOf` reads full at the max (nothing with weight can arrive). `inventory/weight.ts` (`weightAllows`, `canRun`); pickups and purchases refused over the max, debug grants allowed and logged (`overMax`). The game already kept the walker from running while heavy.

- [x] 14. The camera slot
  - A `camera` container (1 slot) holding the camcorder and the cassette in it: the active cassette shown as a placement; `swapCassette` and the bag move a cassette in and out of the camera; the bag's top row is the hands and the camera (docs/UI_HAUNTING.md). Kit tests; e2e: swap the cassette from the bag.
  - _Requirements: 1.4_
  - Done by Kiro (11 Nov 2026): a bag container flagged `camera` (1×1; drawn beside the belt: the top row would sit under the camcorder's OSD); its one placement is the active cassette (`cameraPlacement`), shown with the minutes left. A cassette unit moved in is loaded as a fresh blank (the old one stays a spare, as `swapCassette` leaves it); nothing is lifted out of it. Kit tests in `bag.test.ts`; e2e: the TV cabinet's cassette into the camera.

- [x] 15. Two hands and the belt (with combat task 23)
  - In the bag: a two-handed item in a hand needs the other hand empty (or show it held in both). In a fight: thrown items, bandages and painkillers come from the belt and the hands only (not the backpack); the fight env reads those containers (not `inventory` counts). Kit tests in `run/bag.test.ts` and `run/fight.test.ts`.
  - _Requirements: 1.5, 1.6_
  - Done by Kiro (11 Nov 2026): `inventory/reach.ts`: a fight reaches the hands and the containers flagged `quick` (in the data: the belt and the pockets; Req 1.6 only keeps the backpack out); `useFromReach` takes the used unit off the belt. Two-handed: refused into a hand with the other one full, and nothing joins it. Tests in `fight.test.ts`.

- [x] 16. Retire the body's `gives`
  - The body is a search container now: remove `gives` from `explore/hotspots.ts`, `run/explore.ts` `interact`, `data/references.ts` and the fixture; rewrite `run/body-key.test.ts` to find the key by searching; note the change in `.kiro/specs/farmhouse-v2/` (Req 8.2 said 4b replaces `gives`).
  - _Requirements: design Q5_
  - Done by Kiro (11 Nov 2026): `gives` is gone from the kit, the schema, the references and the fixture; `body-key.test.ts` searches the body and takes the key. (farmhouse-v2 Req 8.2's note is left to the human: that spec file had uncommitted changes on the PC.)

- [x] 17. Cursed tapes in the stash (with finishers task 16)
  - `sellTape` / `burnTape` take the tape from the stash when it is there (the stash is not in the carried counts); the bag's M/B act on the tape under the focus in either grid. Tests.
  - _Requirements: 6.3_
  - Done by Kiro (11 Nov 2026): `sellTape` / `burnTape` take an optional `from` (`van`); without it they take a carried tape, or the stashed one when none is carried. The bag sends `from` for the tape under the brackets. Tests in `fight.test.ts`.

- [x] 18. The bag view: mouse drag, reduce flashing, the hum, numbers in data
  - Drag an item with the mouse (pointer down lifts, up drops; R still turns); "reduce flashing" stops the twitch and the search beat's dots (a stained cell and the minutes text stay); a hum for cursed tapes while the bag is open (no sound in `audio.json`: ask the human; a DRAFT reuse of `lights_hum_loop` is an option); move the 1200 ms beat, 150/160 ms twitch, 300 ms dots, label offsets (−22, −24, +8, +12), tape height 20, bracket arm 12, 14 stain specks and the 712/128 fallbacks into `bagView`; use or remove `labels.empty`. Screenshot.
  - _Requirements: 2.5, 7.2, 7.3, 7.4_
  - Done by Kiro (11 Nov 2026): pointer down lifts, up on another cell drops (a click still lifts and drops); reduce flashing stills the twitch and the dots; the hum is a DRAFT reuse of `lights_hum_loop` (`bagView.hum`, the human to pick a sound); timings, tape offsets, bracket, stain specks and fallbacks are in `bagView`; `labels.empty` is used by the camera's label.

- [x] 19. Playtest: the bag
  - The area panel's bag section: search buttons for the containers in reach (with cost), the bag, the stash and the open container as small grids, moveItem by select boxes, takeAll; the debug panel shows the weight and the load. `test:ui` case with a screenshot.
  - _Requirements: 8.2_
  - Done by Kiro (11 Nov 2026): `playtest/panels/area-bag.ts` (search buttons with cost, grids as text, move by select boxes, take all; the camera as a line, a target for a cassette); the debug panel's weight line; `test:ui` case `the bag` (run on the PC: the container can't run test:ui).

- [x] 20. Docs
  - GDD: a section on the bag (containers, hands, turning, weight and its limits, the stash) and on searching (cost, seeded finds, the odds in the log), §13 controls (I, R, G, U, B/M); `docs/IMPLEMENTATION_PLAN.md` says `loot.json`: point it to `items.json` `loot` (design Q1; the plan is the human's doc: propose the edit, don't commit it).
  - _Requirements: 8.3_
  - Done by Kiro (11 Nov 2026): GDD §9a and §13; `docs/IMPLEMENTATION_PLAN.md` line 88 now says `items.json` `loot.tables` (the human's doc: review before committing).

- [x] 21. e2e coverage, final checks and the log
  - `loot.spec.ts`: the van stash (put an item in, go back to the area, come back: it is there), the heavy walk (speed drops over the limit), the body searched end to end (Nerve −1, the key), R turns a held item, a click lifts and drops; screenshots `bag-stash.png`, `loot-body.png`. Run every check; `docs/SPEC_QUEUE.md` row 4b; `docs/KIRO_USAGE.md` row.
  - _Requirements: 9.1, 9.3_
  - Done by Kiro (11 Nov 2026), partly: e2e for the cost prompt, R, click and drag, the camera slot, the van stash, the body (`house.spec.ts`, screenshot `loot-body.png`). The heavy walk is covered by kit tests only (an e2e would need 10 kg of finds). `docs/SPEC_QUEUE.md` and `docs/KIRO_USAGE.md` are left for Kiro's review (this was not Kiro's work).
