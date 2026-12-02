# Tasks: save-load

- [x] 1. Kit `save/`: checksum, envelope (build, open with the load order), migrations, slots, stores (web, desktop
  bridge, memory with a quota), settings, schema checks; unit tests.
  - _Requirements: 1.3, 1.5, 4.1–4.5, 5.2, 7.2, 8.1_
- [x] 2. Desktop `apps/desktop/src/saves.ts`: the save files and settings in `<userData>`, atomic writes with `.bak`,
  slot ids, size and envelope checks; unit tests (vitest includes `apps/*/test`, typecheck includes `apps/desktop`).
  - _Requirements: 4.1, 4.5, 5.1_
- [x] 3. Game: state v2 (schema), the v1 → v2 migration, `save.stateVersion` 2, `tapes.ts`, `LiveRun` resumes a
  saved state; unit tests (round trip, determinism, home only, the shelf and Continue, damaged → older recording, a
  full storage, the v1 fixture).
  - _Requirements: 1.1, 1.4, 1.5, 2.4, 2.5, 3.1, 3.4, 4.2, 4.3, 8.2_
- [x] 4. Dusk: AUTO at every Dusk with the AUTO tape icon (REC blinking 1 s); the TAPES tab (T) opens the shelf;
  record, play, older recording; failures say "COULDN'T RECORD THAT TAPE: <reason>".
  - _Requirements: 2.1, 2.2, 2.5, 3.2, 3.5_
- [x] 5. Title: CONTINUE and LOAD TAPE; the pause frame: no save or load, TAPES: HOME ONLY; QUIT TO TITLE warns.
  - _Requirements: 2.3, 3.1, 3.3_
- [x] 6. e2e (`menus.spec.ts`): AUTO at Dusk, record TAPE 1, play into the night, quit to title, Continue → the same
  Dusk (night, cash, gas, upgrades, inventory).
  - _Requirements: 3.1, 3.5_
- [ ] 7. Thumbnail, export / import, the save folder in Options, the Electron shell's IPC for `fileSaves` (spec
  desktop-build), the Electron smoke test (Req 8.3).
  - _Requirements: 1.3, 3.2, 5.4, 6, 8.3_
