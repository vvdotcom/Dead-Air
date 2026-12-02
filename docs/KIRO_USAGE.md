# Kiro journal: NIGHT STRINGER and the Horror Kit

Judges read this. Every number below comes from a record you can check: `git log`, the `tasks.md` checkboxes, Kiro's own logs (`~/.kiro/logs/*/kiro.log`) and session records (`~/.kiro/sessions/*/messages.jsonl`). How each one was counted is in [Sources](#9-sources). Where the records disagree with each other, this page says so instead of picking the nicer one. Compiled 12 Nov 2026.

## At a glance

| | |
|---|---|
| Specs | 19 folders in `.kiro/specs`; 17 have a `tasks.md`, 2 are requirements (+ design) only |
| Tasks | 207 in all `tasks.md` files, 144 ticked |
| Commits | 93 on local `master` (no remote yet). 91 start with a spec name; 2 are setup and planning |
| Tasks closed by their own commit | 86 (one commit per task: playtest 27, workspace 14, tape-core 10, camcorder-view 10, exploration 10, standoff 9, farmhouse-v2 6) |
| Ticked but not committed | 73 tasks in 10 specs. From the evening of 10 Nov the human asked for no commits; that work is in the working tree (269 paths: 133 modified, 8 deleted, 128 new, including the human's own parallel edits) |
| Hooks | 7 defined, 6 enabled. **1,501 command-hook executions** in the session records, 10 to 12 Nov (correction: the first version of this page said 0; see [section 4](#4-hooks-what-fired)). Results are known only for the 43 runs logged since 12 Nov 13:18: **17 refusals** (16 kit-boundary, 1 test-related). **Palette-check refusals: 0**, because palette-check has never run: Kiro has written no PNG |
| MCP calls | Context7 34, Playwright 37, fetch 0. horror-kit: **built 12 Nov** (12 tools, 23 tests). It answered over stdio with the `mcp.json` command; it is not yet switched on in `mcp.json` |
| Sub-agents | 16 sub-agent runs, in 3 sessions |
| Steering | 19 files in `.kiro/steering` (always on, file-matched, and the manual `/next-spec`, `/new-horror`, `/log-kiro`) |

## 1. Traceability: spec → requirements → tasks → commits

The number after *requirements* is the count of requirement sections. Commit ranges are first..last commit with the spec's prefix; [section 2](#2-every-commit-by-spec) lists every one.

| Spec | Requirements | Design | Tasks (ticked/all) | Commits | First commit | State |
|---|---|---|---|---|---|---|
| `playtest` | [requirements](../.kiro/specs/playtest/requirements.md) (15) | [design](../.kiro/specs/playtest/design.md) | [tasks](../.kiro/specs/playtest/tasks.md) 27/27 | `1dd6f05`..`a0e8c5c` (27) | 2026-11-09 | done, committed |
| `workspace` | [requirements](../.kiro/specs/workspace/requirements.md) (12) | [design](../.kiro/specs/workspace/design.md) | [tasks](../.kiro/specs/workspace/tasks.md) 14/14 | `1e566c5`..`57a4d27` (17) | 2026-11-10 | done, committed (+ spec, layout and F9 fix commits) |
| `tape-core` | [requirements](../.kiro/specs/tape-core/requirements.md) (6) | [design](../.kiro/specs/tape-core/design.md) | [tasks](../.kiro/specs/tape-core/tasks.md) 10/10 | `a62d755`..`34ac0dc` (10) | 2026-11-10 | done, committed |
| `camcorder-view` | [requirements](../.kiro/specs/camcorder-view/requirements.md) (9) | [design](../.kiro/specs/camcorder-view/design.md) | [tasks](../.kiro/specs/camcorder-view/tasks.md) 10/10 | `05cbd57`..`96702d4` (11) | 2026-11-10 | done, committed (+ spec commit) |
| `exploration` | [requirements](../.kiro/specs/exploration/requirements.md) (14) | [design](../.kiro/specs/exploration/design.md) | [tasks](../.kiro/specs/exploration/tasks.md) 10/10 | `ef279f2`..`fc0ed74` (10) | 2026-11-10 | done, committed |
| `standoff` | [requirements](../.kiro/specs/standoff/requirements.md) (12) | [design](../.kiro/specs/standoff/design.md) | [tasks](../.kiro/specs/standoff/tasks.md) 0/10 | `83a750f`..`212b210` (10) | 2026-11-10 | 9 tasks committed but **no box ticked**; task 10 superseded by combat (`cc5aa99`) |
| `farmhouse-v2` | [requirements](../.kiro/specs/farmhouse-v2/requirements.md) (12) | [design](../.kiro/specs/farmhouse-v2/design.md) | [tasks](../.kiro/specs/farmhouse-v2/tasks.md) 1/10 | `5589a7d`..`5f57239` (6) | 2026-11-10 | tasks 1–6 committed but **unticked**; task 7 ticked, uncommitted; 8–10 open |
| `inventory-loot` | [requirements](../.kiro/specs/inventory-loot/requirements.md) (9) | [design](../.kiro/specs/inventory-loot/design.md) | [tasks](../.kiro/specs/inventory-loot/tasks.md) 21/21 | – | – | all ticked, **uncommitted** |
| `combat` | [requirements](../.kiro/specs/combat/requirements.md) (10) | [design](../.kiro/specs/combat/design.md) | [tasks](../.kiro/specs/combat/tasks.md) 12/33 | – | – | tasks 1–10, 21, 33 ticked, **uncommitted**; 21 open (gaps and polish) |
| `finishers` | [requirements](../.kiro/specs/finishers/requirements.md) (8) | [design](../.kiro/specs/finishers/design.md) | [tasks](../.kiro/specs/finishers/tasks.md) 8/21 | – | – | tasks 1–8 ticked, **uncommitted**; 13 open |
| `slice-check` | [requirements](../.kiro/specs/slice-check/requirements.md) (5) | [design](../.kiro/specs/slice-check/design.md) | [tasks](../.kiro/specs/slice-check/tasks.md) 7/7 | – | – | all ticked, **uncommitted** |
| `van-hq` | [requirements](../.kiro/specs/van-hq/requirements.md) (6) | [design](../.kiro/specs/van-hq/design.md) | [tasks](../.kiro/specs/van-hq/tasks.md) 4/4 | – | – | all ticked, **uncommitted** |
| `highway` | [requirements](../.kiro/specs/highway/requirements.md) (5) | [design](../.kiro/specs/highway/design.md) | [tasks](../.kiro/specs/highway/tasks.md) 3/3 | – | – | all ticked, **uncommitted** |
| `night-loop` | [requirements](../.kiro/specs/night-loop/requirements.md) (8) | [design](../.kiro/specs/night-loop/design.md) | [tasks](../.kiro/specs/night-loop/tasks.md) 6/6 | – | – | all ticked, **uncommitted** |
| `menus` | [requirements](../.kiro/specs/menus/requirements.md) (7) | [design](../.kiro/specs/menus/design.md) | [tasks](../.kiro/specs/menus/tasks.md) 5/6 | – | – | 5 of 6 ticked, **uncommitted** |
| `save-load` | [requirements](../.kiro/specs/save-load/requirements.md) (8) | [design](../.kiro/specs/save-load/design.md) | [tasks](../.kiro/specs/save-load/tasks.md) 6/7 | – | – | 6 of 7 ticked, **uncommitted** |
| `home-base` | [requirements](../.kiro/specs/home-base/requirements.md) (9) | [design](../.kiro/specs/home-base/design.md) | [tasks](../.kiro/specs/home-base/tasks.md) 0/8 | – | – | written 11 Nov (the human's request); 0 of 8 started |
| `horror-kit-mcp` | [requirements](../.kiro/specs/horror-kit-mcp/requirements.md) (6) | [design](../.kiro/specs/horror-kit-mcp/design.md) | [tasks](../.kiro/specs/horror-kit-mcp/tasks.md) 5/6 | – | – | built 12 Nov, **uncommitted**; task 6 waits for the human to switch it on in `mcp.json` |
| `desktop-build` | [requirements](../.kiro/specs/desktop-build/requirements.md) (6) | [design](../.kiro/specs/desktop-build/design.md) | – | – | – | requirements and design only; not built (only `apps/desktop/src/saves.ts` exists, from save-load) |

### Where the record disagrees with itself

Found while building the table; nothing was changed to hide it.

- **standoff:** 9 commits say `standoff: task 1`…`task 9`, but none of the 10 boxes in its `tasks.md` is ticked. Task 10 was superseded by the combat spec (`cc5aa99`).
- **farmhouse-v2:** tasks 1–6 each have a commit (`5589a7d`..`5f57239`) but their boxes are unticked; task 7 (the tunnel) is ticked and not committed.
- **73 ticked tasks have no commit** (inventory-loot, combat, finishers, slice-check, van-hq, highway, night-loop, menus, save-load, farmhouse-v2 task 7). Their code is in the working tree. The traceability for these ends at the box until they are committed.
- **The old setup notes said the horror-kit MCP was "built by Kiro in spec 0b".** It wasn't: until 12 Nov `tools/horror-kit-mcp/` did not exist, the server was `"disabled": true` in `.kiro/settings/mcp.json`, and its spec had requirements only. Kiro built it on 12 Nov ([section 6](#6-mcp-what-each-server-answered)).
- **This page's first version said no hook had ever fired. That was wrong.** It searched `kiro.log` for hook execution lines and the session records for hook output, found neither, and stopped there. The session records do hold every run, as `ContextualHookInvoked` events (1,501 for this workspace); `kiro.log` shows each one only as an unlabelled `ACPEventAdapter` warning. Corrected in [section 4](#4-hooks-what-fired).
- **The old log had no rows** for standoff, farmhouse-v2, inventory-loot, combat or finishers. Their facts are in the table above; the old log is kept as it was in [section 8](#8-session-log-as-written-at-the-time).

## 2. Every commit, by spec

Times are the author's local time (UTC−7).

**playtest**

| Commit | Date | Subject |
|---|---|---|
| `1dd6f05` | 2026-11-09 23:20 | playtest: task 1 - workspace base |
| `4a64b56` | 2026-11-09 23:25 | playtest: task 2 - check:kit-boundary and test:related |
| `0cb82ed` | 2026-11-09 23:27 | playtest: task 3 - kit core: RNG, hash, log |
| `d14f50c` | 2026-11-09 23:38 | playtest: task 4 - kit data validation and validate:data |
| `fca183d` | 2026-11-09 23:42 | playtest: task 5 - schemas: economy, endings, events |
| `49c3387` | 2026-11-09 23:49 | playtest: task 6 - schemas: items, riders, scanner, upgrades; tighten game, area, entity, standoff |
| `c589303` | 2026-11-09 23:58 | playtest: task 7 - kit run skeleton |
| `2fb0d06` | 2026-11-10 00:08 | playtest: task 8 - page shell, data errors, registry, dev API, test:ui setup |
| `e1325bf` | 2026-11-10 00:13 | playtest: task 9 - stub panels for every phase; click through three nights |
| `067e936` | 2026-11-10 00:21 | playtest: task 10 - kit meters, clock and time advance |
| `d281cd7` | 2026-11-10 00:33 | playtest: task 11 - signal and area actions |
| `fd2d55b` | 2026-11-10 00:38 | playtest: task 12 - van actions and halts |
| `f4e28a2` | 2026-11-10 00:41 | playtest: task 13 - area and van panels with real costs |
| `7da3c94` | 2026-11-10 00:48 | playtest: task 14 - kit economy |
| `088a7db` | 2026-11-10 00:54 | playtest: task 15 - wire the economy into the run |
| `57fa0f9` | 2026-11-10 01:07 | playtest: task 16 - dusk shop, clip and sell table, dawn summary |
| `1de01c0` | 2026-11-10 01:11 | playtest: task 17 - kit road events |
| `ad871be` | 2026-11-10 01:19 | playtest: task 18 - wire road events into the run |
| `e5c8bd6` | 2026-11-10 01:24 | playtest: task 19 - drive panel and standoff placeholder |
| `ae8ee49` | 2026-11-10 01:32 | playtest: task 20 - confrontation, lesser-horror triggers and van visits |
| `9b21e13` | 2026-11-10 01:44 | playtest: task 21 - debug panel |
| `3d08564` | 2026-11-10 01:48 | playtest: task 22 - live tick and clock speed |
| `3899fd8` | 2026-11-10 01:53 | playtest: task 23 - replay and export |
| `95fea25` | 2026-11-10 01:59 | playtest: task 24 - property tests: harness, meters in range, costs paid once |
| `ea25af6` | 2026-11-10 02:03 | playtest: task 25 - property tests: odds, price, determinism |
| `355e607` | 2026-11-10 02:09 | playtest: task 26 - extensibility check and palette literals |
| `a0e8c5c` | 2026-11-10 02:17 | playtest: task 27 - final check and log |

**workspace**

| Commit | Date | Subject |
|---|---|---|
| `1e566c5` | 2026-11-10 06:34 | workspace: spec (approved with review changes: scale modes, tasks 1-10 back to back) |
| `f1a2ba0` | 2026-11-10 06:36 | workspace: task 1 - kit fitScale and theme colours |
| `380b252` | 2026-11-10 06:38 | workspace: task 2 - data for the Boot set, the player and the Sandbox |
| `56dbd66` | 2026-11-10 06:40 | workspace: task 3 - Phaser and the game page |
| `c80ff09` | 2026-11-10 06:43 | workspace: task 4 - fit the canvas and the test hook |
| `d223c55` | 2026-11-10 06:45 | workspace: task 5 - kit manifests and asset map, checked against the real files |
| `fbe9da9` | 2026-11-10 06:53 | workspace: task 6 - asset URL map and the Boot scene |
| `60e5795` | 2026-11-10 06:56 | workspace: task 7 - smoke test |
| `83f1adb` | 2026-11-10 06:57 | workspace: task 8 - kit walker |
| `1cfe8fb` | 2026-11-10 07:02 | workspace: task 9 - van, player and movement |
| `c92c118` | 2026-11-10 07:04 | workspace: task 10 - ambience after the first key press |
| `e24a4a4` | 2026-11-10 07:12 | workspace: sandbox layout |
| `39dae45` | 2026-11-10 07:15 | workspace: task 11 - check:palette |
| `5e56e18` | 2026-11-10 07:16 | workspace: task 12 - check:dither |
| `cd3e3e2` | 2026-11-10 07:19 | workspace: fix F9 dropping quick second presses |
| `947c8d1` | 2026-11-10 07:21 | workspace: task 13 - build:web and the dist smoke test |
| `57a4d27` | 2026-11-10 07:23 | workspace: task 14 - final check, docs and log |

**tape-core**

| Commit | Date | Subject |
|---|---|---|
| `a62d755` | 2026-11-10 07:36 | tape-core: task 1 - data, schemas and types |
| `5f92110` | 2026-11-10 07:38 | tape-core: task 2 - types, geometry and dual-state objects |
| `ea86342` | 2026-11-10 07:39 | tape-core: task 3 - config and date stamp |
| `56336cc` | 2026-11-10 07:41 | tape-core: task 4 - recorder |
| `b9d4856` | 2026-11-10 07:43 | tape-core: task 5 - edits, exposure, sale view and offers |
| `ddd722e` | 2026-11-10 07:45 | tape-core: task 6 - player and clue detection |
| `9ca339d` | 2026-11-10 07:47 | tape-core: task 7 - property tests |
| `10fe638` | 2026-11-10 09:02 | tape-core: task 8 - run bridge |
| `eda1117` | 2026-11-10 09:03 | tape-core: task 9 - playtest tape column in the clip table |
| `34ac0dc` | 2026-11-10 09:04 | tape-core: task 10 - final check and log |

**camcorder-view**

| Commit | Date | Subject |
|---|---|---|
| `05cbd57` | 2026-11-10 09:26 | camcorder-view: spec (approved with review changes: REC on press, battery blink) |
| `80b9256` | 2026-11-10 09:33 | camcorder-view: task 1 - data, schemas, theme ramps and the Boot set |
| `cb1b0d4` | 2026-11-10 09:35 | camcorder-view: task 2 - kit colour table, light pools and the reference renderer |
| `4d17fec` | 2026-11-10 09:37 | camcorder-view: task 3 - kit OSD model, tape FX and signal spots |
| `a3ac38a` | 2026-11-10 09:42 | camcorder-view: task 4 - live clock, held recording, debugMeter and the playtest REC toggle |
| `495029c` | 2026-11-10 09:47 | camcorder-view: task 5 - the camcorder filter, live and tape |
| `a9972ff` | 2026-11-10 09:51 | camcorder-view: task 6 - light pools and Sandbox backgrounds |
| `093e927` | 2026-11-10 09:53 | camcorder-view: task 7 - the Sandbox runs the kit run |
| `e5864ff` | 2026-11-10 09:59 | camcorder-view: task 8 - the OSD |
| `5ac7256` | 2026-11-10 10:02 | camcorder-view: task 9 - tape FX and Static thresholds |
| `96702d4` | 2026-11-10 10:07 | camcorder-view: task 10 - final check, frame time and log |

**exploration**

| Commit | Date | Subject |
|---|---|---|
| `ef279f2` | 2026-11-10 11:00 | exploration: task 1 - data, schemas and the OSD signal outline |
| `b77594d` | 2026-11-10 11:03 | exploration: task 2 - kit area map, rooms and exits |
| `ee484d6` | 2026-11-10 11:06 | exploration: task 3 - kit walker, viewfinder and the camera light pool |
| `96b500a` | 2026-11-10 11:13 | exploration: task 4 - kit: the pose in the run |
| `363dd71` | 2026-11-10 11:16 | exploration: task 5 - kit exits, interactables, items and the carried list |
| `513f957` | 2026-11-10 11:28 | exploration: task 6 - the Area scene replaces the Sandbox |
| `dffc5af` | 2026-11-10 11:34 | exploration: task 7 - recording, turning and the camera light in the area |
| `f3262cc` | 2026-11-10 11:39 | exploration: task 8 - hotspots, close-ups, pickup and the carried strip |
| `56abb4d` | 2026-11-10 11:45 | exploration: task 9 - playtest exploration panel |
| `fc0ed74` | 2026-11-10 11:50 | exploration: task 10 - final check, frame time and log |

**standoff**

| Commit | Date | Subject |
|---|---|---|
| `83a750f` | 2026-11-10 12:55 | standoff: spec (approved; defaults for Q1-Q16, knock on a normal first visit, van uses the front-door picture, items no rider) |
| `82d1fa2` | 2026-11-10 13:04 | standoff: task 1 - the close-up OSD fix, standoff data and schemas |
| `6c508e0` | 2026-11-10 13:09 | standoff: task 2 - kit: open a standoff, the hand and the action plans |
| `5b8f027` | 2026-11-10 13:14 | standoff: task 3 - kit: intents, rounds, endings, the frame rule and the texts |
| `e88fb8d` | 2026-11-10 13:20 | standoff: task 4 - run: open and close a standoff |
| `4f72426` | 2026-11-10 13:24 | standoff: task 5 - run: playing the rounds |
| `e5c63d9` | 2026-11-10 13:29 | standoff: task 6 - playtest: the standoff panel |
| `30770b1` | 2026-11-10 13:44 | standoff: task 7 - game: the Standoff scene at the front door |
| `bd259f2` | 2026-11-10 13:51 | standoff: task 8 - game: the knock, the round sfx and the van visit |
| `212b210` | 2026-11-10 13:53 | standoff: task 9 - game: the panel and the cards as on concept 07 |

**farmhouse-v2**

| Commit | Date | Subject |
|---|---|---|
| `5589a7d` | 2026-11-10 15:10 | farmhouse-v2: task 1 - the redrawn sheets, the Kid, the van-window picture |
| `3b66228` | 2026-11-10 15:14 | farmhouse-v2: task 2 - the redrawn house in the data: the bathroom and the re-measured hotspots |
| `03c812b` | 2026-11-10 15:29 | farmhouse-v2: task 3 - kit: power I (the panel, the fuse and the breaker) |
| `d50d1fc` | 2026-11-10 15:36 | farmhouse-v2: task 4 - kit: power II (switches, drain, the dark) and the playtest |
| `fb08fbd` | 2026-11-10 15:48 | farmhouse-v2: task 5 - game: power in the Area scene |
| `5f57239` | 2026-11-10 16:04 | farmhouse-v2: task 6 - the blood trail |

**Not tied to a spec**

| Commit | Date | Subject |
|---|---|---|
| `7baadaf` | 2026-11-09 23:11 | chore: seed workspace before playtest spec |
| `cc5aa99` | 2026-11-10 14:37 | plan: phase 0 - standoff task 10 superseded by combat; spec queue rows 4a-4d |

## 3. Kiro sessions

Kiro's session records for this workspace hold 8 sessions. Each one is matched to the spec it worked on by its time against the commit times.

| Session | Started (UTC) | Spec work | Tool calls | Context7 | Playwright | Sub-agents |
|---|---|---|---|---|---|---|
| `2bf8f65d` | 10 Nov 05:15 | playtest (27 tasks) | 142 | 0 (not active then; 12 web searches and page fetches instead) | 0 | 0 |
| `9a39ff3c` | 10 Nov 13:04 | workspace (14 tasks) | 164 | 13 | 36 | 0 |
| `c8871455` | 10 Nov 14:24 | tape-core (10 tasks) | 35 | 0 | 0 | 0 |
| `64075e09` | 10 Nov 16:06 | camcorder-view (10 tasks) | 142 | 6 | 0 | 2 |
| `c5114a89` | 10 Nov 17:31 | exploration (10 tasks) | 91 | 3 | 0 | 0 |
| `498621c7` | 10 Nov 19:35 | standoff (9 tasks) | 122 | 8 | 0 | 3 |
| `7f3dd85a` | 10 Nov 21:36 | planning commit `cc5aa99` | 5 | 0 | 0 | 0 |
| `7c195f7b` | 10 Nov 21:43 → 12 Nov | farmhouse-v2 1–7, the inventory-loot / combat / finishers specs, slice-check, van-hq, highway, night-loop, menus, save-load, this journal | 349 (when counted) | 1 | 1 | 11 |

## 4. Hooks: what fired

**Correction (12 Nov).** The first version of this section said no hook had ever fired, and that agent writes never raise a save event. Both were wrong. Kiro's session records hold every hook run as a `ContextualHookInvoked` event (hook id, name, `runCommand`, status `completed`); the first count looked for hook output instead and found none. Counted again for this workspace:

| Hook | Trigger | Check | Enabled | Runs 10–11 Nov (old `npm run` command) | Runs 12 Nov (through `hook-run.ts`) |
|---|---|---|---|---|---|
| [`validate-data`](../.kiro/hooks/validate-data.json) | write of `games/*/data/*.json` | `validate:data` | yes | 77 | 8 (the test fixture's data under `tools/`: the runner's rule skips it) |
| [`palette-check`](../.kiro/hooks/palette-check.json) | write of a PNG under `games/*/assets` (not `concept/`) | `check:palette` | yes | 0 | 0 |
| [`kit-boundary`](../.kiro/hooks/kit-boundary.json) | write under the kit's or the MCP server's `src/` | `check:kit-boundary` | yes | 430 | 33 |
| [`test-related`](../.kiro/hooks/test-related.json) | write of a `.ts` under `packages/` or `games/` (`tools/` through `agent-writes`) | `test:related` | yes | 875 | 4 |
| [`save-format-guard`](../.kiro/hooks/save-format-guard.json) | write of save code or a save schema | `test:save` | yes | 17 | 2 |
| [`agent-writes`](../.kiro/hooks/agent-writes.json) (new 12 Nov) | PostToolUse of `fs_write`, `fs_append`, `str_replace` | every check whose path rule matches | yes | – | 55 |
| [`review-new-horror`](../.kiro/hooks/review-new-horror.json) | write of `entities.json` | agent prompt | no (spends credits) | 0 | 1 manual run, [output](hooks/review-new-horror-2026-11-12.md) |

**What the old runs can't tell.** Each event says only `completed`, with no exit code and no output, so the 1,399 runs of 10–11 Nov have no pass/fail on record. No hook output reached the agent either: the session records hold none, and on 12 Nov none of the 17 refusals showed up in Kiro's tool results. A failing hook did not stop the agent; the checks it ran by hand (below) are what caught problems.

**Since 12 Nov 13:18** every command hook runs `node tools/scripts/hook-run.ts <hook>`. The runner reads the hook's input, runs the check on the written files through pnpm, and appends one line per run to `.kiro/hook-runs.jsonl` with the event, the files, the exit code and, on a refusal, the last lines of output. (`npm` on this machine starts an alpha Node build that breaks the PNG decoder, so the runner uses `pnpm`.) A check already run on the same files in the last 10 s is skipped, so one write that raises PostToolUse, PostFileCreate and PostFileSave is checked once. Logged so far: 43 runs, **17 refused**:

- **16 kit-boundary refusals.** They were all for the same reason: the human's in-progress kit test `packages/horror-kit/src/run/tape-rule.test.ts` names the companion Della 6 times. The writes that triggered them were Kiro's new MCP server files, which are clean.
- **1 test-related refusal** on `tools/horror-kit-mcp/src/gdd.ts`: a server test was failing between two edits. The next edit fixed it, and the next run passed.
- **Palette-check: 0 runs, so 0 refusals.** The art comes from the human and from scripts outside Kiro. Kiro has not written a PNG since logging began, so the hook has had nothing to check.

**The same checks, run by hand.** Kiro ran the hooks' commands itself after its changes:

| Check | Runs in the session records | Failures | What the failures were |
|---|---|---|---|
| `check:palette` | 14 | 0 | The only "1 failed" line in the records is the example output written into the workspace design (§8.3), not a run |
| `check:kit-boundary` | 74 ok, 7 with problems | 7 | playtest: a deliberate `tmp-violation.ts` to prove the check works, then a game buyer name (KLSM) in a kit test; standoff: a rider's name (Rosa) in a kit comment; slice-check onwards: "Hat Man" in kit comments, the game's name in a kit test, a test expectation left from before the rename. Each was fixed in the kit, not by relaxing the check |
| `validate:data` | 45 ok, 4 with errors | 4 | playtest: data files with no kit schema yet (8, then 7, then 4 errors as tasks 5 and 6 added the schemas); exploration: `game.schema.json` failing Ajv strict mode (`required` without `type: "object"`), fixed in the schema |

So the honest number for palette-check refusals is zero: the art that went in was on-palette every time it was checked, and the hook itself never ran.

## 5. The agent hook, run once

[`review-new-horror`](../.kiro/hooks/review-new-horror.json) is an agent hook (it spends credits on every save), so it is off. On 12 Nov its prompt was run once, word for word, by a Kiro sub-agent as a dry run: [full output](hooks/review-new-horror-2026-11-12.md). It checked 12 entities: all valid against the schema, all sprite keys found, the Hunger never called a wendigo. It found 5 entities with no row in `docs/CREDITS.md` (the Crows, the Night Guard, the Temp, the Dial Tone, and Bathin behind the Passenger), and it raised 3 questions for the human: a field-guide credit field, the word "nightcrawler" in the Pale Walkers' origin, and dev notes inside `origin`. It applied nothing.

## 6. MCP: what each server answered

**horror-kit (ours): built 12 Nov; not yet called from a Kiro session.** The plan was that Kiro would build it in spec 0b and then ask it for asset keys, frame counts and numbers instead of reading files ([`mcp-usage.md`](../.kiro/steering/mcp-usage.md)). Until 12 Nov it didn't exist. Kiro read `games/dead-air/data/*.json` and `assets/sprites/anims.json` directly, and used `context-gatherer` sub-agents for the wider questions.

On 12 Nov Kiro wrote the [design](../.kiro/specs/horror-kit-mcp/design.md) and [tasks](../.kiro/specs/horror-kit-mcp/tasks.md) and built it in `tools/horror-kit-mcp/`: 12 read-only tools on the official MCP TypeScript SDK 1.32.2 (API checked with Context7), and 23 tests (a fixture game, the real game, and a stdio round trip). Started with the exact `mcp.json` command, it answered `tools/list` (12 tools), `get_entity` (one sheet, 140×240, 12 frames; 3 anims with their frame counts) and `asset_gaps` in 15 ms of start-up. Its first answers on the real game:

| Tool | Answer |
|---|---|
| `validate_data` | 13 files, 0 errors (the same as `validate:data`) |
| `asset_gaps` | no missing reference. Two files nothing uses: `assets/events/event_checkpoint.png` (no road event names it) and `assets/palette/dead-air-16-swatches.png` (only `docs/ART_BIBLE.md` shows it). Left for the human: art |
| `load_plan` | farmhouse 51.75 MB of textures + 14.52 MB of decoded audio; maze 36.44 + 6.61; Pine Hollow 23.6 + 9.16. Each area is under the 96 MB texture budget |
| `get_palette` | `vhs-1996` has **28** colour keys and 7 ramps; the spec and the art rules say 16. The server reports what the JSON holds. The mismatch is noted for the human, not changed |

The step left is switching it on. Kiro's permission rules refuse agent writes to `.kiro/settings/`, so the human changes `mcp.json`.

**Context7: 34 calls**, 31 doc queries (27 on `/phaserjs/phaser/v4.2.1`, 2 on `/vitejs/vite/v8.3.5`, 2 on `/modelcontextprotocol/typescript-sdk/1.32.2` on 12 Nov) and 3 library lookups. Answers that changed the code:

| Session | Asked | What it changed |
|---|---|---|
| workspace | scale mode NONE with zoom | fit the canvas with `scale.setZoom` instead of rewriting the canvas style |
| workspace | the loader outside `preload` | Boot loads in two steps (the manifests, then the Boot set) |
| workspace | sound unlock | rely on Phaser's own unlock on the first key |
| workspace | `import.meta.glob` with `?url` and negative patterns (Vite) | the asset URL map ships only runtime files |
| camcorder-view | a custom filter in Phaser 4 | `Filters.Controller` plus a `BaseFilterShader` render node; ramp lookups read a texture because GLSL ES 1.00 can't index uniforms |
| camcorder-view | `camera.ignore` | it takes a Layer: the OSD draws on its own camera |
| exploration | `setCrop`, `anims.timeScale`, `load.svg` | the cellar cut, running, the item icons |
| standoff | sleep / wake / launch, `resetKeys` | the Standoff scene runs over the sleeping Area; keys held meanwhile are cleared |
| slice-check | `scene.stop` then `scene.start` | queued in order: used for the rewind after dawn |

**Playwright: 37 calls**, 36 of them in the workspace session (screenshots at 1280×720 against the concept frames, the console). It found: Phaser's inline `image-rendering` overriding the stage CSS; the van covering the billboard text; F9 presses lost three ways in Phaser's key queue; SwiftShader ReadPixels warnings; scratch edits racing Vite's reload. After that session the checks moved into the Playwright test suites (`test:smoke`, `test:ui`), which save a screenshot of every screen.

**fetch: 0 calls.** The folklore sources in `docs/CREDITS.md` came from the planning pass, not from a Kiro session.

## 7. Three things Kiro got wrong that the human rejected

Each one is in the data with the human's words, next to the fix.

1. **The viewfinder brackets** (spec exploration). Kiro drew the viewfinder's corner brackets around what the camera films, clipped to the room, so they grew and shrank at every wall. The human: *"the corners kept changing size at the walls and their use was unclear."* Now one fixed frame, drawn only while REC is lit, red while an entity is in shot (`game.json` `explore.viewfinder.note`).
2. **The fight picture cut the boss off** (spec combat B.1). Kiro grew the horror's portrait with the range band until, up close, it ran out of the frame. The human: *"the boss must never be cut off."* Now each band fills a share of the picture's height so the whole body fits; nearness shows as the background zooming, dark edges closing in and red brackets (`game.json` `fightView.portrait.note`).
3. **No attack was visible** (spec combat). Kiro's fights resolved every turn in the numbers and the log, but nothing moved on screen. The human: *"no attack was visible."* Now your swing smears across the aimed part, a hit flashes and recoils, a miss slides aside, and its attack jolts the picture with red edges and a static burst (`game.json` `fightView.anim.note`, `scenes/fight-anim.ts`).

Also rejected at spec review, before any code: playtest's clock-speed playback queue (replaced by a recorded live tick) and its Playwright-MCP check (replaced by the `test:ui` script); camcorder-view's REC timing (now lit on R down, commit `05cbd57`).

## 8. Session log (as written at the time)

Kept word for word from the earlier version of this file, including its claims; section 3 and the corrections above take precedence where they differ. New rows go at the end of this table (`/log-kiro`).

| Date | Kind | What Kiro did | What the human changed | Commit |
|---|---|---|---|---|
| 2026-11-09 | spec | `playtest` (row 0p): requirements (15 requirements, 32 decisions), design and 27 tasks for a greybox web page that plays the whole loop on real kit systems and data. Checked versions with `npm view` and the official docs (Context7 not active in this window). Moved `exposureToStatic` to `game.json` in the tape-core and standoff specs; added `.kiro/steering/playtest.md`; added row 0p and trimmed rows 0, 3 and 9 in `SPEC_QUEUE.md`. **DRAFT – human to review:** the title and text of the new fallback ending `evicted` ("EVICTED": "The bank takes the van with the tapes still in the rack. The impound lot has one TV. At 2:14 every night it turns itself on."), in `.kiro/specs/playtest/requirements.md` D12. | Answered the 31 open questions; replaced the clock-speed playback queue with a recorded live tick; replaced the Playwright MCP check with a `test:ui` script. | |
| 2026-11-10 | spec | `playtest` (row 0p) implemented, 27 tasks, one local commit each. Built the pnpm workspace (TS 7, Vite 8, Vitest 5, fast-check 4, Ajv 8); `validate:data`, `check:kit-boundary`, `test:related`, `test:ui`; kit schemas for all 12 data files; the kit systems `core`, `data`, `meters`, `economy`, `road`, `run` (state machine, preview, replay); the greybox page with one panel per phase and a debug panel (seed, jump, clock speed, grant item, export). 375 unit and property tests and 12 Playwright UI tests pass. Found five balance issues that follow from the data (in `games/dead-air/playtest/README.md`). Deviations: added `ajv-formats` (the save-envelope schema uses `date-time`); shop bindings say which item becomes a battery pack or a cassette. | Approved requirements, design and tasks; asked to leave the numbers as they are and tune them from the playtest. | local `master`, `1dd6f05`..task 27 |
| 2026-11-10 | spec | `workspace` (row 0): requirements (12 requirements, 12 decisions), design and 14 tasks for Phaser 4.2.1, the 1280×720 canvas with whole-number scaling in device pixels, a Boot scene that loads the sprite and audio manifests, a Sandbox scene (player and van on Hwy 9, A/D to walk, R to record, ambience after the first key), and real `check:palette`, `check:dither` and `build:web`. Checked versions with `npm view`. Context7 (`/phaserjs/phaser/v4.2.1`, `/vitejs/vite/v8.3.5`) changed four decisions: the scale manager's `zoom` takes any number, so the fit uses `setZoom` in NONE mode instead of rewriting the canvas style; `pixelArt` already turns antialiasing off and `roundPixels` on; Phaser unlocks audio on the first `keydown` itself, so the Sandbox only waits for `unlocked`; the loader must be started by hand outside `preload`, so Boot loads in two steps (manifests, then the Boot set). Measured the `bg_highway` shoulder (rows 452–527) for the proposed ground line. **DRAFT – human to review:** walk speed 120 px/s, the Sandbox layout and the loading bar (requirements D1, D2). | | |
| 2026-11-10 | spec | `workspace` (row 0) implemented: 14 tasks plus a layout fix and an F9 fix, one local commit each.
- **Built:** Phaser 4.2.1 game page; kit `fitScale` with `integer` and `fill` modes; theme colours; sprite and audio manifests; asset map; side-view walker. Boot loads the manifests and the Boot set (loading bar, error overlay). The Sandbox shows bg_highway, the parked van and the player (A/D walk, turn, R record, F9 scale mode) with the highway ambience after the first key. Real `check:palette` (94 files, 0 failed), `check:dither` (2 warnings: the attic backgrounds), `build:web` (7.0 MB dist, first download 1.63 MB of 10). `test:smoke` and `test:smoke:dist`. 653 unit tests.
- **Context7 changed:** fit by `scale.setZoom` in NONE mode; two-step Boot loading; relying on Phaser's audio unlock.
- **Playwright MCP found:** Phaser's inline `image-rendering` overrode the stage CSS (now `!important`); the van covered the billboard text; F9 presses were lost through Phaser's key queue three ways (now a native keydown); headless SwiftShader logged ReadPixels warnings (`--use-angle=gl`); scratch file edits raced Vite's reload (request interception instead).
- **Deviations:** `skipLibCheck` for the game only (phaser.d.ts fails under TS 7); favicon from `assets/icon`. | Approved the spec with two changes: scale modes `integer`/`fill` with F9, and tasks run back to back. Moved the van to x 500 and the player to x 820. Kept `integer` as the default. Left the pnpm `phaser` agent skill pending. Safari OGG gap noted in GDD §16 for row 18. | local `master`, `1e566c5`..task 14 |
| 2026-11-10 | spec | `tape-core` (row 1): design (12 decisions) and 10 tasks from the approved requirements, then all 10 tasks, one local commit each.
- **Built:** kit `tape/`: dual-state objects from area interactables; `recordTick` (10 samples per game second, spans of identical samples, allocation-free while the frame holds, battery/tape/cassette stops); the date stamp with a seeded per-second glitch; frozen clips; trims as edits (hide, cut, undo), burn, sold lock; exposure and the buyer view priced by the existing `economy` offers; the playback tools and clue detection over every crossed span. Run bridge: `record`, `trim`, `burn` and sales go through the deck, which is pruned after each Command. Playtest: a tape column in the Van/Sell clip table. 742 unit tests (89 new, 6 fast-check properties at 200 runs), 12 UI tests.
- **Decisions:** exposure stays per entity minute (`game.json` wins over Req 3.1's "once per clip"); new data `meters.tape.samplesPerSecond: 10` and `dateStamp.glitchPercent: 10` (draft); the stamp date is the night's date (GDD §4b example); main/banish clips carry no exposure; entity-rule Static at capture (`filmStatic`) is left to exploration through a `firstSeen` event.
- **Found by tests:** fast-check doubles cluster near 0, so the first property runs made almost no clips; the arbitraries now use tenths of a second and a coverage test checks runs reach clips, edits, sales and clues.
- **MCP:** horror-kit MCP not built yet (row 0b); Context7 not used (no new library APIs; fast-check calls follow the existing property tests). | Asked for design + tasks + implementation in one go, then tasks 8–10 with explicit-path commits (human art and doc changes left unstaged). | local `master`, `a62d755`..task 10 |
| 2026-11-10 | spec | `camcorder-view` (rows 2 + 3 folded, at the human's request, for the Nov 16 slice): requirements (9 requirements), design (12 decisions) and 10 tasks. Covers the palette-remap camera filter (live mono pass, tape pass, scanlines, hard-edged light pools), the `fx-tracking` / `fx-static` overlays, the camcorder OSD driven by a real kit run, held recording on the live clock, and Static threshold bursts, all shown in the Sandbox. Context7 (`/phaserjs/phaser/v4.2.1`, Shader Guide and the filters skill) and the installed 4.2.1 source changed three decisions. A custom filter is a `Filters.Controller` plus a `BaseFilterShader` RenderNode on `camera.filters.internal`. The shaders are GLSL ES 1.00, which can't index a uniform array with a computed value, so the ramp lookups read a 16×7 colour table texture (`textures.addUint8Array`). Array uniforms upload through `setUniform('name[0]', Float32Array)`. Built-in `GradientMap` and `Quantize` were rejected because they can't step a colour along a per-key ramp. **DRAFT – human to review:** the six ramp tables in `vhs-1996.json`, the half-step record rule, the tape FX numbers, the pool positions, and the Nerve and signal OSD positions (design §11). | | |
| 2026-11-10 | spec | `camcorder-view` implemented, 10 tasks, one local commit each.
- **Built:** kit `render/` (theme ramps, the 16×7 colour table, light pools, the reference renderer, the OSD model, the tape FX schedule), `spotAt`, the live clock and held recording (`tick { record: true }`, `debugMeter`). In the game: one Phaser 4 camera filter (palette search, pools, live mono map, scanlines), an OSD camera without the filter (REC, battery with low blink, tape, counter, Nerve, signal / NO SVC, the outlined date stamp, the tape OSD), `fx-static` / `fx-tracking` overlays with bursts at Static thresholds. The Sandbox runs a real kit run on `bg_highway` and `bg_farm` (T live/tape, B background, 1/2 dev meters). Playtest: a "REC held" toggle. 817 unit tests, 13 UI tests, 6 smoke tests.
- **Context7 and the 4.2.1 source changed:** a custom filter is a `Filters.Controller` plus a `BaseFilterShader` render node; GLSL ES 1.00 can't index uniforms by a computed value, so ramp lookups read a texture; `Camera.ignore` takes a Layer (the OSD camera).
- **Found by the pixel tests:** the filter's `outTexCoord.y` runs bottom-up, and `addUint8Array` uploads flipped (the first frame drew everything from the RED row). The e2e test now matches the canvas to the kit reference renderer pixel for pixel, live and tape, inside the pools.
- **Found on the screenshots:** a LIGHT pool on the billboard merged its letters into the face in live view (pool dropped); the stamp's first draw stacked time on date (fixed); the top-right signal label sits on the farm's moon and is hard to read there (left as is, position approved in review).
- **Frame time:** Sandbox, 60 s walking, recording, both views, a burst and a background change, Chrome CPU throttled 4×: 3,604 frames, p95 16.7 ms (vsync-capped 60 fps), one 200 ms frame at the farm load, 16.8 MB of textures, 40 MB JS heap.
- **Deviations:** the game page builds its kit data from the data files by role without Ajv (validated at build time); `?fx=off` hides the FX overlays for the exact pixel tests; camcorder data checks live in `test/camcorder-data.test.ts`. | Approved the spec with two review changes (REC lights on R down; battery blinks below a draft 0.2, no red); accepted every DRAFT value as written. | local `master`, `05cbd57`..task 10 |
| 2026-11-10 | spec | `exploration` (row 4, scoped to the Nov 16 farmhouse slice): requirements (14 requirements), design (16 decisions, 10 open questions) and 10 tasks in one pass. Measured the visible figure of the four characters from the PNGs (player 131 px, Hat Man 163, kid 87 with its feet 5 px above the frame bottom, hitchhiker 126) and found the cellar (92 px) shorter than the player. **DRAFT – human to review:** every exit position, run speed, reach, viewfinder size, camera light cone, the spare fuse pickup, the Hat Man's placement. | Approved with answers: van off screen; cellar stairs where the art draws them, and from now on the art wins for positions; Q turns in place and the facing is locked while recording; crop at the cellar ceiling; signal spots by room and x; the spare fuse in the kitchen; nothing of the Hat Man live; no running while recording; costs add up. Accepted every DRAFT value. | |
| 2026-11-10 | spec | `exploration` implemented, 10 tasks, one local commit each.
- **Built:** kit `explore/` (area map with screens, runs and exits; pose; viewfinder rect clipped to the room; camera light cone with a clip rect; scene objects with placed entities; hotspots; carried list; load plan; event types), the walker's run, facing lock, walking backwards and Q turn, and the run's side: `tick { at, light }`, `takeExit`, `interact`, `useItem { on }`, light drain and gait noise added per step, the walk from the van as area time. The Area scene is now what `/` opens: the farmhouse cutaway and the attic, stairs, ladder, porch to van and back, recording with the real viewfinder (the Hat Man is invisible live and makes an entity-kept clip), the light cone, prompts, captions, close-ups, the spare fuse into a carried strip, area events for rows 5, 6 and 10. The Sandbox stays behind F2 / `?scene=sandbox`. Playtest: an exploration panel and a "light on" toggle. 907 unit tests, 14 UI tests, 9 smoke tests.
- **Context7 (`/phaserjs/phaser/v4.2.1`):** `setCrop` for the cellar cut, `anims.timeScale` for running, `load.svg` with a size for the item icons.
- **Found:** the hall has no free wall for the stairs-down doorway prop (doors 1–4 fill it), so its way down is a prompt only; the ladder has no hatch art; a key pressed in the same frame a close-up closed went to a stale "nothing in reach" (the hotspot is now looked up at press time); the sprite sheets on disk still measure as before the art fix (Hat Man 163 px, kid 5 px float), and `test/assets.test.ts` now compares every `figure` with its PNG, so it names the new values when the fixed sheets land.
- **Frame time:** Area scene, 65 s walking, running, recording, light on, stairs, attic and both views, Chrome CPU throttled 4×: 3,866 frames, p95 16.8 ms (vsync-capped; 59.7 fps mean), one 200 ms frame, 27 textures / 28.3 MB after the area load, 42.6 MB JS heap.
- **Deviations:** the light pool packs 12 floats (a third vec4 for the clip); the Sandbox walker also locks the facing while R is held. | | local `master`, `ef279f2`..task 10 |

| 2026-11-10 | spec | `slice-check` (Phase 6): finished farmhouse-v2 task 7 (fixed the stale kit-boundary test and fixture, the `Run` type imports in the finishers/possession tests, comments that named a horror in kit code, the e2e hook types). Wrote the short spec (5 requirements, design, 7 tasks) and built it: kit `saleOffers` / `dawnReport` (+ tests); Enter in the van ends the night; a placeholder Sale scene (VCR tape index with each buyer's offer from the kit, `NO SVC`, H to Hwy 9, calls by key or click; dawn on the motel TV with the KLSM lower-third or the tabloid fax; the ending after the last night; Enter rewinds the slice); `game.json` `saleView` (DRAFT); `night.spec.ts` plays the whole night through the keyboard and the read-only hook. Context7 (Phaser scenes skill): `scene.stop` then `scene.start` are queued in order, used for the rewind. Found and fixed: F9 did nothing in a fight or standoff (two listeners toggled twice). | | uncommitted |
| 2026-11-10 | spec | `van-hq`, `highway`, `night-loop` (rows 8, 11, 9; slice scope): wrote three short specs and built them. Dusk on the van dashboard (`bg_van_dash`): masking-tape tabs, the scanner's calls (unplayable areas dimmed), parking with walk and van visitors, the shop, one upgrade per dusk, the gear screen (the Area's bag with the van stash; the kit now opens the stash at dusk). The drive on `bg_highway`: the van sprite, the dash counting toward the kit's drive cost, one road event per trip (data 2 → 1, DRAFT) on a card with the event art and real odds, the roll, the Mothman on a pole when the omen says so, road standoffs and stranded handed to the existing scenes, arrival parks at the picked spot. The loop: one `LiveRun` handed Dusk → Drive → Area → Sale → next Dusk, to the ending; `?scene=dusk`. Kit: `outcomeText` moved from the playtest. e2e `loop.spec.ts` plays three nights to the ending. The Phaser 4.2.1 source (node_modules) showed `scene.start` keeps the last data when none is given, so every quick start passes `{ run: null }`. Found and fixed: a race where a key right after closing the bag was dropped. | | uncommitted |
| 2026-11-11 | spec | Night-loop gaps, combat gaps, `menus`, `save-load`. **Night loop:** a call is answered at dawn and leaves the scanner; `nightScaling` (1 / 1.25 / 1.5) scales a fought horror's part HP and STRIKE and a standoff's Hold; every drive starts at the Hwy 9 gas station (kit `refuel`, `van.gasStation` DRAFT); the drive home before the dawn card; areas with no rooms are empty calls, so three nights reach the ending with fewer calls offered each night. **Combat:** THROW shows its hit %, LIGHT its battery cost, BACK OFF at GRAPPLED its escape roll; a fight clip carries its footage value and sells for x(1 + footage x 0.25, DRAFT); schemas for `combat`, `fightView`, `saleView`, `duskView`, `driveView`, entity `combat` and item `weapon` (closed shapes inferred from the data). **Menus:** the VCR title (concept 13), the VHS pause frame (Area, Dusk, Drive; pause when unfocused), options saved at once. **Saves (home only):** kit `save/` (checksum, envelope with the saves.md load order, migrations, slots, web / desktop / memory stores, settings), `apps/desktop/src/saves.ts` (atomic files with .bak), state v2 = the kit run at Dusk with a v1 → v2 migration, AUTO at every Dusk, the tape shelf (label the master tape, load a tape, the older recording), Continue / Load Tape on the title, HOME ONLY on the pause frame. Found: the v1 fixture's checksum doesn't match its state (kept as is, recorded in a test); a PowerShell patch flattened game.json mid-task and was undone step by step (no data lost). | | uncommitted |
| 2026-11-12 | docs, hook | Rebuilt this file as a journal from the records: spec-to-commit traceability (19 specs, 93 commits, 207 tasks), the disagreements between commits and checkboxes, hook executions (0 recorded; checks run by hand instead), MCP calls per session, the corrections the human made. Ran the `review-new-horror` agent hook's prompt once as a dry run ([output](hooks/review-new-horror-2026-11-12.md)). | | uncommitted |
| 2026-11-12 | spec, hook | Fixed the two gaps the journal found. **Hooks:** every command hook now runs `tools/scripts/hook-run.ts`, which runs the check on the written files through pnpm and logs each run and refusal to `.kiro/hook-runs.jsonl`. Each hook gained a PostFileCreate entry, and a new PostToolUse hook `agent-writes` covers every agent write. Recounting the session records then showed that the first version of this journal was wrong: 1,399 hook runs on 10–11 Nov (corrected in section 4). **horror-kit-mcp:** design, tasks 1–5, 12 tools and 23 tests, including the real game and a stdio round trip. Context7 (`/modelcontextprotocol/typescript-sdk/1.32.2`) set the API: `registerTool` with a zod shape, `StdioServerTransport`, `isError` results. Sub-agents: introspect (hook events), context-gatherer (data shapes). Not done: switching the server on in `mcp.json` (agent writes to `.kiro/settings/` are refused). | | uncommitted |

## 9. Sources

| Number | How to recount it |
|---|---|
| Commits, spec ranges | `git log --reverse --format="%h %aI %s"`; a commit belongs to a spec when its subject starts with `<spec>:` |
| Tasks ticked | lines `- [x] N.` in each `.kiro/specs/*/tasks.md` |
| Uncommitted paths | `git status --short` |
| Hook executions | `~/.kiro/sessions/*/messages.jsonl`: events with `"payload":{"type":"ContextualHookInvoked", "hookId": "…dead-air\\.kiro\\hooks\\…"}`, by `name` and timestamp. Since 12 Nov 13:18, results: `.kiro/hook-runs.jsonl`, one line per run (`exit`, `refused`, `out`) |
| Manual check runs | the result lines `check:palette: N files, M failed`, `check:kit-boundary: ok` / `N problem(s)`, `validate:data: … N error(s)` in the session records |
| MCP and sub-agent calls | `tool_call` events in the session records by tool name (`context7::*`, `playwright::*`, `fetch::*`, `horror-kit::*`); sub-agents are the files in each session's `sub-executions/` |
| Rejections | the quoted notes in `games/dead-air/data/game.json` and `entities.json`; the review columns of the old log |

## Disclosure

Planning documents, concept art, placeholder sprites and audio (generated by Python scripts), spec seeds and code reviews were drafted with help from Krio. All application code was written with Kiro during the Submission Period.
