# Tasks: standoff

One task = one reviewable diff, about 30 minutes. Run from `dead-air/`. Every task ends with `pnpm typecheck`, `pnpm test` and `pnpm check:kit-boundary` passing; a task that changes data also runs `pnpm validate:data`; a task that touches `games/dead-air/src` also runs `pnpm test:smoke` and leaves the game playable at `/` (Boot → Area, walk, record, light, hotspots, the van and back). Kit tests use generic fixtures (`drifter`, `pal`, `ace`). Every Phaser API is checked in Context7 (`/phaserjs/phaser/v4.2.1`) before use. Commits: one per task, files added by explicit path, the human's art and doc changes (README.md, docs/ASSETS.md, PNGs under `games/dead-air/assets`) left unstaged, no push. DRAFT numbers go in the data with a note and in the commit message.

- [ ] 1. The close-up OSD fix, standoff data and schemas
  - Req 11: `OsdView.setHidden(parts)` (the battery blink respects it), `Camcorder.hideOsd`, `area-inspect.ts` open/close call it; hook `camcorder().osdHidden`; `area.spec.ts` "hotspots" asserts LIVE and the battery are hidden while the fuse-box close-up is open and back after Esc.
  - Data (design §3): `standoff.json` `roundMinutes`; entities `short` (all lesser horrors) and the Kids' `lines`; the atlas `holdIfRightAnswer`; `front-door.knock`; `game.json` `explore.start.buy` (unused until task 7) and `standoff.labels` (layout comes in tasks 7 and 9).
  - Schemas (§3.6, the closed vocabulary of Req 1.1–1.3) and the kit types; `data/references.ts` checks (Req 1.4); `test/assets.test.ts`: sheet, image, frame 0 equals the image, sfx, knock sfx.
  - Done when: `pnpm validate:data` exits 0; the tests pass; `pnpm test:smoke` passes.
  - _Requirements: 1.1–1.6, 11.1_

- [ ] 2. Kit: open a standoff, the hand and the action plans
  - `standoff/types.ts`, `standoff/open.ts`, `standoff/plan.ts`, `standoff/hand.ts` (design §4.1–4.3). The fixture `standoff` block gets the full action and intent vocabulary under generic ids; `drifter` gets `shy`, `short`, `lines`, `standoffScene`.
  - Tests per design §8 (each cost and effect key, shy and not shy, reveal then right answer, item answer, lie backfire, rider skills, refusals, ITEM / RIDE-ALONG shown or hidden).
  - Done when: tests pass; `check:kit-boundary` passes.
  - _Requirements: 2.1, 2.2 (kit), 3.1–3.4, 4.5–4.7 (plans)_

- [ ] 3. Kit: intents, rounds, endings, the frame rule and the texts
  - `standoff/round.ts`, `standoff/frame.ts`, `standoff/text.ts` (`StandoffWords`, card, intent and round-line text), `standoff/outcome.ts` (the `onGet` enum).
  - `standoff/standoff.property.test.ts` (fast-check): Hold and Reach in range, each cost once, plan = applied, deterministic lines (Req 7.4). Text tests reproduce concept 07's lines from fixture words.
  - Export from `src/index.ts`.
  - Done when: tests pass.
  - _Requirements: 4.1–4.4, 4.8, 4.10, 5.1–5.3 (kit), 7.1, 7.3, 7.4, 8.3 (rule)_

- [ ] 4. Run: open and close a standoff
  - `run/state.ts` (`pendingStandoff: OpenStandoff`, `lesser`), `run/run.ts`, `run/entry.ts` (dusk resets), `run/commands.ts` (`triggerLesser.where`), `run/standoff.ts` (`openStandoffIn`, `closeStandoff`, `standoffOutcome` through it), `run/standoff-visits.ts` (`vanVisitDue`); `triggerLesser`, `vanVisit` and `chooseOption` open through `openStandoffIn`.
  - The existing playtest, property and road tests keep passing (shape changes only).
  - Tests per design §8 (`run/standoff.test.ts`).
  - Done when: `pnpm test` and `pnpm test:ui` pass.
  - _Requirements: 2.1–2.6, 5.2, 5.3, 5.5–5.7, 6.3 (kit)_

- [ ] 5. Run: playing the rounds
  - `run/commands.ts` (`standoffAct`, `standoffEndRound`, `STANDOFF_COMMANDS`), `run/standoff-play.ts` (wallet, pay with `src`, FILM clip + `sellLive`, STARE Static, round minutes, Nerve 0, round resolution), the reducer's "no standoff is open" check for the new Commands.
  - GDD §7: the rules as built (Req 10.1, first part), DRAFT values named.
  - Tests per design §8 (`run/standoff-play.test.ts`, the replay test).
  - Done when: `pnpm test` passes.
  - _Requirements: 4.2, 4.3, 4.6, 4.8, 4.9, 5.4, 5.5, 7.2, 10.1 (§7)_

- [ ] 6. Playtest: the standoff panel
  - `playtest/panels/standoff.ts` replaces `standoff-placeholder.ts` (design §7); the area stub's section title; `playtest.spec.ts` "standoff" plays the hitchhiker to an ending; screenshot `standoff.png`.
  - Done when: `pnpm test:ui` passes with no console errors or warnings.
  - _Requirements: 9.1, 9.2_

- [ ] 7. Game: the Standoff scene at the front door
  - `stage/camcorder.ts` `mountViewFilter` (per-scene table key, D16); `explore/load-plan.ts` + `area-screens.ts` load and unload the standoff assets (D18); `data/standoff-data.ts`; `game.json` `standoff.picture` and `standoff.panel` (DRAFT, measured on concept 07).
  - `scenes/area-visits.ts` (hand-over only for now: E at the `front-door` → `triggerLesser { where }`; sleep, launch, wake; the press queue and dev keys ignore a sleeping Area, D15); the Area scene's setup buys `explore.start.buy`.
  - `scenes/standoff.ts`, `standoff-picture.ts` (sheet frame rule, live filter on the 800×500 viewport, brackets, REC, exposure flag), `standoff-panel.ts` (the right panel's text at the measured positions); keys 1–8, Enter, ←/→; the card hand as text lines (the card row comes in task 9); outcome line and `ENTER - BACK`. `main.ts` registers the scene. Hook version 4 with `standoff()`.
  - e2e `standoff.spec.ts` (1) the door to `gone` (without the knock until task 8). Look at the screenshot with the Playwright MCP against concept 07.
  - Done when: `pnpm test:smoke` passes with no console errors or warnings.
  - _Requirements: 8.1–8.3, 8.5, 8.7, 8.8, 8.10, 8.11 (door), 6.2 (door)_

- [ ] 8. Game: the knock, the round sfx and the van visit
  - `stage/sfx.ts` (one-shots and loops, unlock, volume from `settingsDefaults`); the knock (D13: sfx, caption, armed, prompt `OPEN`, porch entry opens it); the round sfx in `standoff-picture.ts` (once per round, loops loop); the van visit after `walkToVan` (`vanVisitDue` → `vanVisit`); `standoffOpened` / `standoffEnded` area events.
  - `area.spec.ts` meets the van visit (BACK OFF, then the van card) and the knock where its route re-enters the living room.
  - GDD §8 A: the knock and the van visit.
  - e2e `standoff.spec.ts` (1) with the knock; (2) back off at the door → the van visit one step closer → `inside`.
  - Done when: `pnpm test:smoke` passes.
  - _Requirements: 6.1–6.4, 8.4, 8.11 (van)_

- [ ] 9. Game: the panel and the cards as on concept 07
  - `game.json` `standoff.cards` and the rest of the layout (DRAFT, measured on concept 07, listed in the commit message); `scenes/standoff-cards.ts` (cards with key, label, cost, effect lines, PLAYED / refused / no effect, the item choice, the action slots, `ENTER - END ROUND`, click zones, checked in Context7); the panel's Hold cells, Reach track and intent box as drawn shapes; colours per Req 8.9.
  - GDD §13: standoff keys 1–8, Enter, ←/→, mouse (Q15).
  - Screenshots `standoff-round1.png`, `standoff-round2.png`, `standoff-end.png`; compare them with concept 07 through the Playwright MCP; `pnpm check:palette` unaffected (no new PNGs).
  - Done when: `pnpm test:smoke` passes.
  - _Requirements: 8.5, 8.6, 8.7, 8.9, 10.1 (§13)_

- [ ] 10. ~~Final check, frame time and log~~ **Superseded (2026-11-10), not run.** The standoff is replaced by the coming `combat` spec (`docs/IMPLEMENTATION_PLAN.md` §2, Phase 4), which reuses the standoff's intents, range track and round log. The standoff code (tasks 1–9) stays in place until `combat` replaces it. The steps below are kept for reference only.
  - Run `pnpm typecheck`, `pnpm test`, `pnpm validate:data`, `pnpm check:kit-boundary`, `pnpm check:palette`, `pnpm test:ui`, `pnpm test:smoke`, `pnpm test:smoke:dist`.
  - `test/perf/perf-standoff.spec.ts` (on demand): the door standoff played for 60 s with CPU throttled 4×; report p95 frame time, textures with the area and the standoff loaded, heap (Req 12.3).
  - Tick each requirement against a test (coverage table below); list anything not covered.
  - `packages/horror-kit/README.md`: the `standoff/` rows and the `onGet` enum. `.kiro/steering/structure.md`: the kit's `standoff/` files and the Standoff scene files. `docs/SPEC_QUEUE.md`: row 5 done. `docs/KIRO_USAGE.md`: a row for standoff.
  - _Requirements: 10.2, 12.1–12.3, all_

## Coverage (task 10)

Not filled in: task 10 is superseded by the `combat` spec (2026-11-10).
