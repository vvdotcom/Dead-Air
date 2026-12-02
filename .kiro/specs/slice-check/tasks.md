# Slice check: tasks

- [x] 1. farmhouse-v2 task 7 (the tunnel): run its checks, fix only real failures, tick it.
  - _Requirements: none (Phase 6 step 1)_
- [x] 2. Kit `run/sale-view.ts`: `saleOffers`, `dawnReport`, unit tests, exported.
  - _Requirements: 5.1, 2.1, 2.2, 3.1_
- [x] 3. Data: `game.json` `saleView` (DRAFT layout, colours, labels, keys, fax rect) and the `inVan` label.
  - _Requirements: 1.2, 2.7_
- [x] 4. Area: Enter → `endNight` in the van; launch the Sale scene on `sell` / `dawn` / `ended`.
  - _Requirements: 1.1, 1.3_
- [x] 5. The Sale scene: tape index, highway, sell, dawn card, ending, rewind, mouse; the `sale()` hook reader.
  - _Requirements: 2.1–2.6, 3.1–3.4, 4.1–4.3_
- [x] 6. e2e `night.spec.ts`: the whole night through the keyboard and the hook; screenshots.
  - _Requirements: 4.4_
- [x] 7. GDD §3 / §13, `docs/KIRO_USAGE.md` row; run typecheck, test, validate:data, check:kit-boundary,
  check:palette, test:smoke.

## Notes

- All checks pass except `pnpm test:ui` 'the rough loop': the playtest triggers the Dark Gnome, which is now a fight, and the playtest has no fight panel yet (combat task 26, open). Not changed here.
- `house.spec.ts` 'the tunnel' asserted the feet within 1 px of the target, but `walkTo` lets go within 4 px; it failed 3 runs in 4. The assertion now matches the helper.
- Not covered by e2e: the ending card (needs night 3; there is no Dusk scene yet).
