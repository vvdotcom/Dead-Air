# Assets index

Every file the game ships with, what it is, and where it is used. Art and audio are CC BY 4.0. All PNGs (except `concept/`, `fonts/` and the `fx-*` overlays) use only the 16 palette colours.

## Concept frames (`assets/concept/`, 1280×720)

| File | Screen |
|---|---|
| `00_ui_kit.png` | UI kit: every HUD component |
| `01_key_art.png` | Key art (Hwy 9, Hat Man, Mothman, date stamp) |
| `02_drive.png` | Highway drive + road event card (3 bars on the highway) |
| `03_van_hq.png` | Dusk / van HQ: park, pack, ride-along, upgrade (roof antenna, mast), scanner |
| `04_farmhouse.png` | Night A exploration (cutaway, NO SVC) |
| `05_corn_maze.png` | Night B exploration (noise, breath) |
| `06_forest_chapel.png` | Night C exploration (viewfinder reveals the Pale Walkers) |
| `07_standoff.png` | Standoff screen (turn-based, lesser horrors) |
| `08_viewfinder_shot.png` | Main-horror shot (real-time viewfinder) |
| `09_edit_bay.png` | Edit bay (tape puzzles, two buyers, trim/burn) |
| `10a_live.png` | Core scare: live viewfinder |
| `10b_playback.png` | Core scare: tape playback (date stamp glitched to 1979) |
| `11_field_guide.png` | Field guide (9 legends) |
| `12_cast.png` | Cast and vans |
| `13_title.png` | Title screen |
| `14_dawn.png` | Dawn: The National Eye on the motel TV + night results |

## Backgrounds (`assets/backgrounds/`, 1280×720, no characters, no HUD)

| File | Use |
|---|---|
| `bg_attic.png` | Farmhouse attic, live: boxes, a sheet over a dress form, an empty rocking chair; the round window is a signal spot |
| `bg_attic_tape.png` | Attic, tape: a black coat on the form, the hat on the chair, "HE LIVES UP HERE", footprints from the window to the hatch |
| `bg_motel.png` | Motel at dawn: the TV on the dresser (screen rect in `game.json` → `dawn.tvScreen`), blinds, the phone's message light |
| `bg_van_back.png` | Van back station: the 6×4 gear rack (grid at x 360, y 190, 72-px cells), charger, rear windows, curtain rod |
| `bg_van_dash.png` | Van dash station: scanner, CB + mic, cellphone dock, pager on the visor, atlas, fuel gauge, mirror (hotspots in `game.json`) |
| `bg_tape_shelf.png` | LOAD TAPE screen: four VHS tapes on a shelf (AUTO + 3 slots) and a TV for the thumbnail; slot and label rects in `game.json` → `save.screen`. Banded light |
| `bg_bell_tower.png` | Bell tower (ring the pattern; 2 bars of signal up here; the bell is a sprite). Banded light |
| `bg_chapel_interior.png` | Mission chapel interior (confrontation; pews empty, the Congregation is a sprite). Banded light |
| `bg_closet.png` | Behind the fifth door (tape-only room): reels 1975–79, height marks, the hat on the hook. Banded light |
| `bg_farm.png` | Vance farmhouse, live (kitchen lit after the fuse puzzle) |
| `bg_farm_tape.png` | Vance farmhouse, tape: five hall doors, the burned fuse |
| `bg_forest.png` | Pine Hollow clearing + mission, live |
| `bg_forest_tape.png` | Clearing, tape: trail reflectors |
| `bg_gas_station.png` | Hwy 9 with the closed gas station (drive) |
| `bg_highway.png` | Hwy 9 with the billboard (drive, title). Banded light |
| `bg_maze.png` | Maze corridor, live |
| `bg_maze_centre.png` | Maze centre: burn barrel (confrontation) |
| `bg_maze_crossroads.png` | Maze crossroads (two side paths) |
| `bg_maze_deadend.png` | Maze dead end (an empty scarecrow post) |
| `bg_maze_tape.png` | Maze corridor, tape: painted arrows on the true route |

## Ending cards (`assets/endings/`, 1280×720)

| File | Ending |
|---|---|
| `ending_dead_air.png` | DEAD AIR |
| `ending_prime_time.png` | PRIME TIME |
| `ending_ride_along.png` | RIDE ALONG |
| `ending_static.png` | STATIC |
| `ending_stringer.png` | STRINGER |

## Inspect close-ups (`assets/inspect/`, 480×320)

| File | Clue |
|---|---|
| `inspect_bell_pattern.png` | Trailhead audio-only: the bell pattern |
| `inspect_fusebox_live.png` | Fuse box, live: three good fuses |
| `inspect_fusebox_tape.png` | Fuse box, tape: the middle fuse is burned |
| `inspect_home_movie.png` | The 8 mm home movie: "Leave him one dark room." |
| `inspect_mapboard_live.png` | Maze map board, live: blank |
| `inspect_mapboard_tape.png` | Map board, tape: the four scarecrow positions |

## Standoff scenes (`assets/standoff/`, 800×500; animated in `sprites/sheets/standoff-*`)

The picture inside the standoff viewport (the game draws the viewfinder OSD and the right-hand panel). Each sheet has 4 frames that **advance one per round**, not a loop: frame 0 is the start, frame 3 is Reach 1 or the last round.

| File | Lesser horror | What changes frame to frame |
|---|---|---|
| `so_dark-gnome.png` | The Dark Gnome (was the Black-Eyed Kids until 10 Nov 2026) | Seen through the half-open front door, grinning under its red hat; it breathes, pale clawed fingers curl round the door edge (frame 2, more on 3), and on frame 3 it is a step closer. A figure waits in the dark behind it. The eyes never change. `so_dark-gnome-van.png`: the gnome at the van window, a hand flat on the glass, the Hat Man far out in the field. |
| `so_hitchhiker.png` | The Hitchhiker | Her palm on the glass, the hair parts on one eye, her breath fogs the window and writes WHERE TO |
| `so_stuffed.png` | The Stuffed | The scarecrow's head tilts further each round; on frame 3 it points the other way |
| `so_crows.png` | The Crows | Heads turn toward you; on frame 3 every beak opens |
| `so_congregation.png` | The Congregation | One more kneeling figure has turned to look |

## Road event cards (`assets/events/`, 480×320)

| File | Event |
|---|---|
| `event_hitchhiker.png` | A hitchhiker on the shoulder |
| `event_rival.png` | Vic's live van passes you |
| `event_checkpoint.png` | Sheriff checkpoint: cruiser lights, the deputy's flashlight, flares |
| `event_overpass.png` | Mothman on the overpass railing, a car in the ditch |
| `event_out-of-gas.png` | The fuel needle on E, NEXT GAS 31 MI |

## Inventory art (`assets/items/`, 72 px per slot, RGBA)

One PNG per item and per back-slot upgrade, sized to its slots (`items.json` lists sizes). Items: flare, salt, cassette-bait, atlas (2×1), coffee, battery-pack, cassette, first-aid, keys, cellphone (1×2), pager. Upgrades: battery belt (2×1), tape rack (2×2), tripod (1×3), IR lens (3×1), salt bags, curtain.

## Edit bay and TV parts (`assets/ui/parts/`, RGBA)

`crt_monitor` (640×450, screen transparent), `motel_tv` (700×540), `cassette_vhs`, `cassette_vhsc`, `vcr_player`, `vcr_recorder`, `jog_wheel` (rotate it; the dot shows the angle). `parts.json` gives sizes, screen rects and label rects.

## App icon and installer art (`assets/icon/`)

| File | Use |
|---|---|
| `icon.png` (1024), `icon-512.png`, `icon-256.png` | App icon: the Hat Man against the moon in the viewfinder, REC dot. Drawn at 32×32 and scaled by whole numbers. Also the web favicon source. |
| `icon.ico` | Windows (16–256 px) |
| `icon.icns` | macOS |
| `installer-sidebar.bmp` (164×314), `installer-header.bmp` (150×57) | Windows NSIS installer |
| `dmg-background.png` (540×380) | macOS disk image window |

## Sprite sheets (`assets/sprites/sheets/`)

RGBA PNG on a fixed grid, a JSON per sheet. Animations are in `assets/sprites/anims.json` (Phaser `anims.create` shape); GIF previews in `assets/sprites/previews/`. `portraits.json` has an `index` map (`rosa-neutral`, `rosa-upset`, ...).

| Sheet | Cell | Frames | Animations |
|---|---|---|---|
| `player` | 120×160 | 35 | `player-idle`, `player-walk`, `player-record`, `player-walk-record`, `player-turn`, `player-walk-record-back` |
| `hat-man` | 140×240 | 12 | `hatman-idle`, `hatman-vanish`, `hatman-appear` |
| `hunger` | 200×300 | 6 | `hunger-breathe` |
| `pale-walker` | 120×300 | 8 | `palewalker-walk` |
| `dark-gnome` | 90×160 | 8 | `gnome-idle`, `gnome-knock` |
| `hitchhiker` | 110×150 | 6 | `hitchhiker-idle` |
| `scarecrow` | 280×240 | 4 | `scarecrow-live`, `scarecrow-tape` |
| `crow` | 48×40 | 5 | `crow-perch`, `crow-fly` |
| `congregation` | 70×110 | 4 | `kneeler-turn`, `kneeler-still` |
| `mothman` | 80×90 | 4 | `mothman-perch` |
| `van` | 320×170 | 6 | `van-drive`, `van-parked`, `rival-van` |
| `fx-static` | 320×180 | 8 | `fx-static` |
| `fx-tracking` | 640×24 | 6 | `fx-tracking` |
| `hud-radar` | 200×200 | 12 | `hud-radar-sweep` |
| `hud-rec` | 16×16 | 2 | `hud-rec-blink` |
| `props` | 120×160 | 11 | `doorway-stairs-up`, `doorway-stairs-down`, `burn-barrel-fire`, `bell-swing`, `item-reel` |
| `portraits` | 96×112 | 10 | (portraits: static frames) |
| `van-variants` | 320×200 | 8 | `van-night-a`, `van-night-b-frost`, `van-night-c-dust`, `van-roof-antenna`, `van-mast`, `van-inside`, `van-night-b-antenna-lit`, `van-night-c-antenna-lit` |
| `standoff-dark-gnome` | 800×500 | 4 | `standoff-dark-gnome` (per round) |
| `standoff-hitchhiker` | 800×500 | 4 | `standoff-hitchhiker` (per round) |
| `standoff-stuffed` | 800×500 | 4 | `standoff-stuffed` (per round) |
| `standoff-crows` | 800×500 | 4 | `standoff-crows` (per round) |
| `standoff-congregation` | 800×500 | 4 | `standoff-congregation` (per round) |
| `deputy` | 160×220 | 4 | `deputy-sweep`, `deputy-talk` |
| `cruiser` | 240×110 | 2 | `cruiser-lights` |

![contact sheet](sprite_contact_sheet.png)

## UI

- `assets/ui/svg/`: `button-idle.svg`, `button.svg`, `buyer-card.svg`, `callout.svg`, `date-stamp.svg`, `label-box-accent.svg`, `label-box.svg`, `logo.svg`, `radar.svg`, `rec-osd.svg`, `ring-gauge.svg`, `seg-bar-static.svg`, `seg-bar.svg`, `select-list.svg`, `signal-none.svg`, `signal.svg`, `star.svg`, `viewfinder-frame.svg`, `warning-box.svg`
- `assets/ui/icons/`: aid, batt, bell, bolt, cam, cell, coffee, eye, flare, fog, fuse, key, map, moon, pager, phone, rain, reel, signal, tape, wind (7×7 pixel icons, crisp SVG)
- `assets/fonts/`: `deadair-5x7` and `deadair-3x5` bitmap fonts: PNG atlas (white glyphs, tint at runtime), AngelCode XML for Phaser `BitmapText`, JSON metrics.
- `assets/palette/`: `dead-air-16` as `.gpl`, `.hex`, `.png`, `.css`, swatches.

## Audio (`assets/audio/`, procedural placeholders, WAV source + OGG to ship)

`ambience/`, `sfx/` and `music/` (title loop, dawn and ending cues). Keys are what the data files reference.

| Key | Loop | Seconds | What |
|---|---|---|---|
| `amb_highway` | yes | 31.0 | Night wind on Hwy 9, a low drone, power-line hum |
| `amb_farmhouse` | yes | 31.0 | Vance farmhouse: low beating drone, creaks, a TV left on somewhere |
| `amb_corn_maze` | yes | 31.0 | Reyes maze: corn rustle in gusts, crickets that stop, a cold drone |
| `amb_forest_chapel` | yes | 31.0 | Pine Hollow: wind in the pines, a deep drone, a bell with no clapper |
| `amb_van_idle` | yes | 31.0 | The van idling: engine thrum (charges batteries, burns gas) |
| `amb_edit_bay` | yes | 31.0 | Edit bay: CRT whine, deck motors, close and low |
| `rec_start` |  | 0.6 | REC pressed: a click and the tape motor spinning up |
| `rec_stop` |  | 0.4 | REC released: motor spins down, click |
| `tape_motor_loop` | yes | 3.7 | Tape motor hum while recording (the Hunger hears this) |
| `tape_hiss_loop` | yes | 3.7 | Tape hiss bed for playback |
| `static_burst` |  | 0.8 | Static burst (Static meter up, entity on tape) |
| `tracking_warble` |  | 1.2 | VHS tracking warble on playback |
| `scanner_beep` |  | 0.34 | Scanner alert two-tone before a call |
| `squelch` |  | 0.5 | Radio squelch tail |
| `radio_chatter` |  | 3.0 | Unintelligible dispatch chatter (placeholder for voice) |
| `radio_chatter_reversed` |  | 3.0 | The same chatter, reversed: what the tape says |
| `knock_x3` |  | 1.6 | Three slow knocks at the front door (the Dark Gnome) |
| `door_creak` |  | 1.8 | A door opening slowly (the fifth door) |
| `bell_toll` |  | 7.0 | Mission bell toll (ring the pattern) |
| `bell_toll_short` |  | 1.2 | Short bell strike (the 1 in 3-1-2) |
| `heartbeat` | yes | 1.6 | Heartbeat (low Nerve), loop at 60-110 BPM |
| `frost_breath` |  | 2.4 | The Hunger breathing out: a cold rasp (record between these) |
| `crow_caw` |  | 0.5 | Crow scream (Noise x2 for 10 s) |
| `sting_reveal` |  | 5.2 | The playback reveal: dissonant swell, then a hit |
| `ui_click` |  | 0.05 | UI click |
| `ui_select` |  | 0.08 | UI select |
| `sell_ding` |  | 0.34 | Footage sold to the news desk |
| `van_door_slam` |  | 0.6 | Van side door slammed: you are safe |
| `step_gravel_1` |  | 0.22 | Footstep on gravel / dirt |
| `step_wood_1` |  | 0.22 | Footstep on floorboards |
| `step_gravel_2` |  | 0.22 | Footstep on gravel / dirt |
| `step_wood_2` |  | 0.22 | Footstep on floorboards |
| `step_gravel_3` |  | 0.22 | Footstep on gravel / dirt |
| `step_wood_3` |  | 0.22 | Footstep on floorboards |
| `van_drive_loop` | yes | 4.6 | Van driving (road + engine) |
| `cellphone_ring` |  | 3.0 | Brick cellphone ringing (needs signal) |
| `pager_beep` |  | 0.39 | Pager: a page from a buyer or June |
| `no_service_tone` |  | 0.93 | Three rising tones: the call cannot be completed (no signal) |
| `phone_dial` |  | 1.33 | Dialling the buyer (keypad tones) |
| `vhs_insert` |  | 1.6 | Cassette pushed into the deck: clunk, motor, threading |
| `vhs_eject` |  | 1.6 | Cassette eject |
| `projector_loop` | yes | 3.7 | 8 mm projector running (the home movie) |
| `camcorder_beep` |  | 0.06 | Camcorder REC confirmation beep |
| `bell_pattern` |  | 13.45 | The bell pattern heard only on tape: 3 long, 1 short, 2 long |
| `engine_start` |  | 2.4 | The 1979 van: starter whir, it catches, idle |
| `engine_cough` |  | 3.0 | Out of gas: the engine coughs and dies |
| `siren_chirp` |  | 1.2 | Sheriff cruiser: two short siren whoops |
| `car_crash` |  | 3.5 | A crash a mile ahead: impact, metal ringing, glass |
| `car_pass` |  | 3.0 | A vehicle passes you at speed (the rival) |
| `light_cord_pull` |  | 0.5 | Pull-chain light switch (the nursery cord) |
| `fuse_in` |  | 2.6 | Screw in the fuse: ceramic twist, thunk, the house hums on |
| `lights_hum_loop` | yes | 7.5 | Lit rooms: mains hum of old wiring (layer under amb_farmhouse) |
| `chain_rattle` |  | 1.4 | The door chain pulled taut (the Dark Gnome) |
| `amb_attic` | yes | 31.0 | Attic: wind on the roof, rafters creak, something small runs |
| `rain_on_glass_loop` | yes | 9.4 | Rain on the van window (the Hitchhiker; it never rains here) |
| `corn_rustle_close` |  | 1.6 | Stalks pushed aside, close (a scarecrow moved) |
| `pew_creak` |  | 1.2 | A pew creaks as one of the Congregation turns |
| `walker_step` |  | 2.0 | A Pale Walker steps: knee joints crack and creak |
| `wing_flap` |  | 2.4 | Heavy wings: Mothman leaves the railing |
| `motel_phone_ring` |  | 6.0 | The motel room phone (the message light is on) |
| `amb_motel_dawn` | yes | 31.0 | Motel at dawn: the AC unit, trucks on the highway, a few birds |
| `mus_title_loop` | yes | 30.5 | Title / menu: slow A-minor pads with tape warble, a sparse melody |
| `mus_dawn_sting` |  | 7.0 | Dawn: a warm chord that ends in a tape stop |
| `mus_ending_sting` |  | 11.0 | Ending card: a low chord and one bell |
| `tape_stop` |  | 1.2 | Tape stop: the deck loses power (dead air) |

## Themes (`packages/horror-kit/themes/`)

`vhs-1996` (NIGHT STRINGER), `super8-1978` (used by `games/home-movies`), `cctv-1987`: the same 16 keys, different colours and capture device. Previews are exact palette swaps of the key art and the farmhouse.

## Wanted

Nothing. Every screen, event, item and horror in the design has art and sound. If you add a horror, list its missing art at the end of `docs/ART_BIBLE.md`.
