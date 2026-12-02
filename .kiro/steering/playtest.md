---
inclusion: always
---

# Playtest page

- `games/dead-air/playtest/` is the greybox page for the whole loop (`pnpm dev`, then `http://localhost:5173/playtest/`). It runs the real kit systems on the real data. Spec: `.kiro/specs/playtest/`.
- Every gameplay spec ships its playtest panel in the same PR. Register it with `registerPanel` for its slot (`area`, `standoff`, `confrontation`, `van`, ...) to replace the stub. A spec is not done until its mechanic can be played in the playtest page, with its costs shown.
- Panels only dispatch Commands. Whatever a panel changes shows up in the input list, the event log and the exported run log. Panels never write to the log directly; they use `ctx.note`.
- A new kit system adds its meters and costs to the debug panel, and its numbers to the log with `src`.
- A new number goes into `games/dead-air/data` and its schema is updated. Never put a number in panel code.
- A UI task is done only when `pnpm test:ui` passes (screenshots at 1280×720 in `games/dead-air/playtest/screenshots/`, no console errors or warnings).
- Scenes in the real game call the same kit functions the panels call. If a rule differs, fix the kit, not the panel.
