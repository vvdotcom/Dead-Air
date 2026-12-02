# The haunted interface: NIGHT STRINGER's rule for every screen

Category: **Costume Contest**: "a haunting user interface that's polished and unforgettable. Spooky design elements that enhance your app's function."
Written 10 Nov 2026 by Kiro from the human's instruction. Kiro: turn this into the always-on steering file `.kiro/steering/ui-haunting.md` and check every spec against it.

## The one rule
**The whole interface is the camcorder, and the haunting happens to the interface.** Nothing is a floating game panel; everything is something a 1996 camcorder, VCR, pager or van dashboard would show. And every spooky effect **tells the player something they need** (it is never decoration only).

## Two tests for every UI element
1. **Diegetic:** which 1996 device is showing this? (viewfinder OSD, VCR on-screen menu, tape label, pager, CB/scanner, dashboard, masking-tape label). If none, redesign it.
2. **Functional scare:** what does the spooky behaviour tell the player? If nothing, cut it or give it a meaning.

## The vocabulary (effect → what it means)
| Spooky element | Function it carries | Status |
|---|---|---|
| The tape shows what live misses: the entities, the red 1979 stamp, the tracking (live is in colour by default since 10 Nov 2026; black-and-white live is the B/W setting, `camcorder.liveMono`) | the tape shows the truth | built |
| Static overlay and bursts, tracking band | the Static meter: how haunted you are | built |
| Date stamp glitches to **1979** in red | an entity is on this stretch of tape | built (tape-core) |
| `NO SVC` in red, signal bars | you can't sell from here | built |
| Battery icon blinks; the picture browns out as it dies | battery low: light and recording about to stop | built (brownout below 15) |
| REC dot | you are filming: footage, exposure, and the Hat Man can't move | built |
| Viewfinder brackets: one fixed size, shown only while REC is lit, red while an entity is in shot (10 Nov 2026: they used to shrink at the walls) | what you are filming: what gets on tape | built |
| Rooms are black until the camera light or the house lights reach them | light = safety from the Hat Man; costs battery / house power | farmhouse-v2 |
| Blood trail visible only in light | where to go next | farmhouse-v2 |
| **The OSD lies at low Nerve**: letters swap, a false intent, a body part shown where it isn't, the clock skips | Nerve is low: treat yourself | built in the fight (false intent, scrambled box) |
| **The recorder starts itself** (REC lights with no input) | Static ≥ 80: something is in the van / room | built (area) |
| Cursed tapes in the inventory twitch, hum, and stain the slots next to them | they leak Static: sell, burn or use them | built (twitch, stain; hum to add) |
| Black goo on the lens after a close hit; wipe it (costs an action) | you're too close: footage value drops | built |
| Tape counter runs backwards during REWIND; the picture tears on PAUSE | the VHS specials and their cost | built (REWIND / PAUSE bands and labels) |
| Silence, then a sound | horror-feel: silence before every reveal | audio-mix |

## Screens and their costume
| Screen | It is… | Notes |
|---|---|---|
| Exploration | the live viewfinder | built |
| Tape view / edit bay | a VCR playing your tape on a CRT, with the VCR's own menu text | edit-bay |
| Inventory | the open camera bag on the van floor: a grid of worn compartments, items labelled with masking tape and marker; hands and camera as the top row | inventory-loot |
| Looting a container | the viewfinder zoomed on the open drawer/cabinet; `SEARCHING… 2 MIN` as OSD text with the tape counter running | inventory-loot |
| Fight | the viewfinder: the horror in frame (always whole: nearness is the background zooming, dark edges closing in and red brackets from CLOSE, never a body cut off by the frame), focus brackets on the body part you aim at, intents as OSD warnings (`! IT REACHES`), your wounds as a camcorder-style status column; attacks play out: your swing smears across the part, a hit flashes it and spatters black goo, a miss slides it aside, its hit jolts the picture at you with red edges and a static burst | combat |
| Finishers | `SP REC ●` with a 3-segment counter for CAPTURE; the picture burns white for EXORCISE | finishers |
| Title / menus | the VCR's on-screen menu over a paused, jittering frame of the farmhouse; saves are labelled cassettes on a shelf (`bg_tape_shelf`) | menus |
| Pause | VHS pause: frozen frame with pause jitter bars; `PAUSE ▮▮` | menus |
| Dawn / sale | the 6 a.m. news lower-third, or the tabloid's fax | dawn-and-endings |
| Errors, loading | `TRACKING…`, `NO TAPE`, `HEAD CLEANING` | menus |

## Polish checklist (every spec's final task)
- One bitmap font family, the dead-air-16 palette only, positions and labels from data.
- Every screen works with keyboard **and** mouse; focus is always visible (viewfinder brackets as the focus ring).
- Transitions are tape events (cut, tracking roll, pause jitter), never fades or slides.
- 60 fps on the target machine; no layout jump when numbers change width.
- "Reduce flashing" turns off bursts, rolls and jitter but keeps the information (a steady icon or text instead).
- Text is readable: 1-px K outline on anything drawn over the picture.
- A screenshot of every screen is saved by the smoke test and compared by eye with the concept frames.

## For the submission
- README and Devpost text lead with this idea: *the interface is the haunted object.*
- The 3-minute video shows, in order: live vs tape, the date stamp glitch, the dark house and the light, a fight through the viewfinder (a body part destroyed on camera, the OSD lying at low Nerve), a capture onto tape, the cursed tape twitching in the bag, the VCR menu.
