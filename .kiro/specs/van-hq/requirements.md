# Van HQ (Dusk): requirements

SPEC_QUEUE row 8, slice scope. GDD §3 "Dusk" and §8. The Dusk screen is the van's dashboard, parked at the motel
(`bg_van_dash.png`). Out of scope: ride-alongs (`pickRider`; nobody rides), the edit bay, the roof spotlight, saves,
night scaling.

## Req 1. The dashboard
1.1 THE Dusk scene SHALL show the van's dashboard with masking-tape tabs on the dash top: CALLS, PARKING, SHOP, VAN WORKS,
GEAR and DRIVE; the selected tab's list SHALL be taped to the windshield, one masking-tape strip per row.
1.2 THE dash SHALL show the night (`NIGHT n OF N`), the cash, the gas in the tank (gallons of `van.tankGallons`) and the
rent due (`game.rent`) on a masking-tape strip; the scanner's LCD SHALL show the selected call's code.
1.3 THE keyboard SHALL work everywhere: ←/→ pick a tab, ↑/↓ pick a row, Enter acts, G opens the gear, D drives. THE mouse
SHALL do the same: a click on a tab picks it, a click on a row picks it, a click on the picked row acts.
1.4 WHEN the kit refuses an action, THE refusal SHALL show on the status strip, unchanged.

## Req 2. Calls (the scanner)
2.1 THE CALLS list SHALL be the kit's `openCalls()`: the scanner code, the code's meaning (`scanner.json`) and the call text.
2.2 WHERE an area can't be played in this build (no rooms), its row SHALL be dimmed with `duskView.labels.notYet`, and
picking it SHALL not start the drive.

## Req 3. Parking
3.1 THE PARKING list SHALL show the picked call's spots (`areas.json` `parking`): the walk in seconds and game minutes,
and who comes to the van there (`vanVisits`, or nobody).
3.2 THE picked spot SHALL be the one the van parks at on arrival (Req highway 4).

## Req 4. Shop and van works
4.1 THE SHOP list SHALL be `economy.json` `shop` with each price; Enter buys one (`buy {key, qty: 1}`).
4.2 THE VAN WORKS list SHALL be `upgrades.json` with price, slot and installed state; Enter installs one
(`buyUpgrade`); the kit's one-per-dusk rule and its refusal SHALL stand.

## Req 5. Gear (the van stash)
5.1 WHEN the player opens GEAR, THE bag screen of the Area (the same code) SHALL open with the van stash beside the
carried bag, and units SHALL move between them with the kit's `moveItem` and `takeAll`.
5.2 THE kit SHALL allow `moveItem` and `takeAll` and the van stash at dusk (the van is parked at the motel), and refuse the
stash elsewhere as now.

## Req 6. Drive
6.1 WHEN the player drives with a playable call and a spot picked, THE scene SHALL send `pickCall` and hand the run and
the spot to the Drive scene.
6.2 THE van SHALL stay the safe room during the night (unchanged: the van phase, the van visit rules).
