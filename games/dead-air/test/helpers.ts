// Test helpers on the real NIGHT STRINGER data: a RunContext and a forced RNG state.
import { intBelow, mulberry32, type RunContext } from 'horror-kit';
import { buildContext } from '../src/data/context.ts';
import { checkGameData } from '../../../tools/scripts/lib/check-game-data.ts';
import { listGames } from '../../../tools/scripts/lib/load-game-data.ts';

export async function realContext(): Promise<RunContext> {
  const game = listGames().find((g) => g.name === 'dead-air');
  if (!game) throw new Error('games/dead-air not found');
  const result = await checkGameData(game);
  if (!result.data) throw new Error(`data errors: ${JSON.stringify(result.errors)}`);
  return buildContext(result.data);
}

/** An RNG state whose next roll on `odds` gives the wanted result. */
export function rngStateFor(odds: number, success: boolean): number {
  for (let s = 0; s < 10000; s++) {
    if (intBelow(mulberry32, s, 100).value < odds === success) return s;
  }
  throw new Error('no RNG state found');
}
