# Requirements: home-base

Asked by the human on 11 Nov 2026: *"build out the home base, make it a real house with 2 bedrooms, kitchen, living room, basement, backyard, and the player can expand by using money."* Answers to the follow-up questions (11 Nov 2026): a **walkable side-view house** that replaces the motel; money **unlocks rooms** and buys **room upgrades**; the house is **kept across runs**; **horrors follow you home** when Static is high.

Written with the code (see `design.md`, status line). Sources: `docs/GDD.md` §2 (pillar 4 changes: the van is the body you leave behind, the house is where you live), §3 (Dusk, Dawn, rent), §3a (tapes are recorded at home only); `docs/UI_HAUNTING.md`; the farmhouse cross-section (`areas.json` `vance-farmhouse`) as the model for rooms, floors and stairs. Data: `home.json` (new), `game.json` `homeView` (new).

Glossary:
- **The house:** the player's rented house on the edge of Las Sombras, drawn as a cross-section (three floors and the yards on either side).
- **Room:** a part of the house the player can own: living room, kitchen, bedroom, spare bedroom, basement, backyard (the landing and the driveway are always there).
- **Upgrade:** a fixture bought for an owned room, with an effect the kit applies.
- **Home profile:** the rooms and upgrades owned, kept outside the tapes (like the settings), so a new run keeps the house.
- **Knock:** a lesser horror at the house's back door at dusk.

All numbers are DRAFT data values.

## Requirement 1: the house

1. THE house SHALL have a living room, a kitchen, a bedroom, a spare bedroom, a basement and a backyard, plus the upstairs landing, the stairs and the driveway where the van is parked.
2. WHEN a run starts for the first time, THE player SHALL own the living room, the kitchen and the bedroom; the spare bedroom, the basement and the backyard SHALL be locked (`home.json` `rooms[].price` above 0).
3. A locked room SHALL be drawn locked (the spare room full of the last tenant's boxes, the basement flooded and dark, the backyard overgrown behind a padlocked gate), and the player SHALL not walk into it.
4. Every Dusk SHALL start in the house (not the van's dashboard), with the player in the living room.

## Requirement 2: walking

1. THE player SHALL walk left and right (A/D, ←/→) on the floor of the room they are in, at the walk speed of the area scene.
2. THE stairs SHALL connect the living room with the landing and the kitchen with the basement: W/↑ at the foot of the stairs goes up, S/↓ at the top goes down, as the farmhouse stairs do.
3. Doors between rooms on one floor SHALL be walked through; a locked room's door SHALL stop the player.
4. THE camera SHALL show the whole house (the cross-section, as the farmhouse).

## Requirement 3: stations

1. WHEN the player stands at a station, THE house SHALL show its prompt above the player, and E (or Enter) SHALL use it.
2. THE van in the driveway SHALL open the van's dashboard (the Dusk screen: calls, parking, shop, van works, gear, the atlas and the drive). Esc on the dashboard SHALL return to the house beside the van. V SHALL go to the van from anywhere in the house.
3. THE tape shelf in the living room SHALL open the tape shelf (record and play tapes, spec save-load); T SHALL open it from anywhere in the house (tapes are recorded and played at home only).
4. A freed companion SHALL be seen at home: in the spare bedroom when it is owned, else on the living-room couch.

## Requirement 4: buying rooms

1. WHEN the player stands at a locked room's door, THE prompt SHALL name the room and its price; E SHALL buy it if the cash covers the price.
2. WHEN a room is bought, THE kit SHALL take its price from the cash, log it, and the room SHALL be drawn open and walkable at once.
3. A purchase the cash can't cover SHALL be refused with the reason on the status line, and nothing SHALL change.

## Requirement 5: upgrades

1. EACH room SHALL have its upgrades in `home.json` (`rooms[].upgrades`), each with a price, a spot in the room and an effect.
2. WHEN the player stands at an upgrade's spot in an owned room, THE prompt SHALL name it, its price and what it does; E SHALL buy it.
3. A bought upgrade SHALL be drawn in its room.
4. THE kit SHALL apply these effects at the start of every Dusk: `staticAtDusk` (Static falls by the sum), `giveAtDusk` (items into the inventory), `cassetteAtDusk` (new blank cassettes), `chargePacks` (every battery pack full). `upgradeDiscount` (percent) SHALL lower the price of van upgrades. `ward` SHALL stop the knock (Req 7).
5. The effects SHALL be logged with their data sources, like every kit rule.

## Requirement 6: kept across runs

1. THE home profile (rooms and upgrades owned) SHALL be saved outside the tapes as soon as anything is bought: desktop `<userData>`, web `localStorage` `deadair:home` in try/catch; else this session only.
2. WHEN a run starts, or a tape is loaded, THE game SHALL move the profile into the run (Command `moveIn`): the run then owns every room and upgrade in either.
3. Loading an older tape SHALL never take a room or an upgrade away.
4. Replays SHALL match: `moveIn` is a Command in the run's inputs.

## Requirement 7: horrors follow you home (ON HOLD)

**On hold** (the human, 11 Nov 2026: *"just hold off the static fight for now"*). The kit supports it (`home.json` `knock`, `answerDoor`, tested on the fixture) but the game's `home.json` has no `knock`, so nothing knocks; the house scene does not show the door yet.


1. WHEN a Dusk starts with Static at or above `home.json` `knock.staticAtLeast`, and no `ward` is owned, and the knocking horror is not exorcised, THE kit SHALL mark a knock at the back door.
2. THE house SHALL play the knock (the door shakes, the sound) and the back door SHALL prompt ANSWER THE DOOR; E SHALL open a fight with the horror at the door (`where: home`).
3. WHEN the player leaves for the night with the knock unanswered, THE kit SHALL take `knock.ignoreNerve` Nerve ("it watched you leave").
4. Once the fight is over (won, fled, captured), THE knock SHALL be gone for that Dusk.

## Requirement 8: dawn at home

1. THE drive home at dawn SHALL end at the house (the sign reads HOME), and the dawn report SHALL play on the living-room TV instead of the motel's.
2. THE rent (GDD §3) SHALL be the house's rent; its amount and night stay as they are.

## Requirement 9: tests and the hook

1. THE kit SHALL have unit tests for buying rooms and upgrades, the refusals, the Dusk effects, `moveIn` (merge, never removing), the knock (on, off with the ward, the Nerve when ignored) and replay.
2. THE test hook SHALL report the house: the room the player is in, x, the prompt, the rooms and upgrades owned, the knock, the cash.
3. An e2e test SHALL walk the house, buy a room and an upgrade, reload the page and start a new run with them kept, and get into the van.
