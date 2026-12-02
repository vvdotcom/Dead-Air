# Slice check: design

## D1. The route of the night (what already works)

| Step | Where | How (already built) |
|---|---|---|
| Park | Area scene start | `explore.start`: buy, `pickCall`, `park` (LiveRun setup) |
| House | farmhouse rooms | spec exploration, farmhouse-v2 |
| Power | kitchen `spare-fuse` → cellar `fuse-box` (blown slot) → BREAKER → a room switch | farmhouse-v2 tasks 3–5 |
| Loot | kitchen `kitchen-drawers` (search, G takes all) | inventory-loot |
| Dark Gnome fight | the knock arms `front-door`; E OPEN (or stepping onto the porch) | combat (`area-visits.ts`) |
| Tunnel | cellar hole → `tunnel` | farmhouse-v2 task 7 |
| Hat Man fight | the tunnel's dark `end` | combat B.11 (`area-visits.ts` `darkEnd`) |
| Back to the van | porch exit, Tab | exploration; the van visit (a fled horror follows) is a fight too |
| Dawn sale | **new**: Enter in the van → `endNight` → the Sale scene | this spec |

A fight's filmed turns become an `entity-kept` clip of the horror (`closeFight`), so a night that films a fight has
something the tabloid buys; a REC walk gives an `ordinary` clip the local news buys.

## D2. Files

| File | Change |
|---|---|
| `packages/horror-kit/src/run/sale-view.ts` (+ `.test.ts`) | `saleOffers`, `dawnReport` (Req 5) |
| `packages/horror-kit/src/index.ts` | export them |
| `games/dead-air/data/game.json` | `saleView` (layout, colours, labels, keys; DRAFT), `explore.labels.inVan` names ENTER |
| `games/dead-air/src/scenes/sale.ts` | the Sale scene (sell list, dawn card, ending) |
| `games/dead-air/src/scenes/sale-draw.ts` | the drawing helpers (pooled outlined text, brackets), to keep `sale.ts` under ~300 lines |
| `games/dead-air/src/scenes/area-keys.ts`, `area.ts` | Enter → `endNight` in the van (Req 1.1) |
| `games/dead-air/src/scenes/area-visits.ts` | launch the Sale scene on `sell` / `dawn` / `ended` (Req 1.3) |
| `games/dead-air/src/main.ts` | register `SaleScene` |
| `games/dead-air/src/dev/test-hook.ts`, `test/e2e/helpers.ts` | `sale()` reader and its mirror (Req 4.3) |
| `games/dead-air/test/e2e/night.spec.ts` | the whole night (Req 4.4) |
| `docs/GDD.md` | §3 Sell/Dawn placeholder, §13 keys |

## D3. Kit: `run/sale-view.ts`

```ts
saleOffers(state, data): {
  bars: number; canSell: boolean; reason: string | null;   // barsAt(state.location) + canDo('sellByPhone')
  rows: { clip: Clip; offers: { buyerId; name; ok; cents; staticAdded; text }[] }[];
}
dawnReport(state, data): { night; nights; last: boolean; sold: Sale[]; lost: number; cents: number;
  static: number; rentPaid: boolean | null } | null      // from state.history.at(-1); null before the first dawn
```

`offer()` gets the run's clock and `priceMultiplierTonight`, `live: false`, the same options `sell()` uses, so the
price shown is the price paid (the "odds are honest" rule for money). The call's 5 minutes can push a buyer past its
deadline; `sell()` then refuses during the call and the status line says so.

## D4. The Sale scene

- Launched by `AreaVisits.update()` like the Fight scene: `scene.launch(SALE_SCENE, { run, from })`, `scene.sleep()`.
  It does not wake the Area: the night is over.
- **Tape index** (phase `sell`): a VCR menu on the K screen. Header `TAPE INDEX`, the clock and the date stamp row;
  signal bars top right (`NO SVC` in red when `canSell` is false); one row per clip
  (`CLIP-n  2.5 MIN  ENTITY  DARK GNOME`) and one cell per buyer (`$375  STATIC +20`, or the refusal dimmed). The
  selected row and buyer cell get viewfinder corner brackets (red on the cell). Footer: cash, Static, the status line
  (the last refusal or sale) and the key help.
- **Dawn card** (phase `dawn`): `bg_motel.png` with the report on the TV (`dawn.tvScreen`); a KLSM sale adds the
  6 a.m. lower-third bar at the bottom of the TV; a tabloid sale adds a paper fax sheet (`saleView.fax`) by the phone.
- **Ending** (phase `ended`): the TV shows the ending title and text from `endings.json`.
- Keys from `saleView.keys` (by `KeyboardEvent.code`); clicks hit-test the row and cell rects drawn last frame.
- Redraw only when dirty (a Command, a key, a click). Text is a pool of `OutlinedText` (1-px K outline).
- Textures: the motel background is loaded on demand under `sale-bg_motel` and removed on shutdown.
- Rewind (Req 3.4): `scene.stop(from)`, then `scene.start(from)` (Context7, Phaser scenes skill: both are queued, in
  order); the Area builds a new run from `explore.start`.

## D5. Area changes

- `PRESS_CODES.Enter = 'endNight'`; the van branch in `area.ts` sends `endNight` on it.
- `AreaVisits.update()`: when no overlay is open and the phase is `sell`, `dawn` or `ended`, open the Sale scene once.

## D6. e2e (`night.spec.ts`)

A fight-aware walker: hold the direction until the feet pass x; if the Fight scene opens meanwhile, let go, flee
(back off to FAR, flee; a collapse also ends it), Enter, and walk on. The night: REC a few seconds in the living room
(ordinary clip), kitchen fuse and drawers (G, Esc), the knock, cellar panel (fuse into the blown slot, BREAKER), back up
(switch), OPEN the front door → the Dark Gnome fight (filmed, fled), cellar → tunnel → the end → the Hat Man fight
(fled), back to the porch → Tab into the van (the van visit fight if it follows), Enter → the Sale scene; H, sell the
first clip each buyer takes, D → the dawn card; Enter rewinds to a new night in the Area scene.

## Gaps (left open)

- `game.schema.json` does not describe `saleView` (the root allows extra keys, like `fightView`).
- The fight's `footage` score still does not change a clip's price (combat gap task 21).
- No Dusk scene: night 2 can't start; the dawn card rewinds the slice instead.
