# NIGHT STRINGER: Game Design Document

> Halloween week, 1996. You're a freelance night stringer working Las Sombras County out of a beat-up 1979 cargo van with a VHS camcorder. You sell footage of the worst thing that happened tonight to the local 6 a.m. news, or to a national tabloid show that pays four times as much. Something out there has started showing up on your tapes.
>
> **The tape always tells the truth.**

| | |
|---|---|
| Genre | Found-footage horror, side-view exploration with turn-based standoffs |
| Platform | Browser (play from a link) + Windows/macOS/Linux desktop app (Electron installer or portable exe). Phaser 4 + TypeScript + Vite. Runs on a 4 GB laptop with integrated graphics. |
| Length | 3 nights, 45–75 minutes per run, built for replays (endings, upgrades, order of areas) |
| Art | 1280×720 native pixel art, 16-colour palette, 1-px line work (see `ART_BIBLE.md`) |
| Kiroween track | Costume Contest (spooky interface), with an open-source kit for other horror games |
| License | Code MIT · art and audio CC BY 4.0 |

---

## 1. The pitch in one paragraph

You never fight. **The camera is your only weapon, the tape is your ammunition, and the van is the body you leave behind.** Everything that matters exists twice: once *live*, the way it looks to you, and once *on tape*, the way it really is. A hallway has four doors live and five on tape. The corn maze path loops forever live and points home when played backwards. The pale things in the forest are invisible to your eyes and only walk inside the viewfinder. You film, you return to the van, you watch, you go back in knowing more, and every minute you shoot is something you can sell. The more horror you sell, the more the horror sees you.

## 2. Pillars

1. **Two realities.** Live view lies. Tape tells the truth. Every puzzle is solved by comparing them.
2. **Tape is money and danger.** A minute of tape is evidence, footage and exposure at the same time. Selling the best shots makes the game harder.
3. **You never fight.** Main horrors are *shots* (real-time viewfinder). Lesser horrors are *standoffs* (turn-based, you make them leave). No weapons, no HP bar on the monster.
4. **The van is home.** The only safe room, the only place you can see the truth (the edit bay), your light source, your battery charger, and the thing that gets haunted last.

## 3. Run structure

```
DUSK (van)  →  DRIVE (Hwy 9)  →  PARK  →  AREA (explore ⇄ van)  →  CONFRONTATION  →  SELL BY 6:00  →  DAWN
   ↑                                                                                                   │
   └───────────────────────────────────────────── next night ─────────────────────────────────────────┘
```

- **3 nights, 3 areas.** On each dusk the scanner offers the calls you haven't answered; you pick the order. A call is answered at the dawn after its night and leaves the scanner. Difficulty scales with the night number, not the area, so order is strategy: `game.json` `nightScaling` (DRAFT 1 / 1.25 / 1.5) multiplies a fought horror's part HP and its STRIKE damage, and a standoff's Hold (rounded, at least 1).
- **Slice:** only the farmhouse has rooms. The maze and the mission can be taken, but the call goes nowhere (a quiet night back at the van) until their areas are built.
- **Clock:** every night runs 11:00 p.m. → 6:00 a.m. in game time. 1 real second ≈ 4 game seconds while exploring; standoffs and edit-bay work also cost time.
- **Rent:** $1,400 due at dawn of Night 3. It's the reason you keep selling, and the reason the tabloid's money is tempting.

### Dusk (the van, parked at the motel)
Buy fuel, tapes, batteries and items; install one upgrade; choose one ride-along; pick tonight's call.

**Built (spec `van-hq`):** the Dusk screen is the van's dashboard (`bg_van_dash`). Masking-tape tabs on the dash top (CALLS, PARKING, SHOP, VAN WORKS, GEAR, DRIVE; ←/→ or a click), the picked tab's list taped to the windshield (↑/↓, Enter, or click a strip twice), the night, cash, gas and rent on strips above the gauges, and the picked call's code on the scanner LCD. The scanner hears every open call; calls this build can't play are dimmed (NO UNIT CAN GO). PARKING shows each spot's walk and who comes to the van there. GEAR (G) opens the camera bag beside the van stash: **the stash is open at dusk too** (the van is parked at the motel). D drives. Ride-alongs are not wired yet.

### Drive (Highway 9)
Side-view drive, 2–3 minutes (10–15 game minutes and 8–12 miles per call, `areas.json` `drive`; the drive home at dawn is free and shown as a short drive back to the motel before the dawn card). Every drive out starts at the closed gas station on Hwy 9: the pump works at night (G adds a gallon at the shop's fuel price, Enter pays and drives on; a stop with gas bought takes 5 game minutes, `van.gasStation`, DRAFT). One **road event** (`areas.json` `highway-9.eventsPerDrive`, DRAFT 1, was 2) (cards with real odds, or a standoff). Gas drains. Mothman may be on a pole ahead, which means a crash happens on this road tonight.

### Park
Every area has three parking spots. **Your exit is wherever the van is.**

**Built (spec `highway`):** the drive is a short side-view run across `bg_highway` (`driveView.seconds`, DRAFT 6 s). The dash strip counts the clock, gas and miles toward the kit's cost of the drive, which is charged on arrival. A quarter of the way the van stops for the event card: its art, its text, every option with its real odds (or what it needs), keys 1–4 or a click; then the roll and what it did, and Enter drives on. When the omen is the Mothman he perches on the middle pole. Arriving parks the van at the spot picked at dusk and opens the area. After dawn, Enter starts the next night at Dusk with the same run (spec `night-loop`); after the last night it shows the ending.

| Spot | Walk | Van exposure | Spotlight reaches |
|---|---|---|---|
| Near | 10 s | Lesser horrors visit the van (van standoff) | Deep into the area |
| Middle | 30 s | Rare visits | The first screen |
| Far | 60 s | Safe | Nothing |

The walk between the van and the area is area time: you are in the area from the moment you leave the van, and the walk's seconds (`areas.json` `parking[].walkSeconds`) run on the night clock there, both ways.

### Area (explore ⇄ van)
Side-view, screen-by-screen exploration (rooms, maze rows, forest clearings). You walk, open, pick up, and **record**. Lesser horrors trigger standoffs. Clues exist only on tape. You go back to the van to review in the edit bay and come back with the answer. Each trip costs battery, tape and clock.

The farmhouse is one cutaway screen (`bg_farm`: bathroom, hall and bedroom upstairs; kitchen and living room; the cellar) plus the attic (`bg_attic`): you walk through the doorways between rooms on a floor, take the stairs between the living room and the upstairs hall, the cellar stairs from the living room (where the art draws them), and the hall ladder to the attic. A hole in the cellar wall leads into the **tunnel** (`bg_tunnel`, its own screen: E at the hole, GO IN / GO BACK), dug out behind the house and ending in black. The porch's yard edge is the way to the van (Tab). Rooms, floors and exits are in `areas.json` `rooms`.

### Confrontation
When the area's puzzle chain is complete, the main horror can be shot. The real-time **viewfinder shot** decides which of three endings the area gets:

| Ending | How | Reward | Cost |
|---|---|---|---|
| **Film it** | Hold the shot until it reaches the lens | The area's money clip ($300 / $700 flat, `economy.json`) | Static +25 when the clip is sold (×2 to the Eye), the entity is stronger in later nights |
| **Banish** | Perform the area's banish action during the shot (needs the full puzzle chain) | Rare clip (sells for less, unlocks an ending), Static −20 | Lower money |
| **Escape** | Cut and run to the van | Whatever you shot before | Static +5, the area is lost |

### Sell by 6:00 (two buyers)
Selling is a phone call, and **phones need signal** (see §4a). Call from the van (with the roof antenna), or drive to the highway, which costs 20 game minutes and 10 miles of gas for the round trip (`game.json` `signal.highwayDetour`). Signal spots in an area show bars but you don't sell from them yet.

| Buyer | Buys | Pays | Static | Deadline |
|---|---|---|---|---|
| **KLSM News at 6** (local) | Everything | $25/min ordinary, $60/min entity kept, $300 main clip | ×1 | 6:00 a.m. |
| **The National Eye** (national tabloid TV) | Only clips with an entity in them | $150/min entity kept, $700 main clip | **×2**, and that entity is one step stronger in every remaining night ("it's on national TV") | 9:00 a.m. |

A fight's clip carries the fight's footage value (the sum of its filmed turns' band values) and sells for ×(1 + footage × `combat.footage.priceBonusPerPoint`, DRAFT 0.25). KLSM's prices drop 25% for each full hour after 4 a.m. (×0.75 from 5:00; `economy.json` `priceDrops`, `game.json` `clock.priceDropPerHour`). At 6:00 the night ends wherever you are and you're back at the van: KLSM stops buying, The National Eye still buys until 9:00, then it's Dawn. A sale call takes 5 game minutes, and so does a trim or a burn in the edit bay (`economy.json` `actionMinutes`). In the edit bay you can also **trim** an entity out of a clip (KLSM only, sells for less, no Static) or **burn** a clip (no money, Static down). Unsold footage is worthless at Dawn.

**Slice placeholder (spec `slice-check`, until the edit bay):** Enter in the van ends the night (as does 06:00). The **tape index** (a VCR menu) lists every clip with its minutes, kind and who is on it, and each buyer's offer at the current clock (the price and the Static it adds, or why they won't buy). The signal bars read `NO SVC` in red at the van without the antenna; H drives to Hwy 9, ↑/↓ and ←/→ (or 1/2, or a click) pick a clip and a buyer, Enter calls, D goes to dawn. Layout and labels: `game.json` `saleView`.

### Dawn
Cash, Static, ride-along reactions, and the motel TV: KLSM's morning headline or The National Eye's promo, built from what you sold (*"THE HAT MAN OF LAS SOMBRAS. TONIGHT AT 11"*).

**Slice placeholder:** the motel TV shows the night's report (each sale, the clips lost at dawn, cash, Static, rent on night 3). A KLSM sale adds the 6 a.m. news lower-third; a National Eye sale adds their fax by the phone (`saleView.dawnShows`). Enter starts the next night at Dusk with the same run; after the last night it shows the ending on the TV, and Enter then rewinds the tape to a new run.

## 3a. Saving (local only)

Saves stay on the player's computer: files in the app's user-data folder on desktop, `localStorage` in the browser. No cloud, no accounts.

- **Four tapes on a shelf:** AUTO and TAPE 1–3. The load screen is a tape shelf (`bg_tape_shelf.png`); the selected tape plays its thumbnail on the shelf TV.
- **Autosave** at the start of every Dusk.
- **Tapes are recorded and played at home only** (the human, 11 Nov 2026; spec `save-load`): at the motel, on the Dusk screen, at the tape shelf (TAPES, or T): R labels the master tape (records the run on TAPE 1–3; R again to record over a tape), Enter loads a tape. Loading always returns to that night's Dusk. Anywhere else the pause frame says TAPES: HOME ONLY.
- **Load** from the title screen (Continue: the newest unfinished tape; Load Tape: the shelf) or the shelf at Dusk. The pause menu has no save or load (Resume, Options, Quit to title).
- **No rerolls:** road events and entity rolls are seeded, so reloading replays the same night.
- **Damaged tapes:** a corrupted save shows as DAMAGED TAPE and offers the older recording (the backup).
- **Export / import** a tape as a `.deadair` file to move it between computers by hand.
- Settings (volume, subtitles, reduce flashing, fullscreen) are saved separately and instantly.

Spec: `.kiro/specs/save-load/`.

## 4. Meters

| Meter | Scope | Goes down when | Goes up when | At the limit |
|---|---|---|---|---|
| **Nerve** (0–10) | Per night | Standoff hits, scares, looking at things on tape | Coffee, Wait action, nurse, safe in the van | You drop the camera and run to the van; current tape is lost |
| **Battery** (0–100%) | Per pack | Recording, camera light, van spotlight | Charging in the van (engine idling) | Dark: can't record or light |
| **Tape** (minutes) | Per VHS-C cassette (30 min SP) | Recording | New cassette | Can't record |
| **Gas** (gallons, 15-gallon tank) | Whole run | Driving, idling | Buying at dusk | Stranded: night ends at your spot |
| **Static** (0–100%) | Whole run | Burning entity clips, Banish endings | An entity looks at the lens on tape (exposure), selling entity clips, fleeing | 100% = the run ends (see Endings) |

Exposure: footage with an entity kept in it carries 1 exposure per minute; each exposure adds 2 Static when the clip is sold, times the buyer's multiplier (`game.json` `meters.static`). Escape adds 5 Static, a Banish takes away 20 unless the entity says otherwise (`game.json` `confrontation`).
| **Conscience** (★0–5) | Whole run | Filming the injured, selling the dying, lying to police | Helping, calling it in, trimming the dead | Ride-alongs leave below their threshold |
| **Cash** | Whole run | Shopping | Selling | Rent at dawn of Night 3 |
| **House power** (0–100) | Per area, set when you park (`areas.json` `power.start`, 100, draft) | Every lit room, every clock step (`power.drainPerLitRoomPerSecond`, 0.1 per room, draft), wherever you are | Nothing: it is what the house has left | Every light goes out and the switches stay dead for the night |

House power has no bar on screen: the lit rooms are the meter. The run log and the playtest debug panel show the number.

Costs add up: the camera light drains 0.3% per real second (`meters.battery.drainPerSecond.light`) on top of recording's 0.5%, and walking (`noise.walk`, 1) or running (`noise.run`, 3) adds Noise on top of recording's 2 per second. A second counts the light if it was on for at least half of it (`explore.cameraLight.heldFraction`, draft), like Record.

### Static thresholds (the van gets haunted)
- **30%:** tapes have a frame that wasn't shot, and the camcorder's date stamp sometimes reads **OCT.31 1979**, the year the Vances left.
- **60%:** red eyes at the van's back window in the edit bay.
- **80%:** the recorder starts on its own; the scanner calls your name.
- **100%:** you play back a tape you never shot. It shows the inside of the van. Run ends.

On the camcorder, every threshold crossed shows a short static burst over the viewfinder (`camcorder.tape.burst`, draft), and tape playback carries steady static that thickens with each threshold crossed (`camcorder.tape.static.alphaByLevel`, draft). "Reduce flashing" turns off the bursts and the tracking band; the steady static stays. The effects above are drawn by the scenes that own them: the extra frame and the eyes in the edit bay (row 7), the recorder starting itself in the van (row 8), the tape of the van at dawn (row 15).

### 4a. Signal (NO SERVICE)

It's 1996: you have a brick cellphone and a pager, and Las Sombras County is mostly a dead zone.

- **Highway 9:** 3 bars. **Areas:** no service except their signal spots (the farmhouse porch, the maze entrance and water tower, the forest trailhead and bell tower). **The van:** no service until you buy the roof antenna (2 bars).
- **Needs signal:** selling by phone, calling 911 (helping without stopping, +1 Conscience), calling June for a scanner decode.
- **Works anywhere:** the pager. Buyers page you ("EYE: $700 FOR THE HAT. 9AM"), June pages tips.
- No signal and footage to sell before 6:00? Drive to the highway. That costs time and gas.
- A failed call plays the three rising tones (`no_service_tone`).
- The camcorder OSD shows the signal top right as four bars and a label (`<n> BARS`); at 0 bars it reads `NO SVC` in the accent colour (`camcorder.osd.signal`). In an area the bars follow the signal spot under your feet.

### 4b. The date stamp

Every recorded frame carries the camcorder's date/time stamp (`OCT.31 1996 / 2:14 AM`). It's how the player knows a frame is tape, not live, and it's where Static shows first (see thresholds).

The date is the night's date (night 1 is `dateStamp.start`, OCT.31; it doesn't roll over at midnight); the time is the game clock. From Static 30 (`glitchFromStatic`), each game second of footage has a 10% chance (`dateStamp.glitchPercent`, draft) to read `glitchYear` (1979) instead. The roll uses the run's seed, so the same save shows the same glitches.

## 5. Live vs Tape (core system)

Every scene object has a `live` and a `tape` state. Recording captures the *tape* state of whatever is inside the viewfinder rectangle, with a timecode, 10 samples per game second (`game.json` `meters.tape.samplesPerSecond`), plus the sounds playing at that moment. Playback in the edit bay shows the truth.

**The viewfinder rectangle.** The camera films a 320×180 rectangle (`explore.viewfinder`, draft) that starts at the lens and points the way you face, cut at the walls of the room you stand in: you can't film through a wall. While recording, your facing stays put: walk the other way and you walk backwards, still filming what's behind you (`player-walk-record-back`); Q turns you round. The camera light (F) is a hard-edged cone from the lens (`explore.cameraLight`, draft), cut at the same walls.

**Holding Record.** Time runs in steps of one real second (4 game seconds, `clock.gameSecondsPerRealSecond`). A step records if Record was held for at least half of it (`camcorder.recordHeldFraction`, draft) and is charged like any recording (battery, noise, tape). Consecutive recording steps make one clip; releasing Record, any other action, or a phase change closes it. REC lights the moment Record goes down; a tap shorter than half a step turns it off again and records nothing.

| Object type | Live | On tape |
|---|---|---|
| Entity (main/lesser) | Hidden, partial, or different count | Present, true count, always facing the lens |
| Door / path | Missing or wrong | True |
| Text (signs, maps, notes) | Blank or wrong | True |
| Audio (bells, voices) | Silent or wrong words | True words (sometimes only in reverse) |
| Light | Normal | Shows where it was *dark* (entities stand there) |

Edit-bay tools: **play, pause, frame-step, reverse, slow (½, ¼), audio-only, zoom (2×)**. Clues are tagged on the clip timeline once found; a found clue is a puzzle step.

## 6. Main horror shot (real-time viewfinder)

The screen switches to the camcorder viewfinder: black and white live view, safe-frame brackets, a reticle, the timecode.

- **Frame it:** the entity moves; keep it inside the reticle box. While framed, **Shot quality** climbs (0–100%).
- **Battery** drains faster than normal. **Nerve** shakes the frame (lower Nerve = more shake = harder to frame).
- **Cut** at any time: keep the clip at its current quality. **Run** to escape. **Banish** action appears once the area's chain is complete.
- Each main horror breaks one rule of normal filming (see §8).

## 7. Lesser horror standoff (turn-based)

You never deal damage. You're trying to make it **leave**; it's trying to get **one thing** from you.

- Each lesser horror has **Hold** (how much it wants to stay, 3–6) and **Reach** (distance, 3 → 0). Hold 0: it leaves. Reach 0: it gets what it wants.
- Each round you have **2 actions**. The horror's **intent** for this round is shown before you act (like a scanner readout).

| Action | Cost | Effect |
|---|---|---|
| **Film** | 1 tape-min | Camera-shy horrors: Hold −1. Earns footage. Exposure +1 (Static). |
| **Light** | 10% battery | Reach +1 (pushes back). No effect on the Dark Gnome. |
| **Talk** | 1 Nerve | Reveals its **Want** the first time; answering its Want correctly: Hold −2 |
| **Lie** | free, once per night per horror type | Hold −2, or backfire if it already knows (Reach −1) |
| **Item** | the item | Salt line (Reach +2), Flare (Hold −1, all in range), Cassette bait (it follows the sound), Road atlas (the Hitchhiker wants a destination) |
| **Ride-along** | their patience (3 per night) | Rosa calms (+2 Nerve), Del blocks (Reach +2), June jams with the radio (skip its intent) |
| **Wait** | — | +1 Nerve. The horror acts twice. |
| **Back off** | ends the standoff | It **follows** you: next standoff starts at Reach −1 |

| Intent | What it does |
|---|---|
| APPROACH | Reach −1 |
| ASK | If you don't answer (Talk) this round: Nerve −1 |
| STARE | Exposure +1 (Static) unless you're not filming |
| MIMIC | Uses your ride-along's voice: their patience −1 |
| WAIT | Nothing. Hold +1 |

Outcomes: **Gone**, **Following** (it'll be in the next encounter), **Inside** (it's in the van for the rest of the night: ride-alongs react, tapes show it in the back seat), **Got its Want** (specific penalty).

How the rules work (spec standoff; numbers in `standoff.json`, DRAFT ones marked there):

- **Reach is steps left.** The `reach` labels run from the farthest (YARD) to the want (DOOR); `startReach` is the label it starts on. APPROACH is one step closer; Light, salt and Del push it back. It can't be pushed past the farthest label.
- **The hand.** Every action is a card with its key (1–8). ITEM shows one carried standoff item at a time (←/→ to choose); RIDE-ALONG appears only while your rider has patience. Each card shows what it costs and what it will do to this horror now: Light on the Kid reads NO EFFECT, a second Lie tonight reads CAUGHT.
- **Rounds.** You see their move and the next one. Each card can be played once per round; the round resolves after your second card, or when you press Enter. Wait makes their move happen twice; June's jam skips it. Each round takes `roundMinutes` (1 game minute, draft) of the night.
- **Their moves.** ASK costs Nerve unless you Talked this round; STARE adds Static only if you Filmed this round; MIMIC costs your rider patience; WAIT adds Hold, never above where it started.
- **The want.** It is hidden until your first Talk, and you remember it for the rest of the run. Talking again answers it when the want names Talk (the Dark Gnome: "no, you stay outside"): Hold −2. An item that is the answer (the atlas for the Hitchhiker) works even if you never asked.
- **Exposure.** Film records one tape minute of the horror facing the lens: an entity clip whose exposure becomes Static when you sell it, like all footage. A Stare has no clip, so its exposure becomes Static at once (×2, `meters.static.exposureToStatic`).
- **No dice.** Nothing in a standoff is rolled; every card tells the truth.
- **Nerve 0** during a standoff counts as backing off (it follows you); in the area you also drop the camera and run to the van, as always at Nerve 0. If the night ends during a standoff, it just ends.
- A horror that left (Gone) or got in (Inside) doesn't come back tonight. One that follows you starts one step closer next time.

## 8. The three nights

### Night A · The Vance Farmhouse
> *An old farmhouse off Route 2. The Vance family left in 1979 and never sold it. Someone called in a light upstairs.*

- **Main horror: The Hat Man.** A tall black figure in a wide-brimmed hat and long coat. *Rule:* **he moves only when he is not being filmed.** On tape he's always one room closer than the last time you looked. He cannot stand in a lit room.
- **Lesser horrors:** **The Dark Gnome** (replaced the Black-Eyed Kid on 10 Nov 2026: the human did not want the player fighting a child; the garden gnome that knocks; front door, van window if parked near; Want: *"Let me in. It's cold out in the garden."*), **The Hitchhiker** (on Hwy 9; Want: a destination). She is Della, who vanished on Highway 9 a year ago, possessed by Bathin, a duke of the Lesser Key of Solomon who carries travellers from place to place (the human, 11 Nov 2026). If she reaches you in the road standoff, the fight is out on the road, on the shoulder in the van's headlights. Her body parts are the targets: destroy any of them and Della is lost (ENRAGED, harder strikes, no capture); wear her down to BROKEN with every part left and CAPTURE puts Bathin on a cursed tape and frees her. Della then stays in the party (at the motel, and by the van at the gas station). She was one of them, so she knows what a lesser horror wants before you ask; she walked Highway 9 for a year, so at Dusk she names tonight's road event before you drive, and on the road card she says what the option you are on leads to, both ways. Once she is freed, the Hitchhiker is never on the road again. Sell her tape and she leaves.
  - *The knock:* the first time you come back into the living room from inside the house (from the kitchen or down the stairs), three slow knocks at the front door (`knock_x3`, captioned). Until you open the door it knocks each time you come back; the door's prompt reads OPEN. Open it, or step out onto the porch, and the standoff starts at the door. The knock comes only while its standoff isn't over tonight (`areas.json` `front-door.knock`, draft).
  - *The van visit:* parked near, it comes to the van once a night when you get in (`parking.near.vanVisits`). If it followed you from the door it starts one step closer. The van visit has its own picture, the gnome at the van window knocking on the glass (`standoffScenes.van`, `knock_x3` each round).
- **Puzzle chain:**
  1. **Fuse box (cellar).** Live, three good fuses. On tape, one is burned (the middle one, `areas.json` `power.fuse.blown`). The spare fuse sits on the kitchen counter (`spare-fuse`, draft); pick it up with E, then press its number key at the panel: the close-up opens and asks *which fuse* (1–3). A good fuse changes nothing and you keep the spare; the blown one takes it (`fuse_in`). The panel's prompt then reads BREAKER: E throws the main breaker. Now each room's wall switch (the bathroom has a pull cord) turns that room's light on or off: a hard-edged light pool the size of the room. Rooms are dark until you light them. While any room is lit you hear the old wiring hum (`lights_hum_loop`), and the house power drains per lit room (§4); at 0 every light dies (*THE LIGHTS DIE*) and stays dead for the night. The run remembers which rooms are lit: the Hat Man is weaker in a lit room and can't stand in one (used by combat, row 4c).
  2. **The fifth door (upstairs hall).** Live, four doors. On tape, five. The fifth opens only while you walk to it **recording, facing backwards** (camera pointed down the hall behind you).
  3. **The home movie (behind the fifth door).** An 8 mm reel. Play it in the edit bay at ¼ speed: Mr. Vance says *"He can't stand where the light is. Leave him one dark room."*
  4. **Lights.** Turn on every room's light except the bathroom. The Hat Man goes there.
- **The bathroom** (upstairs, left; it was the nursery): toilet, cracked sink, a bathtub with its shower curtain shut, the medicine-cabinet mirror and a pull-cord light. Live the mirror is only cracked; on tape it reads *LEAVE HIM ONE DARK ROOM*, and a figure stands behind the shower curtain. It is the dark room of the rule.
- **The blood trail:** from the front door across the living-room floor, down the cellar stair, to a body on the cellar floor. Live it shows only where light falls: in a lit room, or on the floor ahead of you while the camera light is on (`areas.json` `litOnly`). On tape it is always there, and drag marks go on from the body into the hole in the cellar wall.
- **The tunnel:** behind the broken cellar wall, posts and a lamp and pinned photos, then the dark from x 1150 (`rooms.tunnel.end`). No ambience: it is silent. On tape: drag marks along the floor, handprints on the posts, the faces scratched out of the photos, and two eyes in the black end, where the Hat Man stands (combat, row 4c, fights him there).
- **Confrontation:** the bathroom (where combat, row 4c, fights him is still open). Staring contest: while framed he freezes; every battery flicker, refocus or look away, he steps closer.
- **Banish:** pull the bathroom light cord while he's framed. Clip: *"The Empty Hat."*

### Night B · Reyes Family Harvest Maze
> *A corn maze on the Reyes farm, closed since the youngest Reyes boy walked in last October and didn't walk out.*

- **Main horror: The Hunger** (inspired by the wendigo legend of the Algonquian peoples). An emaciated antlered thing with frost on its breath. *Rule:* **it hunts sound.** Recording makes the tape motor hum.
- **Noise meter:** walk 1, run 3, record 2 per second, talk 2. Frost creeping on the stalks is the live warning that it's close.
- **Lesser horrors:** **The Stuffed** (scarecrows that have moved every time you look back; Want: your light), **The Crows** (a flock that screams when you run; doubles Noise for 10 s).
- **Puzzle chain:**
  1. **Map board at the entrance.** Live, blank. On tape it shows where the four scarecrows stand.
  2. **The scarecrows point.** Live, each points a different way. On tape, all four point the same way: the route.
  3. **The walkie-talkie.** The van's CB picks up a boy's voice giving directions. They're wrong. Played in reverse on tape, they're right.
  4. **The burn barrel.** At the centre is the feeding ground and a burn barrel.
- **Confrontation:** record in short bursts *between its breaths* (a frost-plume rhythm shown in frame). Recording on a breath = it hears you.
- **Banish:** throw tonight's maze footage into the burn barrel during the shot. It feeds on greed; give the money away. Clip: none. Static −30, Conscience +1.

### Night C · Pine Hollow & the Old Mission
> *Up the mountain, a ruined Spanish mission chapel in the pines. Locals call it "the temple". A ranger reported bells. The bell hasn't had a clapper since 1931.*

- **Main horror: The Pale Walkers** (from the modern California "nightcrawler" legend). Tall white things that are mostly legs. *Rule:* **they don't exist live, and they move only while you film them.** You need the camera to see them, and seeing them makes them walk.
- **Lesser horrors:** **The Congregation** (hooded figures kneeling in the pews; one more turns to look each time you look away; Want: you to kneel and put the camera down), **Mothman** (on the bell tower; never attacks; its presence means someone dies tonight).
- **Puzzle chain:**
  1. **Trail markers.** The true trail is only visible on tape: reflectors catch the camera light.
  2. **The bells.** Record the trailhead in audio-only: on tape there's a bell pattern (3 long, 1 short, 2 long).
  3. **The clearing.** The Walkers stand between you and the chapel. Peek (record ½ s), stop, move. Film too long and they cross to you.
  4. **The bell tower.** Ring the pattern (the bell rope works only while recording).
- **Confrontation:** inside the chapel; they're all around. Pan between them in the viewfinder; each one moves while framed.
- **Banish:** ring the pattern with all of them in a single frame (wide shot). Clip: *"Matins."*

### Highway 9 (between every area)
Road events drawn from a deck, two per drive: **The Hitchhiker** (standoff), **The Rival** (the mast van races you to a call; you can cut him off or lose time), **Mothman on the overpass** (a crash ahead: film it, help, or drive on; a Conscience test), **Out of gas** (the van coughs: idle or push on).

## 9. The van

The van is the HQ. Inside, four stations:

| Station | Use |
|---|---|
| **Dash** | Scanner (calls, codes, the voice that knows your name), CB (talk to the boy in the maze, call the rival), the cellphone dock and the pager, county atlas |
| **Edit bay** | Review tapes, find clues, trim, burn, sell |
| **Back** | Inventory grid (6 × 4, Keep-Driving-style slot shapes) |
| **Roof** | Spotlight on/off (lights one corridor into the area, costs gas while idling) |

**Engine:** idling charges batteries (+10% per 10 game minutes) and burns gas (0.1 gal per 10 min).

**Upgrades** (one per dusk, persist through the run):

| Upgrade | Slot | Effect |
|---|---|---|
| Battery belt | Back 2×1 | Carry 2 packs |
| Tape rack | Back 2×2 | 4 cassettes |
| Tripod + 2nd camcorder | Back 1×3 | Leave a camera recording in one room (counts as "filmed" for the Hat Man) |
| IR lens | Back 1×1 | Faint Pale Walkers live; doubles battery drain |
| Salt bags | Back 1×1 | 2 Salt-line items per night |
| Roof cellular antenna | Roof | 2 bars at the van: sell and call from the edit bay |
| **Microwave mast** | Roof | Sell live to KLSM: full price instantly, but you can never trim or burn again |
| CB booster | Dash | Hear the maze boy from the motel; scanner calls get 1 hint |
| Rear-window curtain | Back | Hides the eyes at 60% Static (−1 Nerve loss per look) |

### 9a. The camera bag and searching (spec inventory-loot)

What you carry sits in a camera bag (`items.json` `bag`, all numbers DRAFT): two hands (one item each, held upright), the **camera** (the cassette in the camcorder; a blank moved in is loaded and the old one becomes a spare), a belt 4×1, two pockets 2×1 (small items only) and a backpack 5×4. Arrivals (a pickup, a purchase, a find taken) go to the first cell that fits, pockets, then belt, then backpack, turned if only that fits, else **loose** (still carried and weighed). Any item can be lifted, turned 90° (R) and dropped where it fits.

- **Two hands:** a two-handed item (the crowbar) goes into a hand only with the other hand empty, and nothing joins it there. In a fight the camera stance decides.
- **The belt and the pockets:** in a fight you reach only the hands, the belt and the pockets. Thrown items, bandages and painkillers in the backpack are out of reach until the fight is over.
- **Weight:** each item has its kg. Over 10 kg you are **heavy**: slower, and you can't run (a run step is a walk step, with its Noise). 14 kg is the **max**: nothing with weight arrives past it (pickups, finds taken and purchases are refused; a debug grant may go over, logged).
- **The van stash:** a 6×4 grid open in the van and at Dusk. What you leave there stays between areas and nights. A cursed tape in the stash still leaks Static every night, and can be sold or burned from the stash (B/M on it).
- **Searching:** a container in the world (a drawer, the fridge, the body) says what searching it costs before you start (`E SEARCH 2 MIN NOISE +1`, and `NERVE -1` for the body). The search spends the game minutes and the Noise, rolls its loot table once (seeded by the run, so a replay finds the same; the log prints the odds), and the finds wait in the container's own grid until you take them (G takes all that fits). The tables are `items.json` `loot.tables` (design A.3 in `docs/COMBAT_AND_LOOT_DESIGN.md`).
- **Cursed tapes** twitch in their slot, stain the cells around them and hum while the bag is open ("reduce flashing" stills the twitch; the hum stays).

## 10. Ride-alongs (choose one per night)

| Name | Role | Skill | Leaves if you… |
|---|---|---|---|
| **Rosa Ybarra** | Night-shift nurse | Calm (+2 Nerve), spots the injured on tape | Film the dying instead of helping |
| **Del Okafor** | Tow driver | Block (Reach +2), can siphon gas | Steal from a wreck |
| **June Pike** | Retired dispatcher | Jam (skip an intent), decodes scanner calls | Lie to the police |

A ride-along who leaves doesn't come back. One who stays all three nights changes the ending.

## 11. Economy

| Footage | KLSM News at 6 (before 4 a.m.) | The National Eye |
|---|---|---|
| Ordinary scene (crash, fire, police) | $25/min | won't buy |
| Entity on tape, trimmed out | $25/min | won't buy |
| Entity on tape, kept | $60/min, Static ×1 | $150/min, Static ×2, entity stronger |
| Main horror clip ("Film it") | $300 | $700, Static ×2 |
| Banish clip | $90 | won't buy |

KLSM's prices drop 25% for each full hour after 4 a.m. (see §3). The **mast** sells to KLSM at the moment of capture at full price (`economy.json` `liveFeed`).

The design intent: rent ($1,400) is easy if you sell to the Eye and hard if you don't. The Eye is the fast road to the PRIME TIME ending.

Shop (dusk, 1996 prices): fuel $1.23/gal · VHS-C cassette $5 · battery pack $35 · coffee $1 · flare $4 · salt $1 · upgrades $40–$400.

## 12. Endings

| Ending | Condition |
|---|---|
| **PRIME TIME** | Rent paid, Static ≥ 70%. You're the most famous stringer in the country. The National Eye runs your name, then cuts to footage of you in your van, from the back seat. |
| **STRINGER** | Rent paid, Static < 70%. You made it. The last tape in your rack is labelled in handwriting that isn't yours. |
| **DEAD AIR** | Rent not paid, at least two Banishes. You lost the van. The tapes are burned. It's quiet. Best ending. |
| **STATIC** | Static reaches 100% at any time. |
| **EVICTED** | None of the above (rent not paid, fewer than two Banishes). The bank takes the van with the tapes still in the rack. *(Draft text, human to review.)* |
| **RIDE-ALONG** | Any ending + one ride-along stayed all three nights: they get the last word. |

Endings are checked in the order of `endings.json`; EVICTED is the `fallback`, used when no other ending matches.

## 13. Controls (keyboard / gamepad)

| Action | Key | Pad |
|---|---|---|
| Move | A/D or ←/→ | Left stick |
| Run (hold; not while recording) | Shift | — |
| Stairs and ladders up / down | W/↑, S/↓ (or E) | — |
| Interact (look, take, use; E or Esc closes a close-up) | E | A |
| Open the camera bag (in the van: with the stash; at a searched container: with its finds) | I | — |
| Bag: move the brackets, next compartment, lift / drop, turn, take all, use, close | Arrows or WASD, Tab, E / Enter / Space (or click a cell, or drag an item), R, G, U, I / Esc | — |
| Bag in the van: burn / sell the cursed tape under the brackets | B / M | — |
| Use a carried item (on the thing in reach, else on yourself). The spare fuse at the fuse panel opens the panel's close-up; then the number of the fuse to replace | 1–9 (1–3 at the panel) | — |
| Record (hold) | R / right mouse | RT |
| Camera light | F | LB |
| Turn around (while recording the facing is locked: walking the other way walks backwards) | Q | RB |
| Back to van (from the exit) | Tab | View |
| Pause (the VHS pause frame: Resume, Options, Quit to title) | Esc (when nothing is open) | Start |
| In the van: end the night (to the sale) | Enter | — |
| Tape index (slice sale screen): pick a clip / a buyer, call, drive to Hwy 9, go to dawn | ↑/↓, ←/→ or 1/2 (or click), Enter, H, D (or click the buttons) | — |
| Dawn card: next night at Dusk (after the last night: the ending, then rewind to a new run) | Enter / click | — |
| Dusk (van dashboard): tab, row, act; gear; tape shelf; drive | ←/→, ↑/↓, Enter (or click a tab, click a strip twice); G; T; D | — |
| Tape shelf: pick, record (at Dusk), play, play the older recording | Arrows (or click), R, Enter, B | — |
| Gas station: one more gallon; pay and drive on | G; Enter | — |
| Title and menus: pick, choose, back | ↑/↓ (or click), Enter, Esc | — |
| Drive: pick a road option; drive on | 1–4 (or click); Enter / Space (or click) | — |
| Standoff actions (the card's key in `standoff.json`, or click the card) | 1–8 / left mouse | D-pad + A |
| Standoff: end the round early (after the standoff: back) | Enter | — |
| Standoff: choose the item on the ITEM card | ←/→ or A/D | — |
| Edit bay | Space play/pause, ,/. frame step, R reverse, S slow, A audio only, Z zoom | — |

Walk speed: 120 logical px per real second, about 11 s to cross a 1280 px screen (`game.json` `player.walkPxPerSecond`, draft, tune in the Sandbox). Running is twice that (`player.runPxPerSecond`, 240, draft) and makes 3 Noise a second instead of 1. Changing direction plays the 3-frame turn first (`player-turn`, 0.375 s), and you don't move during it.

Dev keys (not game controls): F2 switches between the farmhouse and the Sandbox (or open the page with `?scene=sandbox`), T shows the tape view, F9 the scale mode.

## 14. Scope for the hackathon

**Must:** the full loop for 3 nights, all three areas with complete puzzle chains, the standoff and the shot, the edit bay, the van stations, 4 endings plus the ride-along epilogue, sound, title screen, pause and options menus, local save/load (autosave at dusk + van saves), a web link and a Windows installer/portable exe, 60 fps on a 4 GB laptop.
**Should:** 5 road events, 3 ride-alongs, 6 upgrades, morning headline.
**Could:** macOS and Linux builds; the second sample game (`home-movies`, Super 8, 1978) built from the kit with no new code; gamepad support; CRT shader toggle.
**Won't (this time):** more nights, voice acting, procedural areas.

**Cut order if time runs short:** Home Movies → forest chapel (ship 2 nights) → road events beyond the Hitchhiker → upgrades beyond 3.

## 15. IP and culture guardrails

- No characters, names, likeness or title from the film *Nightcrawler*. The theme (a stringer selling the night) is a genre, not the film.
- No owned characters. The Hat Man is shadow-people folklore; **Slender Man is not used** (an owned 2009 character, and it would be anachronistic in 1996).
- **The Hunger** is "inspired by the wendigo legend of the Algonquian peoples": credited, not called a wendigo in game, never placed in a Native sacred site, never shown with Native dress or iconography.
- Mothman (Point Pleasant, WV, 1966–67), the Vanishing Hitchhiker, the Pale Walkers (modern California "nightcrawler" legend) are folklore, and the Dark Gnome comes from European household-gnome and kobold lore (the gnome that must be let in and fed),, credited in the field guide. The Black-Eyed Kids legend starts in 1998 and the Pale Walkers in the 2000s; the game treats them as things tape caught before the legends had names.
- No real brands, stations, shows or businesses. KLSM, The National Eye, Las Sombras and every place are invented. Don't name real 90s tabloid shows.

## 16. Platforms and performance

- **Web:** the build the judges open from a link. Same code as desktop.
- **Desktop:** an Electron shell (`apps/desktop`) around the web build: Windows installer + portable `.exe`, macOS `.dmg`, Linux AppImage, built by CI on a version tag. Offline, unsigned for the hackathon (the README explains SmartScreen / Gatekeeper). Spec: `.kiro/specs/desktop-build/`.
- **Screen scaling:** the game draws a 1280×720 canvas and scales it to the window, never cropped and never stretched, with the rest of the window in K (`#120e0c`). There are two modes (`game.json` `display.scaleMode`):
  - `integer` (default): the largest whole-number scale in device pixels (1×, 2×, 3×), so every art pixel is a clean block. On a 1080p screen that is 1× with black bars, even in fullscreen, because 1080 / 720 = 1.5.
  - `fill`: the largest fractional scale that fits (1.5× on 1080p), with bars only on the short side. The pixels are slightly uneven at fractional scales.
  - Both modes: below 1280×720 (a 1366×768 laptop browser) the canvas shrinks to fit with smooth filtering, so 1 px lines don't drop out.
  - F9 in the Sandbox switches modes for a quick comparison (not saved). The default stays `integer` for now; the saved setting comes with the options menu (spec `menus`).
- **Audio on Safari:** the game ships OGG only, which Safari can't play, so Safari has no ambience (or any sound) until an MP3/M4A fallback is decided (release row 18).
- **Performance budget:** 60 fps on a 4 GB laptop with integrated graphics; under 96 MB of textures resident; under 400 MB tab memory; areas load in under 3 s; download about 6 MB. Assets load per area and unload after. Details: `.kiro/steering/performance.md`.
