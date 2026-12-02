// Loot tables (spec inventory-loot, design A.3): `fixed` always drops; `rolls` picks that many entries by weight with
// the run's RNG (seeded, so a replay finds the same things). The odds of each roll are returned for the log.
import { intBelow, type RngAlgorithm } from '../core/rng.ts';
import type { LootTable } from '../data/types.ts';

export interface LootRoll {
  items: string[];
  /** One line per roll: what came up and its odds, e.g. "lighter (3 in 9)". */
  odds: string[];
  rngState: number;
}

export function rollLoot(rng: RngAlgorithm, rngState: number, table: LootTable): LootRoll {
  const items = [...(table.fixed ?? [])];
  const odds: string[] = [];
  const total = table.entries.reduce((n, e) => n + e.weight, 0);
  let state = rngState;
  for (let r = 0; r < table.rolls && total > 0; r++) {
    const step = intBelow(rng, state, total);
    state = step.state;
    let acc = 0;
    for (const e of table.entries) {
      acc += e.weight;
      if (step.value < acc) {
        if (e.item !== null) items.push(e.item);
        odds.push(`${e.item ?? 'nothing'} (${e.weight} in ${total})`);
        break;
      }
    }
  }
  return { items, odds, rngState: state };
}
