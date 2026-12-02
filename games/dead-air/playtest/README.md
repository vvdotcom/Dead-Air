# DEAD AIR playtest

A greybox web page that plays the whole DEAD AIR loop (Dusk → Drive → Park → Area ⇄ Van → Confrontation → Sell → Dawn, three nights, rent, endings) on the real Horror Kit systems and the real data in `games/dead-air/data`. It exists to test the mechanics and the flow and to tune numbers. Function over looks: plain DOM, palette colours, monospace text.

Spec: `.kiro/specs/playtest/` (requirements, design, tasks).

## Start it

From the repository root (`dead-air/`), with Node 22.18+ (or 24, or 26+):

```
npm install -g pnpm@12.18.0   # once, if pnpm is missing
pnpm install
pnpm dev
```

Then open http://localhost:5173/playtest/. Stop the server with Ctrl+C.

- `?seed=1996` starts with that seed (any whole number 0–4294967295). Without it the seed is random; it is always shown in the header and the debug panel.
- `?break=game.json` (dev only) corrupts that file in memory before validation, to show the data-error screen.

If any data file fails its kit schema or a cross-file check, the page lists every error (file, JSON pointer, message) and no run starts. `pnpm validate:data` prints the same errors in the terminal.

## Reading the screen

The left side shows the current phase. The right side is the debug panel, always visible. Every action button shows what it will cost before you press it, from a dry run of the same Command: game time, battery, tape, gas, nerve, noise, Static and cash, or "free". A disabled button says why in red. Buttons that roll dice (choosing a call, choosing a road option) show their odds and both outcomes instead, so you never see a roll before it happens.

## The panels

| Phase | What you can do |
|---|---|
| **Dusk** | Buy from the shop (`economy.json` prices, any quantity), install one upgrade per dusk, pick a ride-along (riders who left can't be picked), pick tonight's call from the areas not done or lost (code, text and the scanner meaning). The autosave point is logged; nothing is saved. |
| **Drive** | The road event cards drawn for tonight, each option with its exact odds, what success and failure do, and the requirement if one isn't met. Then **Arrive**: the drive time (minus any cut from "Cut him off") and the gas are charged on arrival. |
| **Park** | Near, mid or far: the walk in real seconds and in game time, who visits the van there, what the spotlight reaches. |
| **Area** (spec `exploration`; the stub's buttons are kept) | Explore N game minutes (time and walking noise), record N minutes of ordinary or entity-kept footage (tape, battery and noise per step; entity footage carries exposure), walk to a signal spot (bars shown) and back, coffee, trigger a lesser horror (opens the standoff), tick "chain complete" (stub for the puzzle chain), Confrontation, walk to the van. For an area with rooms (the farmhouse) the panel adds exploration on top: where you stand (room, x, facing, gait; live ticks carry it), **Step 1 s here** (with REC held and light on from the debug panel), the stairs and ladder of the room (`takeExit`), its hotspots (`interact`: look, take, use) and the carried items (`useItem`, on the hotspot in reach). |
| **Standoff** (placeholder over any phase, replaced by spec `standoff`) | The entity's hold, reach track and want from data, and one button per outcome in `standoff.json`. The buttons set flags only (following, inside, or the `onGet` is logged). |
| **Confrontation** (placeholder, replaced by spec `viewfinder-shot`) | Film it (main clip, entity stronger), Banish (Static and Conscience from the entity or the default, banish clip if it has one), Escape (Static +5, area lost). Each shows its result first and ends with the walk to the van. The shot costs no battery or tape here. |
| **Van** | Idle N minutes (charges the camera's battery, burns gas), swap battery or cassette, coffee, van visit (when the parking spot names a visitor), the clip table with each buyer's offer (cash and Static, or why not), trim, burn, sell. Without signal, **Drive to the highway** (round trip) makes selling possible until you leave the van. |
| **Sell** | After the night ends (from the van, or at 06:00 wherever you are): the same clip table, each buyer's deadline, then go to dawn. Sell closes at the latest deadline (09:00). |
| **Dawn** | Cash, Static, Conscience, rent (checked and paid at dawn of night 3), what sold, what was lost (unsold clips are lost), who rode along. |
| **Ended** | The ending's title and text from `endings.json`, the ride-along modifier when it applies, the final meters. Static at 100 ends the run at once, in any phase. |

## The debug panel

- **State**: every meter with its bounds, the clock, night, phase, location and signal bars, battery packs and cassettes (`*` = in the camera), inventory, upgrades, the rider and patience, banishes, rent, tonight's price multiplier, night scaling (shown only), and the flags (chain complete, omen, stronger, following, inside).
- **Clock**: paused (default), ×1, ×4, ×16. When it isn't paused, in the Area or the Van with no standoff open, game time passes on its own at speed × 4 game seconds per real second. Each batch is a recorded `tick` Command, so replays stay exact. Any phase change pauses it. **REC held** makes Area ticks record; **light on** gives them the camera light (battery `drainPerSecond.light` per step, on top of recording).
- **Seed** and **restart with seed**: a new run from scratch; the log and the input list start empty.
- **Jump to**: any phase. Missing context is filled in (first open area, its first parking spot; a jump to Confrontation ticks chain complete). No transition cost is charged. A jump is a Command, so it is logged and replayed.
- **Grant**: any item in any quantity, free (the only way to get the first aid kit for the overpass "Help" option).
- **Leaves**: one button per rider's `leavesIf`; enabled for the rider who is riding.
- **Export run log**: downloads `deadair-playtest-seed<seed>-n<night>.json`.
- **Event log**: every input, meter change, time step, roll, threshold and transition, with its numbers and the data path of each number (for example `economy.json#/shop/cassette`). It follows the newest entry unless you scroll up.

## Replaying an exported run log

The file holds `format`, `seed`, `dataHash` (of the data it was played on), `inputs` (every Command, ticks and debug Commands included), `snapshots` (the state at each phase entry) and the full `log`. The same data, seed and inputs always give the same log.

- **In the page** (dev server open), from the browser console:
  ```js
  const file = /* paste the JSON, or fetch it */;
  const result = window.__playtest.replay(file);   // { log, warnings } or { error }
  JSON.stringify(result.log) === JSON.stringify(file.log);   // true
  ```
  `warnings` contains `data-changed` when the data files differ from the ones the run was played on; the replay still runs.
- **In a test or a Node script**: `replayFile(ctx, file, dataHash(files))` from `horror-kit` returns the replayed state, log and snapshots. `games/dead-air/test/scripted-run.test.ts` shows how to build the context from the data files.

## Tests

| Command | What it checks |
|---|---|
| `pnpm test` | Kit unit tests, data and schema tests, the property tests (meters in range, costs paid once, odds shown = odds rolled, price never negative, determinism) |
| `pnpm test:ui` | Starts the dev server (or reuses one on 5173), plays the page in Chromium at 1280×720, fails on any console error or warning, and writes one screenshot per phase to `screenshots/` |
| `pnpm validate:data` | Every data file against the kit schemas, plus the cross-file checks |
| `pnpm check:kit-boundary` | No game names in the kit |

## Balance findings

Found while building the page. Every number comes from the data, and none of them has been changed; tune them from here.

- **Selling to the National Eye ends the run fast.** Entity-kept footage sold to the Eye adds (4 per minute from `staticOnSell.entityKeptPerMinute` + 1 exposure per minute × 2 from `exposureToStatic`) × 2 (the Eye's `staticMultiplier`) = **12 Static per minute**. 5 minutes add 60; 9 minutes add 108, an instant STATIC ending. One main clip sold to the Eye adds 25 × 2 = **50 Static**, so two of them also end the run. PRIME TIME needs Static 70–99 with the rent paid: a narrow window.
- **A battery pack records about 13 game minutes.** Recording drains 0.5% per real second; at 4 game seconds per real second that is **7.5% per game minute**, so 100% lasts 13.3 game minutes. A cassette holds 30 minutes, so the battery, not the tape, limits a night. A pack of ordinary footage is worth at most about **$333** to KLSM (13.3 × $25). Rent is **$1,400**; the run starts with **$180**.
- **Banish lowers Static only if there is Static to lower.** Static can't go below 0, so a Banish at Static 0 (−20, or −30 for the Hunger) does nothing; the Confrontation panel's Banish button shows no Static change in that case.
- **Noise sits at its maximum while recording.** Recording adds +2 per second against −1.5 decay: noise reaches the cap of **10** after about **20 real seconds** of recording, and the Hunger's threshold of **6** after about **9 real seconds**. No entity reacts to noise yet; this matters once the maze spec lands.
- **Without the roof antenna, every sale needs a trip to the highway.** The van has 0 bars without it, so each selling session costs the **20-minute, 10-mile (0.8 gallon)** round trip. Mild: the run starts with **9.4 gallons** and a tank of 15.
