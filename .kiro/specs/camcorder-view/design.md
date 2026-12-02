# Design: camcorder-view

Implements `requirements.md` (draft for review). Numbers in this document are quoted from `games/dead-air/data`, the theme, `anims.json`, the fonts, `docs/ART_BIBLE.md`, the concept frames or the steering. Every new value is listed in §11 with its source; values marked DRAFT have no source and need the human's confirmation. Code reads all of them from data.

## 1. Overview

```mermaid
flowchart LR
  subgraph kit [packages/horror-kit/src, no Phaser]
    ramps[render/ramps.ts<br/>parseRamps, colourTable]
    light[render/light.ts<br/>pools, packPools, poolHit]
    ref[render/camcorder-ref.ts<br/>reference remap on RGBA buffers]
    osd[render/osd.ts<br/>buildOsd -> OsdModel]
    vhs[render/vhs.ts<br/>staticLevel, tapeFx]
    spot[meters/signal.ts<br/>+ spotAt]
    oin[run/osd-input.ts<br/>osdInput from RunState]
    live[run/live-record.ts<br/>tick record, canRecord, close]
    lclock[run/live-clock.ts<br/>real seconds -> steps]
  end
  subgraph game [games/dead-air/src, Phaser 4.2.1]
    filt[stage/camcorder-filter.ts<br/>Controller + RenderNode + GLSL]
    cam[stage/camcorder.ts<br/>mountCamcorder: filter, cameras, layers]
    osdd[stage/osd-draw.ts]
    fx[stage/tape-fx.ts]
    sb[scenes/sandbox.ts]
    sbr[scenes/sandbox-run.ts]
    sbb[scenes/sandbox-backgrounds.ts]
  end
  sb --> cam & sbr & sbb
  cam --> filt & osdd & fx
  filt --> ramps & light
  osdd --> osd
  fx --> vhs
  sbr --> lclock & live & oin
  oin --> spot
  ref -. same rules, tested .- filt
```

The kit holds every rule as pure TypeScript: the ramps and the colour table, the pool geometry and the uniform packing, the reference renderer, the OSD model, the tape FX schedule, the live clock and held recording. The game glue owns the Phaser objects: one camera filter, an OSD camera, the fx sprites and the BitmapTexts. The scenes hold no numbers and no colours.

## 2. Phaser 4 APIs (Context7 `/phaserjs/phaser/v4.2.1` and the installed 4.2.1 source)

| Need | API | Source |
|---|---|---|
| Custom filter | A Controller `class X extends Phaser.Filters.Controller { constructor(camera) { super(camera, 'FilterX') } }` and a RenderNode `class FilterX extends Phaser.Renderer.WebGL.RenderNodes.BaseFilterShader { constructor(manager) { super('FilterX', manager, null, fragmentSource, additions) } }`. Register once in `create`: `if (!renderer.renderNodes.hasNode('FilterX')) renderer.renderNodes.addNodeConstructor('FilterX', FilterX)`. Filters take a fragment shader only; the vertex shader supplies `outTexCoord`. | Phaser 4 Shader Guide, "Authoring Filters" |
| Extra texture | `setupTextures(controller, textures)`: `textures[0]` is the input; put ours in `textures[1]` (a `glTexture`, as `FilterBlend` does with `textures.getFrame(key).glTexture`), and set the sampler uniform to 1 in `setupUniforms`. | `src/renderer/webgl/renderNodes/filters/FilterBlend.js`, `src/filters/Blend.js` |
| Uniforms | `this.programManager.setUniform(name, value)` in `setupUniforms`. Arrays: WebGL reports `name[0]` with `size > 1`, and `_processUniformRequest` writes them with `uniform*v`, so `setUniform('uPalette[0]', Float32Array(48))` sets a `vec3[16]`. Values are compared before upload, so unchanged arrays cost nothing. | `src/renderer/webgl/wrappers/WebGLProgramWrapper.js` 390–550 |
| GLSL dialect | GLSL ES 1.00 (`precision highp float`, `texture2D`, `gl_FragColor`, `varying vec2 outTexCoord`), as the built-in filters use. Uniform arrays may be indexed only by loop indices, so the ramp lookups (indexed by a computed palette index) read a texture, and the palette search (loop index) reads a uniform array. | `src/renderer/webgl/shaders/FilterGradientMap-frag.js` |
| Camera filters | `camera.filters.internal` (applied before the camera transform, covers the camera region, cheaper) and `camera.filters.external` (screen space, full screen). We use `internal`. `FilterList.add(controller)`, `remove`, `controller.setActive(bool)`. | skill `filters-and-postfx` |
| Colour table texture | `this.textures.addUint8Array(key, data, width, height)` (RGBA bytes, `data.length / 4 === width × height`). With `pixelArt: true` it is sampled NEAREST. Created once per scene start, removed on shutdown. | `src/textures/TextureManager.js` 1230 |
| Bitmap fonts | `load.bitmapFont(key, pngUrl, xmlUrl)`, `add.bitmapText(x, y, key, text, size)`, `setCharacterTint(start, length, Phaser.TintModes.MULTIPLY, colour)` (WebGL). The glyphs are white, so a multiply tint gives the palette colour exactly. | skills `loading-assets`, `text-and-bitmaptext` |

Built-in filters considered and rejected: `GradientMap` maps brightness onto a ramp and `Quantize` reduces to evenly spaced levels. Neither can step a colour along a per-key ramp inside a pool, and both blend colours off the palette. Pre-made mono copies of each background were also rejected: they double background memory and can't show runtime pools. The R8 palette-index textures in `performance.md` stay optional ("only if `test:perf` fails the texture budget").

Phaser's `Controller.getPaddingCeil` allocates a `Rectangle` per run. That is inside Phaser, not our `update()`; task 10 records it if the heap profile shows it.

Task 5 reads `BaseFilterShader.run` and the internal-filter drawing context to confirm the y direction of `outTexCoord` relative to scene pixels. The e2e pool probe (task 6) fails if it is wrong.

**Findings (task 5, Phaser 4.2.1).** (1) In the internal camera filter, `outTexCoord.y` runs bottom-up: scene row y is `(1 − outTexCoord.y) × height` (`FLIP_Y` in `stage/camcorder.ts`). The e2e test compares a 340×720 strip of the canvas with `remapReference` on the PNG, pixel for pixel; with the flip off it fails on 137,198 pixels (the scanline rows swap). (2) `textures.addUint8Array` uploads with `UNPACK_FLIP_Y` (`TextureSource.flipY`, default true), so data row 0 of the colour table is at v = 1. The first run drew every pixel from the RED row; the shader now reads the source's `flipY` (`uTableFlipY`).

## 3. Repository layout (new and changed files)

```
packages/horror-kit/
  themes/vhs-1996.json            + ramps (§4.1)
  schemas/theme.schema.json       + ramps
  schemas/game.schema.json        + camcorder, sandbox.backgrounds/seed/call/debug, boot.fonts; light pool $def
  src/render/palette.ts           Theme gains ramps (parse through ramps.ts)
  src/render/ramps.ts (+ test)    RAMP_IDS, parseRamps, colourTable
  src/render/light.ts (+ test)    LightPool, packPools, poolHit
  src/render/camcorder-ref.ts (+ test)  remapReference
  src/render/osd.ts (+ test)      OsdConfig, OsdInput, OsdModel, buildOsd, tapeCounter, splitStamp
  src/render/vhs.ts (+ test)      TapeFxConfig, staticLevel, tapeFx
  src/render/themes.test.ts       every themes/*.json against theme.schema.json (Ajv)
  src/meters/signal.ts (+ test)   + spotAt
  src/run/commands.ts             tick.record?, debugMeter
  src/run/live-clock.ts (+ test)  newLiveClock, stepLiveClock
  src/run/live-record.ts (+ test) canRecord, liveRecordStep, closeLiveRecording
  src/run/tape-bridge.ts          listTape split out of recordClip
  src/run/van.ts, debug.ts, reducer.ts, state.ts   tick with record, debugMeter, close before other Commands, recRefused
  src/run/osd-input.ts (+ test)   osdInput
  src/data/types.ts               SignalSpot.rect, CamcorderConfig
  src/index.ts                    + exports
games/dead-air/
  data/game.json                  + camcorder, sandbox.backgrounds/seed/call/debug, boot.fonts, boot.sheets + fx
  src/stage/camcorder-filter.ts   CamcorderFilter (Controller), FilterCamcorder (RenderNode), GLSL
  src/stage/camcorder.ts          mountCamcorder(scene, opts): Camcorder
  src/stage/osd-draw.ts           OsdView: draws an OsdModel with Graphics + BitmapText
  src/stage/tape-fx.ts            TapeFxView: fx-tracking band, fx-static overlay, bursts
  src/scenes/boot.ts              + fonts
  src/scenes/sandbox.ts           thin: walker, keys, mounts camcorder, run and backgrounds
  src/scenes/sandbox-run.ts       SandboxRun: kit run, live clock, dispatch, threshold watch
  src/scenes/sandbox-backgrounds.ts  load / show / unload a Sandbox background
  src/scenes/keys.ts              + T, B, 1, 2 (native keydown codes)
  src/dev/test-hook.ts            version 2: + camcorder(), run()
  test/assets.test.ts             Sandbox backgrounds, fonts, fx sheets in the Boot set
  test/cross-checks.test.ts       Sandbox backgrounds match areas.json; pools ≤ maxPools
  test/e2e/sandbox.spec.ts        + live palette check, pool probe, REC, view, background, Static burst
  test/e2e/palette-shot.ts        decode a canvas screenshot (pngjs), count colours outside a set
  test/e2e/perf-sandbox.spec.ts   on-demand frame-time report (task 10), not part of test:smoke
  playtest/debug/debug-panel.ts   + "REC held" toggle
  playtest/shell/tick-loop.ts     tick carries record
docs/GDD.md                       §4, §4a, §5 notes
```

Every file stays under about 300 lines. Relative imports carry `.ts`.

## 4. Kit: ramps, colour table, pools and the reference renderer

### 4.1 Theme ramps (`vhs-1996.json`, DRAFT tables)

Palette order (index 0–15): K D1 D2 D3 D4 D5 T1 T2 C1 C2 R0 R1 R2 R3 A0 A1. The tables are content, so they live in the theme, not in code.

| From | live | LIGHT | DARK | HEAD | SODIUM | RED |
|---|---|---|---|---|---|---|
| K | K | D1 | K | D3 | D2 | R0 |
| D1 | D1 | D2 | K | D4 | D3 | R0 |
| D2 | D1 | D3 | D1 | D5 | A0 | R0 |
| D3 | D3 | D4 | D2 | T1 | A0 | R1 |
| D4 | D3 | D5 | D3 | T2 | A0 | R1 |
| D5 | D5 | T1 | D4 | C1 | A1 | R2 |
| T1 | T1 | T2 | D5 | C1 | A1 | R2 |
| T2 | T2 | C1 | T1 | C2 | A1 | R3 |
| C1 | C1 | C2 | T2 | C2 | C1 | R3 |
| C2 | C2 | C2 | C1 | C2 | C2 | C2 |
| R0 | D1 | R1 | K | R1 | R1 | R1 |
| R1 | D5 | R2 | R0 | R2 | R2 | R2 |
| R2 | D5 | R3 | R1 | R3 | R2 | R3 |
| R3 | T1 | R3 | R2 | R3 | R3 | R3 |
| A0 | D5 | A1 | D3 | A1 | A1 | R1 |
| A1 | T2 | A1 | A0 | A1 | A1 | R3 |

- `mono`: `K D1 D3 D5 T1 T2 C1 C2` (ART_BIBLE, Two capture modes).
- `live` is the mono colour with the nearest Rec. 601 luma (ties go to the darker step). The derivation is only how the table was drafted; the kit reads the table.
- `LIGHT` is one step up the neutral ramp and up within red and amber. `DARK` is one step down. `HEAD` is two neutral steps up (cold white). `SODIUM` pulls neutrals onto the amber pair (amber is only for sodium light). `RED` pulls neutrals onto the red ramp (red glow means danger).

### 4.2 `render/ramps.ts`

```ts
export const RAMP_IDS = ['live', 'LIGHT', 'DARK', 'HEAD', 'SODIUM', 'RED'] as const;
export type RampId = (typeof RAMP_IDS)[number];
export type LightRampId = Exclude<RampId, 'live'>;
export interface Ramps { mono: readonly string[]; maps: Readonly<Record<RampId, Readonly<Record<string, string>>>> }
export function parseRamps(json: unknown, paletteKeys: readonly string[], file?: string): Ramps   // Req 1.1, 1.2
export interface ColourTable { width: 16; rows: number; pixels: Uint8Array; row: Readonly<Record<RampId, number>>; palette: Float32Array /* 48, 0..1 */ }
export function colourTable(theme: Theme): ColourTable                                            // Req 1.3
```

Row 0 holds the palette colours (RGB, alpha 255). Row `1 + k` holds, for ramp `RAMP_IDS[k]`, the target palette index in the red byte (0–15), 0 in green and blue, alpha 255. `palette` is the same colours as floats for the shader's `uPalette` uniform. `parseTheme` calls `parseRamps` when `ramps` is present; `Theme.ramps` is `Ramps | null`. `colourTable` throws `theme "<name>" has no ramps` when it is null; the game shows that as the boot error (Req 1.5).

### 4.3 `render/light.ts`

```ts
export type PoolShape =
  | { circle: readonly [cx: number, cy: number, r: number] }
  | { rect: readonly [x: number, y: number, w: number, h: number] }
  | { cone: { x: number; y: number; angleDeg: number; halfAngleDeg: number; length: number } };
export type LightPool = PoolShape & { ramp: LightRampId; strip?: number /* 0..4, default 0 */ };
export const POOL_FLOATS = 8;  // two vec4 per pool
export function packPools(pools: readonly LightPool[], table: ColourTable, max: number, out: Float32Array): number
export function poolHit(pool: LightPool, x: number, y: number): boolean
```

`poolHit` tests the pixel centre `(x + 0.5, y + 0.5)`. It computes `d`, the distance inside the edge: circle `r − dist`; rect the smallest distance to the four sides; cone `min(length − dist, dist × (halfAngle − |angle difference|))`, with angles in radians. The pixel is hit when `d ≥ 0`, and when `d < strip` only if `(x + y)` is even (Req 4.3). `packPools` writes, per pool, `A = (shape 0|1|2, x, y, r | w | length)` and `B = (h | angleRad, halfAngleRad, table row of the ramp, strip)` into `out`, returns the count (at most `max`), and allocates nothing. The shader computes the same `d`.

### 4.4 `render/camcorder-ref.ts`

```ts
export type View = 'live' | 'tape';
export interface RemapOptions { view: View; scanlinePeriod: number; scrollX: number; scrollY: number }
export function nearestIndex(table: ColourTable, r: number, g: number, b: number): number
export function remapReference(src: Uint8Array, w: number, h: number, table: ColourTable,
  pools: readonly LightPool[], opts: RemapOptions, out: Uint8Array): void
```

Per pixel `(x, y)`, in this order (the shader does the same):

1. `p = nearestIndex(colour)`: smallest squared RGB distance, first index on a tie.
2. For each pool in order: if `poolHit(pool, x + scrollX, y + scrollY)`, `p = ramp[p]`.
3. Live: `p = live[p]`.
4. If `y mod scanlinePeriod === scanlinePeriod − 1`: `p = DARK[p]`, then in live `p = live[p]` (Req 2.2).
5. Write `palette[p]` with alpha 255.

This is the definition of the filter. The kit tests cover each step on small buffers; the e2e probe (task 6) checks one GPU pixel against it.

## 5. Kit: OSD model, tape FX and signal spots

### 5.1 `render/osd.ts`

```ts
export interface OsdInput {
  view: View; recording: boolean;
  battery: number; batteryMax: number; tapeLeft: number; cassetteMinutes: number;
  nerve: number; nerveMax: number; bars: number;
  stamp: string; stampGlitched: boolean;
}
export interface OsdModel {
  view: View; rec: boolean; counter: string; tapeText: string; batteryPx: number; batteryLow: boolean;
  nerveCells: number; nerveMax: number; bars: number; barsMax: number; signalText: string; noService: boolean;
  stampTime: string; stampDate: string; yearAt: number /* index of the year in stampDate, -1 if not glitched */;
}
export function newOsdModel(): OsdModel
export function buildOsd(input: OsdInput, cfg: OsdConfig, out: OsdModel): boolean   // true when anything changed
export function tapeCounter(secondsUsed: number): string                           // 134 → '0:02:14'
export function splitStamp(stamp: string, separator: string): [date: string, time: string]
```

- `counter` = `tapeCounter(floor((cassetteMinutes − tapeLeft) × 60))`, the cassette time used (concept 10a: `0:02:14`).
- `tapeText` = `<floor(tapeLeft)> <labels.min>`. `batteryPx` = `floor(innerWidth × battery / batteryMax)`, inner width = battery rect width − 2 × inset.
- `nerveCells` = `floor(nerve)`, `nerveMax` = `meters.nerve.max`.
- `bars` is clamped to `barsMax` (`osd.signal.bars`). `signalText` = `<bars> <labels.bars>`, or `labels.noService` with `noService = true` at 0 bars.
- `stamp` is split on `osd.stamp.separator`: the format is `MMM.DD YYYY / h:mm AM`, so the date comes first and the OSD draws the time above it. `yearAt` is the index of `dateStamp.glitchYear` in the date when `stampGlitched`, else −1.
- `buildOsd` compares each field before writing it and only builds strings when a number changed. It runs after a Command, a location change or a view change, never per frame (Req 5.5).

### 5.2 `run/osd-input.ts`

```ts
export function osdInput(state: RunState, ctx: RunContext, location: Location, view: View, out: OsdInput): OsdInput
```

It reads `meterValue` for battery, tape and Nerve, the bounds for the maxima, `start.cassetteMinutes`, `barsAt(location, state, data).bars` and `state.tape.recording`. The stamp, while recording, is the text of the open recording's last stamp run (`StampRun = [from, text]`). It counts as glitched when it differs from `stampText(cfg, night, sec, false)` at that run's second, `sec = startSec + from / samplesPerSecond`. When not recording, the stamp is `stampText(cfg, night, clockSec, false)`.

### 5.3 `render/vhs.ts`

```ts
export interface TapeFxConfig { trackingPxPerSecond: number; trackingAlpha: number; staticAlphaByLevel: readonly number[]; burstAlpha: number; burstSeconds: number }
export interface TapeFx { staticAlpha: number; trackingVisible: boolean; trackingY: number; burst: boolean }
export function staticLevel(value: number, thresholds: readonly { at: number }[]): number   // thresholds with at ≤ value
export function tapeFx(tSec: number, view: View, level: number, burstLeft: number, reduceFlashing: boolean,
  bandHeight: number, screenHeight: number, cfg: TapeFxConfig, out: TapeFx): TapeFx
```

- `burst` = `burstLeft > 0 && !reduceFlashing`. When `burst`, `staticAlpha = burstAlpha` in either view.
- Otherwise, in tape view, `staticAlpha = staticAlphaByLevel[min(level, length − 1)]`; in live view it is 0.
- `trackingVisible` = tape view and not `reduceFlashing`. `trackingY = (tSec × pxPerSecond) mod (screenHeight + bandHeight) − bandHeight`, so the band rolls down and wraps.
- The function is pure and allocation-free. The scene owns `burstLeft`.

### 5.4 `meters/signal.ts`: `spotAt`

```ts
export function spotAt(area: Area, x: number, y: number): string | null   // `where` of the first signal spot whose rect holds (x, y)
```

`SignalSpot` gains `rect?: readonly number[]`, which `areas.json` already has. The Sandbox calls it with the player's feet pixel `(x, groundY − 1)`. A hit gives the location `{ kind: 'spot', spot: where }`, a miss `{ kind: 'area', spot: null }`, and the highway background `{ kind: 'highway', spot: null }`. The location is passed to `barsAt`; the run's own `location` is not changed (the walk Commands own it).

## 6. Kit: the live clock and held recording

### 6.1 `run/live-clock.ts`

```ts
export interface LiveClock { acc: number; held: number }
export interface LiveStep { step: boolean; record: boolean }
export function newLiveClock(): LiveClock
export function stepLiveClock(c: LiveClock, dtReal: number, recordHeld: boolean, heldFraction: number, out: LiveStep): LiveStep
```

One step is one real second (`clock.gameSecondsPerRealSecond` game seconds, as in 0p). A `dt` that is NaN or negative counts as 0. `acc = min(acc + dt, 1)`, so a long frame or a wake from sleep gives at most one step. `held` adds `dt` while Record is down, capped by the same rule. When `acc ≥ 1`: `step = true`, `record = held ≥ heldFraction`, and both counters reset to 0. It allocates nothing.

### 6.2 Commands

- `tick { steps: int; record?: boolean }`. `record` is optional, so old logs and the playtest replay stay valid. `COMMAND_FIELDS` gets an `optionalBoolean` field type.
- `debugMeter { meter: MeterId; amount: number }`, allowed in any phase. It calls `changeMeter(state, meter, amount, ['debug'], 'debug', ctx, log)`, so clamping, the `meter` entry and the `threshold` entries are the normal ones (Req 8.4). New field type `meter`.

### 6.3 `run/live-record.ts`

```ts
export function canRecord(state: RunState, ctx: RunContext): string | null
export function liveRecordStep(state: RunState, steps: number, ctx: RunContext, log: Log): void
export function closeLiveRecording(state: RunState, reason: CloseReason, ctx: RunContext, log: Log): void
```

- `canRecord` returns the refusal reason or null. It refuses outside the `area` phase, with no cassette in the camera, at battery 0, or when the tape has less than one step left (the same checks as the `record` handler, `run/area.ts` 44–48).
- `liveRecordStep` uses the `record` handler's charge. It calls `advance(state, { steps, activity: 'record', totals: { tape: −steps × rate / 60 }, reason: 'live record', src: [meters.tape] })`. It then calls `recordTick(state.tape, { held: true, dt: stepsDone × rate, clockSec: start, battery: Infinity, cassette: { id, minutesLeft before }, viewfinder: FULL_FRAME, objects: [], audio: [], static, rng, rngState })` and stores `rngState`. The meters are already paid, so the recorder gets an unlimited battery, as `recordClip` does. If `advance` stopped on battery or tape, or the tape is now 0, it closes the recording with that reason.
- `closeLiveRecording` calls `stopRecording(state.tape, reason)`. If a clip closed, it lists the clip with `listTape(state, tape, ctx, log)`, which is the second half of today's `recordClip` (`clipForSale` → `addClip` → the `info` entry). `recordClip` calls `listTape` too, so both paths list clips the same way (Req 6.5).
- The tick handler: with `record` true and `canRecord` null, it runs `liveRecordStep` and sets `state.recRefused = null`. Otherwise it closes any open recording ('released'). If `record` was asked and refused, it logs `info` `record refused: <reason>` only when `state.recRefused` differs from the reason, then stores the reason (Req 6.6). Then it runs the passive `advance`.
- The reducer, after the phase check and before the handler, closes an open recording ('stopped') for every Command except `tick` with `record: true`, `note` and `debugMeter`. A refused Command returns the old state, so it closes nothing. `enterPhase` also closes it ('stopped'), which covers halts and phase changes (Req 6.5).
- `RunState` gains `recRefused: string | null` (null in `initialState`).
- Objects and the viewfinder are empty for now. Row 4 (exploration) passes the viewfinder rect and the scene objects; until then held clips contain no seen objects and are `ordinary` footage.

Replay (Req 6.7): the open recording, `recRefused` and `rngState` are in `RunState`, and every input is a Command, so `runAll` reproduces them. The tests run a held recording through `runAll` twice and compare the states.

### 6.4 Playtest (Req 6.8)

`tick-loop.ts`: `TickHost.tick(steps, record)`; the loop passes `this.recordHeld`. `debug-panel.ts`: a "REC held" checkbox next to the speed buttons sets it. With REC held and speed 1, each tick is `tick { steps, record: true }`. The playtest batches ticks every 250 ms, so one tick can carry several steps, and `liveRecordStep` takes `steps`. The Van/Sell clip table and the log already show the clip and its costs. `pnpm test:ui` gets one case: speed 1, REC held for 2 s, then a clip in the table.

## 7. Game: the camcorder filter (`stage/camcorder-filter.ts`)

```ts
export class CamcorderFilter extends Phaser.Filters.Controller {
  view: View; scanlinePeriod: number; scrollX: number; scrollY: number;
  readonly pools: Float32Array; poolCount: number;     // filled by packPools
  readonly palette: Float32Array;                      // ColourTable.palette
  tableTexture: Phaser.Renderer.WebGL.Wrappers.WebGLTextureWrapper;
  constructor(camera: Phaser.Cameras.Scene2D.Camera, tableKey: string, table: ColourTable, maxPools: number)
}
export function registerCamcorderFilter(scene: Phaser.Scene, maxPools: number): void
```

The RenderNode `FilterCamcorder` passes `#define MAX_POOLS <maxPools>` as a `fragmentHeader` addition (from data). `setupTextures` puts the colour table in unit 1. `setupUniforms` sets `uTable` (1), `uTableRows`, `uRows` (the six ramp rows), `uPalette[0]`, `uPoolA[0]`, `uPoolB[0]`, `uPoolCount`, `uLive`, `uScanPeriod`, `uScroll` and `uResolution` (from the drawing context). Fragment shader outline:

```glsl
#pragma phaserTemplate(shaderName)
precision highp float;
#pragma phaserTemplate(fragmentHeader)
uniform sampler2D uMainSampler; uniform sampler2D uTable;
uniform vec3 uPalette[16]; uniform vec4 uPoolA[MAX_POOLS]; uniform vec4 uPoolB[MAX_POOLS];
uniform float uPoolCount, uLive, uScanPeriod, uTableRows; uniform vec2 uScroll, uResolution;
uniform float uRowLive, uRowDark;            // table rows
varying vec2 outTexCoord;
float lookup(float row, float p) { return floor(texture2D(uTable, vec2((p + 0.5) / 16.0, (row + 0.5) / uTableRows)).r * 255.0 + 0.5); }
void main() {
  vec3 c = texture2D(uMainSampler, outTexCoord).rgb;
  float p = 0.0; float best = 1e9;
  for (int i = 0; i < 16; i++) { vec3 d = c - uPalette[i]; float e = dot(d, d); if (e < best) { best = e; p = float(i); } }
  vec2 px = floor(outTexCoord * uResolution);   // y direction confirmed in task 5
  for (int i = 0; i < MAX_POOLS; i++) { if (float(i) >= uPoolCount) break; if (hit(uPoolA[i], uPoolB[i], px + uScroll)) p = lookup(uPoolB[i].z, p); }
  if (uLive > 0.5) p = lookup(uRowLive, p);
  if (mod(px.y, uScanPeriod) == uScanPeriod - 1.0) { p = lookup(uRowDark, p); if (uLive > 0.5) p = lookup(uRowLive, p); }
  // Row 0 of the table holds the colours: GLSL ES 1.00 can't index uPalette with the computed p.
  gl_FragColor = vec4(texture2D(uTable, vec2((p + 0.5) / 16.0, 0.5 / uTableRows)).rgb, 1.0);
}
```

`hit` is the §4.3 distance test. The shader holds no colour values; they come from the theme. That keeps `colour-literals.test.ts` green, since it forbids hex and `0x` literals in `src/`.

Cost per pixel: 16 distance tests, up to `MAX_POOLS` shape tests, and at most `MAX_POOLS + 4` table reads. It is the one full-screen pass in live view.

## 8. Game: `mountCamcorder` (`stage/camcorder.ts`)

```ts
export interface Camcorder {
  readonly world: Phaser.GameObjects.Layer;   // scene objects go here (filtered)
  readonly overlay: Phaser.GameObjects.Layer; // fx + OSD (not filtered)
  view(): View; setView(v: View): void;
  setPools(pools: readonly LightPool[], sceneName: string): void;   // console.error once if over maxPools (Req 4.4)
  setOsd(input: OsdInput): void;                                     // buildOsd + redraw if changed
  burst(): void;                                                     // starts a static burst
  update(dtSec: number): void;                                      // tapeFx + fx sprites, no allocation
  osdBounds(): readonly (readonly [number, number, number, number])[];
  destroy(): void;
}
export function mountCamcorder(scene: Phaser.Scene, opts: { theme: Theme; cfg: CamcorderConfig; reduceFlashing: boolean }): Camcorder
```

- Two layers. The main camera ignores `overlay`. A second camera (`cameras.add(0, 0, width, height)`, transparent, `roundPixels`) ignores `world`. Task 8 checks `Camera.ignore` with a `Layer` in Context7 for 4.2.1, and falls back to two scenes if it doesn't apply.
- The camcorder filter goes on `cameras.main.filters.internal`. The colour table texture key is `camcorder-table`; it is created on mount and removed on destroy.
- `OsdView` (`stage/osd-draw.ts`) owns one `Graphics` for the brackets, the REC dot, the battery, the Nerve cells and the signal bars, all hard-edged `fillRect` and `fillCircle` at alpha 1. It also owns the BitmapTexts. `redraw(model)` runs only when `buildOsd` reports a change.
- The stamp is the cream text plus four K copies offset by 1 px (up, down, left, right) for the 1-px outline. The glitched year is tinted R3 with `setCharacterTint(yearAt, glitchYear.length, MULTIPLY, R3)` on the cream copy.
- Live view widgets and tape view widgets are two groups, and `setView` toggles their visibility.
- `TapeFxView` (`stage/tape-fx.ts`): one `fx-static` sprite scaled `width / frameWidth` (1280 / 320 = 4) and one `fx-tracking` sprite scaled `width / frameWidth` (1280 / 640 = 2), both playing their `anims.json` animations. Every frame `update` calls `tapeFx` into a reused object and sets `alpha`, `visible` and `y` (whole pixels). Both sprites sit under the OSD in `overlay`. They are the only soft layer (art-rules).

## 9. Game: the Sandbox

### 9.1 `scenes/sandbox.ts` (thin)

`create`: `mountCamcorder`; `SandboxBackgrounds.show(0)`; van and player in `camcorder.world`; walker as today. It starts `SandboxRun` and binds the keys. `update(_, delta)`: walker step and view (as today), `run.update(delta / 1000, recordHeld, playerX)`, `camcorder.update(delta / 1000)`.

### 9.2 `scenes/sandbox-backgrounds.ts`

`show(i)` hides the current entry. It loads the entry's live and tape images and its area's ambience (`areas.json` `ambience`) if they aren't loaded, with `load.start()` and a promise of `COMPLETE`. It then sets the background image (tape file in tape view, when there is one), the player's ground line, the van (shown or hidden, at `van.x`) and the pools. Finally it removes the previous entry's images (`textures.remove`) and ambience (`sound.removeByKey`, `cache.audio.remove`), except files in the Boot set (Req 8.2, 9.2). While a background loads, the old one stays on screen; keys B and T are ignored until it is shown.

### 9.3 `scenes/sandbox-run.ts`

```ts
export class SandboxRun {
  constructor(ctx: RunContext, cfg: { seed: number; call: string; heldFraction: number; staticStep: number; nerveStep: number });
  update(dtReal: number, recordHeld: boolean): void;      // live clock → tick Commands
  location(entry: SandboxBackground, playerX: number, groundY: number): Location;
  debug(meter: 'static' | 'nerve'): void;                 // debugMeter with the step from data
  readonly onThreshold: (cb: (entry: LogEntry) => void) => void;
  state(): RunState; recording(): boolean;
}
```

- Start: `newRun(seed, ctx)`, then dispatch `pickCall(call)` and `debugJump('area')`.
- `update`: `stepLiveClock`. If a step is due and the phase is `area` or `van`, it dispatches `tick { steps: 1, record }` with `record = step.record && canRecord(state, ctx) === null`.
- After each dispatch it walks the new log entries by index, without slicing. For each `threshold` entry with `numbers.meter === 'static'` it calls the threshold callbacks, and the Sandbox calls `camcorder.burst()`. It then rebuilds `osdInput` and calls `camcorder.setOsd`.
- When the run leaves `area` and `van` (clock end, Nerve 0 into the van, Static 100), the clock stops and the OSD keeps the last model. Reloading the page starts a new run.

The walker's `record` input stays the R key, so the record animations play as today. REC on the OSD is `osdInput.recording = state.tape.recording !== null || pending`, where `pending` is "R is down now, the current step hasn't been charged yet, and `canRecord` allows it" (review answer 2). Releasing R before the half-step mark turns `pending` off at once, and the step then runs passive, so nothing is recorded. The kit's `LiveClock.held` and the R key give `pending` without allocation; `buildOsd` sees the change and redraws.

The battery blink (review answer 4) is per-frame visibility, not a redraw: `OsdModel.batteryLow = battery < lowFraction × batteryMax`, and while it is true `OsdView.update(tSec)` sets the battery group's `visible` to `floor(tSec / blinkSeconds)` even. `lowFraction` 0.2 (DRAFT) and `blinkSeconds` 0.5 (human, review) are in `camcorder.osd.battery`.

### 9.4 Keys (`scenes/keys.ts`)

The new dev keys use native `keydown` codes, like F9 (the workspace task 12 finding: Phaser's key queue drops or replays quick presses). Each ignores `repeat` and is removed on shutdown.

| Key | Code | Does |
|---|---|---|
| T | `KeyT` | live ⇄ tape |
| B | `KeyB` | next Sandbox background |
| 1 | `Digit1` | `debugMeter static +staticStep` |
| 2 | `Digit2` | `debugMeter nerve nerveStep` |

None of them is a game control in GDD §13 (1–7 belong to the standoff scene only). They exist only in the Sandbox.

### 9.5 Test hook (version 2)

```ts
camcorder(): { view: View; background: string; pools: number; recording: boolean; staticLevel: number; burst: boolean;
               osd: OsdModel; osdBounds: [number, number, number, number][] } | null;
run(): { phase: string; clockSec: number | null; battery: number; tape: number; nerve: number; static: number; clips: number } | null;
```

They read live objects when called, as the version 1 members do.

## 10. Tests

| Where | What |
|---|---|
| `render/ramps.test.ts` | parse errors with paths (missing key, unknown key, `live` outside `mono`); table rows and bytes on a 16-colour fixture theme |
| `render/themes.test.ts` | every `themes/*.json` validates against `theme.schema.json` (Ajv), and themes with `ramps` parse |
| `render/light.test.ts` | circle, rect and cone edges at pixel centres; strip checkerboard; `packPools` layout, count capped at `max`, no allocation (same `out`) |
| `render/camcorder-ref.test.ts` | nearest index on and off palette; pool order (two pools = two steps); live map; scanline rows in live stay on `mono`; tape keeps colour; scroll offset |
| `render/osd.test.ts` | counter text, battery px floor, Nerve cells, `NO SVC`, bars clamped, stamp split, `yearAt`, `buildOsd` returns false when nothing changed |
| `render/vhs.test.ts` | `staticLevel` at 0/29/30/100; burst wins in both views; reduce flashing hides bursts and the band; band wraps |
| `meters/signal.test.ts` | `spotAt` inside, on the edge, outside, and no rect |
| `run/live-clock.test.ts` | one step per second over uneven frames; at most one per frame; held fraction at 0.49/0.5 |
| `run/live-record.test.ts` | consecutive record ticks give one clip with the summed seconds and the `record` handler's costs; release, another Command, a phase change, battery 0 and tape 0 close and list it; a refusal is logged once; `debugMeter` crosses a Static threshold; replay gives equal states |
| `run/osd-input.test.ts` | values from a run state; glitched stamp from the open recording |
| `test/assets.test.ts`, `test/cross-checks.test.ts` | Sandbox files exist and belong to their area; fonts and fx sheets in the Boot set; pools ≤ `maxPools` |
| `test/e2e/sandbox.spec.ts` | the existing checks, plus: the live screenshot uses only palette colours, and only mono colours outside `osdBounds` (Req 2.5); the pool probe pixel equals `remapReference` of the PNG pixel (task 6); hold R 2.5 s → `recording`, battery down by 2 steps × `drainPerSecond.recording`; release → one clip; T → tape view; 1 × 3 → Static 30, level 1, burst shown; B → farm, tape background in tape view; screenshots `sandbox-live.png`, `sandbox-tape.png`, `sandbox-farm-live.png`, `sandbox-farm-tape.png` |
| `playtest/e2e` | REC held at speed 1 → a clip in the table |

The e2e palette check decodes `page.locator('canvas').screenshot()` with pngjs. The smoke test runs at 1280×720 with DPR 1 and the `integer` fit, so one canvas pixel is one screenshot pixel.

## 11. Data (task 1)

### 11.1 `game.json` `camcorder`

```json
"camcorder": {
  "note": "Camcorder view (spec camcorder-view). DRAFT values are marked in the PR.",
  "recordHeldFraction": 0.5,
  "scanlines": { "period": 2 },
  "light": { "maxPools": 8 },
  "tape": {
    "tracking": { "sheet": "fx-tracking", "anim": "fx-tracking", "pxPerSecond": 90, "alpha": 0.8 },
    "static": { "sheet": "fx-static", "anim": "fx-static", "alphaByLevel": [0.1, 0.2, 0.3, 0.45, 0.6] },
    "burst": { "alpha": 0.9, "seconds": 0.5 }
  },
  "osd": { "fonts": {}, "colours": {}, "brackets": {}, "rec": {}, "battery": {}, "tapeLeft": {}, "counter": {},
           "viewLabel": {}, "nerve": {}, "signal": {}, "stamp": {}, "footer": {}, "tapeTop": {}, "labels": {} }
}
```

| Key | Value | Source |
|---|---|---|
| `scanlines.period` | 2 | ART_BIBLE, Two capture modes: "scanlines every other row" |
| `light.maxPools` | 8 | DRAFT (shader loop bound; the Sandbox uses 3) |
| `recordHeldFraction` | 0.5 | DRAFT (D4) |
| `tape.tracking.pxPerSecond`, `alpha` | 90, 0.8 | DRAFT |
| `tape.static.alphaByLevel` | 0.1, 0.2, 0.3, 0.45, 0.6 (levels 0–4) | DRAFT |
| `tape.burst.alpha`, `seconds` | 0.9, 0.5 | DRAFT |
| `osd.signal.bars` | 4 | ART_BIBLE, 1996 details: "Four bars and a label" |
| `osd.stamp.scale` | 3 | ART_BIBLE: "5×7 font at 2–3×"; 10a shows 3× |
| `osd.stamp.outline` | 1 | ART_BIBLE: "1-px K outline" |
| `osd.*.scale` for labels | 2 | ART_BIBLE, Canvas: "3×5 for labels at 2×" |
| `osd.battery` rect 26×11, nub 2×5, inset 2 | | `ui/svg/rec-osd.svg` |
| `osd.battery.lowFraction` | 0.2 | DRAFT (review answer 4) |
| `osd.battery.blinkSeconds` | 0.5 | human, review answer 4 |
| `osd.signal` bar 5 px wide, heights 4/8/12/16, gap 2 | | `ui/svg/signal.svg` |
| `osd.nerve` cell 4×10, gap 2, border 1 | | `ui/svg/seg-bar.svg` |
| `osd.brackets` inset 30, arm 36, thickness 2; REC, counter, tape left, `LIVE`, stamp and footer positions | | measured from `concept/10a_live.png` in task 8 |
| tape OSD: play mark, `PLAY`, `SP`, counter at the top right, `TAPE - PLAYBACK` | | measured from `concept/10b_playback.png` in task 8 |
| `osd.nerve.at`, `osd.signal.at` | bottom left above the footer; top right | DRAFT (neither is in a concept frame; ART_BIBLE HUD: "meters along the bottom bar") |
| `osd.colours` | line C1, dim T2, empty D4, danger R2, dangerHi R3, outline K | `rec-osd.svg`, `signal-none.svg`, `seg-bar.svg` |
| `osd.labels` | `REC`, `LIVE`, `VIEWFINDER - B/W`, `PLAY`, `SP`, `TAPE - PLAYBACK`, `MIN`, `BARS`, `NO SVC` | concept 10a/10b, `signal-none.svg` (the fonts are upper case only) |
| `osd.stamp.separator` | `" / "` | `dateStamp.format` |

### 11.2 `game.json` `sandbox`, `boot`

```json
"boot": { …, "sheets": ["player", "van", "fx-static", "fx-tracking"], "fonts": ["deadair-3x5", "deadair-5x7"] },
"sandbox": {
  "note": "…", "seed": 1, "call": "vance-farmhouse", "playerStartX": 820,
  "debug": { "staticStep": 10, "nerveStep": -1 },
  "backgrounds": [
    { "id": "highway", "area": "highway-9", "signal": "highway", "live": "bg_highway.png", "tape": null,
      "groundY": 524, "van": { "sheet": "van", "anim": "van-parked", "x": 500 }, "lights": [ … ] },
    { "id": "farm", "area": "vance-farmhouse", "signal": "area", "live": "bg_farm.png", "tape": "bg_farm_tape.png",
      "groundY": 590, "van": null, "lights": [ … ] }
  ]
}
```

- `groundY` 524 and the van are today's values. Farm `groundY` 590 is the kitchen and living-room floor (`areas.json` rooms `kitchen`, `living` `floor: 590`).
- `seed` 1, `call`, and the debug steps (+10 Static, −1 Nerve) are DRAFT. A 10-point Static step reaches the first threshold (30) in three presses.
- `lights` are DRAFT and measured from the PNGs in task 6: the billboard lamp on `bg_highway` (LIGHT cone pointing down), the van headlights (HEAD cone), and the porch bulb on `bg_farm` (LIGHT circle).
- `sandbox.background`, `groundY` and `van` move into `backgrounds[0]`. `sandbox.ambience` is dropped; each background uses its area's `ambience` (`amb_highway`, `amb_farmhouse`).
- The fonts are boot assets (`performance.md` rule 1: "Boot loads only the title, UI kit, fonts, player and van"). The fx sheets are loaded at boot because every scene with a camera uses them. Their memory: 2560×180 + 3840×24 RGBA ≈ 2.2 MB.

### 11.3 Schemas

- `theme.schema.json`: optional `ramps` {`mono`: array of palette keys (≥ 2, unique); `live`, `LIGHT`, `DARK`, `HEAD`, `SODIUM`, `RED`: objects with the 16 palette keys as required properties, each a palette key}.
- `game.schema.json`:
  - `camcorder` (optional, `additionalProperties: false`).
  - `$defs/lightPool`: one of `circle`, `rect` or `cone` (integers for the pixel coordinates); `ramp` in the five light ramps; `strip` an integer from 0 to 4 (art-rules).
  - `sandbox` and `boot` as above.
  - `recordHeldFraction` in (0, 1]; alphas in [0, 1]; `alphaByLevel` with length = `meters.static.thresholds` + 1 (cross-check test).

GDD (tasks 4 and 9): §5 gets the two passes and the held-recording rule (one step per real second; a step records if Record was held for half of it). §4 gets the camcorder Static effects (a burst at each threshold, steady tape static by level, and their owners). §4a gets the OSD signal (4 bars, `NO SVC`).

## 12. Decisions

| # | Decision | Why |
|---|---|---|
| D1 | One custom internal camera filter does the palette search, the pools, the live map and the scanlines. | The fewest passes (`performance.md` rule 4: at most two). Pools must step palette colours, which no built-in filter does. |
| D2 | Light ramps and the live map are theme data. | Kit boundary: a new theme brings its own look. The art bible names the ramps but not their steps (DRAFT tables in §4.1). |
| D3 | Pools are uniforms, not a light-map render target. | No extra render target or pass. `MAX_POOLS` (8) covers a room and its lamps. Row 4 (exploration) adds the camera light cone as a pool. |
| D4 | Real time moves in whole steps of one real second. A step records if Record was held for at least half of it (DRAFT 0.5). | The 0p rule ("time moves only in whole steps") holds, so the clock, the costs and replay stay as in the playtest. The cost: REC can appear up to one second after R goes down, and a tap under half a second records nothing. |
| D5 | Held recording reuses the `record` handler's charge and `recordClip`'s listing. | One rule for costs and one for clips (playtest steering: scenes call the same kit functions the panels call). |
| D6 | Any other Command closes an open recording, except `note` and `debugMeter`. | A clip never spans a walk, a phase change or a sale. Notes and dev meter changes are not player actions. |
| D7 | The OSD and the fx overlays are on a second camera without the filter. | The REC dot stays red in live view (concept 10a), and the fx partial alpha isn't snapped to the palette. |
| D8 | The OSD redraws on change, not per frame. | `performance.md` rule 6. The model changes at most once per real second plus key presses. |
| D9 | Sandbox dev keys T, B, 1 and 2 use the native `keydown`. | The F9 finding from workspace task 12. |
| D10 | `reduceFlashing` comes from `save.settingsDefaults` until the menus (row 9a) own settings. | That is the only place it exists. |
| D11 | The only Static threshold effects drawn here are a burst on each crossing and the steady tape static by level. | The other four effects belong to the scenes that show them (Req 7.4). |
| D12 | Pools apply in both views. | GDD §5 says light on tape "shows where it was dark". That is an area rule for exploration and the edit bay, not a renderer rule. |

## 13. Out of scope

- The camera light (F), its battery drain (`drainPerSecond.light`) and the viewfinder rectangle (row 4).
- The van dash meters (row 8).
- Ramps for `super8-1978` and `cctv-1987` (row 17).
- `test:perf` (row 15b).
- Saving an open recording (row 9b; `recRefused` and the open recording are plain `RunState` fields).
