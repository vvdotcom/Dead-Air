# Requirements: finishers

Row 4d (**finishers**) of `docs/SPEC_QUEUE.md`, `docs/IMPLEMENTATION_PLAN.md` §2.8–2.9 and §3 Phase 5. Written after the code (see `design.md`, status line), from `docs/COMBAT_AND_LOOT_DESIGN.md` §C. The human changed the cursed tape on 10 Nov 2026: no summoning; **POSSESS** instead.

## Introduction

A horror broken in a fight can be finished three ways: FINISH (it dies, the footage stays), EXORCISE (gone for the run, with salt or fire), or CAPTURE (three filmed turns onto a blank cassette, which becomes a cursed tape). A cursed tape leaks Static every night you keep it; you can sell it to the tabloid, burn it (an exorcism), or play it in a fight to let the spirit **possess** you for a few turns: its powers become yours, at a cost in Nerve and Static, the camera sees only static, its weakness becomes yours, and when it leaves you lose a turn.

The rules are kit functions (`combat/fight.ts`, `run/fight.ts`, `run/entry.ts`); the Fight scene and the bag show them.

Sources: `docs/COMBAT_AND_LOOT_DESIGN.md` §C; `docs/IMPLEMENTATION_PLAN.md` §2.8–2.9; `docs/UI_HAUNTING.md` (SP REC, the white burn, POSSESSED, cursed tapes in the bag); `.kiro/steering/horror-feel.md` (odds are honest), `kit-boundary.md`. Data: `game.json` `combat.brokenAt`, `combat.finishers`, `combat.possession`, `fightView` labels and keys; `entities.json` `combat.cursedTape`, `combat.possession`; `items.json` cursed tapes.

All numbers are DRAFT data values.

## Requirement 1: broken

1. WHEN a horror's torso is at `brokenAt` HP or less, or its arms and legs are all gone, THE kit SHALL mark it broken and log it once.
2. WHEN it becomes broken, THE fight SHALL offer the finishers: the screen SHALL show BROKEN and a prompt naming FINISH, EXORCISE and CAPTURE with what each needs; the horror SHALL keep acting until one is chosen.
3. IF a finisher is chosen before the horror is broken, THEN THE kit SHALL refuse it.

## Requirement 2: FINISH and EXORCISE

1. FINISH SHALL kill the horror (won); the fight's footage SHALL stay a clip.
2. EXORCISE SHALL need one of `finishers.exorciseItems` (salt, flare, lighter) in a hand or on the belt; it SHALL use up the ones in `finishers.consumes`, change Static by `exorciseStatic` (−10), and end the fight as exorcised.
3. AN exorcised horror SHALL never be fought, met in a standoff or filmed again in the run (fights refused; the recorder sees nothing of it; its standoff and confrontation are closed).
4. THE picture SHALL burn white for a moment (docs/UI_HAUNTING.md).

## Requirement 3: CAPTURE

1. CAPTURE SHALL need a blank cassette in the camera, the camera up (REC) and nothing possessing the player, and the horror SHALL have a `cursedTape` item.
2. WHILE capturing, THE horror SHALL act at `captureDamage` force (half), and THE screen SHALL show `SP REC` with `captureTurns` segments.
3. Any turn that is not CAPTURE, or loses REC or the camera, SHALL break the capture (logged).
4. AFTER `captureTurns` capture turns in a row, THE cassette SHALL become the horror's cursed tape item (`cursed-tape-<entity>`, 1.5 kg) and the fight SHALL end as captured; the turns filmed before the capture began SHALL still be a clip (on the tape it became, or decided otherwise in design Q2).

## Requirement 4: the cursed tape item

1. EACH horror with a `cursedTape` SHALL have that item in `items.json` (its art's cell size, 1.5 kg, an icon).
2. WHEN a night begins (dusk), EACH cursed tape carried or in the van stash SHALL raise Static by `leakPerNight` (2), logged with its count.
3. IN the bag a cursed tape SHALL twitch, stain its cells and hum (inventory-loot Req 7.2).

## Requirement 5: selling and burning

1. IN the van (or at sell time), THE player SHALL be able to sell a cursed tape to `finishers.sellTo` for `finishers.price` (M), from the bag or the stash.
2. IN the van, THE player SHALL be able to burn a cursed tape (B), from the bag or the stash; burning SHALL exorcise its horror (Req 2.3) and change Static by `exorciseStatic`.

## Requirement 6: POSSESS

1. POSSESS (main action, O; O again picks the next carried tape) SHALL need a cursed tape carried and nothing possessing the player already.
2. THE possession SHALL last a seeded roll of `minTurns`..`maxTurns` turns, the minimum raised by `escalate` for each earlier use of that tape (capped at the maximum); THE card SHALL show the range before you choose, and THE log SHALL show the roll (range and result).
3. WHILE possessed, THE action row SHALL be the spirit's powers (keys 6–8) followed by what a body can still do; THE panel SHALL show `POSSESSED n` with the turns left after this one.
4. EVERY possessed turn SHALL cost Nerve `possession.nerve` (−1) and Static `possession.static` (+3) plus `escalate` for each earlier use of that tape (the first use costs +3 every turn).
5. WHILE possessed, THE camera SHALL see only static: no footage, no reel, no aiming, and a horror that moves when unfilmed SHALL move; THE picture SHALL tear into static.
6. THE spirit's weakness SHALL become the player's: `light` (the camera light and flares burn you), `litRoom` (a lit room burns you each turn), `weaknessDamage` each time.
7. WHEN it leaves, THE player SHALL lose the next turn (COMING BACK).
8. THE tape SHALL be kept; its uses SHALL be counted for the run.

## Requirement 7: the powers

1. Powers SHALL be generic behaviours of the kit, named and assigned to spirits in data:
   - skip its next intent (the Dark Gnome's CAN I COME IN?);
   - its next attack misses (BLACK EYES);
   - pull it one band closer and pin it for its next move (LITTLE HANDS);
   - with the camera down, its attacks and stares find nothing this turn (the Hat Man's UNSEEN);
   - jump 2 bands in one action, away with BACK OFF and toward otherwise (FLICKER);
   - `shadowDamage` (3) to any part, no aim needed, even an unfilmed horror (HAT'S SHADOW).
2. A power SHALL be refused unless the spirit in you has it; UNSEEN SHALL need the camera down.

## Requirement 8: hooks, tests, docs and checks

1. THE test hook SHALL show the broken flag, the capture count, the possession (spirit, turns left, powers) and the run's exorcised horrors and tape uses.
2. THE e2e test SHALL play the plan's Phase 5 check: capture the Dark Gnome, then be possessed by it against the Hat Man; and an exorcism; with screenshots of BROKEN, SP REC, the white burn and POSSESSED.
3. THE playtest fight panel SHALL offer the finishers and POSSESS with their costs and the roll's range.
4. THE GDD SHALL describe the finishers, the cursed tapes and possession; `docs/SPEC_QUEUE.md` row 4d SHALL match (no summoning).
5. Every number SHALL be in data and validated by a schema; THE kit SHALL name no DEAD AIR entity or power; reduce flashing SHALL turn the burn and the tear into steady text.
