---
inclusion: always
---

# Performance budget (it must run on a cheap laptop)

**Target machine:** 4 GB RAM laptop, integrated graphics (Intel UHD 620 class), Chrome / Edge / Firefox, and the Electron build on the same machine. If it's smooth there, it's smooth everywhere.

| Budget | Limit | How it's checked |
|---|---|---|
| Frame rate | 60 fps steady while exploring; never under 30 fps in a shot or standoff | `test:perf` (Playwright, scripted night, 60 s, with Chrome CPU throttling at 4× via CDP `Emulation.setCPUThrottlingRate` so a CI runner behaves like the target laptop) |
| Frame time | p95 under 16.7 ms | `test:perf` |
| Images resident in GPU memory | under 96 MB | texture manager count × size, logged by `test:perf` |
| Tab memory (JS heap + textures + audio) | under 400 MB web, under 500 MB Electron | `performance.memory` / Electron `process.getProcessMemoryInfo` |
| Area load | under 3 s on the target machine, with the tape-loading screen covering it | `test:perf` timings |
| First download | under 10 MB (it's about 6 MB now) | build report |

Measured from the real assets: everything loaded at once would be ~148 MB of textures and ~76 MB of decoded audio. So:

## Rules

1. **Load per scene, unload after.** Boot loads only the title, UI kit, fonts, player and van. Each area loads its own backgrounds (live + tape), entity sheets, standoff scene, ambience and close-ups, and destroys them when you leave the area (`textures.remove`, `cache.audio.remove`). The horror-kit MCP's `load_plan` tool lists what a scene needs and its memory cost.
2. **Draw at 1280×720, upscale with CSS.** The canvas is 1280×720; scaling to the screen is the browser's job (`image-rendering: pixelated`). Never render at 4K.
3. **No per-pixel work in JavaScript per frame.** Palette swaps, light pools, live/tape and the VHS look are shader filters (Phaser 4) or pre-made textures. `getImageData` loops are only for one-off things like the save thumbnail.
4. **At most two full-screen post passes** (scanlines + tracking/static). Static and tracking use the `fx-*` sheets, not noise generated on the CPU.
5. **Audio:** music and ambience loops longer than 10 s stream (HTML5 audio) or are decoded only for the current area; at most 12 voices at once; SFX stay decoded.
6. **No allocations in `update()`** for things that happen every frame (reuse vectors, rectangles, arrays). Object pools for particles (crows, moths, rain).
7. **Texture size:** nothing over 4096 px on a side (the largest now is 3200×500).
8. **30 fps mode:** if the measured frame time stays over 20 ms for 5 s, drop the static pass to every other frame and offer "Performance mode" in Options (also forceable there). It must still look right: the art is pixel art, not motion-heavy.
9. **Pause means pause:** when the window is hidden or unfocused, stop the loop (`game.loop.sleep()`) and suspend the audio context.

## If memory is ever tight (optional, not planned)

Store images as 8-bit palette indexes (one byte per pixel, R8 textures) and colour them in the shader from the 16-colour theme. That's 4× less GPU memory, and theme swaps and light ramps become a lookup. Only do this if `test:perf` fails the texture budget.
