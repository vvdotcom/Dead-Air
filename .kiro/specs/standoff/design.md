# Design: standoff

Requirements: `requirements.md` (this folder). Row 5 of `docs/SPEC_QUEUE.md`, Nov 16 slice (the Black-Eyed Kids at the farmhouse front door and at the van).

## 1. Overview

```mermaid
flowchart LR
  data[standoff.json actions, intents, roundMinutes<br/>entities.json standoff, standoffScene<br/>items.json / riders.json standoff<br/>game.json standoff labels + layout] --> kit[kit standoff/: open, plan, hand, round, frame, text]
  ev[game scenes/area-visits.ts<br/>knock, door, van] -->|triggerLesser / vanVisit| run[kit run/standoff*.ts]
  road[road event standoff:id@where] --> run
  run --> kit
  run -->|changeMeter, recordClip, advance| meters[meters, tape, clock]
  scene[game scenes/standoff*.ts] -->|standoffAct / standoffEndRound| run
  scene -->|reads pendingStandoff + plans| kit
  panel[playtest panels/standoff.ts] -->|same Commands| run
```

The kit's `standoff/` module is a pure resolver: given the open standoff, the rules and what the player can pay (the **wallet**), it returns **plans** (costs, Hold, Reach, meters, footage, ending) for each card and for the intent, and applies a plan to the open standoff. The run (`run/standoff.ts`, `run/standoff-play.ts`) owns everything that touches `RunState`: it opens and closes standoffs, pays a plan's costs with `changeMeter` (with `src`), films FILM's clip, charges the round's minutes and records outcomes. The scene and the playtest panel read the open standoff and the kit's plans and send Commands; neither has a rule of its own.

## 2. Decisions

| # | Decision | Why |
|---|---|---|
| D1 | Reach is stored as **steps left** to the want: `reachMax = reach.length - 1`, start `reachMax - startReach`; the label shown is `reach[reachMax - steps]`. Data deltas apply as written (APPROACH −1 is closer, LIGHT/salt/Del + push back). | The GDD counts "3 → 0" and every delta in `standoff.json` assumes it; `startReach: 1` is the label index (concept 07's log: "APPROACH - STEPS > PORCH" in round 1). |
| D2 | The resolver is pure and returns plans; the same `planAction` feeds the card text, the playtest cost label and the resolver. | Req 3.2 and 7.4 ("a card's plan equals what playing it applies") hold by construction; one property test checks it against the run. |
| D3 | No rolls. The intent deck is the entity's `intents` in order, wrapping; the next intent is shown too (concept 07 "THEN"). | The data has no odds; an ordered deck is the "scanner readout" of GDD §7 and is honest by construction (horror-feel "odds are honest"). |
| D4 | A round ends after `actionsPerRound` cards or on Enter (`standoffEndRound`); each card once per round. DRAFT, Q3. | Concept 07: the PLAYED card, the two action slots, "ENTER - END ROUND". Auto-resolving after the second card saves a key press; Enter ends early (one card, or none). |
| D5 | FILM records a clip through `recordClip` (entity facing the lens, `entity-kept`, `tapeMinutes × 60` game seconds, then `sellLive` as the area's `record` does). Its exposure is the clip's (the tape rule: 1 entity-minute × `exposurePerEntityMinute` 1 = the data's `exposure: 1`), paid as Static at sale. STARE's exposure has no clip, so it turns into Static at once (× `exposureToStatic`, as the road events do). DRAFT, Q1. | Avoids paying FILM's exposure twice (once now, once at sale); keeps Pillar 2 (the footage is the money and the danger). The card shows the true meter: FILM "EXPOSURE +1" (on tape), STARE "STATIC +2". |
| D6 | Each round costs `standoff.json` `roundMinutes` (DRAFT 1) of game clock: `advance` passive, charged once when the round resolves or the standoff ends. | GDD §3 "standoffs ... also cost time", no number exists; one game minute fits FILM's one tape minute. |
| D7 | The want is hidden until the first action with `revealWant` (TALK); known wants are kept for the run (`lesser.wantsKnown`). The right answer for an action needs the want known first; an item's right answer doesn't. DRAFT, Q4. | `revealWant: true` and GDD §7 "Reveals its Want the first time; answering its Want correctly: Hold −2". An item that is the answer (the atlas) is the answer whether or not you asked. |
| D8 | `rightAnswer` names `<action id>:<line id>` or `item:<item id>`; the hold change is the `holdIfRightAnswer` of whatever was played (TALK's −2; the atlas gets its own `holdIfRightAnswer: -2`, DRAFT from GDD §7). | Keeps the rule in the data for both kinds; the kit never needs to know which action is "talk". |
| D9 | `pendingStandoff` keeps its name and its three fields and gains the open standoff's state (§5.2). New per-night state `lesser` holds outcomes, lies, van visits and the last closed standoff; `wantsKnown` lasts the run. | Every existing reader (`LiveRun`, the tick loop, the reducer's block, the playtest overlay) keeps working. |
| D10 | `standoffOutcome` stays, as the playtest's debug shortcut, and goes through the same `closeStandoff` as a played ending. | Existing generators and helpers (`test/properties/arbitraries.ts`, `test/driver.ts`, the playtest e2e helpers) keep working; the rules don't fork. |
| D11 | Nerve 0 during a standoff ends it as BACK OFF (`following`) before the nerve-zero halt runs. DRAFT, Q8. | Today the halt only acts in the area; in a van or road standoff the standoff would stay open at Nerve 0. |
| D12 | Triggers are game glue (`scenes/area-visits.ts`), generic and data-driven: an interactable with `standoff` + `knock` knocks; the door then opens the standoff; the van visit uses the kit's `vanVisitDue`. No `src/areas/farmhouse.ts` yet. | The user brief (exploration design §10: subscribe to area events, dispatch `triggerLesser`). Nothing in it is farmhouse-specific, so row 10 adds only data. The Commands it sends are what replays. |
| D13 | The knock comes when the player enters the door's room from inside the house (from any room but `knock.outside`), each entry until the door is opened; the door (E, prompt `OPEN`) or a step onto the porch opens the standoff. DRAFT, Q5. | The player arrives through that door; a knock behind them after they went deeper is the scare. No timer, so no new number; the pacing follows the player. |
| D14 | A separate Phaser scene `standoff`: the Area scene `sleep`s (no update, no render, state kept) and the Standoff scene is `launch`ed with the `LiveRun`; on close it `stop`s itself and `wake`s the caller. Checked in Context7 (`/phaserjs/phaser/v4.2.1`, scenes skill: `launch`, `sleep`, `wake`). | Row 11's Drive scene launches the same scene for the Hitchhiker. The Area scene (282 lines) has no room for a mode. |
| D15 | The Area's native key listeners (`pressQueue`, `onDevKeys`) ignore keys while the Area sleeps, and the press queue is cleared on wake. | They are window listeners: without this, pressing 1 in the standoff would use carried item 1 when the Area wakes, and T or F2 would act on a sleeping scene. |
| D16 | The picture camera is set to the 800×500 viewport (`setViewport`, Context7 cameras skill) and gets the camcorder filter in live mode; the panel and the cards are on a second, unfiltered camera. `mountViewFilter` is extracted from `mountCamcorder`, and the colour-table texture key gets the scene key (`camcorder-table-<scene>`). | Concept 07: the picture is the B/W viewfinder, the panel keeps red. With one shared table key, the Standoff scene would remove the sleeping Area's table texture on shutdown. |
| D17 | The game draws the `standoff-<id>` sheet only; `so_<id>.png` is frame 0 pixel for pixel (checked: 0 px differ; frames 1–3 differ by 6,312, 7,972 and 36,628 px) and is used by the playtest panel (plain DOM, no sheet slicing). A data test keeps them equal. | Loading both would cost 1.6 MB of GPU memory for a duplicate (`performance.md` rule 1). |
| D18 | The standoff assets load with the area (`areaLoadPlan` gains `standoff` sheets and sfx for the area's `lesser` horrors, the parking `vanVisits` horror and the knock sfx) and unload with it. The Standoff scene loads only what is missing and unloads only that. | `performance.md` rule 1 ("each area loads its own ... standoff scene"); no load pause at the knock. |
| D19 | Texts are built by the kit (`standoff/text.ts`) from a typed `StandoffWords` table that the game passes from `game.json` `standoff.labels`; the round lines, card lines and intent box are the same strings in the scene and the playtest. | Req 7.1 ("the same text"); no player-facing words in kit code, no numbers in panel code. |
| D20 | The ITEM card shows one carried standoff item at a time; ←/→ (A/D) cycle it; the Command names the item (`standoffAct { action, item }`). | Concept 07 has one ITEM slot (`SALT LINE`, `ITEM X1`). |
| D21 | `inside` sets `flags.inside` only; the `van-inside` sprite (old Req 5.4) moves to row 8. | The Area scene doesn't draw the van (exploration review Q1); the van phase is a card. |
| D22 | The slice's run buys 1 salt and 1 flare before parking (`explore.start.buy`, DRAFT, real `buy` Commands at dusk prices, $5 of the $180 start cash). No ride-along. Q11. | Nothing else puts a standoff item in the carried list before row 8 (Dusk). |

## 3. Data

### 3.1 `standoff.json`

```jsonc
"roundMinutes": 1,          // DRAFT (D6): game minutes per round
"note": "Spec standoff. Reach deltas are steps toward the want (-1 closer). DRAFT: roundMinutes."
```

Actions, intents and outcomes stay as they are; the schema closes their vocabulary (Req 1.1).

### 3.2 `entities.json` (black-eyed-kids)

```jsonc
"standoff": { ...,
  "short": "KIDS",                                       // DRAFT, from concept 07's log ("KIDS: APPROACH")
  "lines": { "ASK": "CAN WE COME IN NOW?", "light": "THEY STAND IN IT" }   // DRAFT, from concept 07
}
```

`standoffScene` stays (`sheet`, `image`, `size`, `advance`, `sfx: "chain_rattle"`, `note`). Other lesser horrors get `short` (DRAFT: `HITCHHIKER`, `STUFFED`, `CONGREGATION`) so the schema can require it.

### 3.3 `items.json`, `riders.json`

`atlas.standoff`: `{ "answers": "hitchhiker", "holdIfRightAnswer": -2 }` (DRAFT, the GDD §7 −2). Riders unchanged.

### 3.4 `areas.json` (farmhouse `front-door`)

```jsonc
{ "id": "front-door", "room": "living", "rect": [1120, 460, 10, 130], "standoff": "black-eyed-kids",
  "knock": { "outside": "porch", "sfx": "knock_x3", "caption": "(THREE SLOW KNOCKS)",
             "note": "DRAFT (standoff D13): knocks when you enter the living room from inside the house; caption from audio.json's description." } }
```

### 3.5 `game.json`

```jsonc
"explore": { "start": { ..., "buy": [ { "key": "salt", "qty": 1 }, { "key": "flare", "qty": 1 } ] } },   // DRAFT (D22)
"standoff": {
  "note": "Spec standoff. Labels from concept/07_standoff.png; DRAFT where marked. Layout measured on concept 07 (task 7, 9).",
  "fonts": { "label": "label", "text": "text" },        // the camcorder.osd.fonts roles
  "colours": { "panel": "D3", "line": "C1", "dim": "T2", "empty": "D4", "danger": "R2", "dangerHi": "R3", "outline": "K" },
  "picture": { "rect": [0, 0, 800, 500], "brackets": "DRAFT? [84, 14, 588, 472], arm 12, thickness 2", "rec": "DRAFT? [104, 33]", "exposure": "DRAFT? right edge 636, y 27" },
  "panel":   { "rect": [800, 0, 480, 500], "title": "...", "hold": "...", "reach": "...", "intent": "...", "log": { "at": "...", "lines": 4, "step": 18 }, "meters": "..." },
  "cards":   { "row": [0, 500, 1280, 220], "first": "DRAFT? [20, 544]", "size": "DRAFT? [148, 166]", "gap": "DRAFT? 10", "slots": "...", "endRound": "..." },
  "labels": {
    "title": "STANDOFF", "round": "ROUND {n}", "lesser": "LESSER", "wants": "WANTS", "wantUnknown": "???",
    "hold": "HOLD", "holdHint": "0 = THEY LEAVE", "reach": "REACH", "reachHint": "AT THE {last} THEY GET WHAT THEY WANT",
    "next": "THEIR NEXT MOVE", "then": "THEN: {intent}", "log": "LOG", "you": "YOU",
    "actions": "YOUR ACTIONS", "perRound": "{n} PER ROUND", "endRound": "ENTER - END ROUND", "back": "ENTER - BACK",
    "played": "PLAYED", "noEffect": "NO EFFECT", "noRule": "NO RULE YET",
    "cost": { "tapeMinutes": "{n} TAPE MIN", "battery": "{n}% BATT", "nerve": "{n} NERVE", "item": "ITEM X{n}", "patience": "PATIENCE {left}/{max}", "free": "FREE", "oncePerNight": "ONCE / NIGHT" },
    "effect": { "hold": "HOLD {n}", "reach": "REACH {n}", "exposure": "EXPOSURE {n}", "static": "STATIC {n}", "nerve": "NERVE {n}", "patience": "PATIENCE {n}",
                "ifShy": "IF SHY", "answer": "ANSWER IT", "right": "RIGHT: HOLD {n}", "caught": "CAUGHT: REACH {n}", "reveal": "LEARN THE WANT",
                "twice": "THEY ACT TWICE", "skip": "SKIP THEIR MOVE", "ends": "ENDS IT", "follow": "THEY FOLLOW YOU", "nextStart": "NEXT: REACH {n}",
                "ifUnanswered": "IF YOU DON'T ANSWER: {effect}", "ifFilming": "IF YOU FILM: {effect}" },
    "outcomes": { "gone": "THEY'RE GONE", "following": "THEY'LL FOLLOW YOU", "inside": "THEY GOT IN", "got-want": "THEY GOT WHAT THEY WANTED" },
    "meters": { "nerve": "NERVE", "static": "STATIC", "battery": "BATT", "tape": "TAPE" }
  }
}
```

DRAFT labels (not on concept 07): `wantUnknown`, `back`, `noRule`, `reveal`, `skip`, `static`, `patience`, `ifFilming`, all four `outcomes`. The rest are concept 07's words. `explore.labels.door` (`OPEN`) is the armed door's prompt.

### 3.6 Schemas and kit types

- `standoff.schema.json`: `roundMinutes` (number > 0, required); action `cost` / `effect` / `limit` and `intents` with the closed keys of Req 1.1 (`additionalProperties: false`).
- `entity.schema.json`: `standoff.shy` (`film`, `light` booleans), `short` (required), `lines` (string map), `lieWorksOnce`, `tapeTruth` (strings/booleans, kept as data the kit doesn't read yet), `want.onGet` enum; `standoffScene` (required `sheet`, `image`, `size`, `sfx`).
- `items.schema.json`: `standoff` with the keys of Req 1.3. `riders.schema.json`: `skill.standoff`. `area.schema.json`: interactable `knock` (`outside`, `sfx`, `caption`, `note`). `game.schema.json`: `standoff`, `explore.start.buy`.
- Kit types (`data/types.ts`): `StandoffRules` with typed `ActionCost`, `ActionEffect`, `IntentRule`, `roundMinutes`; `Entity.standoff` with `shy`, `short`, `lines`, `onGet: OnGet`; `StandoffScene`; `Item.standoff: ItemStandoff`; `Rider.skill.standoff: RiderStandoff`; `Interactable.knock`.
- `data/references.ts` (Req 1.4, data only): intents ⊂ `standoff.intents` keys; `rightAnswer` names an action id or an item; item `answers` agrees with its entity; area `lesser` horrors with a standoff block have a `standoffScene`. Asset checks (`games/dead-air/test/assets.test.ts`): sheet, image, sfx and `knock.sfx` exist; sheet frame 0 equals the image (D17).

## 4. Kit: `packages/horror-kit/src/standoff/` (new folder)

One file per system, each with its test. No Phaser, no DEAD AIR names; tests use the fixture lesser horror `drifter` (extended with `shy`, `short`, `lines`, `standoffScene`) and a fixture `standoff` block with the full action and intent vocabulary under generic ids.

### 4.1 `types.ts`

```ts
export type Outcome = 'gone' | 'following' | 'inside' | 'got-want';
export type OnGet = 'inside' | 'battery-zero' | 'names-a-call' | 'camera-dropped';
export interface OpenStandoff {
  entityId: string; where: string; source: 'road' | 'area' | 'van';
  round: number;                 // 1-based
  hold: number; holdMax: number;
  reach: number; reachMax: number;   // steps left (D1)
  deckAt: number;                // index of this round's intent in the entity's intents
  played: string[];              // action ids played this round
  answered: boolean; filming: boolean; actsTwice: boolean; skipIntent: boolean;
  exposure: number;              // this round's exposure (the picture's flag)
  wantKnown: boolean;
  lines: RoundLine[];
}
export interface RoundLine { round: number; actor: 'you' | 'entity' | 'rider'; what: string; item: string | null; delta: Delta; note: 'no-effect' | 'backfire' | 'right-answer' | 'reveal' | 'skipped' | null; from: number; to: number }
export interface Delta { hold: number; reach: number; nerve: number; battery: number; tapeMinutes: number; static: number; exposure: number; patience: number; items: number }
export interface Plan { refused: string | null; cost: Delta; effect: Delta; footage: number; flags: PlanFlags; ends: Outcome | null; note: RoundLine['note'] }
export interface Wallet { cassette: boolean; tapeMinutes: number; battery: number; nerve: number; inventory: Readonly<Record<string, number>>; rider: { id: string; patience: number; max: number } | null; liedTonight: boolean }
export interface StandoffEnv { rules: StandoffRules; entity: EntityStandoff; items: readonly Item[]; riders: readonly Rider[]; exposureToStatic: number }
```

### 4.2 `open.ts`

`openStandoff(entityId, block, rules, opts: { where, source, following: boolean, wantKnown: boolean }): OpenStandoff`. Following applies the `nextStartReach` of the action whose effect has `end: 'following'`, clamped to ≥ 1 step (Req 2.2).

### 4.3 `plan.ts` and `hand.ts`

```ts
export function planAction(s: OpenStandoff, env: StandoffEnv, w: Wallet, actionId: string, itemId?: string): Plan
export interface Card { action: string; key: string; label: string; items: string[]; item: string | null; plan: Plan }
export function handOf(s: OpenStandoff, env: StandoffEnv, w: Wallet, out?: Card[]): Card[]
```

`planAction` refuses (Req 3.3), then reads the action's `cost` and `effect` keys (Req 1.1): `holdIfShy` / `reachIfShy` against `shy`; `revealWant`; `holdIfRightAnswer` (D7, D8); `answersAsk`; `hold`, `reach`, `nerve`; `ifKnown` when `liedTonight` (limit `once-per-night-per-entity`); `entityActsTwice`; `end` (BACK OFF); `per-item` reads the item's block (`holdAll` → hold, `reach`, `holdIfRightAnswer` when the want names the item, `lure` → refused "no rule yet"); `per-rider` reads `skill.standoff` (`nerve`, `reach`, `skipIntent`). `footage` = the FILM cost's tape minutes. `ends` is set when the plan takes Hold or Reach to 0. `handOf` lists cards in data order, hides ITEM and RIDE-ALONG per Req 3.1.

### 4.4 `round.ts`

```ts
export function intentOf(s: OpenStandoff, env: StandoffEnv, offset: 0 | 1): string
export function planIntent(s: OpenStandoff, env: StandoffEnv, w: Wallet): Plan        // after this round's cards; x2 if actsTwice; empty if skipIntent
export function applyPlan(s: OpenStandoff, plan: Plan, line: Omit<RoundLine, 'delta' | 'from' | 'to'>): Outcome | null   // clamps (Req 4.10), pushes the line
export function nextRound(s: OpenStandoff, env: StandoffEnv): void                   // round+1, deckAt wraps, flags reset
export function roundDone(s: OpenStandoff, env: StandoffEnv): boolean                // played.length === actionsPerRound
```

Intent keys: `reach`, `hold` (WAIT), `ifUnanswered` (unless `answered`), `ifFilming` (only if `filming`; its `exposure` × `exposureToStatic` → `static`), `riderPatience`.

### 4.5 `frame.ts`, `text.ts`, `visits.ts`, `outcome.ts`

```ts
export function standoffFrame(s: OpenStandoff, frames: number): number           // reach <= 1 ? frames-1 : min(frames-1, round-1)
export interface StandoffWords { ... }                                          // the game.json standoff.labels shape (§3.5)
export function cardLines(card: Card, s: OpenStandoff, env: StandoffEnv, words: StandoffWords): { cost: string; effect: string[]; state: string | null }
export function intentLines(s: OpenStandoff, env: StandoffEnv, w: Wallet, words: StandoffWords): { name: string; line: string | null; effect: string; then: string }
export function roundLineText(line: RoundLine, env: StandoffEnv, names: { entity: string; rider: string | null }, words: StandoffWords): string   // "R2 YOU: FILM - HOLD -1, EXPOSURE +1"
export function outcomeFor(onGet: OnGet | null, ended: 'hold' | 'reach' | 'back-off'): Outcome
```

These are pure. `vanVisitDue(state: RunState, data: KitData): string | null` (Req 6.3) reads `RunState`, so it lives in `run/standoff-visits.ts`.

## 5. Kit: the run

### 5.1 Commands (`run/commands.ts`)

```ts
| { type: 'triggerLesser'; entityId: string; where?: string }     // where: optionalString
| { type: 'standoffAct'; action: string; item?: string }           // 'any' phase, only while open
| { type: 'standoffEndRound' }
```

`STANDOFF_COMMANDS` += `standoffAct`, `standoffEndRound`. The reducer rejects both with "no standoff is open" like `standoffOutcome`. Not in `RNG_COMMANDS` (no standoff roll; FILM's stamp glitch is the recorder's, as for `record` and `tick`).

### 5.2 State (`run/state.ts`, `run/run.ts`, `run/entry.ts`)

```ts
pendingStandoff: OpenStandoff | null;          // D9: entityId, where, source + §4.1
lesser: {
  tonight: Record<string, { outcome: Outcome | null; lied: boolean; vanVisited: boolean }>;
  last: { entityId: string; where: string; outcome: Outcome | null; rounds: number; lines: RoundLine[] } | null;
  wantsKnown: string[];                        // run-long (D7)
}
```

`enterDusk` clears `lesser.tonight` and `lesser.last`. Row 9b maps `lesser.tonight[*].outcome` onto the save's `entities[*].status` (`gone`, `following`, `inside` exist there).

### 5.3 `run/standoff.ts` (open, close, debug) and `run/standoff-play.ts` (rounds)

- `openStandoffIn(state, entityId, where, source, ctx, log): string | null`: refusals (no block; gone or inside tonight); `openStandoff` with `following` and `wantKnown`; removes the entity from `flags.following`; logs (Req 2.6). Used by `triggerLesser` (area.ts), `vanVisit` (van.ts, also sets `vanVisited`) and `chooseOption` (drive.ts).
- `closeStandoff(state, outcome | null, ctx, log)`: charges the round's minutes if not charged; `inside` → `flags.inside`; `following` → `flags.following`; `battery-zero` → `changeMeter('battery', -battery)`; other `onGet` logged "no rule yet"; records `lesser.tonight` and `lesser.last`; clears `pendingStandoff`. `standoffOutcome` calls it (D10).
- `standoffAct`: `wallet(state, ctx)` → `planAction` → refuse with `plan.refused` → pay `plan.cost` and `plan.effect` meters with `changeMeter` (nerve, battery, tape, static; `src` = `standoff#/actions/<i>/cost/<key>`, `.../effect/<key>`, `items#/items/<i>/standoff/<key>`, `riders#/riders/<i>/skill/standoff/<key>`, `game#/meters/static/exposureToStatic`), inventory −1, rider patience −1, `lied` → `lesser.tonight`, `revealWant` → `wantsKnown`; FILM → `recordClip` + `sellLive` (D5); `applyPlan`; Nerve 0 → `closeStandoff('following')` (D11); an ending → `closeStandoff`; `roundDone` → resolve the round.
- `standoffEndRound` and the round resolution: `planIntent` → pay it (nerve, static, patience; `src` = `standoff#/intents/<id>/...`) → `applyPlan` → ending or Nerve 0 → else `advance` passive `stepsForMinutes(roundMinutes)` (`src` `standoff#/roundMinutes`) → `nextRound`. A clock-end during the advance closes the standoff through the existing halt (Req 5.5) and records `lesser.last` with outcome null.

## 6. Game: `games/dead-air/src`

| File | Does |
|---|---|
| `stage/camcorder.ts` | `mountViewFilter(scene, camera, theme, cfg)` extracted (D16; table key per scene); `Camcorder.hideOsd(parts: readonly OsdPart[])` with `OsdPart = 'viewLabel' \| 'battery'` (Req 11). |
| `stage/osd-draw.ts` | `setHidden(parts)`; the battery blink respects it. |
| `stage/sfx.ts` | One-shot SFX: `queueSfx(scene, key)` from `audio.json`, `playSfx(scene, key)` at `settingsDefaults.volume.master × sfx`, waiting for the unlock like the ambience; `loopSfx` for looping keys. Counts per key for the hook. |
| `scenes/area-inspect.ts` | Open/close call `camcorder.hideOsd` (Req 11). |
| `scenes/area-visits.ts` | The knock (D13: `roomEntered` → sfx + caption + armed set), the armed door (prompt `OPEN`, E → `triggerLesser { where }`; porch entry → the same), the van visit (after `walkToVan` → `vanVisitDue` → `vanVisit`), and the hand-over: when `pendingStandoff` appears after a send → emit `standoffOpened`, `scene.launch('standoff', { run, from: 'area' })`, `scene.sleep()`; on `WAKE` → clear the press queue, `showScreen`, sync the carried strip, OSD dirty, emit `standoffEnded`. |
| `scenes/area.ts`, `area-interact.ts`, `area-keys.ts` | Call `area-visits.ts` (a few lines); the door prompt comes from it; key listeners check `sys.isSleeping()` (D15). If `area.ts` passes 300 lines, `refreshOsd` and `placeExitPrompt` move to `area-osd.ts`. |
| `scenes/standoff.ts` | The Standoff scene (`'standoff'`): `init` takes `{ run, from }`; `preload` loads what is missing (D18); `create` builds the picture, the panel, the cards, keys, click zones, the reader; redraws on `run.onChange`; Enter on the outcome → `scene.stop()`, `scene.wake(from)`. |
| `scenes/standoff-picture.ts` | Picture camera (viewport, `mountViewFilter` live), the sheet sprite and `standoffFrame`, brackets, REC, the exposure flag, the round sfx (`playSfx` once per round, `loopSfx` for a loop). |
| `scenes/standoff-panel.ts` | The right panel (Req 8.5) from `intentLines`, `roundLineText`, the meters. |
| `scenes/standoff-cards.ts` | The card row (Req 8.6) from `handOf` + `cardLines`; the item choice; click zones (`setInteractive`, checked in Context7). |
| `data/standoff-data.ts` | Typed `game.json` `standoff`; the `StandoffEnv` from `KitData`; the entity's scene assets. |
| `dev/test-hook.ts` | Version 4: `standoff()` reader (entity, where, round, hold, holdMax, reach, reachLabel, intent, next, cards with key/label/refused/played, item, frame, sfx counts, lines as text, outcome, scene `from`); `camcorder().osdHidden`. |
| `main.ts` | Register `StandoffScene`. |

Kit change for D18: `explore/load-plan.ts` `AreaLoadPlan` gains `standoffSheets` and `sfx` (`standoffScene.sfx` of the area's `lesser` and `vanVisits` horrors, `knock.sfx`); `AreaScreens` loads and unloads them.

## 7. Playtest

`playtest/panels/standoff.ts` registers for the `standoff` slot and replaces `standoff-placeholder.ts` (Req 9.1): `<img>` of `standoffScene.image` with "frame n" from `standoffFrame`, the kv block (entity, where, source, round, Hold n/max, Reach label and steps, want or `wantUnknown`), the intent lines, one `actionButton` per card (`standoffAct`, cost from the preview, the plan's effect lines, disabled with the refusal), an item `<select>`, End round (`standoffEndRound`), the round lines, and "force outcome" buttons (`standoffOutcome`, debug). The meters view gains nothing new (the standoff changes existing meters). The area stub's section title loses "(standoff placeholder)". `playtest.spec.ts` "standoff" case: hitchhiker road event → the panel → play to an ending (D3 makes the sequence fixed) → overlay hidden, `flags` / `lesser` as expected; screenshot `standoff.png`.

## 8. Tests

- Kit: `standoff/open.test.ts` (start steps, following clamp), `standoff/plan.test.ts` (each action and cost key, shy / not shy, reveal then right answer, item right answer, lie and backfire, each rider skill, refusals), `standoff/hand.test.ts` (ITEM and RIDE-ALONG shown or hidden, order), `standoff/round.test.ts` (each intent, ASK answered, STARE with and without FILM, WAIT twice, skip, deck wrap, clamps), `standoff/frame.test.ts`, `standoff/text.test.ts` (the concept 07 lines from fixture words), `standoff/standoff.property.test.ts` (fast-check, Req 7.4), `run/standoff.test.ts` (open from the three sources, `where`, gone/inside refusals, following consumed, outcomes and `onGet`, `standoffOutcome`, dusk reset, `vanVisitDue`), `run/standoff-play.test.ts` (meters with `src`, FILM clip and exposure, round minutes, Nerve 0 in area and van, clock end, replay equal), `explore/load-plan.test.ts` (standoff assets), `data/references.test.ts` (Req 1.4), `data/schemas.test.ts` (closed vocabulary).
- Game data: `test/assets.test.ts` (standoff sheet, image, frame 0 equal, sfx, knock sfx), `test/cross-checks.test.ts`.
- e2e `test/e2e/standoff.spec.ts`: (1) the door: porch → living → kitchen → living → knock (sfx count, caption) → E at the door (`OPEN`) → `scene() === 'standoff'`, round 1 intent ASK, then APPROACH; TALK + LIE → round 2 (frame 1); TALK + FILM → `gone` (clip +1, tape −1 min, clock + 2 × `roundMinutes`); Enter → Area in the living room, same pose; no knock on the next entry. (2) the van: knock → E → BACK OFF → `following`; Tab at the porch edge → van → `standoff` from `van` at one step closer (frame 3); Enter, Enter → APPROACH → `inside`; back to the van card; `flags.inside`. (3) Req 11: the close-up hides LIVE and the battery. Screenshots `standoff-round1.png`, `standoff-round2.png`, `standoff-end.png`, compared by eye with concept 07 through the Playwright MCP. Console clean. `area.spec.ts` meets the real triggers: its first Tab to the van now opens the van visit (parking `near`), so it plays BACK OFF (8) and then checks the van card; where its route re-enters the living room from inside, it expects the knock caption. No switch turns the triggers off.

## 9. Open questions

| # | Question | Default in this draft |
|---|---|---|
| Q1 | FILM's exposure: on the clip (Static when sold), or Static at once like STARE (then the clip pays again at sale)? | On the clip (D5). |
| Q2 | Game minutes per round? | 1 (DRAFT). |
| Q3 | Each card once per round; the round resolves itself after 2 cards, Enter ends early? | Yes (D4). |
| Q4 | Want hidden until the first TALK and then known for the run? Concept 07 shows it in round 2 with no TALK in the log. | Hidden until TALK (D7). |
| Q5 | The knock: on entering the living room from inside the house, each time until the door is opened; door or porch opens it. Any timer instead (horror-feel's "5 min to first lesser horror")? | No timer (D13). |
| Q6 | Van visit: once per night on entering the van when parked near, even before the door standoff? Or only when they're `following`? | Once per night, any time. |
| Q7 | The van visit uses the front-door picture (the only Kids art) and reads "VAN" as the place. Van-window art later? | Same picture. |
| Q8 | Nerve 0 in a standoff = BACK OFF plus the phase's nerve-zero rule? | Yes (D11). |
| Q9 | WAIT intent's Hold +1 capped at the start Hold? | Yes (Req 4.10). |
| Q10 | Cassette bait (`lure`, "it follows the sound"): what does it do? | Refused, "no rule yet". |
| Q11 | The slice buys 1 salt and 1 flare before parking; no ride-along. Add one (Rosa) for the demo? | Items yes, no rider. |
| Q12 | `inside`: flags only; the `van-inside` sprite and the back-seat tapes wait for rows 7/8? | Yes (D21). |
| Q13 | `names-a-call` and `camera-dropped` logged as "no rule yet"; `battery-zero` empties the battery now? | Yes. |
| Q14 | TALK's noise (`noise.talk` 2) in a standoff? | Not applied (noise matters in the maze, row 12). |
| Q15 | GDD §13 says standoff keys 1–7; `standoff.json` has 8 (BACK OFF). | GDD → 1–8 (JSON wins). |
| Q16 | `short` names and the flavour `lines` (Kids: "CAN WE COME IN NOW?", "THEY STAND IN IT") from concept 07 as DRAFT data; the four outcome lines are new DRAFT text. | Yes. |

**Review answers (2026-11-10):** requirements, design, tasks and DRAFT values approved; the defaults for Q1–Q16 stand. Q5: no timer, and the knock must happen in a normal first visit: entering the living room from the kitchen or down the stairs counts (any room but the porch). Q7: the front-door picture for the van visit for now; van-window art comes later as a second `standoffScene` entry. Q11: items yes, no rider. Art: the hall now has a pull-down attic ladder (x 561–574) and a stairs-down banister with a stairwell (x 873–889) in both `bg_farm` and `bg_farm_tape`; screenshots and pixel probes over the hall are re-taken.

## 10. For the next specs

- **Edit bay (7):** standoff clips are ordinary `entity-kept` clips with tape samples; `lesser.last.lines` is the record of what happened.
- **Van HQ (8):** `flags.inside` → `van-inside` and the ride-along's reaction; the rider pick fills RIDE-ALONG; `standoffOpened` / `standoffEnded` for the van screen.
- **Save-load (9b):** saves stay blocked while `pendingStandoff` is set; `lesser.tonight` maps to the save's `entities[*].status`.
- **Area farmhouse (10):** nothing new needed for the Kids; the knock and the van visit are data.
- **Highway (11):** the Drive scene launches `standoff` with `from: 'drive'` when `chooseOption` opens one; the Hitchhiker needs only her data (`short`), `rain_on_glass_loop` (a loop, Req 8.4) and the atlas; `tapeTruth` is new work.

## 11. Out of scope

The Hitchhiker's Drive trigger and tape view, van exterior art and `van-inside`, `rare` van visits, the ride-along pick, saving in a standoff, gamepad, `lure`, `names-a-call`, `camera-dropped`.
