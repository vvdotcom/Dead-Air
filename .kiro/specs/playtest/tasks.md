# Tasks: playtest

One task = one reviewable diff, about 30 minutes. Run from `dead-air/`. Run one task at a time and stop for review after each (working-agreement.md).

Every task ends with `pnpm typecheck` and `pnpm test` passing. A task that touches the page or its panels is done only when `pnpm test:ui` passes too (Req 15.5). A task that changes how the game plays updates `docs/GDD.md` in the same diff.

Order: tasks 1–9 make a rough Dusk → Dawn loop clickable for three nights (stub costs). Tasks 10–20 fill in meters, time, economy, road events and the confrontation. Tasks 21–26 add the debug panel, the live tick, replay and the property tests. Task 27 is the final check.

## Workspace and data

- [x] 1. Workspace base
  - If `pnpm` is missing, ask the human, then `npm install -g pnpm@12.18.0`.
  - Add the root `package.json` (private, `"type": "module"`, `packageManager: "pnpm@12.18.0"`, engines `^22.18.0 || ^24.0.0 || >=26.0.0`, the script table of design §4.2 with the stubs), `pnpm-workspace.yaml` (`saveExact: true`), `tsconfig.base.json`, `vitest.config.ts`.
  - Add `packages/horror-kit/package.json` (dependency `ajv` 8.20.0), `tsconfig.json` (no DOM), `tsconfig.test.json`, `src/index.ts`. Add `games/dead-air/package.json` (`horror-kit: workspace:*`), `tsconfig.json`, `vite.config.ts` (root, `base: './'`, port 5173 `strictPort`).
  - Add `tools/scripts/tsconfig.json` and `tools/scripts/stub.ts` (prints `STUB <name>: owned by row <n>`, exits 0).
  - Add `games/dead-air/playtest/index.html` and `main.ts`, which imports `../assets/palette/dead-air-16.css` and shows "playtest: booting".
  - Add `packages/horror-kit/src/data/ajv-smoke.test.ts`: constructs `Ajv2020` from `ajv/dist/2020.js` and compiles a trivial schema.
  - Add to `.gitignore`: `.vitest/`, `games/dead-air/playtest/screenshots/*`, `!games/dead-air/playtest/screenshots/README.md`.
  - Update `.kiro/steering/structure.md` with `core/`, `data/` validation, `economy/`, `road/`, `run/`, `tools/scripts/`, `games/dead-air/playtest/`.
  - Done when: `pnpm install` succeeds (approve only the build scripts a package needs, and record them in `pnpm-workspace.yaml`); `pnpm typecheck` and `pnpm test` pass; `node --input-type=module -e "import A from 'ajv/dist/2020.js'; new A()"` run in `packages/horror-kit` exits 0; with `pnpm dev` running, `Invoke-WebRequest http://localhost:5173/playtest/` returns 200; `pnpm check:palette` prints the STUB line and exits 0; no `phaser` in any `package.json`.
  - _Requirements: 1.1–1.8, 1.10_

- [x] 2. `check:kit-boundary` and `test:related`
  - `tools/scripts/lib/words.ts` (word splitting, design §4.4) and `words.test.ts`.
  - `tools/scripts/lib/load-game-data.ts`: list games and data files, read JSON, read `kit-boundary.json`.
  - `tools/scripts/check-kit-boundary.ts`: forbidden list from data plus `games/dead-air/kit-boundary.json`; scan the kit `src`, the kit `schemas` and `tools/horror-kit-mcp/src` if present.
  - `games/dead-air/kit-boundary.json` (design §4.4).
  - `tools/scripts/check-kit-boundary.test.ts` with fixtures in `tools/scripts/__fixtures__/kit-boundary/`: clean, `games/` import, entity id, area name, buyer id, camelCase variant, background stem, generic words passing.
  - `tools/scripts/test-related.ts` and `lib/read-stdin.ts`: argv files, else `.ts` paths in stdin JSON, else the "no file given" message; tests for both input paths.
  - Done when: the tests pass; `pnpm check:kit-boundary` exits 0 on the current kit; `pnpm test:related` with no arguments prints `test:related: no file given` and exits 0.
  - _Requirements: 1.9, 1.12–1.14, 13.3_

- [x] 3. Kit core: RNG, hash, log
  - `src/core/rng.ts` (mulberry32, `intBelow` with rejection sampling), `hash.ts` (`canonicalJson`, `fnv1a32`, `dataHash`), `log.ts` (types, `Emit`).
  - Tests: RNG reproducibility from a seed, `intBelow` range and exactness on small `n`, hash stable under key order, log entry shape.
  - `src/core/no-ambient-randomness.test.ts`: scans `src` for `Math.random`, `Date.now`, `performance.now`, `crypto`.
  - Done when: tests pass; `pnpm check:kit-boundary` exits 0.
  - _Requirements: 11.1, 12.1_

- [x] 4. Kit data validation and `validate:data`
  - `src/data/types.ts` (`KitData` and per-role types), `validate.ts` (`createValidator`, `validateDataSet`), `references.ts` (design §5.3), `__fixtures__/kit-data.ts` (generic fixture game), tests.
  - `games/dead-air/src/data/manifest.ts`, `shop-bindings.ts`, `cross-checks.ts`.
  - `tools/scripts/validate-data.ts` (design §4.3).
  - `games/dead-air/test/data.test.ts`: every data file validated through the manifest. Mark it `todo` for the roles whose schema arrives in tasks 5–6.
  - Done when: kit tests pass; `pnpm validate:data` exits 1 and lists only the missing schemas (`economy`, `endings`, `events`, `items`, `riders`, `scanner`, `upgrades`) and errors from the stub schemas that tasks 5–6 replace.
  - _Requirements: 1.11, 3.1–3.3, 3.8_

- [x] 5. Schemas: economy, endings, events (and their data)
  - `packages/horror-kit/schemas/economy.schema.json`, `endings.schema.json`, `events.schema.json` (design §5.4).
  - `economy.json`: KLSM `priceDrops: true`, `liveFeed: true`; Eye `strengthensEntity: true` instead of `extra`; `actionMinutes: { trim: 5, burn: 5, sell: 5 }`.
  - `endings.json`: append the D12 `evicted` draft.
  - `src/data/schemas.test.ts`: strict compile, plus one minimal invalid document per new schema with its expected pointer (an unknown event effect key, a bad outcome string, two fallback endings, a buyer that buys `main` without `flat.main`).
  - GDD §3 Sell (the KLSM and Eye deadlines, the price-drop formula, 5 min per sale, trim and burn), §12 (EVICTED, marked draft).
  - Done when: these three roles validate in `pnpm validate:data`; the schema tests pass; `pnpm check:kit-boundary` exits 0 (the schemas are scanned).
  - _Requirements: 3.4–3.7, 7.11, D10–D12, D24, D32_

- [x] 6. Schemas: items, riders, scanner, upgrades; tighten game, area, entity, standoff (and their data)
  - New `items`, `riders`, `scanner`, `upgrades` schemas; tightened `game`, `area`, `entity`, `standoff` (design §5.4). Fix `puzzle`, `theme` or `save-envelope` only if they fail strict compile.
  - `game.json`: `signal.highwayDetour`, `signal.spotWalkSeconds`, `meters.static.exposurePerEntityMinute`, `meters.static.exposureToStatic`, `van.tankGallons`, `confrontation`.
  - `areas.json`: `drive` for the three call areas.
  - `standoff.json`: remove `exposureToStatic`.
  - Negative schema tests for the four new schemas.
  - Finish `data.test.ts` (no `todo` left).
  - GDD §3 Drive (drive times), Confrontation (Film it Static at sale), §4 (tank 15 gal, exposure from entity footage, detour 20 min / 10 mi).
  - Done when: `pnpm validate:data` exits 0; `data.test.ts` passes; `pnpm check:kit-boundary` exits 0.
  - _Requirements: 3.4–3.8, 13.1, D1, D2, D7, D8, D19, D21_

## Rough loop (stub costs)

- [x] 7. Kit run skeleton
  - `src/meters/bounds.ts` and a first `meters.ts` (`changeMeter`: clamp, cents, one `meter` entry; thresholds come in task 10).
  - `src/run/state.ts`, `commands.ts` (every Command type of design §10.2), `phases.ts` (transition table as data), `entry.ts` (entry effects), `reducer.ts`, `run.ts` (`newRun`, `dispatch`, snapshots), `preview.ts`, `riders.ts`, `endings.ts`.
  - Handlers in `dusk.ts`, `drive.ts`, `area.ts`, `van.ts`, `confrontation.ts`, `dawn.ts` for: `pickRider`, `pickCall` (clock start, no events yet), `skipNight`, `arrive`, `park`, `walkToVan`, `walkToArea`, `setChainComplete`, `confront`, `resolveConfrontation` (area done or lost and the banish count only), `endNight`, `goToDawn`, `nextNight`, `note`. Every other Command is rejected as "not implemented yet".
  - Rent at dawn of `rent.dueAtDawnOfNight`; endings in data order with the fallback and the modifier.
  - Tests on fixture data: the transition table (every allowed and one rejected transition per phase), a rejected Command leaves the state unchanged with one `error` entry, three nights reach Ended, rent paid and unpaid, every ending including the fallback and the modifier.
  - Done when: tests pass.
  - _Requirements: 8.1–8.5, 8.12–8.15, 11.2_

- [x] 8. Page shell, data errors, registry, dev API, `test:ui` setup
  - `playtest/shell/load-data.ts` (globs, `?break=`), `data-error.ts`, `shell.ts` (layout, dispatch, render, exception handling), `registry.ts` and `registry.test.ts`, `dom.ts` (`h`, `actionButton` using `preview`), `cost-label.ts`, `dev-api.ts`.
  - `games/dead-air/src/data/context.ts` builds the `RunContext`.
  - `playtest/styles.css` with palette variables only.
  - `playtest/playwright.config.ts`, `tsconfig.e2e.json`, `e2e/helpers.ts` (console collector, `shot` with the scroll and overlap checks), `e2e/playtest.spec.ts` with the `data-error` case and a Dusk screenshot.
  - `playtest/screenshots/README.md` (what the folder is, that `test:ui` writes it, that it is ignored by git).
  - Run `pnpm exec playwright install chromium` once.
  - Done when: `pnpm test:ui` passes and writes `data-error.png` and `dusk.png`.
  - _Requirements: 2.1–2.5, 3.3, 14.1–14.3, 15.1–15.3, 15.6_

- [x] 9. Stub panels for every phase; click through three nights
  - `playtest/panels/index.ts` and one panel per slot (`dusk`, `drive`, `park`, `area-stub`, `confrontation-placeholder`, `van`, `sell`, `dawn`, `ended`), each with buttons for the task 7 Commands, labelled as stubs where later tasks fill them in. Placeholders carry the "replaced by spec …" labels.
  - The e2e test clicks real buttons through night 1 and dispatches nights 2 and 3, with one screenshot per phase.
  - Done when: `pnpm test:ui` passes with screenshots for every phase except `standoff`. **The rough loop is clickable.**
  - _Requirements: 9.1–9.3, 9.5, 9.8, 9.10, 9.15–9.17 (layout only), 14.2, 15.2, 15.4_

## Meters and time

- [x] 10. Kit meters, clock and time advance
  - `meters.ts`: static thresholds, `atMin` entries, `halt` flags, packs and cassettes.
  - `clock.ts` (`secondsSinceStart`, `formatClock`, `latestDeadline`, `priceMultiplier`).
  - `time.ts` (`advance`, design §7.3).
  - Tests: clamping and its log entry, cents, a threshold crossed once and again after going below, `atMin` once, midnight wrap, the price multiplier at 03:59, 04:00, 05:00 and 05:59, the exact spread of totals, stopping at `clock.end`, stopping on battery or tape 0, noise never below 0.
  - Done when: tests pass.
  - _Requirements: 4.1–4.13_

- [x] 11. Signal and area actions
  - `src/meters/signal.ts` and tests.
  - In `run/area.ts`: `explore`, `record` (clips with exposure; shortfall), `walkToSpot`/`walkFromSpot`, `useItem` (coffee), and the walking costs of `park`, `walkToVan` and `walkToArea` (parking `walkSeconds`).
  - `src/economy/clips.ts` (`Clip`, `addClip`).
  - Night reset and clock start wired; `clock-end` → Sell; Sell deadline → Dawn.
  - Tests on fixture data, including recording that stops on battery 0, a walk that crosses `clock.end`, and the signal bars at each location kind.
  - Done when: tests pass.
  - _Requirements: 4.5–4.12, 5.1–5.6, 8.7, 8.9, 9.6, 9.7_

- [x] 12. Van actions and halts
  - In `run/van.ts`: `idle`, `swapBattery`, `swapCassette`, `tick`.
  - In `reducer.ts`: the `static-max`, `stranded` and nerve-0 handling (8.8, 8.10, 8.11).
  - Tests: idle totals exactly per 10 minutes, swap picks the fullest, nerve 0 drops the camera cassette and its clips, gas 0 while idling → Dawn, Static max in the middle of a Command → Ended with `static`.
  - Done when: tests pass.
  - _Requirements: 8.8, 8.10, 8.11, 9.8, 10.4 (kit side)_

- [x] 13. Area and Van panels with real costs
  - `area-stub.ts`: minutes input, entity choice, spot buttons with bars, coffee, chain-complete toggle, Confrontation button, each from `actionButton` with its Preview cost.
  - `van.ts`: idle, swaps, coffee, walk back, end night.
  - The e2e test explores, records, idles and swaps, and checks that one button's cost label equals the change in `getState()` after the click.
  - Done when: `pnpm test:ui` passes.
  - _Requirements: 9.5–9.8, 9.18_

## Economy

- [x] 14. Kit economy
  - `src/economy/offers.ts`, `sales.ts`, `shop.ts`, `upgrades.ts`; `trim` and `burn` in `clips.ts`.
  - Tests: per-minute and flat offers, "won't buy", the deadline at and before, the price drop with `priceMultiplierTonight`, `staticAdded` with exposure and the multiplier, rounding to whole dollars, trim zeroes exposure, burn Static per category, purchase refusals (cash, tank), exactly-once charges, the `perDusk` limit, an already-installed upgrade.
  - Done when: tests pass.
  - _Requirements: 6.1–6.14_

- [x] 15. Wire the economy into the run
  - `buy`, `buyUpgrade` (Dusk); `trim`, `burn`, `sell`, `driveToHighway` (Van, Sell); the mast live sale on `record` and Film it; `strengthensEntity`; tonight's sales and losses in the Dawn entry.
  - Tests on fixture data: sell refused without signal, then accepted after `driveToHighway`; the highway location cleared on leaving; a sale at 05:58 re-priced after the sale time; unsold clips lost at Dawn; `disablesTrimAndBurn`.
  - Done when: tests pass.
  - _Requirements: 5.4, 6.7–6.13, 8.12, 9.9_

- [x] 16. Dusk shop, clip and sell table, Dawn summary
  - `dusk.ts`: shop quantity buttons, upgrades, riders, calls with the scanner meanings, the autosave line.
  - `clips.ts` shared by `van.ts` and `sell.ts`: offers per buyer, trim, burn, sell, and the highway option with its cost.
  - `sell.ts`: buyer deadlines, go to dawn.
  - `dawn.ts`: cash, Static, Conscience, rent, sold, lost, rider.
  - The e2e test buys at Dusk, sells one clip, and screenshots Sell and Dawn.
  - Done when: `pnpm test:ui` passes.
  - _Requirements: 9.1, 9.8, 9.9, 9.15, 9.16_

## Road events and the confrontation

- [x] 17. Kit road events
  - `src/road/requirements.ts`, `deck.ts`, `roll.ts`, `effects.ts`.
  - Tests on fixture data: requirement parsing and evaluation, uniform draws without replacement (every subset is reachable over seeds, never a duplicate), a deck smaller than `eventsPerDrive`, odds 0 and 100, every effect key, `timeMinutes` positive and negative, `footageMinutes` with too little tape, `tapeConfiscated` with and without clips.
  - Done when: tests pass.
  - _Requirements: 7.1–7.11_

- [x] 18. Wire road events into the run
  - `pickCall` draws events; `chooseOption` rolls, applies, logs `r`, `oddsShown` and `oddsUsed`; `riderReaction` whatever the roll; omen; `standoff:` opens `pendingStandoff`; `stranded` → Dawn; `arrive` charges `max(0, drive.minutes + cut)` and `miles × drivePerMile`; `standoffOutcome` sets the flags; Commands other than `standoffOutcome`, `note` and `debug*` are refused while a standoff is open.
  - Tests on fixture data and on the real data (in `games/dead-air/test/`): the drive cut, the rider leaving on "Lie", the 911 option disabled without signal, a Del-only option without Del.
  - Done when: tests pass.
  - _Requirements: 7.1–7.10, 8.6, 9.4 (kit side)_

- [x] 19. Drive panel and standoff placeholder
  - `drive.ts`: event cards with exact odds, requirement reasons, the outcome of each resolved card, and the drive cost on Arrive. Options show their data effects, not a Preview (9.18).
  - `standoff-placeholder.ts`: overlay with the entity's standoff block and the outcome buttons.
  - The e2e test resolves both cards by clicking and screenshots `drive` and `standoff`.
  - Done when: `pnpm test:ui` passes.
  - _Requirements: 7.2, 9.2, 9.4_

- [x] 20. Confrontation, lesser-horror triggers and van visits
  - Kit `run/confrontation.ts`: Film it (main clip, area done, stronger), Banish (entity static or `banishDefault`, conscience, banish clip, count, done), Escape (`escape.static`, lost); the walk to the van after.
  - `triggerLesser`, `vanVisit`.
  - Panel updates: confrontation buttons with their results, the area trigger, the van-visit button.
  - Tests on the real data: the Banish Static for each main entity (−20 default, −30 where the entity sets it), a banish clip only when `clip` is not null.
  - Done when: tests pass; `pnpm test:ui` passes with the `confrontation` screenshot.
  - _Requirements: 9.4, 9.10–9.14, D8, D25_

## Debug, replay, properties

- [x] 21. Debug panel
  - Kit: `debugJump` (entry effects, D23 context), `debugGrantItem`, `debugRiderLeaves` in `run/debug.ts`, with tests.
  - Page: `debug/debug-panel.ts`, `meters-view.ts`, `log-view.ts` (last 500 entries, auto-scroll, `src` shown as file paths); seed field and restart; jump; grant item; rider-leaves buttons; `nightScaling` shown.
  - The e2e test restarts with a seed (log and inputs cleared), jumps to each phase, and grants the first aid kit to enable the overpass "Help" option.
  - Done when: `pnpm test:ui` passes.
  - _Requirements: 10.1–10.3, 10.5–10.7, D23, D28, D29_

- [x] 22. Live tick and clock speed
  - `playtest/shell/tick-loop.ts` and the speed control (paused by default).
  - The e2e test sets ×16 in the Area for about one second, checks the clock moved, and that the input list holds `tick` Commands; it checks the speed returns to paused after a phase change.
  - Done when: `pnpm test:ui` passes.
  - _Requirements: 10.4, D26_

- [x] 23. Replay and export
  - Kit `run/replay.ts` (`exportRun`, `replay`, `replayFile`) and tests.
  - `games/dead-air/test/scripted-run.test.ts`: a three-night input list on the real data reaches Ended, `replay` gives an equal log, a changed hash reports `data-changed`.
  - Page: `shell/export.ts`, the "Export run log" button, `__playtest.replay`.
  - The e2e test downloads the file, replays it in the page and compares the logs.
  - Done when: tests and `pnpm test:ui` pass.
  - _Requirements: 10.8, 11.3–11.7_

- [x] 24. Property tests: harness, meters in range, costs paid once
  - `games/dead-air/test/properties/arbitraries.ts`, `harness.ts`, `meters-in-range.test.ts`, `costs-once.test.ts` (including Preview equals dispatch and the non-empty `src` check of Req 13.2).
  - Done when: both properties pass at `numRuns: 200`; any bug they find is fixed in the kit with a regression unit test.
  - _Requirements: 12.2, 13.2_

- [x] 25. Property tests: odds, price, determinism
  - `odds.test.ts`, `price.test.ts`, `determinism.test.ts`.
  - Done when: the properties pass; any bug they find is fixed in the kit with a regression unit test.
  - _Requirements: 12.2, 11.3_

- [x] 26. Extensibility check and palette literals
  - The e2e fake `area` panel (Req 14.4).
  - `playtest/palette-literals.test.ts` (design §11.6).
  - Check that every slot's panel goes through `registerPanel` (no direct imports of panels in `shell.ts`).
  - Done when: `pnpm test` and `pnpm test:ui` pass; every screenshot of Req 15.2 exists.
  - _Requirements: 2.2, 14.2–14.4, 15.2_

- [x] 27. Final check and log
  - Run `pnpm typecheck`, `pnpm test`, `pnpm validate:data`, `pnpm check:kit-boundary`, `pnpm test:ui`, and confirm each exits 0.
  - Re-read `requirements.md` and tick each criterion against a test or a screenshot. List any criterion that is not covered.
  - Update the module table in `packages/horror-kit/README.md` (`core`, `data`, `meters`, `economy`, `road`, `run`).
  - Mark row 0p done in `docs/SPEC_QUEUE.md`.
  - Add a row to `docs/KIRO_USAGE.md` (date, spec `playtest`, what Kiro built, what the human changed).
  - _Requirements: all_
