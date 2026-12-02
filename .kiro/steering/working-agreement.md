---
inclusion: always
---

# Working agreement

- Specs first. Requirements are EARS; design names the files; tasks are small (one reviewable diff each, about 30 minutes of work).
- Stop after `tasks.md` for review. Run one task at a time.
- Never invent numbers. If a value isn't in `games/dead-air/data`, add it there with a comment in the PR, don't hard-code it.
- Never invent an API. Look it up (Context7 for Phaser 4, Electron, electron-builder, Vite, Vitest, Ajv). Never guess an asset key or a number: ask the horror-kit MCP once it's built (`mcp-usage.md`).
- When a task changes how the game plays, update `docs/GDD.md` in the same diff.
- After each spec is done, add a row to `docs/KIRO_USAGE.md` (date, spec, what Kiro did, what the human changed).
- The game must be playable end to end at all times after the first vertical slice. Prefer a rough complete loop over a polished partial one.
