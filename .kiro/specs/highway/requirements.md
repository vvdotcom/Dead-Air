# Highway (the drive): requirements

SPEC_QUEUE row 11, slice scope. GDD §3 "Drive". A short side-view drive on `bg_highway.png` with the van sprite. Out of
scope: the gas station, the drive home, the Hitchhiker fight, steering.

## Req 1. The drive
1.1 THE Drive scene SHALL show the van (`van-drive`) driving across Highway 9 for `driveView.seconds` real seconds.
1.2 THE dash strip SHALL show the clock, the gas and the miles; while the van drives they SHALL move toward the kit's cost
of the drive (`areas.json` `drive.minutes`, `drive.miles` × `meters.gas.drivePerMile`); arriving SHALL charge it (`arrive`).

## Req 2. The road event
2.1 THE kit SHALL draw `eventsPerDrive` events per drive (`areas.json` `highway-9`), now 1 (DRAFT).
2.2 WHEN the van reaches `driveView.stopAt` of the way, THE van SHALL stop and the event SHALL show as a card: its art
(`assets/events/<card>`), title, text and every option with its real odds from the kit's `describeOption`; an option
whose requirement is not met SHALL be dimmed with the kit's reason.
2.3 WHEN the player picks an option (its number key or a click), THE scene SHALL send `chooseOption`; the card SHALL show
the roll, success or failure, and what it did, in the card's words (`driveView.labels.effects`; the kit's `outcomeText` for anything else).
2.4 WHEN the outcome opens a standoff, THE Standoff scene SHALL run over the sleeping Drive scene and wake it at the end.
2.5 WHEN the outcome strands the van, THE run SHALL go to dawn and the dawn card SHALL show.
2.6 THE event's sound (`sfx`) SHALL play when the card shows.

## Req 3. The omen
3.1 WHEN tonight's omen is `mothman` (`state.flags.omen`), THE Mothman (`mothman-perch`) SHALL perch on a pole ahead
(`driveView.omen.mothman`) from the start of the drive, and its `sfxOmen` SHALL play once.

## Req 4. Arriving
4.1 WHEN the van reaches the end with every event resolved, THE scene SHALL send `arrive`, then `park` with the spot picked
at dusk, and start the Area scene with the run.

## Req 5. Keyboard, mouse, hook
5.1 Number keys and clicks pick options; Enter or a click drives on after the result.
5.2 THE hook SHALL add a read-only `drive()` view (progress, the card and its options, the result, the omen, the shown gas
and clock).
