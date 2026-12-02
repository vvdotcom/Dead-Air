# Design: tape-core

Implements `requirements.md` (approved). Code lives in `packages/horror-kit/src/tape`: plain TypeScript, no Phaser, no ambient randomness or time. Numbers come from `games/dead-air/data` (D1–D12 below say which ones are new).

## 1. Overview

```mermaid
flowchart LR
  subgraph data[game data]
    game[game.json: meters.tape, dateStamp, meters.static]
    areas[areas.json: interactables]
    puzzles[puzzles.json: clue]
    economy[economy.json: buyers]
  end
  subgraph tape[horror-kit/src/tape]
    objects[objects.ts: dual state, liveView / tapeView]
    recorder[recorder.ts: recordTick]
    stamp[stamp.ts: date stamp, glitch]
    edit[edit.ts: trim, cut, undo, burn, sold lock]
    exposure[exposure.ts: exposure, saleView]
    price[price.ts: offers through economy/offers]
    player[player.ts: playback tools]
    clues[clues.ts: clue conditions]
  end
  econ[economy/offers.ts]
  run[run: record / trim / burn / sell]
  explore[row 4 exploration: every tick]
  bay[row 7 edit bay]
  areas --> objects --> recorder
  game --> recorder
  stamp --> recorder
  recorder --> edit --> exposure --> price --> econ
  puzzles --> clues
  player --> clues
  run --> recorder
  run --> edit
  explore -. recordTick .-> recorder
  bay -. usePlayer, trim, burn, tapeOffers .-> player
```

The tape module holds one plain-JSON value, the **deck**: closed clips, their edits, the open recording, found clues. Every function takes the deck and its inputs and mutates the deck in place (the run reducer already clones the run state before a Command). Nothing reads a clock, `Math.random` or Phaser.

## 2. Decisions

| # | Decision | Why |
|---|---|---|
| D1 | **Exposure is per minute, not per entity.** Exposure = Σ over entities of `meters.static.exposurePerEntityMinute` × (minutes of the edited clip in which that entity is seen facing the lens). An entity counts once per sample, however many of its objects are in frame. | Req 3.1 says "1 exposure per entity per clip"; `game.json` (`exposurePerEntityMinute: 1`, added by the playtest spec) and GDD §4 say 1 per minute. The JSON wins (product.md). "At most once per entity" survives as "once per entity per sample". The playtest's minute-based exposure stays exactly the same. |
| D2 | `meters.tape.samplesPerSecond: 10` in `game.json`. | Req 2.3 states 10; the number belongs in data. Samples are per **game** second. |
| D3 | `dateStamp.glitchPercent: 10` in `game.json` (**DRAFT**). One roll per game second of footage, applied to the 10 samples of that second, while Static ≥ `glitchFromStatic`. | Req 5.2 gives no odds. Per second (not per sample) keeps the glitch visible at playback speed and keeps clips small. |
| D4 | The stamp's date is `dateStamp.start` plus (night − 1) days and does not roll over at midnight. | GDD §4b shows `OCT.31 1996 / 2:14 AM` for night 1. |
| D5 | Rates are the existing ones: battery `drainPerSecond.recording` and noise `recordPerSecond` per **real** second (one time step), tape in game minutes. One function, `recordingCost`, turns game seconds into these costs; `meters/time.ts` uses it for its `record` activity, so the run and the recorder can't disagree. | Req 2.2; one rule in one place. |
| D6 | Samples are stored as **spans**: runs of identical samples (`{ from, count, seen, audio }`), and the stamp as runs of `[from, text]`. | 10 samples × 1,800 s = 18,000 samples per cassette. Spans keep a still shot to one entry, which matters for the 256 KB save limit (`game.json` `save.maxBytes`) and snapshots. |
| D7 | `recordTick` doesn't allocate while the frame doesn't change: it compares the objects in the viewfinder with the last span in place and only builds a new span when they differ. It accepts an `out` result to reuse. | performance.md rule 6: exploration calls it every frame. |
| D8 | A clip's category for the buyers is derived from its edited view (`saleView`): `kind` `main` / `banish` as given, with exposure 0 (their Static is the flat `economy.staticOnSell.mainFilmIt`, as in the playtest); otherwise `entity-kept` if any entity is still seen, `entity-trimmed` if the raw clip had one and the edits removed it, else `ordinary`. Minutes = edited samples / (samplesPerSecond × 60). The kit's `economy/offers.ts` prices that view; tape-core has no prices of its own. | Req 5.5 and the brief: reuse the playtest economy. |
| D9 | Clue `tool` is a `+`-joined list of tokens from a closed set: `play`, `pause`, `frame-step`, `slow-1/2`, `slow-1/4`, `reverse`, `audio`, `zoom`. The puzzle schema enforces it. Without `audio`, the clue `source` must be **seen** in the picture (and audio-only must be off); with `audio`, it must be **heard** (an audio cue whose `source` is the clue source). Clue `type` `audio-only` also needs audio-only mode on. | Req 4.2; covers every clue in `puzzles.json` (`pause`, `frame-step`, `slow-1/4`, `reverse+audio`, `audio`). |
| D10 | Zoom is a view setting (factor 1 or 2, centre in 0–1 frame coordinates). The `zoom` token only checks the factor. Aiming the zoom at an object is left to the edit bay (it would need the viewfinder rect per span). | No clue uses zoom yet. |
| D11 | Entity rules that cost Static at capture (`rule.filmStatic`) are not applied by tape-core. The recorder emits `firstSeen { clipId, of, sample }` once per entity per clip; the caller (exploration) applies the rule. | Req 3.2 "unless an entity rule says otherwise"; rules belong to the entity systems. |
| D12 | The playtest `record` Command keeps its shape. In the run, it now records a real tape clip whose frame holds the chosen entity (facing the lens, as GDD §5 says entities are on tape) or nothing; `trim` hides the entity through a tape edit; `burn` and sales go through the deck. The playtest clip table shows the tape columns. Cut ranges, undo and the playback tools get their buttons in edit-bay (row 7). | Brief item 3: the panel fits in one task; the tools need the edit-bay screen. |

## 3. Files

```
packages/horror-kit/src/tape/
  types.ts        Rect, Json, ObjectState, SceneObject, SeenObject, AudioCue, Span, TapeClip, TapeEdit, Recording, TapeDeck, TapeEvent
  geometry.ts     intersects, union, circleBounds
  objects.ts      objectsFromArea, liveView, tapeView, isInteractive
  config.ts       tapeConfig(game), recordingCost, recordLimitSeconds
  stamp.ts        stampDate, stampText, stampParts
  deck.ts         newDeck, clipById, spanAt, stampAt, sampleCount helpers
  recorder.ts     recordTick, stopRecording
  edit.ts         trim, undoTrim, burn, markSold, timeline, rawIndex
  exposure.ts     exposureOf, saleView
  price.ts        tapeOffers
  player.ts       openPlayer, usePlayer, frameAt
  clues.ts        clueSteps, parseTool, clueMet, detectClues
  *.test.ts       one per file
  tape.property.test.ts   fast-check properties (Req 6.2, 6.1)
packages/horror-kit/src/run/tape-bridge.ts       run ⇄ deck: recordClip, syncClip, pruneDeck
packages/horror-kit/schemas/game.schema.json     + meters.tape.samplesPerSecond, + dateStamp
packages/horror-kit/schemas/puzzle.schema.json   + clue {type, source, tool}
packages/horror-kit/src/data/types.ts            + GameConfig.dateStamp, meters.tape.samplesPerSecond, PuzzleClue
packages/horror-kit/src/__fixtures__/kit-data.ts + the new game keys, an area with interactables, a chain with clues
games/dead-air/data/game.json                    + meters.tape.samplesPerSecond: 10, dateStamp.glitchPercent: 10 (DRAFT)
games/dead-air/playtest/panels/clips.ts          + tape column
docs/GDD.md                                      §4 exposure, §4b date stamp, §5 sampling and tools
```

No file over about 300 lines. Exports go through `src/index.ts`.

## 4. Types (`types.ts`)

```ts
type Rect = readonly [x: number, y: number, w: number, h: number]   // pixels, as in data
type Json = null | boolean | number | string | readonly Json[] | { readonly [k: string]: Json }
interface ObjectState { readonly text?: string; readonly facingLens?: boolean; readonly [k: string]: Json | undefined }

interface SceneObject {             // what the scene holds right now (exploration builds these every tick)
  id: string                        // instance id, unique in the scene
  of: string                        // data id: interactable id or entity id (clues and trims match on this)
  entity: boolean
  bounds: Rect | null               // null: never inside the viewfinder
  live: ObjectState | null          // null: invisible and not interactive live (Req 1.3)
  tape: ObjectState | null          // null: the live state is what tape shows (Req 1.2)
  window?: readonly [from: number, to: number]   // game seconds; absent = always there
}
interface SeenObject { id: string; of: string; entity: boolean; state: ObjectState; bounds: Rect }
interface AudioCue { id: string; source: string | null }        // id = sound key; source = object `of`

interface Span { from: number; count: number; seen: SeenObject[]; audio: AudioCue[] }
type ClipKind = 'footage' | 'main' | 'banish'
interface TapeClip {                // closed: never changes again (Req 2.6)
  id: string; kind: ClipKind; cassetteId: string; areaId: string | null; night: number
  startSec: number; seconds: number; samples: number
  spans: Span[]; stamps: [from: number, text: string][]
  seen: string[]                    // `of` ids in capture order
  closedBy: 'released' | 'battery' | 'tape' | 'cassette-changed' | 'stopped'
}
type TapeEdit = { hide: string[] } | { cut: readonly [from: number, to: number] }   // raw sample indices, [from, to)
interface Recording { /* the open clip: same fields as TapeClip minus closedBy, plus cache for the stamp */ }
interface TapeDeck {
  clips: TapeClip[]; edits: Record<string, TapeEdit[]>; sold: string[]
  recording: Recording | null; found: string[]; marks: { clipId: string; stepId: string; sample: number }[]
  nextNo: number
}
type TapeEvent =
  | { type: 'clipClosed'; clipId: string; closedBy: TapeClip['closedBy'] }
  | { type: 'firstSeen'; clipId: string; of: string; sample: number }
  | { type: 'clueFound'; stepId: string; clipId: string; sample: number }
```

`window` lets an area say "this object exists from t to t′" (Req 1.4). Exploration usually changes states between ticks instead.

## 5. Dual-state objects (`objects.ts`, Req 1)

- `objectsFromArea(area)` turns `interactables` into `SceneObject`s: `of = id`, `entity = false`. A string state becomes `{ text }`; an object is copied. No `live` and no `tape` key: `live = {}`, `tape = null`. Only `tape`: `live = null`. Bounds: `rect`, else the box of `circle [cx, cy, r]`, else the union of `live.rects` and `tape.rects`, else null. Fields the kit doesn't read (`step`, `inspect`, `room`, `audio`) stay in the area data for the scene.
- `liveView(objects, t)` returns the objects present at `t` with a live state, as `{ id, of, entity, state, bounds }`.
- `tapeView(objects, t)` returns the same with `tape ?? live`, skipping objects with neither.
- `isInteractive(obj, t)` = present at `t` and `live !== null`.

## 6. Recording (`config.ts`, `recorder.ts`, `stamp.ts`, Req 2, 5.1–5.2)

`tapeConfig(game)` reads once: `samplesPerSecond`, `gameSecondsPerRealSecond`, `drainPerSecond.recording`, `noise.recordPerSecond`, `start.cassetteMinutes`, `meters.static.exposurePerEntityMinute`, `dateStamp`.

`recordingCost(cfg, gameSeconds)` = `{ battery: drain × s / rate, tapeMinutes: s / 60, noise: recordPerSecond × s / rate }` (tidied). `recordLimitSeconds(cfg, battery, tapeMinutes)` = the game seconds until either reaches 0.

```ts
interface RecordInput {
  dt: number                        // game seconds since the last tick
  clockSec: number                  // game clock at the start of the tick
  night: number; areaId: string | null
  held: boolean                     // the record input
  kind?: ClipKind                   // read when a clip opens; default 'footage'
  battery: number                   // camera pack before the tick
  cassette: { id: string; minutesLeft: number } | null
  viewfinder: Rect
  objects: readonly SceneObject[]
  audio: readonly AudioCue[]
  static: number
  rng: RngAlgorithm; rngState: number
}
interface RecordResult {
  recording: boolean
  seconds: number                   // game seconds recorded this tick
  cost: { battery: number; tapeMinutes: number; noise: number }   // the caller applies it (changeMeter / advance)
  rngState: number
  closed: TapeClip | null
  events: TapeEvent[]
}
recordTick(deck, input, cfg, out?): RecordResult
stopRecording(deck, reason): TapeClip | null          // scene change, nerve 0, phase change
```

`recordTick`:
1. Not held, or no cassette, or `minutesLeft ≤ 0`, or `battery ≤ 0`: close the open clip (`released`, `tape` or `battery`) and record nothing. A cassette id different from the open clip's closes it with `cassette-changed` and opens a new one on the new cassette (Req 5.1).
2. Otherwise open a clip if none is open (`id = tape-<nextNo>`, `startSec = clockSec`), then `s = min(dt, recordLimitSeconds(...))`.
3. Capture: `target = ceil(tidy((elapsed + s) × samplesPerSecond))`; samples `samples .. target − 1` all get this tick's frame. The frame is the tape state (`tape ?? live`) of every object present at `clockSec` whose bounds intersect the viewfinder (positive overlap; touching edges don't count), plus `audio`. If it equals the last span, that span's `count` grows; else a new span is pushed with copies of the states. Each entity seen for the first time in this clip emits `firstSeen`.
4. Stamp: for every new game second of footage, if `static ≥ glitchFromStatic`, roll `intBelow(rng, rngState, 100) < glitchPercent`; the second's text is `stampText(cfg, night, sec, glitched)`. A new stamp run starts only when the text changes.
5. `cost = recordingCost(cfg, s)`. If `s < dt`, the clip closes with `battery` or `tape` (Req 2.5).
6. Closing (Req 2.4, 2.6) copies the recording into a `TapeClip`, deep-freezes it, pushes it to `deck.clips`, emits `clipClosed`. A clip with 0 samples is dropped.

`stampText` follows `dateStamp.format` with the tokens `MMM`, `DD`, `YYYY`, `h`, `hh`, `mm`, `AM` (everything else is literal). `dateStamp.start` is `MMM.DD YYYY`; the date is start + (night − 1) days (D4), the time is `clock.start` + seconds. A glitched second prints `glitchYear` for `YYYY`.

## 7. Edits, exposure and price (`edit.ts`, `exposure.ts`, `price.ts`, Req 3, 5.3–5.5)

- `trim(deck, clipId, edit)` appends `{ hide: [...] }` or `{ cut: [from, to) }` (clamped to the clip, empty cuts refused). `undoTrim(deck, clipId)` removes the last edit. `burn(deck, clipId)` removes the clip, its edits and its clue marks (found steps stay found). `markSold(deck, clipId)`. Trim, undo and burn of a sold clip are refused with a reason (Req 5.4). All return `string | null` like the rest of the kit; none touch `clip.spans`.
- `timeline(clip, edits)` = kept raw ranges in order and their total `length`; `rawIndex(tl, pos)` maps an edited position to a raw sample.
- `exposureOf(clip, edits, cfg)` (D1): for each entity `of` not hidden, count kept samples of spans where an object of it is seen with `state.facingLens === true`; exposure = Σ tidy(`exposurePerEntityMinute` × count / (samplesPerSecond × 60)). Hiding and cutting only remove samples, so trimming can't raise it (Req 6.2).
- `saleView(clip, edits, cfg)` (D8) = `{ category, minutes, entityId, exposure }`, the fields of the economy `Clip`.
- `tapeOffers(deck, clipId, data, opts)` = for each buyer in `economy.json`, `{ buyerId, offer }` from `economy/offers.ts` `offer()` on the sale view: the "won't buy" reasons, the clock price drop and the Static with the buyer's `staticMultiplier` all come from there (Req 5.5). Static is applied only by a sale (`economy/sales.ts`), never at capture (Req 3.2).

## 8. Playback and clues (`player.ts`, `clues.ts`, Req 4)

```ts
interface Player {
  clipId: string; pos: number           // edited position, fractional while playing slow
  playing: boolean; direction: 1 | -1; speed: 1 | 0.5 | 0.25
  audioOnly: boolean; zoom: 1 | 2; zoomCentre: readonly [number, number]
  stepped: boolean                      // the last move was a frame step
}
type PlayerAction =
  | { type: 'play' } | { type: 'pause' } | { type: 'reverse' }
  | { type: 'slow'; speed: 0.5 | 0.25 } | { type: 'step'; by: 1 | -1 }
  | { type: 'audioOnly'; on: boolean } | { type: 'zoom'; factor: 1 | 2; centre?: readonly [number, number] }
  | { type: 'seek'; pos: number } | { type: 'advance'; seconds: number }
usePlayer(deck, player, action, env: { cfg; steps: ClueStep[] }): { reason: string | null; events: TapeEvent[] }
frameAt(deck, player): { raw: number; stamp: string; seen: SeenObject[]; audio: AudioCue[]; zoom; zoomCentre }
```

- `play`: playing forward at 1×. `reverse`: playing backwards at 1×. `slow`: playing at ½ or ¼ in the current direction. `pause`. `step`: pause and move one edited sample. `advance { seconds }` moves `seconds × samplesPerSecond × speed × direction` while playing and pauses at either end. Playback works on the edited timeline only, on closed clips only.
- `frameAt`: the sample at the position, without hidden entities, with `seen = []` in audio-only mode.
- `clueSteps(puzzle)` lists `{ stepId, type, source, tool: Token[] }` for steps with a clue. `clueMet(step, player, frame)` per D9. After every action, `detectClues` checks the steps not yet found: on the current frame after `pause`, `step`, `seek`, `audioOnly`, `zoom`; on every span crossed (from the old to the new position) during `advance`, so a short clue can't be skipped. A match adds the step to `deck.found`, adds `{ clipId, stepId, sample }` to `deck.marks` and emits `clueFound` (Req 4.2).
- Nothing else writes `found`: the recorder, `liveView` and the edits have no path to it (Req 4.3).

## 9. The run bridge (`run/tape-bridge.ts`, D12)

- `RunState.tape: TapeDeck` (`newDeck()` in `initialState`). The economy `Clip` gains `tapeId?: string`.
- `record` handler: after `advance` has paid the steps (unchanged), `recordClip` runs one `recordTick` with `dt` = the recorded game seconds, the battery and cassette **before** the record, a full-frame viewfinder `[0, 0, 1, 1]`, and either nothing or the chosen entity `{ of: entityId, entity: true, bounds: [0, 0, 1, 1], live: null, tape: { facingLens: true } }`, then closes the clip. It takes and returns `state.rngState` (glitch rolls). The economy clip's category, minutes and exposure come from `saleView`, so they equal the old values (10 min of entity-kept → 6,000 samples → exposure 10). The record log line adds `samples` and the glitched seconds, with `src` `game#/meters/tape/samplesPerSecond` and `game#/dateStamp/glitchPercent`.
- `trim` on a clip with a tape: `trim(deck, tapeId, { hide: <entities seen> })` then `syncClip` (category `entity-trimmed`, exposure 0). `burn` calls the deck's `burn`; a sale calls `markSold`.
- After every accepted Command the reducer runs `pruneDeck(state)`: a deck clip that is neither sold nor referenced by `state.clips` is gone (lost at dawn, confiscated, dropped at nerve 0).
- `meters/time.ts` takes its `record` battery and noise per step from `recordingCost` (D5).
- Save-load (row 9b) must add `state.tape` to the save state; spans keep it small (D6).

## 10. For the next specs

- **Exploration (row 4)** calls `recordTick(deck, input, cfg, out)` every frame with the viewfinder rect from the facing, `objects` = `objectsFromArea(area)` with the current states plus the entities on screen, and the active audio cues. It applies `out.cost` through `changeMeter`, stores `out.rngState`, handles `firstSeen` with the entity's rule, and calls `stopRecording` on a screen change. `liveView` / `tapeView` drive what the live camera and the tape pass draw; `isInteractive` gates the use key.
- **Edit bay (row 7)** keeps a `Player` per open clip and turns buttons into run Commands that call `usePlayer`, `trim` (hide or cut), `undoTrim`, `burn` and `tapeOffers`. Timeline markers come from `deck.marks`; `clueFound` advances the chain. The clip list reads `saleView`.
- **Viewfinder shot (row 6)** records with `kind: 'main'` or `'banish'`.

## 11. Testing

| Kind | File | What |
|---|---|---|
| Unit | `tape/*.test.ts` | every public function on the fixture (generic ids only) |
| Schema | `data/schemas.test.ts` | a bad clue tool token, a missing `samplesPerSecond`, a bad `dateStamp.start` |
| Data | `games/dead-air/test/data.test.ts` (existing) | `game.json` and `puzzles.json` validate |
| Properties | `tape/tape.property.test.ts` (fast-check, `numRuns: 200`) | Req 6.2: (a) a closed clip's JSON is unchanged after any sequence of record ticks, trims, cuts, undos, burns of other clips, sales and player actions; (b) exposure after any trim sequence ≤ exposure before; (c) every `tapeOffers` offer has cents ≥ 0 and staticAdded ≥ 0; (d) a sequence without player actions never adds to `found`. Req 6.1: (e) the same inputs from the same RNG state give equal deck JSON and RNG state |
| Run | `run/tape-bridge.test.ts`, existing run tests | record makes a tape clip with the same economy values as before; trim hides; burn and prune; sale locks |
| UI | `playtest/e2e/playtest.spec.ts` | the van clip table shows samples, seen and edits for the recorded clip |

## 12. Risks

- Glitch rolls now move `state.rngState` when recording at Static ≥ 30, so a playtest export from before this spec replays differently after it. The data hash already flags old exports.
- `structuredClone`/JSON cloning unfreezes clips inside the run state. The API never writes a closed clip, and property (a) checks it.
