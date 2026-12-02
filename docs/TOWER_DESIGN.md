# NIGHT STRINGER: The Tower (redesign, 11 Nov 2026)

> Halloween night, 1996. A 10-57 on the scanner: the night guard at the Sorrel-Kane Laboratories tower stopped answering, and the lights are going out one floor at a time. You go in with the camcorder. The doors lock behind you.
>
> **The tape always tells the truth.**

Asked for by the human on 11 Nov 2026 (in this order): *"redo this game setting: you respond to a call at a company tower, explore the tower and fight various enemies; your base is a big lab room on the first floor; fight enemies and gain companions like the hitchhiker; come up with 4 to 5 more enemies"*; *"make Hartman the manager on the 5th floor, indicate there are more floors above and you are still trapped in the tower"*; *"you can record and sell tape there: a vendor on the first-floor lobby, an entity from another dimension"*; *"make each floor unique, some floors like you enter another dimension, a twisted horror tower; each set of 5 floors has a theme; bodies on the floor, blood"*; *"only make Della the companion, the others you have to fight and kill"*; *"you can take the elevator to floors you cleared before, up to the uncleared floor"*. Choices made with the human: the tower **replaces** every old place (farmhouse, maze, forest, Highway 9, the motel); a run goes **floor by floor, back to the lab** between floors; the driving rework is **dropped**; the house becomes the lab.

Status: approved by the human on 11 Nov 2026 ("build this tower structure, the fight, and film it"). Numbers are DRAFT.

**Built (first pass, 11 Nov 2026):** a new game starts in the tower's lobby (no dusk, no drive). Floors 1-5 and the elevator car are rooms with their own pictures, **at real scale** (the human: "check the proportion of everything, make sure it is realistic"): the player is 118 px = 1.75 m, so 67 px a metre; a storey is 2.8 m (188 px) and every screen is the storey you are on, lit by what still works (floor at y 470); above and below it is black, the slabs' edges only (the human, 12 Nov 2026: "you as the player can't see it"); the lobby is double height (5 m); doors 2.1 m, desks 0.75 m, the reception counter 1.1 m, lockers 1.8 m, server racks 2 m, the elevator car 2 m x 2.4 m in its shaft; the horrors are sized to match (the Night Guard 1.85 m, the Temp 1.67 m, the Dial Tone 2.4 m, Hartman 2.2 m; `parts.json` `size` keeps the same heights in a fight, where the room's back wall is drawn at twice the walking scale over a floor in perspective). Placed horrors walk their floor (`placements[].patrol`: a span and a speed), notice you, stalk you, and step into your reach, which opens the fight (`placements[].fight`); some move only while the lights are out (Hartman); each room has one scripted scare (`towerView.scares`: a knock on the glass, the lights going right out). Beaten, they are gone; the elevator panel (`game.json` `towerView`) lights every cleared floor and the next one, the 45 buttons above 5 stay dark; dying lights flicker per room (never with reduce flashing); the rooms are dark with blood. Not yet: the lab as a base (the lab door opens the shelf, §5a; Tab still goes to the old van: rest, the stash, end the night), the Vendor in the lobby (his hand is on the shelf), the night reset, the horrors' own rules (the Dial Tone and the battery), the ending after Hartman, the old places removed.

**Second pass (12 Nov 2026, the human's notes):**
- **No pop-out before a fight.** Walk into a horror's reach and the fight screen opens at once. The horrors still walk their floors (`placements[].patrol`), notice you and come for you; Hartman moves only in the dark.
- **The Salesmen are gone** (no executives, no salesmen to fight). 4F keeps its sales floor as a place (the leader board, the phones off the hook); its horror is the Dial Tone.
- **The Temp has legs and sits on a desk** (3F, the third desk, one foot swinging). Walk up to her and she gets down: the fight opens. No patrol.
- **The Hitchhiker is the Passenger** in the tower (she rides the elevator: "Which floor?"). Same entity id; the fight background is the whole car seen from its doors, so the car reads small around her.
- **Searching** works in the tower: the reception desk (a kitchen knife, a blank cassette), the guards' lockers on 2F (a crowbar), a filing cabinet on 3F, a briefcase on the 4F sales floor (`interactables[].search`, `items.json` loot tables). The knife is one-handed, so the other hand keeps filming and aiming.
- **Della fights with you** once freed (riders `skill.fight`; the human, 12 Nov 2026: "it's turn based, so we just need portraits to tell whose turn it is; it must work with the distance mechanics"). She is not seen walking the tower; in a fight a **turn strip** of portraits sits right of the cards: **YOU** (the camcorder's eye: you are behind the camera) → **DELLA** (her portrait, her three nerve pips under it) → **IT** (its head). The one acting is framed and lit. A round: you pick your move and action, Enter; the cards become hers, Enter; the round plays back beat by beat (you, her, it). Her cards follow the range track (her marker sits at your end of it, and on its cell while she holds it): **LURE** (FAR, NEAR; 1 nerve): it comes a band closer and spends its move on her. **HOLD IT** (CLOSE, GRAPPLED; 2): its move fails and your next swing can't miss; if it had you, she drags it off (CLOSE). **PULL BACK** (CLOSE, GRAPPLED; 1): you back a band; out of its grip with no roll, and its GRAB that round closes on nothing. **WAIT** (free). Three nerve a fight. **She reads its lies:** at low Nerve the viewfinder may show a false next move; with her there it shows the true one, and she says so. Not in the fight with the horror she was inside (the strip is YOU → IT).
- **The tape is the decision** (§5a). One sentence: *"Every horror you film becomes either rent or a power, never both."*
- **The title** is the tower's lobby in the dark behind the viewfinder; the dispatcher's call types itself out (10-57, Sorrel-Kane, the guard stopped answering, fifty floors, the elevator still runs, what you film you can sell or play back, nobody who went up has come down). Now and then the lights die and one line says *THE MANAGER IS EXPECTING YOU.*

## 1. What stays, what goes

| Stays (the engine is built) | Goes |
|---|---|
| The camcorder: live view vs the tape, REC, battery, the viewfinder | The van, Dusk on the dashboard, the drive, road events, gas, parking spots |
| Rooms in cross-section, walking, stairs, doors, keys, searching, the camera bag, loot | The farmhouse, the corn maze, Pine Hollow, Highway 9, the motel |
| The turn-based fight with body parts, REC/camera-down, the reel, goo on the lens | The two TV buyers (KLSM, The National Eye) |
| Capturing a horror on a cursed tape, exorcising, possession | Rent (nobody collects rent from a man locked in a tower) |
| Freeing a person from a horror: a companion (**Della only**) | Ride-alongs picked at dusk |
| Static: the more horror you sell, the more the tower sees you | |
| Saving on tapes (now at the lab's tape shelf) | |
| The house's code for buying rooms and upgrades (becomes the lab) | |

## 2. The run

```
ARRIVE (the doors lock)  →  THE LAB (1F)  →  ELEVATOR  →  A FLOOR (explore, film, fight, search)  →  back to THE LAB
                                ↑                                                                        │
                                └──── rest, sell to the Vendor, buy, upgrade the lab, watch tapes ───────┘
                                                         5F: Hartman  →  the panel lights up above 5: still trapped
```

- **Time.** The night runs 11:00 p.m. → 6:00 a.m. as now. Every floor trip costs time; the lab is where you rest. At 6:00 the tower **resets**: you wake on a cot in the lab, the floors you have not cleared are restocked with their horrors, the bodies are back where they were. A cleared floor stays cleared. (Replaces "3 nights": you get as many nights as you need, but each night costs Static, see §6.)
- **Going up (the elevator).** The elevator takes you to any floor you have cleared, and up to the first floor you have not cleared yet, never past it (the human, 11 Nov 2026). Clear 2F and the panel lets you pick 1F, 2F or 3F; 4F and 5F stay dark until 3F is cleared. A floor is cleared when its horrors are dead, captured or (Della) freed. The stairwell doors are chained, so the elevator is the only way up.
- **Coming back.** The elevator (or the stairs) back to 1F, any time you stand at it. Nerve 0 on a floor: you drop the camera and run for the lab, as before.
- **Trapped.** The front doors are chained from the outside. Every exit is a way back into the tower (the fire exit on 2F opens onto 1F's lobby).

## 3. The tower: blocks of five floors

Every five floors share a theme, and the fifth floor of each block holds its master. Only **floors 1–5 are built** in this slice; the elevator panel shows all fifty buttons, the ones above 5 dark, and through the elevator's door gap between floors you glimpse what is up there.

| Floors | Block | Theme | Built |
|---|---|---|---|
| 1–5 | **Night Shift** | The company after hours: lobby, security, cubicles, the machine room and the sales floor, the manager's office. Real at the bottom, twisting as you climb | **yes** |
| 6–10 | **The Ward** | Sorrel-Kane's clinical trials: a hospital floor that breathes | teased |
| 11–15 | **High Water** | The flooded floors: knee-deep black water, desks floating, the drowned day shift | teased |
| 16–20 | **The Nursery of Clocks** | Every clock the company ever stopped | teased |
| ... 50 | **?** | The penthouse | teased |

### 1F · Lobby and the Lab (your base)

- **The parking lot** (outside; the human, 12 Nov 2026): a new game starts here, beside your van under the lot's one sodium lamp. The scanner on the dash still repeats the call that brought you (*10-57, night guard not answering*). Walk across the lot to the tower's lit glass doors; E goes in. The lot is its own room (`lot` in areas.json), so a drive, or other places to go, can hook on to the van later.
- **The lobby** (real): marble, a reception desk, the elevator bank, the front doors (their chain cut: you came in this way, and E there takes you back out to the lot) with a smear of blood down the glass where someone tried to get out. The receptionist is slumped over the desk (the first body). **The Dark Gnome** sits on the desk among the pens: *"Let me in. It's cold out in the garden."* The tutorial fight.
- **The Vendor** (lobby, by the dead newsstand): an entity from another dimension, too tall for his suit, his face never quite in focus on tape. He buys your tapes (§5) and sells supplies. He is never hostile and never explains himself.
- **The Lab** (your base, behind a door marked R&D 1): one long room, most of it dark and taped off at the start. You buy it open bay by bay (§4).

### 2F · Security and the Mailroom (real)

The security office with its wall of monitors, the mailroom's sorting cages, a break room with a microwave still running. Two of the night crew dead in the mailroom cages; blood on the badge reader.
- **The Night Guard (new).** Ray Ortega, the guard who stopped answering, possessed. He walks his rounds with a flashlight that blinds (the light is his attack: Nerve and aim). *Want:* *"Show me your badge."* Weak to darkness (a dead room). There is no saving him: you fight him and kill him (or capture what wears him on a cursed tape). His keycard opens the guards' lockers on 2F (flares, a baton, batteries).

### 3F · The Floor That Isn't (another dimension)

You step out of the elevator into cubicles that go on further than the building is wide. The fluorescent tubes hum one note. Every desk calendar reads October 1979. Live it is an office; on tape the carpet is wet and the partitions are skin-coloured, and the rows loop (the maze's live/tape rule, moved here). Bodies at the desks, still typing.
- **The Temp (new).** Linda, who came in for one week in 1979 and never left. She files people: a drawer opens and something goes in. *Want:* *"Sign here."* No saving her either: you fight her and kill her. Her drawer key opens the records room (the company's files on the tower, and what she kept in the drawers). She is slumped face down at her own desk (the desk drawn in the floor's colours, her sprite brings it); come near and she lifts her head, pushes the chair back and stands, then the fight opens (`fight.on: wake`).
### 4F · The Machine Room and the Sales Floor (real, then not)

The machine room (racks, cold air, the hum) on the left, the sales floor on the right: rows of desk phones under a leader board with HARTMAN at the top of every column. Live the phones are silent; on tape every receiver is off the hook. A technician hangs in the cable tray.
- **The Dial Tone (new).** Something that lives in the phone lines and comes out of the monitors: a long arm of cables and a face made of the static between channels. In the room it is only a television on a cart, its screen all static; E LOOK AT THE SCREEN starts the fight (`fight.on: interact`). It hurts the camera (battery, the picture) more than you. Cut the floor's power at the breaker and it is half itself.

### 5F · The Manager's Office (another dimension): Hartman

The suite is upside down: the carpet on the ceiling, the chandelier standing up from the floor, the windows showing the tower's own lobby. Portraits of every manager since 1931, all the same man.
- **Hartman - The Hat Man** (his name in the game). He sits in a high-backed chair in his dark office at the end of the hallway (the far left of 5F), only his red eyes lit. E TALK TO HARTMAN: he rises out of the chair, then the fight. The manager: Tall, a black wide-brimmed hat, a long coat over a three-piece suit, a nameplate that reads *R. HARTMAN, MANAGER*. His rules are the Hat Man's: **he moves only when he is not being filmed**, he is always one room closer on tape, he cannot stand in a lit room. The block's boss fight (the Hat Man's fight, in his office).
- **After Hartman.** He sits down at his desk, takes off his hat, and the elevator chimes. The panel lights **6**. The doors open on a hospital corridor (The Ward) and close again. *THE NIGHT SHIFT IS OVER. YOU ARE STILL IN THE BUILDING.* The run's ending; the tape is the proof. (More floors: future content.)

### The elevator: Della

**Della, the Passenger** (the Hitchhiker on the road), rides the elevator. She is already in it when the doors open on some trips, facing the corner. *Want:* *"Which floor?"* Bathin, the duke who carries travellers from place to place, carries her between floors now. Fought in the elevator car (the fight's background is the car, the floor numbers ticking). **Freed: Della joins you, the only companion**: in every fight she takes her turn after yours (LURE, HOLD IT, PULL BACK; three nerve a fight) and tells you when the viewfinder lies; she knows what a horror wants before you ask. Kill her instead and she is gone. Sell or play Bathin's tape and she leaves you.

## 4. The lab (1F base, expanded with money)

The house's rooms become the lab's **bays** (the same kit: rooms bought with cash, upgrades bought for owned bays, effects at the start of each night; kept across runs). DRAFT:

| Bay | Price | What it holds | Upgrades (effect at every night's start) |
|---|---|---|---|
| Bench (yours from the start) | 0 | Your cot, the tape shelf (save), the supply cabinet | Coffee maker: a coffee · First-aid kit: a bandage |
| Edit bay | 250 | Two VCRs and a monitor: watch your tapes (the edit bay of the old GDD) | Tape library: a blank cassette |
| Workshop | 400 | The workbench: camera and gear upgrades (the old van upgrades: battery belt, tape rack, tripod, IR lens...) | Charger rack: every pack full · Pegboard: upgrades 25% off |
| Bunks | 300 | Where Della stays once freed (else she sits in the elevator car between your trips) | Lamp and radio: -3 Static a night |
| Specimen cold room | 500 | The Vendor's best price for a captured horror's tape; jars of things you can't name | Salt drums: 2 salt a night |

## 5. The Vendor (selling tapes)

The two TV buyers are gone. The Vendor buys:
- **Footage** (clips from the camcorder, priced as now by minutes, entity, quality, the fight's footage value), and pays more for what the tape shows that the eye didn't.
- **Cursed tapes** (a captured horror): the big money. Selling one adds Static (as now).
- He sells: batteries, cassettes, coffee, salt, flares, bandages, painkillers, a crowbar, keycards he should not have.
- Every sale adds a little Static (the old tabloid rule: the more you sell, the more the tower sees you). Static thresholds haunt the lab (the old van haunting: the date stamp reads 1979, a body in the lab that wasn't there).

## 5a. Rent or a power (the shelf)

The lab door in the lobby opens **the shelf**: one slot per horror of the tower, in the order you meet them. A horror you captured stands in its slot as its cursed tape. Pick one and it comes off the shelf into the middle of the screen, between two ways out:
- **Left, the Vendor's hand** (A, sell): the money (rent, the lab, supplies). The slot stays empty; the horror's floor **goes quiet** (its dying lights steady, its scares stop). Its rule is gone for good.
- **Right, your camcorder, its door open** (D, play): the tape goes in and is used up. The horror's **eyes open on your OSD** (in its colour, blinking, its rule's name under them) and **its rule is yours on the next floor** (`combat.tapeRule`, the next fight): Hartman's *he moves only when unfilmed* (with the camera down nothing finds you), Ray's *nearer when the lights come back* (the fight opens at CLOSE, its first move is lost), Linda's *everyone gets filed* (its first two moves go in a drawer), the Dial Tone's *the line is always open* (the light costs no battery), the gnome's *it was always closer* (the fight opens at CLOSE), Bathin's *which floor?* (its first move is lost; Della leaves you).
Either way the tape is gone: **never both.** The kit: `sellTape` (now also in the tower) records `tapesSold`; `playTape` takes the tape and sets `borrowed` (spent when its fights end), records `tapesPlayed`.

## 6. Static and the ending

- Static rises with every sale to the Vendor, every night that passes (+2 at each reset), every cursed tape you keep.
- At 100 Static the tower keeps you: *THE TOWER HIRED YOU* (the bad ending).
- Beat Hartman: the panel lights 6 (the slice's ending, "still in the building").

## 7. Gore

Bodies on every floor, real red blood on the people (the night crew, the receptionist, the technician), black goo on the horrors (the rule the combat art already follows). No children, ever (the Dark Gnome replaced the kid for that reason).

## 8. Art to make

| Piece | How |
|---|---|
| 1F lobby + lab cross-section, the lab's locked and full layers | Script (the house drawing's method) |
| 2F, 3F (live + tape), 4F, 5F (upside down) cross-sections, bodies and blood | Script |
| The elevator car (and the fight background in it) | Script |
| The Night Guard, the Temp, the Dial Tone, the Vendor, Hartman: sprites and fight portraits split into parts | PixelLab for each character's base picture (one generation each), split into parts and animated by script (as the hitchhiker) |

## 9. Build order (each a spec, tested and synced, never committed)

1. **tower-core:** the tower replaces the areas: floors as areas, the elevator and stairs between them, arrival and the locked doors, the night reset; the old places and the van/drive/dusk flow removed; the lab as the base (the house code); the Vendor's buy/sell.
2. **floors-1-2:** the lobby, the lab art, 2F; the Dark Gnome on the desk, the Night Guard (fight to the death, his keycard).
3. **floors-3-4:** the Floor That Isn't (live/tape loop), the Temp; the machine room and the sales floor, the Dial Tone.
4. **floor-5:** the upside-down suite, Hartman, the ending and the panel above 5.
5. **polish:** sounds, the trailer, docs, the README's disclosure rows.
