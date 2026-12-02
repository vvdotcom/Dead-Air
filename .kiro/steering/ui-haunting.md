---
inclusion: always
---

# The haunted interface (Costume Contest rule; full text: docs/UI_HAUNTING.md)

Written by Krio from the human's instruction (10 Nov 2026). Check every spec and every UI change against it.

## The one rule
**The whole interface is the camcorder, and the haunting happens to the interface.** Nothing is a floating game panel: everything is something a 1996 camcorder, VCR, pager or van dashboard would show. Every spooky effect **tells the player something** (never decoration only).

## Two tests for every UI element
1. **Diegetic:** which 1996 device shows this (viewfinder OSD, VCR menu, tape label, pager, dashboard, masking tape)? If none, redesign it.
2. **Functional scare:** what does the spooky behaviour tell the player? If nothing, cut it or give it a meaning.

## The vocabulary (effect → what it means)
| Effect | Meaning | Where |
|---|---|---|
| The tape shows what live misses (entities, the 1979 stamp, tracking); live is in colour, B/W is a setting (`camcorder.liveMono`) | the tape shows the truth | camcorder |
| Static overlay, bursts, tracking band | the Static meter | camcorder |
| Date stamp glitches to 1979 in red | an entity is on this stretch of tape | tape-core |
| `NO SVC` in red | you can't sell from here | OSD |
| Rooms black until a light reaches them | light = safety, costs battery or house power | farmhouse-v2 |
| Blood trail only in the light | where to go next | farmhouse-v2 |
| `SEARCHING... 2 MIN` before a drawer shows its contents | time and Noise are being spent | bag (area-bag.ts) |
| Cursed tapes twitch in their slot and stain the cells around them | they leak Static: sell, burn or use them | bag |
| Focus ring = viewfinder corner brackets (bag cells, aimed body part); in the area one fixed-size frame, only while REC, red while an entity is in shot | what you are pointing the lens / hand at | bag, fight, area |
| The fight picture: the horror always whole in frame; nearer = background zoom, dark edges, red brackets; attacks animate (smear, flash, goo, recoil / dodge, a red jolt when it hurts you) | the range and what each turn did | fight |
| `IT SHOWS` box scrambles its letters at low Nerve | Nerve is low: what you see may be a lie | fight |
| Black goo on the lens after a STRIKE; WIPE costs an action | you are too close: aim -10%, footage halved | fight |
| `<< REWIND` / `PAUSE ||` with tape bands | the VHS special that was spent | fight |
| `SP REC` with three segments | a capture in progress | fight |
| The picture burns white | an exorcism | fight |
| `POSSESSED n`, the picture torn into static | the spirit is in you: no footage, its powers, its cost | fight |
| The picture browns out (one step darker) for a blink, more often as it dies | the battery is nearly dead | camcorder (stage/brownout.ts) |
| REC lights by itself and the camera records for a few seconds | Static is at 80+: something is using your camera | area (scenes/ghost-rec.ts) |
| Silence, then a sound | a reveal is coming | audio |

## Still to build (keep these in mind)
The VCR title menu and saves as labelled cassettes; pause as a VHS pause frame; errors and loading as `TRACKING...` / `HEAD CLEANING`.

## Polish checklist (every spec's last task)
- One bitmap font family, the dead-air-16 palette only, hard pixels (no partial alpha), positions and labels from data.
- Keyboard **and** mouse on every screen; focus always visible (the viewfinder brackets).
- Transitions are tape events (cut, tracking roll, pause jitter), never fades or slides.
- 60 fps; nothing jumps when a number changes width; text over the picture has a 1-px K outline.
- "Reduce flashing" turns bursts, rolls and jitter into a steady icon or text, keeping the information.
- The smoke test saves a screenshot of every screen.
