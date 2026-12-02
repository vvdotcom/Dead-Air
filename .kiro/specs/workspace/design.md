# Design: workspace

Implements `requirements.md` (draft for review; defaults D1–D12 applied). Numbers here are quoted from `games/dead-air/data`, `assets/sprites/anims.json`, `assets/audio/audio.json` or the Decisions table. The code reads them from data.

## 1. Overview

```mermaid
flowchart LR
  html[index.html<br/>palette CSS + stage CSS] --> main[src/main.ts]
  main --> fit[src/stage/fit-canvas.ts]
  main --> cfg[src/stage/game-config.ts]
  cfg --> game[Phaser.Game<br/>1280x720, WEBGL, pixelArt]
  game --> boot[scenes/boot.ts]
  boot -->|manifests + Boot set| sandbox[scenes/sandbox.ts]
  subgraph kit [packages/horror-kit/src, no Phaser]
    scale[render/scale.ts<br/>fitScale]
    pal[render/palette.ts<br/>parseTheme, themeColour]
    sm[data/sprite-manifest.ts]
    am[data/audio-manifest.ts]
    amap[data/asset-map.ts]
    walker[actor/side-walker.ts]
  end
  fit --> scale
  boot --> sm & am & amap & pal
  sandbox --> walker & sm & am
  main --> hook[src/dev/test-hook.ts<br/>window.__deadair]
```

The kit holds every rule as pure TypeScript: the scale calculation, manifest parsing and lookups, theme colours, the asset map and the walker. Game glue in `games/dead-air/src` calls Phaser: it builds the config, loads files by key, registers animations, reads keys and moves sprites. The scenes hold no numbers and no colours. They read `game.json` and the manifests.

## 2. Versions (checked 2026-11-10)

Source: `npm view <pkg> version`, `dist-tags`, `time`, `engines`, `dependencies`, `scripts`. APIs come from Context7.

| Package | Version | Where | Notes |
|---|---|---|---|
| phaser | 4.2.1 | `games/dead-air` dependency | `latest` tag, published 2026-07-09. `exports["."]`: `types ./types/phaser.d.ts`, `import ./dist/phaser.esm.js`. One dependency, `eventemitter3`. No install scripts. Docs: Context7 `/phaserjs/phaser/v4.2.1` (README, skills `scale-and-responsive`, `loading-assets`, `animations`, `audio-and-sound`, `input-keyboard-mouse-touch`, `game-setup-and-config`, `scenes`; "Phaser 4 Pixel Art Guide"). |
| pngjs | 7.0.0 | root devDependency | `engines.node >=14.19.0`, no dependencies, no install scripts. CommonJS: in Node ESM, `import { PNG } from 'pngjs'` works through the CJS named-export detection. Check that in task 11, and fall back to `import pngjs from 'pngjs'; const { PNG } = pngjs;`. `PNG.sync.read(buffer)` returns 8-bit RGBA for every colour type and bit depth (16-bit is rescaled unless `skipRescale`). |
| @types/pngjs | 6.0.5 | root devDependency | Depends on `@types/node` only. |
| vite | 8.3.7 (installed) | — | Docs: Context7 `/vitejs/vite/v8.3.5` (closest). `import.meta.glob` with `query: '?url'`, `import: 'default'`, `eager: true` and negative `!` patterns; `build.assetsInlineLimit: 0` turns inlining off; `preview.port`. |
| @playwright/test | 1.65.0 (installed) | — | `webServer` array or one object, `use.launchOptions.args`. |

`pnpm config get minimumReleaseAge` is unset on this machine, so Phaser 4.2.1 installs without an exclude entry. Pin the versions exactly (`saveExact: true` is already on).

## 3. Repository layout (new and changed files)

```
games/dead-air/
  index.html                     game page (new)
  package.json                   + phaser 4.2.1
  vite.config.ts                 + build options, preview port
  tsconfig.json                  + test hook global; skipLibCheck only if Phaser's .d.ts needs it (Req 1.7)
  tsconfig.test.json             excludes test/e2e and the Playwright configs
  src/
    main.ts                      creates the game, applies the fit, installs the hook
    stage/
      stage.css                  page, letterbox, canvas filtering (palette variables only)
      game-config.ts             Phaser config from game.json and the theme
      fit-canvas.ts              createStage: applies kit fitScale (mode) to #game and the scale manager zoom
      current-stage.ts           setStage / getStage for the scenes (F9)
      theme.ts                   loads packages/horror-kit/themes/<theme>.json (glob) and parses it
      boot-error.ts              DOM overlay for load errors and "no WebGL"
    assets/
      asset-urls.ts              import.meta.glob → kit AssetMap
      manifests.ts               holds the parsed manifests once Boot has them
      register-anims.ts          Phaser anims.create for one sheet (from kit animsForSheet)
    scenes/
      boot.ts                    BootScene ('boot')
      sandbox.ts                 SandboxScene ('sandbox')
      keys.ts                    the Sandbox key bindings (GDD §13)
    dev/
      test-hook.ts               window.__deadair (read-only, D7)
  test/
    assets.test.ts               manifests and data keys against the files (Req 4.5)
    theme-keys.test.ts           boot palette keys in the theme and in stage.css (Req 7.3)
    colour-literals.test.ts      no colour literals in src/ and index.html (Req 7.4)
    colour-patterns.ts           patterns shared with playtest/palette-literals.test.ts
    playwright.config.ts         smoke test against pnpm dev
    playwright.dist.config.ts    the same spec against vite preview of dist/
    tsconfig.e2e.json
    e2e/
      helpers.ts                 console watcher, hook types
      sandbox.spec.ts            the smoke test (Req 11.2)
    screenshots/README.md        written by test:smoke, ignored by git
  data/game.json                 + boot, player, sandbox, performance.maxFirstDownloadMB
packages/horror-kit/
  package.json                   + "sideEffects": false
  schemas/game.schema.json       + boot, player, sandbox, performance.maxFirstDownloadMB
  src/render/scale.ts (+ test)       fitScale
  src/render/palette.ts (+ test)     parseTheme, themeColour
  src/data/sprite-manifest.ts (+ test)
  src/data/audio-manifest.ts (+ test)
  src/data/asset-map.ts (+ test)     createAssetMap, fileStem
  src/actor/side-walker.ts (+ test)  newWalker, stepWalker, walkerView
  src/index.ts                   + the exports above
tools/scripts/
  check-palette.ts  check-dither.ts  check-dist.ts
  lib/png.ts                     readPng (pngjs), readPngSize (IHDR only)
  lib/asset-scope.ts (+ test)    PNG listing, scope rules, theme palette per game
  lib/palette-check.ts (+ test)
  lib/dither-check.ts (+ test)
  lib/dist-check.ts (+ test)
  lib/read-stdin.ts              + pickFiles(args, stdin, cwd, ext); pickTsFiles calls it
package.json                     scripts: check:palette, check:dither, build:web, test:smoke, test:smoke:dist; typecheck + test/tsconfig.e2e.json; devDeps pngjs, @types/pngjs
.gitignore                       games/dead-air/test/screenshots/* except README.md
```

Every file stays under about 300 lines. Relative imports carry `.ts`, as in 0p.

## 4. The page and the canvas

### 4.1 `index.html` and `stage.css`

```html
<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>DEAD AIR</title>
    <link rel="stylesheet" href="./assets/palette/dead-air-16.css" />
    <link rel="stylesheet" href="./src/stage/stage.css" />
  </head>
  <body>
    <div id="stage"><div id="game"></div></div>
    <div id="boot-error" hidden></div>
    <script type="module" src="./src/main.ts"></script>
  </body>
</html>
```

The stylesheets are `<link>` tags, not JS imports, so K is painted before any script runs in dev and in the build (Req 1.3). `stage.css`: `html, body { margin: 0; height: 100%; overflow: hidden; background: var(--k) }`, `#stage { position: fixed; inset: 0; background: var(--k) }`, `#game { position: absolute }`, `#game canvas { display: block }`, `#game.pixelated canvas { image-rendering: pixelated }`, `#game.smooth canvas { image-rendering: auto }`, and `#boot-error` (fixed, `color: var(--c1)`, `background: var(--k)`, monospace, `white-space: pre-wrap`). It uses palette variables only (Req 7.4).

### 4.2 Kit `render/scale.ts`

```ts
export type ScaleMode = 'integer' | 'fill';
export interface Fit {
  mode: ScaleMode;
  deviceScale: number;   // device px per logical px
  integer: boolean;      // deviceScale is a whole number ≥ 1
  cssWidth: number; cssHeight: number;  // canvas size in CSS px
  cssLeft: number; cssTop: number;      // offset inside the viewport, CSS px
}
export function fitScale(viewCssW: number, viewCssH: number, dpr: number, baseW: number, baseH: number, mode: ScaleMode): Fit
export function otherScaleMode(mode: ScaleMode): ScaleMode
```

1. `dpr` that isn't finite or is ≤ 0 counts as 1. `devW = floor(viewCssW × dpr)`, `devH = floor(viewCssH × dpr)`, with negative values and NaN counted as 0.
2. `s = min(devW / baseW, devH / baseH)` (0 for an empty viewport), `n = floor(s)`.
3. In `integer` mode with `n ≥ 1`: `deviceScale = n`, `outW = baseW × n`, `outH = baseH × n`.
4. Otherwise (`fill`, or `integer` below 1×): `deviceScale = s`, `outW = floor(baseW × s)`, `outH = floor(baseH × s)`. In `fill` mode one of `outW`, `outH` equals the viewport side, so the letterbox is only on the short side.
5. `integer = Number.isInteger(deviceScale) && deviceScale ≥ 1`. `leftDev = floor((devW − outW) / 2)`, `topDev = floor((devH − outH) / 2)`. Every CSS value is the device value / `dpr`.

In `integer` mode this is the desktop-build `fitScale` rule, computed in device pixels (D4), so it can be shared with `apps/desktop/src/window-size.ts` in row 0c. Filtering (Req 2.8) depends only on `deviceScale ≥ 1`, in both modes.

### 4.3 Phaser config (`stage/game-config.ts`)

```ts
export function buildGameConfig(opts: {
  width: number; height: number;          // game.json resolution
  background: number;                     // themeColour(theme, game.boot.background)
  parent: HTMLElement; zoom: number;      // fit.cssWidth / width
  scenes: Phaser.Types.Scenes.SceneType[];
}): Phaser.Types.Core.GameConfig
```

It returns `type: Phaser.WEBGL`, `backgroundColor`, `pixelArt: true`, `antialias: false`, `antialiasGL: false`, `roundPixels: true` (the Pixel Art Guide says `pixelArt` already implies the other three; we set them anyway so the config reads as the rule), and `scale: { mode: Phaser.Scale.NONE, width, height, zoom, parent, autoCenter: Phaser.Scale.NO_CENTER, expandParent: false }`, plus `scene: scenes`.

### 4.4 Applying the fit (`stage/fit-canvas.ts`)

```ts
export interface Stage { fit(): Fit; mode(): ScaleMode; setMode(mode: ScaleMode): Fit; toggleMode(): Fit; dispose(): void }
export function createStage(game: Phaser.Game, host: HTMLElement, baseW: number, baseH: number, mode: ScaleMode): Stage
```

`createStage` holds the current mode (it starts with `game.json` `display.scaleMode`) and the last fit. `apply()` calls `fitScale(innerWidth, innerHeight, devicePixelRatio, …, mode)`, sets `host.style.left/top/width/height` in CSS px, sets the `pixelated` class (`deviceScale ≥ 1`) or the `smooth` class (below 1), and calls `game.scale.setZoom(fit.cssWidth / baseW)`. In NONE mode the scale manager keeps the canvas at 1280×720 and sets its CSS size to base × zoom (the Context7 ScaleManager docs: `displaySize` drives `canvas.style.width/height`, and zoom "affects CSS display size but not the canvas resolution"). Because the host div has the same size and no centring is done by Phaser, the two never disagree, and `displayScale` (used for input) follows the canvas bounds (Req 2.7). It listens to `window` `resize` and to `matchMedia('(resolution: <dpr>dppx)')` `change` (it re-arms with the new DPR after each change), and calls `apply()`. `setMode` and `toggleMode` change the mode and call `apply()` at once (Req 2.14). The mode is never written to storage. `dispose` removes the listeners. The scenes reach the stage through the module `stage/current-stage.ts` (`setStage`, `getStage`), the same way they reach the manifests.

Task 4 reads `node_modules/phaser/src/scale/ScaleManager.js` (4.2.1) to confirm that NONE mode applies a fractional zoom to the canvas style and doesn't write margins with `NO_CENTER`. If it does write them, `apply()` sets the canvas style itself and calls `game.scale.updateBounds()`. The task report records which one was used.

**Finding (task 4, Phaser 4.2.1 source):** in NONE mode `updateScale` sets `displaySize = game size × zoom` and writes `canvas.style.width/height` only when `setZoom` has just run (`_resetZoom`). `refresh()` then updates the canvas bounds and `displayScale`. `updateCenter` returns early with `NO_CENTER`, so Phaser writes no margins. `setZoom` is therefore enough. Phaser also writes an inline `image-rendering` on the canvas for `pixelArt`, so the `.pixelated` and `.smooth` rules in `stage.css` use `!important`.

### 4.5 `main.ts`

1. Read `game.json` (bundled JSON import), parse the theme (`stage/theme.ts`: `import.meta.glob('../../../../packages/horror-kit/themes/*.json', { eager: true, import: 'default' })`, pick `<game.theme>.json`, `parseTheme`).
2. If `document.createElement('canvas').getContext('webgl2') ?? getContext('webgl')` is null: `showBootError(['WebGL is not available in this browser.'])` and stop (Req 1.4).
3. Compute the first fit with `display.scaleMode`, create the game with `buildGameConfig`, `createStage`, `setStage`, `installTestHook`.
4. `import.meta.hot?.dispose(() => { stage.dispose(); game.destroy(true); })`, so a hot reload doesn't leave two canvases.

Pausing when the page is hidden is Phaser's default (it pauses the loop and the sound on the Page Visibility `hidden` event). Pausing on blur, as the settings allow, comes with the menus (row 9a).

## 5. Kit modules

### 5.1 `data/sprite-manifest.ts`

```ts
export interface SheetSpec {
  key: string; image: string; frameWidth: number; frameHeight: number; frames: number; columns: number;
  origin: { x: number; y: number }; palette: string | null; index: Readonly<Record<string, number>> | null;
}
export interface AnimSpec { key: string; sheet: string; frames: readonly number[]; frameRate: number; repeat: number }
export interface SpriteManifest { readonly sheets: ReadonlyMap<string, SheetSpec>; readonly anims: ReadonlyMap<string, AnimSpec> }
export class ManifestError extends Error { constructor(file: string, path: string, problem: string) }  // message: `${file} ${path}: ${problem}`
export function parseSpriteManifest(json: unknown, file?: string): SpriteManifest
export function sheetOf(m: SpriteManifest, key: string): SheetSpec          // throws ManifestError 'unknown sheet "<key>"'
export function animOf(m: SpriteManifest, key: string): AnimSpec            // throws 'unknown animation "<key>"'
export function animsForSheet(m: SpriteManifest, sheetKey: string): AnimSpec[]  // file order; throws on an unknown sheet
export function animSeconds(a: AnimSpec): number                            // frames.length / frameRate
```

Checks: `sheets` is an object and `anims` an array; `frameWidth`, `frameHeight`, `frames` and `columns` are integers ≥ 1; `origin.x` and `origin.y` are numbers in [0, 1]; animation keys are unique; `sheet` exists; `frames` is a non-empty array of integers in `[0, sheet.frames)`; `frameRate > 0`; `repeat` is an integer ≥ −1. Because `ManifestError` is a class, its constructor body sets the fields (`erasableSyntaxOnly` forbids parameter properties).

### 5.2 `data/audio-manifest.ts`

```ts
export interface SoundSpec { key: string; file: string; loop: boolean; seconds: number }
export interface AudioManifest { readonly sounds: ReadonlyMap<string, SoundSpec> }
export function parseAudioManifest(json: unknown, file?: string): AudioManifest
export function soundOf(m: AudioManifest, key: string): SoundSpec   // throws ManifestError 'unknown sound "<key>"'
export function shippedAudioFile(file: string): string              // 'ambience/amb_highway.wav' → 'ambience/amb_highway.ogg'; throws if not .wav
```

### 5.3 `data/asset-map.ts`

```ts
export interface AssetMap { url(path: string): string; has(path: string): boolean; paths(): readonly string[] }
export function createAssetMap(raw: Readonly<Record<string, string>>, prefix: string): AssetMap
export function fileStem(path: string): string   // 'backgrounds/bg_highway.png' → 'bg_highway'
```

`createAssetMap` strips `prefix` from each glob key and turns `\` into `/`. `url` throws `Error('asset not found: <path>')`.

### 5.4 `render/palette.ts`

```ts
export interface Theme { name: string; palette: Readonly<Record<string, string>> }
export function parseTheme(json: unknown, file?: string): Theme      // every palette value is #rrggbb
export function themeColour(theme: Theme, key: string): number       // 0xRRGGBB; throws 'unknown palette key "<key>" in <theme>'
export function themeColours(theme: Theme): ReadonlySet<number>      // for check:palette
```

Row 2 (render-palette) builds the colour tables and remaps on top of this.

### 5.5 `actor/side-walker.ts` (new kit folder)

```ts
export type Facing = 'left' | 'right';
export type WalkerRole = 'idle' | 'walk' | 'turn' | 'record' | 'walkRecord';
export interface WalkerConfig { speed: number; minX: number; maxX: number; turnSeconds: number; sheetFacing: Facing }
export interface WalkerInput { left: boolean; right: boolean; record: boolean }
export interface WalkerState { x: number; facing: Facing; role: WalkerRole; turnLeft: number; turnTo: Facing | null }
export interface WalkerView { role: WalkerRole; reverse: boolean; flipX: boolean }
export function newWalker(x: number, facing: Facing): WalkerState
export function stepWalker(s: WalkerState, input: WalkerInput, dt: number, cfg: WalkerConfig): WalkerState  // updates s in place and returns it
export function walkerView(s: WalkerState, cfg: WalkerConfig, out: WalkerView): WalkerView                // writes out and returns it
```

`stepWalker`, with `dt` in seconds (NaN or negative counts as 0):

1. If `turnTo` is set: `turnLeft -= dt`. When it reaches ≤ 0, set `facing = turnTo`, `turnTo = null`, `turnLeft = 0` and go on to step 2 with no movement this step. Otherwise `role = 'turn'` and return.
2. `dir` = −1 if only `left`, +1 if only `right`, else 0.
3. If `dir ≠ 0` and it points away from `facing`: `turnTo = opposite(facing)`, `turnLeft = cfg.turnSeconds`, `role = 'turn'`, return. A `turnSeconds` of 0 flips at once.
4. If `dir ≠ 0`: `x = clamp(x + dir × speed × dt, minX, maxX)`. If x was already at the edge in that direction, it is not moving (Req 5.5).
5. `role` = moving ? (`record` ? `walkRecord` : `walk`) : (`record` ? `record` : `idle`).

`walkerView`: `role` is copied. `reverse` is true only during a turn whose `turnTo` equals `sheetFacing` (turning back to the way the sheet is drawn). `flipX` is false during a turn (the turn frames are drawn as they are), else `facing !== sheetFacing`. For the `player` sheet (drawn facing right, turn frames 24 → 26 go from right-facing through front to left-facing): turning right → left plays `player-turn` forwards, unmirrored, and ends facing left. Then walking is mirrored. Turning left → right plays it in reverse, unmirrored, then walking is unmirrored.

The function allocates nothing. The Sandbox keeps one state, one input and one view object (Req 5.8).

### 5.6 Exports and side effects

`src/index.ts` exports the six new modules. `packages/horror-kit/package.json` gets `"sideEffects": false`, so the game bundle drops the kit modules it doesn't import, Ajv among them (Req 10.6). `check:kit-boundary` scans the new files. They name sheets and sounds only in test fixtures, with generic names (`hero`, `door`, `wind`).

## 6. Game glue and scenes

### 6.1 `assets/asset-urls.ts`

```ts
const raw = import.meta.glob<string>(
  ['../../assets/**/*.{png,ogg,json,xml}', '!../../assets/concept/**', '!../../assets/sprites/previews/**', '!../../assets/icon/**'],
  { eager: true, query: '?url', import: 'default' },
);
export const assetUrls: AssetMap = createAssetMap(raw, '../../assets/');
```

Only the URL strings go into the bundle. With `assetsInlineLimit: 0`, every file is emitted as `assets/<name>-<hash>.<ext>` and referenced by a relative URL (Req 10.3, 10.5). A WAV, a GIF, the concept art and the previews are never matched, so they are never emitted (Req 10.2).

### 6.2 Boot (`scenes/boot.ts`, key `boot`)

| Step | Does |
|---|---|
| `preload` | Draw the empty bar (6.3). `load.on('loaderror', fail)`. `load.json('anims', assetUrls.url('sprites/anims.json'))`, `load.json('audio', assetUrls.url('audio/audio.json'))`. |
| `create` | If anything failed, stop. `parseSpriteManifest(cache.json.get('anims'), 'assets/sprites/anims.json')`, `parseAudioManifest(…)`. On a `ManifestError`, `fail` and stop. `setManifests({ sprites, audio })`. For each `boot.backgrounds` file: `load.image(fileStem(f), url('backgrounds/' + f))`. For each `boot.sheets` key: `s = sheetOf(sprites, key)`, `load.spritesheet(s.key, url('sprites/sheets/' + s.image), { frameWidth: s.frameWidth, frameHeight: s.frameHeight })`. `load.on('progress', drawBar)`, `load.once('complete', finish)`, `load.start()` (Context7: outside `preload` the loader must be started by hand). |
| `finish` | For each `boot.sheets` key: `registerAnims(this, sprites, key)`. Then `scene.start('sandbox')`. |
| `fail(file, reason)` | Collect `<key> <url>: <reason>`, `showBootError(lines)` (one `console.error` per line), set `failed`. |

`registerAnims(scene, manifest, sheetKey)` (`assets/register-anims.ts`): for each `animsForSheet` entry that `scene.anims.exists(key)` doesn't already have, `scene.anims.create({ key, frames: scene.anims.generateFrameNumbers(sheet, { frames: [...a.frames] }), frameRate, repeat })` (Req 3.5, 3.6). Later scenes call the same function for the sheets they load.

`assets/manifests.ts` holds the parsed manifests in a module variable: `setManifests(m)` and `getManifests()`, which throws if Boot hasn't run.

### 6.3 Loading bar

From `game.boot.loadingBar` = `{ rect: [x, y, w, h], border, track, fill }`. One `Graphics`. `drawBar(p)`: `clear()`; `fillStyle(themeColour(border), 1)`, `fillRect(x, y, w, h)`; `fillStyle(track)`, `fillRect(x + 1, y + 1, w − 2, h − 2)`; `fillStyle(fill)`, `fillRect(x + 1, y + 1, floor((w − 2) × p), h − 2)`. The 1 is the 1 px line of `art-rules.md`, not a tuning number. The rectangles are hard-edged, at alpha 1 (Req 3.1, 3.4).

### 6.4 Sandbox (`scenes/sandbox.ts`, key `sandbox`)

`preload`: `snd = soundOf(audio, sandbox.ambience)`. If `!snd.loop`: `console.error('<key> is not a loop in audio.json')` and remember it (Req 6.4). Else `load.audio(snd.key, assetUrls.url('audio/' + shippedAudioFile(snd.file)))`.

`create`:

1. `add.image(0, 0, fileStem(sandbox.background)).setOrigin(0, 0)`.
2. Van: `vs = sheetOf(sprites, sandbox.van.sheet)`; `add.sprite(sandbox.van.x, sandbox.groundY, vs.key).setOrigin(vs.origin.x, vs.origin.y).play(sandbox.van.anim)` (`animOf` is checked first, so an unknown key throws).
3. Player: `ps = sheetOf(sprites, player.sheet)`; sprite at `(sandbox.playerStartX, sandbox.groundY)` with the sheet origin. `cfg = { speed: player.walkPxPerSecond, minX: ps.frameWidth / 2, maxX: width − ps.frameWidth / 2, turnSeconds: animSeconds(animOf(sprites, player.anims.turn)), sheetFacing: player.facing }`. `state = newWalker(playerStartX, player.facing)`. Play `player.anims.idle`.
4. Keys (`scenes/keys.ts`, GDD §13): `A`, `D`, `LEFT`, `RIGHT`, `R` via `input.keyboard.addKeys`. `input.keyboard` is typed nullable, so if it is null, `console.error` and no input. F9 is a native `window` `keydown` listener on `KeyboardEvent.code === 'F9'`. It calls `preventDefault()`, ignores `repeat`, and calls `getStage().toggleMode()` (Req 2.14, 5.10). It is removed on shutdown. **Findings (tasks 9, 12):** Phaser's keyboard queue lost presses three ways. The scene-level `keydown-F9` dropped the first press after D was released. `JustDown` misses a press whose down and up land in one frame (`Key.onUp` clears `_justDown`). The Key DOWN event lost about one in eight quick second presses in the smoke test. The native listener caught 60 of 60 back-to-back presses. F9 is a stage control, not game input, so it doesn't need Phaser's per-frame queue.
5. `input.keyboard.once('keydown', startAmbience)`. `startAmbience`: if the sound is usable, `s = sound.add(key, { loop: true, volume: master × ambience })`. If `sound.locked`, `sound.once('unlocked', () => s.play())`, else `s.play()`. The hook state goes `none` → `waiting` → `playing` (Req 6.2, 6.3, 6.5).
6. `cameras.main.roundPixels = true` (already the config default; set again so the hook can report it).

`update(_, delta)`: fill the reused `input` from `isDown`; `stepWalker(state, input, delta / 1000, cfg)`; `walkerView(state, cfg, view)`. When `view.role` or `view.reverse` changed since the last frame, play `player.anims[view.role]`, with `playReverse` if `view.reverse`, else `play`. `setFlipX(view.flipX)`. `player.x = Math.round(state.x)` (Req 2.10). There are no other per-frame changes and no allocations.

### 6.5 Test hook (`dev/test-hook.ts`, D7)

```ts
interface DeadAirHook {
  version: 1;
  scene(): string | null;               // key of the active scene
  ready(): boolean;                     // Sandbox create() finished
  fit(): Fit;                           // includes mode
  player(): { x: number; y: number; anim: string | null; flipX: boolean } | null;
  ambience(): 'none' | 'waiting' | 'playing' | 'error';
  camera(): { roundPixels: boolean; scrollX: number; scrollY: number };
  errors(): readonly string[];          // lines shown by boot-error
}
```

Every member is a function that reads live objects when called. Nothing runs per frame for the hook. The Sandbox registers a small reader (`setSandboxReader`) on `create` and clears it on `shutdown`. The global type lives in `src/dev/test-hook.ts` (`declare global { interface Window { __deadair?: DeadAirHook } }`). The e2e helpers declare their own minimal copy, as the playtest e2e does.

## 7. Data changes (task 2)

`game.json`, proposed values (D1, D2, DRAFT until the human confirms them in review):

```json
"boot": {
  "background": "K",
  "loadingBar": { "rect": [480, 354, 320, 12], "border": "C1", "track": "K", "fill": "C1" },
  "backgrounds": ["bg_highway.png"],
  "sheets": ["player", "van"]
},
"player": {
  "sheet": "player",
  "facing": "right",
  "walkPxPerSecond": 120,
  "anims": { "idle": "player-idle", "walk": "player-walk", "turn": "player-turn", "record": "player-record", "walkRecord": "player-walk-record" }
},
"sandbox": {
  "note": "Dev scene from row 0 (workspace): shows the art running. No rules.",
  "background": "bg_highway.png",
  "ambience": "amb_highway",
  "groundY": 524,
  "playerStartX": 820,
  "van": { "sheet": "van", "anim": "van-parked", "x": 500 }
}
```

…plus `"display": { "scaleMode": "integer" }` (D4) and `performance.maxFirstDownloadMB: 10` (from `performance.md`). The schema gives `display.scaleMode` the enum `integer`, `fill`. `amb_highway` is also `areas.json` `highway-9.ambience`, and `bg_highway.png` is the first of its `background.live`. The Sandbox names them itself because it is not an area.

`game.schema.json` adds three optional objects with `additionalProperties: false`. `boot`: `background` (palette key), `loadingBar` {`rect`: 4 integers ≥ 0, `border`, `track`, `fill`: palette keys}, `backgrounds`: array of `^[a-z0-9_-]+\.png$`, `sheets`: array of ids. `player`: `sheet`, `facing` ∈ {left, right}, `walkPxPerSecond` > 0, `anims` with the five role keys (strings, all required). `sandbox`: `note?`, `background`, `ambience`, `groundY` and `playerStartX` integers ≥ 0, `van` {`sheet`, `anim`, `x` integer ≥ 0}. It also adds `performance.maxFirstDownloadMB` > 0, while `performance` keeps allowing its other keys. A palette key is `^[A-Z][A-Z0-9]*$`. `test/theme-keys.test.ts` checks that each key exists in the active theme, and that `stage.css` paints the page with the matching variable (Req 7.3).

GDD (task 2): §13 gets a line under the table: "Walk speed 120 px/s (`game.json` `player.walkPxPerSecond`, draft)." §16 (task 4) gets the scaling rule: two modes from `display.scaleMode`; `integer` (default) is whole-number scaling in device pixels with a K letterbox, which on 1080p means 1× with bars (D4); `fill` is the largest fractional fit, with bars on the short side only; both use a fractional, smooth fit below 1280×720 (D3); F9 switches modes in the Sandbox; the human picks the default after seeing both.

## 8. Scripts

### 8.1 Root `package.json`

| Script | Command |
|---|---|
| `check:palette` | `node tools/scripts/check-palette.ts` |
| `check:dither` | `node tools/scripts/check-dither.ts` |
| `build:web` | `pnpm validate:data && vite build --config games/dead-air/vite.config.ts && node tools/scripts/check-dist.ts` |
| `test:smoke` | `playwright test --config games/dead-air/test/playwright.config.ts` |
| `test:smoke:dist` | `pnpm build:web && playwright test --config games/dead-air/test/playwright.dist.config.ts` |
| `typecheck` | the 0p chain + `tsc -p games/dead-air/test/tsconfig.e2e.json` |

### 8.2 Scope and inputs (`lib/asset-scope.ts`)

- `listPngs(repoRoot)`: every `games/<game>/assets/**/*.png` as repo-relative paths with `/`.
- `inPaletteScope(rel)`: not under `/assets/concept/`, not under `/assets/fonts/`, base name doesn't start with `fx-`. `inDitherScope(rel)`: not `concept/`, not `fx-*`.
- `gameOf(rel)` gives the game folder. `paletteOf(game)` reads `games/<game>/data/game.json` `theme`, then `packages/horror-kit/themes/<theme>.json`, then `themeColours(parseTheme(…))`. It is cached per game.
- Inputs: `pickFiles(args, stdinText, cwd, '.png')`, the 0p `pickTsFiles` generalised (`pickTsFiles` becomes `pickFiles(…, '.ts')`, so its tests still pass). If argv has no `.png`, read stdin with the 1500 ms timeout used by `test:related`. Picked files outside the scope are skipped with a note. If none are picked, scan everything.

### 8.3 `lib/palette-check.ts`

```ts
export interface OffColour { rgb: number; count: number; x: number; y: number }
export interface PaletteReport { offCount: number; top: OffColour[]; partialCount: number; firstPartial: { x: number; y: number } | null }
export function checkPalette(rgba: Uint8Array, width: number, height: number, palette: ReadonlySet<number>): PaletteReport
```

One pass. If α is 0, skip. If 0 < α < 255, count it as partial alpha. If α is 255 and the RGB is not in the palette, count it in a `Map<rgb, OffColour>`. `top` holds the five largest counts, ties broken by first position. `check-palette.ts` prints per failing file, for example:

```
games/dead-air/assets/icon/icon.png  off-palette 1834 px: #ffffff ×1201 at 3,7; #2a2a2a ×300 at 0,0; …  partial alpha 96 px, first at 12,0
check:palette: 112 files, 1 failed
```

It then runs the dither check (8.4) on the same files and prints its warnings under a `check:dither (warnings)` heading. The exit code is 1 if any file failed or couldn't be decoded, else 0.

### 8.4 `lib/dither-check.ts`

```ts
export interface Patch { x: number; y: number; size: number }   // pixels, top-left and side
export function largestChecker(rgba: Uint8Array, width: number, height: number): Patch | null
export const DITHER_LIMIT_PX = 16                                   // art-rules.md: "no patch larger than 16×16 px"
```

1. Window grid `(w − 1) × (h − 1)`: window (x, y) is a checker window if its four pixels are opaque, `c(x,y) = c(x+1,y+1)`, `c(x+1,y) = c(x,y+1)` and `c(x,y) ≠ c(x+1,y)`. Adjacent checker windows share pixels, so a run of them always alternates the same two colours.
2. The largest all-true square of windows comes from the standard dynamic programme over the window grid (one `Uint16Array` row at a time). A square of k windows covers k + 1 pixels.
3. The function returns the largest patch with `size = k + 1`, or null. `check-dither.ts` reports it when `size > DITHER_LIMIT_PX`.

A 3200×500 sheet is 1.6 million windows, so the whole asset folder takes a few seconds.

### 8.5 `check-dist.ts` and `lib/dist-check.ts`

```ts
export interface DistFile { path: string; size: number }      // relative to dist, '/'
export function forbiddenFiles(files: DistFile[]): string[]   // *.wav, *.gif, */concept/*, */previews/*, playtest/*
export function absoluteUrls(html: string, code: { path: string; text: string }[]): string[]  // src=/href= in HTML; "/assets/" and "http(s)://" asset references in JS/CSS
export function firstDownload(files: DistFile[], bootStems: string[]): { bytes: number; files: string[] }
```

`firstDownload` counts `index.html`, every `.js` and `.css`, and every `assets/<stem>-<hash>.<ext>` whose stem is in the boot list. The boot list is `boot.backgrounds`, the `boot.sheets` images, `anims`, `audio` and `sandbox.ambience`, read from `game.json`. The script prints `dist: <n> files, <MB> total; first download <MB> (limit <maxFirstDownloadMB> MB)`. It exits 1 on any forbidden file, any absolute URL, a first download over the limit, or a missing `index.html`. It also prints a line if the JS contains `ajv` (Req 10.6), and the task fixes that before it is done.

### 8.6 Vite config

```ts
build: { outDir: 'dist', emptyOutDir: true, assetsInlineLimit: 0, chunkSizeWarningLimit: <measured Phaser chunk, KB, rounded up> },
preview: { port: 4173, strictPort: true },
```

`outDir` is relative to the root (`games/dead-air`). The build input stays the root `index.html` (Vite's default), so the playtest page is not built (Req 10.2). The chunk warning limit is a build setting, not a game number. It is set from the measured size in task 13 with a comment, so a real regression still warns.

## 9. Tests

| Test | Where | Covers |
|---|---|---|
| `scale.test.ts` | kit `render/` | the integer and fill cases of Req 2.11, plus the fast-check property for both modes (`numRuns: 500` each) |
| `palette.test.ts` | kit `render/` | parse, bad hex, unknown key, `themeColours` size |
| `sprite-manifest.test.ts` | kit `data/` | parse a generic fixture; each shape error with file and path in the message; unknown sheet and animation; frame out of range; `animsForSheet` order; `animSeconds` |
| `audio-manifest.test.ts` | kit `data/` | parse; unknown key; `shippedAudioFile` (`.wav` → `.ogg`, other extensions throw) |
| `asset-map.test.ts` | kit `data/` | prefix stripping, backslashes, missing path, `fileStem` |
| `side-walker.test.ts` | kit `actor/` | idle; walk right and left (x by speed × dt); clamp and idle at both edges; turn starts with no movement, lasts `turnSeconds`, then flips; reverse only when turning back to the sheet's facing; `flipX` per facing; record standing and walking; both keys means standing; NaN and negative dt |
| `assets.test.ts` | `games/dead-air/test` | Req 4.5, on the real files. Image sizes come from the PNG IHDR (`readPngSize`, 24 bytes). |
| `theme-keys.test.ts` | `games/dead-air/test` | Req 7.3: the palette keys in `boot` exist in the theme; `stage.css` uses the matching variable |
| `schemas.test.ts` (existing) | kit `data/` | + the new `game.json` blocks: a bad `facing`, a lower-case palette key |
| `colour-literals.test.ts` | `games/dead-air/test` | Req 7.4. `colour-patterns.ts` holds the hex, colour-function and named-colour patterns, moved out of `playtest/palette-literals.test.ts` (which imports them), plus `0x[0-9a-fA-F]{6}`. |
| `asset-scope.test.ts`, `palette-check.test.ts`, `dither-check.test.ts`, `dist-check.test.ts` | `tools/scripts/lib` | Req 8.8, 9.4, 10.2–10.4, on synthetic buffers and lists |
| `sandbox.spec.ts` | `games/dead-air/test/e2e` | Req 11.2–11.4 |

### 9.1 Smoke test

`playwright.config.ts` is a copy of the playtest one with `testDir: './e2e'`, `outputDir: test-results/smoke/`, `webServer: { command: 'pnpm dev', url: 'http://localhost:5173/', cwd: repoRoot, reuseExistingServer: !CI }`, Chromium at 1280×720 with `deviceScaleFactor: 1`, and `launchOptions.args: ['--use-angle=gl']`, which `SMOKE_ARGS` can override. **Finding (task 7):** headless Chromium on this machine defaults to SwiftShader, which logs four "GL Driver Message … GPU stall due to ReadPixels" warnings when it reads the WebGL canvas back. The game never calls `readPixels`. `--enable-unsafe-swiftshader` doesn't silence them. Hardware ANGLE (`--use-angle=gl` or `d3d11`) gives a clean console on every run, so the allow-list stays empty. A GPU-less CI runner may fall back to SwiftShader. Row 0c decides then between `SMOKE_ARGS` and an allow-list entry. `playwright.dist.config.ts` imports that config and replaces `webServer` (`pnpm exec vite preview --config games/dead-air/vite.config.ts`, url `http://localhost:4173/`) and `baseURL`.

`sandbox.spec.ts`:

1. `watchConsole(page)` collects `error`, `warning` and `pageerror`, minus the allow-list (empty).
2. `goto('/')`; `waitForFunction(() => __deadair?.scene() === 'sandbox' && __deadair.ready())`.
3. `fit()` is `{ mode: 'integer', deviceScale: 1, integer: true, cssWidth: 1280, cssHeight: 720, cssLeft: 0, cssTop: 0 }`. `camera().roundPixels` is true.
4. `x0 = player().x`; `keyboard.down('d')`; after 500 ms `player().anim === player.anims.walk`; after 1000 ms in total `keyboard.up('d')`; `x1 − x0 ≥ 0.5 × walkPxPerSecond` (read from `game.json` in the test). The pressed D is the first key, so it also starts the ambience.
5. `waitForFunction(() => __deadair.ambience() === 'playing')` (5 s timeout).
5a. `keyboard.press('F9')`: `fit().mode` is `fill`; press it again: `integer` (Req 2.14).
6. `page.screenshot({ path: games/dead-air/test/screenshots/sandbox.png })`.
7. The collected console problems equal `[]`.

### 9.2 Visual check (Playwright MCP, Req 11.6)

With `pnpm dev` running: `browser_resize` 1280×720, `browser_navigate` `http://localhost:5173/`, wait for the Sandbox, `browser_take_screenshot`, `browser_console_messages`, then read `assets/concept/02_drive.png` and compare. Expected differences, by design: no HUD, no road-event card, no Hitchhiker, the van parked rather than driving, no headlight cone (row 2), a different moon. What must match: 1 art px = 1 screen px (the van is about 320 px wide in both), palette colours only, crisp edges, the van and the player standing on the shoulder. The task report lists both.

## 10. Phaser 4.2.1 API used (Context7 `/phaserjs/phaser/v4.2.1`)

| API | Used in | Source |
|---|---|---|
| `import Phaser from 'phaser'` | everywhere | README "Installing Phaser from NPM" |
| `new Phaser.Game(config)`; `type: Phaser.WEBGL`; `backgroundColor`; `scene: [...]` | `main.ts`, `game-config.ts` | skills/game-setup-and-config |
| `pixelArt`, `antialias`, `antialiasGL`, `roundPixels` | `game-config.ts` | Phaser 4 Pixel Art Guide (`pixelArt` sets `antialias`/`antialiasGL` false and `roundPixels` true) |
| `scale: { mode: Phaser.Scale.NONE, width, height, zoom, parent, autoCenter: Phaser.Scale.NO_CENTER, expandParent: false }`; `game.scale.setZoom(n)` | `game-config.ts`, `fit-canvas.ts` | skills/scale-and-responsive (ScaleConfig, ScaleManager methods, Zoom: "any numeric value") |
| `this.load.json`, `.image`, `.spritesheet(key, url, { frameWidth, frameHeight })`, `.audio(key, url)`; events `progress`, `complete`, `loaderror`; `this.load.start()` outside `preload` | `boot.ts`, `sandbox.ts` | skills/loading-assets |
| `this.cache.json.get(key)` | `boot.ts` | skills/loading-assets (cache access) |
| `this.anims.create({ key, frames, frameRate, repeat })`, `this.anims.generateFrameNumbers(key, { frames })`, `this.anims.exists(key)` | `register-anims.ts` | skills/animations |
| `this.add.image(...).setOrigin`, `this.add.sprite(...)`, `sprite.play(key)`, `sprite.playReverse(key)`, `sprite.setFlipX(b)` | `sandbox.ts` | skills/animations ("Playing in Reverse") |
| `this.add.graphics()`, `fillStyle(colour, alpha)`, `fillRect`, `clear` | `boot.ts` | skills/loading-assets ("Loading with a Progress Bar") |
| `this.input.keyboard.addKeys(...)`, `key.isDown`, `this.input.keyboard.once('keydown', fn)` | `sandbox.ts`, `keys.ts` | skills/input-keyboard-mouse-touch |
| `this.sound.add(key, { loop, volume })`, `.play()`, `this.sound.locked`, `this.sound.once('unlocked', fn)` | `sandbox.ts` | skills/audio-and-sound ("Check and listen for UNLOCKED") |
| `this.cameras.main.roundPixels` | `sandbox.ts` | Pixel Art Guide ("Set `camera.roundPixels` to `true`") |
| `this.scene.start(key)`, `this.scene.key`, `game.scene.getScenes(true)` | `boot.ts`, `test-hook.ts` | skills/scenes |
| `game.destroy(true)` | `main.ts` (hot reload) | skills/game-setup-and-config (lifecycle) |

Exact signatures and nullability (`input.keyboard` is nullable, `cache.json.get` returns `any`, which goes straight into `parseSpriteManifest(json: unknown)`) are taken from `node_modules/phaser/types/phaser.d.ts` when each task uses them. `game.scene.getScenes(true)` and `game.destroy` are in the types but not in the Context7 snippets above, so task 4 checks them in the `.d.ts` before using them.

## 11. Risks and how each is handled

| Risk | Handling |
|---|---|
| Phaser's `.d.ts` fails under TS 7 with `skipLibCheck: false`, `exactOptionalPropertyTypes` | Task 3 runs `pnpm typecheck` straight after the install. If only Phaser's own files fail, set `skipLibCheck: true` in `games/dead-air/tsconfig*.json` with a comment (Req 1.7). The kit keeps it off. |
| NONE mode rewrites the canvas style or margins on resize | Task 4 reads the 4.2.1 source (4.4) and picks `setZoom` or a manual style plus `updateBounds()`. The smoke test checks the fit at 1280×720, and the MCP check resizes to 2560×1440 and 1366×657. |
| The software-WebGL deprecation warning in headless Chromium | `--enable-unsafe-swiftshader` (9.1), only if needed. |
| Audio stays locked in the test | The test's key press is real input, and Phaser resumes the `AudioContext` on `keydown` on `document.body`. The test waits up to 5 s for `playing`. |
| The kit index pulls Ajv into the game bundle | `"sideEffects": false`, and `check-dist` reports `ajv` in the JS. |
| `check:palette` fails on existing art, and the PNG save hook turns red | Expected. Task 11 lists the files and edits no art. The human decides: fix the art, or exempt a folder (D10). |
| Safari can't play OGG Vorbis | Out of scope (`tech.md` ships OGG). Listed in the task 10 report as a known gap. |
| Hot reload makes a second game | `import.meta.hot.dispose` destroys the game (4.5). |

## 12. Requirement traceability

| Req | Design | Task |
|---|---|---|
| 1 Phaser and the page | §2, §4.1, §4.3, §4.5, §10 | 3, 4 |
| 2 Canvas and scaling | §4.2–4.4 | 1, 3, 4, 9 |
| 3 Boot | §6.2, §6.3 | 5, 6 |
| 4 Keys and manifests | §5.1–5.3, §6.1, §9 | 5, 6 |
| 5 Sandbox | §5.5, §6.4 | 6, 8, 9 |
| 6 Ambience | §6.4 step 5 | 10 |
| 7 Data | §7 | 2, 3, 6, 14 |
| 8 `check:palette` | §8.2, §8.3 | 11, 12 |
| 9 `check:dither` | §8.4 | 12 |
| 10 `build:web` | §6.1, §8.5, §8.6 | 13 |
| 11 Tests and visual check | §9 | 1, 5, 7, 8, 9, 10, 13, 14 |
| 12 Docs and log | — | 2, 8, 14 |
