# HOME MOVIES (the second game, built from the kit)

**Goal:** prove `packages/horror-kit` is reusable by shipping a second, tiny game with **data and art only**. If a task needs a change in kit code, stop: that change belongs in a kit spec first.

- **1978. A family's Super 8 reels from a lake cabin, found in a garage sale box.** You thread the reels on a projector one by one. There's no live view at all: the "live" layer is the family's memory of the trip (a written diary), and the "tape" layer is what the camera caught.
- **Theme:** `super8-1978` (faded browns and yellow, orange accent, gate weave, no audio on most reels).
- **Capture:** Super 8. The edit bay is the projector: frame-step, reverse, slow. No trimming, only splicing (cutting frames out).
- **Main horror:** one, with an existing rule type (suggestion: `moves-when-unobserved`: it's only in frames the family didn't look at).
- **Lesser horror:** one standoff at the cabin door, played through the reel.
- **Puzzle chain:** 3 steps, all found by frame-stepping the reels.
- **Length:** 10 minutes.

Folder layout mirrors `games/dead-air`: `data/` (validated by the same schemas), `assets/`, `src/scenes` (thin).
