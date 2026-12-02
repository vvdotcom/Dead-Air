# Slice check: requirements

Phase 6 of `docs/IMPLEMENTATION_PLAN.md` §3. One full night of NIGHT STRINGER is playable end to end in the game page:
park → house → power → loot → the Dark Gnome fight → the tunnel → the Hat Man fight → back to the van → the dawn sale.
The edit bay is not built, so the sale is a placeholder screen. The folders stay `dead-air`.

Out of scope: the edit bay (trim, burn, playback), fight footage scores in clip prices (spec combat gap task 21), Dusk,
the drive, nights 2 and 3, saves. The open "Decisions for you" items of the specs `inventory-loot`, `combat` and
`finishers` stay as they behave now.

## Req 1. Ending the night from the van

1.1 WHEN the player is in the van with no fight or standoff open AND presses Enter, THE Area scene SHALL send `endNight`
(the run goes to `sell`).
1.2 THE van card (`explore.labels.inVan`) SHALL name the Enter key next to Tab and I.
1.3 WHEN the run's phase becomes `sell`, `dawn` or `ended` (Enter in the van, the 06:00 clock end, or the 09:00 deadline),
THE Area scene SHALL sleep and the Sale scene SHALL run over it with the same run.

## Req 2. The sale screen (placeholder for the edit bay)

2.1 THE Sale scene SHALL list every clip the run holds with its minutes, category, the entity on it (if any) and each
buyer's offer from the kit's `offer()`: the price in dollars and the Static it adds, or the buyer's refusal text.
2.2 THE screen SHALL show the signal bars at the run's location from the kit's `barsAt()`, and `NO SVC` in red when
`sellByPhone` can't be done there.
2.3 WHEN the player presses H, THE scene SHALL send `driveToHighway` (time and gas from `game.json` `signal.highwayDetour`).
2.4 WHEN the player picks a clip (↑/↓ or a click on its row) and a buyer (←/→, 1/2 or a click on its cell) AND presses
Enter, THE scene SHALL send `sell`; a refusal SHALL show as the scene's status line.
2.5 THE screen SHALL show the clock, the cash and Static, and update them after every Command.
2.6 WHEN the player presses D (or the run reaches `dawn` by itself), THE scene SHALL send `goToDawn` and show the dawn card.
2.7 Every number (prices, Static, minutes, deadlines, drive time) SHALL come from the kit and the data; layout, colours,
labels and keys SHALL live in `game.json` `saleView`.

## Req 3. The dawn card

3.1 THE dawn card SHALL show the motel at dawn (`game.json` `dawn.background`) with, on its TV (`dawn.tvScreen`), the
night's report from the kit: the clips sold (buyer, price, Static), the clips lost, the cash, Static and the night.
3.2 WHEN a clip went to the local news, THE TV SHALL show it as the morning news lower-third; WHEN it went to the
tabloid, as the tabloid's fax; the headline words come from `saleView.labels`.
3.3 WHEN it is the last night, Enter SHALL send `nextNight` and show the ending (`endingById(state.ending.id)`: title and text).
3.4 WHEN it is not the last night, THE card SHALL say the slice ends here, and Enter SHALL rewind the tape: the Area scene
starts a new run from the start of the night.

## Req 4. Diegetic, readable, testable

4.1 THE sale screen SHALL read as a VCR tape index (docs/UI_HAUNTING.md): palette colours only, the OSD bitmap fonts,
text over a picture with a 1-px K outline, the selected row and buyer in viewfinder corner brackets.
4.2 Every action SHALL work with the keyboard and the mouse.
4.3 THE test hook SHALL add a read-only `sale()` view (phase, rows and offers, the selection, bars, cash, Static, clock,
status line, the dawn report, the ending), registered by the Sale scene on create and cleared on shutdown.
4.4 An e2e test SHALL play the whole night through the keyboard and the hook (no new write access): every step of the
night above, a sale, and the dawn card, with no console errors or warnings; screenshots `night-sale.png` and `night-dawn.png`.

## Req 5. The kit

5.1 THE kit SHALL add `saleOffers(state, data)` (bars, whether selling is possible, and every clip's offers per buyer)
and `dawnReport(state, data)` (the last night record: sold, lost, cash, Static, the night and whether it was the last),
plain TypeScript with unit tests, no game names.
