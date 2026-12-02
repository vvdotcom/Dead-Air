---
inclusion: fileMatch
fileMatchPattern: "games/**/data/*.json"
---

# Data rules

- Every data file validates against its schema in `packages/horror-kit/schemas`. Run `npm run validate:data` after any change (the hook does this on save).
- Coordinates are pixels on the 1280×720 background named in the area (`rect: [x, y, w, h]`).
- IDs are kebab-case and stable; code refers to IDs, never to display names.
- Odds are integers 0–100 and are shown to the player exactly as written.
- New entities need: `origin` credit, `fieldGuide` entry, sprite key that exists in `assets/sprites/anims.json`.
- If you change a number that changes difficulty, note it in `docs/GDD.md` §11 or §4.
