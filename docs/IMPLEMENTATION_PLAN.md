# NIGHT STRINGER: implementation plan, night A (the Vance farmhouse)

Written 10 Nov 2026. Target: a playable one-night slice by **Mon 16 Nov**, polish until the **4 Dec** deadline.
Who does what: **Kiro writes all application code** (specs → tasks → commits). **Krio** writes the art, drafts the spec prompts, reviews every spec and every task. **The human** approves designs and plays the builds.

---

## 1. The night in one paragraph

You park the van at the Vance farm. The house is dead dark; the power is out. You explore with the camcorder and its light, loot drawers and bodies into a grid inventory, and follow a blood trail to a body in the cellar and a tunnel dug behind the wall. The Black-Eyed Kid knocks at the front door (and later at the van). The Hat Man waits at the end of the tunnel. Every horror can be **fought and filmed**: a turn-based fight where you choose each turn between getting the shot and fighting properly. A broken horror can be **exorcised forever** or **captured on a cassette** and later played to let its spirit possess you for a few turns (its powers, at a price), or sold to the tabloid. Restoring the house's power weakens the Hat Man. At dawn you sell what you filmed.

## 2. Core rules (the design every spec follows)

### 2.1 The camera is one of your hands
- **REC stance:** camera up. One-handed items only (knife, flare, salt, fists). Weaker attacks. Every turn is filmed (footage, exposure, Static as today).
- **Camera-down stance:** both hands free: crowbar, shove, two-handed swing. Stronger. Nothing filmed. Horrors with a "watched" rule (the Hat Man) act freely.
- Switching stance uses the turn's first action.

### 2.2 The viewfinder is how you aim
- In the dark, without the camera you hit a **random** body part.
- Filming (plus the camera light in dark rooms) lets you **pick** the body part.
- Some weak spots exist only through the viewfinder (the Hat Man's parts are targetable only while filmed).

### 2.3 Range sets danger and footage value
Bands: **FAR → NEAR → CLOSE → GRAPPLED**. FAR: safe, cheap footage. NEAR: best framing, best price. CLOSE/GRAPPLED: shaky footage, and the horror can **grab the camera** (you lose the cassette in it).

### 2.4 Battery and light are shared
The camera light stuns a head or blinds light-shy horrors, but drains the same battery you record with.

### 2.5 Body parts (Fear & Hunger style)
- Horrors have parts with their own HP: **head** (gone: it can't see you, attacks often miss), **arms** (each one lost removes an attack or the grab), **legs** (gone: it can't close distance), **torso** (gone: it dies). Parts are data per entity.
- The player has parts too: **bleeding** (HP loss per turn until bandaged), **broken arm** (one-handed camera only, shaky footage, weaker swings), **hurt leg** (moving a band costs the whole turn). Treated with inventory items.
- **Nerve is sanity.** Low Nerve: more misses, false intents in the viewfinder, a body part shown where it isn't.

### 2.6 The horror shows its next move
Kept from the standoff: the intent box (this turn and the next). The round log explains every number (no hidden rolls; any odds are printed).

### 2.7 VHS specials (charged by filmed hits)
A "reel" meter fills when you land a hit while filming. Spend it on: **Rewind** (undo the enemy's last move, once per fight), **Pause** (enemy loses its turn), **Fast-forward** (you act twice), **Tracking glitch** (enemy loses sight of you for a turn).

### 2.8 Finishers
When a horror is **broken** (torso below a threshold, or its key parts gone) the fight offers:
1. **Exorcise:** needs a rite item (salt circle, fire). Gone for the run. Static drops. No more footage of it.
2. **Capture:** needs a blank cassette; film it for **3 unbroken turns** while it struggles (it still attacks). Success gives a **cursed tape** item (inventory space, weight, leaks Static into the van each night).
3. (Either way, the fight footage so far is a normal clip.)

### 2.9 Cursed tapes
- **Possess** (replaces summoning, 10 Nov 2026): POSSESS with the tape in a fight: its spirit is in you for 2-5 turns and lends its powers; every turn costs Nerve and Static, the camera sees only static, its weakness becomes yours, and you lose a turn when it leaves (docs/COMBAT_AND_LOOT_DESIGN.md C).
- **Sell:** the tabloid pays a fortune; the tape is gone.
- **Burn** in the edit bay counts as an exorcism.
- **No passive powers** (cut for scope).

### 2.10 The Hat Man's own rules
He only advances on turns you are **not** filming him. Light and salt hurt him. In a **lit room** (power restored) his stats drop and he cannot stand there outside a fight. Beating him (exorcise or capture) ends the night's main horror.

---

## 3. Phases

Estimates are Kiro working time with Krio reviewing; each spec ends with the usual checks (`typecheck`, `test`, `validate:data`, `check:kit-boundary`, `check:palette`, `test:ui`, `test:smoke`) and a row in `docs/KIRO_USAGE.md`.

### Phase 0: tidy up (Kiro, ~10 min, Tue 10 Nov)
- Standoff task 10 is not run; Kiro commits a short note in `.kiro/specs/standoff/tasks.md` that the standoff is superseded by `combat` (its range track, intents and round log are reused).
- `docs/SPEC_QUEUE.md`: new rows for farmhouse-v2, inventory-loot, combat, finishers; viewfinder-shot (row 6) folds into combat.

### Phase 1: art (Krio, Tue–Wed)
| Asset | Notes |
|---|---|
| Bathroom replaces the nursery in `bg_farm` / `bg_farm_tape` | toilet, cracked sink, mirror (tape: "LEAVE HIM ONE DARK ROOM"), bathtub with a closed shower curtain, medicine cabinet, pull-cord light |
| Fight portraits in **layers**: Dark Gnome (was the Kid), Hat Man (Hitchhiker later) | separate PNGs for head, torso, left/right arm, legs, plus stump overlays; a JSON per portrait with each part's rect and draw order |
| Fight backgrounds | front door / porch (from the standoff picture), van rear doors, the tunnel end |
| Item icons with grid shapes | crowbar (1×3), kitchen knife (1×2), flare (1×2), salt (1×1), bandage, battery, fuse, key, blank cassette, cursed tape (Dark Gnome, Hat Man), coffee, painkillers, lighter, reel |
| Room light states | lights-on versions of the room interiors, or masks Kiro's light pools can use (decided in Phase 2 design) |
| Container hotspots | marked on the art: kitchen drawers, cabinets, fridge, medicine cabinet, bedroom dresser, the body |

PixelLab budget: about 4–6 of the 31 generations left. README disclosure updated for every file.

### Phase 2: spec `farmhouse-v2` (Kiro, ~1 day, Wed 11 Nov)
- New art wired in: bathroom (room id, hotspots, the nursery story beat moves here), the **tunnel** as a new room/screen behind the broken cellar wall, the van-window picture, "KID" (singular) everywhere in text, hotspots re-measured on the redrawn house (rule: positions follow the art).
- **Power:** tape shows the blown fuse → swap the spare → throw the **main breaker** on the cellar panel → **room switches** turn lights on (light pools per room). Lit rooms weaken the Hat Man and he can't stand in them outside a fight. Lights left on drain house power over time.
- Blood trail visible only where the camera light hits it; on tape it continues into the tunnel.
- The **body**: inspect close-up, search (handled by Phase 3 containers), a key opens one locked hall door.
- **Hide**: closet / under the bed (hold to hold your breath; Noise and Nerve).
- Done when: a full walk of the house works live and on tape, power can be restored room by room, the tunnel is reachable.

### Phase 3: spec `inventory-loot` (Kiro, ~1–1.5 days, Thu 12 Nov)
- **Grid inventory**: items with shape (w×h) and weight; containers on the body: backpack grid, pockets, belt; equip slots: **left hand, right hand, camera**. Rotate, drag, drop, split stacks. Keyboard and mouse.
- **Containers in the world**: search takes game minutes and adds Noise; loot tables in data (`items.json` `loot.tables`: fixed items + weighted random, seeded by the run so replays match).
- **Encumbrance**: over a weight limit you walk slower and run is off.
- **Van stash**: the 6×4 gear grid (row 8 design) as a container you move items to/from while in the van.
- Replaces the exploration "carried strip" (its model is reused).
- Done when: you can loot every container in the house, carry, drop, stash, and use items; the playtest page shows the same inventory.

### Phase 4: spec `combat` (Kiro, ~2 days, Fri 13 – Sat 14 Nov)
- Replaces the standoff scene and kit module (reusing its intents, range track and round log).
- Rules 2.1–2.7 and 2.10 above, all numbers in data (`combat.json`, per-entity body parts and attacks in `entities.json`, weapon stats in `items.json`).
- **Dark Gnome** fight (was the Kid until 10 Nov 2026) at the front door and at the van; **Hat Man** fight at the end of the tunnel (and wherever he corners you).
- Portrait layers: destroyed parts disappear and show stumps; the picture goes through the camcorder filter; REC, footage value and range shown in the OSD.
- Player injuries and treatment; Nerve effects; camera grab (lose the cassette); flee.
- Filmed turns become clips with a footage score (range, stance, hits on camera) for the edit bay.
- Done when: both fights can be won, lost or fled, every action's numbers are in the log, property tests cover HP/range bounds and "same inputs → same fight".

### Phase 5: spec `finishers` (Kiro, ~1 day, Sun 15 Nov)
- Exorcise (rite items), Capture (3 filmed turns, blank cassette), cursed tape item, **Possess** in a later fight (powers, Nerve/Static per turn, weakness, the lost turn after), **Sell** to the tabloid, **Burn** in the edit bay counts as exorcise.
- Done when: capturing the Dark Gnome and being possessed by it against the Hat Man works end to end.

### Phase 6: slice check (Mon 16 Nov)
- One full night: park → house → power → loot → Dark Gnome fight → tunnel → Hat Man fight → back to the van → dawn sale (placeholder sale screen if the edit bay isn't in yet).
- Performance run, palette/dither checks, a short play video for review.

### After the slice (17 Nov → 4 Dec)
1. **Edit bay** (row 7): cut/trim/burn, the two buyers, footage scores from fights.
2. **Van HQ + highway** (rows 8, 11): parking choice, stash, driving, road events, the Hitchhiker (fight + capture data only).
3. Nights B and C (maze, forest) as time allows; menus, save/load, desktop build, audio mix.
4. Submission: README (new pitch: you do fight), `docs/KIRO_USAGE.md`, video under 3 minutes, Devpost write-up.

---

## 4. Risks and how we handle them
| Risk | Handling |
|---|---|
| Scope: four new systems in six days | Phases are ordered so each one is playable on its own; finishers (Phase 5) slip first, then possession only. |
| Art and code drifting apart (hotspots, part rects) | All positions live in data; the art JSON carries part rects; "the art wins and the data is updated". |
| "You never fight" is the current pitch | README, GDD and steering (`product.md`, `horror-feel.md`) are updated in Phase 4. |
| Kiro usage judged insufficient | Kiro writes all code from specs; hooks, steering, MCP and property tests stay in use and are logged in `KIRO_USAGE.md`. |
| Balance | Every number is DRAFT in data; the playtest page shows the fight log so we tune by playing. |
