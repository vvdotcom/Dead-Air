# Start here

This folder is a ready-to-open Kiro workspace for **NIGHT STRINGER** (Kiroween 2026, Costume Contest category) and its **Horror Kit**. It contains the design, the data, every asset, steering, six seeded specs, six hooks and four MCP servers. It contains **no application code**: Kiro writes all of it.

## What's inside

| Path | What |
|---|---|
| `docs/GDD.md` | The game design: Halloween 1996, 3 nights, live vs tape, standoffs, shots, the van, two buyers, NO SERVICE, endings |
| `docs/ART_BIBLE.md`, `docs/ASSETS.md` | The look, the palette, and an index of every asset |
| `docs/SUBMISSION.md` | Devpost write-up draft, judging-criteria map, 3-minute video script, checklist |
| `docs/SPEC_QUEUE.md` | The 24 specs in build order |
| `games/dead-air/data/` | All design numbers as JSON (validated against the kit schemas) |
| `games/dead-air/assets/` | 16 concept frames, 19 backgrounds (areas in live + tape versions, the attic, the van's dash and back, the motel), 5 standoff scenes, 5 road event cards, 5 ending cards, 6 clue close-ups, 17 inventory items, 7 edit-bay/TV parts, 25 sprite sheets with 49 animations (+ GIF previews), SVG HUD and 21 icons, 2 bitmap fonts, the palette, 65 sounds incl. 3 music cues |
| `packages/horror-kit/` | Schemas, three themes (VHS 1996, Super 8 1978, CCTV 1987), the kit README (code comes from Kiro) |
| `.kiro/` | 17 steering files, 6 specs (`tape-core`, `standoff`, `horror-kit-mcp`, `desktop-build`, `save-load`, `menus`), 6 hooks, 4 MCP servers (Context7, Playwright, Fetch, and the horror-kit server Kiro builds) |
| `games/dead-air/assets/icon/` | App icon (png, ico, icns) and installer art |
| `games/dead-air/schemas/`, `test/fixtures/` | The save-state schema and a sample save |

## 1. Open it in Kiro

1. Unzip. On a Mac, `.kiro` is hidden; press **Cmd + Shift + .** in Finder to see it.
2. In Kiro: **File → Open Folder → `dead-air`**.
3. Check the Kiro panel: 17 steering files, 6 specs, 6 hooks, and under MCP: context7, playwright and fetch connected (horror-kit stays disabled until spec 0b builds it).

## 2. First message in Kiro chat

> Read `.kiro/steering/product.md`, `docs/GDD.md` and `docs/SPEC_QUEUE.md`. Create a feature spec named `workspace` for row 0 of the spec queue: requirements, then design, then tasks. It must set up the pnpm workspace (`packages/horror-kit`, `games/dead-air`), strict TypeScript, Vite with `base: './'` + Phaser 4 (look up the current version and API with Context7; don't use Phaser 3 examples), Vitest, Ajv, the npm scripts in the "Hook script contract" in `tech.md` (stubs are fine for the ones whose specs come later), and a Boot scene that loads `assets/sprites/anims.json`, `assets/audio/audio.json` and `assets/backgrounds/bg_highway.png` and plays `player-walk` on screen. Keep tasks small. Stop after tasks.md so I can review it.

Run the tasks one at a time and review each diff. Then:

> Open `.kiro/specs/tape-core/`. Its requirements.md is approved. Generate design.md and tasks.md following the steering files, especially `kit-boundary.md` and `testing.md`. Stop after tasks.md.

## 3. After that

- **`/next-spec`** drafts the next spec from `docs/SPEC_QUEUE.md` and stops for review.
- **`/new-horror <name> <kind> <rule-type>`** adds a horror using only data (proves the kit).
- **`/log-kiro`** adds a row to `docs/KIRO_USAGE.md`. Do it after every spec; judges read it.

**Then build the tools Kiro will lean on:** `horror-kit-mcp` (Kiro builds its own MCP server and switches it on) and `desktop-shell` (so every milestone can be tried as a Windows `.exe`).

**Aim for a vertical slice first:** workspace → horror-kit-mcp → desktop-shell → tape-core → render-palette → meters → exploration → area-farmhouse → edit-bay. That's one playable night with the core scare. Then standoff, shot, van, the loop, and the other two areas.

## Hooks

- **Command hooks are on** (`validate-data`, `palette-check`, `kit-boundary`, `test-related`, `save-format-guard`). They run `npm run --if-present <script>`, so they do nothing until Kiro adds the scripts. They cost no credits.
- **The agent hook is off** (`review-new-horror`) because agent hooks spend credits. Turn it on when your 4,000 credits arrive.

## Do today, outside Kiro (free)

- [ ] Create the public GitHub repo, choose MIT in About, push this folder as the first commit. **Never** add `.kiro` to `.gitignore`.
- [ ] Install Node 22 LTS or newer and pnpm (`npm install -g pnpm`).
- [ ] Install `uv` (for the Fetch MCP server): see docs.astral.sh/uv. Optional; skip if you don't want folklore lookups.
- [ ] The Playwright MCP downloads a browser the first time; let it.
- [ ] Open `games/dead-air/assets/sprites/previews/` and the concept frames; note anything you want changed before Kiro starts building screens.
- [ ] Request the 4,000 Kiro credits (deadline Dec 1, 12:00 PM PT).
- [ ] Confirm the submission deadline and category rules on the official Kiroween rules page.

## Keep as you go

- `/log-kiro` after every spec.
- The disclosure line is already in `README.md`. Keep it.

## Shipping a playable build

- **Web:** `pnpm build:web`, then host `games/dead-air/dist` (GitHub Pages or itch.io HTML). This is the link judges click.
- **Windows:** push a tag like `v0.1.0`; the release workflow builds `NIGHT STRINGER Setup 0.1.0.exe` and `NIGHT STRINGER 0.1.0 Portable.exe` on GitHub's Windows runner and attaches them to the Release. Locally on Windows: `pnpm dist:win`.
- Saves are local only (desktop: the user-data folder; web: the browser's storage). Nothing goes to a cloud.
