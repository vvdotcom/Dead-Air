---
inclusion: fileMatch
fileMatchPattern: "packages/**"
---

# Kit boundary

`packages/horror-kit` must work for a different horror game with only new data, art and a theme.

- Never import from `games/`. Never name a NIGHT STRINGER entity, area, rider or asset (`hat-man`, `vance`, `rosa`, `bg_farm` ...) in kit code. Use IDs from data.
- Entity behaviour is chosen by `rule.type` from a closed enum in the schema. Adding a behaviour means: schema enum + kit implementation + unit tests + docs in `packages/horror-kit/README.md`.
- The kit exposes plain TypeScript systems with no Phaser dependency, plus an optional `render/phaser` adapter. Systems are deterministic given a seed (inject the RNG).
- Every public function has a unit test. Property tests (fast-check) for the tape state machine and the standoff resolver.
