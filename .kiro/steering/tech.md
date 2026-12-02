---
inclusion: always
---

# Tech

- **Language:** TypeScript, `strict: true`. No `any` in packages/horror-kit.
- **Engine:** Phaser 4 (latest 4.x at install time, 4.2+; check the version, don't assume an API from memory, and never copy Phaser 3 examples: use Context7 for Phaser 4 docs). VHS layers, palette swaps and light pools are Phaser 4 filters/shaders. Arcade physics only where needed; most movement is scripted.
- **Build:** Vite with `base: './'`. One build, two shells: the static site (web, for the judges' link) and the Electron desktop app (`apps/desktop`, Windows installer + portable exe, macOS dmg, Linux AppImage). See `desktop.md` and `.kiro/specs/desktop-build/`.
- **Performance:** must hold the budget in `performance.md` (60 fps on a 4 GB laptop with integrated graphics; under 96 MB of textures; load per area).
- **Tests:** Vitest for logic (kit systems are pure TypeScript and fully unit-tested without Phaser). Playwright for one smoke test that boots the game and reaches the title screen.
- **Package manager:** pnpm workspaces: `packages/horror-kit`, `games/dead-air`, later `games/home-movies`.
- **Rendering:** 1280×720 logical resolution, `pixelArt: true`, `roundPixels: true`, `antialias: false`. Scale by whole numbers only (1×, 2×, 3×; letterbox the rest, never stretch to fit) and snap the camera to whole pixels, or the art shimmers and blurs. Lighting is drawn as hard-edged masks or palette steps, not alpha gradients (see art-rules). Every colour on screen comes from the active theme's 16-colour palette (`packages/horror-kit/themes/*.json`).
- **Data:** all tuning lives in `games/dead-air/data/*.json` and is validated against `packages/horror-kit/schemas/*.json` (Ajv) at build time and in tests.
- **Audio:** WAV sources in `assets/audio`; ship the `.ogg` copies. Keys come from `assets/audio/audio.json`.
- **Saves:** local only, never cloud. Four slots (`auto`, `slot-1..3`) in a versioned, checksummed envelope; desktop writes files in the user-data folder via the preload IPC, web uses `localStorage`. Autosave at dusk, manual save in the van. See `saves.md` and `.kiro/specs/save-load/`.

## Hook script contract

The hooks in `.kiro/hooks` call these npm scripts with `npm run --if-present`. Add them as soon as the workspace exists:

| Script | Does |
|---|---|
| `validate:data` | Validate every JSON in `games/*/data` against the kit schemas. Exit 1 on error. |
| `check:palette` | Fail if any PNG in `games/*/assets` (except `concept/`, `fonts/` (white glyphs, tinted at runtime) and `fx-*` sheets) uses a colour outside the theme palette or partial alpha. |
| `check:dither` | Warn (exit 0) listing any PNG in `games/*/assets` (except `concept/` and `fx-*`) with a checkerboard dither patch larger than 16×16 px. Run it from `check:palette`. |
| `check:kit-boundary` | Fail if any file in `packages/horror-kit/src` or `tools/horror-kit-mcp/src` imports from `games/` or names a NIGHT STRINGER entity, area or asset. |
| `test:related` | `vitest related --run` on the saved file. |
| `test:save` | Save round-trip, migration and damaged-tape tests (kit + game), including `games/dead-air/test/fixtures/save-v1.json`. |
| `test:perf` | Playwright: play a scripted night in the web build for 60 s with CPU throttled 4× (CDP); fail if p95 frame time > 16.7 ms, textures > 96 MB or heap > 400 MB. |
| `test:desktop` | Desktop unit tests + the Playwright Electron smoke test (launch, title, save, relaunch, load). |
| `test:smoke` | Playwright: open the game page (dev server) at 1280×720, reach the Sandbox (`?scene=sandbox`), hold D, press F9 twice, and reach the Area scene at `/` (walk, stairs, ladder, record, light, hotspots); fail on any console error or warning; write `games/dead-air/test/screenshots/sandbox.png` and `area-*.png`. |
| `test:smoke:dist` | `build:web`, then the same smoke test against `vite preview` of `games/dead-air/dist`. |
| `build:web` / `build:desktop` / `dist:win` / `dist:mac` / `dist:linux` | See `.kiro/specs/desktop-build/design.md`. |
| `build:mcp` | Build `tools/horror-kit-mcp`. |
