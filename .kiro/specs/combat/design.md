# Design: combat

Requirements: `requirements.md` (this folder). Row 4c of `docs/SPEC_QUEUE.md`.

**Status:** implemented on 10 Nov 2026 from `docs/COMBAT_AND_LOOT_DESIGN.md` §B, before this spec was written. Kiro reviewed the code against this spec on 10 Nov 2026; what is built is marked done in `tasks.md`, the gaps and the polish work are open tasks there (§8, §9).

## 1. Overview

```mermaid
flowchart LR
  D[game.json combat, fightView<br/>entities.json combat<br/>items.json weapon<br/>assets/combat/*/parts.json] --> K[kit combat/fight.ts<br/>openFight, turnProblem, hitChance, resolveTurn]
  K --> R[kit run/fight.ts<br/>openFightIn, fightEnv, fightTurn, closeFight]
  S[run/standoff.ts openStandoffIn<br/>area-visits darkEnd] --> R
  R --> St[RunState.fight, body, lastFight]
  St --> F[game scenes/fight.ts<br/>picture, panel, cards]
  F --> P[fight-portrait.ts<br/>layers, wounds, stumps, severed]
  F --> A[fight-anim.ts<br/>smear, flash, goo, recoil, jolt]
  P --> Fit[fight-fit.ts portraitScale]
```

`resolveTurn(fight, input, env, rng, rngState)` is pure: it deep-copies the fight and runs move → main → capture check → the horror's bleeding → `checkHorror` (won / broken) → the intent → your bleeding and painkillers → possession tick → footage and reel → collapse → the next intent shown (may lie). The run applies its result to the meters, items, cassette and outcome.

## 2. Decisions (as built)

| # | Decision | Why |
|---|---|---|
| D1 | A horror with a `combat` block is fought: `openStandoffIn` redirects to `openFightIn` unless the source is the road. The standoff kit and scene stay for road horrors. | The knock and the van visit keep their triggers. |
| D2 | The tunnel fight opens when the feet reach the walk end − half the figure − 4 px (`area-visits.ts` `darkEnd`), once per visit. | The black end is past the walk span. |
| D3 | The fight rules live in `game.json` `combat` (no separate `combat.json`). | One role fewer; the plan named `combat.json` (confirm, §7 Q1). |
| D4 | The intent box shows the intent that resolves after your action (`shownNext`). | Read as "this turn"; Req 2.3 asks for the one after too. |
| D5 | STRIKE also hits at GRAPPLED and approaches when too far; GRAB at GRAPPLED takes the camera this turn unless you backed off or shoved this turn (you saw it coming). | The seed's "next turn" means the turn you answer in. |
| D6 | BACK OFF from GRAPPLED is a flat `grappleEscape` 50% roll (the seed said a STR check; there is no STR). | No stats. |
| D7 | The crowbar's two-handed damage is `damageTwoHanded` 4 (B.5); the seed's "+50%" in B.4 contradicts it. | B.5 is the table. |
| D8 | The fight ends without the run's nerve-zero halt; `closeFight` loses the cassette and enters the van itself on `lost`. | Same effect, inside the fight's own close. |
| D9 | The scene draws the panel, cards and effects on a second camera (no filter); the portrait and background on the main camera with the camcorder's live filter (`mountViewFilter`). | The REC dot stays red; the picture is a viewfinder. |

## 3. Data

- `game.json` `combat`: bands; `fists`; `hit` (smallPart 10, brokenArm 15, lowNerve 10, lowNerveAt 3, hold 10, litRoom 15, min 5, max 95); `smallParts`; `partWeights`; `light` (battery 10, hurts 1); `grappleEscape` 50; `player` (3/8/3/3/4); `strike` 2; `bleed` 1; `headlessMiss` 50; `eyeIntents` [STARE, GRAB]; `footage` (bands 0.5/1/0.7/0.3, destroyed 2, brokenArm 0.5, secondsPerTurn 8); `reel` (max 4; rewind 4, pause 3, fastForward 2, tracking 1); `painkillerTurns` 3; `brokenAt` 2; `goo` (hit 10, footage 0.5); `finishers`, `possession` (spec finishers).
- `game.json` `fightView`: picture, brackets, arm, rec, portrait (x, y, fill, top, bgZoom, edge, redFrom), panel, cards, log, outcome, colours, labels, keys, `anim` (swingMs 220, flashMs 110, recoilPx 16, dodgePx 30, settleMs 260, lungeAtMs 360, lungeMs 200, lungeZoom 1.07, hurtEdgePx 16, goo 10, sfx.hurt).
- `entities.json` `combat`: dark-gnome (parts 3/6/2/2/3, deck ASK APPROACH STARE GRAB STRIKE, lightShy, saltWeak, start front-door 1 / van 2, backgrounds); hat-man (4/10/3/3/4, deck STARE APPROACH VANISH GRAB STRIKE, aimOnlyFilmed, advancesUnfilmed, saltWeak, lightHurts, litRoomMinus 1, start tunnel-end 0).
- `items.json` `weapon`: flare (60, 2, reach FAR–NEAR, thrown, lightShy ×2), salt (80, 1, thrown, salt ×3), crowbar (65, 3 / 4 two-handed, NEAR–CLOSE), knife (75, 2, bleed 1, CLOSE–GRAPPLED).
- **No schema** covers `game.combat`, `game.fightView`, `entity.combat` or `item.weapon` (§8).

## 4. Kit

- `combat/fight.ts` (741 lines): `Stance`, `FightOutcome`, `MOVES`, `MAINS`, `POWERS`, `SPECIALS`, `PLAYER_PARTS`, `OpenFight`, `TurnInput`, `TurnEnv`, `TurnResult`, `filming`, `bandName`, `openFight`, `nextIntent`, `swingWeapon`, `hitChance`, `turnProblem`, `resolveTurn`.
- `run/fight.ts` (226 lines): `combatOf`, `fightBlocked`, `openFightIn`, `fightEnv` (hands from the bag cells `left-hand` / `right-hand`, counts from `inventory`, the lit room), `closeFight`, `wholeBody`, `fightHandlers` (startFight, fightTurn, leaveFight; sellTape, burnTape are finishers).
- Commands: `startFight {entityId, where}` (area, van), `fightTurn {move, main, target?, item?}` (any; RNG), `leaveFight` (any); `FIGHT_COMMANDS` gate in the reducer. State: `RunState.fight`, `body`, `lastFight`, `possessions`, `exorcised`.

## 5. Game

| File | Does |
|---|---|
| `scenes/fight.ts` (615 lines) | The Fight scene over the sleeping Area: picture, panel, cards, keys and clicks, the end card, REWIND/PAUSE bands, the possessed tear, SP REC, the white burn, IT SHOWS scramble, goo, test hook `fight`. |
| `scenes/fight-portrait.ts` | Loads `parts.json` layers; draws them by HP (wound, stump, severed on the ground), `dropWhenGone`, the flash tint; `partRect` for aiming and clicks. |
| `scenes/fight-anim.ts` | The attack animations (§9). |
| `scenes/fight-fit.ts` | `portraitScale` (§9). |
| `scenes/area-visits.ts` | Launches the Fight scene when the run opens a fight; `darkEnd` sends `startFight`. |

## 6. Tests (as built)

- Kit `combat/fight.test.ts`: openFight bands, body carry-over, the lit room; the REC crowbar block; hitChance; turnProblem refusals; an aimed knife hit with the reel and footage; ASK and TALK; the Hat Man's filmed rules; GRAB, the camera grab and SHOVE; STRIKE, bleeding, bandage, collapse; goo and WIPE; broken and FINISH; PAUSE, REWIND; FLEE; fast-check property (HP and band bounds, same inputs → same fight).
- Kit `run/fight.test.ts` (fixture `__fixtures__/fight.ts`): open and gate, a turn's Nerve, leave → clip, time and body, the knock → a fight, replay.
- Game `test/fight-fit.test.ts`: every shipped portrait fits at every band and grows with nearness; FightAnim hit, miss, hurt and empty timelines.
- e2e `test/e2e/fight.spec.ts`: the door fight (NEAR, TALK, aim, ADVANCE + ATTACK, BACK OFF and FLEE, back in the area); the tunnel (FAR, STARE shown, camera down lets him approach); screenshots fight-door, fight-hit, fight-end, fight-tunnel.

## 7. Deviations to confirm

| # | Seed / plan | Code | Proposal |
|---|---|---|---|
| Q1 | `combat.json` | `game.json` `combat` | Keep; fix the plan's wording. |
| Q2 | Light hurts the Hat Man (1) | Also with the camera down, although his parts are only there while filmed | Decide: light counts as "looking" (keep) or needs REC. |
| Q3 | VANISH: reappears one band closer next turn | One band closer this turn when unfilmed, even without legs | Keep (he doesn't walk); document. |
| Q4 | Collapse: wake in the van "at dawn's edge" | The van, the clock as it is | Decide whether collapse costs time. |
| Q5 | FAST-FWD: one more main action | One extra swing, in reach only | Decide; the card should say what it does. |
| Q6 | Arms: each arm removes the attacks that use it | STRIKE needs one, GRAB two | Keep. |

## 8. Gaps found in the review (by requirement)

| Req | Gap |
|---|---|
| 1.3 | The Hat Man's VANISH fight at Static ≥ 60 in a dark room: missing. |
| 1.6 | Collapse bypasses the nerve-zero halt (D8): same effect; check the log says the same. |
| 1.7 | No `fightOpened` / `fightEnded` area events; the scene reuses `standoffOpened`. |
| 1.1 | The door fight depends on the horror keeping a `standoff` block (`standoffBlocked` gates the knock). |
| 2.3 | The intent box shows one intent, not this turn's and the next. |
| 4.1, 4.3, 4.5, 2.2 | Cards: only ATTACK shows a hit %; THROW, LIGHT (battery), BACK OFF from GRAPPLED (50%) and damage are not shown (odds are honest). |
| 4.2 | The flare's burn is missing. |
| 5.3 | "He can't stand in a lit room / retreats to the dark": missing (only −1 HP at open). |
| 5.5 | STARE 2/1 and ASK 1, the lie odds 50%, FLICKER/LITTLE HANDS bands, `?? 99` fallbacks are code literals; `bandage`/`painkillers` item ids in kit code. |
| 6.3 | The broken-arm camera shake is not shown. |
| 6.4 | Painkillers cover this turn + 2 (decremented the turn they are taken). |
| 6.5 | A lie is never marked `?` afterwards; "a body part shown where it isn't" (plan §2.5) is missing. |
| 7.2 | Items come from the inventory counts, not the hands and belt. |
| 8.2 | The clip is recorded by seconds as `entity-kept`; the footage value and the highlights don't reach the clip or the price. |
| 8.3 | The reel also fills from bleeding ticks and the light (any damage while filming). |
| 9.2 | Layout numbers in code (panel 800, offsets +260/+300/+340/+370/+390, bar 80, range 80+i·92 86×18, intent box 72, reel dots, card +64). |
| 9.6 | No reduce-flashing path in the fight. |
| 9.7 | The log over the picture has no K outline; opening and leaving are plain scene switches. |
| 10.2 | No playtest fight panel. |
| 10.3 | GDD: no combat section; pillar 3 still says "you never fight"; §7 describes the standoff. |
| 10.4 | No schemas for `combat`, `fightView`, `entity.combat`, `item.weapon`. |
| 10.5 | `combat/fight.ts` 741 and `scenes/fight.ts` 615 lines; the kit's `MAINS` holds the spirits' power ids and their texts (`askIn`, `hatShadow`, "CAN I COME IN?"); a comment names the Hat Man; `run/fight.ts` names the bag ids `left-hand` / `right-hand`; `draw()` allocates (corner arrays, closures, `{...f}`, a `turnProblem` input per card, `fightEnv`, `lines.slice`, the colours object). |
| 10.6 | e2e: no van fight, no won fight, no camera grab; no screenshot of the van fight. |

## 9. Polish: `fight-anim.ts` and `fight-fit.ts`

### 9.1 `fight-anim.ts` as built

`FightAnim` replays a resolved turn. `start(turn)` takes `{swing: {rect, hit, part} | null, hurt}`; it seeds a Park–Miller sequence from the rect (view only, never the kit's RNG) and spawns `anim.goo` drops on a hit. `step(dt)` moves the drops (gravity) and ends after max(swing + settle, lunge start + lunge). `nudge()` is the recoil on a hit / the slide aside on a miss; `flash()` the struck part; `zoom()` the jolt toward you; `lungeNow()` fires once (the scene shakes and plays `anim.sfx.hurt`). `draw(g, pic, colours)` draws the staircase smear, the goo drops (rim then ink) and the shrinking red edge. Timings come from `fightView.anim`; colours from the theme through the scene. No partial alpha.

### 9.2 `fight-fit.ts` as built

`portraitScale(canvasHeight, band, {y, fill, top})`: `fill[band]` of the height between `top` and the lowest feet line, never more than fits between `top` and this band's feet line. `test/fight-fit.test.ts` checks every shipped portrait at every band.

### 9.3 Polish rules

| # | Rule | Now |
|---|---|---|
| P1 | Nothing allocates per frame. | `nudge()` returns a new tuple each frame; the scene builds a new colours object per draw. |
| P2 | Every number in data. | Code literals: drop angle 0.15–0.85π, speed 0.25–0.6, radius 2–5, gravity 0.0016; phase fractions 0.6, 0.55, 1.4, 0.25; smear offsets 60/40/50/30, 14 steps, tail 6, bow 56, sizes 6 + 16; edge minimum 2; scene shakes (160, 0.01) and (lungeMs, 0.012). |
| P3 | The animation shows what the turn did. | `turnAnim` takes "struck" as the first part whose HP dropped, so the knife bleed reads as a hit on a miss; `hurt` fires on your own bleeding (a red jolt and a static burst every bleeding turn); its misses on you (tracking, headless, UNSEEN) have no animation; a thrown flare looks like a melee smear. |
| P4 | "Reduce flashing" keeps the information without flashes. | The part flash, red edges, shake, zoom and the static sound always play. |
| P5 | The horror is always whole in the frame. | `portraitScale` ignores the lunge zoom (1.07), the recoil/dodge nudge (16/30 px) and `dropWhenGone`; the test doesn't cover them. |
| P6 | Effects on the picture go through the camcorder filter or are deliberate overlay. | The smear, goo and red edges are on the UI camera (unfiltered): decide per effect (the red jolt is the OSD's danger colour; the smear and goo belong to the picture). |
| P7 | Stays small and testable. | Fine (183 + 13 lines); keep `FightAnim` pure enough to step in tests. |
