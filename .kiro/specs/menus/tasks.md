# Tasks: menus

- [x] 1. `menusView` data; `menu-draw.ts`; the game settings store (`src/save/settings.ts`), loaded at boot; volumes and reduce flashing read from it.
  - _Requirements: 4.6, 6.1_
- [x] 2. The VCR title: CONTINUE (when an unfinished tape exists), NEW RUN (confirmed), LOAD TAPE, OPTIONS; keyboard and mouse; `?scene=title`; the rewind after an ending goes here.
  - _Requirements: 1.1–1.3_
- [x] 3. The VHS pause frame (Area, Dusk, Drive): RESUME, OPTIONS, QUIT TO TITLE (confirmed), the clock and sound stop; TAPES: HOME ONLY; pause when unfocused.
  - _Requirements: 3.1, 3.3, 3.4_
- [x] 4. Options: volumes (step 5), subtitles, reduce flashing, screen shake, pause when unfocused; saved at once.
  - _Requirements: 4.1, 4.3 (part), 4.6_
- [x] 5. e2e `menus.spec.ts`: title → options → change → reload → kept; the pause frame; keyboard only.
  - _Requirements: 7.1, 7.2 (title, options, pause, shelf)_
- [ ] 6. First-launch note, credits, gamepad, rebinding, fullscreen / performance mode, export / import, menu sounds and the tracking wipe (see design Gaps).
  - _Requirements: 2, 4.2, 4.4, 4.5, 5, 6.2, 6.3_
