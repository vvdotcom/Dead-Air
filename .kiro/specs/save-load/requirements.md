# Requirements: save-load

Local saving and loading. **No cloud, no accounts, no network.** Saves are files on the player's computer (desktop) or `localStorage` (web build). The generic parts (envelope, validation, checksums, migrations, the `SaveStore` interface and both stores) live in `packages/horror-kit/src/save/`; DEAD AIR only supplies its state schema and the code that turns its run into that state and back.

Source: `docs/GDD.md` §3a, `games/dead-air/data/game.json` → `save`, schemas `packages/horror-kit/schemas/save-envelope.schema.json` and `games/dead-air/schemas/save-state.schema.json`, load screen art `assets/backgrounds/bg_tape_shelf.png` (slot rects in `game.json` → `save.screen`). Desktop file IO: `.kiro/specs/desktop-build/`.

## Introduction

Four slots, shown as VHS tapes on a shelf: **AUTO** and **TAPE 1–3**. **Saving and loading happen only at home** (the human, 11 Nov 2026): home is the stringer's motel room, the Dusk screen. The game autosaves at every Dusk, and the player can save by hand there. Loading also happens at home: from the tape shelf in the motel room, or from the title screen (Continue, Load Tape), which always puts you back in the motel at Dusk. There is no saving or loading in the van, in an area, on the road or from the pause menu. Settings are stored separately and never inside a save.

## Requirement 1: what a save holds

**User story:** As a player, I want loading a tape to put me exactly where I saved, so I can stop and come back.

1. THE SYSTEM SHALL save, for the current run: run seed and RNG state, night number, phase (always `dusk`: saves are only made at home), areas done with their outcome, tonight's area, parking spot and clock, cash and rent status, every meter, every battery pack's charge, every cassette with its minutes left and clips, the gear grid with item positions and rotation, upgrades, ride-along (current, departed, nights together), all clips (metadata, clues, trim edits, sold/burned, buyer and price; the captured events never change), puzzle progress per area, entity strength and status, story flags, and play time.
2. THE SYSTEM SHALL store clip footage as change events (object enters, leaves or changes tape state, audio cue starts or stops) rather than raw 10 Hz samples, and SHALL rebuild the exact same samples on load.
3. THE SYSTEM SHALL wrap the state in an envelope: format id, envelope version, game id, game version, state version, slot, saved-at time, label (night, place, cash, the in-game date stamp, ride-along, play time), a 160×90 thumbnail PNG of the screen at save time, and a SHA-256 checksum of the state.
4. THE SYSTEM SHALL keep every save under 256 KB.
5. Loading a save and saving it again without playing SHALL produce an identical `state` (round-trip test).

## Requirement 2: when the game saves

1. WHEN a Dusk begins THE SYSTEM SHALL write the AUTO slot before showing the Dusk screen, and show a small "AUTO" tape icon with REC blinking for one second.
2. WHILE the player is at home (the Dusk screen in the motel room) THE SYSTEM SHALL offer "Label the master tape" (the tape shelf in the motel room), which saves to a slot the player picks (with overwrite confirmation).
3. THE SYSTEM SHALL NOT allow saving anywhere but at home: not in the van, an area, a fight, a standoff, the drive, the dawn sale or an ending. Where a save key or menu entry would appear, the OSD shows `HOME ONLY` instead (diegetic: the tape shelf is in the motel).
4. WHEN a run ends (any ending) THE SYSTEM SHALL mark the AUTO slot's label as finished and SHALL not delete any slot.
5. IF a write fails (disk full, permission, quota) THEN THE SYSTEM SHALL keep the previous file intact, tell the player "Couldn't record that tape: <reason>", and let play continue.

## Requirement 3: loading

1. WHEN the title screen opens THE SYSTEM SHALL show **Continue** if any unfinished save exists; Continue SHALL load the most recent unfinished save.
1a. WHILE the player is at home THE SYSTEM SHALL offer **Load a tape** at the motel's tape shelf; it SHALL NOT be offered anywhere else during a night.
2. WHEN the player opens **Load Tape** THE SYSTEM SHALL show the tape shelf with each slot's label and, for the selected tape, its thumbnail on the shelf CRT; empty slots show a blank label.
3. THE pause menu SHALL NOT load or save; it offers "Quit to title" with a warning that progress since the last home save will be lost.
4. THE SYSTEM SHALL restore the run deterministically: road events, entity rolls and other random results after the save point SHALL be the same each time the save is loaded (seeded by run seed + night + event index), so reloading doesn't reroll the odds.
5. Loading SHALL always return the player home: the Dusk screen of the saved night, with everything as saved.

## Requirement 4: safety and damaged tapes

1. THE SYSTEM SHALL write saves atomically: write a temp file, flush, rename over the old file, after copying the old file to `<slot>.bak`.
2. WHEN a save fails JSON parsing, schema validation or the checksum THE SYSTEM SHALL label it "DAMAGED TAPE" and, IF a valid `.bak` exists, offer "Play the older recording" (load the backup).
3. WHEN a save's state version is older than the game's THE SYSTEM SHALL migrate it step by step with the registered migrations, validate the result, and only then load it; the original file SHALL be left untouched until the next save.
4. IF a save comes from a newer game version THEN THE SYSTEM SHALL refuse to load it and say which version is needed.
5. THE SYSTEM SHALL validate slot ids against `auto | slot-1 | slot-2 | slot-3` everywhere; no other file names are ever read or written.

## Requirement 5: where saves live

1. ON desktop THE SYSTEM SHALL store saves in `<userData>/saves/` (`%APPDATA%\NIGHT STRINGER\saves` on Windows, `~/Library/Application Support/NIGHT STRINGER/saves` on macOS, `~/.config/NIGHT STRINGER/saves` on Linux) as `auto.json`, `slot-1.json` … plus `.bak` files, and settings in `<userData>/settings.json`.
2. ON the web build THE SYSTEM SHALL use `localStorage` keys `deadair:save:<slot>`, `deadair:save:<slot>:bak` and `deadair:settings`, with every access in try/catch; IF storage is unavailable THEN THE SYSTEM SHALL say saving is off for this session and keep playing.
3. THE SYSTEM SHALL make no network request to save, load or back up anything.
4. Options SHALL show the save folder path with an **Open save folder** button (desktop only).

## Requirement 6: export and import

1. WHEN the player picks **Export tape** on a slot THE SYSTEM SHALL write the envelope to a `.deadair` file the player chooses (desktop: save dialog; web: download).
2. WHEN the player picks **Import tape** THE SYSTEM SHALL read a `.deadair` file, validate it (schema, checksum, version), ask which slot to put it in, and confirm before overwriting.
3. THE SYSTEM SHALL reject files over 1 MB or with any field outside the schema.

## Requirement 7: settings

1. THE SYSTEM SHALL save settings (volumes per bus, subtitles, reduce flashing, screen shake, pause when unfocused, fullscreen, window bounds, key bindings) immediately when changed, separately from saves.
2. WHEN settings are missing or invalid THE SYSTEM SHALL use defaults from `game.json` → `save.settingsDefaults` and rewrite the file.

## Requirement 8: tests

1. Unit tests (kit): envelope build/verify, checksum, migrations chain, slot-id validation, both stores against an in-memory fake (including quota errors and corrupted data), `.bak` fallback.
2. Unit tests (game): state round-trip for a run at each phase; clip change-event encoding round-trip; determinism (load → roll the same road events twice).
3. The Electron smoke test (desktop-build Requirement 6) covers a real save → quit → relaunch → load.
