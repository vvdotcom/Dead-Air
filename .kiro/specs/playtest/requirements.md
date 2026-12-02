# Requirements: playtest

A greybox web page where the whole DEAD AIR loop can be played, to test whether the mechanics and flow work and to tune numbers. Function over looks. It is a dev tool, not the game, but it runs on the real kit systems and the real data, so nothing built here is thrown away.

Sources: `docs/GDD.md` §3 to §12, `.kiro/steering/{product,tech,structure,working-agreement,kit-boundary,data-rules,testing,horror-feel,ip-guardrails}.md`, every file in `games/dead-air/data/`. Where the GDD and the JSON disagree, the JSON wins (product.md). Status: **approved** (answers applied, see "Decisions").

## Introduction

- Page: `games/dead-air/playtest/index.html`, served by `pnpm dev` at `http://localhost:5173/playtest/`. Plain TypeScript and DOM. No Phaser, no framework.
- Kit systems (pure TypeScript, no DOM, seeded RNG injected) live in `packages/horror-kit/src/`: `core/` (RNG, hash, log), `data/` (validation), `meters/` (meters, clock, time steps, signal), `economy/`, `road/` (road events), `run/` (run state machine, replay). `structure.md` gains `core/`, `economy/`, `road/`, `run/`, `tools/scripts/` and `games/dead-air/playtest/` in this spec.
- Game glue (data-file-to-schema manifest, shop bindings, cross-file checks) lives in `games/dead-air/src/`; the page and its panels live in `games/dead-air/playtest/`.
- Out of scope, owned by later specs: Phaser 4 and the Boot scene (row 0 `workspace`), the farmhouse greybox (`tape-core`), the standoff resolver (`standoff`), the viewfinder shot (`viewfinder-shot`), the edit bay and real saving (`save-load`).

## Glossary

- **Command**: one player, debug or tick input, as a typed value (`{ type, ...payload }`). The only way the run changes.
- **Input list**: the ordered Commands of the current run, from its start.
- **Step**: one fixed time step of one real second of play, which is `clock.gameSecondsPerRealSecond` game seconds. Every per-second rate in the data is per real second (D5).
- **Log entry**: `{ seq, night, clock, phase, kind, text, numbers, src }`. `kind` is one of `meter` (every cost or gain of a meter), `time` (clock advance), `roll`, `threshold`, `transition`, `input`, `info`, `error`. `src` is the list of data paths the numbers came from, as `<role>#<JSON pointer>` (for example `economy#/shop/cassette`); the page shows the role as its file name.
- **Role**: the kit schema a data file is validated against (`game`, `area`, `entity`, `puzzle`, `standoff`, `economy`, `endings`, `events`, `items`, `riders`, `scanner`, `upgrades`).
- **Slot**: a named place in the page shell where a phase panel is mounted.
- **Preview**: the result of running a Command on a copy of the run without committing it; used to show a button's cost before it is pressed.

## Requirement 1: workspace base and scripts

1. THE SYSTEM SHALL provide a pnpm workspace with the packages `packages/horror-kit` and `games/dead-air`, `"type": "module"` in every `package.json`, and root `engines.node` set to `^22.18.0 || ^24.0.0 || >=26.0.0` (Node 22+, narrowed to the versions Vitest 5 supports and that run `.ts` scripts without a flag).
2. THE SYSTEM SHALL compile with TypeScript `strict: true`, and `pnpm typecheck` SHALL run `tsc --noEmit` for the kit, the game and `tools/scripts` and exit 0.
3. THE kit's TypeScript config SHALL not include the DOM library, so a kit file that uses `document` or `window` fails `pnpm typecheck`.
4. THE SYSTEM SHALL pin every dependency to an exact version (no `^`, no `~`). Versions are checked with `npm view <pkg> version` and the APIs against the official docs, and recorded in `design.md`.
5. THE SYSTEM SHALL configure Vite with `base: './'`, the project root at `games/dead-air`, port 5173 with `strictPort`.
6. WHEN `pnpm dev` runs THE SYSTEM SHALL serve `http://localhost:5173/playtest/` with HTTP 200.
7. THE SYSTEM SHALL NOT depend on Phaser or on any UI framework in this spec (checked by reading every `package.json`).
8. THE SYSTEM SHALL provide these root scripts as real implementations: `dev`, `test` (Vitest, single run), `test:related`, `test:ui`, `typecheck`, `validate:data`, `check:kit-boundary`.
9. WHEN `test:related` runs THE SYSTEM SHALL run `vitest related --run` on the `.ts` files given as arguments or, if none, on the existing `.ts` paths found in the hook JSON on stdin; IF no file is found THEN it SHALL print `test:related: no file given` and exit 0.
10. THE SYSTEM SHALL provide `check:palette`, `check:dither`, `build:web`, `test:save`, `test:perf`, `test:desktop`, `build:desktop`, `dist:win`, `dist:mac`, `dist:linux` and `build:mcp` as stubs that print `STUB <name>: owned by row <n>` (owners in `design.md`) and exit 0, so `npm run --if-present` from the hooks never fails on a missing script.
11. WHEN `validate:data` finds an invalid file THE SYSTEM SHALL print file, JSON pointer and message for each error and exit 1; WHEN every file in every `games/*/data` folder is valid it SHALL exit 0. A game folder without a `data` folder is skipped.
12. WHEN a file in `packages/horror-kit/src`, `packages/horror-kit/schemas` or `tools/horror-kit-mcp/src` (if it exists) imports from a path containing `games/`, or contains a forbidden name, THE `check:kit-boundary` script SHALL print file, line and the offending text and exit 1; otherwise exit 0.
13. THE forbidden names SHALL be derived at run time from every game's data: the `id` and `name` of every entry in `entities.json`, `areas.json`, `riders.json` and the buyers in `economy.json`, the file stems of every `background` value in `areas.json`, the `title` in `game.json`, plus the `forbid` list in `games/<game>/kit-boundary.json`. Names are matched as whole words, case-insensitively, after splitting identifiers in kebab, camel, Pascal and snake case; a leading "The" is dropped from names. Words in that file's `allow` list are never forbidden.
14. THE `check:kit-boundary` script SHALL have unit tests with fixture files for: a clean file, a `games/` import, an entity id, an area name, a buyer id, a camelCase variant, a background stem, and a generic word that must pass (`light`, `film`, `salt`).

## Requirement 2: the page shell

1. THE SYSTEM SHALL render `playtest/index.html` with plain TypeScript and the DOM only.
2. THE SYSTEM SHALL take every colour from the custom properties in `assets/palette/dead-air-16.css` and SHALL use a monospace font stack. A test SHALL fail if any CSS or TS file under `games/dead-air/playtest` contains a hex colour, `rgb(`, `rgba(`, `hsl(` or a named CSS colour.
3. THE SYSTEM SHALL show a phase region (left) and the debug panel (right, visible in every phase and in the data-error state). At 1280×720 the page SHALL not scroll and the two regions SHALL not overlap; the event log scrolls inside its own box.
4. THE SYSTEM SHALL change the run only by dispatching Commands, and SHALL re-render from state after each Command.
5. WHILE the page runs under the Vite dev server THE SYSTEM SHALL expose `window.__playtest` with `getState()`, `getLog()`, `getInputs()`, `dispatch(command)`, `preview(command)`, `restart(seed)`, `registerPanel(panel)` and `exportRun()`, so the UI test can drive it.

## Requirement 3: data loading and validation

1. WHEN the page starts THE SYSTEM SHALL load every `*.json` in `games/dead-air/data/` without a hard-coded file list (a new file is picked up automatically) and validate each one with Ajv (draft 2020-12) against the kit schema its role names.
2. THE SYSTEM SHALL keep one file-to-role manifest, in game glue (`games/dead-air/src/data/manifest.ts`), used by both the page and `validate:data`.
3. IF any file fails validation, has no role in the manifest, or fails a cross-file check (3.8), THEN THE SYSTEM SHALL show every error (file, JSON pointer, message) on the page and SHALL NOT start a run. The debug panel SHALL still render.
4. THE SYSTEM SHALL provide kit schemas for the files that have none: `economy`, `endings`, `events`, `items`, `riders`, `scanner`, `upgrades` (`.schema.json`). The existing `game`, `area`, `entity` and `standoff` schemas SHALL be tightened for every field the loop reads; `puzzle`, `theme` and `save-envelope` are compiled and left as they are.
5. THE schemas SHALL contain no DEAD AIR names (checked by `check:kit-boundary`, 1.12). Closed enums are used where the kit branches on a value: buyer `buys` categories, event effect keys, event outcome strings, `requires` forms, ending `when` keys, upgrade `slot`, the keys of `signal.bars`. Game-specific extra keys (for example an upgrade effect the kit never reads) are allowed by `additionalProperties` and never listed by name.
6. THE SYSTEM SHALL compile every kit schema in Ajv strict mode without warnings (a warning would be a console warning on the page, which fails `test:ui`).
7. THE SYSTEM SHALL have a Vitest test that loads every JSON in `games/dead-air/data` and validates it, plus one negative test per new schema (a minimal invalid document is rejected with the expected pointer).
8. THE SYSTEM SHALL run cross-file checks after schema validation: every area `main`/`lesser` entity exists; every `standoff:<id>@<where>` outcome names an entity with a `standoff` block; every `rider:`/`item:` requirement and `riderReaction` key names a rider or item; every shop binding names an item or meter; an item's `price` equals its `economy.shop` price when both exist; exactly one ending has `fallback: true`.

## Requirement 4: meters, clock and time (kit `meters/`)

1. THE SYSTEM SHALL implement the meters nerve, battery, tape, gas, static, conscience, cash and noise, with bounds from data: nerve, battery, static and conscience from `game.json` `meters.<name>.min/max`; tape from 0 to `start.cassetteMinutes`; gas from 0 to `van.tankGallons`; noise from 0 to `noise.max`; cash from 0 with no upper bound. A missing `min` means 0. Starting values come from `game.json` `start`.
2. THE SYSTEM SHALL clamp every change to the meter's bounds; WHEN a change is clamped THE SYSTEM SHALL log requested, applied and the bound that clamped it.
3. THE SYSTEM SHALL keep cash in whole cents, so prices such as $1.23 add up exactly.
4. THE SYSTEM SHALL keep battery per pack (a list of charge levels, one pack in the camera) and tape per cassette (a list of minutes left, one cassette in the camera), as `game.json` scopes say. The battery and tape meters show the camera's pack and cassette.
5. WHEN a night starts THE SYSTEM SHALL reset nerve to `start.nerve` and noise to 0, and keep every other meter.
6. THE SYSTEM SHALL advance time only in whole Steps. A cost given in game minutes takes `minutes × 60 / gameSecondsPerRealSecond` Steps; a cost given in real seconds (`walkSeconds`, `spotWalkSeconds`) takes that many Steps.
7. ON each Step THE SYSTEM SHALL add `gameSecondsPerRealSecond` game seconds to the clock, apply the activity's per-second rates (recording: battery `-drainPerSecond.recording`, noise `+noise.recordPerSecond`; walking: noise `+noise.walk`), then decay noise by `noise.decayPerSecond`, never below 0.
8. THE SYSTEM SHALL spread a total given per action (tape minutes, van idle charge and gas) evenly over the action's Steps so the total after the last Step equals the total in data exactly.
9. WHEN static crosses a value in `meters.static.thresholds` upward THE SYSTEM SHALL log a `threshold` entry with meter, threshold, effect and before/after values, once per crossing. Going back below and crossing again logs again.
10. WHEN nerve, battery, tape or gas reaches its minimum THE SYSTEM SHALL log a `threshold` entry carrying that meter's `atMin` from data.
11. THE clock SHALL start at `clock.start`, cross midnight, and render as `HH:MM`. Game time may run past `clock.end` only in the Sell phase, up to the latest buyer deadline.
12. WHEN a time advance reaches `clock.end` THE SYSTEM SHALL stop at that Step, log the Steps done and not done, and apply Requirement 8.9.
13. THE price multiplier of a buyer with `priceDrops: true` SHALL be `max(0, 1 - clock.priceDropPerHour × floor(hours since clock.priceDropFrom))`, which is 1 before `priceDropFrom`; every other buyer's is 1.

## Requirement 5: signal (kit `meters/`)

1. THE SYSTEM SHALL return signal bars for the location kinds `highway` (`signal.bars.highway`; also used for the whole Drive phase), `van`, `area` (`signal.bars.areaDefault`) and `spot` (that spot's `bars` in `areas.json`).
2. WHERE an installed upgrade has the effect `signalAtVan`, THE SYSTEM SHALL return that value at the van; otherwise `signal.bars.vanWithout`.
3. THE SYSTEM SHALL answer "can do X" for `sellByPhone`, `call911` and `pageJune` by comparing bars to `signal.neededFor`.
4. WHEN an action needs signal and the bars are too low THE SYSTEM SHALL refuse it, and log the bars, the needed value and the `noServiceSound` key.
5. WHEN the player walks to a signal spot or back THE SYSTEM SHALL charge the spot's `walkSeconds` if present, else `signal.spotWalkSeconds`, with walking noise.
6. THE pager SHALL not depend on signal.

## Requirement 6: economy (kit `economy/`)

1. THE clip categories SHALL be `ordinary`, `entity-trimmed`, `entity-kept`, `main` and `banish`. A clip has an id, category, minutes, entity id (if any), exposure, cassette id, area and night.
2. THE SYSTEM SHALL compute an offer for a clip and a buyer as `{ cents, staticAdded }`, or `no-offer` with a reason, from data only.
3. IF the clip's category is not in the buyer's `buys` THEN THE SYSTEM SHALL return `no-offer` (reason `category`), shown as "won't buy".
4. WHEN the category is priced per minute THE SYSTEM SHALL compute `pricePerMinute[category] × minutes × buyerMultiplier × priceMultiplierTonight`; WHEN it is flat (`main`, `banish`) `flat[category] × buyerMultiplier × priceMultiplierTonight`; the result is rounded to whole dollars.
5. THE SYSTEM SHALL compute `staticAdded` as `(base + exposure × meters.static.exposureToStatic) × staticMultiplier`, where `base` is `staticOnSell.entityKeptPerMinute × minutes` for `entity-kept`, `staticOnSell.mainFilmIt` for `main`, and 0 otherwise. Exposure turns into Static only when the clip is sold (tape-core Requirement 3.2).
6. THE offer SHALL never be negative, whatever the clock, multipliers or clip length.
7. THE SYSTEM SHALL reject a sale at or after the buyer's `deadline` (reason `deadline`) and when signal is too low (Requirement 5).
8. WHEN a sale is accepted THE SYSTEM SHALL charge `economy.actionMinutes.sell` of game time, then remove the clip, add the cash and the Static, and log all three with the buyer, the multipliers and the formula inputs, exactly once. WHERE the buyer has `strengthensEntity: true` and the clip has an entity, THE SYSTEM SHALL flag that entity as stronger.
9. WHEN the player trims an `entity-kept` clip THE SYSTEM SHALL charge `economy.actionMinutes.trim`, change the category to `entity-trimmed`, and set its exposure to 0. WHEN the player burns a clip THE SYSTEM SHALL charge `economy.actionMinutes.burn`, remove it, and for `entity-kept`, `entity-trimmed` and `main` clips apply `staticOnBurn.entityClipPerMinute × minutes`. Trim applies only to `entity-kept`; `banish` clips cannot be burned.
10. WHERE an installed upgrade has `disablesTrimAndBurn`, THE SYSTEM SHALL refuse trim and burn.
11. WHERE an installed upgrade has `sellLiveFullPrice`, THE SYSTEM SHALL sell each new clip, at the moment it is made, to the buyer with `liveFeed: true` at full price (both price multipliers set to 1), with no signal check and no sale time, if that buyer buys the category.
12. THE shop SHALL sell the `economy.shop` entries at their prices, through the shop bindings in game glue (`fuelPerGallon` to the gas meter, the others to items). A bought battery pack adds a pack charged to its item `use.battery`; a bought cassette adds a cassette of `start.cassetteMinutes`.
13. WHEN a purchase would take cash below 0, or gas above `van.tankGallons`, THE SYSTEM SHALL refuse it with no change and log the reason. WHEN it succeeds THE SYSTEM SHALL subtract exactly `price × quantity` once and add exactly `quantity`.
14. THE SYSTEM SHALL allow at most `upgrades.perDusk` upgrade purchases per Dusk, refuse an upgrade already installed, charge its `price`, and keep it for the rest of the run. Effects the loop does not read are stored and shown only.

## Requirement 7: road events (kit `road/`)

1. WHEN the player chooses a call THE SYSTEM SHALL draw `eventsPerDrive` events (from the area entry that has `eventsPerDrive`) with the seeded RNG: uniformly, without replacement, from the events that have at least one option whose requirement is met. IF fewer are eligible THEN it SHALL draw all of them.
2. FOR each option THE SYSTEM SHALL show the label, the exact `odds` from data followed by `%`, and whether its `requires` is met (`rider:<id>` = that rider is riding; `item:<id>` = at least one carried; `signal>=<n>` = bars at the current location). An option whose requirement is not met is shown disabled with the reason and cannot be chosen.
3. WHEN the player picks an option THE SYSTEM SHALL draw one integer `r` in [0, 100) from the seeded RNG and succeed if `r < odds`; it SHALL log `r`, the odds shown, the odds used, and the outcome.
4. WHEN `odds` is 100 THE SYSTEM SHALL never fail; WHEN it is 0 it SHALL never succeed.
5. WHEN an outcome is an effects object THE SYSTEM SHALL apply each key exactly once and log each with its numbers: `nerve`, `gas`, `static`, `conscience` change those meters; `cash` adds dollars; `exposure` adds `exposure × exposureToStatic` Static at once (no clip); `footageMinutes: n` adds an `ordinary` clip of n minutes and spends n tape minutes (D18); `tapeConfiscated: n` removes the newest unsold clip, or a cassette with no clips if there is none; `priceMultiplierTonight` multiplies tonight's price multiplier; `note` is logged only.
6. WHEN an outcome has `timeMinutes > 0` THE SYSTEM SHALL advance the clock by that much at once; WHEN `timeMinutes < 0` it SHALL reduce tonight's drive time (8.6), never below 0. The clock never moves backwards.
7. WHEN a failed roll has no `fail` outcome THE SYSTEM SHALL apply nothing and log that.
8. WHEN an outcome is `standoff:<entity>@<where>` THE SYSTEM SHALL open the standoff placeholder (9.4); WHEN it is `stranded` it SHALL apply 8.10.
9. WHEN the player picks an option with `riderReaction` and a named rider is riding THE SYSTEM SHALL apply the reaction (`leaves`: the rider leaves for good) whatever the roll, and log it.
10. WHEN a drawn event has `omen` THE SYSTEM SHALL record the omen for tonight and log it.
11. EVERY effect key, outcome string form and `requires` form in `events.json` SHALL be in the events schema; an unknown one fails validation.

## Requirement 8: run state machine (kit `run/`)

1. THE SYSTEM SHALL model the phases Dusk, Drive, Park, Area, Van, Confrontation, Sell, Dawn and Ended, and accept only these transitions:

   | From | To | When |
   |---|---|---|
   | Dusk | Drive | a call is chosen |
   | Dusk | Dawn | no call is left (skip the night) |
   | Drive | Park | every drawn event is resolved and the player arrives |
   | Drive | Dawn | stranded |
   | Park | Area | a parking spot is chosen |
   | Area | Van | the player walks to the van, or nerve reaches 0 |
   | Van | Area | the player walks back (the area is not done or lost) |
   | Area | Confrontation | "chain complete" is set |
   | Confrontation | Van | the confrontation is resolved |
   | Van | Sell | the player ends the night |
   | Drive, Park, Area, Van, Confrontation | Sell | the clock reaches `clock.end` |
   | Sell | Dawn | the player goes to dawn, or the clock reaches the latest buyer deadline |
   | Van, Area, Sell | Dawn | gas reaches 0 (stranded) |
   | Dawn | Dusk | a night is left |
   | Dawn | Ended | the last night |
   | any | Ended | Static reaches its maximum |

2. WHEN a Command is not allowed in the current phase or state THE SYSTEM SHALL reject it, leave the state unchanged, and log an `error` entry naming the phase and the Command.
3. THE SYSTEM SHALL run `game.json` `nights` nights and track the night number.
4. WHEN Dusk is entered THE SYSTEM SHALL apply the night reset (4.5, tonight's flags, rider patience, the upgrade allowance) and log an autosave point (`dusk-start`, night, a snapshot of the run state) without writing anything to disk.
5. WHILE in Dusk THE SYSTEM SHALL allow the shop, one upgrade (6.14), one ride-along from `riders.json` (`perNight`; a rider who left cannot be picked), and choosing tonight's call from the areas that have a `call` and are neither done nor lost.
6. WHEN the call is chosen THE SYSTEM SHALL start the clock at `clock.start`, draw the road events (7.1) and enter Drive. WHEN the player arrives THE SYSTEM SHALL charge the drive: `max(0, drive.minutes + tonight's negative timeMinutes)` of game time and `drive.miles × gas.drivePerMile` of gas, from the area's `drive`. The return to the motel at dawn is free.
7. WHEN a parking spot is chosen THE SYSTEM SHALL charge its `walkSeconds` with walking noise. Walking between the area and the van costs the same.
8. WHEN Static reaches its maximum, in any phase and in the middle of any Command, THE SYSTEM SHALL stop the Command, enter Ended with the ending named by `meters.static.atMax`, and log the state at that moment.
9. WHEN the clock reaches `clock.end` outside Sell THE SYSTEM SHALL move the player to the van and enter Sell; tonight's call stays undone unless it was resolved. WHEN Sell reaches the latest buyer deadline THE SYSTEM SHALL enter Dawn.
10. WHEN gas reaches 0, or a road outcome is `stranded`, THE SYSTEM SHALL end the night where the van is and enter Dawn.
11. WHEN nerve reaches 0 in the Area THE SYSTEM SHALL move the player to the Van at no time cost, delete the clips on the camera's cassette and the cassette itself, and log what was lost. Nerve stays 0 until coffee or the next night.
12. WHEN Dawn is entered THE SYSTEM SHALL move every unsold clip to tonight's lost list, and WHEN it is the night `rent.dueAtDawnOfNight` it SHALL deduct `rent.amount` if cash is at least that (`rentPaid = true`), else set `rentPaid = false`.
13. WHEN the last night's Dawn is left THE SYSTEM SHALL pick the first ending in `endings.json` order that is neither `modifier` nor `fallback` and whose `when` keys all hold, else the `fallback` ending, add the `modifier` ending when its `when` holds, and enter Ended.
14. THE ending `when` keys SHALL be evaluated from run state: `rentPaid` (unset counts as false), `staticAtLeast`, `staticBelow`, `banishesAtLeast`, `riderStayedAllNights` (the same rider rode every night and never left).
15. THE state machine SHALL be a pure function of (run, Command, context), where the context holds the data, the shop bindings and the RNG algorithm, and the RNG state lives in the run. It SHALL not read time, the DOM or global randomness.

## Requirement 9: one screen per phase

1. **Dusk.** THE SYSTEM SHALL show cash, the shop (`economy.shop` prices, quantity buttons), the upgrades (price, effect, disabled once one is bought tonight or when installed), the riders (role, skill, patience; left riders marked), the calls not done or lost (`call.code`, `call.text`, the `scanner.json` meaning of the code), and the logged autosave point.
2. **Drive.** THE SYSTEM SHALL show each drawn event as a card (title, text, omen, options with exact odds and requirements), the outcome of each resolved card, the drive time and gas to be charged on arrival, and an "Arrive" button once every card is resolved.
3. **Park.** THE SYSTEM SHALL show near, mid and far with `walkSeconds` and the game time it costs, and `vanVisits` and `spotlight` as text.
4. **Standoff placeholder.** WHEN a road outcome, an area trigger or a van visit opens a standoff THE SYSTEM SHALL show, over the current phase, a panel labelled "standoff placeholder (replaced by spec `standoff`)" with the entity id, its `standoff` block from data (hold, reach labels, want), and one button per outcome in `standoff.json` `outcomes`. The buttons set flags only: `gone` none, `following` marks the entity following, `inside` marks it inside the van for the rest of the night, `got-want` logs the entity's `onGet`. While it is open every other Command except debug Commands is rejected.
5. **Area (stub).** THE SYSTEM SHALL provide, each with its cost shown before it is pressed: explore N game minutes; record N minutes of `ordinary` footage; record N minutes of `entity-kept` footage of a chosen entity of this area (`main` or `lesser`); walk to the van; walk to each signal spot (bars shown) and back; use coffee; trigger a lesser-horror placeholder (9.4) for a chosen `lesser` entity; toggle "chain complete"; Confrontation (enabled only when chain complete). N is entered in game minutes.
6. WHEN the player explores THE SYSTEM SHALL charge the game time with walking noise and nothing else.
7. WHEN the player records THE SYSTEM SHALL spend N tape minutes, battery and noise per Step (4.7), and for `entity-kept` footage add `meters.static.exposurePerEntityMinute × N` exposure to the clip; it SHALL add one clip of N minutes. IF battery or tape runs out first THEN it SHALL stop at that Step, make the clip from the minutes recorded, and log the shortfall. IF there is no camera cassette, no tape or no battery THEN the button is disabled with the reason.
8. **Van.** THE SYSTEM SHALL show: idle N minutes (battery `+van.idleChargePer10Min` and gas `-gas.idlePer10Min` per 10 game minutes); swap battery; swap cassette; use coffee; the clip list with category, minutes, exposure and each buyer's offer (cash and Static, or the no-offer reason); trim, burn and one sell button per buyer; the signal bars here; "walk back to the area"; "end the night"; and, when the parking spot's `vanVisits` names an entity, "van visit" (opens 9.4).
9. WHEN signal is too low to sell THE SYSTEM SHALL disable the sell buttons and offer "drive to the highway" with its cost (`signal.highwayDetour` minutes and `miles × gas.drivePerMile` gas, round trip); WHEN pressed it SHALL charge that and set the location to the highway until the player leaves the Van or Sell phase.
10. **Confrontation (placeholder).** THE SYSTEM SHALL show "confrontation placeholder (replaced by spec `viewfinder-shot`)", the area's main horror, and the buttons Film it, Banish (enabled only when chain complete) and Escape, each with its results shown before it is pressed. The placeholder charges no battery or tape for the shot (owned by `viewfinder-shot`).
11. WHEN Film it is chosen THE SYSTEM SHALL add a `main` clip of `shot.durationSeconds / 60` minutes of the main horror, mark the area done, and flag the entity as stronger. Its Static is added when it is sold (6.5).
12. WHEN Banish is chosen THE SYSTEM SHALL apply the entity's `shot.banish.static` (else `confrontation.banishDefault.static`) and its `shot.banish.conscience` if present, add a `banish` clip of 0 minutes when `shot.banish.clip` is not null, add 1 to the banish count, and mark the area done.
13. WHEN Escape is chosen THE SYSTEM SHALL apply `confrontation.escape.static`, mark the area lost, and keep earlier clips.
14. AFTER Film it, Banish or Escape THE SYSTEM SHALL walk the player to the van (the parking spot's `walkSeconds`) and enter Van.
15. **Sell.** THE SYSTEM SHALL show the Van's clip and sell panel, the highway option (9.9), each buyer's deadline, and "go to dawn".
16. **Dawn.** THE SYSTEM SHALL show cash, Static, Conscience, rent (due night, amount, paid or not), what sold (buyer, clip, cash, Static), what was lost, and the rider's status, plus "next night" or, after the last night, "see the ending".
17. **Ended.** THE SYSTEM SHALL show the ending's title and text from `endings.json`, the modifier ending's text when it applies, and the final meters.
18. EVERY action button SHALL show its time, battery, tape, gas, nerve, noise, Static and cash change (or "free") from a Preview before it is pressed; the `meter` and `time` log entries written when it is pressed SHALL equal the Preview. Commands that draw from the RNG (choosing a call, choosing a road option) show their data instead (odds and each outcome's effects), so a Preview never reveals a roll.

## Requirement 10: debug panel

1. THE SYSTEM SHALL show the debug panel in every phase and in the data-error state.
2. THE panel SHALL show every meter (value, min, max), the clock, the night, the phase, the location and its signal bars, packs and cassettes, inventory counts, installed upgrades, the rider and patience, the banish count, the flags (chain complete, omen, entities stronger, following, inside), `priceMultiplierTonight`, and `nightScaling` for tonight (shown only, D29).
3. THE panel SHALL have an editable seed field and a "restart with seed" button that starts a new run from scratch with that seed and clears the log and the input list. The first seed is `?seed=` from the URL, else a random one, and is always shown.
4. THE panel SHALL have a clock-speed control with the values paused (default), ×1, ×4 and ×16. WHILE the speed is not paused and the phase is Area or Van with no standoff open, THE SYSTEM SHALL dispatch `tick` Commands so that game time passes at speed × `gameSecondsPerRealSecond` game seconds per real second (speed Steps per real second), batched into whole Steps. A `tick` is passive time (no activity, noise decays). Ticks are recorded in the input list like any other Command. WHEN the phase changes the speed returns to paused.
5. THE panel SHALL have a "jump to phase" control for every phase. A jump is a Command, is logged, runs the target phase's entry effects (design), charges no transition cost, and fills missing context with the first open area and its first parking spot; a jump to Confrontation also sets "chain complete".
6. THE panel SHALL have a "grant item" control (any item in `items.json`, any quantity) and one button per rider's `leavesIf` trigger (the rider leaves, if riding). Both are Commands.
7. THE panel SHALL show a scrolling event log with every `meter`, `time`, `roll` and `threshold` entry and its numbers and `src`, newest at the bottom, auto-scrolling unless the user has scrolled up.
8. THE panel SHALL have an "Export run log" button that downloads the JSON file of Requirement 11.5.

## Requirement 11: determinism, log and replay

1. THE SYSTEM SHALL keep the RNG state in the run, seeded from the run's seed, and use only the kit RNG for randomness; no kit module SHALL call `Math.random`, `Date.now`, `performance.now` or `crypto`. A test SHALL scan `packages/horror-kit/src` for them and fail on a match.
2. THE SYSTEM SHALL record every Command of the run in the input list, including debug Commands and ticks. A restart starts a new run with an empty input list.
3. FOR the same data, seed and input list THE SYSTEM SHALL produce an identical log (equal `JSON.stringify` output).
4. THE kit SHALL export `replay(context, seed, inputs)` returning the final state, log and snapshots, with no DOM.
5. THE exported file SHALL contain `format` (version 1), `seed`, `dataHash` (a hash of the loaded data), `inputs`, `snapshots` (the state at each phase entry, with night and clock) and the full `log`.
6. WHEN `replay` runs on an exported file THE resulting log SHALL equal the exported log; a test SHALL do this for a scripted three-night run, and `test:ui` SHALL do it for a file exported from the page.
7. IF the `dataHash` in a file differs from the loaded data THEN `replay` SHALL report `data-changed` and still run.

## Requirement 12: tests

1. EVERY public function in the kit modules `core/`, `data/`, `meters/`, `economy/`, `road/` and `run/` SHALL have a Vitest unit test next to it (`*.test.ts`), using kit fixture data with generic names and a seeded RNG.
2. fast-check properties, run with the real `games/dead-air/data` from `games/dead-air/test/properties/`, SHALL show, over random valid and invalid Command sequences from random seeds:
   - **Meters in range**: after every Command every meter is within its bounds, and noise is never negative.
   - **Costs paid once**: for each Command, the change in each meter equals the sum of the `applied` amounts of the `meter` entries it logged, and the clock change equals its `time` entries; a rejected Command changes nothing and logs no `meter` entry. The Preview of a Command equals what it logs when dispatched.
   - **Odds shown equal odds rolled**: for every roll, the odds shown, the odds used and the `odds` in `events.json` are the same integer; with `odds` 0 or 100 the outcome is fixed.
   - **Price never negative**: for every category, minutes from 0 to `start.cassetteMinutes`, exposure from 0 up, buyer, clock over the whole night and past it, and multipliers in [0, 1], cash is at least 0 and Static added is at least 0.
   - **Determinism**: the same seed and inputs give equal logs; over a sample of seeds, changing the seed changes at least one roll.
3. Kit tests SHALL NOT read `games/` (the kit boundary); tests that need the real data live in `games/dead-air/`.
4. A failing test SHALL be fixed in code, not by loosening it, unless it contradicts the data (testing.md).

## Requirement 13: no invented numbers, kit boundary

1. EVERY number the loop uses (cost, odds, price, threshold, rate, limit, duration) SHALL come from a file in `games/dead-air/data`. The new numbers approved for this spec are added to the files in "Decisions", with the schema updated and `docs/GDD.md` noted (data-rules.md).
2. EVERY `meter`, `time`, `roll` and `threshold` log entry SHALL carry a non-empty `src`; a test SHALL fail if one is missing.
3. THE kit SHALL not import from `games/` or name a DEAD AIR entity, area, rider, buyer or asset; `check:kit-boundary` passes.

## Requirement 14: extensibility

1. THE shell SHALL keep a panel registry: `registerPanel({ slot, id, mount(container, ctx), render(state), unmount() })`. `ctx` gives `getState()`, `dispatch(command)`, `preview(command)`, the validated data, and `note(text)`, which dispatches a `note` Command (panels never write to the log directly, so replay stays exact).
2. THE slots SHALL be `dusk`, `drive`, `park`, `area`, `standoff`, `confrontation`, `van`, `sell`, `dawn`, `ended`. The stubs and placeholders SHALL be registered through the same registry as any other panel.
3. WHEN a panel is registered for a slot that already has one THE SYSTEM SHALL replace the earlier one, re-mount it if its slot is showing, and log the replacement as `info`; no shell file is edited to do so.
4. A test SHALL register a fake `area` panel through `window.__playtest.registerPanel`, and show that it renders in place of the stub and that a Command it dispatches appears in the input list.
5. THE repo SHALL have `.kiro/steering/playtest.md` stating that every gameplay spec ships its playtest panel, and `docs/SPEC_QUEUE.md` SHALL list `playtest` as row 0p.

## Requirement 15: UI test (`test:ui`)

1. THE SYSTEM SHALL provide a `test:ui` script using `@playwright/test` that starts the dev server (or reuses one on port 5173), opens `http://localhost:5173/playtest/` in Chromium at 1280×720, and drives the page through `window.__playtest`.
2. THE test SHALL reach every phase (Dusk, Drive, Park, Area, Van, Confrontation, Sell, Dawn, Ended), the standoff placeholder and the data-error state (opened with the dev-only `?break=<file>` query, which corrupts that file in memory before validation), and save one screenshot of each to `games/dead-air/playtest/screenshots/<name>.png`.
3. THE test SHALL fail on any console error or warning or uncaught page error, on page scroll at 1280×720, and on overlap of the phase region and the debug panel.
4. THE test SHALL click at least one real button per phase (not only `dispatch`), cover 14.4, and download an exported run log and replay it (11.6).
5. A UI task SHALL be marked done only when `test:ui` passes.
6. THE screenshots folder SHALL be ignored by git except its `README.md`.

## Decisions (answers to the open questions)

New numbers go into the file named; nothing is hard-coded.

| # | Decision | Where |
|---|---|---|
| D1 | Drive one way: farmhouse 10 min / 8 mi, maze 10 min / 8 mi, Pine Hollow 15 min / 12 mi. Dawn return free. | `areas.json` per call area: `drive: { minutes, miles }` |
| D2 | Drive to the highway to sell: 20 min / 10 mi, round trip. | `game.json` `signal.highwayDetour: { minutes: 20, miles: 10 }` |
| D3 | The clock starts at 23:00 when the call is chosen; Dusk takes no time. | rule |
| D4 | `walkSeconds` are real seconds (near 40, mid 120, far 240 game seconds). | rule |
| D5 | Every per-second rate is per real second. | rule |
| D6 | Explore costs clock time and walking noise only. | rule |
| D7 | Entity-kept footage adds 1 exposure per game minute; exposure becomes 2 Static each when the clip is sold. `exposureToStatic` moves from `standoff.json` to `game.json`; tape-core and standoff requirements point there. | `game.json` `meters.static.exposurePerEntityMinute: 1`, `meters.static.exposureToStatic: 2` |
| D8 | Film it: no Static at the shot; `mainFilmIt` × buyer multiplier at sale. Escape +5. Banish default -20; an entity's `shot.banish.static` overrides. | `game.json` `confrontation: { escape: { static: 5 }, banishDefault: { static: -20 } }` |
| D9 | At 06:00 the night moves to Sell; KLSM closes; the Eye is open until 09:00; then Dawn. Ending the night early is allowed; the call stays undone. Unsold clips are lost at Dawn. | rule |
| D10 | Price drop: `max(0, 1 - 0.25 × floor(hours since 04:00))`, whole dollars; the rival's multiplier on top. | `economy.json` KLSM `priceDrops: true` |
| D11 | "Entity one step stronger" is a flag. | `economy.json` Eye `strengthensEntity: true` (replaces `extra`) |
| D12 | Fallback ending `evicted`, evaluated last. Title and text are a draft for the human to review (logged in `docs/KIRO_USAGE.md`). | `endings.json`, see below |
| D13 | Rent is checked at dawn of night 3 only and deducted when paid. | rule |
| D14 | Only the checkpoint "Lie" `riderReaction` is wired; each rider's `leavesIf` is a debug button; no Conscience rule. | rule |
| D15 | Standoff placeholder outcomes set flags only. | rule |
| D16 | Deck: uniform, without replacement, from eligible events. | rule |
| D17 | Negative `timeMinutes` cuts tonight's drive time, never below 0. | rule |
| D18 | `footageMinutes`, `tapeConfiscated`, event `exposure` as in 7.5. | rule |
| D19 | Gas tank 15 gallons. | `game.json` `van.tankGallons: 15` |
| D20 | Gas 0 or `stranded`: Dawn, unsold clips lost. Nerve 0: to the Van, the camera's cassette and its clips are lost; no nerve regeneration in the van. | rule |
| D21 | Walk to a signal spot: 20 real seconds, overridable per spot. | `game.json` `signal.spotWalkSeconds: 20`; optional `walkSeconds` per `areas.json` signal entry |
| D22 | Selling only from the Van (Van and Sell phases) or the highway; spots show bars only. | rule |
| D23 | Jump to phase fills missing context with the first open area and its first spot. | rule |
| D24 | Trim, burn and a sale call: 5 game minutes each. | `economy.json` `actionMinutes: { trim: 5, burn: 5, sell: 5 }` |
| D25 | `main` clip length `shot.durationSeconds / 60`, burnable, not trimmable; `banish` clip length 0, neither. | rule |
| D26 | No playback queue. Actions resolve at once; an optional live tick (paused by default) dispatches `tick` Commands in Area and Van at ×1/×4/×16. | rule (10.4) |
| D27 | No carry limits in the playtest; `van-hq` owns the grid. | later: `game.json` `start.carryPacks`, `start.carryCassettes` |
| D28 | First aid only through the debug "grant item" control; not in the shop. | rule |
| D29 | `nightScaling` is shown, applied to nothing yet. | rule |
| D30 | Seed from `?seed=` or random per load; no "load run log" button. | rule |
| D31 | Schema names `economy`, `endings`, `events`, `items`, `riders`, `scanner`, `upgrades` `.schema.json`; the file-to-role manifest is game glue. | `packages/horror-kit/schemas/` |
| D32 | The microwave mast sells live to the buyer flagged `liveFeed` (a flag, not a number; needed for 6.11 without naming KLSM in the kit). | `economy.json` KLSM `liveFeed: true` |

**D12 draft (DRAFT – human to review):**

```json
{ "id": "evicted", "fallback": true, "when": {}, "title": "EVICTED",
  "text": "The bank takes the van with the tapes still in the rack. The impound lot has one TV. At 2:14 every night it turns itself on." }
```

`signal.bars.vanWithRoofAntenna` duplicates the roof antenna's `signalAtVan`; the kit reads the upgrade effect (5.2) and the key stays for the art (`van.sprite.withRoofAntenna`).

## Changes since the first draft

- Answers applied (Decisions). Requirement 15 is now the `test:ui` script instead of the Playwright MCP; Context7 is replaced by `npm view` and the official docs.
- Log kind `cost` became `meter` (costs and gains, so "costs paid once" can check every meter change) and `time` was added.
- Drive time and gas are charged on arrival, so a negative `timeMinutes` has something to cut (8.6).
- Confrontation always returns to the Van (9.14); Ended has its own screen (9.17); transitions for stranded, 06:00, nerve 0 and "no call left" are listed (8.1).
- `riderReaction` applies whatever the roll (7.9). Panels log through a `note` Command (14.1).
- Tests that read the real data live in `games/dead-air/` because a kit test that names `games/dead-air` would fail the kit boundary (12.3).
- `check:kit-boundary` also scans the kit schemas, background file stems and a per-game `kit-boundary.json` (for names like "Las Sombras" that are not data ids).
- Cross-file reference checks were added (3.8). D32 (`liveFeed`) is new.
- Engines narrowed to `^22.18.0 || ^24.0.0 || >=26.0.0` (Vitest 5 does not support Node 23 or 25; Node 22.18+ runs `.ts` scripts without a flag).
