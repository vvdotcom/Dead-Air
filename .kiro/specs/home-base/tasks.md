# Tasks: home-base

Same rules as every spec: one task per diff, `pnpm typecheck`, `pnpm test`, `pnpm check:kit-boundary` (and `validate:data`, `test:smoke`, `test:ui` when touched); DRAFT numbers in data with a note; commits by explicit path, never the human's art or docs; no push.

- [ ] 1. Data: `home.json` and its schema
  - Rooms, prices, upgrades, effects, the knock; `home.schema.json`; `KitData.home`; loaders and `validate:data`; references.
  - _Requirements: 1.1, 1.2, 5.1, 7.1_

- [ ] 2. Kit: the house in the run
  - `RunState.home`, `homeOf`, `buyRoom`, `buyHomeUpgrade`, `moveIn` (Commands, phases, fields); the upgrade discount; tests.
  - _Requirements: 4.1–4.3, 5.2, 5.4, 6.2–6.4_

- [ ] 3. Kit: Dusk effects and the knock (the knock is kit-only for now: Req 7 on hold)
  - `applyHomeDusk` in `enterDusk` and after `moveIn`; `answerDoor` (a fight at Dusk, no game time); the ignored knock in `pickCall`; tests.
  - _Requirements: 5.4, 5.5, 7.1–7.4_

- [ ] 4. Art: the house
  - `bg_home.png`, `bg_home_locked.png`, `bg_home_full.png`, `bg_home_tv.png` drawn by script in the palette; README row.
  - _Requirements: 1.3, 5.3, 8.1_

- [ ] 5. Game: the walkable house
  - `homeView` in `game.json` (+ kit schema); `home-walk.ts` + tests; `HomeScene` (walk, stairs, doors, prompts, stations, buying, the knock, the companion); V and T.
  - _Requirements: 1.4, 2.1–2.4, 3.1–3.4, 4.1–4.2, 5.2–5.3, 7.2_

- [ ] 6. Game: the profile
  - `home-profile.ts`; `moveIn` at a new run and after a load; written after every purchase.
  - _Requirements: 6.1–6.3_

- [ ] 7. Game: every Dusk starts at home; dawn at home
  - Dusk Esc to the house; the next night, the shelf, Continue start at home; the dawn TV; HOME on the sign and the atlas; fights at home return home.
  - _Requirements: 1.4, 3.2, 8.1, 8.2_

- [ ] 8. Tests and docs
  - Test hook `home()`; `home.spec.ts`; the other e2e specs reach the van with V; GDD §2, §3; README rows.
  - _Requirements: 9.1–9.3_
