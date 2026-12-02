# Design: save-load

Home only (requirements, the human, 11 Nov 2026): a tape is the run at the motel, at Dusk. That makes the state the kit's own
`RunState` at phase `dusk` (no area, no fight, no drive in flight), which keeps the save small and the restore exact.

## Split between kit and game

```
packages/horror-kit/src/save/          (no game names; tests in save.test.ts)
  checksum.ts      sha256Hex(text) (Web Crypto: browser, Electron renderer, Node); canonicalJson from core/hash.ts
  envelope.ts      buildEnvelope(state, meta); openEnvelope(raw, opts): size → JSON → envelope schema → game → checksum
                   → state version (newer: refused; older: migrated) → state schema; Opened { ok, envelope, state,
                   migratedFrom } | { ok: false, reason, damaged }
  migrate.ts       Migrations = { [from]: (state) => state }; migrateState(state, from, to, migrations)
  slots.ts         SLOT_IDS = auto, slot-1..3; isSlotId()
  stores.ts        SaveStore { kind; list; read; readBackup; write; remove }; SaveError; LocalSaveStore (Storage, keys
                   <prefix><slot> and <prefix><slot>:bak, every access in try/catch); DesktopSaveStore (the preload
                   bridge window.deadair.saves); MemoryStorage (tests; optional quota)
  settings.ts      SettingsStore (load: defaults key by key, rewrite when anything was wrong; save at once; reset)
  schema-check.ts  compileCheck(schema): (value) => problem | null (Ajv 2020 + formats)
apps/desktop/src/saves.ts             (main process; no game logic)
  fileSaves(<userData>/saves, maxBytes): slot ids only (^(auto|slot-[1-3])$), size and envelope checks, atomic
  write: copy to .bak, write .tmp, fsync, rename; fileSettings(<userData>/settings.json)
games/dead-air/src/save/
  tapes.ts         saveStore() (desktop bridge, else localStorage, else off), recordTape(slot, run) (Dusk only),
                   readShelf(), playTape(slot, backup?), continueSlot(), finishAuto()
  migrations.ts    v1 (the planning shape, test/fixtures/save-v1.json) → v2 (the run at that night's Dusk)
  settings.ts      the game's settings on the same backends
games/dead-air/schemas/save-state.schema.json      v2: { format: 'night-stringer-run', run: RunState (phase dusk), playSeconds }
games/dead-air/schemas/save-state.v1.schema.json   v1, kept for the record
```

## Decisions
- D1. **State v2 = the kit's RunState at Dusk.** The v1 schema (planning pass: sfc32, dollars, a grid of items, clip
  events) doesn't match the kit. `save.stateVersion` is 2; the v1 → v2 migration keeps what a Dusk keeps (seed and RNG
  state, night, cash, meters, packs, cassettes, carried items, upgrades, answered areas, departed riders, rent) and
  drops tonight's place in the night and the clips (unsold clips never outlive a dawn).
- D2. **Determinism:** the RNG is the kit's mulberry32 with one 32-bit state in the run; a tape keeps it, so a reload
  draws the same road event (test).
- D3. **Where:** AUTO is written when the Dusk scene starts (not right after playing a tape back); TAPE 1–3 at the
  shelf (Dusk → TAPES or T: R records, R again over a used tape; Enter plays; B plays the older recording). The title
  has CONTINUE (the newest unfinished tape by `savedAt`) and LOAD TAPE (the shelf, load only). The pause frame says
  TAPES: HOME ONLY (Req 2.3). "Label the master tape" is R at the shelf; "Load a tape" is Enter (Req 1a).
- D4. **Ending:** the AUTO label is rewritten with `finished: true` (Continue skips it); no tape is deleted.
- D5. **Validation at runtime:** Ajv compiles the envelope and state schemas once on first use (the kit already depends
  on Ajv); a desktop CSP that forbids eval would need Ajv's standalone code (gap).
- D6. **The v1 fixture's checksum** does not match its state under the documented canonical JSON (keys sorted, no
  whitespace, UTF-8), nor under the other forms tried. The file is kept as is (keep forever); the migration test reads
  its state directly, and a test records the mismatch. Opening it as a tape gives DAMAGED TAPE.

## Gaps
- The thumbnail (Req 1.3, 3.2), export / import (Req 6), the save folder in Options (Req 5.4), the clip change-event
  codec (Req 1.2: Dusk tapes carry no clips), and the Electron shell itself (spec desktop-build: main, preload and the
  IPC channels that serve `fileSaves`). Settings key bindings and window bounds (Req 7.1) wait for the menus.
