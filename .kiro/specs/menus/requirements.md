# Requirements: menus

The title screen, pause menu, options, credits and the first-launch content note. Game code in `games/dead-air/src/scenes/menus/`, built from the UI kit (`assets/ui/svg`, bitmap fonts, palette); settings persistence comes from the kit's `SettingsStore` (`save-load` spec). Everything is usable with keyboard only, mouse only, or a gamepad.

Source: `docs/GDD.md` §13 (controls), §3a (saving), §16 (platforms); `game.json` → `save.settingsDefaults`; concept frame `assets/concept/13_title.png`; the tape shelf is specified in `save-load`.

## Requirement 1: title screen

1. WHEN the game starts THE SYSTEM SHALL show the title over `bg_highway.png` with the title treatment from `13_title.png`, the title music (`mus_title_loop`), and the version in small type bottom-right.
2. THE SYSTEM SHALL list **Continue** (only if an unfinished save exists), **New Game**, **Load Tape**, **Options**, **Credits** and, on desktop only, **Quit**.
3. WHEN the player picks New Game AND an unfinished save exists THE SYSTEM SHALL confirm ("Start a new tape? Your saves stay on the shelf.").
4. THE SYSTEM SHALL show the menu within 2 s of launch on the target laptop (`performance.md`) and load only title assets before it.

## Requirement 2: first launch

1. WHEN the game is launched for the first time (no settings yet) THE SYSTEM SHALL show a one-screen note before the title: "DEAD AIR contains horror imagery, sudden sounds and flashing static." with toggles for **Reduce flashing** and **Subtitles**, and Continue.
2. THE SYSTEM SHALL not show it again once settings exist.

## Requirement 3: pause menu

1. WHEN the player presses Esc / Start during play THE SYSTEM SHALL pause the game clock, every meter, all entity behaviour and audio (except the menu sound), and show **Resume**, **Load Tape**, **Options**, **Quit to title** (and **Quit game** on desktop).
2. WHILE a standoff or a shot is running THE SYSTEM SHALL still allow pausing; turn-based state is unchanged by pausing.
3. WHEN the player picks Quit to title or Load Tape THE SYSTEM SHALL warn that progress since the last save will be lost.
4. WHEN the window loses focus THE SYSTEM SHALL open the pause menu if "Pause when unfocused" is on.

## Requirement 4: options

1. **Audio:** master, music, ambience and sfx volumes (0–100, step 5), applied immediately while the slider moves.
2. **Display:** fullscreen (desktop and web), performance mode (Auto / On / Off, see `performance.md`), screen shake on/off.
3. **Accessibility:** subtitles on/off, reduce flashing on/off (halves static and tracking intensity and removes full-screen flashes), text speed.
4. **Controls:** the bindings from GDD §13 shown for keyboard and gamepad; rebinding for keyboard (one key per action, conflicts refused with a message); reset to defaults.
5. **Saves (desktop):** the save folder path with **Open save folder**; **Export tape** and **Import tape** (both builds).
6. THE SYSTEM SHALL save each change immediately through `SettingsStore` and SHALL restore defaults from `game.json` → `save.settingsDefaults` with a **Reset all** button (confirmed).

## Requirement 5: credits

1. THE SYSTEM SHALL show credits generated from `docs/CREDITS.md` at build time (team, tools, legends and their sources, the open-source licences, "Made with Kiro").

## Requirement 6: input and look

1. THE SYSTEM SHALL support keyboard, mouse and gamepad navigation on every menu, with a visible focus marker (the REC dot) and no hover-only actions.
2. THE SYSTEM SHALL use only the UI kit components and the 16-colour palette; menu transitions are a 4-frame tracking-glitch wipe, skipped when Reduce flashing is on.
3. THE SYSTEM SHALL play `camcorder_beep` on select and `vhs_insert` on starting or loading a game.

## Requirement 7: tests

1. A Playwright test SHALL walk the title → options → change a volume → back → reload the page → the volume is kept.
2. A Playwright test SHALL navigate every menu with the keyboard only.
