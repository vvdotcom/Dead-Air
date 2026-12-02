# Tasks: workspace

One task = one reviewable diff, about 30 minutes, one local commit: `workspace: task N – <title>`. Nothing is pushed. Run from `dead-air/`. Run one task at a time and stop for review after each (working-agreement.md).

Pacing (review change 2): tasks 1–10 run back to back without stopping. After each one: run its "Done when" checks, fix failures in code, tick the box, commit. Stop after task 10 with a report, and leave `pnpm dev` running. Tasks 11–14 wait for the next go-ahead.

Every task ends with `pnpm typecheck`, `pnpm test`, `pnpm validate:data` and `pnpm check:kit-boundary` passing. From task 7 on, `pnpm test:smoke` passes too. A task that changes the Vite config, a `tsconfig`, a `package.json` or the dev server also passes `pnpm test:ui` (the playtest must keep working). A task that changes what is on screen (marked **UI**) is done only after the Playwright MCP check of design §9.2: open `http://localhost:5173/` at 1280×720, take a screenshot, read the console, compare with `assets/concept/02_drive.png`, and write the differences in the task report. Look up every Phaser, Vite, Vitest and Playwright API in Context7 before using it (design §10).

Order: tasks 1–4 put a correctly scaled, empty Phaser canvas on the page, with its numbers in data. Tasks 5–7 load the real manifests and art and guard them with the smoke test. Tasks 8–10 make the Sandbox walkable and audible. Tasks 11–13 replace the three stubs. Task 14 is the final check.

## Canvas

- [x] 1. Kit `fitScale` and theme colours
  - `packages/horror-kit/src/render/scale.ts` (design §4.2) with the `mode` parameter, and `scale.test.ts`: the integer and fill cases of Req 2.11 and the fast-check property for both modes (`numRuns: 500` each).
  - `src/render/palette.ts` (design §5.4) and `palette.test.ts`.
  - Export both from `src/index.ts`.
  - Done when: the tests pass; `pnpm check:kit-boundary` exits 0.
  - _Requirements: 2.2–2.6, 2.9, 2.11, 2.13, 11.1 (scale, palette)_

- [x] 2. Data for the Boot set, the player and the Sandbox
  - `game.json`: `boot`, `player`, `sandbox`, `display.scaleMode` (`integer`), `performance.maxFirstDownloadMB` with the D1/D2 values (design §7). The commit message lists each new number as "DRAFT, from requirements D1/D2".
  - `packages/horror-kit/schemas/game.schema.json`: the three blocks, `display` and `maxFirstDownloadMB` (design §7), with negative schema tests (a bad `facing`, a lower-case palette key, an unknown `scaleMode`) in `src/data/schemas.test.ts`.
  - `games/dead-air/test/theme-keys.test.ts`: `boot.background` and the `boot.loadingBar` keys exist in the active theme (Req 7.3; the stylesheet half of 7.3 is added in task 3).
  - `docs/GDD.md` §13: the walk speed line.
  - Done when: `pnpm validate:data` exits 0; the tests pass; `pnpm check:kit-boundary` exits 0.
  - _Requirements: 2.12, 7.1–7.3, 7.5 (§13)_

- [x] 3. Phaser and the game page
  - `pnpm add phaser@4.2.1 --filter dead-air` (exact pin). Check that no other `package.json` gained Phaser.
  - `games/dead-air/index.html` (design §4.1), `src/stage/stage.css`, `src/stage/theme.ts` (theme glob, kit `parseTheme`), `src/stage/game-config.ts` (design §4.3), and `src/main.ts` creating the game at zoom 1 with one empty scene; the canvas clears to `themeColour(theme, boot.background)`.
  - `pnpm typecheck` straight away. If only Phaser's `.d.ts` files fail, set `skipLibCheck: true` in `games/dead-air/tsconfig.json` and `tsconfig.test.json` with a comment (Req 1.7). Record the outcome in the report.
  - `theme-keys.test.ts`: `stage.css` paints `html`, `body` and `#stage` with `var(--<boot.background lower-cased>)`.
  - Done when: with `pnpm dev` running, `Invoke-WebRequest http://localhost:5173/` and `/playtest/` both return 200; `pnpm test:ui` passes; the MCP check shows a K page with a 1280×720 canvas and no console errors or warnings. **UI**
  - _Requirements: 1.1–1.3, 1.5, 1.7, 2.1, 7.3_

- [x] 4. Fit the canvas and the test hook
  - Read `node_modules/phaser/src/scale/ScaleManager.js` (4.2.1) and confirm how NONE mode applies `zoom` and margins. Pick `setZoom` or the manual-style fallback (design §4.4) and say which in the report.
  - `src/stage/fit-canvas.ts` (`createStage` with the mode from `display.scaleMode`, `setMode`, `toggleMode`), `src/stage/current-stage.ts`, `src/stage/boot-error.ts`, the WebGL check (Req 1.4), and `import.meta.hot.dispose` in `main.ts` (design §4.5).
  - `src/dev/test-hook.ts` with `version`, `scene`, `ready` (false for now), `fit` (with `mode`), `camera`, `errors`. Check `game.scene.getScenes` and `game.destroy` in `phaser.d.ts` first.
  - `docs/GDD.md` §16: the two scale modes (design §7).
  - Done when: the MCP check at 1280×720 shows `__deadair.fit()` = mode `integer`, scale 1 at 0,0; after `browser_resize` to 2560×1440 it shows scale 2 with `image-rendering: pixelated`; at 1920×1080 it shows 1× with bars in `integer` mode, and 1.5× with no bars with a scratch edit of `display.scaleMode` to `fill` (reverted before the commit; the hook stays read-only, D7; F9 arrives in task 9); at 1366×657 it shows a fractional fit with smooth filtering and a K letterbox, with no stretching; `pnpm test:ui` passes. **UI**
  - _Requirements: 1.4, 2.6–2.8, 2.10 (camera), 2.12, 2.14 (stage side), 7.5 (§16)_

## Manifests and Boot

- [x] 5. Kit manifests and asset map, checked against the real files
  - `src/data/sprite-manifest.ts`, `audio-manifest.ts`, `asset-map.ts` (design §5.1–5.3), each with its test on generic fixtures (`hero`, `door`, `wind`). Export them.
  - `packages/horror-kit/package.json`: `"sideEffects": false`.
  - `games/dead-air/test/assets.test.ts` (Req 4.5) with `tools/scripts/lib/png.ts` `readPngSize` (IHDR only; `readPng` comes in task 11).
  - Done when: the tests pass; any mismatch `assets.test.ts` finds in `anims.json`, `audio.json` or a sheet JSON is listed in the report and not fixed in the art; `pnpm check:kit-boundary` exits 0; `pnpm test:ui` passes (kit `package.json` changed).
  - _Requirements: 3.6, 4.2, 4.4, 4.5, 11.1 (manifests)_

- [x] 6. Asset URL map and the Boot scene
  - `vite.config.ts`: `build.assetsInlineLimit: 0` (the rest of design §8.6 comes in task 13).
  - `src/assets/asset-urls.ts`, `manifests.ts`, `register-anims.ts`; `src/scenes/boot.ts` (design §6.2, §6.3); a placeholder `src/scenes/sandbox.ts` that shows only `sandbox.background` and sets `ready`.
  - `games/dead-air/test/colour-literals.test.ts` and `colour-patterns.ts`. `playtest/palette-literals.test.ts` imports the shared patterns, and its results don't change.
  - Done when: the MCP check shows `bg_highway` at 1:1 with `__deadair.scene()` = `sandbox`; a screenshot taken during Boot shows the bar (if Boot is too fast to catch, slow the network with `browser_run_code_unsafe` and CDP `Network.emulateNetworkConditions`, or say in the report that it couldn't be caught); a scratch edit of a sheet `image` in `anims.json` (reverted before the commit) shows the boot-error overlay with one `console.error` and no Sandbox; `pnpm test:ui` passes. **UI**
  - _Requirements: 3.1–3.5, 3.7, 4.1, 4.3, 5.1, 7.4_

- [x] 7. Smoke test
  - `games/dead-air/test/playwright.config.ts`, `tsconfig.e2e.json`, `e2e/helpers.ts`, `e2e/sandbox.spec.ts` with steps 1–3, 6 and 7 of design §9.1 for now (the D press and the ambience come in tasks 9 and 10).
  - `tsconfig.test.json` excludes `test/e2e` and the Playwright configs. Root `typecheck` adds `tsc -p games/dead-air/test/tsconfig.e2e.json`. Root script `test:smoke`.
  - `games/dead-air/test/screenshots/README.md`. `.gitignore` gets `games/dead-air/test/screenshots/*` and `!games/dead-air/test/screenshots/README.md`.
  - Run it once without extra Chromium flags. If a WebGL warning appears, find the flag that removes it (D8), and say which in the report. (Done: `--use-angle=gl`, see design §9.1.)
  - Done when: `pnpm test:smoke` passes and writes `sandbox.png`; `pnpm test:ui` passes.
  - _Requirements: 11.2 (partly), 11.3, 11.5, 11.7_

## Sandbox

- [x] 8. Kit walker
  - `packages/horror-kit/src/actor/side-walker.ts` and `side-walker.test.ts` (design §5.5, §9). Export it.
  - `.kiro/steering/structure.md`: the kit `actor/` folder.
  - Done when: the tests pass; `pnpm check:kit-boundary` exits 0.
  - _Requirements: 5.4–5.8 (kit side), 11.1 (walker), 12.1 (kit)_

- [x] 9. Van, player and movement
  - `src/scenes/sandbox.ts` steps 1–4 and 6 plus `update` (design §6.4), including F9 → `getStage().toggleMode()`; `src/scenes/keys.ts`; the hook's `player()` reader.
  - Smoke test step 4 (hold D for 1 s; x increased; walk animation), and F9 pressed twice: `fit().mode` goes `integer` → `fill` → `integer`.
  - Done when: `pnpm test:smoke` passes; in the MCP check, each of these looks right: idle, walk right, turn to the left (forwards, then mirrored), walk left, turn back (in reverse), R standing (`player-record`), R walking (`player-walk-record`), standing still while pushing against either edge, and F9 at 1920×1080 switching between 1× with bars and 1.5×; the comparison with `02_drive.png` is in the report. **UI**
  - _Requirements: 2.10, 2.14, 5.1–5.10, 11.2 (D press)_

- [x] 10. Ambience after the first key press
  - `sandbox.ts` `preload` and step 5 (design §6.4); the hook's `ambience()`.
  - Smoke test step 5.
  - Done when: `pnpm test:smoke` passes (ambience `playing` after D); in the MCP check, `ambience()` is `none` before any key and `playing` after one, with no console warning about the AudioContext; a scratch edit setting `amb_highway` `loop: false` (reverted before the commit) logs the error and plays nothing. The report notes the Safari/OGG gap. **UI**
  - _Requirements: 6.1–6.5, 11.2 (ambience)_

## Scripts

- [x] 11. `check:palette`
  - Root devDependencies `pngjs@7.0.0` and `@types/pngjs@6.0.5`. Confirm the ESM import form (design §2) with `node --input-type=module -e "import { PNG } from 'pngjs'; console.log(typeof PNG.sync.read)"`.
  - `tools/scripts/lib/png.ts` `readPng`; `lib/asset-scope.ts`; `lib/palette-check.ts`; `read-stdin.ts` `pickFiles` (its existing tests keep passing); `check-palette.ts` (design §8.2, §8.3, without the dither section for now). Tests per Req 8.8.
  - Root script `check:palette` replaces the stub.
  - Run `pnpm check:palette` on the current assets. Paste the summary and every failing file into the report. Don't edit any art file (Req 8.9).
  - Done when: the tests pass; the exit code matches what the script found (0 if clean, 1 if not); `'{"file":"games/dead-air/assets/backgrounds/bg_highway.png"}' | pnpm check:palette` checks that one file only; `pnpm test:ui` passes (root `package.json` changed).
  - _Requirements: 8.1–8.5, 8.7–8.9_

- [x] 12. `check:dither`
  - `tools/scripts/lib/dither-check.ts` and its tests (Req 9.4); `check-dither.ts`. `check-palette.ts` prints the dither warnings for its files (Req 8.6).
  - Root script `check:dither` replaces the stub.
  - Run `pnpm check:dither` on the current assets and paste the list into the report. The older backgrounds are expected to be listed; `art-rules.md` says to leave them.
  - Done when: the tests pass; `pnpm check:dither` exits 0 whatever it finds; `check:palette` gives the same exit code as in task 11.
  - _Requirements: 8.6, 9.1–9.5_

- [x] 13. `build:web` and the dist smoke test
  - `vite.config.ts`: the rest of design §8.6 (`outDir`, `emptyOutDir`, `preview`, and `chunkSizeWarningLimit` from the measured Phaser chunk, with a comment).
  - `tools/scripts/lib/dist-check.ts` with tests; `check-dist.ts` (design §8.5). Root scripts `build:web` (replaces the stub) and `test:smoke:dist`; `games/dead-air/test/playwright.dist.config.ts`.
  - Done when: `pnpm build:web` exits 0 and prints the sizes, with the first download under 10 MB; `dist/` has no WAV, GIF, concept, preview or playtest file and no absolute URL; the JS has no `ajv`; `pnpm test:smoke:dist` passes; `pnpm test:ui` passes.
  - _Requirements: 10.1–10.7, 11.4_

## Final

- [x] 14. Final check, docs and log
  - `docs/GDD.md` §16: check that it still matches the code (written in task 4), and add the default the human picked for `display.scaleMode` (D4).
  - `.kiro/steering/structure.md` (Req 12.1, the game folders) and `.kiro/steering/tech.md` (`test:smoke`, `test:smoke:dist` in the hook script table).
  - Run `pnpm typecheck`, `pnpm test`, `pnpm validate:data`, `pnpm check:kit-boundary`, `pnpm check:dither`, `pnpm test:ui`, `pnpm test:smoke` and `pnpm test:smoke:dist`, and confirm each exits 0. Run `pnpm check:palette`. If it still exits 1 because of existing art, repeat the task 11 findings.
  - A last MCP check against `02_drive.png`. **UI**
  - Re-read `requirements.md` and tick each criterion against a test, a script output or a screenshot. List any criterion that is not covered.
  - Mark row 0 done in `docs/SPEC_QUEUE.md`. Add a row to `docs/KIRO_USAGE.md` (date, spec `workspace`, what Kiro built, what the human changed, the Context7 and Playwright MCP calls that changed a decision).
  - _Requirements: 7.5 (§16), 11.6, 11.7, 12.1–12.5_

## Coverage (task 14)

Every criterion is covered by a unit test, a script run, `test:smoke` / `test:smoke:dist` or a Playwright MCP check recorded in the commits:

- **Unit tests:** 2.2–2.6, 2.9, 2.11, 2.13 (`scale.test.ts`); 3.6, 4.2, 4.4 (manifest tests); 4.5 (`assets.test.ts`); 5.4–5.8 (`side-walker.test.ts`); 7.1–7.4 (`schemas.test.ts`, `theme-keys.test.ts`, `colour-literals.test.ts`); 8.3–8.5, 8.8, 9.2, 9.4 (script tests); 10.2–10.4 (`dist-check.test.ts`).
- **Smoke tests:** 2.1, 2.6, 2.10, 2.14, 3.5, 5.1–5.4, 6.2, 6.5, 10.7, 11.2–11.4.
- **MCP checks only (no automated test):**
  - 1.4: no WebGL gives the overlay and one error (task 14).
  - 2.7: window resize; a DPR change was not exercised.
  - 2.8: filtering at 0.9125×, 1×, 1.5× and 2×.
  - 3.1, 3.4: the loading bar, with delayed requests.
  - 3.7: three load-error cases.
  - 5.5–5.7: the turn, record and edge poses.
  - 6.4: `loop: false`.
- **Script runs:** 8.9 (94 files, 0 failed) and 9.3 (2 warnings: `bg_attic.png`, `bg_attic_tape.png`).
- **Not covered:** 2.7 for a DPR change without a resize, and the 6.2 path where audio stays locked until `unlocked` fires. In both the test browser and the MCP browser the audio was already unlocked by the first keydown.
