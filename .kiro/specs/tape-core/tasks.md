# Tasks: tape-core

One task = one reviewable diff, about 30 minutes. Run from `dead-air/`. Every task ends with `pnpm typecheck`, `pnpm test` and `pnpm check:kit-boundary` passing; a task that changes data also runs `pnpm validate:data`. Kit tests use the generic fixture only (no DEAD AIR ids).

- [x] 1. Data, schemas and types
  - `game.json`: `meters.tape.samplesPerSecond: 10` (Req 2.3), `dateStamp.glitchPercent: 10` (DRAFT, design D3).
  - `game.schema.json`: `meters.tape.samplesPerSecond` (number > 0, required), `dateStamp` (required; `format`, `start` `^[A-Z]{3}\.[0-9]{2} [0-9]{4}$`, `glitchYear` `^[0-9]{4}$`, `glitchFromStatic` ≥ 0, `glitchPercent` integer 0–100).
  - `puzzle.schema.json`: `clue` = null or `{ type, source (id), tool (tokens joined by +, design D9) }`, all required.
  - `data/types.ts`: `GameConfig.dateStamp`, `meters.tape.samplesPerSecond`, `PuzzleClue`. Fixture: the new keys, an area with interactables, a chain with clues.
  - Schema tests: a bad tool token, a missing `samplesPerSecond`, a bad `dateStamp.start`.
  - GDD §4b (glitch odds, night date) and §5 (10 samples per game second).
  - Done when: `pnpm validate:data` exits 0; the schema tests pass.
  - _Requirements: 2.3, 4.2, 5.2_

- [x] 2. Types, geometry and dual-state objects
  - `tape/types.ts`, `tape/geometry.ts`, `tape/objects.ts` (design §4, §5) and tests: string and object states, tape-only, live-only, neither, rect / circle / rects bounds, windows, `liveView` / `tapeView` / `isInteractive`.
  - Done when: tests pass.
  - _Requirements: 1.1–1.4_

- [x] 3. Config and date stamp
  - `tape/config.ts` (`tapeConfig`, `recordingCost`, `recordLimitSeconds`), `tape/stamp.ts`; `meters/time.ts` takes its record rates from `recordingCost` (D5).
  - Tests: cost per game second, limits by battery and tape, stamp text at 23:00, after midnight, on night 2, a glitched year, a 12 o'clock hour.
  - Done when: tests pass, existing time tests unchanged.
  - _Requirements: 2.2, 5.2_

- [x] 4. Recorder
  - `tape/deck.ts`, `tape/recorder.ts` (design §6).
  - Tests: 10 samples per game second over uneven ticks; only objects intersecting the viewfinder, tape state captured; audio cues; spans merge while the frame is the same; release closes with start, end, area and seen list; battery and tape run out mid-tick; a cassette change splits the clip; `firstSeen` once per entity; glitch rolls only at Static ≥ threshold and reproducible from the RNG state; closed clips are frozen; 0-sample clips dropped.
  - Done when: tests pass.
  - _Requirements: 2.1–2.6, 5.1, 5.2_

- [x] 5. Edits, exposure, sale view and offers
  - `tape/edit.ts`, `tape/exposure.ts`, `tape/price.ts` (design §7).
  - Tests: hide and cut change the edited view and leave spans equal; undo; burn removes clip, edits and marks; sold clips refuse trim, undo and burn; exposure per entity minute, facing only, once per entity per sample; categories of the sale view; `tapeOffers` equals `offer()` on the view, "won't buy" and the price drop included.
  - Done when: tests pass.
  - _Requirements: 3.1, 3.2, 5.3–5.5_

- [x] 6. Player and clue detection
  - `tape/player.ts`, `tape/clues.ts` (design §8).
  - Tests: each action; advance at 1×, ½, ¼, reverse, stopping at the ends; frame step; audio-only hides the picture; hidden entities and cuts skipped; every tool token; a clue found while advancing past a 1-sample span; `clueFound` once, marked at the sample; refused on an open or unknown clip.
  - Done when: tests pass.
  - _Requirements: 4.1–4.3_

- [x] 7. Property tests
  - `tape/tape.property.test.ts` with the properties (a)–(e) of design §11 at `numRuns: 200`.
  - Done when: they pass; any bug found is fixed in the kit with a regression unit test.
  - _Requirements: 6.1, 6.2_

- [x] 8. Run bridge
  - `run/tape-bridge.ts`; `RunState.tape`; `Clip.tapeId`; `record`, `trim`, `burn`, sales and `pruneDeck` wired (design §9). Export the tape module from `src/index.ts`.
  - Tests: a record makes one tape clip with the old economy values; an entity-kept trim hides the entity (exposure 0, category entity-trimmed) and costs the same time; burn and sale; prune after dawn and nerve 0; a record at Static ≥ 30 moves the RNG state the same way twice.
  - Done when: tests pass, including the existing run, scripted-run and property tests.
  - _Requirements: 2.1–2.5, 3.2, 5.3–5.5, 6.1_

- [x] 9. Playtest: tape column in the clip table
  - `playtest/panels/clips.ts`: a `tape` column per clip with samples, seen ids, glitched seconds and edits (from the deck, through kit functions only).
  - The e2e test checks the recorded clip shows its samples in the Van table.
  - Done when: `pnpm test:ui` passes.
  - _Requirements: 2.4, 5.3 (shown)_

- [x] 10. Final check and log
  - Run `pnpm typecheck`, `pnpm test`, `pnpm validate:data`, `pnpm check:kit-boundary`, `pnpm test:ui`.
  - Tick each requirement against a test; list anything not covered.
  - `packages/horror-kit/README.md`: the tape row. `docs/SPEC_QUEUE.md`: row 1 done. `docs/KIRO_USAGE.md`: a row for tape-core.
  - _Requirements: all_

## Coverage (task 10)

| Req | Test |
|---|---|
| 1.1–1.4 | `tape/objects.test.ts` |
| 2.1, 2.3–2.5 | `tape/recorder.test.ts` |
| 2.2 | `tape/config.test.ts` (rates), `run/area.test.ts` (meters paid by the run) |
| 2.6 | `recorder.test.ts` (frozen), property (a) |
| 3.1 | `tape/edit.test.ts` "exposure" (per entity minute, design D1) |
| 3.2 | `tape/edit.test.ts` `tapeOffers` (Static with the buyer multiplier), `run/tape-bridge.test.ts` (no Static at capture) |
| 4.1 | `tape/player.test.ts` "playback" |
| 4.2 | `tape/player.test.ts` "clue detection" |
| 4.3 | property (d) |
| 5.1 | `recorder.test.ts` (cassette change splits the clip) |
| 5.2 | `config.test.ts` (stamp text), `recorder.test.ts` (glitch), `tape-bridge.test.ts` (run RNG) |
| 5.3, 5.4 | `edit.test.ts`, `tape-bridge.test.ts` |
| 5.5 | `edit.test.ts` "tapeOffers", property (c) |
| 6.1 | property (e), `tape-bridge.test.ts` (same RNG state twice), the existing scripted-run replay |
| 6.2 | properties (a)–(d) |

Not covered by a test, by design: entity rules that add Static at capture (Req 3.2 "unless an entity rule says otherwise"; tape-core emits `firstSeen`, exploration applies the rule, D11); aiming the 2× zoom at an object (D10). Req 3.1 is met as "once per entity per sample, per minute" (D1), not "once per clip".
