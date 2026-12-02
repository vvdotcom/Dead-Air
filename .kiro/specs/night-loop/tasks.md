# Night loop: tasks

- [x] 1. Area `init({ run })`, the run's call area, listener removal; boot `?scene=dusk`; register the scenes.
  - _Requirements: 1.1–1.4_
- [x] 2. Sale: dawn → next Dusk with the run; the ending; rewind to the first scene; labels.
  - _Requirements: 2.1–2.2_
- [x] 3. e2e `loop.spec.ts` (three nights to the ending); `night.spec.ts` dawn step; GDD §3 / §13; `KIRO_USAGE.md`; all checks.
  - _Requirements: 3.1_
- [x] 4. Kit: the call is answered at dawn; night scaling (fight HP and STRIKE, standoff Hold); `refuel`; tests.
  - _Requirements: 4.1, 5.1, 6.1_
- [x] 5. Game: the gas station stop, the empty call, the drive home; Dusk takes an empty call.
  - _Requirements: 4.2, 6.1, 7.1_
- [x] 6. e2e: three nights, the offered calls shrink each night; GDD §3.
  - _Requirements: 8.1_

## Notes

- All checks pass except `pnpm test:ui` 'the rough loop' (unchanged: the playtest has no fight panel, combat task 26).
- Not covered by e2e: a road standoff (the Hitchhiker) over the Drive scene, and being stranded on the road; both reuse the Standoff and Sale scenes.
