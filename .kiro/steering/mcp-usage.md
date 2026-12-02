---
inclusion: always
---

# MCP: where to get information (don't guess)

Four MCP servers are configured in `.kiro/settings/mcp.json`. Use them instead of memory.

| Need | Ask | Never |
|---|---|---|
| Any Phaser, Electron, electron-builder, Vite, Vitest, Playwright or Ajv API | **context7**: resolve the library, then read the docs for the installed version (check `package.json`) | Write an API call from memory. Phaser 4 differs from Phaser 3, and Electron changes every major version. |
| An asset key, file name, frame count, anim key, sound key, hotspot rect, palette colour, entity rule, area room, puzzle step, GDD section | **horror-kit** (`find_asset`, `list_anims`, `get_entity`, `get_area`, `get_palette`, `get_gdd_section`) | Guess a file name or copy a number into code. Numbers live in `data/*.json`. |
| Whether the data and assets still agree | **horror-kit** `validate_data` and `asset_gaps` before you finish a task | Mark a task done with a missing reference. |
| What a save file contains, or why a load failed | **horror-kit** `list_saves` / `read_save` (read-only) | Open or edit save files by hand. |
| What the running game actually looks like | **playwright**: open the dev server (`http://localhost:5173`), go to the scene, take a screenshot at 1280×720, compare it with the matching `assets/concept/*.png` frame, read the console for errors | Call a UI task done without looking at it. |
| Folklore and history for a new horror (`new-horror` steering) | **fetch**: read at least two sources, put them in the entity's `origin` and `docs/CREDITS.md` | Invent a legend's origin or present an invented one as real. |

## Setup notes

- `horror-kit` is built (spec `horror-kit-mcp`, 12 Nov 2026): `node tools/horror-kit-mcp/src/index.ts --root . --game dead-air`, read-only, 12 tools. Prefer it to reading JSON files directly. `list_saves` / `read_save` need a folder (`dir`, or `--saves <dir>` in `mcp.json`): the desktop app's user-data folder isn't fixed until `desktop-build`, and web saves live in the browser. Kiro can't edit `.kiro/settings/mcp.json` itself (permission rule), so the human switches the server on there.
- `fetch` needs `uv` installed (`uvx`). If it isn't, skip it and ask the human for sources.
- `playwright` needs the dev server running (`pnpm dev`). It drives a browser, not the Electron build; the Electron smoke test lives in the test suite.
- Log every MCP call that changed a decision in `docs/KIRO_USAGE.md` (the `log-kiro` steering has the format). Judges read that file.
