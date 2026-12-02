# Night loop: requirements

SPEC_QUEUE row 9, slice scope. GDD §3 Run structure. Wire Dusk → Drive → Park → Area → Van → Sell → Dawn → next Dusk on
the kit's run state machine, until the ending.

## Req 1. One run
1.1 THE scenes SHALL share one kit run (`LiveRun`) from Dusk to the ending; no scene SHALL build a second one, except the
Area's quick start (Req 1.3) and the rewind after the ending.
1.2 WHEN the Area scene is started with a run, IT SHALL load the run's call area and play on that run; its listeners on
the run SHALL be removed when it shuts down.
1.3 WHEN the Area scene is started without a run (`/`, the slice quick start), IT SHALL build one from `explore.start` as now.
1.4 `?scene=dusk` SHALL start a new run at Dusk.

## Req 2. Dawn to the next night
2.1 WHEN the dawn card is shown and it is not the last night, Enter SHALL send `nextNight` and start the Dusk scene with
the run (night + 1).
2.2 WHEN it is the last night, Enter SHALL send `nextNight` and show the ending card; Enter on the ending card SHALL start a
new run at the first scene.

## Req 3. Test
3.1 An e2e test SHALL play from Dusk through three nights to the ending card through the keyboard and the hook.

## Req 4. Answered calls (the human, 10 Nov 2026)
4.1 WHEN a night's dawn comes, THE kit SHALL mark its call done (unless a confrontation set it), so the next Dusk's scanner no longer offers it.
4.2 WHERE an area has no rooms in this build, its call SHALL still be taken: the drive arrives, the call goes nowhere (a card says the area is not built yet), and Enter goes back to the van and ends the night.

## Req 5. Night scaling
5.1 THE kit SHALL read `game.nightScaling[night]` (1 when missing): a fought horror's part HP and its STRIKE damage, and a standoff's Hold, SHALL be multiplied by it, rounded, at least 1, with the factor in the log.

## Req 6. The gas station
6.1 WHEN a drive out starts, THE van SHALL stop at the Hwy 9 gas station (`bg_gas_station.png`): G adds a gallon (up to the tank), Enter pays at the shop's fuel price (`refuel`, game.json `van.gasStation`: the shop key and the minutes a stop takes, DRAFT 5) and drives on.

## Req 7. The drive home
7.1 WHEN the player goes to dawn from the sale, THE van SHALL drive home on Hwy 9 (free, `driveView.homeSeconds`), then the dawn card SHALL show.

## Req 8. Test
8.1 The e2e loop SHALL play three nights to the ending with a different set of calls offered each Dusk.
