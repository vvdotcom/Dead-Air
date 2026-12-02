# Requirements: standoff

Row 5 (**standoff**) of `docs/SPEC_QUEUE.md`, scoped to the Nov 16 slice: the Black-Eyed Kids at the Vance farmhouse front door and at the van. Updated 2026-11-10 against what tape-core, camcorder-view and exploration built. Draft for review.

## Introduction

You never fight. Each lesser horror has **Hold** (how much it wants to stay) and **Reach** (a track of positions toward what it wants). The player gets 2 actions per round from a hand built from the standoff actions, their carried items and their ride-along. The horror's **intent** for the round, and the one after it, are shown before the player acts. Hold 0: it leaves. Reach at the last position: it gets what it wants.

The rules are a kit system (`packages/horror-kit/src/standoff`), pure TypeScript with no Phaser and no art names, driven only by data, so the Hitchhiker (row 11) and the maze and forest lesser horrors need data and art, not code. The run holds the open standoff and turns every card the player plays into a Command, so a standoff replays from the Command list. A new **Standoff** scene shows it (the concept frame `assets/concept/07_standoff.png`); the Area scene sleeps under it and wakes where it was.

What changed from the first draft: Reach is counted in steps left to the want (the GDD's "3 → 0"), not as a label index (Req 3.1); there are no rolls in a standoff, so no odds to show (Req 7.3); the van sprite switching to `van-inside` moves to row 8, because the Area scene doesn't draw the van (exploration review Q1); the triggers, the scene layout, the playtest panel and the data checks are new; the close-up OSD fix from the exploration review is Req 11.

Out of scope (their own rows): the Hitchhiker's road trigger in a Drive scene and her tape truth (11), the van exterior and "tapes show it in the back seat" (7, 8), `vanVisits: "rare"` odds (mid parking, not in the slice), the ride-along pick at dusk (8), saving during a standoff (9b; saves are blocked there, `game.json` `save.manualSave.blockedWhen`).

Sources: `docs/GDD.md` §3 (Area, Park), §4 (Nerve), §7, §8 A, §10, §13; `docs/ASSETS.md` (standoff scenes, `standoff-*` sheets); `docs/ART_BIBLE.md` (standoff scenes); `.kiro/steering/horror-feel.md`, `art-rules.md`, `performance.md`, `playtest.md`, `kit-boundary.md`, `testing.md`; `.kiro/specs/playtest/design.md` (D7, D15, D20, `pendingStandoff`); `.kiro/specs/exploration/design.md` §10. Data: `standoff.json`, `entities.json` (`standoff`, `standoffScene`), `items.json` (`standoff`), `riders.json` (`skill.standoff`), `areas.json` (`front-door`, `parking[].vanVisits`), `game.json` (`meters`, `clock`, `explore`), `assets/sprites/anims.json` (`standoff-black-eyed-kids`), `assets/audio/audio.json` (`chain_rattle`, `knock_x3`).

Glossary:
- **Open standoff:** the run's `pendingStandoff`: the entity, where it happens, Hold, Reach, the round, the intent deck position and what was played this round.
- **Reach:** steps left between the horror and its want. The entity's `reach` labels run from the farthest (`YARD`) to the want (`DOOR`); Reach 0 is the last label. `startReach` is the label index it starts on.
- **Card:** one action in the hand, with its real cost and effect for this horror now.
- **Plan:** what a card or an intent will do (costs, Hold, Reach, meters, footage, an ending), computed by one kit function that both the display and the resolver use.
- **Round line:** one entry of the standoff's own log (round, who, what, effect).
- **Knock:** the cue that a lesser horror is at a door (the sound, a caption); it arms the door.

Numbers marked DRAFT are new data values for the human to confirm. Every one is listed in the design (§3) and in the report.

## Requirement 1: data and schemas

**User story:** As a designer, I want every standoff rule and number in the data, so a new lesser horror needs a data block and art, not code.

1. THE kit schema for `standoff.json` SHALL validate a closed vocabulary: cost keys `tapeMinutes`, `battery`, `nerve`, `item`, `patience`; effect keys `holdIfShy`, `reachIfShy`, `exposure`, `footage`, `revealWant`, `holdIfRightAnswer`, `answersAsk`, `hold`, `reach`, `nerve`, `ifKnown`, `entityActsTwice`, `end`, `nextStartReach`, or the strings `per-item` / `per-rider`; limits `once-per-night-per-entity`; intent keys `reach`, `hold`, `ifUnanswered`, `ifFilming`, `riderPatience`; and the game minutes each round takes (`roundMinutes`, DRAFT).
2. THE entity schema SHALL validate the `standoff` block's `shy`, `short` (the name in round lines), optional `lines` (flavour text keyed by intent or action id), `want.onGet` from a closed enum (`inside`, `battery-zero`, `names-a-call`, `camera-dropped`), and the `standoffScene` block (`sheet`, `image`, `size`, `sfx`, `advance`, `note`).
3. THE items schema SHALL validate an item's `standoff` block (`holdAll`, `reach`, `lure`, `answers`, `holdIfRightAnswer`); THE riders schema SHALL validate `skill.standoff` (`nerve`, `reach`, `skipIntent`).
4. THE data checks SHALL report: an entity intent that isn't a key of `standoff.json` `intents`; a `rightAnswer` that names neither a standoff action id (`<action>:<line>`) nor an item (`item:<id>`); an item `answers` whose entity doesn't name that item as its right answer; a lesser horror with a `standoff` block in an area's `lesser` list without a `standoffScene`; a `standoffScene` whose sheet, image or sfx doesn't exist; a sheet whose frame 0 differs from its image; a `knock.sfx` that isn't in `audio.json`.
5. THE `game.json` SHALL hold the Standoff screen's labels (copied from concept 07, DRAFT where the concept has none) and layout (DRAFT, measured on concept 07), and `explore.start` SHALL list what the slice's run buys before it parks (DRAFT), so the carried list has standoff items.
6. `pnpm validate:data` SHALL exit 0.

## Requirement 2: opening a standoff

**User story:** As a player, I want a lesser horror to meet me where the data says, starting where I left it last time.

1. WHEN `triggerLesser`, `vanVisit` or a road event outcome `standoff:<id>@<where>` opens a standoff THE kit SHALL build the open standoff from data: Hold = `hold`, Reach from `startReach`, the first intent of the entity's deck, the want hidden unless it is known this run (Req 4.7).
2. WHEN the entity is in `flags.following` THE kit SHALL start Reach one step closer (the BACK OFF action's `nextStartReach`), never closer than one step from the want, and SHALL remove the entity from `flags.following`.
3. IF the entity's standoff tonight ended `gone` or `inside` THEN THE kit SHALL refuse `triggerLesser` and `vanVisit` for it, with the reason.
4. `triggerLesser` SHALL accept an optional `where` (the interactable id, e.g. `front-door`); without it, `where` stays the signal spot or `area` as today.
5. WHILE a standoff is open THE kit SHALL accept only the standoff Commands (Req 3, 4), `note` and the debug Commands, and the live clock SHALL not tick (as today).
6. WHEN a standoff opens THE kit SHALL log the entity, where, source, Hold and the Reach label, with `src` paths.

## Requirement 3: the hand

**User story:** As a player, I want every card to tell me exactly what it costs and what it will do to this horror, before I play it.

1. THE kit SHALL build the hand from `standoff.json` `actions` in data order, keyed by their `key`; ITEM only while an item with a `standoff` block is carried (one card, showing one item at a time); RIDE-ALONG only while a rider is present with patience > 0 and a `skill.standoff` block.
2. EACH card SHALL carry its plan for this horror now, from the same kit function that applies it: LIGHT on a horror that isn't light-shy shows no effect; LIE after a lie tonight shows the `ifKnown` effect; TALK shows "reveal the want" until the want is known, then the right-answer effect if the want names TALK; an item shows its own effect, or the right-answer effect when the want names it.
3. THE kit SHALL refuse a card, with the reason shown on it, WHEN it was already played this round, OR its cost can't be paid (FILM: no cassette, less than `tapeMinutes` left, or an empty battery; LIGHT: less battery than its cost; ITEM: none left; RIDE-ALONG: no patience), OR it has no rule yet (`lure`).
4. THE Reach shown and used SHALL be steps left to the want (Reach 0 is the last `reach` label).

## Requirement 4: rounds

**User story:** As a player, I want rounds I can read: I see their move, I play two cards, then they move.

1. AT the start of each round THE kit SHALL expose the round's intent (the next one in the entity's `intents`, in order, wrapping) and the intent after it.
2. THE kit SHALL accept at most `actionsPerRound` cards per round, each card at most once per round (DRAFT), and SHALL apply each card's costs, then its effects, in order.
3. WHEN the last card of the round is played, OR the player ends the round early (`standoffEndRound`), THE kit SHALL resolve the intent: twice if WAIT was played; not at all if the rider's `skipIntent` was used this round.
4. THE intents SHALL do what `standoff.json` says: APPROACH changes Reach; ASK applies `ifUnanswered` unless an action with `answersAsk` was played this round; STARE applies `ifFilming` only if FILM was played this round; MIMIC changes the rider's patience (nothing without a rider); WAIT changes Hold.
5. WHEN the player plays LIE on an entity they already lied to tonight THE kit SHALL apply `ifKnown` instead of the effect.
6. WHEN FILM is played THE kit SHALL pay its tape minutes, film that many minutes of the entity facing the lens into a clip (category `entity-kept`, exposure by the tape rule `exposurePerEntityMinute`, listed like any recording), and apply `holdIfShy` if the entity is film-shy.
7. THE first action with `revealWant` SHALL make the want known for the rest of the run; an action or item with `holdIfRightAnswer` SHALL apply it only when the entity's `want.rightAnswer` names it and, for an action with `revealWant`, the want was already known.
8. Exposure that isn't footage (STARE) SHALL turn into Static at once at `game.json` `meters.static.exposureToStatic`, the only source of that rate; FILM's exposure is the clip's and turns into Static when the clip is sold (DRAFT, open question Q1).
9. EACH round SHALL cost `roundMinutes` of game clock, charged once when the round resolves or the standoff ends.
10. Hold SHALL stay in [0, the entity's `hold`] and Reach in [0, last step].

## Requirement 5: endings

**User story:** As a player, I want every way a standoff ends to stick for the night.

1. WHEN Hold reaches 0 THE kit SHALL end with outcome `gone`.
2. WHEN Reach reaches 0 THE kit SHALL end with outcome `got-want` and apply the entity's `onGet`: `inside` ends with outcome `inside` and adds the entity to `flags.inside`; `battery-zero` empties the camera's battery; `names-a-call` and `camera-dropped` are logged as "no rule yet" (rows 11, 13).
3. WHEN the player plays BACK OFF THE kit SHALL end with outcome `following` and add the entity to `flags.following`.
4. WHEN Nerve reaches 0 during a standoff THE kit SHALL end it as BACK OFF (`following`), then apply the nerve-zero rule of the phase (in the area: drop the camera, lose the cassette, run to the van) (DRAFT, Q8).
5. WHEN the night ends during a standoff THE kit SHALL close it without an outcome (the clock-end rule, as today).
6. THE kit SHALL record each entity's outcome tonight and the last closed standoff (entity, where, outcome, rounds, round lines); Dusk SHALL clear them.
7. THE `standoffOutcome` Command SHALL stay as a debug shortcut and apply the same outcome rules as a played ending.

## Requirement 6: triggers in the game

**User story:** As a player, I want the Kids to knock while I'm in the house, and to come to the van when I park near.

1. WHEN the player enters the room of an interactable with `standoff` and `knock` from any room except the knock's `outside` room, AND that entity's standoff isn't over tonight, THE game SHALL play the knock's sfx once, show its caption, and arm the door (each entry until the door is opened) (DRAFT, Q5).
2. WHILE the door is armed, its prompt SHALL read `OPEN`, and WHEN the player uses it OR steps into the `outside` room THE game SHALL dispatch `triggerLesser` with `where` = the interactable id. Before the knock the door behaves as today.
3. WHEN the player enters the van AND the kit's `vanVisitDue` names a lesser horror (the parking spot's `vanVisits` is a lesser horror with a standoff block, its standoff isn't over tonight, it hasn't visited the van tonight) THE game SHALL dispatch `vanVisit` (DRAFT, once per night, Q6).
4. THE area events SHALL gain `standoffOpened { entity, where }` and `standoffEnded { entity, outcome }` for the later rows.

## Requirement 7: honesty and logs

1. THE kit SHALL keep the standoff's round lines (round, actor `you` / the entity / the rider, action or intent, effect) and SHALL format them with the labels from data; the scene and the playtest panel SHALL show the same text.
2. EVERY meter change SHALL be logged with `src` paths into `standoff.json`, `entities.json`, `items.json`, `riders.json` or `game.json`.
3. THE resolver SHALL use no random rolls (the recorder's date-stamp glitch in FILM is a tape effect, not a standoff roll). IF the data ever gives a standoff action odds, THEN the card SHALL show the exact percentage used for the roll.
4. Property tests (fast-check) SHALL show: Hold and Reach stay in range; each played card's cost is paid exactly once; a card's plan equals what playing it applies; the same seed and Commands give the same log.

## Requirement 8: the Standoff scene (game code)

**User story:** As a player, I want the standoff to look like concept 07: the picture through the viewfinder, their state on the right, my cards along the bottom.

1. WHEN a standoff opens in the Area scene THE game SHALL sleep the Area scene and launch the Standoff scene with the same run; WHEN it closes THE game SHALL stop the Standoff scene and wake the Area scene where it was (pose, screen, view), with the carried list and the OSD updated, and the Area's keys ignored while it slept.
2. THE picture SHALL be the entity's `standoffScene.sheet` in the 800×500 viewport at (0, 0), through the camcorder's live filter, with the viewfinder brackets, REC while FILM was played this round, and the round's exposure.
3. AT the start of each round THE picture SHALL show frame `min(3, round - 1)`, and frame 3 whenever Reach is 1 or less (the kit's frame rule, from the sheet's frame count).
4. THE game SHALL play `standoffScene.sfx` once per round; a looping sfx SHALL loop for the whole standoff.
5. THE right panel SHALL show: STANDOFF and the round; the name, LESSER, the area and where; the want, or that it isn't known; Hold as cells (`n / max`); the Reach track with the current position marked; the intent box (this round's intent, its effect, the entity's line if any, and THEN the next intent); the last round lines; Nerve, Static, battery and tape.
6. THE card row SHALL show every card with its key, label, cost and effect lines, and its state (played, refused with the reason, no effect); the actions left this round; `ENTER - END ROUND`.
7. Keys: the action keys from `standoff.json` (1–8), Enter to end the round, ←/→ (A/D) to choose the item on the ITEM card; a mouse click on a card plays it.
8. WHEN the standoff closes THE scene SHALL show the outcome line and `ENTER - BACK`.
9. Colours SHALL come from the theme: panels D3, lines C1, red only for danger (REC, exposure, the intent box, the want's position on the Reach track); positions and sizes from `game.json` `standoff`.
10. THE game SHALL load the standoff assets with the area (`areaLoadPlan`) and unload them with it; the Standoff scene SHALL load what is missing (a scene that isn't an area) and unload only what it loaded; it SHALL redraw only when the run changes and allocate nothing per frame.
11. THE test hook SHALL expose a `standoff()` reader (entity, round, Hold, Reach, intents, cards, frame, round lines, outcome); the e2e tests SHALL play the door to `gone` and the van to `inside` with no console errors or warnings, and save screenshots.

## Requirement 9: the playtest panel

1. `playtest/panels/standoff.ts` SHALL replace the placeholder in the `standoff` slot: the picture (`standoffScene.image`), the frame number, Hold, Reach, the want, the intents, one button per card (`standoffAct`, with its cost from the preview and its plan text), the item choice, End round, the round lines, and a debug row that forces an outcome (`standoffOutcome`).
2. `pnpm test:ui` SHALL cover a standoff played to an ending, with screenshots and no console errors or warnings.

## Requirement 10: documents

1. `docs/GDD.md` §7 SHALL state the rules as built (Reach in steps, the hand, one card each per round, rounds ending after two cards or Enter, the round's minutes, the want revealed by TALK, exposure of FILM vs STARE, Nerve 0); §8 A the knock and the van visit; §13 the standoff keys (1–8, Enter, ←/→, mouse).
2. `packages/horror-kit/README.md` SHALL list the `standoff/` module and the `onGet` enum.

## Requirement 11: the close-up OSD fix (from the exploration review)

1. WHILE a close-up is open THE camcorder OSD SHALL hide the `LIVE` label and the battery icon, and SHALL show them again when the close-up closes.

## Requirement 12: quality

1. The kit `standoff/` module SHALL import nothing from `games/`, name no DEAD AIR entity, area, rider or asset, and pass `pnpm check:kit-boundary`.
2. The game SHALL stay playable end to end at `/` after every task (`pnpm test:smoke`).
3. The Standoff scene SHALL hold 30 fps or better on the target machine (`performance.md`); the on-demand perf run SHALL report it.
