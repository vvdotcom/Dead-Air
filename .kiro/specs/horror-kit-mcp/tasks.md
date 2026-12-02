# Tasks: horror-kit-mcp

- [x] 1. Package and start-up: `tools/horror-kit-mcp/package.json` (sdk, zod), workspace entry, tsconfig, `args.ts`, `repo.ts`, `server.ts`, `index.ts`; `build:mcp`, typecheck and Vitest include. _Req 1, 6.4_
- [x] 2. Content tools: `refs.ts`, `closest.ts`, `content.ts`, `gdd.ts` (`list_entities`, `get_entity`, `get_area`, `get_gdd_section`). _Req 2_
- [x] 3. Asset tools: `assets.ts`, `load-plan.ts` (`find_asset`, `list_anims`, `get_palette`, `load_plan`). _Req 3_
- [x] 4. Checks and saves: `checks.ts`, `saves.ts` (`validate_data`, `asset_gaps`, `list_saves`, `read_save`). _Req 4, 5_
- [x] 5. Tests: fixture game, a test per tool, the real-game run, the stdio round trip. _Req 6.1–6.3_
- [ ] 6. Enable: `mcp.json` (`src/index.ts`, `"disabled": false`), steering setup note, `docs/KIRO_USAGE.md` row; call the server from a Kiro session. _Req 6.4_
  - Done: steering note, journal row, a stdio call with the exact `mcp.json` command (12 tools; `get_entity`, `asset_gaps` answered).
  - Open: Kiro's permission rules refuse agent writes to `.kiro/settings/`, so the human edits `mcp.json` (args → `tools/horror-kit-mcp/src/index.ts`, `"disabled": false`). Then call one tool from a Kiro session.
