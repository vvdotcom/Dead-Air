# Tasks: finishers

Tasks 1–8 were built on 10 Nov 2026 before this spec existed; Kiro reviewed them against `requirements.md` and marked them done. Tasks 9–21 are the gaps found in that review (design §6, §7). Same rules as every spec: one task per diff, the checks it touches, DRAFT numbers in data with a note, commits by explicit path, never the human's art or docs, no push.

## Built (reviewed 10 Nov 2026)

- [x] 1. Data: finishers, possession, cursed tapes
  - `game.json` `combat.brokenAt`, `combat.finishers`, `combat.possession`; `fightView` labels and keys (E, R, B, O, 6–8); `entities.json` `combat.cursedTape`, `combat.possession` (powers, weakness); `items.json` the two cursed tapes (1.5 kg, art).
  - _Requirements: 1.1, 2.2, 3.2, 4.1 (partial), 6.2, 6.4, 7.1 (data)_

- [x] 2. Kit: broken and FINISH
  - `checkHorror` (torso ≤ brokenAt, or arms and legs gone; logged once); `turnProblem` refuses finishers until broken; FINISH → won.
  - _Requirements: 1.1, 1.3, 2.1_

- [x] 3. Kit: EXORCISE
  - The first carried exorcise item, used up if it is in `consumes`; Static `exorciseStatic`; outcome exorcised; the run's `exorcised` list; `fightBlocked` refuses a refight.
  - _Requirements: 2.2 (partial), 2.3 (fights only)_

- [x] 4. Kit: CAPTURE
  - Capture turns in a row (REC, a blank cassette, a `cursedTape`, not possessed); STRIKE at `captureDamage`; any other turn breaks it; at `captureTurns` the cassette becomes the cursed tape.
  - _Requirements: 3.1–3.3, 3.4 (partial)_

- [x] 5. Kit: the tape in the run
  - `run/entry.ts` leak at dusk (carried and stash); `sellTape` / `burnTape` (van and sell phases).
  - _Requirements: 4.2, 5.1 (partial), 5.2 (partial)_

- [x] 6. Kit: POSSESS and the powers
  - The seeded roll (min + escalate per use, capped), the tape kept, uses counted; Nerve and Static per turn; no filming while possessed; the weaknesses; COMING BACK; the six powers (skip, miss, pull and pin, unseen, flicker, shadow strike).
  - _Requirements: 6.1, 6.2 (partial), 6.4 (partial), 6.5–6.8, 7.1 (partial), 7.2_

- [x] 7. Game: the finishers and possession on screen
  - `scenes/fight.ts`: BROKEN, `SP REC` with its segments, the white burn, the static tear, `POSSESSED n`, `COMING BACK`, the power cards on 6–8, O cycling the tapes; `scenes/area-bag.ts`: cursed tapes twitch and stain, B/M in the van.
  - _Requirements: 2.4, 3.2, 4.3 (partial), 6.3 (partial), 6.5_

- [x] 8. Kit tests
  - `run/finishers.test.ts`, `run/possession.test.ts`, the broken/finish cases in `combat/fight.test.ts`.
  - _Requirements: 1–7 (kit)_

## Gaps (open, from the review)

- [ ] 9. Possession costs and the honest roll
  - The first use of a tape costs `possession.static` every turn (count the use after the possession ends, or pass `uses` from before the possess turn); the POSSESS card shows the range (`2-5 TURNS`, from `minTurns + uses × escalate` .. `maxTurns`); the log line shows the roll (`POSSESSED: 3 turns (2-5, rolled 1 of 4)`); `POSSESSED n` shows N on the possess turn, then the turns left (Q7). Tests with exact Static and Nerve numbers.
  - _Requirements: 6.2, 6.3, 6.4_

- [ ] 10. The offer when it breaks
  - When `broken` turns true, the panel shows `BROKEN` and a prompt line `B FINISH  E EXORCISE (SALT)  R CAPTURE (BLANK TAPE)` with what each needs and whether you have it (from `turnProblem`); the horror still acts (decide with the human whether the fight pauses one turn, Q1). e2e screenshot `fight-broken.png`.
  - _Requirements: 1.2_

- [ ] 11. Exorcised means never again
  - The recorder sees nothing of an exorcised horror (its scene objects and placements are dropped), its standoff and the area's confrontation are closed, and its tape can't be captured again. Kit tests.
  - _Requirements: 2.3_

- [ ] 12. Exorcise from the hands and belt (with inventory-loot task 15, combat task 23)
  - The exorcise item must be in a hand or on the belt; the card says which one it will use. Tests.
  - _Requirements: 2.2_

- [ ] 13. Generic powers in the kit
  - A closed enum of power behaviours in the kit and the schema (`skipIntent`, `nextMisses`, `pullPin`, `hideDown`, `jump`, `shadowStrike`); each spirit's powers in `entities.json` map an id and a label to a behaviour (`{ id, behaviour, label }`); the kit's texts become data (`fightView.labels`); FLICKER jumps 2 bands in total (Q5); no DEAD AIR names left in kit code (`check:kit-boundary` with the power labels added to `kit-boundary.json`). Tests unchanged in behaviour.
  - _Requirements: 7.1, 8.5_

- [ ] 14. The captured fight's footage (Q2)
  - Decide with the human, then build: either the cursed tape *is* the footage (log it, no clip), or the pre-capture turns stay a clip on that tape. Test.
  - _Requirements: 3.4_

- [ ] 15. The cursed tape's cell and hum
  - `items.json` slots [1, 1] (the art: one 72 px cell, ART_NOTES `new_items`); the hum while the bag is open (inventory-loot task 18). Data test: every item's slots match its PNG size / 72.
  - _Requirements: 4.1, 4.3_

- [ ] 16. Sell and burn from the stash (with inventory-loot task 17)
  - `sellTape` / `burnTape` take the tape from the stash when it isn't carried. Tests for both places.
  - _Requirements: 5.1, 5.2_

- [ ] 17. The leak, tested
  - Test the exact Static (`leakPerNight × tapes`), with tapes carried and in the stash, on nights 2 and 3, and none on night 1.
  - _Requirements: 4.2_

- [ ] 18. The weakness burns, doesn't bleed (Q6)
  - A weakness hit takes `weaknessDamage` without starting bleeding (unless the human prefers it). Test.
  - _Requirements: 6.6_

- [ ] 19. Screen numbers in data, reduce flashing, the hook
  - The burn (220/240 ms), the tear (120 ms, 26 bands, 260 dots), the SP REC positions and segment size into `fightView`; `POWER_KEYS` read from `fightView.keys.powers`; the scene uses the kit's `POWERS` list; reduce flashing turns the burn and the tear into steady text (`EXORCISED`, `POSSESSED n` with no static). Test hook: `broken`, `capture`, `possessed {spirit, turns, powers}`, the run's `exorcised` and `possessions`.
  - _Requirements: 2.4, 6.3, 8.1, 8.5_

- [ ] 20. e2e: the Phase 5 check, playtest
  - `fight.spec.ts`: break the Dark Gnome at the door and CAPTURE it (3 turns, SP REC), then at the tunnel end POSSESS with its tape against the Hat Man (powers on 6–8, COMING BACK); a second run: EXORCISE with salt (the white burn). Screenshots `fight-capture.png`, `fight-possessed.png`, `fight-exorcise.png`. Playtest fight panel: finishers and POSSESS with costs and the range; `test:ui` case.
  - _Requirements: 8.2, 8.3_

- [ ] 21. Docs and the log
  - GDD: finishers, cursed tapes (leak, sell, burn), possession (powers, costs, weakness, coming back); `docs/SPEC_QUEUE.md` row 4d (no summoning); propose the plan §2.9 burn wording (the human's doc); `docs/KIRO_USAGE.md` row.
  - _Requirements: 8.4_
