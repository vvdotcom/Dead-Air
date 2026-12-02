# Requirements: tape-core

The live/tape dual reality. This is the heart of the game and lives in `packages/horror-kit/src/tape`. It has no Phaser dependency.

## Introduction

Every scene object can have a **live** state (what the player sees) and a **tape** state (what is really there). Recording captures the tape state of whatever is inside the viewfinder rectangle, with timestamps, into a **clip** on a **cassette**. The edit bay plays clips back with tools (pause, frame-step, reverse, slow, audio-only, zoom) and reveals **clues** that advance puzzle chains.

Source: `docs/GDD.md` §5, §6; data: `game.json` (meters.tape, meters.battery), `areas.json` (interactables live/tape), `puzzles.json`.

## Requirement 1: dual-state objects

**User story:** As a player, I want the world to look different on tape so that reviewing footage reveals the truth.

1. THE SYSTEM SHALL represent each scene object with an id, a live state and an optional tape state, loaded from area data.
2. WHEN an object has no tape state THE SYSTEM SHALL use its live state on tape.
3. WHEN an object has a tape state but no live state THE SYSTEM SHALL treat it as invisible and non-interactive in live view.
4. THE SYSTEM SHALL expose `liveView(t)` and `tapeView(t)` that return the visible objects at game time `t`.

## Requirement 2: recording

**User story:** As a player, I want to hold Record to film what is in my viewfinder.

1. WHILE the record input is held AND battery > 0 AND the cassette has minutes left THE SYSTEM SHALL record.
2. WHILE recording THE SYSTEM SHALL drain battery and tape minutes at the rates in `game.json` and add Noise at `noise.recordPerSecond`.
3. WHILE recording THE SYSTEM SHALL capture, at 10 samples per game second, the tape state of every object whose bounds intersect the viewfinder rectangle, plus the audio cues active at that moment.
4. WHEN recording stops THE SYSTEM SHALL close the clip with start time, end time, area id and the list of objects seen.
5. IF battery or tape reaches 0 WHILE recording THEN THE SYSTEM SHALL stop recording and close the clip.
6. THE SYSTEM SHALL never change a clip's captured samples after it is closed.

## Requirement 3: exposure

1. WHEN a captured sample contains an entity whose tape state is "facing the lens" THE SYSTEM SHALL add 1 exposure to the clip (at most once per entity per clip).
2. THE SYSTEM SHALL convert exposure to Static only when the clip is sold (rate: `game.json` `meters.static.exposureToStatic`, the only source of that number; the buyer's `staticMultiplier` in `economy.json` applies on top), never at capture time, unless an entity rule in `entities.json` says otherwise.

## Requirement 4: playback tools

1. THE SYSTEM SHALL provide play, pause, frame-step forward and back, reverse, slow (½ and ¼), audio-only and 2× zoom for any closed clip.
2. WHEN a clue's condition (`puzzles.json` clue.type + clue.source + clue.tool) is met during playback THE SYSTEM SHALL mark the clue found, emit `clueFound(stepId)`, and tag the clip timeline at that sample.
3. THE SYSTEM SHALL not mark a clue found by live observation alone.

## Requirement 5: cassettes and clips

1. THE SYSTEM SHALL track VHS-C cassettes (minutes from `game.json`, 30 in SP) and clips on them; a clip cannot span two cassettes.
2. THE SYSTEM SHALL burn the camcorder date stamp (`game.json` dateStamp) into every captured sample, using the game clock; WHEN Static ≥ `glitchFromStatic` THE SYSTEM SHALL replace the year with `glitchYear` on samples chosen by the run's seeded RNG (never `Math.random()`), so the same save replays the same glitches.
3. THE SYSTEM SHALL support **trim** as a separate edit on top of the clip (a list of hidden entity ids and cut ranges): playback, exposure and price use the edited view, while the captured samples stay unchanged. Undoing a trim removes the edit. **Burn** deletes the clip and its edits.
4. WHEN a clip has been sold THE SYSTEM SHALL not allow further trims or a burn of the sold version (the buyer has a copy).
5. THE SYSTEM SHALL compute a clip's sale price for each buyer in `economy.json` (a buyer that won't buy the clip returns no offer), apply the clock-based price drop, and report the Static it would add with that buyer's multiplier.

## Requirement 6: determinism and tests

1. THE SYSTEM SHALL be deterministic given a seed and an input log, so a recorded playthrough replays identically.
2. Property tests SHALL show: a closed clip's captured samples never change (trims included); trimming never increases exposure; price never goes negative; a clue cannot be found without playback.
