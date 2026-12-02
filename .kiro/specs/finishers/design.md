# Design: finishers

Requirements: `requirements.md` (this folder). Row 4d of `docs/SPEC_QUEUE.md`.

**Status:** implemented on 10 Nov 2026 from `docs/COMBAT_AND_LOOT_DESIGN.md` §C (with the human's change of that day: POSSESS instead of summoning), before this spec was written. Kiro reviewed the code against this spec on 10 Nov 2026; what is built is marked done in `tasks.md`, the gaps are open tasks there (§7).

## 1. Overview

All three finishers and POSSESS are main actions of the fight resolver (`combat/fight.ts`): `turnProblem` gates them, `main()` plays them, `resolveTurn` runs the capture check and the per-turn possession cost. The run (`run/fight.ts`) turns the result into Static, the exorcised list, the cursed tape item, the counted tape uses; `sellTape` / `burnTape` handle the tape in the van; `run/entry.ts` leaks Static at dusk.

```mermaid
stateDiagram-v2
  [*] --> Fighting
  Fighting --> Broken: torso <= brokenAt, or arms and legs gone
  Broken --> Won: FINISH
  Broken --> Exorcised: EXORCISE (salt / flare / lighter)
  Broken --> Capturing: CAPTURE (blank cassette, REC)
  Capturing --> Capturing: CAPTURE again (n/3)
  Capturing --> Broken: any other turn (it breaks)
  Capturing --> Captured: 3 in a row -> cursed tape
  Fighting --> Possessed: POSSESS (a cursed tape)
  Possessed --> ComingBack: turns run out
  ComingBack --> Fighting: one lost turn
```

## 2. Decisions (as built)

| # | Decision | Why |
|---|---|---|
| D1 | The finishers are cards that become playable when `broken` is set; the horror keeps acting (no pause). | Simple; Req 1.2 asks for a visible offer (gap). |
| D2 | EXORCISE takes the first carried item of `exorciseItems` and uses up only those in `consumes` (the lighter is kept). | A lighter is a lighter. |
| D3 | CAPTURE counts capture turns in a row (`OpenFight.capture`); at `captureTurns` the active cassette is removed and the horror's `cursedTape` item added. | The tape in the camera becomes the cursed tape. |
| D4 | "Struggles at half damage" scales STRIKE only (`captureDamage`). | The only damage it deals. |
| D5 | The leak runs at dusk (nights 2 and 3), counting carried tapes and the stash. | "Every night it's in the van or the bag". |
| D6 | Sell and burn are van-phase Commands (`sellTape`, `burnTape`) from the bag view (M, B). The plan (§2.9) says burn in the edit bay. | The edit bay is row 7; confirm (§6 Q3). |
| D7 | POSSESS rolls with the run's RNG (`fightTurn` is an RNG Command); the tape is kept; `RunState.possessions[tape]` counts uses. | Seeded, replayable. |
| D8 | While possessed `filming()` is false, so footage, reel and aiming stop and `advancesUnfilmed` horrors move. | One rule. |
| D9 | The powers are kit `MAINS` with game-flavoured ids (`askIn`, `blackEyes`, `littleHands`, `unseen`, `flicker`, `hatShadow`); entities list theirs in `combat.possession.powers`. | Fast to build; breaks the kit boundary (gap). |

## 3. Data

- `game.json` `combat.brokenAt` 2; `combat.finishers` (exorciseItems salt/flare/lighter, consumes salt/flare, exorciseStatic −10, captureTurns 3, captureDamage 0.5, leakPerNight 2, price 40000 cents, sellTo The National Eye); `combat.possession` (minTurns 2, maxTurns 5, nerve −1, static 3, escalate 1, weaknessDamage 1, shadowDamage 3).
- `game.json` `fightView.labels` (`capture` SP REC, `possessed`, `comingBack`, `broken`, power names, outcomes `exorcised` / `captured`); `fightView.keys` (E exorcise, R capture, B finish, O possess, Digit6–8 powers).
- `entities.json` `combat.cursedTape` (dark-gnome → `cursed-tape-dark-gnome`, hat-man → `cursed-tape-hat-man`), `combat.possession` (dark-gnome: askIn, blackEyes, littleHands, weakness `light`; hat-man: unseen, flicker, hatShadow, weakness `litRoom`).
- `items.json` cursed tapes: slots [1, 2] (the art is one 72 px cell: [1, 1]), 1.5 kg, icon `tape`, images `cursed-tape-*.png`; no per-item price (the price is `finishers.price`).
- No schema covers `finishers`, `possession`, `cursedTape` (combat task 10).

## 4. Kit and game

- `combat/fight.ts`: `checkHorror` (broken), `turnProblem` (finishers need broken; exorcise needs an item; capture needs REC, a blank cassette, a `cursedTape`, no possession; possess needs a spirit tape, not already possessed; powers need the spirit; UNSEEN needs the camera down; COMING BACK refuses everything), `main()` cases `finish`, `exorcise`, `capture`, `possess`, the six powers; `resolveTurn` capture break and possession tick.
- `run/fight.ts`: `fightEnv` (`blankCassette`, `spirit`, `possessUses`), `captureOnTape`, `fightTurn` (Static, exorcised, captured, possession count), `sellTape`, `burnTape`; `run/entry.ts` `leakCursedTapes`.
- `RunState.exorcised`, `RunState.possessions`; `OpenFight.broken`, `capture`, `possessed`, `comingBack`, `pinned`, `unseen`.
- Game: `scenes/fight.ts` (BROKEN, `SP REC` and its segments, the white burn, the static tear and `POSSESSED n`, `COMING BACK`, the power cards with keys 6–8, O cycling the tapes); `scenes/area-bag.ts` (cursed tapes twitch and stain; B/M in the van).

## 5. Tests (as built)

- `run/finishers.test.ts`: exorcise needs broken and an item; exorcise with a flare (exorcised, Static −10, the flare used, refight refused); capture 3 turns → the tape, the cassette gone; capture breaks; needs REC; needs a blank cassette; sell (+$400, the tape gone); burn (exorcised); sell refuses a non-cursed item; the leak logs.
- `run/possession.test.ts`: needs a tape; 2–5 turns; the tape kept; uses counted; powers refused unless possessed; Static over two turns; no filmed turns; askIn pauses; littleHands pulls; the light weakness; coming back; the second use; hatShadow with the camera down.
- `combat/fight.test.ts`: finish refused unless broken; broken at torso 2 → FINISH → won.
- No e2e, playtest or screenshot covers finishers or possession.

## 6. Deviations to confirm

| # | Seed / plan | Code | Proposal |
|---|---|---|---|
| Q1 | "The fight pauses and offers" | Cards enable silently | Build a visible offer (task 10). |
| Q2 | Plan §2.8: the fight footage so far is a normal clip, either way | After a capture the cassette is consumed before `closeFight`, so no clip is made | Decide: the cursed tape *is* the footage (no separate clip), or keep a clip of the pre-capture turns on it. |
| Q3 | Plan §2.9: burn in the edit bay | Burn in the van stash (B) | Keep in the van until the edit bay exists; then both. |
| Q4 | — | You may possess yourself with the tape of the horror you are fighting | Decide (allowed is funny; refused is cleaner). |
| Q5 | FLICKER: jump 2 bands (with BACK OFF: away) | With BACK OFF the move phase moves 1 first, so 3 bands | Make it 2 in total. |
| Q6 | Weakness: your light/flares and lit rooms burn you | It also starts bleeding (through `hurtPlayer`) | Decide (a burn that bleeds is odd). |
| Q7 | `POSSESSED 3` (rolled and shown) | The possess turn counts and the label shows turns left after it (N−1) | Show "POSSESSED 3" on the possess turn; then turns left. |
| Q8 | Cursed tape [1, 1] (the art, ART_NOTES) | [1, 2] | The art wins: [1, 1]. |

## 7. Gaps found in the review (by requirement)

| Req | Gap |
|---|---|
| 1.2 | No visible offer when broken (Q1). |
| 2.2 | Exorcise checks any carried item, not the hands and belt. |
| 2.3 | Only fights refuse an exorcised horror; recording, standoffs and the confrontation don't check `exorcised`. |
| 2.4, 8.5 | The burn and the tear ignore reduce flashing; their timings (220/240 ms, 120 ms, 26 bands, 260 dots) and the SP REC positions (260, 350 + i·22, 18×10) are code literals. |
| 3.4 | The captured fight's clip is lost (Q2). |
| 4.1 | Slots [1, 2] vs the art's [1, 1] (Q8). |
| 4.2 | The leak test checks only that a line exists (not the amount, the stash, Static). |
| 4.3 | No hum. |
| 5.1, 5.2 | Sell and burn check the carried counts only, so a tape in the stash is refused. |
| 6.2 | The card doesn't show the 2–5 range; the log line has no roll (range, result). |
| 6.3 | `POSSESSED n` off by one on the possess turn (Q7); `POWER_KEYS` duplicates `fightView.keys.powers`; the scene repeats the power id list instead of the kit's `POWERS`. |
| 6.4 | The first use costs +3 on the possess turn and +4 after (the use is counted before the next turns); the test only checks ≥ +6. |
| 7.1 | Power ids and their texts ("CAN I COME IN?", "HAT'S SHADOW") are in kit code (D9); FLICKER with BACK OFF moves 3 (Q5). |
| 8.1 | The test hook's fight view has no broken, capture or possession fields. |
| 8.2, 8.3 | No e2e for the Phase 5 check, no screenshots, no playtest. |
| 8.4 | GDD has nothing on finishers; `docs/SPEC_QUEUE.md` row 4d still says "Summon with PLAY". |
