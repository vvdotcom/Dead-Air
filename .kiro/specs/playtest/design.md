# Design: playtest

Implements `requirements.md` (approved). Numbers in this document are quoted from `games/dead-air/data` or from the Decisions table (D1–D32); code reads them from data.

## 1. Overview

```mermaid
flowchart LR
  subgraph data[games/dead-air/data/*.json]
  end
  subgraph kit[packages/horror-kit]
    schemas[schemas/*.schema.json]
    core[src/core: rng, hash, log]
    kd[src/data: types, validate, references]
    meters[src/meters: bounds, meters, clock, time, signal]
    econ[src/economy]
    road[src/road]
    run[src/run: state machine, preview, replay]
  end
  subgraph glue[games/dead-air/src/data]
    manifest[manifest.ts]
    bindings[shop-bindings.ts]
    checks[cross-checks.ts]
    ctx[context.ts]
  end
  subgraph page[games/dead-air/playtest]
    shell[shell/]
    panels[panels/]
    debug[debug/]
  end
  tools[tools/scripts: validate-data, check-kit-boundary, test-related, stub]
  data --> kd
  schemas --> kd
  manifest --> kd
  kd --> ctx --> run
  core --> meters --> econ --> run
  road --> run
  run --> shell --> panels
  shell --> debug
  manifest --> tools
  kd --> tools
```

The kit holds every rule and is pure: `reduce(state, command, context)` returns the next state and the log entries. The page holds no rules. It renders state, builds Commands from clicks, and shows Previews. Game glue maps DEAD AIR files to kit roles and binds shop keys to items.

## 2. Versions (checked 2026-11-09)

Source: `npm view <pkg> version` and `npm view <pkg> engines`. APIs were checked against the official docs listed. Node on this machine: v26.2.0. pnpm is not installed yet (task 1).

| Package | Pinned | Engines | Checked in the docs |
|---|---|---|---|
| pnpm | 12.18.0 | node >=18 | pnpm.io "What's different in pnpm 12" (same commands and settings as 11, `--resolution-only` gone); pnpm.io/settings (`saveExact`, `allowBuilds`, `strictDepBuilds`) |
| typescript | 7.0.2 | node >=16.20 | TS 7.0 release notes: native `tsc`; `strict`, `module: esnext`, `types: []` and `noUncheckedSideEffectImports` are defaults; `baseUrl`, `moduleResolution: node` removed; no stable compiler API (we only use the CLI) |
| vite | 8.3.7 | ^20.19 \|\| >=22.12 | vite.dev features (`import.meta.glob` with `eager` and `import: 'default'`, literal patterns only, relative paths); server options (`server.fs.allow` defaults to the workspace root found by `pnpm-workspace.yaml`; `strictPort`) |
| vitest | 5.1.0 | ^22.12 \|\| ^24 \|\| >=26 | vitest.dev migration to 5.0 (needs Vite >= 6.4 as a peer; config files are not searched in parent folders; `clearMocks` on by default; `test.projects` inline projects inherit the root config) |
| fast-check | 4.10.2 | node >=12.17 | ESM package; `fc.assert`, `fc.property`, `fc.integer`, `fc.constantFrom`, `fc.oneof`, `fc.record`, `fc.array` |
| ajv-formats | 3.0.1 | — | default export is the plugin function; peer `ajv ^8` |
| ajv | 8.20.0 | — | ajv.js.org JSON Schema page: draft 2020-12 needs the `Ajv2020` class from `ajv/dist/2020` and can't be mixed with older drafts. Tarball: `dist/2020.d.ts` has `export default Ajv2020`; the package is CommonJS with `module.exports = Ajv2020` |
| @playwright/test | 1.65.0 | node >=20 | playwright.dev "Web server" (`webServer.command/url/reuseExistingServer/cwd/timeout`, `use.baseURL`) |
| @types/node | 22.20.5 | — | matches the lowest supported Node line (22) |

**Install notes (task 1).** `pnpm install` with pnpm 12.18.0 needed no build-script approvals, so `allowBuilds` is not set. Vite 8 pulls in its native `rolldown` binding as an optional dependency. The scripts `test:related`, `test:ui`, `validate:data` and `check:kit-boundary` are added to `package.json` in the tasks that implement them, not as stubs.

**`ajv-formats` 3.0.1 (task 4).** The design first said it was not needed, but the existing `save-envelope.schema.json` uses `format: "date-time"`, and Ajv strict mode refuses unknown formats. It is now a kit dependency (`peerDependencies: ajv ^8`), loaded with `addFormats(ajv)` from its default import, which works in Node ESM and in Vite. `tsx` is not needed: Node 22.18+ runs `.ts` files directly (type stripping), which is why `engines.node` is `^22.18.0 || ^24.0.0 || >=26.0.0`.

**Ajv import.** Use `import Ajv2020 from 'ajv/dist/2020.js'` everywhere. In Node, the default import of a CommonJS module is `module.exports`, which is the class. Vite's interop returns `exports.default`, which is the same class. TypeScript with `moduleResolution: bundler` types it from `export default Ajv2020`. Task 1 adds a smoke test that constructs it under Vitest and under `node` (the scripts).

## 3. Repository layout (new and changed files)

```
package.json                    root: private, type module, packageManager pnpm@12.18.0, engines, scripts, devDependencies
pnpm-workspace.yaml             packages: packages/horror-kit, games/dead-air; saveExact: true
tsconfig.base.json              shared compiler options
vitest.config.ts                one root config, node environment
.gitignore                      + games/dead-air/playtest/screenshots/* except README.md, + .vitest/
tools/scripts/
  tsconfig.json
  validate-data.ts  check-kit-boundary.ts  test-related.ts  stub.ts
  lib/load-game-data.ts  lib/words.ts  lib/read-stdin.ts
  check-kit-boundary.test.ts  words.test.ts
  __fixtures__/kit-boundary/*.ts.txt      (fixture files, .txt so tsc and the checker itself ignore them)
packages/horror-kit/
  package.json  tsconfig.json  tsconfig.test.json
  schemas/  economy endings events items riders scanner upgrades .schema.json (new); game area entity standoff (tightened)
  src/index.ts
  src/core/      rng.ts hash.ts log.ts                       (+ .test.ts each, no-ambient-randomness.test.ts)
  src/data/      types.ts validate.ts references.ts          (+ tests, schemas.test.ts)
  src/meters/    bounds.ts meters.ts clock.ts time.ts signal.ts
  src/economy/   clips.ts offers.ts sales.ts shop.ts upgrades.ts
  src/road/      requirements.ts deck.ts roll.ts effects.ts
  src/run/       state.ts commands.ts phases.ts reducer.ts entry.ts
                 dusk.ts drive.ts area.ts van.ts confrontation.ts dawn.ts debug.ts
                 endings.ts riders.ts preview.ts replay.ts run.ts
  src/__fixtures__/kit-data.ts            generic fixture game (no DEAD AIR names)
games/dead-air/
  package.json  tsconfig.json  vite.config.ts  kit-boundary.json
  src/data/      manifest.ts shop-bindings.ts cross-checks.ts context.ts
  test/          data.test.ts scripted-run.test.ts
  test/properties/  arbitraries.ts harness.ts meters-in-range.test.ts costs-once.test.ts
                    odds.test.ts price.test.ts determinism.test.ts
  playtest/
    index.html  main.ts  styles.css  palette-literals.test.ts
    shell/       load-data.ts shell.ts registry.ts registry.test.ts dom.ts cost-label.ts
                 tick-loop.ts export.ts dev-api.ts data-error.ts
    panels/      index.ts dusk.ts drive.ts park.ts area-stub.ts standoff-placeholder.ts
                 confrontation-placeholder.ts van.ts sell.ts clips.ts dawn.ts ended.ts
    debug/       debug-panel.ts meters-view.ts log-view.ts
    e2e/         playtest.spec.ts helpers.ts
    playwright.config.ts  tsconfig.e2e.json
    screenshots/README.md
.kiro/steering/playtest.md      new
.kiro/steering/structure.md     + core/, data/ validation, economy/, road/, run/, tools/scripts/, games/dead-air/playtest/
```

No file over about 300 lines (structure.md). Relative imports carry the `.ts` extension, so Node can run the scripts and Vite and Vitest accept the same paths. `allowImportingTsExtensions` and `noEmit` are on, and `erasableSyntaxOnly` forbids enums, namespaces and parameter properties, which Node's type stripping can't run.

## 4. Workspace and scripts

### 4.1 Config

- `tsconfig.base.json`: `strict`, `target: es2023`, `module: esnext`, `moduleResolution: bundler`, `verbatimModuleSyntax`, `erasableSyntaxOnly`, `allowImportingTsExtensions`, `noEmit`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `resolveJsonModule`, `isolatedModules`, `skipLibCheck: false`.
- Kit `tsconfig.json`: `lib: ["es2023"]`, `types: []`, includes `src`, excludes `**/*.test.ts` and `src/__fixtures__`. Without DOM, `document` is an error (Req 1.3). `tsconfig.test.json` extends it, adds the tests and `types: ["node"]`.
- Game `tsconfig.json`: `lib: ["es2023", "dom", "dom.iterable"]`, `types: ["vite/client"]`, includes `src`, `playtest` (minus `e2e`, `playwright.config.ts`), `test` with `types` + `node` for `test/`. `playtest/tsconfig.e2e.json`: `types: ["node"]`, includes `e2e` and the Playwright config.
- `tools/scripts/tsconfig.json`: `types: ["node"]`.
- `games/dead-air/vite.config.ts`: `root` = this folder (`fileURLToPath(new URL('.', import.meta.url))`), `base: './'`, `server: { port: 5173, strictPort: true }`. `server.fs.allow` is left at its default (workspace root), which lets the page import `packages/horror-kit/schemas`.
- `vitest.config.ts` (root): `test.environment: 'node'`, `include: ['packages/*/src/**/*.test.ts', 'games/*/src/**/*.test.ts', 'games/*/test/**/*.test.ts', 'games/*/playtest/**/*.test.ts', 'tools/scripts/**/*.test.ts']`, `exclude: ['**/node_modules/**', '**/e2e/**']`.
- `pnpm-workspace.yaml`: `packages`, `saveExact: true`. If `pnpm install` reports blocked build scripts, approve only the ones a package needs in `allowBuilds` and list them here.
- Packages: `horror-kit` (`exports: { ".": "./src/index.ts", "./schemas/*": "./schemas/*" }`, dependency `ajv`). `dead-air` (dependency `horror-kit: workspace:*`). Root devDependencies: `typescript`, `@types/node`, `vite`, `vitest`, `fast-check`, `@playwright/test`.

### 4.2 Root scripts

| Script | Command | Notes |
|---|---|---|
| `dev` | `vite --config games/dead-air/vite.config.ts` | page at `/playtest/` |
| `test` | `vitest --run` | |
| `test:related` | `node tools/scripts/test-related.ts` | files from argv, else `.ts` paths found in the stdin JSON (any string value that ends in `.ts` and exists), else exits 0 with `test:related: no file given`. Runs `vitest related --run <files>` |
| `test:ui` | `playwright test --config games/dead-air/playtest/playwright.config.ts` | |
| `typecheck` | `tsc -p packages/horror-kit && tsc -p packages/horror-kit/tsconfig.test.json && tsc -p games/dead-air && tsc -p games/dead-air/playtest/tsconfig.e2e.json && tsc -p tools/scripts` | |
| `validate:data` | `node tools/scripts/validate-data.ts` | |
| `check:kit-boundary` | `node tools/scripts/check-kit-boundary.ts` | |
| stubs | `node tools/scripts/stub.ts <name> <row>` | owners below |

Stub owners (Req 1.10): `check:palette` 0, `check:dither` 0, `build:web` 0, `test:desktop` 0c, `build:desktop` 0c, `dist:win` 0c, `build:mcp` 0b, `test:save` 9b, `test:perf` 15b, `dist:mac` 18, `dist:linux` 18.

### 4.3 `validate:data`

`lib/load-game-data.ts` lists `games/*/data/*.json` with `fs.readdirSync`, parses each, and reads every `packages/horror-kit/schemas/*.schema.json`. It imports `games/<game>/src/data/manifest.ts` (and `shop-bindings.ts`) if they exist. A game with data but no manifest is an error. It runs the kit validator (§5.3), the kit reference checks and the game cross-checks, then prints `file  /pointer  message` per error. Exit 1 on any error.

### 4.4 `check:kit-boundary`

1. Build the forbidden list per game (Req 1.13): ids and names from entities, areas, riders and buyers; `background` file stems from areas (walk the `background` object, take each string, drop the extension); `game.json` `title`; `kit-boundary.json` `forbid`. Remove the words in `allow`. A leading "The " is dropped from names.
2. `lib/words.ts` turns any text into lowercase words. It splits on every non-alphanumeric character, then at camel and Pascal boundaries (`hatMan` → `hat man`, `KLSMNews` → `klsm news`) and at letter/digit boundaries. A forbidden phrase is turned into words the same way. A line matches when the phrase's words appear in a row.
3. Scan `packages/horror-kit/src/**/*.ts`, `packages/horror-kit/schemas/*.json` and `tools/horror-kit-mcp/src/**/*.ts` (if present), line by line. Flag lines with `from '...games/...'`, `import('...games/...')` or `require('...games/...')`, and lines that match a forbidden phrase. Print `file:line  <phrase>  <line text>`.

`games/dead-air/kit-boundary.json`: `{ "forbid": ["vance", "reyes", "las sombras", "vic salazar", "salazar", "ybarra", "okafor", "pike"], "allow": [] }`. These are names in the GDD and the event text that are not data ids. "pike" is June's surname; if it collides with a generic kit word later, move it to `allow`.

## 5. Data

### 5.1 Roles and the manifest

`games/dead-air/src/data/manifest.ts` (imports only types):

| File | Role (schema) |
|---|---|
| `areas.json` | `area` |
| `economy.json` | `economy` |
| `endings.json` | `endings` |
| `entities.json` | `entity` |
| `events.json` | `events` |
| `game.json` | `game` |
| `items.json` | `items` |
| `puzzles.json` | `puzzle` |
| `riders.json` | `riders` |
| `scanner.json` | `scanner` |
| `standoff.json` | `standoff` |
| `upgrades.json` | `upgrades` |

The kit's `KitData` is keyed by role. A file with no manifest entry, a role with no file, or two files for one role is an error. Log `src` paths use the role (`economy#/shop/cassette`); the page turns roles back into file names through the manifest.

### 5.2 Loading

- **Page** (`playtest/shell/load-data.ts`): `import.meta.glob('../../data/*.json', { eager: true, import: 'default' })` and `import.meta.glob('../../../../packages/horror-kit/schemas/*.schema.json', { eager: true, import: 'default' })`. Keys become file names. In dev, `?break=<file>` replaces that file's content with `{ "broken": true }` before validation (Req 15.2).
- **Node** (scripts and tests in `games/dead-air/test`): `tools/scripts/lib/load-game-data.ts`.

### 5.3 Validation (kit `data/validate.ts`)

`createValidator(schemas)` builds one `Ajv2020` with `{ strict: true, strictRequired: false, allowUnionTypes: true, allErrors: true }` and adds every schema by its `$id`. `validateDataSet(files, manifest, validator)` returns `{ data?: KitData, errors: DataError[] }`, where `DataError = { file, pointer, message }` (`pointer` is Ajv's `instancePath` or `/`). `strictRequired` is off because the stub schemas `puzzle`, `theme` and `save-envelope` list `required` keys they don't describe. Every other strict check stays on, so a schema mistake throws at compile time in the unit test, not as a console warning on the page. If one of those three schemas still fails strict compile, the data task fixes that schema.

`data/references.ts` (kit, generic): area `main`/`lesser` exist in entities; every `standoff:<id>@<where>` names an entity with a `standoff` block; every `rider:`/`item:` requirement and every `riderReaction` key exists; every `omen` names an entity; at most one buyer has `liveFeed`; exactly one ending has `fallback`. `games/dead-air/src/data/cross-checks.ts` (glue): every shop binding names an item or the gas meter, and an item's `price` equals its `economy.shop` price.

### 5.4 Schemas

All draft 2020-12, `$id` `https://example.invalid/horror-kit/<name>.schema.json`. Ids use `^[a-z0-9-]+$`, times `^([01][0-9]|2[0-3]):[0-5][0-9]$`. Art and audio keys the kit doesn't read stay allowed through `additionalProperties`. Below, `n` = number, `i` = integer, `≥0` = `minimum: 0`.

- **game** (tightened): requires `title, resolution, theme, nights(i≥1), clock, start, rent, signal, meters, noise, van, confrontation`. `clock {start, end, priceDropFrom: time; gameSecondsPerRealSecond n>0; priceDropPerHour n 0..1}`. `start {cash n≥0, gasGallons n≥0, batteryPacks i≥0, cassettes i≥0, cassetteMinutes n>0, nerve, static, conscience n}`. `rent {amount n≥0, dueAtDawnOfNight i≥1}`. `signal {bars {highway, vanWithRoofAntenna, vanWithout, areaDefault: i≥0} (no other keys), neededFor {<action>: i≥0}, noServiceSound, highwayDetour {minutes n≥0, miles n≥0}, spotWalkSeconds i≥0}`. `meters`: `nerve {min, max, scope, atMin}`; `battery {min, max, scope, drainPerSecond {recording, light, shot n≥0}, atMin}`; `tape {scope, atMin}`; `gas {scope, drivePerMile, idlePer10Min n≥0, atMin}`; `static {min, max, scope, atMax ^ending:[a-z0-9-]+$, thresholds [{at n, effect}], exposurePerEntityMinute n≥0, exposureToStatic n≥0}`; `conscience {min, max, scope}`. `scope` ∈ `night, pack, cassette, run`. `noise {walk, run, recordPerSecond, talk, decayPerSecond, max: n≥0}`. `van {idleChargePer10Min n≥0, tankGallons n>0, …}`. `confrontation {escape {static n}, banishDefault {static n}}`. `$schema` and the other top-level sections (`save`, `platforms`, `performance`, `dawn`, `music`, `dateStamp`, …) stay allowed.
- **area** (tightened): each entry that has `call` also requires `call {code, text}`, `main`, `parking` (array of `{id, walkSeconds i≥0, vanVisits string|null, spotlight string|null}`), `drive {minutes n≥0, miles n≥0}`, `signal` (array of `{where, bars i≥0, walkSeconds? i≥0}`). An entry without `call` may have `eventsPerDrive i≥0`.
- **entity** (tightened): `shot.banish` gains `static? n`, `conscience? n`, `clip: string|null`; `standoff.want.onGet` is a string.
- **standoff** (tightened): `actionsPerRound i≥1, actions[], intents{}, outcomes { gone, following, inside, got-want: string }`, and no other top-level keys. `exposureToStatic` is gone, so the old copy fails validation (D7, one source).
- **economy** (new): `buyers[] {id, name, reach, buys[] ⊂ {ordinary, entity-trimmed, entity-kept, main, banish}, pricePerMinute {ordinary?, entityTrimmed?, entityKept?: n≥0} (no other keys), flat {main?, banish?: n≥0} (no other keys), staticMultiplier n≥0, deadline time, priceDrops?, strengthensEntity?, liveFeed?: boolean, note?}`. An `if`/`then` per category requires the matching price when a buyer `buys` it. Also `sellRequires` string, `staticOnSell {entityKeptPerMinute, mainFilmIt: n}`, `staticOnBurn {entityClipPerMinute n}`, `shop {<key>: n≥0}`, `actionMinutes {trim, burn, sell: n≥0}`.
- **endings** (new): `endings[] {id, when {rentPaid?, riderStayedAllNights?: boolean; staticAtLeast?, staticBelow?: n; banishesAtLeast?: i} (no other keys), title, text, card?, best?, modifier?, fallback?}`. `title` is required unless `modifier`. `contains {fallback: const true}` with `minContains: 1, maxContains: 1`.
- **events** (new): `roadEvents[] {id, title, text, omen?, options[≥1] {label, odds i 0..100, requires? ^(rider:[a-z0-9-]+|item:[a-z0-9-]+|signal>=[0-9]+)$, success: outcome, fail?: outcome, riderReaction? {<rider>: "leaves"}}}`. `outcome` = one of: an effects object `{nerve, gas, static, conscience, cash, exposure, timeMinutes: n; footageMinutes, tapeConfiscated: i≥0; priceMultiplierTonight n≥0; note string}` (no other keys), or a string `^(standoff:[a-z0-9-]+@[a-z0-9-]+|stranded)$`.
- **items** (new): `items[] {id, name, slots [i≥1, i≥1], icon, price? n≥0, use? (object | string), standoff? object, fixed? boolean, image?}`, `grid {columns, rows, cell: i≥1, origin [n, n], background}`.
- **riders** (new): `perNight i≥0, patience i≥0, riders[] {id, name, role, skill object, leavesIf, line, portrait object}`.
- **scanner** (new): `codes {<code>: string}`, `ambientCalls string[]`, `staticCalls {^[0-9]+$: string}`.
- **upgrades** (new): `perDusk i≥0, upgrades[] {id, name, slot ∈ {back, roof, dash}, size? [i, i], price n≥0, effect {signalAtVan? i≥0, disablesTrimAndBurn?, sellLiveFullPrice?: boolean, batteryDrainMultiplier? n≥0, carryPacks?, carryCassettes?: i≥0; other keys boolean|number|string}}`. Game-specific effect keys pass without being named.

### 5.5 Data changes (task 6)

| File | Change |
|---|---|
| `game.json` | `signal.highwayDetour: { "minutes": 20, "miles": 10 }`, `signal.spotWalkSeconds: 20`, `meters.static.exposurePerEntityMinute: 1`, `meters.static.exposureToStatic: 2`, `van.tankGallons: 15`, `confrontation: { "escape": { "static": 5 }, "banishDefault": { "static": -20 } }` |
| `areas.json` | `vance-farmhouse.drive: { "minutes": 10, "miles": 8 }`, `reyes-maze.drive: { "minutes": 10, "miles": 8 }`, `pine-hollow.drive: { "minutes": 15, "miles": 12 }` |
| `economy.json` | KLSM `"priceDrops": true, "liveFeed": true`; Eye `"strengthensEntity": true` instead of `extra`; top level `"actionMinutes": { "trim": 5, "burn": 5, "sell": 5 }` |
| `endings.json` | append the D12 `evicted` entry (no `card` yet; `dawn-and-endings` draws it) |
| `standoff.json` | remove `exposureToStatic` |
| `docs/GDD.md` | §3 Drive and Sell (drive times, KLSM closes at 6:00, Eye at 9:00, the price-drop formula, sale, trim and burn 5 min each, highway detour 20 min / 10 mi), §3 Confrontation (Film it Static at sale), §4 (tank 15 gal, exposure from entity footage), §12 (EVICTED fallback, marked draft) |

## 6. Kit core

- **`core/rng.ts`**: mulberry32 over a 32-bit state. `RngAlgorithm = { seed(seed: number): number; next(state: number): { value: number; state: number } }` (uint32). `intBelow(alg, state, n)` uses rejection sampling, so `[0, n)` is exactly uniform. `mulberry32` is the default algorithm. The page creates the seed (`?seed=` or `crypto.getRandomValues`); the kit never does.
- **`core/hash.ts`**: `canonicalJson(value)` (sorted keys) and `fnv1a32(text)` as 8 hex characters. `dataHash(files)` hashes the files in file-name order.
- **`core/log.ts`**: `LogEntry = { seq, night, clock: string | null, phase, kind, text, numbers: Record<string, number | string | boolean | null>, src: string[] }`. `Emit = (e: Omit<LogEntry, 'seq'>) => void`. A meter entry's numbers are `{ meter, requested, applied, before, after, clampedBy? }`; a time entry's are `{ fromClock, toClock, gameSeconds, steps, stepsPlanned, stoppedBy? }`.

## 7. Kit meters (`meters/`)

### 7.1 Bounds and changes

`bounds.ts` → `meterBounds(data): Record<MeterId, { min: number; max: number | null }>` per Req 4.1 (`max: null` for cash). `MeterId = 'nerve' | 'battery' | 'tape' | 'gas' | 'static' | 'conscience' | 'cash' | 'noise'`.

`meters.ts` → `changeMeter(state, meter, requested, src, reason, ctx, emit): number` applies a change, clamps it, writes one `meter` entry with the applied amount, and returns it. Battery and tape act on the camera pack and cassette; with none, the applied amount is 0 and the entry says why. Cash is in cents. After the change:
- static: log every threshold `at` with `before < at ≤ after` as a `threshold` entry. If `after` equals the max, set `state.halt = 'static-max'`.
- nerve, battery, tape, gas: if `after` equals min and `before` was above it, log a `threshold` entry with `atMin`, and for gas set `state.halt = 'stranded'`.
- `requested` of 0 writes no entry.

Values are rounded to 1e-9 after each change so the logs stay readable. The rounding is deterministic.

### 7.2 Clock

`clock.ts`: `secondsSinceStart(game, 'HH:MM')` wraps at midnight (23:00 → 0, 04:00 → 18000, 06:00 → 25200, 09:00 → 36000). `formatClock(game, sec)` gives `HH:MM`. `latestDeadline(data)` is the maximum over buyers. `priceMultiplier(buyer, sec, game)` follows Req 4.13.

### 7.3 Time advance

`time.ts` → `advance(state, spec, ctx, emit): { stepsDone; stoppedBy: null | 'clock-end' | 'deadline' | 'battery' | 'tape' | 'gas' }`.

```
spec = { steps, activity: 'passive' | 'walk' | 'record' | 'idle', totals?: { tape?, battery?, gas? }, src }
for k in 1..steps:
  if stop condition (see below) -> stop before this step
  clock += gameSecondsPerRealSecond
  record: battery -= drainPerSecond.recording; noise += recordPerSecond
  walk:   noise += noise.walk
  totals: meter += total*k/steps - total*(k-1)/steps     (exact spread, Req 4.8)
  noise -= decayPerSecond, floor 0
stop conditions: phase != Sell and clock == clock.end; phase == Sell and clock == latest deadline;
                 record and (battery == 0 or tape == 0); idle and gas == 0
```

Per-step changes are summed and written as one `meter` entry per meter, plus one `time` entry, at the end. `threshold` entries are written at the step where they happen. The reducer, not `advance`, decides what a stop means (the phase change).

### 7.4 Signal

`signal.ts` → `barsAt(location, state, data)` per Req 5.1–5.2. `canDo(action, bars, game)` uses `signal.neededFor`. Location kinds: `motel`, `road` (highway bars), `area`, `spot`, `van`, `highway`.

## 8. Kit economy (`economy/`)

- **`clips.ts`**: `Clip = { id, category, minutes, entityId: string | null, exposure, cassetteId: string | null, areaId, night }`. `categoryKey('entity-kept') = 'entityKept'` (kebab to camel, generic). `addClip`, `trim` (Req 6.9), `burn`.
- **`offers.ts`**: `offer(clip, buyer, { clockSec, priceMultiplierTonight, live }, data): { ok: true, cents, staticAdded, inputs } | { ok: false, reason: 'category' | 'deadline' | 'no-price' }`. `cents = round(dollars) × 100`. `live` (mast) forces both multipliers to 1 and skips the deadline (Req 6.11). `inputs` lists every factor and its `src`, for the log and the UI.
- **`sales.ts`**: `sell(state, clipId, buyerId, ctx, emit)`. It checks deadline and signal, advances `actionMinutes.sell`, re-checks the offer at the new clock time, then applies cash, Static and the `strengthensEntity` flag, and records a sale `{ night, buyerId, clip, cents, staticAdded }`. Re-checking after the time cost is what makes a sale at 05:58 pay the price shown at 06:03, or fail on the deadline. The Preview shows the price at the new time.
- **`shop.ts`**: `purchase(state, key, qty, ctx, emit)` through `ShopBindings = Record<string, { meter: 'gas' } | { item: string; becomes?: 'pack' | 'cassette' }>`, injected by the game. `becomes` (added in task 14) tells the kit which item is a battery pack or a blank cassette without the kit naming item ids. `battery-pack` adds a pack at `items[battery-pack].use.battery`; `cassette` adds a cassette of `start.cassetteMinutes`; any other item adds to the inventory. Refusals follow Req 6.13.
- **`upgrades.ts`**: `buyUpgrade`, `hasEffect(state, data, key)`, `effectValue`.

## 9. Kit road (`road/`)

- **`requirements.ts`**: `parseRequirement('rider:del')` gives `{ kind: 'rider', id }`, `{ kind: 'item', id }` or `{ kind: 'signal', min }`. `requirementMet(req, state, data)` returns `{ met, reason }`.
- **`deck.ts`**: `eligibleEvents(state, data)` and `drawEvents(alg, rngState, eligibleIds, n)`, a partial Fisher–Yates over the ids in data order with `intBelow`, returning `{ ids, rngState }`.
- **`roll.ts`**: `describeOption(event, index, state, data)` returns `{ label, odds, requirement }`; the UI shows this and the log copies its `odds` as `oddsShown`. `roll(alg, rngState, odds)` returns `{ r, success: r < odds, rngState }`.
- **`effects.ts`**: `applyOutcome(outcome, state, ctx, emit)` per Req 7.5–7.8, in the effect order of the data object. A string outcome returns `{ open: 'standoff', entityId, where }` or `{ stranded: true }`.

## 10. Kit run (`run/`)

### 10.1 State

```ts
type Phase = 'dusk' | 'drive' | 'park' | 'area' | 'van' | 'confrontation' | 'sell' | 'dawn' | 'ended'
interface RunState {
  format: 1; seed: number; rngState: number; night: number; phase: Phase
  clockSec: number | null                       // null in Dusk
  meters: { nerve: number; gas: number; static: number; conscience: number; cashCents: number; noise: number }
  packs: number[]; activePack: number | null    // battery per pack
  cassettes: { id: string; minutesLeft: number }[]; activeCassette: string | null
  inventory: Record<string, number>
  upgrades: string[]; upgradesBoughtTonight: number
  rider: { id: string; patience: number } | null; riderHistory: (string | null)[]; ridersLeft: string[]
  areas: Record<string, 'open' | 'done' | 'lost'>
  call: string | null; parking: string | null; location: { kind: LocationKind; spot?: string }
  chainComplete: boolean
  drive: { eventIds: string[]; resolved: Record<string, { index: number; success: boolean }>; driveMinutesCut: number } | null
  pendingStandoff: { entityId: string; where: string; source: 'road' | 'area' | 'van' } | null
  flags: { omen: string | null; stronger: string[]; following: string[]; inside: string[] }
  priceMultiplierTonight: number
  clips: Clip[]; nextClipNo: number; nextCassetteNo: number
  tonight: { sold: Sale[]; lost: Clip[] }; history: { night: number; sold: Sale[]; lost: Clip[]; rentPaid: boolean | null }[]
  banishes: number; rentPaid: boolean | null
  ending: { id: string; modifier: string | null } | null
  halt: null | 'static-max' | 'stranded'        // set by meters, consumed by the reducer
}
interface Run { seed: number; state: RunState; log: LogEntry[]; inputs: Command[]; snapshots: Snapshot[] }
interface RunContext { data: KitData; shop: ShopBindings; rng: RngAlgorithm }
```

`newRun(seed, ctx)` builds the night-1 Dusk state from `start` (packs `[100]` per `batteryPacks`, cassettes from `cassettes` × `cassetteMinutes`, every area with a `call` open), runs the Dusk entry, and takes the first snapshot.

### 10.2 Commands

| Command | Allowed when | Effect (requirement) |
|---|---|---|
| `buy {key, qty}` | Dusk | shop (6.12–6.13) |
| `buyUpgrade {id}` | Dusk | 6.14 |
| `pickRider {id \| null}` | Dusk, rider not left | 8.5 |
| `pickCall {areaId}` | Dusk, area open with a `call` | clock start, draw events, → Drive (8.6) |
| `skipNight` | Dusk, no open call | → Dawn |
| `chooseOption {eventId, index}` | Drive, event drawn and open, requirement met | roll, outcome (7.3–7.10) |
| `arrive` | Drive, all events resolved, no standoff open | drive time and gas, → Park (8.6) |
| `park {spotId}` | Park | walk, → Area (8.7) |
| `explore {minutes}` | Area | 9.6 |
| `record {minutes, category, entityId?}` | Area | 9.7; mast sells live (6.11) |
| `walkToSpot {where}` / `walkFromSpot` | Area | 5.5 |
| `walkToVan` | Area | walk, → Van |
| `walkToArea` | Van, area open | walk, → Area |
| `triggerLesser {entityId}` | Area, entity in the area's `lesser` | standoff (9.4) |
| `setChainComplete {value}` | Area | flag |
| `confront` | Area, chain complete | → Confrontation |
| `resolveConfrontation {choice}` | Confrontation | 9.11–9.14 |
| `useItem {itemId}` | Area, Van, Sell, item carried, item has `use.nerve` | nerve, inventory -1 |
| `idle {minutes}` | Van | 9.8 |
| `swapBattery` / `swapCassette` | Van, another pack or cassette | the fullest other one goes into the camera (ties: data order) |
| `vanVisit` | Van, parking `vanVisits` names an entity | standoff (9.4) |
| `trim {clipId}` / `burn {clipId}` | Van, Sell | 6.9–6.10 |
| `sell {clipId, buyerId}` | Van, Sell | 6.7–6.8 |
| `driveToHighway` | Van, Sell, not at the highway | 9.9 |
| `endNight` | Van | → Sell |
| `goToDawn` | Sell | → Dawn |
| `nextNight` | Dawn | night + 1 → Dusk, or → Ended |
| `standoffOutcome {outcome}` | standoff open | 9.4 |
| `tick {steps}` | Area, Van, no standoff | passive time (10.4) |
| `note {text}` | always | `info` entry |
| `debugJump {phase}` | always | 10.5 |
| `debugGrantItem {itemId, qty}` | always | battery packs and cassettes as when bought; free |
| `debugRiderLeaves {riderId}` | rider riding | rider leaves (D14) |

While a standoff is open, only `standoffOutcome`, `note` and the `debug*` Commands are allowed (9.4). Every accepted Command first logs an `input` entry with its payload.

### 10.3 Reducer

`reducer.ts` → `reduce(state, cmd, ctx): { state, entries, accepted }`. It clones the state (`structuredClone`) and dispatches to the phase handler (`dusk.ts`, `drive.ts`, …). After each handler it applies the halts:

1. `halt === 'static-max'`: phase `ended`, ending from `meters.static.atMax` plus the modifier check, log the state.
2. `halt === 'stranded'`: → Dawn (8.10).
3. A stop on `clock-end` outside Sell: location van, → Sell (8.9). A stop on `deadline` in Sell: → Dawn.

A rejected Command returns the original state and one `error` entry. `run.ts` → `dispatch(run, cmd, ctx)` appends the input and the entries (giving `seq`), and takes a snapshot when the phase changed. `phases.ts` holds the transition table of Req 8.1 as data. `enterPhase(state, to)` asserts the transition (or `debug`) and runs the entry effects:

| Phase | Entry effects |
|---|---|
| Dusk | night reset (nerve, noise, tonight flags `omen`/`inside`, price multiplier 1, upgrade allowance, rider null, chain complete off, call/parking/drive/clock cleared), `info` "autosave point dusk-start" with the snapshot seq, location motel |
| Drive | location road; clock start if unset; draw events if none drawn |
| Area | location area |
| Van | location van |
| Sell | location van unless at the highway |
| Dawn | unsold clips → `tonight.lost`; rent check on `rent.dueAtDawnOfNight`; `tonight` → `history` |
| Ended | ending evaluation if none |

`debugJump` uses the same `enterPhase` with the `debug` flag, after filling call, parking and location per D23 (and chain complete for Confrontation).

### 10.4 Riders and endings

`riders.ts`: on `pickCall`, `riderHistory[night-1] = rider?.id ?? null`. `riderStayedAllNights` is true when `riderHistory` has `nights` entries, all equal and non-null, and that rider is not in `ridersLeft`. `endings.ts` follows Req 8.13–8.14.

### 10.5 Preview

`preview.ts` → `preview(state, cmd, ctx)` runs `reduce` on the state and returns `{ accepted, reason?, delta: Record<MeterId | 'clock', number>, entries }`, where the delta is summed from the `meter` and `time` entries. Commands that use the RNG (`pickCall`, `chooseOption`) are not previewed. Their buttons show the data instead (start time; each outcome's effects and odds), so a Preview never shows a roll before it happens. Req 9.18 and property 12.2 cover the other Commands.

### 10.6 Replay and export

`replay.ts`: `exportRun(run, files)` returns `{ format: 1, seed, dataHash, inputs, snapshots, log }`. `replay(ctx, seed, inputs)` returns `{ state, log, snapshots }` by running `newRun` and then `dispatch` for each input. `replayFile(ctx, file, currentHash)` adds `warnings: ['data-changed']` when the hashes differ.

## 11. The page

### 11.1 Shell

- `main.ts`: import the palette CSS and `styles.css`, load and validate the data (§5.2–5.3). On errors, render `data-error.ts` with the errors grouped by file, plus the debug panel with no run. Otherwise build the `RunContext` (`src/data/context.ts`), create the run from the seed, register the default panels, and render.
- `shell.ts`: layout `header | phase region | debug panel` on a CSS grid (`grid-template-columns: 1fr 26rem; height: 100vh; overflow: hidden`). `dispatch(cmd)` calls kit `dispatch`, replaces the run, and calls `render()`. `render()` mounts the slot panel for `state.phase` (or the `standoff` panel over it when `pendingStandoff` is set) and calls its `render(state)` and the debug panel's. A kit exception during dispatch is caught: the previous run is kept and `console.error` is called, which fails `test:ui` on purpose.
- `registry.ts` (pure, unit-tested in node): `register(panel)` returns the replaced panel id or null; `get(slot)`. The shell logs a replacement with a `note` Command (so it shows in the log and replays) and re-mounts the panel if its slot is showing.
- `dom.ts`: `h(tag, attrs, children)` and `actionButton(ctx, label, cmd, opts)`. The button runs `ctx.preview(cmd)`, shows the cost label from `cost-label.ts` ("+10 min · battery -7.5 · tape -1 · noise +0.5", or "free"), and is disabled with the reason when the Preview rejects. It carries `data-action="<type>"` and `data-testid` for the UI test. Inputs (minutes, quantity) keep their value in panel-local variables across renders.

### 11.2 Panels (`panels/`)

Each panel file exports one `Panel` and `panels/index.ts` registers them. `clips.ts` is the shared clip list and sell table for Van and Sell, with one row per clip: category, minutes, exposure, and per buyer either "$X · Static +Y" or the no-offer reason, plus trim, burn and sell buttons. The placeholders are labelled with the spec that replaces them. The standoff placeholder renders as an overlay with an outcome button per key of `standoff.outcomes`.

### 11.3 Debug panel (`debug/`)

`meters-view.ts`: every meter (value, min, max) with a bar drawn in palette colours, clock, night, phase, location and bars, packs and cassettes, inventory, upgrades, rider and patience, banishes, flags, the price multiplier and `nightScaling[night]`. Controls: seed input with "restart with seed", clock speed (paused, ×1, ×4, ×16), jump to phase, grant item, rider-leaves buttons, "Export run log". `log-view.ts` keeps the last 500 entries in the DOM (the run keeps all of them) and auto-scrolls unless the user has scrolled up. Each line shows kind, clock, text, the numbers and `src` as file paths.

### 11.4 Live tick (`tick-loop.ts`)

A 250 ms `setInterval`. It adds `speed × 0.25` to an accumulator and, when that reaches 1 or more Steps, dispatches `tick { steps: floor(acc) }` and keeps the remainder. It only runs while the phase is Area or Van with no standoff open. When the phase changes, it sets the speed to paused and clears the accumulator. Wall-clock time only decides when a tick is sent; what a tick does depends only on its `steps`, which go into the input list.

### 11.5 Export and dev API

`export.ts`: a `Blob` (`application/json`), downloaded through a temporary `<a download="deadair-playtest-seed<seed>.json">`. `dev-api.ts` installs `window.__playtest` (Req 2.5) when `import.meta.env.DEV`, plus `replay(file)`, which runs the kit `replayFile` on the page's data and returns the log, for the UI test.

### 11.6 Style

`styles.css` uses only `var(--k)`, `var(--d1)` … `var(--a1)` and the font stack `ui-monospace, "Cascadia Mono", Consolas, "DejaVu Sans Mono", monospace`. Background `--d1`, panels `--d3`, rules `--d4`, text `--c1`, dim text `--t1`, accent and errors `--r2`, warnings `--a1`, disabled `--d5`. `palette-literals.test.ts` scans `games/dead-air/playtest/**/*.{css,ts}` (not `screenshots/`) for `#[0-9a-fA-F]{3,8}\b`, `rgba?\(` and `hsla?\(`, and scans CSS declaration values (and TS lines that set `style`) for CSS named colours. Doing it this way keeps words like "red eyes" in data text from matching.

## 12. Testing

| Kind | Where | What |
|---|---|---|
| Kit unit | `packages/horror-kit/src/**/*.test.ts` | every public function, on `__fixtures__/kit-data.ts` (a small generic game: entities `shade` and `drifter`, area `old-mill`, buyer `paper`, rider `pal`), seeded RNG |
| Kit hygiene | `core/no-ambient-randomness.test.ts` | no `Math.random`, `Date.now`, `performance.now` or `crypto` in `src` (Req 11.1); the test skips its own file, which has to name them |
| Schemas | `data/schemas.test.ts` | every schema compiles in strict mode; one minimal invalid document per new schema with its expected pointer |
| Data | `games/dead-air/test/data.test.ts` | every JSON in `games/dead-air/data` validates; cross-checks pass |
| Scripted run | `games/dead-air/test/scripted-run.test.ts` | a fixed seed and a hand-written three-night input list reach Ended; `replay` of `exportRun` gives an equal log; a changed data hash gives `data-changed` |
| Properties | `games/dead-air/test/properties/` | Req 12.2 (below) |
| Tools | `tools/scripts/*.test.ts` | kit-boundary fixtures (Req 1.14), word splitting, `test:related` argument and stdin parsing |
| Page logic | `playtest/shell/registry.test.ts`, `playtest/palette-literals.test.ts` | registry replace rules; palette literals |
| UI | `playtest/e2e/playtest.spec.ts` (`test:ui`) | §12.2 |

### 12.1 Property harness

`arbitraries.ts` builds Command arbitraries from the real data: every Command type, with ids from data mixed with invalid ones, and quantities and minutes including 0, negative and large values. One extra arbitrary, `{ type: 'auto', pick }`, makes the harness pick an accepted Command for the current phase from a list in `harness.ts`, so runs get deep into the night. Each property runs `fc.property(fc.integer({ min: 0, max: 0xffffffff }), fc.array(cmd, { maxLength: 80 }), ...)` with `numRuns: 200`.

- **meters-in-range**: after each Command, every meter, pack and cassette is within its bounds.
- **costs-once**: per Command, the before/after meter difference equals the sum of `applied` over its `meter` entries, and the clock difference equals its `time` entries. A rejected Command leaves state and meters unchanged and logs no `meter` entry. `preview` of a non-RNG Command, run before it, gives the same entries as the dispatch.
- **odds**: every `roll` entry has `oddsShown === oddsUsed === events.json` odds. A fixture with odds 0 and odds 100 never flips over 1,000 rolls.
- **price**: `offer` over every category × minutes 0..`start.cassetteMinutes` × exposure 0..60 × buyer × clock 0..(latest deadline + 3 h) × multipliers in [0, 1] always gives cents ≥ 0 and staticAdded ≥ 0, or a no-offer.
- **determinism**: the same seed and inputs give equal `JSON.stringify(log)`. Over 20 seeds with a scripted path to the first road roll, at least two roll values differ.

### 12.2 UI test (`test:ui`)

`playwright.config.ts`: `testDir: './e2e'`, one Chromium project with `viewport: { width: 1280, height: 720 }`, `workers: 1`, `use.baseURL: 'http://localhost:5173'`, `webServer: { command: 'pnpm dev', url: 'http://localhost:5173/playtest/', cwd: <repo root>, reuseExistingServer: !process.env.CI, timeout: 60000 }`, `outputDir` under `test-results/` (already ignored).

`helpers.ts` sets up a console collector (`console` of type `error` or `warning`, and `pageerror`) that is asserted empty after each test. `shot(page, name)` checks there is no scroll (`scrollHeight <= innerHeight`, same for width) and that `#phase` and `#debug` don't intersect, then saves `screenshots/<name>.png`.

Flow, at `?seed=1996`:
1. `data-error`: `?break=game.json` shows the error list naming `game.json`, the debug panel shows, and no run starts.
2. Click through night 1 with real buttons: Dusk (buy a cassette, pick a rider, pick a call), Drive (click the first enabled option on each card; close any standoff), Arrive, Park near, Area (explore, record, open a lesser-horror standoff for the `standoff` shot, chain complete), Van (idle, swap), Confrontation (Film it), Van, End night, Sell (sell or drive to the highway), Dawn. Each phase gets a screenshot.
3. Finish nights 2 and 3 through `__playtest.dispatch`, then screenshot `ended`.
4. Registry: register a fake `area` panel, jump to Area, check its text shows, click its button, check `getInputs()` ends with its `note` Command.
5. Export: click "Export run log", read the download, call `__playtest.replay(file)`, check the log equals the file's log.

## 13. Error handling

| Case | Behaviour |
|---|---|
| Data invalid, unmapped or cross-check failure | error view, no run, debug panel shown (Req 3.3) |
| Command not allowed | state unchanged, one `error` log entry naming phase and Command, no console output |
| Exception inside the kit | previous run kept, `console.error` (fails `test:ui`) |
| Export file with another data hash | replay runs and reports `data-changed` |
| `test:related` without a file | prints `test:related: no file given`, exit 0 |

## 14. Risks and things to verify during the tasks

- **Hook stdin for `test:related`**: the JSON shape Kiro sends to command hooks is not known here, because the hooks are inactive while the parent folder is open. The script takes any existing `.ts` path in the payload. Check it once `dead-air/` is opened as the workspace.
- **Ajv interop** in Node, Vitest and the Vite pre-bundle: covered by the task 1 smoke test.
- **Vitest types without DOM**: if the kit tests need DOM types, they already have their own `tsconfig.test.json`.
- **pnpm 12 build approvals**: check the first `pnpm install` output.
- **Chromium for Playwright**: `pnpm exec playwright install chromium` downloads about 150 MB once.
- **`extras/art-pipeline/v3/make_data.py`** (outside `dead-air/`) still writes `exposureToStatic` into `standoff.json`. Running it again would undo D7 and fail validation. It needs updating by hand.
- **Balance**: with D7 and the Eye's ×2, 10 minutes of entity-kept footage sold to the Eye adds (40 + 20) × 2 = 120 Static, which is an instant STATIC ending. That follows the data. The playtest exists to find this kind of thing; it is not a bug to fix in code.
