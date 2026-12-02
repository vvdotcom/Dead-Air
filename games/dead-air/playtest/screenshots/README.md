# Playtest screenshots

`pnpm test:ui` writes one screenshot per phase here (`dusk.png`, `drive.png`, …, `data-error.png`) at 1280×720, after checking that the page doesn't scroll and that the phase region and the debug panel don't overlap.

The PNGs are ignored by git (see `.gitignore`); only this README is committed. Run `pnpm test:ui` to regenerate them.
