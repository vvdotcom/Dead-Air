# Requirements: horror-kit-mcp

A small MCP server, built by Kiro, that answers questions about the kit and the game's data and assets. Kiro uses it in every later spec instead of guessing file names, keys and numbers (see `.kiro/steering/mcp-usage.md`). It also ships with the kit: anyone building a new game from the Horror Kit gets the same server for their own data.

Lives in `tools/horror-kit-mcp/`. TypeScript, the official MCP TypeScript SDK (check the current API with Context7), stdio transport. Read-only: it never writes to the repo or to save files.

## Introduction

The server takes `--root <path>` (the repo root) and `--game <id>` (default: the only folder in `games/`; IF there are several and no `--game` THEN exit with code 1 listing them). The repo's `mcp.json` passes `--game dead-air`. It reads `games/<id>/data/*.json`, `games/<id>/assets/**` manifests (`anims.json`, sheet JSONs, `audio.json`, `items/items.json`, `ui/parts/parts.json`), `packages/horror-kit/schemas/*.json`, `packages/horror-kit/themes/*.json` and `docs/GDD.md`. It caches nothing between calls longer than one second, so edits show up immediately.

## Requirement 1: start-up

1. WHEN started with a valid `--root` THE SYSTEM SHALL register its tools over stdio and log the game id and file counts to stderr (never stdout).
2. IF `--root` has no `games/` or `packages/horror-kit/` folder THEN THE SYSTEM SHALL exit with code 1 and a one-line error.
3. THE SYSTEM SHALL start in under one second on the DEAD AIR repo.

## Requirement 2: content lookups

1. `list_entities({ tier? })` SHALL return id, name, tier (main/lesser), area, and one-line rule for each entity.
2. `get_entity({ id })` SHALL return the full entity JSON plus resolved references: its sprite sheet and anim keys (with frame counts), its standoff scene image and sheet, and its sound keys with durations.
3. `get_area({ id, room? })` SHALL return the area JSON (or one room), with each background resolved to a file path and size, each signal spot, and the puzzles that reference it.
4. `get_gdd_section({ section })` SHALL accept `"5"`, `"§8"`, `"8 A"` or a heading fragment and return that section's Markdown only.
5. IF an id or section isn't found THEN THE SYSTEM SHALL return an error listing the closest three matches.

## Requirement 3: asset lookups

1. `find_asset({ query })` SHALL search asset keys and file names (case-insensitive substring) across backgrounds, sprites, anims, audio, items, UI parts, icons, events, standoff scenes and concept frames, and return for each hit: kind, key, file path relative to the game, pixel size or duration, and which data files reference it.
2. `list_anims({ sheet? })` SHALL return anim key, sheet, frames, frame rate and repeat, and the sheet's frame size and origin.
3. `get_palette({ theme? })` SHALL return the 16 colour keys with hex values and the light ramps (LIGHT, DARK, HEAD, SODIUM, RED) for the theme (default: the game's theme).
4. THE SYSTEM SHALL never return file contents of images or audio; sizes and paths only.
5. `load_plan({ scene?, area? })` SHALL list every asset a scene or area needs (backgrounds live + tape, sheets, standoff scenes, close-ups, sounds) with its GPU memory (width × height × 4) or decoded audio size (seconds × 48 000 × 4 × channels), and the total, so the performance budget in `.kiro/steering/performance.md` can be checked before writing the loader.

## Requirement 4: checks

1. `validate_data({ file? })` SHALL validate one or all data files against the kit schemas (Ajv) and return each error with file, JSON pointer and message.
2. `asset_gaps()` SHALL list every `.png` name, sheet, anim key and sound key referenced from data that doesn't exist, and every asset file that nothing references (excluding `concept/`, `previews/` and `icon/`).
3. WHEN the repo is clean THE SYSTEM SHALL return empty lists, not prose.

## Requirement 5: saves (read-only)

1. `list_saves({ dir? })` SHALL read the save folder (default: the OS user-data path used by the desktop build, see the `save-load` spec; or `--saves <dir>`) and return slot, label, version, savedAt and whether the file passes validation.
2. `read_save({ slot })` SHALL return the envelope and state with the thumbnail replaced by its byte size.
3. THE SYSTEM SHALL never write, move or delete a save.

## Requirement 6: quality

1. Each tool SHALL have a JSON Schema for its input and a one-sentence description that says when to use it.
2. Unit tests (Vitest) SHALL cover every tool against a small fixture game in `tools/horror-kit-mcp/test/fixture/`, plus one run against the real `games/dead-air`.
3. The server SHALL contain no DEAD AIR names in its source (it reads them from data). The `kit-boundary` hook covers `tools/horror-kit-mcp/src` too.
4. WHEN this spec is done THE SYSTEM SHALL be enabled in `.kiro/settings/mcp.json` (`"disabled": false`) and `npm run build:mcp` SHALL build it.
