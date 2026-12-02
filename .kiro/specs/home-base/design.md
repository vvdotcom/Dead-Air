# Design: home-base

Requirements: `requirements.md` (this folder).

**Status:** written on 11 Nov 2026 with the code. For Kiro to review against the requirements.

## 1. Overview

```mermaid
flowchart LR
  H[home.json<br/>rooms, prices, upgrades, effects, knock] --> K[kit home/home.ts<br/>buyRoom, buyHomeUpgrade, moveIn,<br/>dusk effects, the knock, answerDoor]
  K --> S[RunState.home<br/>rooms, upgrades, knock]
  S --> P[game save/home-profile.ts<br/>deadair:home, outside the tapes]
  P -- moveIn at run start and after a load --> K
  V[game.json homeView<br/>walk map, stations, spots, labels] --> G[game scenes/home.ts<br/>the walkable house]
  S --> G
  G -- E at the van --> D[Dusk scene: the van's dashboard]
  D -- Esc --> G
  G -- E at the back door --> F[Fight scene, where home]
```

## 2. Decisions

| # | Decision | Why |
|---|---|---|
| D1 | The house is a new scene (`HomeScene`), not an area of the Area scene. It reuses the player sprite, its walk anims and the farmhouse's way of describing rooms (rects, floors, stairs with `x` and `landing`). | The Area scene is the night: clock, camcorder, REC, battery, horrors. The house at dusk has none of them; a small scene is safer than switching half the Area scene off. |
| D2 | The van's dashboard stays as it is (the Dusk scene) and is entered from the van in the driveway. | Calls, parking, shop, van works, gear, the atlas and the drive keep working and keep their tests; the house wraps them. |
| D3 | Rooms and upgrades are kit data (`home.json`, `KitData.home`, optional) and kit Commands (`buyRoom`, `buyHomeUpgrade`, `moveIn`, `answerDoor`), allowed at Dusk. | Cash moves through the kit's meters (logged, sourced, replayable), like van upgrades. |
| D4 | The profile lives outside the tapes (`deadair:home`, like the settings); a run takes it in with `moveIn`, which only adds. | "Keep it across runs" without letting an old tape take rooms away; `moveIn` is an input, so replays match. |
| D5 | Effects are summed across owned upgrades (`staticAtDusk`, `cassetteAtDusk`, `upgradeDiscount`); `giveAtDusk` adds item counts; booleans (`chargePacks`, `ward`) are any-of. | Two Static drains (curtains, candles) should both count; van upgrades take the largest value, the house adds up. |
| D6 | The Dusk effects and the knock happen in `enterDusk` (every night's start). `moveIn` applies the dusk effects of the upgrades it adds (it is dusk, and they were there). An upgrade bought tonight works from the next dusk. | A new run with a built house still gets tonight's coffee and charged packs; buying is not a free refill. |
| D7 | The knock is the horror in `home.json` `knock.entity`, at the back door, with `where: 'home'` (its `combat.start.home` and `backgrounds.home` in `entities.json`). A fight at Dusk takes no game time (the clock has not started). | Reuses the fight; the gnome already knocks on doors (GDD §6). |
| D8 | Leaving with the knock unanswered (`pickCall`) costs `knock.ignoreNerve` Nerve. | A reason to answer the door that is not a wall. |
| D9 | The art is one cross-section in three layers drawn by script: `bg_home.png` (every room open, no upgrades), `bg_home_locked.png` (the locked looks), `bg_home_full.png` (every upgrade in place). The scene draws the base, then a crop of the locked layer over each locked room, then a crop of the full layer over each bought upgrade's rect. | One drawing keeps the three looks aligned; buying shows at once without new sprites. |
| D10 | Dawn plays on the living-room TV: `bg_home_tv.png` keeps the motel picture's TV screen rect (`dawn.tvScreen`), so the dawn card does not move. | The report layout and its tests stay. |
| D11 | V (to the van) and T (the shelf) work from anywhere in the house. | Fast for players who know the house; the e2e helpers use V. |

## 3. Data

`home.json` (schema `packages/horror-kit/schemas/home.schema.json`):

```json
{
  "rooms": [{ "id": "living", "name": "Living room", "price": 0,
              "upgrades": [{ "id": "candles", "name": "Prayer candles", "price": 120, "text": "-3 STATIC EVERY DUSK", "effect": { "staticAtDusk": 3 } }] }],
  "knock": { "staticAtLeast": 30, "entity": "<a lesser horror>", "ignoreNerve": 2 }
}
```

`game.json` `homeView`: the three pictures; `rooms` (id → rect, floor, walk span, the door x that stops the player while locked); `stairs` (from room, x, to room, landing x); `stations` (van, shelf, back door: room, x, reach); `spots` (upgrade id → room, x for the prompt, rect for the crop); `companion` (where a freed companion stands); `start`; `walkSpeed`; labels; colours (palette keys).

## 4. Kit

- `data/types.ts`: `HomeData`, `HomeRoom`, `HomeUpgrade`, `HomeEffect`; `KitData.home?`.
- `run/state.ts`: `RunState.home?: { rooms: string[]; upgrades: string[]; knock: string | null }` (optional: old tapes load; `homeOf(state, data)` fills it).
- `home/home.ts` (new): `homeOf`, `homeEffects`, `buyRoom`, `buyHomeUpgrade`, `moveIn`, `applyHomeDusk` (effects + knock), `answerDoor`, `leaveHome` (the ignored knock); handlers in `run/home.ts`.
- `economy/upgrades.ts`: `buyUpgrade` takes `upgradeDiscount` off the price.
- `run/entry.ts` `enterDusk` calls `applyHomeDusk`; `run/dusk.ts` `pickCall` calls `leaveHome`.
- `run/fight.ts` `closeFight`: no game time at Dusk.
- `data/references.ts`: upgrade items in `giveAtDusk` exist; the knock's horror exists and has `combat.start.home`.

## 5. Game

- `src/scenes/home.ts` (new) + `home-walk.ts` (new, pure: the walk map, stairs, doors, the station under the player; unit-tested).
- `src/save/home-profile.ts` (new): read/write the profile; `syncHome(run)` dispatches `moveIn` when the profile has more than the run.
- Dusk scene: Esc with nothing open goes back to the house; `night-run.ts`, `sale.ts` (next night), the shelf's load and the title's Continue start `home` instead of `dusk`.
- `sale.ts`: dawn background `bg_home_tv.png`; the drive home's sign reads HOME; the atlas pin for home.
- `fight.ts`: a fight with `where: 'home'` returns to the house.
- Test hook: `home()` view.

## 6. Testing

Kit: `home/home.test.ts` (Req 9.1). Game: `test/home-walk.test.ts` (stairs, doors, stations). E2E: `test/e2e/home.spec.ts` (Req 9.3); the other specs reach the van with V.
