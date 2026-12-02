# Combat and loot: design seed for specs 4b `inventory-loot`, 4c `combat`, 4d `finishers`

Written 10 Nov 2026 by Claude for Kiro, from the human's decisions. Read with `docs/IMPLEMENTATION_PLAN.md` §2.
Every number below is **DRAFT**: put it in data with a `note`, never in code. Change anything that doesn't play well and say so in the report.

---

## A. Inventory and loot (spec 4b)

### A.1 Containers on the player
| Container | Grid | Notes |
|---|---|---|
| Backpack | 5 × 4 | the main grid |
| Jacket pockets | 2 × 1, twice | small items only (1×1) |
| Belt | 4 × 1 | items used in a fight without opening the backpack (bandage, flare, salt, knife) |
| Left hand, right hand | 1 slot each | what you fight with. A 1×3 item (crowbar) needs both hands **unless** the camera is down |
| Camera | 1 slot | the camcorder; a cassette slot inside it (the tape that's recording) |

- Items keep the `slots: [w, h]` already in `items.json`; they can be rotated 90° (R while dragging).
- **Weight** per item (DRAFT, kg): crowbar 2.5, knife 0.3, bandage 0.1, painkillers 0.1, lighter 0.1, fuse 0.1, reel 0.4, cassette 0.2, cursed tape 1.5 (they feel heavy), battery pack 0.6, coffee 0.4, flare 0.3, salt 0.5, first-aid 0.8, atlas 0.6.
- Carry limit 10 kg; over 10 → walk −25%, no running; over 14 → can't pick up more.

### A.2 Containers in the world
Searching takes game minutes and makes Noise, shown before you start (`SEARCH  2 MIN  NOISE +1`). Results are seeded by the run (replays match). Searched containers stay searched for the night.

| Container (ART_NOTES id) | Minutes | Noise | Loot table |
|---|---|---|---|
| kitchen-counter-drawers | 2 | 1 | `kitchen-drawers` |
| fridge | 1 | 0 | `fridge` |
| bathroom-medicine-cabinet | 1 | 1 | `medicine` |
| bathroom-toilet-tank | 1 | 1 | `toilet-tank` |
| bedroom-dresser | 2 | 1 | `dresser` |
| living-tv-cabinet | 1 | 0 | `tv-cabinet` |
| cellar-shelves | 2 | 2 | `cellar-shelves` |
| the-body | 2 | 0 | `the-body` (and costs Nerve 1 the first time) |

### A.3 Loot tables (`loot.json`)
`fixed` always drops; `rolls` picks N entries by weight; the log prints the odds.

| Table | Fixed | Rolls | Entries (weight) |
|---|---|---|---|
| kitchen-drawers | knife | 1 | lighter (3), bandage (2), battery-pack (1), nothing (3) |
| fridge | | 1 | coffee (2), nothing (5), *a note: "DON'T OPEN THE CELLAR"* (1) |
| medicine | painkillers | 1 | bandage (3), first-aid (1), nothing (2) |
| toilet-tank | | 1 | cassette (2), fuse (1), *the reel* (1), nothing (2) |
| dresser | | 2 | battery-pack (2), lighter (1), salt (2), nothing (3) |
| tv-cabinet | cassette | 1 | battery-pack (1), nothing (3) |
| cellar-shelves | crowbar, fuse | 1 | flare (2), salt (2), nothing (1) |
| the-body | hall key | 1 | painkillers (1), lighter (1), nothing (2) |

### A.4 Van stash
The 6×4 van grid is a container you move items to and from while in the van. Items left in the van stay there between areas.

---

## B. Combat (spec 4c)

### B.1 The screen
Picture on the left (800×500): the fight background (`assets/combat/bg_fight_*.png`) with the horror's portrait layers (`assets/combat/<entity>/parts.json`) drawn through the camcorder filter; REC when filming. Right panel: the horror's parts with HP bars, its intent (this turn + next), range track, your body (parts + statuses), Nerve, battery, the reel meter. Bottom: your actions with costs and predicted effects (as the standoff cards do).

### B.2 Turn order
You act (one move action **and** one main action, either order), then the horror resolves its intent. The intent for the next turn is then revealed.

### B.3 Range
`FAR → NEAR → CLOSE → GRAPPLED`. Starting band from data per encounter (door: NEAR, van: CLOSE, tunnel: FAR).

| Move action | Effect |
|---|---|
| ADVANCE | one band closer |
| BACK OFF | one band away (from GRAPPLED: needs to win a STR check, see B.6) |
| FLEE | only from FAR; ends the fight as `fled` (the horror follows you, as the standoff's BACK OFF) |
| HOLD | stay; +10% to your next attack |

Weapon reach: fists, knife: CLOSE/GRAPPLED; crowbar: NEAR/CLOSE; flare thrown, salt thrown: NEAR/FAR; camera light: any band.

### B.4 Stance (the camera is a hand)
| Stance | Hands | Effect |
|---|---|---|
| **REC** (camera up) | one free hand | every turn is filmed; you can **aim** (choose the body part); only 1-hand items; crowbar can't be used |
| **DOWN** (camera lowered) | both | two-handed crowbar allowed (+50% damage), shove; **no aiming in the dark** (random part, weighted by size); nothing filmed |

Switching stance is a move action.

### B.5 Hitting
- Hit chance = weapon base (fists 70%, knife 75%, crowbar 65%, thrown flare 60%, thrown salt 80%) − 10% if the target part is small (head, an arm) − 15% if your arm is broken − Nerve penalty (see B.8) + 10% after HOLD + 15% if the room is lit.
- Damage = weapon damage (fists 1, knife 2 [bleed 1/turn on the horror], crowbar 3 [4 two-handed], flare 2 [+burn, light-shy horrors take ×2], salt 1 [×3 on the Hat Man and the Dark Gnome]).
- The camera **light** (main action, 10% battery): stuns the head for one turn on light-shy horrors (they skip their intent if it needs eyes), 1 damage to the Hat Man.
- **SHOVE** (DOWN only, CLOSE/GRAPPLED): pushes the horror one band away.

### B.6 Horror body parts (`entities.json` → `combat.parts`)
| Entity | head | torso | arm_left | arm_right | legs | Notes |
|---|---|---|---|---|---|---|
| Dark Gnome (was the Black-Eyed Kid until 10 Nov 2026) | 3 | 6 | 2 | 2 | 3 | light-shy, salt ×3 |
| Hat Man | 4 | 10 | 3 | 3 | 4 | parts **targetable only in REC**; advances only on turns you are not filming; in a lit room every part has −1 HP max and he can't stand there (he retreats to the dark: FAR) |

Part at half HP or less → its `wound` overlay is drawn over it. Part destroyed → the layer is hidden, its `stump` is shown and its `severed` image is drawn on the ground behind the body (`parts.json`). Horrors leak black goo, never red blood (red is for humans). And:
- **head**: its attacks hit only 50% (it can't see you); it can't use intents that need eyes (STARE)
- **arm** (each): removes the attacks that use it; both arms gone → it can't GRAB or STRIKE
- **legs**: it can't ADVANCE or follow; the portrait drops by `dropWhenGone`
- **torso**: it dies (or is **broken**, see finishers)

### B.7 Horror intents (data per entity, shown in advance)
| Intent | Effect |
|---|---|
| APPROACH | one band closer |
| STRIKE (needs an arm) | at CLOSE: 2 damage to one of your parts (random by size) |
| GRAB (needs both arms) | at CLOSE: GRAPPLED; at GRAPPLED: tries to take the camera (you lose the cassette unless you SHOVE or BACK OFF next turn) |
| STARE (needs the head) | Nerve −1 (−2 if you are filming it) |
| ASK (the Dark Gnome) | "CAN I COME IN?" Nerve −1 unless you TALK/LIE this turn (kept from the standoff) |
| VANISH (the Hat Man) | if you are not filming: he reappears one band closer next turn |

Dark Gnome deck (cycle): ASK, APPROACH, STARE, GRAB, STRIKE. Hat Man deck: STARE, APPROACH, VANISH, GRAB, STRIKE.

### B.8 The player's body
Parts: head, torso, left arm, right arm, legs (HP 3/8/3/3/4).
- Any wound: **bleeding** 1 HP/turn on that part until a bandage (main action).
- Arm at 0: **broken**: one-handed only, hit −15%, the camera shakes (footage value −50%).
- Legs at 0: **lamed**: moving a band takes both actions; FLEE impossible.
- Torso at 0 or head at 0: you collapse: the fight ends as `lost` (lose the cassette in the camera, wake in the van at dawn's edge: the run's nerve-zero rule).
- **Nerve as sanity**: Nerve ≤ 3: hit −10%, and one false intent may be shown (marked `?` in the log after the turn). Nerve 0: you collapse.
- Painkillers: ignore a broken arm or lamed legs for 3 turns.

### B.9 Footage
Each filmed turn is a tape sample; its value: NEAR ×1.0, FAR ×0.5, CLOSE ×0.7, GRAPPLED ×0.3; a part destroyed on camera ×2 for that turn (a "highlight", marked on the clip's timeline for the edit bay); broken arm ×0.5. Exposure → Static as the tape rules already do.

### B.10 VHS specials (the reel meter)
A filmed hit adds 1 to the reel meter (max 4).
| Special | Cost | Effect |
|---|---|---|
| REWIND | 4 | undo the horror's last resolved intent (once per fight) |
| PAUSE | 3 | the horror skips its next intent |
| FAST-FWD | 2 | take one more main action this turn |
| TRACKING | 1 | the horror loses sight of you: its next attack misses |

### B.11 Encounters in night A
| Where | Horror | Start band | Trigger |
|---|---|---|---|
| front door | Dark Gnome | NEAR | the knock → open the door (replaces the standoff) |
| van | Dark Gnome | CLOSE | the van visit (if the gnome is not gone) |
| tunnel end | Hat Man | FAR | walking into the black end |
| any dark room | Hat Man | NEAR | VANISH ends next to you when Static ≥ 60 (DRAFT; off in the slice if it's too much) |

---

### B.12 A person inside the horror (`combat.host`, 11 Nov 2026)

The Hitchhiker is Della, possessed by Bathin. Her parts are normal targets. Destroying any part (not the torso, which ends the fight) makes the horror ENRAGED: Della is lost, CAPTURE is refused, and its strikes deal `host.enrage.strike` times the normal damage (1.5). Worn down to BROKEN with every part left, CAPTURE frees her: the rider `host.rider` joins the party for the run (`state.recruited`), the horror is gone for the run, and its cursed tape is Bathin. FINISH or EXORCISE and she is gone (the rider is marked left). Selling her tape makes her leave. A destroyed part is not cut off: Bathin takes it (the part turns to shadow), no severed pieces. On the road the Hitchhiker stays a standoff; if it ends with her reaching you (`got-want` or `inside`), the fight opens in the van.

## C. Finishers (spec 4d)

A horror is **broken** when its torso is at ≤ 2 HP or both legs and both arms are gone. The fight pauses and offers:

| Finisher | Needs | Result |
|---|---|---|
| EXORCISE | salt **or** fire (flare/lighter) in hand or on the belt | gone for the run; Static −10; no more footage of it |
| CAPTURE | a blank cassette in the camera; stay in REC for **3 turns** while it struggles (it still acts, at half damage) | the cassette becomes `cursed-tape-<entity>` (1.5 kg); it leaks Static +2 every night it's in the van or your bag |
| FINISH | nothing | it dies normally; footage stays |

**Cursed tape uses** (changed 10 Nov 2026 by the human: no summoning; possession instead):
- **POSSESS** (main action, `O`; any fight, with a cursed tape carried): the spirit takes you over for **2-5 turns** (rolled and shown: `POSSESSED 3`). Your action row becomes its powers (keys 6-8) plus what a body can still do.

| Spirit | Power | Effect |
|---|---|---|
| The Dark Gnome | CAN I COME IN? | the enemy must answer: it skips its next intent |
| | BLACK EYES | you stare back: its next attack misses |
| | LITTLE HANDS | pull it one band closer; it can't move next turn |
| The Hat Man | UNSEEN | with the camera down its attacks (and stares) can't find you this turn |
| | FLICKER | jump 2 bands in one action (with BACK OFF: away) |
| | HAT'S SHADOW | 3 damage to any part, no aim needed, hits in the dark (even the Hat Man) |

- **Trade-offs:** every possessed turn Nerve -1 and Static +3; the camera sees only static (no footage, no reel, no aiming; the Hat Man moves); its weakness becomes yours (Dark Gnome: your light and flares burn you; Hat Man: a lit room burns you each turn); when it leaves you lose your next turn; each use of the same tape adds 1 to the minimum roll and to the Static cost (the third use rolls 4-5).
- **Sell** to The National Eye (price DRAFT $400, M in the van stash). **Burn** (B in the van stash) = exorcise. A cursed tape leaks Static +2 every night it is carried or in the van.
