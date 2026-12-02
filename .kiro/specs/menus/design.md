# Design: menus

## Files
| File | What |
|---|---|
| `games/dead-air/src/scenes/menus/menu-draw.ts` | shared: keys from data, the key and click queue, the VCR menu list (picked row on red, a play mark, viewfinder brackets), the viewfinder corners, `stopGame()` |
| `games/dead-air/src/scenes/menus/title.ts` | the VCR title (concept `13_title.png`): `bg_highway`, REC, NIGHT STRINGER, the tagline, CONTINUE / NEW RUN / LOAD TAPE / OPTIONS, the footer and the version |
| `games/dead-air/src/scenes/menus/pause-open.ts`, `pause.ts` | the VHS pause frame over the paused scene: jitter bars, PAUSE and two bars, RESUME / OPTIONS / QUIT TO TITLE, the TAPES line |
| `games/dead-air/src/scenes/menus/options.ts` | volumes, subtitles, reduce flashing, screen shake, pause when unfocused |
| `games/dead-air/src/scenes/menus/shelf.ts` | the tape shelf (spec save-load) |
| `games/dead-air/src/save/settings.ts` | the game's `SettingsStore` (kit) on the desktop bridge or `localStorage` |
| `games/dead-air/data/game.json` `menusView` | positions, labels, colours and keys (DRAFT) |
| `games/dead-air/test/e2e/menus.spec.ts` | the tests |

## Decisions
- D1. **The title is reachable, not the first scene:** `boot.firstScene` stays `area` (the open "Decision for you" from spec night-loop D1); the title opens with `?scene=title`, after QUIT TO TITLE and after an ending. Setting `boot.firstScene` to `title` makes it the start of the game.
- D2. Pause = `scene.pause()` of the playing scene (its last picture stays: the frozen frame) and `sound.pauseAll()`; the Pause scene runs over it. The paused scene clears the keys pressed meanwhile on RESUME. Esc opens it in the Area (when nothing is open), at Dusk (when the bag is closed) and on the drive; fights, standoffs and the sale are not paused (turn-based; a gap).
- D3. The focus marker is the viewfinder brackets (ui-haunting.md), not the REC dot of Req 6.1.
- D4. Volumes apply where sounds are made (`stage/sfx.ts`, the area ambience); reduce flashing is read by the Area scene and the pause jitter.
- D5. The menu scenes sleep under the menu they open (options over the title or the pause frame, the shelf over the title or Dusk) and wake when it closes.
- D6. A window blur opens the pause frame when "Pause when unfocused" is on (Area, Dusk, Drive).

## Gaps
- Not built: the first-launch content note (Req 2), credits (Req 5), gamepad, key rebinding and text speed (Req 4.3, 4.4), fullscreen and performance mode (Req 4.2), the save folder and export / import (Req 4.5), the 4-frame tracking wipe and the menu sounds (Req 6.2, 6.3), title music.
