# Tasks: combat

Tasks 1–9 were built on 10 Nov 2026 before this spec existed; Kiro reviewed them against `requirements.md` and marked them done. Tasks 10–26 are the gaps found in that review (design §8); tasks 27–32 are the polish of `fight-anim.ts` and `fight-fit.ts` (design §9). Same rules as every spec: one task per diff, the checks it touches, DRAFT numbers in data with a note, Context7 for every Phaser API, commits by explicit path, never the human's art or docs, no push.

## Built (reviewed 10 Nov 2026)

- [x] 1. Data: the fight rules, weapons and horrors
  - `game.json` `combat` (bands, fists, hit modifiers, part weights, light, grapple escape, the player's parts, strike, bleed, headless miss, eye intents, footage, reel, painkillers, brokenAt, goo); `items.json` `weapon` (flare, salt, crowbar, knife); `entities.json` `combat` (dark-gnome, hat-man: parts, decks, flags, start bands, backgrounds). Types in `data/types.ts` (`EntityCombat`, `WeaponData`, `CombatRules`).
  - _Requirements: 4.1, 4.2 (partial), 5.1–5.4 (data)_

- [x] 2. Kit: the resolver
  - `combat/fight.ts`: `openFight` (start band, body carry-over, lit room −HP), `swingWeapon` (no two-handed in REC), `hitChance`, `turnProblem`, `resolveTurn` (move, main, intents, bleeding, painkillers, footage, reel, specials, goo/WIPE, collapse, the lying intent); `combat/fight.test.ts` with the fast-check property.
  - _Requirements: 2.1, 2.2, 3.1–3.3, 4.1–4.4, 5.2–5.4, 6.1–6.3, 6.5 (lie only), 8.1, 8.4, 10.6 (property)_

- [x] 3. Kit: the fight in the run
  - `run/fight.ts` (`openFightIn`, `fightBlocked`, `fightEnv`, `closeFight` with time, the clip, the body, tonight's outcome, the lost cassette); Commands `startFight`, `fightTurn`, `leaveFight`, `FIGHT_COMMANDS` gate; `RunState.fight`, `body`, `lastFight`; `run/fight.test.ts` with replay.
  - _Requirements: 1.4, 1.5, 1.6 (D8)_

- [x] 4. Kit: fights replace the Dark Gnome's standoffs
  - `run/standoff.ts` `openStandoffIn` redirects a horror with `combat` (not the road) to `openFightIn` (the knock, the van visit).
  - _Requirements: 1.1_

- [x] 5. Game: the dark end
  - `area-visits.ts` `darkEnd`: walking to the end of a room with `end` sends `startFight` for the area's main horror, once per visit; the Area sleeps and the Fight scene runs over it.
  - _Requirements: 1.2_

- [x] 6. Game: the Fight scene
  - `scenes/fight.ts`: the picture through the live filter, the panel, the cards with keys and clicks, aiming by click or arrows, the end card, the test hook `fight`.
  - _Requirements: 9.1–9.4 (partial), 10.1_

- [x] 7. Game: the portrait
  - `scenes/fight-portrait.ts` (layers from `parts.json`, wound at half HP, stump, severed on the ground, `dropWhenGone`, the flash tint, `partRect`); `scenes/fight-fit.ts` `portraitScale` with `fightView.portrait` (fill, bgZoom, edge, redFrom).
  - _Requirements: 5.1, 5.2 (portrait), 9.1_

- [x] 8. Game: the haunted fight
  - `scenes/fight-anim.ts` (smear, flash, goo, recoil, dodge, red jolt and sound); IT SHOWS scramble at low Nerve; black goo on the lens and WIPE; `<< REWIND` / `PAUSE ||` with bands.
  - _Requirements: 9.5_

- [x] 9. Tests: portraits, animations, e2e
  - `test/fight-fit.test.ts` (portraits fit at every band, FightAnim timelines); `test/e2e/fight.spec.ts` (the door fight, the tunnel fight; screenshots fight-door, fight-hit, fight-end, fight-tunnel).
  - _Requirements: 10.6 (partial)_

## Gaps (open, from the review)

- [x] 10. Schemas for the fight data
  - `game.schema.json` `combat` (with `finishers`, `possession`, `goo`) and `fightView`; `entity.schema.json` `combat`; `items.schema.json` `weapon`; closed shapes (`additionalProperties: false`), `note` allowed. `validate:data` and `schemas.test.ts`.
  - Done (10 Nov 2026): inferred from the data with closed shapes and `note` allowed; label, colour and key maps are open maps of their value type. Also `fightView`, `saleView`, `duskView`, `driveView`.
  - _Requirements: 10.4_

- [ ] 11. Every rule number in data
  - Move STARE (2 filmed / 1), ASK (1), the lie odds (50%), FLICKER (2) and LITTLE HANDS (1) bands, the `?? 99 / 3 / 1` fallbacks into `game.json` `combat` (required by the schema); the item ids `bandage` and `painkillers` from data (`combat.items` or the item's `use`). Tests unchanged in behaviour.
  - _Requirements: 5.5_

- [ ] 12. Honest cards
  - THROW shows its hit %, LIGHT its battery cost, every attack its damage (`2 DMG` / `4 DMG`), BACK OFF at GRAPPLED its `grappleEscape` %; a refused card shows its reason (the hint line). From kit functions (`hitChance`, a new `damageOf`), not the scene. e2e asserts the numbers.
  - _Requirements: 2.2, 4.1, 4.3, 4.5, 9.3_

- [ ] 13. The intent box: this turn and next
  - The kit exposes the intent after `shownNext` (it may lie at low Nerve too); the box shows both. Test.
  - _Requirements: 2.3_

- [ ] 14. Lies on the record
  - After a turn whose shown intent lied, the log marks it `?` (`shown X, it was Y`); optional "a body part shown where it isn't" at low Nerve (plan §2.5: decide, DRAFT odds in data). Tests.
  - _Requirements: 6.5_

- [ ] 15. The flare burns
  - A flare hit sets `burn` (DRAFT damage a turn and turns in `items.json` `weapon`); the burn tick, like the knife's bleed, never fills the reel. Tests.
  - _Requirements: 4.2_

- [ ] 16. The reel fills from your hits only
  - `filmedHit` only for damage from your main action (attack, throw, FAST-FWD swing, HAT'S SHADOW), not bleeding, burning or the light. Tests.
  - _Requirements: 8.3_

- [ ] 17. Painkillers count from the next turn
  - `painkillerTurns` turns after the one they are taken in. Test.
  - _Requirements: 6.4_

- [ ] 18. The Hat Man and lit rooms
  - Outside a fight he can't stand in a lit room (his placement moves to a dark room, or he is hidden on tape there); a fight that opens in a lit room starts him at FAR (he retreats to the dark). Data flags in `entities.json`; tests. Coordinate with the area glue (row 10).
  - _Requirements: 5.3_

- [ ] 19. The VANISH fight at high Static
  - DRAFT `combat.vanishFight { static: 60, band: 1, on: false }` in the entity or game data; when on and the player is in a dark room, the Hat Man's VANISH opens a fight at NEAR. Kit tests; off in the slice data unless the human turns it on.
  - _Requirements: 1.3_

- [ ] 20. Fight events and a cleaner trigger
  - `fightOpened {entity, where}` / `fightEnded {entity, outcome}` in `explore/events.ts`, emitted by the Area; the door's knock gates on `fightBlocked` for a horror with `combat` (not `standoffBlocked`, so a fight-only horror needs no standoff block). Tests.
  - _Requirements: 1.1, 1.7_

- [x] 21. The fight's clip carries its footage
  - `closeFight` records the clip with the fight's footage value and its highlight markers (sample times of the parts destroyed on camera), for the edit bay's price and timeline (row 7 reads them). Decide with the edit-bay spec how the value changes the price. Tests.
  - Done (10 Nov 2026, the human asked for it now): the clip carries `footage`; `offer()` multiplies the price by (1 + footage x `combat.footage.priceBonusPerPoint`, DRAFT 0.25), shown in the offer inputs. Highlight markers on the timeline wait for the edit bay.
  - _Requirements: 8.2_

- [ ] 22. The broken arm shakes the picture
  - With a broken arm (and no painkillers) the picture shakes a little every turn (DRAFT amplitude in `fightView`); off with reduce flashing (a SHAKY tag instead).
  - _Requirements: 6.3_

- [ ] 23. Items from the hands and belt (with inventory-loot task 15)
  - `fightEnv.has` reads the hands and the belt, not the inventory counts; the throw list and the bandage/pills cards follow. Tests.
  - _Requirements: 7.2_

- [ ] 24. Reduce flashing, outlines and tape transitions
  - With reduce flashing: no part flash, red edge, shake, zoom, tape bands, possessed tear or white burn; steady icons or text instead (`HIT`, `HURT`, `REWIND`, `POSSESSED`, `BURNED`), the static sound kept. The log over the picture gets the 1-px K outline (`OutlinedText`). Opening a fight is a tracking roll in, leaving is a cut. Screenshots with reduce flashing on.
  - _Requirements: 9.6, 9.7_

- [ ] 25. Split the big files; the kit stays generic
  - `combat/fight.ts` (741 lines) → `combat/types.ts`, `combat/hit.ts`, `combat/intents.ts`, `combat/actions.ts`, `combat/resolve.ts`; `scenes/fight.ts` (615) → `fight-panel.ts`, `fight-cards.ts`, `fight-fx.ts`, layout numbers into `fightView`. The kit's power ids become a closed generic enum (with finishers task 13); no DEAD AIR names in kit comments; the hand container ids come from `items.json` `bag` (a `hands` list). `draw()` allocates nothing per frame (reused arrays and input objects; draw on change, animate in place). Tests unchanged.
  - _Requirements: 10.5_

- [ ] 26. Playtest, GDD, e2e and the log
  - Playtest fight panel (every action with its odds and costs, parts, body, reel, the log) and a `test:ui` case; GDD: a combat section, pillar 3 and §7 rewritten (the standoff stays for road horrors), §13 fight keys; e2e: the van fight (CLOSE), a won fight (FINISH), the camera grab (cassette lost); screenshots `fight-van.png`, `fight-won.png`; `docs/SPEC_QUEUE.md` row 4c, `docs/KIRO_USAGE.md` row.
  - _Requirements: 10.2, 10.3, 10.6_

## Polish: `fight-anim.ts` and `fight-fit.ts` (open)

- [ ] 27. No allocation per frame (P1)
  - `nudge()` writes into a tuple the anim owns (or `nudgeX()` / `nudgeY()`); the scene keeps one `AnimColours` built in `create`. A test steps 100 frames and checks the same tuple comes back.

- [ ] 28. The animation numbers in data (P2)
  - `fightView.anim` gains `drop` (angle range, speed range, radius range, gravity), `phases` (flash at 0.55 of the swing, recoil from 0.6, ease 1.4, lift 0.25), `smear` (offsets, steps, tail, bow, sizes), `edgeMin`, `shake` (part destroyed: ms and intensity; jolt intensity). The scene's shakes read them. `fight-fit.test.ts` checks the numbers exist.

- [ ] 29. The animation tells the truth of the turn (P3)
  - The kit's `TurnResult` reports what happened (`yourHit: part | null`, `itHit: part | null`, `itMissed`, `thrown`) instead of the scene diffing HP; bleeding and burning ticks don't play as hits or as its attack; its misses on you play a short dodge (DRAFT); a thrown item flies (a small arc) instead of the melee smear. Tests in `fight-fit.test.ts` and the kit.

- [ ] 30. Reduce flashing (P4)
  - `FightAnim` takes the setting: no flash, no red edge, no zoom, no shake; a steady `HIT` / `HURT` / `MISS` tag over the picture for the same time; the sound stays. Test both modes.

- [ ] 31. Always whole, also while it moves (P5)
  - `portraitScale` (or a `fitBox` next to it) takes the worst case of the band: the lunge zoom, the recoil and dodge nudge and `dropWhenGone`; `fight-fit.test.ts` checks each portrait's box at every band with the largest nudge and zoom and with the legs gone.

- [ ] 32. Picture effects through the filter (P6)
  - Decide per effect and document it in `fight-anim.ts`: the smear and the goo drops draw in the world layer (through the camcorder filter, so live view stays mono); the red hurt edge stays on the overlay (danger colour). Screenshot live and tape view; the palette check on the screenshots passes.

- [x] 33. The odds on every card (the human, 10 Nov 2026)
  - THROW shows the thrown item's hit chance at the aimed part (the kit's `hitChance`, like ATTACK); LIGHT shows its battery cost (`combat.light.battery`); BACK OFF at GRAPPLED shows the escape roll (`combat.grappleEscape`). The other actions have no roll; their refusals show as dimmed cards.
