---
inclusion: always
---

# Structure

```
packages/horror-kit/          the reusable kit (no NIGHT STRINGER content, ever)
  src/
    tape/          live/tape dual state, recording, clips, playback tools
    standoff/      turn-based lesser-horror encounters
    shot/          real-time viewfinder confrontation
    puzzle/        puzzle chains driven by clips and interactables
    core/          seeded RNG, data hash, log entry types
    meters/        nerve, battery, tape, gas, static, conscience, noise, clock, time steps, signal
    economy/       clips, offers per buyer, sales, shop, upgrades
    road/          road event deck, requirements, rolls, effects
    run/           run state machine (Dusk → … → Dawn), preview, replay and export
    actor/         side-view walker (position, facing, turn, animation role), no Phaser
    explore/       area map (rooms, floors, exits, screens), pose, viewfinder rect, camera light pool, scene objects, hotspots, carried list, load plan, area event types
    render/        canvas fit (integer / fill), theme colours, palette, dither, VHS layers (scanlines, tracking, static), HUD widgets
    data/          data types, Ajv validation against schemas/, cross-file references, sprite and audio manifests, asset map
    save/          save envelope, checksum, migrations, SaveStore (localStorage / desktop / memory), settings
  schemas/         JSON Schemas for game, area, entity, standoff, puzzle, theme, save-envelope
  themes/          vhs-1996, super8-1978, cctv-1987 (+ previews)
games/dead-air/
  index.html       the game page (`pnpm dev` → http://localhost:5173/; `pnpm build:web` → dist/)
  src/main.ts      creates the Phaser game, the stage and the test hook
  src/stage/       canvas fit and scale mode (integer / fill), Phaser config, theme, boot-error overlay, stage.css
  src/assets/      asset URL map (Vite glob), parsed manifests, animation registration (Phaser glue)
  src/dev/         window.__deadair, the read-only test hook
  src/scenes/      Boot, Area (area*.ts: the play scene, row 4), Sandbox (dev viewer, F2 or ?scene=sandbox); later Title, Dusk (van HQ), Drive, Standoff, Shot, EditBay, Dawn, Ending
  src/areas/       per-area glue only (farmhouse.ts, maze.ts, forest.ts)
  src/save/        run ⇄ save state, clip codec, migrations
  src/data/        file-to-role manifest, shop bindings, cross-checks, run context (glue for the kit)
  playtest/        greybox playtest page (plain DOM): shell/, panels/, debug/, e2e/ (`pnpm test:ui`)
  kit-boundary.json  extra forbidden names for `check:kit-boundary`
  schemas/         save-state.schema.json (NIGHT STRINGER's own save shape)
  test/fixtures/   save-v1.json (keep forever)
  test/e2e/        Playwright smoke test of the game page (`pnpm test:smoke`, `pnpm test:smoke:dist`)
  test/screenshots/  written by the smoke test (ignored by git except README.md)
  data/            all numbers and content (JSON)
  assets/          backgrounds, sprites, ui, fonts, palette, audio, concept
apps/desktop/      Electron shell: main, preload, app:// protocol, save IPC, electron-builder config (no game logic)
tools/horror-kit-mcp/  MCP server that answers questions about the kit + game data (built by Kiro, read-only)
tools/scripts/     workspace scripts run by `node` (validate-data, check-kit-boundary, test-related, check-palette, check-dither, check-dist, stubs)
.github/workflows/ release.yml: test + installers for Windows/macOS/Linux + web build on a version tag
games/home-movies/ (later) second game (Super 8, 1978), built from the kit with data + art only
docs/              GDD, art bible, assets index, submission, spec queue, Kiro usage
```

- Scenes are thin. Logic lives in the kit and is tested there.
- One file per system. No file over ~300 lines; split it.
- Names: kebab-case files, PascalCase classes, camelCase functions. Asset keys match their file names.
