# Night loop: design

## Files
| File | Change |
|---|---|
| `games/dead-air/src/scenes/area.ts` | `init({ run })`; uses the run's call; removes its run listeners on shutdown |
| `games/dead-air/src/scenes/sale.ts` | Enter at dawn: `nextNight` → Dusk with the run, or the ending; rewind → the first scene |
| `games/dead-air/data/game.json` | `saleView.labels`: `nextNight` replaces `sliceEnds` |
| `games/dead-air/src/scenes/boot.ts` | `?scene=dusk` |
| `games/dead-air/src/main.ts` | registers `DuskScene`, `DriveScene` |
| `games/dead-air/test/e2e/loop.spec.ts` | three nights to the ending |
| `games/dead-air/test/e2e/night.spec.ts` | Enter at dawn now goes to Dusk night 2 |

## Flow
```
Dusk (run) --pickCall--> Drive (run, spot) --arrive, park--> Area (run) --Tab--> van --Enter--> Sale over Area
  Sale: sell → D → dawn card --Enter, nextNight--> Dusk (run, night + 1) ... last dawn --Enter--> ending --Enter--> new run
Drive --stranded--> Sale (dawn card) over Drive
```

## Decisions
- D1. `boot.firstScene` stays `area`: `/` is the slice quick start (the live-vs-tape reveal in the first minute,
  product.md). Nights after the first go through Dusk. **Decision for you:** set `boot.firstScene` to `dusk` to start
  every run at the motel (the area e2e tests then open `?scene=area`).
- D2. The farmhouse stays open after a night (nothing marks an area done without the confrontation), so night 2 and 3
  can answer it again. The scanner shows the other calls dimmed.
- D3. The Sale scene stops the scene it was launched from (`from`) before starting Dusk.

## Gaps closed (second pass)
- Kit: `enterDawn` marks the call done; `nightScale` / `scaled` in `run/lookup.ts`, applied in `openFightIn` (parts), `fightEnv` (strike) and `openStandoffIn` (hold); `refuel` (drive phase) in `run/drive.ts`; tests in `run/night-loop.test.ts`.
- Game: `drive-stops.ts` (the pump display, the empty call); the Drive scene's modes `station`, `empty`, `home`; the Sale scene sends the van home before the dawn card; the Dusk scene can take an empty call.

## Gaps
- Only the farmhouse has rooms; the other calls are empty nights.
- Dusk autosave is logged only (spec save-load).
