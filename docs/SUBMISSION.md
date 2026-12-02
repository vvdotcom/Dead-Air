# Submission kit (Kiroween 2026)

Everything needed for the Devpost page and the demo video. Fill the brackets as the build progresses.

## Category

**Costume Contest** (a spooky interface). Also eligible for the overall prizes.

Why it fits: the whole interface is the costume. The UI is a 1996 VHS camcorder (date stamp and all), a brick cellphone with no service, a van dashboard and an edit bay, and the scare *is* an interface trick: what the viewfinder shows live versus what the tape shows on playback.

## Judging criteria → where we score

| Criterion | What we show | Proof in the repo |
|---|---|---|
| **Potential value / Impact** | An open-source horror game *and* the kit to make your own: palette renderer, VHS layers, HUD components, live/tape engine, standoff and shot systems, JSON schemas. A second game built with zero new code. | `packages/horror-kit`, `games/home-movies`, three themes |
| **Implementation / Kiro usage** | Spec-driven from the first commit; steering holds the art, data, IP, kit-boundary, save and performance rules; hooks validate data, enforce the palette, the kit boundary and save compatibility on every save; **Kiro built its own MCP server** (horror-kit) and then used it for every asset key and number, plus Context7 for docs, Playwright to look at its own screens and Fetch for folklore sources. Ships as a web link and a Windows installer, runs at 60 fps on a 4 GB laptop. | `.kiro/`, `docs/KIRO_USAGE.md`, `tools/horror-kit-mcp`, `apps/desktop` |
| **Quality of the idea / Innovation** | "The tape always tells the truth": puzzles solved by comparing live and tape. You never fight; you film or stand off. | GDD §2, §5 |
| **Design** | A strict 16-colour, 1-px HUD look, consistent across every screen, with diegetic UI | `docs/ART_BIBLE.md`, concept frames |
| **Presentation** | 3-minute video opening on the live/tape reveal | script below |

## Devpost write-up (draft)

**Tagline:** *A found-footage horror game where the tape always tells the truth, and the open-source kit to make your own.*

**Inspiration.** Late-night local news and tabloid TV in the 90s, camcorder footage nobody could explain, and American road legends: the Hat Man, Mothman, the vanishing hitchhiker. We wanted horror where your only weapon is a camera, and where looking is the risk.

**What it does.** You're a freelance night stringer in 1996 with a beat-up cargo van, a VHS camcorder and a cellphone that never has signal. Over three nights you answer three calls: a farmhouse where the Hat Man moves only when you stop filming, a corn maze where the Hunger hunts the sound of your tape motor, and a ruined mission where the Pale Walkers exist only inside your viewfinder. Live, the world lies. On tape, it doesn't. You film, go back to the van, scrub the tape in the edit bay, and find the fifth door, the burned fuse, the path the scarecrows point to. Then you decide: sell it to the local news for rent money, sell it to a national tabloid show for four times as much (and let the whole country see it), or burn it and lower the Static that's starting to show up on every tape. [N] endings.

**How we built it.** Kiro, spec first. [N] specs (tape-core, standoff, viewfinder-shot, edit-bay, van-hq, three areas...), [N] steering files (art rules, IP guardrails, kit boundary...), [N] hooks that validate every data file against the kit's JSON schemas, keep every PNG on the 16-colour palette, and stop NIGHT STRINGER content from leaking into the kit. Phaser 4 + TypeScript + Vite, shipped as a web build and an Electron desktop app (Windows installer + portable exe); the kit's systems are plain TypeScript with [N] unit and property tests.

**The kit.** `packages/horror-kit` has no NIGHT STRINGER in it. Themes swap the palette and the capture device (VHS 1996, Super 8 1978, CCTV 1987). Entities are JSON with a rule type. `games/home-movies` is a one-night game made from the kit with only data and art: [describe].

**Challenges.** [Fill: e.g. making the live/tape split deterministic so the same input replays the same tape.]

**What we're proud of.** The moment the playback shows ten people where the viewfinder showed five.

**What's next.** More capture themes, a level editor that writes the JSON, community horrors.

## Video script (3:00)

| Time | Shot | Voice-over / on screen |
|---|---|---|
| 0:00–0:15 | Live viewfinder at the diner crash, 5 people. Hard cut to playback: 10 people facing the lens, the Hat Man beside the camera. `sting_reveal`. | Title card: **NIGHT STRINGER. The tape always tells the truth.** |
| 0:15–0:35 | Key art, then the van at dusk: park, pack, pick Rosa. | "1996. You sell the night to the morning news, or to the tabloids. Your only weapon is a camcorder." |
| 0:35–1:05 | Farmhouse: walk the hall live (4 doors), edit bay frame-step (5 doors), go back, walk to it recording backwards. | "Live lies. The tape doesn't. Every puzzle is the difference between them." |
| 1:05–1:25 | Standoff with the Black-Eyed Kids: intent shown, TALK, Hold drops, they leave. | "You never fight. Lesser horrors are standoffs. Make them leave." |
| 1:25–1:50 | The nursery shot: framing the Hat Man, battery flicker, he steps closer; pull the cord (banish). | "Main horrors are shots. Keep him in frame. Don't blink." |
| 1:50–2:10 | Maze (noise meter, frost, record between breaths) and forest (peek in the viewfinder). Quick cuts. | "Every horror breaks a different rule of filming." |
| 2:10–2:30 | Edit bay: sell vs burn, Static meter rises, red eyes in the back window. | "Sell the footage, make rent. The more you sell, the more it sees you." |
| 2:30–2:50 | The kit: theme swap (VHS → Super 8 → CCTV) on the same frame; `home-movies` running; `.kiro/` tree, a hook firing on save. | "Open source, with the kit: palette, VHS layers, HUD, live/tape engine. Built spec-first with Kiro." |
| 2:50–3:00 | Ending card. Repo URL. | "NIGHT STRINGER. Don't stop recording." |

Recording tips: capture at 1280×720 and upscale 2× with nearest-neighbour in the editor; record game audio directly; show real gameplay, no mock-ups.

## Checklist

- [ ] Public GitHub repo, MIT license visible in About, `/.kiro` at the root and not ignored
- [ ] Live URL (static host) that runs on desktop Chrome/Firefox/Safari
- [ ] Video ≤ 3 minutes, public on YouTube/Vimeo
- [ ] `docs/KIRO_USAGE.md` filled with real entries and commit links
- [ ] Disclosure line in README (already there)
- [ ] Category chosen: Costume Contest
- [ ] Screenshots: key art, live vs tape, standoff, shot, edit bay, field guide
- [ ] Submit before Dec 4, 2026, 2:00 PM PT (confirm on the official rules page)

## Downloads (fill in at release)

| | Link |
|---|---|
| Play in the browser | [web build URL] |
| Windows installer | [GitHub Release] `NIGHT STRINGER Setup <version>.exe` |
| Windows portable (no install) | [GitHub Release] `NIGHT STRINGER <version> Portable.exe` |
| macOS / Linux | [GitHub Release] `.dmg` / `.AppImage` (if built) |

**Note for judges (unsigned build):** Windows may show "Windows protected your PC": click **More info → Run anyway**. On macOS, right-click the app → **Open**. The web link needs nothing. Saves stay on your computer.
