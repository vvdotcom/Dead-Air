---
inclusion: fileMatch
fileMatchPattern: "**/*.{ts,tsx}"
---

# Testing

- Kit: Vitest unit tests next to the code (`*.test.ts`). Seeded RNG for anything random.
- Standoff resolver and tape state: fast-check properties (e.g. "Hold never goes below 0", "a clip's tape state never changes after capture", "odds shown equal odds rolled").
- Data: one test loads every JSON in `games/*/data` and validates it.
- Game: one Playwright smoke test (boot → title → dusk screen). Don't test Phaser rendering pixel by pixel.
- Saves (`test:save`): round-trip for each phase, clip codec round-trip, migrations from `test/fixtures/save-v1.json`, damaged-tape and `.bak` recovery, quota errors.
- Performance (`test:perf`): scripted night in the web build; budgets in `performance.md`. Run it before calling any scene or renderer spec done.
- Desktop (`test:desktop`): `app://` resolver traversal cases, window sizing, and the Electron smoke test (launch → title → save → relaunch → load).
- A failing test is fixed in the code, not by loosening the test, unless the test contradicts the GDD.
