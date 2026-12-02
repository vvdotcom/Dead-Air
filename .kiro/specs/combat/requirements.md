# Requirements: combat

Row 4c (**combat**) of `docs/SPEC_QUEUE.md`, `docs/IMPLEMENTATION_PLAN.md` §2.1–2.7, 2.10 and §3 Phase 4. Written after the code (see `design.md`, status line), from `docs/COMBAT_AND_LOOT_DESIGN.md` §B and the code as built. Replaces the standoff for horrors with a `combat` block (the Dark Gnome at the front door and the van, the Hat Man at the tunnel end); the road's standoffs stay.

## Introduction

A fight is turn-based. Each turn you take one move action and one main action, then the horror does what its intent box showed, and its next intent appears. The camcorder is one of your hands: in REC every turn is filmed and you can aim at a body part, with the camera down both hands are free but you hit a random part and film nothing. Range runs FAR → NEAR → CLOSE → GRAPPLED. Horrors and the player have body parts with HP; losing parts changes what each side can do. Filmed hits charge a reel that pays for VHS specials. The filmed turns become a clip.

The rules are a pure kit resolver (`combat/fight.ts`) driven by Commands through `run/fight.ts`; the Fight scene shows them through the camcorder. Finishers, cursed tapes and possession are spec `finishers`.

Sources: `docs/COMBAT_AND_LOOT_DESIGN.md` §B; `docs/IMPLEMENTATION_PLAN.md` §2; `docs/UI_HAUNTING.md` (fight rows); `.kiro/steering/ui-haunting.md`, `horror-feel.md` (odds are honest, fairness), `performance.md`, `playtest.md`, `kit-boundary.md`. Data: `game.json` `combat`, `fightView`; `entities.json` `combat`; `items.json` `weapon`; `assets/combat/<entity>/parts.json`, `bg_fight_*.png`.

All numbers are DRAFT data values.

## Requirement 1: opening and closing a fight

1. WHEN the front-door knock is answered or the van visit comes for a horror with a `combat` block, THE kit SHALL open a fight instead of a standoff, at the start band of `combat.start[where]` (door NEAR, van CLOSE).
2. WHEN the player walks into a room's dark end (`rooms[].end`), THE game SHALL open a fight with the area's main horror at its start band (tunnel end FAR), once per visit to the room.
3. WHERE a horror's rule allows it (the Hat Man), WHEN Static is at least the data threshold (DRAFT 60) and the player is in a dark room, THE kit SHALL let its VANISH end a turn next to the player as a fight at NEAR (off in data for the slice if it is too much).
4. IF the horror is exorcised for the run or gone tonight, or a fight is open, THEN THE kit SHALL refuse to open a fight.
5. WHEN a fight ends (won, lost, fled, or a finisher), THE kit SHALL advance the clock by the turns played (`footage.secondsPerTurn` each), make the filmed turns a clip of the horror, carry the player's body over to later fights tonight, and set tonight's outcome (won/exorcised/captured: gone; fled: following; lost: it got its want).
6. WHEN the player collapses, THE run SHALL follow its nerve-zero rule: the cassette in the camera and its clips are lost and the player comes to in the van.
7. THE area glue SHALL get typed events `fightOpened { entity, where }` and `fightEnded { entity, outcome }`.

## Requirement 2: turn order and range

1. A turn SHALL be one move action (ADVANCE, BACK OFF, HOLD, STANCE, FLEE or none) and one main action, then the horror's intent, then the next intent shown.
2. ADVANCE SHALL move one band closer; BACK OFF one band away (from GRAPPLED a roll at `grappleEscape`, the odds shown on the card); HOLD SHALL add `hit.hold` to this turn's attack; FLEE SHALL be possible only from FAR and not on lamed legs, and SHALL end the fight as fled.
3. THE intent box SHALL show the intent this turn resolves and the one after it.

## Requirement 3: stance (the camera is a hand)

1. IN REC every turn SHALL be filmed, the player SHALL aim at a part, and only one-handed weapons SHALL work.
2. WITH the camera down both hands SHALL be free (two-handed weapons, SHOVE), the target SHALL be a random part weighted by size (`partWeights`), and nothing SHALL be filmed.
3. Switching stance SHALL take the move action.

## Requirement 4: hitting

1. THE hit chance SHALL be the weapon's `hit` − `hit.smallPart` (small parts) − `hit.brokenArm` − `hit.lowNerve` (Nerve ≤ `lowNerveAt`) + `hit.hold` + `hit.litRoom` − `goo.hit` (goo on the lens), clamped to `hit.min..max`, and every card that can hit SHALL show it before the turn.
2. Damage SHALL be the weapon's `damage` (`damageTwoHanded` with the camera down), ×`lightShy` against a light-shy horror, ×`salt` against a salt-weak one; a knife hit SHALL make the horror bleed `bleed` a turn; a flare hit SHALL set it burning (DRAFT: `burn` damage a turn for `burnTurns`).
3. THE camera light (main action) SHALL cost `light.battery`, stun a light-shy horror's eyes for the turn (intents in `eyeIntents` fail), and hurt a `lightHurts` horror by `light.hurts`; THE card SHALL show its battery cost.
4. SHOVE (camera down, CLOSE or GRAPPLED) SHALL push the horror one band away and defend against its GRAB.
5. THROW SHALL use a carried thrown weapon (flare, salt) within its reach and show its hit chance.

## Requirement 5: horror body parts and intents

1. Each horror SHALL have the parts of `entities.json` `combat.parts`; a part at half HP or less SHALL show its wound overlay, a destroyed part its stump, with its severed piece on the ground.
2. Head gone: its attacks SHALL miss `headlessMiss`% and STARE SHALL fail. Arms: STRIKE SHALL need one arm, GRAB two. Legs gone: it SHALL not approach, and the portrait SHALL drop by `dropWhenGone`. Torso gone: it dies (won).
3. THE Hat Man's parts SHALL be targetable only while filmed (`aimOnlyFilmed`), he SHALL advance only on turns he is not filmed (`advancesUnfilmed`), and in a lit room every part SHALL have `litRoomMinus` less HP and he SHALL not stand there outside a fight (he retreats to the dark).
4. Intents SHALL come from the horror's `deck` in order: APPROACH (one band closer), STRIKE (at CLOSE or GRAPPLED: `strike` damage to a random part of yours; too far: it approaches), GRAB (CLOSE → GRAPPLED; at GRAPPLED it takes the camera unless you backed off or shoved this turn), STARE (Nerve −`stare.filmed` filmed, −`stare.unfilmed` otherwise), ASK (Nerve −`ask` unless you TALK), VANISH (unfilmed: one band closer).
5. Every number in these rules SHALL come from data, and every roll SHALL be logged with its chance and result.

## Requirement 6: the player's body

1. THE player SHALL have the parts of `combat.player` (head 3, torso 8, arms 3, legs 4).
2. A wound SHALL bleed `bleed` HP a turn on that part until a bandage (main action).
3. An arm at 0 SHALL be broken (one-handed only, −`hit.brokenArm`, the picture shakes, footage ×`footage.brokenArm`); legs at 0 lamed (a move takes the whole turn, no FLEE); head or torso at 0, or Nerve 0: collapse (lost).
4. Painkillers SHALL ignore a broken arm and lamed legs for `painkillerTurns` turns, counting from the next turn.
5. AT Nerve ≤ `lowNerveAt` the shown next intent MAY lie (DRAFT `lieOdds`%); a lie SHALL be marked `?` in the log after the turn it was shown for (fairness: readable afterwards).

## Requirement 7: items in a fight

1. Weapons in the hands SHALL be the ones swung; a two-handed weapon SHALL work only with the camera down and both arms whole.
2. Items used in a fight (thrown, bandage, painkillers) SHALL come from the hands and the belt (inventory-loot Req 1.6).

## Requirement 8: footage and the reel

1. EACH filmed turn SHALL add its band's value (`footage.bands`), ×`destroyed` when a part was destroyed on camera (a highlight), ×`brokenArm`, ×`goo.footage`.
2. THE fight's clip SHALL carry its footage value and its highlights (marked on the clip for the edit bay), and its exposure SHALL become Static as every clip's does.
3. A hit you land with your own action while filming SHALL add 1 to the reel (max `reel.max`); bleeding and burning ticks SHALL not.
4. THE specials SHALL cost `reel.costs`: REWIND (undo the horror's last intent, once a fight), PAUSE (it skips its next intent), FAST-FWD (one more main action this turn), TRACKING (its next attack misses).

## Requirement 9: the Fight screen

1. THE picture (800×500) SHALL show the fight background and the horror's layered portrait through the camcorder filter, the viewfinder brackets (red from `redFrom`), REC and the aim brackets while filming; the horror SHALL always be whole in the frame, nearness shown by the background's zoom and the dark edges (`fightView.portrait`).
2. THE panel SHALL show the horror's name, the turn and stance, the range track, the intent box (this turn and next), its parts with HP, your body with HP and bleeding, Nerve, battery and the reel.
3. THE cards SHALL show each action's key, label and predicted effect (hit %, damage, cost); refused actions SHALL be dimmed with the reason available.
4. THE screen SHALL work with the keyboard (keys from `fightView.keys`) and the mouse (click a card, click a part to aim).
5. THE haunted fight (docs/UI_HAUNTING.md): attacks animate (smear, flash, goo, recoil, dodge, a red jolt when it hurts you), IT SHOWS scrambles at low Nerve, black goo on the lens after a STRIKE (WIPE), `<< REWIND` / `PAUSE ||` with tape bands.
6. WHEN "reduce flashing" is on, THE flashes, jolts, shakes, tape bands and scrambling SHALL become steady icons or text with the same information.
7. Text over the picture SHALL have the 1-px K outline; opening and leaving a fight SHALL be tape events (cut, tracking roll), never fades.

## Requirement 10: hooks, playtest, docs and checks

1. THE test hook SHALL show the open fight (band, turn, stance, shown intent, outcome, parts, body, reel, the chosen move, main and target, the log lines).
2. THE playtest SHALL have a fight panel that plays every action with its odds and costs, and shows the parts, the body, the reel and the log (playtest.md).
3. THE GDD SHALL describe combat, and its pillar "you never fight" SHALL be rewritten.
4. Every rule number SHALL be in data and validated by a schema (`game.combat`, `game.fightView`, `entity.combat`, `item.weapon`).
5. THE kit SHALL name no DEAD AIR entity or power; files SHALL stay under about 300 lines; per-frame drawing SHALL allocate nothing.
6. Property tests SHALL cover HP and band bounds and "same inputs → same fight"; `pnpm test`, `test:ui`, `test:smoke` SHALL pass; the smoke test SHALL save a screenshot of the door, van and tunnel fights, a hit, the end card.
