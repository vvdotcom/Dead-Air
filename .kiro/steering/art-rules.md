---
inclusion: fileMatch
fileMatchPattern: "games/**/assets/**"
---

# Art rules (full detail in docs/ART_BIBLE.md)

- Native 1280×720. 1 art pixel = 1 screen pixel. Integer scaling only.
- 16-colour palette from the active theme. Nothing outside it (the `check:palette` hook enforces this). Concept art in `assets/concept/` is exempt.
- Line work is cream (C1), 1 px. Red (R0–R3) only means danger: eyes, REC, warnings, choices that cost Conscience. Amber (A0–A1) only for sodium light, signs and the diner.
- Sprites: 1 px near-black (K) outline, light from the upper left, cel shading by palette steps, no anti-aliasing, no alpha except fully transparent. Exception: `fx-*` overlay sheets (static, tracking) use partial alpha by design.
- Light is **hard-edged pools**: flat steps of the palette ramp (LIGHT, DARK, HEAD, SODIUM, RED), never transparency. No checkerboard dither patch larger than 16×16 px; dither only in transition strips up to 4 px wide. (Older backgrounds still use wider dither; leave them, but new art follows this rule.)
- At runtime the same applies: the camera light cone, lit rooms, the van spotlight and any vignette are hard-edged masks or stepped palette shifts, never soft alpha gradients drawn over the pixel art. The tape FX overlays are the only soft layer.
- Sprite sheets: fixed cell grid, feet at the bottom centre (origin 0.5, 1.0). Each sheet has a JSON next to it; animations are listed in `assets/sprites/anims.json`.
- Exception: full-scene sheets (`standoff-*`, 800×500) use origin (0, 0) and advance one frame per round instead of looping.
- New entity art must keep the silhouette readable at 1× on the D2 background.
