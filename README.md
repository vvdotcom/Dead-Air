# NIGHT STRINGER

**A found-footage horror game where the interface is the haunted object, and the open-source Horror Kit it's built on.**
Kiroween 2026 · Costume Contest

▶ **Play in your browser:** https://dead-air-production.up.railway.app/?scene=title · 🎞 **Demo video (2:54):** https://youtu.be/ZiAsNs94alU

![Exploring the parking lot through the camcorder](docs/screenshots/01-parking-lot.jpg)

Halloween night, 1996. A call on the scanner: the night guard at the Sorrel-Kane Laboratories tower stopped answering. You're a night stringer. You film what the police won't and sell it before sunrise. You go in with a VHS camcorder, and the doors lock behind you.

## Why we made it

Most horror games keep their menus safe: a clean HUD sits on top of the fear and never lies to you. We wanted the opposite. In NIGHT STRINGER every screen is something a 1996 camcorder would show (the viewfinder, the date stamp, the battery, the tape counter), and the haunting happens *to that interface*. Every spooky effect carries information you need, and some of it is false. Learning which parts of your own screen to trust is the game.

It's for horror players who want to be fooled, and, through the Horror Kit, for developers who want to make their own found-footage horror game out of JSON and a few sprites.

## The haunted interface

There are no game menus over the picture. Each effect tells you something:

| What you see | What it tells you |
|---|---|
| `! IT REACHES`, `! IT STRIKES` as viewfinder warnings | the horror's next move, so you can answer it |
| The warning shows the wrong attack, letters swap | your Nerve is low: the camera is lying to you |
| The battery blinks and the picture browns out | your light and your recording are about to stop |
| Red brackets close in, dark edges, the background zooms | it is getting closer: FAR, NEAR, CLOSE, GRAPPLED |
| Black goo on the lens after a close hit | you're too close; the footage is worth less until you wipe it |
| The REC light comes on by itself | the Static is high: something is in the room with you |
| `<< REWIND` and `PAUSE ‖` with tape bands | the tape's special moves in a fight, each with a cost |
| A floor's dying lights flicker | a horror still owns that floor; sell its tape and it goes quiet |

"Reduce flashing" in the options turns off the bursts, rolls and flicker and keeps the information as steady icons and text.

## How it plays

| ![A fight: the Temp, with the viewfinder lying](docs/screenshots/02-fight-the-temp.jpg) | ![Della takes her turn](docs/screenshots/03-della-takes-her-turn.jpg) |
|---|---|
| ![Capturing the Passenger on tape](docs/screenshots/04-capture-on-tape.jpg) | ![Rent or a power: the tape shelf](docs/screenshots/05-rent-or-a-power.jpg) |

- **Explore** the tower floor by floor: the parking lot, the lobby, the elevator and floors 2 to 5, each lit only by what still works. Search desks, lockers and briefcases for anything you can swing. Weight and two hands matter.
- **Fight through the lens.** Fights are turn based. Pick a move (advance, back off, hold, camera down, flee) and an action (attack, throw, light, shove, bandage, rewind, pause), aim at a body part and break it. Destroy the torso and it's gone. Every warning comes from the camera, and at low Nerve the camera lies.
- **Tape it instead.** Wear a horror down and record it onto a cursed tape. Inside the Passenger is Della, a girl possessed by Bathin. Capture frees her, and she fights beside you: LURE it closer, HOLD IT down, PULL you BACK. She also sees what your camera lies about.
- **Rent or a power, never both.** Back at the lab's tape shelf, sell a cursed tape to the Vendor and its floor goes quiet. Or play it into your camcorder: its eyes open on your screen and its rule is yours for the next fight.

| Floor | Horror |
|---|---|
| 1F lobby | The Dark Gnome, on the reception desk (the first fight) |
| Elevator | The Passenger (Della, possessed by Bathin) |
| 2F security | The Night Guard, Ray, still walking his rounds |
| 3F cubicles | The Temp, face down at her desk since 1979 |
| 4F sales floor | The Dial Tone, a television that looks back |
| 5F the manager's office | Hartman, who moves only when you aren't filming |

**Controls.** Walk with A/D or the arrows, **R** records, **E** uses, searches and talks, **I** opens the camera bag, **Esc** pauses. In a fight, number keys pick a move, letter keys an action, the arrows aim, and **Enter** plays the round (Della's cards are 1 to 4 on her turn).

## Built with Kiro

Kiro was used spec first, and the record of it is in [`docs/KIRO_USAGE.md`](docs/KIRO_USAGE.md), counted from `git log`, the task lists and Kiro's own session records.

- **19 specs** in [`.kiro/specs`](.kiro/specs): requirements → design → tasks. Up to 10 Nov each task was committed on its own, named after its spec and task (86 commits, listed in [`docs/KIRO_USAGE.md`](docs/KIRO_USAGE.md)). This repository was re-created from a single snapshot on 2 Dec 2026, so that commit history is not on GitHub.
- **19 steering files** in [`.kiro/steering`](.kiro/steering): always-on rules (the haunted-interface rule, IP guardrails, performance, product), rules that load only for matching files (art and palette, data, the kit boundary, saves, testing), and manual ones used as commands (`/next-spec`, `/new-horror`, `/log-kiro`).
- **7 hooks** in [`.kiro/hooks`](.kiro/hooks): schema validation of every data file, the palette check on every PNG, the kit boundary, related tests, save-format compatibility, a PostToolUse hook that checks every file Kiro writes, and an agent hook that reviews new horrors against the IP rules (off by default because it spends credits; [one run's output](docs/hooks/review-new-horror-2026-11-12.md)). 1,501 hook runs are on record; since 12 Nov each run and refusal is logged in [`.kiro/hook-runs.jsonl`](.kiro/hook-runs.jsonl).
- **MCP:** Context7 for current Phaser, Vite and MCP SDK docs (34 calls); Playwright to open the running game and look at its own screens (37 calls). Kiro also built its own server, [`tools/horror-kit-mcp`](tools/horror-kit-mcp): 12 read-only tools that answer questions about any kit game's data, assets, palette and memory cost, with 23 tests.
- **Property-based tests** (fast-check) for the tape state machine, the economy and the run's determinism. They caught a real gap: fast-check's doubles cluster near zero, so the first runs made almost no clips, and the generators were changed to tenths of a second.

Not all of the code was written in Kiro: some gameplay code (the fight scene and the combat, inventory and finisher systems, the tower's floors, Della, the tape shelf and some haunted-interface effects) was written outside Kiro with another AI assistant while Kiro was paused to save credits.

## Architecture

```mermaid
flowchart TB
  subgraph kiro[".kiro: specs, steering, hooks, MCP"]
  end
  subgraph kit["packages/horror-kit (pure TypeScript, no Phaser)"]
    run["run: reduce(state, command) → state"]
    sys["combat · tape · inventory · explore · meters · economy · save"]
    schemas["JSON schemas"]
  end
  subgraph game["games/dead-air (Phaser 4)"]
    scenes["scenes: tower, area, fight, shelf, menus"]
    stage["stage: camcorder filter, OSD, brownout"]
    data["data/*.json: every horror, floor, item and number"]
  end
  kiro -.-> kit
  kiro -.-> game
  scenes -- commands --> run
  run --> sys
  data -- validated by --> schemas
```

The kit holds the rules: plain TypeScript, a seeded RNG, every change a command through one reducer, no game names in it (a hook enforces that). The game is Phaser scenes and data. See [`packages/horror-kit/README.md`](packages/horror-kit/README.md).

The kit's themes swap the palette and the capture device:

| vhs-1996 (NIGHT STRINGER) | super8-1978 | cctv-1987 |
|---|---|---|
| ![](packages/horror-kit/themes/previews/vhs-1996__04_farmhouse.png) | ![](packages/horror-kit/themes/previews/super8-1978__04_farmhouse.png) | ![](packages/horror-kit/themes/previews/cctv-1987__04_farmhouse.png) |

## Run it from source

```bash
pnpm install
pnpm dev            # http://localhost:5173
pnpm test           # unit and property tests (Vitest, fast-check)
pnpm typecheck
pnpm build:web      # static site in games/dead-air/dist
pnpm build:mcp      # the horror-kit MCP server
```

Node 22.18+, 24 or 26+, and pnpm 12. The browser build is the one to play; a desktop build is specced (`desktop-build`) but not built yet.

The hosted build runs `pnpm validate:data && pnpm exec vite build --config games/dead-air/vite.config.ts`. `pnpm build:web` also runs `tools/scripts/check-dist.ts`, which currently stops on two findings: Ajv is in the bundle, and so are the schemas’ absolute `$id` URLs.

## Credits and license

The Hat Man, the Vanishing Hitchhiker, Bathin and the Dark Gnome come from folklore and are credited in [`docs/CREDITS.md`](docs/CREDITS.md). The tower, its people and its other horrors are invented.

Code: MIT ([`LICENSE`](LICENSE)). Art, audio, fonts and palettes: CC BY 4.0 ([`LICENSE-ASSETS.md`](LICENSE-ASSETS.md)).

*Called DEAD AIR until 10 Nov 2026; the folders and packages keep the `dead-air` name.*
