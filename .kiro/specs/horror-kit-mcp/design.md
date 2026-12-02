# Design: horror-kit-mcp

Written 12 Nov 2026, after the journal found the server had never been built. API checked with Context7 (`/modelcontextprotocol/typescript-sdk/1.32.2`: `McpServer`, `registerTool` with a zod shape as `inputSchema`, `StdioServerTransport`, `isError` results).

## Shape

A workspace package `tools/horror-kit-mcp` (`@modelcontextprotocol/sdk` 1.32.2 + `zod` 4). Node runs the TypeScript source directly (type stripping, like `tools/scripts`), so there is no emit step: `build:mcp` is a typecheck (`tsc -p tools/horror-kit-mcp`), and `mcp.json` starts `node tools/horror-kit-mcp/src/index.ts --root . --game dead-air`.

Every tool is a plain function `(repo, args) => JSON` in a module that never touches the SDK; `src/server.ts` is the only file that imports it. Tests call the functions directly against a fixture game, and one stdio test starts the real server.

| File | Does |
|---|---|
| `src/index.ts` | Parses the arguments, exits 1 on a bad root or an unclear game, starts the server, logs to stderr only. |
| `src/args.ts` | `--root`, `--game`, `--saves`; picks the game (the only folder in `games/`, or `--game`). |
| `src/repo.ts` | `Repo`: paths for one game, `json(path)` with a 1 s cache, the asset file list, PNG sizes (IHDR, 24 bytes), data files. |
| `src/refs.ts` | Walks any data JSON and collects the asset references in it: `*.png` strings, sheet keys (`sprite`, `sheet`), anim keys (inside `anims`), sound keys (`ambience`, `music`, `sfx`, `sound`). Field names come from the kit schemas, not from one game. |
| `src/closest.ts` | Edit distance; the three closest names for "not found" errors. |
| `src/content.ts` | `list_entities`, `get_entity`, `get_area`. |
| `src/gdd.ts` | `get_gdd_section`. |
| `src/assets.ts` | `find_asset`, `list_anims`, `get_palette`. |
| `src/load-plan.ts` | `load_plan`. |
| `src/checks.ts` | `validate_data` (kit `createValidator` + `checkReferences`), `asset_gaps`. |
| `src/saves.ts` | `list_saves`, `read_save` (kit checksum, slot ids and the envelope schema). |
| `src/tools.ts` | The tool table: name, one-sentence description, zod input shape, handler. |
| `src/server.ts` | Registers the table on an `McpServer`; a thrown `ToolError` becomes an `isError` result. |
| `test/fixture/` | A tiny game (`games/tiny`), a kit (`packages/horror-kit` with four schemas and one theme) and a GDD to test against. `test/fixture-repo.ts` copies it to a temp folder and adds the binaries (PNGs, stand-in audio, saves built by the kit), so the repo holds none. |
| `test/tools.test.ts`, `test/real-game.test.ts`, `test/stdio.test.ts` | Fixture tests per tool, one run against `games/dead-air`, one stdio round trip. |

## Decisions and where the data differs from the requirements

- **Roles of data files** come from the game's `src/data/manifest.ts`, loaded at runtime by a computed path (so the kit boundary still holds), the same file `validate:data` uses. A game without one gets an error naming the missing file.
- **Running:** `--root .` is resolved against the working folder, so Kiro must start the server from the workspace root (it does for the other relative commands in `mcp.json`).
- **Types:** the package adds the `dom` lib, because the SDK's transport types name `HeadersInit`.
- **Palette size:** the requirement says 16 keys; `vhs-1996.json` has 28 palette keys and 7 ramps (`mono`, `live`, `LIGHT`, `DARK`, `HEAD`, `SODIUM`, `RED`). The JSON wins: `get_palette` returns what the theme holds.
- **Audio size:** `seconds × 48 000 × 4 × channels` (requirement 3.5); channels is 1 when `audio.json` `format` says `mono`, else 2.
- **Load plan by scene:** a "scene" is a top-level key of `game.json` (`dawn`, `boot`, ...); its references are collected the same way as an area's. An area's plan is the area JSON plus every entity it names (`main`, `lesser`, `placements`, `omen`) and their standoff scenes and fight backgrounds.
- **Save folder:** the desktop app has no `productName` yet (`apps/desktop` has no package config), so the OS user-data folder can't be known. `list_saves` reads `dir`, else `--saves`, else returns an error saying so. Web saves live in the browser's `localStorage` and can't be read from here.
- **Unused assets:** a file counts as used when its name, stem or key appears in a data file, a manifest, or the game's `src/**/*.ts`.
