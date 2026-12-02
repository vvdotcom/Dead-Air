import { beforeAll, describe, expect, it } from 'vitest';
import { dataHash, dispatch, exportRun, newRun, replay, replayFile, type Command, type Run, type RunContext } from 'horror-kit';
import { listGames, readJsonFolder } from '../../../tools/scripts/lib/load-game-data.ts';
import { nextCommand } from './driver.ts';
import { realContext } from './helpers.ts';

let ctx: RunContext;
let hash: string;
beforeAll(async () => {
  ctx = await realContext();
  const game = listGames().find((g) => g.name === 'dead-air');
  hash = dataHash(readJsonFolder(game?.dataDir ?? '').files);
});

/** Plays a whole run with the scripted player; returns the run and the Commands it sent. */
function scriptedRun(seed: number): { run: Run; inputs: Command[] } {
  let run = newRun(seed, ctx);
  const inputs: Command[] = [];
  for (let i = 0; i < 400; i++) {
    const cmd = nextCommand(run.state, ctx, i);
    if (!cmd) break;
    inputs.push(cmd);
    run = dispatch(run, cmd, ctx);
  }
  return { run, inputs };
}

describe('a scripted three-night run on the real data', () => {
  it('reaches the ending', () => {
    const { run } = scriptedRun(1996);
    expect(run.state.phase).toBe('ended');
    expect(run.state.ending).not.toBeNull();
    expect(run.state.history.length).toBeGreaterThanOrEqual(1);
  });

  it('replays to an identical log from its exported file', () => {
    const { run } = scriptedRun(1996);
    const file = JSON.parse(JSON.stringify(exportRun(run, hash))) as ReturnType<typeof exportRun>;
    const again = replay(ctx, file.seed, file.inputs);
    expect(JSON.stringify(again.log)).toBe(JSON.stringify(file.log));
    expect(JSON.stringify(again.state)).toBe(JSON.stringify(run.state));
    const checked = replayFile(ctx, file, hash);
    expect('warnings' in checked && checked.warnings).toEqual([]);
  });

  it('reports data-changed for a file made with other data', () => {
    const file = exportRun(scriptedRun(7).run, 'deadbeef');
    const result = replayFile(ctx, file, hash);
    expect('warnings' in result && result.warnings).toEqual(['data-changed']);
  });

  it('a different seed gives a different run', () => {
    expect(JSON.stringify(scriptedRun(1).run.log)).not.toBe(JSON.stringify(scriptedRun(2).run.log));
  });
});
