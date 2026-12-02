# Hook run: `review-new-horror` (12 Nov 2026)

The first and only run of the agent hook in [`.kiro/hooks/review-new-horror.json`](../../.kiro/hooks/review-new-horror.json).

## How it ran

- **Trigger in the file:** `PostFileSave` on `games/*/data/entities.json`. The hook is `"enabled": false` (it spends credits on every save) and was left that way.
- **This run:** the hook's prompt, word for word, given to a Kiro sub-agent (`general-task-execution`) from the chat session, as a **dry run**: report, don't edit. It was not fired by a file save. Kiro's logs show no hook has ever executed from a save in this workspace (see the journal, [Hooks](../KIRO_USAGE.md#4-hooks-what-fired)).
- **To fire it from the IDE:** set `"enabled": true` in the hook file, then save `games/dead-air/data/entities.json` in the editor (or use *Open Kiro Hook UI*). Turn it off again afterwards.

The prompt:

> entities.json changed. For each entity: check it against .kiro/steering/ip-guardrails.md (no owned characters, origin credit present, the Hunger is never called a wendigo), check it validates against packages/horror-kit/schemas/entity.schema.json, and check its sprite key exists in assets/sprites/anims.json. Report problems in a short table. Fix only missing credits or field guide text; ask before changing anything else.

## Commands it ran

| Command | Result |
|---|---|
| `pnpm -s validate:data` | `games/dead-air: 13 files, 0 error(s)`, exit 0 |
| Ajv 2020 check of `entities.json` against `entity.schema.json` (read-only script) | valid |
| Each entity's `sprite` and `anims` keys against `anims.json` sheets and anims | all 12 found |
| grep `wendigo` in `games/dead-air/data/*.json` | only the Hunger's `origin` ("Inspired by the wendigo legend of the Algonquian peoples", allowed) and its internal `creditNote` |
| grep `nightcrawler`, `slender` | one hit: the Pale Walkers' `origin` |

## Its report

| id | name | origin | field guide | sprite | ip-guardrails | CREDITS.md | problem |
|---|---|---|---|---|---|---|---|
| hat-man | Hartman | yes | yes | yes | OK (the Hat Man, not Slender Man) | yes ("The Hat Man") | CREDITS doesn't name "Hartman"; the origin holds a dated dev note |
| dark-gnome | The Dark Gnome | yes | yes | yes | OK | yes | origin holds a dev note |
| hitchhiker | The Passenger | yes | yes | yes | OK | only "The Vanishing Hitchhiker" | no credit for Bathin / the *Lesser Key of Solomon*; dev note in origin |
| hunger | The Hunger | exact wording | yes, never says wendigo | yes | OK (corn maze, no Native iconography) | yes | none |
| stuffed | The Stuffed | yes | yes | yes | OK | yes | none |
| crows | The Crows | yes | yes | yes | OK | **no row** | missing credit |
| pale-walkers | The Pale Walkers | yes | yes | yes | **ask**: the origin uses the word "nightcrawler" (the Fresno legend, but also the film's title) | yes | wording |
| congregation | The Congregation | yes | yes | yes | OK | yes | none |
| mothman | Mothman | yes | yes | yes | OK | yes | none |
| night-guard | The Night Guard | yes ("Original…") | yes | yes | OK | **no row** | missing from "Invented"; dev note in origin |
| the-temp | The Temp | yes ("Original…") | yes | yes | OK | **no row** | as above |
| dial-tone | The Dial Tone | yes ("Original…") | yes | yes | OK | **no row** | as above |

### What it would fix (credits only, in `docs/CREDITS.md`)

- Add a Folklore row: `The Passenger (Bathin) | Bathin, a duke of the Lesser Key of Solomon (17th-century grimoire) who carries travellers from place to place; the host is the Vanishing Hitchhiker of U.S. road legend | Lesser horror on Highway 9 and in the tower`.
- Add a Folklore row: `The Crows | Crows as omen birds (European and American folklore) | Lesser horror`.
- The Hat Man row: "Main horror, night A; in the tower he is R. Hartman, the manager".
- "Invented": add the Sorrel-Kane tower, the Night Guard (Ray Ortega), the Temp (Linda), the Dial Tone, Della.

### What it would ask before changing

1. Should every entity get a `fieldGuide.credit` so the origin shows in the field guide, as ip-guardrails.md asks? No field-guide screen reads `origin` today.
2. Should the Pale Walkers' origin drop the word "nightcrawler" so the film's title never reaches game text?
3. Should the dated "the human, …" notes move out of `origin` into a `note` key, leaving `origin` as a clean credit?

None of these were applied. They are yours to decide.
