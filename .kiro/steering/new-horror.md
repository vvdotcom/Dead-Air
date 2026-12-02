---
inclusion: manual
---

# /new-horror <name> <kind> <rule-type>

Add a horror to a game using only the kit (this is how we prove the kit is reusable).

1. Check `ip-guardrails.md`. If the name is an owned character, stop and suggest a folklore alternative.
2. Add an entry to the game's `data/entities.json` that validates against `entity.schema.json`: `origin` credit, `rule`, and either `shot` (main) or `standoff` (lesser), and a `fieldGuide` entry.
3. If no sprite exists, add a placeholder sheet entry to `anims.json` pointing at `placeholder-silhouette` and list the art needed in `docs/ASSETS.md` under "Wanted".
4. Run `npm run validate:data` and the kit tests. Don't touch kit code unless the rule type is new (then follow `kit-boundary.md`).
5. Add a line to `docs/KIRO_USAGE.md`.
