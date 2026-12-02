---
inclusion: fileMatch
fileMatchPattern: "**/save/**"
---

# Save rules

Full requirements: `.kiro/specs/save-load/`.

- **Local only.** No cloud, accounts, sync or network calls, ever. Desktop: files in the user-data folder. Web: `localStorage`.
- **Four slots:** `auto`, `slot-1`, `slot-2`, `slot-3`. Validate the id everywhere; never build a file name from anything else.
- **Atomic writes** with a `.bak` of the previous version. A failed write must never destroy the last good save.
- **Validate on load:** JSON parse → envelope schema → checksum → state version (migrate or refuse) → state schema. Any failure: "DAMAGED TAPE", offer the `.bak`.
- **Changing the state shape:** bump `stateVersion` in `game.json` → `save.stateVersion`, add a migration in `games/dead-air/src/save/migrations.ts`, update `games/dead-air/schemas/save-state.schema.json`, add a fixture save of the old version to the tests. The `save-format-guard` hook reminds you.
- **Determinism:** every random roll goes through the run's seeded RNG; nothing uses `Math.random()` in game logic.
- Settings are never inside a save, and saves never hold anything about the player's machine.
