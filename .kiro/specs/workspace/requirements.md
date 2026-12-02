# Requirements: workspace

Row 0 of `docs/SPEC_QUEUE.md`. This spec puts Phaser 4 and the real game page on the 0p workspace, so the art can be seen running: a 1280×720 pixel-art canvas with whole-number scaling, a Boot scene that loads the asset manifests, and a thin Sandbox scene where the player walks past the van on Highway 9. It also replaces three 0p stubs with real scripts (`check:palette`, `check:dither`, `build:web`).

Sources: `.kiro/steering/{tech,performance,structure,art-rules,working-agreement,mcp-usage,testing,horror-feel,desktop,kit-boundary,data-rules}.md`, `.kiro/specs/desktop-build/{requirements,design}.md` (scaling and `dist/` notes), `docs/ART_BIBLE.md`, `games/dead-air/assets/sprites/anims.json`, `games/dead-air/assets/audio/audio.json`, `games/dead-air/data/game.json` and `areas.json`. Status: **approved** (2026-11-10), with two review changes: scale modes `integer`/`fill` (2.2–2.4, 2.8, 2.11–2.14, 5.10, D4), and tasks 1–10 run back to back.

## Introduction

- Game page: `games/dead-air/index.html`, served by `pnpm dev` at `http://localhost:5173/`. The playtest stays at `/playtest/`, and `pnpm test:ui` must still pass.
- Phaser 4.2.1 is the `latest` dist-tag on npm (published 2026-07-09, checked 2026-11-10). Every Phaser API used is checked in Context7 (`/phaserjs/phaser/v4.2.1`), never taken from a Phaser 3 example.
- Logic stays in the kit as pure TypeScript with no Phaser dependency: the scale calculation (`render/scale.ts`), theme colour lookup (`render/palette.ts`), the sprite and audio manifests (`data/sprite-manifest.ts`, `data/audio-manifest.ts`) and the side-view walker (`actor/side-walker.ts`, a new folder). Scenes in `games/dead-air/src/scenes/` read keys and call these functions.
- Out of scope, owned by later rows: the horror-kit MCP (0b), the Electron shell (0c), filters and shaders (2, render-palette), the OSD and meters on screen (3), exploration with rooms and exits (4), the title screen and menus (9a), the audio mix (14), `test:perf` (15b). The horror-kit MCP is still disabled, so this spec reads the JSON files directly and checks them with tests.

## Glossary

- **Logical canvas**: the 1280×720 drawing surface (`game.json` `resolution`). One art pixel is one logical pixel.
- **Device pixel**: a physical screen pixel. One CSS pixel is `devicePixelRatio` device pixels.
- **Scale**: device pixels per logical pixel. **Integer scale**: a scale of 1, 2, 3 and so on.
- **Letterbox**: the area around the scaled canvas, filled with palette colour K.
- **Fit**: the result of the scale calculation: device scale, CSS size and CSS offset of the canvas.
- **Sprite manifest**: `assets/sprites/anims.json` (sheets and animations). **Audio manifest**: `assets/audio/audio.json`.
- **Asset key**: the name Phaser stores an asset under. A background's key is its file stem (`bg_highway`), a sheet's key is its `anims.json` sheet key, which equals its image stem (`player`), and a sound's key is its `audio.json` key, which equals its file stem (`amb_highway`).
- **Boot set**: the assets Boot loads. Per `performance.md` rule 1 that is the title, UI kit, fonts, player and van. In this spec it is `bg_highway`, the `player` and `van` sheets and the two manifests (title, UI kit and fonts arrive with row 9a).
- **Asset URL map**: the build-time map from an asset path (`sprites/sheets/player.png`) to the URL Vite serves or emits.
- **Walker**: the kit state machine for one side-view character: position, facing and animation role (`idle`, `walk`, `turn`, `record`, `walkRecord`).
- **Test hook**: `window.__deadair`, a read-only object the smoke test uses to see the active scene, the fit, the player and the ambience state.

## Requirement 1: Phaser and the game page

1. THE SYSTEM SHALL add `phaser` 4.2.1, pinned exactly, as a dependency of `games/dead-air` only. `packages/horror-kit` SHALL NOT depend on Phaser (checked by reading every `package.json`).
2. WHEN `pnpm dev` runs THE SYSTEM SHALL serve `http://localhost:5173/` (the game) and `http://localhost:5173/playtest/` (the playtest) with HTTP 200, and `pnpm test:ui` SHALL pass unchanged.
3. THE game page SHALL paint palette colour K (`--k` from `assets/palette/dead-air-16.css`) as the page background from the first frame, with no white flash, no page scrollbars and no margin.
4. THE SYSTEM SHALL create one `Phaser.Game` with the WebGL renderer (row 2 needs WebGL filters). IF WebGL is not available THEN THE page SHALL show a one-line message in palette colours and log one `console.error`.
5. THE SYSTEM SHALL register exactly two scenes in this order: `boot` and `sandbox`.
6. THE design SHALL list every Phaser API the code uses with its Context7 source. An API that is not in the Phaser 4.2.1 docs or types SHALL NOT be used.
7. THE SYSTEM SHALL compile with `pnpm typecheck`, including the Phaser types. IF Phaser's own `.d.ts` files fail the strict settings THEN `skipLibCheck` MAY be enabled for `games/dead-air` only, with a comment saying why. The kit keeps `skipLibCheck: false`.

## Requirement 2: canvas and scaling

1. THE SYSTEM SHALL create the canvas at the logical size from `game.json` `resolution` (1280×720) with `pixelArt: true`, `antialias: false`, `antialiasGL: false` and `roundPixels: true`.
2. THE kit SHALL provide a pure function `fitScale(viewportCssWidth, viewportCssHeight, devicePixelRatio, baseWidth, baseHeight, mode)` with `mode` ∈ {`integer`, `fill`} that returns `{ mode, deviceScale, integer, cssWidth, cssHeight, cssLeft, cssTop }`.
3. WHILE the mode is `integer`, WHEN the viewport in device pixels is at least the logical size in both dimensions THE `fitScale` function SHALL return the largest integer scale that fits, `floor(min(deviceW / baseW, deviceH / baseH))`, so that one art pixel covers exactly n×n device pixels.
4. WHILE the mode is `integer`, IF the viewport in device pixels is smaller than the logical size in either dimension THEN `fitScale` SHALL return the fractional scale `min(deviceW / baseW, deviceH / baseH)` with `integer: false`. The canvas is never cropped (D3).
5. THE scaled canvas SHALL keep the 16:9 aspect ratio and SHALL never be stretched. Its device size is the logical size × the scale, rounded down to whole device pixels.
6. THE canvas SHALL be centred, with its left and top offsets on whole device pixels. The letterbox around it SHALL be palette colour K.
7. WHEN the window is resized or `devicePixelRatio` changes THEN THE SYSTEM SHALL compute the fit again and apply it before the next frame is drawn, and pointer coordinates SHALL map to logical pixels (Phaser's scale manager zoom is kept equal to the CSS scale).
8. WHILE the device scale is 1 or more THE canvas SHALL use `image-rendering: pixelated`. WHILE it is below 1 THE canvas SHALL use smooth filtering (`image-rendering: auto`) so that 1 px lines don't drop out (D3). This applies in both modes. In `integer` mode a scale of 1 or more is always a whole number.
9. THE scale SHALL be computed in device pixels, not CSS pixels (D4).
10. THE main camera SHALL have `roundPixels` on, and every sprite position the Sandbox sets SHALL be a whole number of logical pixels.
11. THE `fitScale` function SHALL have unit tests for: 1280×720 at DPR 1 (scale 1, no letterbox); 1920×1080 at DPR 1 (scale 1, offsets 320 and 180); 2560×1440 at DPR 1 (scale 2); 3840×2160 at DPR 1 (scale 3); 1280×720 at DPR 2 (device scale 2, CSS size 1280×720); 1536×730 at DPR 1.25 (device 1920×912, scale 1, CSS size 1024×576); 1366×657 at DPR 1 (fractional, about 0.9125, integer false); a zero-size viewport (scale 0, no NaN); and in `fill` mode 1920×1080 at DPR 1 (scale 1.5, no letterbox) and 1536×864 at DPR 1.25 (device 1920×1080, scale 1.5). A fast-check property SHALL hold in both modes for any viewport from 1×1 to 7680×4320 and DPR from 0.5 to 4: the scaled canvas fits inside the viewport, and the offsets centre it to within one device pixel. In `integer` mode the scale is an integer whenever the device viewport is at least the logical size. In `fill` mode the scale is at least the `integer` mode scale, and the canvas reaches the viewport edge (within one device pixel) on at least one axis.
12. THE scale mode SHALL come from `game.json` `display.scaleMode` (`integer` by default, or `fill`).
13. WHILE the mode is `fill` THE `fitScale` function SHALL return the largest fractional scale that fits, `min(deviceW / baseW, deviceH / baseH)`. The canvas is never cropped or stretched, keeps 16:9, and has a K letterbox only on the short side.
14. WHEN F9 is pressed in the Sandbox THE SYSTEM SHALL switch the scale mode between `integer` and `fill` and apply the new fit before the next frame. The switch is not saved: the saved setting belongs to the menus (row 9a). The test hook's `fit()` SHALL report the current mode.

## Requirement 3: Boot scene

1. THE Boot scene SHALL draw a loading bar from `game.json` `boot.loadingBar` (`rect`, `border`, `track`, `fill`). The colours are palette keys of the active theme (`game.json` `theme`, read from `packages/horror-kit/themes/<theme>.json`). The bar is made of hard-edged filled rectangles at alpha 1, with no gradient and no text.
2. THE Boot scene SHALL load `assets/sprites/anims.json` and `assets/audio/audio.json` through the Phaser loader, then parse both with the kit manifest parsers.
3. WHEN both manifests are parsed THE Boot scene SHALL load the Boot set from `game.json` `boot`: the backgrounds in `boot.backgrounds` and the sheets in `boot.sheets`, each sheet with the `frameWidth` and `frameHeight` from `anims.json`. Boot SHALL load nothing else (`performance.md` rule 1).
4. WHILE the Boot set loads THE bar's fill width SHALL be the loader progress (0 to 1) × the inner width of the bar, rounded down to whole pixels. While the two manifests load, the bar is drawn empty.
5. WHEN loading completes THE Boot scene SHALL register every animation in `anims.json` whose sheet is loaded, with the frames, `frameRate` and `repeat` exactly as written there, and then start the Sandbox scene (D5).
6. THE kit SHALL provide `animsForSheet(manifest, sheetKey)` so that a later scene can register the animations of a sheet it loads.
7. IF a manifest fails to parse, or a file fails to load THEN THE Boot scene SHALL stop, show the file and the reason in a plain DOM overlay in palette colours, log one `console.error` per failure, and SHALL NOT start the Sandbox.

## Requirement 4: asset keys and the manifests

1. THE SYSTEM SHALL take every asset key from data: `game.json` (`boot`, `player`, `sandbox`), `anims.json` and `audio.json`. Scene code SHALL NOT contain an asset key as a string literal.
2. THE kit manifest parsers SHALL check the shape of `anims.json` and `audio.json` and throw an error naming the file, the JSON path and the problem. A lookup of an unknown sheet, animation or sound key SHALL throw an error naming the key.
3. THE asset URL map SHALL list every runtime asset under `games/dead-air/assets` (PNG, OGG, JSON and XML files, excluding `concept/`, `sprites/previews/` and `icon/`). IF a path is not in the map THEN the lookup SHALL throw an error naming the path.
4. THE SYSTEM SHALL load a sound from the `.ogg` file next to the `.wav` named in `audio.json` (`tech.md`: WAV sources, OGG shipped).
5. A Vitest test on the real files SHALL check that: every `anims.json` sheet image exists in `assets/sprites/sheets/`; every sheet key equals its image stem; every sheet's frames fit in its image (`columns × frameWidth ≤ width`, `ceil(frames / columns) × frameHeight ≤ height`); the side JSON `sheets/<key>.json`, where it exists, matches the `anims.json` entry; every animation names an existing sheet and only frames below that sheet's `frames`; every `audio.json` key equals its file stem and has an `.ogg` file; and every key named in `game.json` `boot`, `player` and `sandbox` exists in the manifests or on disk.

## Requirement 5: Sandbox scene

1. WHEN Boot finishes THE Sandbox scene SHALL show `sandbox.background` (`bg_highway`) at (0, 0), at 1:1, behind everything.
2. THE Sandbox SHALL show the van sprite from `sandbox.van` (sheet `van`, animation `van-parked`) at `sandbox.van.x`, with its feet on `sandbox.groundY` and the origin from `anims.json`.
3. THE Sandbox SHALL show the player sprite (`player.sheet`) at `sandbox.playerStartX`, with its feet on `sandbox.groundY`, the origin from `anims.json`, in front of the van, facing `player.facing` and playing `player.anims.idle`.
4. WHILE A or ← is held, and neither D nor → is, THE player SHALL walk left at `player.walkPxPerSecond` logical pixels per real second. WHILE D or → is held, and neither A nor ← is, it SHALL walk right. WHILE both directions or neither are held it SHALL stand.
5. THE player's x SHALL stay between half the sheet's `frameWidth` and the canvas width minus half the `frameWidth`. WHILE the player pushes against either edge it SHALL stand (`idle` or `record`) and not play a walk animation in place.
6. WHEN the held direction is opposite to the facing THE player SHALL play `player.anims.turn` and not move until the turn ends. The turn lasts `frames.length / frameRate` of that animation (from `anims.json`). After the turn the facing is flipped and walking continues if the key is still held. The turn animation plays forwards when turning away from the sheet's facing and in reverse when turning back. The sprite is mirrored (`flipX`) whenever the facing differs from the sheet's facing.
7. WHILE R is held THE player SHALL play `player.anims.record` when standing and `player.anims.walkRecord` when walking (D6). WHEN R is released the walk or idle animation SHALL resume.
8. THE position, facing and animation role SHALL come from the kit walker (`stepWalker`). The scene only reads keys, calls the walker each frame and plays an animation when the role or direction changes. THE `update()` loop SHALL not allocate (the input and state objects are reused, `performance.md` rule 6).
9. THE Sandbox SHALL contain no game rules (no meters, clock or Commands). It is a viewer for the art.
10. WHEN F9 is pressed THE Sandbox SHALL call the stage's scale-mode switch (2.14). It holds no scale logic itself.

## Requirement 6: ambience and audio unlock

1. THE Sandbox SHALL load the sound `sandbox.ambience` (`amb_highway`) when it starts, and only that sound.
2. WHEN the first key is pressed in the Sandbox THE SYSTEM SHALL start that sound as a loop, once. IF the sound manager is locked THEN it SHALL start on Phaser's `unlocked` event.
3. THE sound's volume SHALL be `save.settingsDefaults.volume.master × save.settingsDefaults.volume.ambience` from `game.json` (0.8 × 0.8).
4. IF `audio.json` does not mark the sound as `loop: true` THEN THE Sandbox SHALL log one `console.error` and not play it.
5. BEFORE the first key press no sound SHALL play.

## Requirement 7: data for the new numbers

1. THE SYSTEM SHALL add these blocks to `game.json`, with the proposed values in D1 and D2: `boot { background, loadingBar { rect, border, track, fill }, backgrounds[], sheets[] }` (`background` is the palette key of the canvas clear colour and the letterbox, K), `player { sheet, facing, walkPxPerSecond, anims { idle, walk, turn, record, walkRecord } }`, `sandbox { background, ambience, groundY, playerStartX, van { sheet, anim, x } }`, `display { scaleMode }` (`integer`), and `performance.maxFirstDownloadMB` (10, from `performance.md`).
2. THE kit `game.schema.json` SHALL describe these blocks (palette keys as `^[A-Z][A-Z0-9]*$`, rectangles as 4 integers ≥ 0, `facing` ∈ {`left`, `right`}), and `pnpm validate:data` SHALL exit 0. The schema SHALL name no DEAD AIR asset (`check:kit-boundary` passes).
3. A test SHALL check that `boot.background` and every palette key in `boot.loadingBar` exist in the active theme, and that the page stylesheet paints the letterbox with the CSS variable of `boot.background` (`--k`).
4. Scene and stage code SHALL contain no tuning number and no colour literal (hex string, `0xRRGGBB`, `rgb(` and the like). Colours come from the theme, numbers from data. A Vitest test SHALL scan `games/dead-air/src` and `games/dead-air/index.html` for colour literals, as the playtest test does for its own folder.
5. WHEN a value changes how the game plays or looks THE SYSTEM SHALL update `docs/GDD.md` in the same diff: §13 (walk speed), §16 (the two scale modes, `integer` by default and `fill` available, the letterbox, behaviour below 1×, and F9 in the Sandbox).

## Requirement 8: `check:palette`

1. THE `check:palette` script SHALL check every PNG under `games/*/assets` except files under `concept/`, files under `fonts/`, and files whose name starts with `fx-`.
2. THE allowed colours SHALL be the 16 palette colours of the game's active theme (`games/<game>/data/game.json` `theme` → `packages/horror-kit/themes/<theme>.json`).
3. A PNG SHALL fail IF any pixel with alpha 255 has an RGB value outside the palette, or any pixel has an alpha between 1 and 254. The RGB of pixels with alpha 0 is ignored.
4. FOR each failing file THE script SHALL print the path, the number of off-palette pixels with up to five of the most frequent off-palette colours (hex, count, first x,y), and the number of partial-alpha pixels with the first x,y. It SHALL end with a summary line `check:palette: <n> files, <m> failed` and exit 1 if any file failed, else 0.
5. WHEN PNG paths are given as arguments, or appear in the hook JSON on stdin (as for `test:related`) THE script SHALL check only those that are in scope. Otherwise it SHALL check every PNG in scope.
6. AFTER the palette check THE `check:palette` script SHALL run the dither check (Requirement 9) on the same files and print its warnings. The warnings SHALL NOT change the exit code.
7. THE script SHALL read every PNG colour type and bit depth (8-bit and 16-bit, indexed, grey, RGB, RGBA). IF a file cannot be decoded THEN it SHALL count as failed, with the reason printed.
8. THE checks SHALL be pure functions on RGBA buffers with unit tests: on-palette passes; one off-palette pixel fails with the right colour and coordinate; partial alpha fails; a transparent pixel of any RGB passes; the scope rules (`concept/`, `fonts/`, `fx-*`); paths from arguments and from stdin.
9. THE task that adds the script SHALL run it on the current assets and list every failing file in its report. Art files SHALL NOT be edited.

## Requirement 9: `check:dither`

1. THE `check:dither` script SHALL check every PNG under `games/*/assets` except `concept/` and `fx-*` files.
2. A checkerboard window is a 2×2 block of opaque pixels where the two diagonals each have one colour and the two colours differ. A checkerboard patch is a square of checkerboard windows. A patch larger than 16×16 px (17×17 px or more, so 16×16 windows or more) SHALL be reported.
3. FOR each PNG with such a patch THE script SHALL print the path and the position and size in pixels of its largest patch, and end with `check:dither: <n> files, <m> with large dither`. It SHALL always exit 0 (a warning, `tech.md`), including when a file cannot be decoded, in which case it prints the reason.
4. THE detector SHALL be a pure function with unit tests: a 16×16 px checkerboard is not reported; a 17×17 px one is reported with its position; a strip 4 px wide and 100 px long is not reported; a solid area and two-colour stripes are not reported; windows with a transparent pixel don't count.
5. Arguments and stdin work as in 8.5.

## Requirement 10: `build:web`

1. THE `build:web` script SHALL run `validate:data`, then build the game with Vite (`base: './'`) into `games/dead-air/dist`, then run the dist check (10.2 to 10.4). Any failure exits 1.
2. THE dist folder SHALL contain `index.html` and only runtime files: no `*.wav`, no `*.gif`, nothing from `concept/` or `sprites/previews/`, and not the playtest page (desktop-build Req 1.2).
3. EVERY URL in `dist/index.html` and every asset URL in the emitted JS and CSS SHALL be relative (no leading `/`, no `http`), so that the same folder runs from any web path and under `app://game/` (desktop-build Req 1.1).
4. THE dist check SHALL print the total size and the first-download size (`index.html`, the JS and CSS, the Boot set, the two manifests and the Sandbox ambience) and exit 1 IF the first download is over `performance.maxFirstDownloadMB`.
5. THE build SHALL keep assets as separate files (no inlined data URLs), so that Phaser loads them by URL and the desktop protocol serves them.
6. THE game bundle SHALL NOT include Ajv. The kit is marked side-effect free so that unused kit modules are dropped. The task checks the emitted JS for `ajv`.
7. WHEN the built folder is served with `vite preview` THE smoke test (11.4) SHALL pass against it too (`pnpm test:smoke:dist`).

## Requirement 11: tests and visual check

1. THE kit SHALL have unit tests for `fitScale` (2.11), the manifest parsers and lookups, `animsForSheet`, the theme colour lookup, and the walker (every role, both turn directions, the clamp at both edges, no movement during a turn, R while standing and while walking).
2. THE root script `test:smoke` SHALL run a Playwright test (Chromium, viewport 1280×720, device scale factor 1) against the dev server. The test opens `/`, waits until the test hook reports the `sandbox` scene ready, checks the fit (mode `integer`, device scale 1, CSS size 1280×720, offset 0,0), presses and holds D for 1 s, and checks that the player's x increased by at least half of `player.walkPxPerSecond` while `player.anims.walk` played, and that the ambience is playing. It then saves a screenshot to `games/dead-air/test/screenshots/sandbox.png`.
3. THE smoke test SHALL fail on any console error, any uncaught page error and any console warning (D8). The warning allow-list starts empty, and every entry added needs a comment saying why.
4. THE same spec file SHALL run against the built folder with `pnpm test:smoke:dist` (10.7).
5. `games/dead-air/test/screenshots/` SHALL be ignored by git except a `README.md`, as the playtest screenshots are.
6. BEFORE a task that changes what is on screen is marked done, Kiro SHALL use the Playwright MCP to open `http://localhost:5173/` at 1280×720, take a screenshot, compare it with `assets/concept/02_drive.png`, and write the differences in the task report: art scale, colours, crispness, what is missing by design (the HUD, the event card, headlights), and anything that looks wrong.
7. AFTER every task `pnpm typecheck`, `pnpm test`, `pnpm validate:data` and `pnpm check:kit-boundary` SHALL pass. From the task that adds it, `pnpm test:smoke` SHALL pass. Any task that changes the Vite config, a `tsconfig`, a `package.json` or the dev server SHALL also pass `pnpm test:ui`.

## Requirement 12: docs and log

1. `.kiro/steering/structure.md` SHALL list the kit `actor/` folder, `games/dead-air/index.html`, `src/scenes/`, `src/stage/`, `src/assets/`, `src/dev/`, `test/e2e/` and `test/screenshots/`.
2. `.kiro/steering/tech.md` SHALL list `test:smoke` and `test:smoke:dist` in the hook script table.
3. `docs/GDD.md` §13 and §16 SHALL be updated (7.5).
4. WHEN the spec is done THE SYSTEM SHALL mark row 0 done in `docs/SPEC_QUEUE.md` and add a row to `docs/KIRO_USAGE.md` (date, spec, what Kiro did, what the human changed, the Context7 and Playwright MCP calls that changed a decision).
5. Every task SHALL be one local commit with the message `workspace: task N – <title>`. Nothing is pushed.

## Decisions (defaults applied; change any in review)

| # | Question | Default | Why |
|---|---|---|---|
| D1 | Walk speed (`player.walkPxPerSecond`). Not in the data or the GDD yet. | **120 px/s (DRAFT)**: about 10.7 s to cross 1280 px. | The human picks game-feel numbers. 120 is a starting value to tune in the Sandbox. |
| D2 | Layout and colours not in the data yet. | **DRAFT:** `sandbox.groundY` 524 (the shoulder of `bg_highway` is rows 452–527, the road edge line is at row 528, measured at x = 700); `sandbox.playerStartX` 820; `sandbox.van.x` 500 (moved from 640/300 in review so the van clears the billboard text); `boot.loadingBar.rect` [480, 354, 320, 12], `border` C1, `track` K, `fill` C1. | Measured from the background or picked to be centred. The human confirms them. |
| D3 | Viewports smaller than 1280×720 device pixels (a 1366×768 laptop browser is about 1366×657 CSS px). | **Fit at a fractional scale, with smooth filtering below 1×.** Never crop. | It is the same rule as `fitScale` in the desktop-build design. Nearest-neighbour downscaling drops 1 px lines, and cropping hides the OSD. |
| D4 | Integer in device pixels or in CSS pixels, and what to do on 1080p screens. | **Integer by default, fill available, human to pick after seeing both.** The scale is counted in device pixels. `display.scaleMode` is `integer` (on a 1920×1080 screen the game shows at 1×, 1280×720 device px with bars) or `fill` (1.5× on 1080p, a letterbox only on the short side). F9 in the Sandbox switches between them at runtime. The menus (row 9a) own the saved setting. | 1 art px = n×n device px is what keeps the art from shimmering (`tech.md`). Any 1080p screen gets 1× with wide black bars in `integer` mode, even in fullscreen, because 1080 / 720 = 1.5. `fill` uses the screen, but its pixels are uneven (pixelated filtering at 1.5×). (Amended in review.) |
| D5 | Register "every animation" while Boot loads only the player and the van. | **Boot registers every animation whose sheet it loaded.** The Vitest asset test checks every animation in `anims.json`, and `animsForSheet` lets later scenes register theirs. | Loading every sheet in Boot would break `performance.md` rule 1. The five `standoff-*` sheets alone are 32 MB of textures. |
| D6 | R held while walking. | **Plays `player-walk-record`** (it exists in `anims.json`; GDD §13: R records while you move). | Without it, R and D together would play the walk animation and ignore R, or slide the record pose. |
| D7 | Test hook in the production build. | **Yes, read-only** (`window.__deadair`). | The dist smoke test (10.7) and the Electron smoke test (row 0c) need it. It exposes no state that can be changed. |
| D8 | Console warnings in the smoke test. | **They fail it**, like errors (empty allow-list). Chromium runs WebGL on hardware ANGLE (`--use-angle=gl`), because the SwiftShader default logs "GPU stall due to ReadPixels" warnings (found in task 7; `--enable-unsafe-swiftshader` doesn't help). | This matches the playtest rule (no errors or warnings). |
| D9 | PNG decoder for the scripts. | **`pngjs` 7.0.0** and `@types/pngjs` 6.0.5 as root devDependencies. | It decodes every colour type and bit depth to 8-bit RGBA, has no dependencies and no install scripts. `fast-png` returns raw channels, so we would have to normalise them ourselves. |
| D10 | `icon/` and `palette/` in the `check:palette` scope. | **In scope** (`tech.md` exempts only `concept/`, `fonts/`, `fx-*`). Failures are reported, not fixed. | It follows the contract. If the icons fail, the human decides whether to exempt `icon/`. |
| D11 | Sandbox ambience: loaded by Boot or by the Sandbox. | **By the Sandbox** in its own `preload` (`performance.md` rule 1: a scene loads its own ambience). | It is not part of the Boot set. |
| D12 | Phaser in the kit (`render/phaser` adapter). | **Not yet.** The Phaser calls (registering animations, loading by key) live in game glue. Row 16 (kit-extract) can move them into an adapter. | It keeps the kit free of Phaser while the API settles. |
