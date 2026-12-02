# Highway (the drive): design

## Files
| File | Change |
|---|---|
| `games/dead-air/data/areas.json` | `highway-9.eventsPerDrive` 2 → 1 (DRAFT: the human asked for one event per trip) |
| `games/dead-air/test/road.test.ts` | expects the data's `eventsPerDrive` |
| `packages/horror-kit/src/road/outcome-text.ts` (+ test) | `outcomeText` moved from the playtest so the game and the panel share it |
| `games/dead-air/playtest/panels/outcome-text.ts` | re-exports the kit's |
| `games/dead-air/data/game.json` | `driveView` (seconds, stopAt, the van's road line, the card, the dash strip, the omen; DRAFT) |
| `games/dead-air/src/scenes/drive.ts` | the Drive scene |
| `games/dead-air/src/scenes/drive-card.ts` | the event card drawing |
| `games/dead-air/src/dev/test-hook.ts` | `drive()` reader |

## Decisions
- D1. The kit charges the drive at `arrive`; the scene only animates the dash toward that cost (honest: the same numbers).
- D2. `bg_highway.png` is one 1280-px screen: the van drives across it, from off the left edge to off the right.
- D3. The card is drawn over the stopped picture: the event art at 1:1 (480×320), a paper strip with the title and text,
  then the options with their keys and odds. The result replaces the options.
- D4. The event pictures, the Mothman sheet and the event sounds load with the scene and are removed after.
- D5. The Mothman perches on the middle pole of `bg_highway` (measured: pole top at x 570, y 190).

## Gaps
- The gas station and the drive home: built in spec night-loop (Req 6, 7).
