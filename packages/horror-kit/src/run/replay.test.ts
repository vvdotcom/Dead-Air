import { describe, expect, it } from 'vitest';
import { fixtureCtx, play, quietNight, roadEvents } from '../__fixtures__/ctx.ts';
import type { Command } from './commands.ts';
import { exportRun, replay, replayFile, runFileProblem } from './replay.ts';

const ctx = fixtureCtx(roadEvents(2));
const cmds: Command[] = [
  { type: 'pickRider', id: 'pal' },
  { type: 'buy', key: 'coffee', qty: 1 },
  { type: 'pickCall', areaId: 'old-mill' },
  { type: 'chooseOption', eventId: 'flat-tyre', index: 0 },
  { type: 'arrive' },
  ...quietNight('quarry', 'near'),
];

describe('exportRun and replay', () => {
  it('replaying the inputs gives the same log and snapshots', () => {
    const run = play(ctx, cmds, 31);
    const file = exportRun(run, 'abcd1234');
    expect(file).toMatchObject({ format: 1, seed: 31, dataHash: 'abcd1234' });
    const again = replay(ctx, file.seed, file.inputs);
    expect(JSON.stringify(again.log)).toBe(JSON.stringify(file.log));
    expect(JSON.stringify(again.snapshots)).toBe(JSON.stringify(file.snapshots));
  });

  it('the exported file is plain JSON', () => {
    const file = exportRun(play(ctx, cmds, 2), 'x');
    expect(JSON.parse(JSON.stringify(file))).toEqual(file);
  });

  it('replayFile warns when the data changed, and still runs', () => {
    const file = exportRun(play(ctx, cmds, 3), 'old');
    const result = replayFile(ctx, file, 'new');
    expect('warnings' in result && result.warnings).toEqual(['data-changed']);
    expect('log' in result && result.log.length).toBe(file.log.length);
    const same = replayFile(ctx, file, 'old');
    expect('warnings' in same && same.warnings).toEqual([]);
  });

  it('refuses a file that is not a run log', () => {
    expect(runFileProblem({ format: 2 })).toContain('unknown format');
    expect(runFileProblem({ format: 1, seed: 1.5, inputs: [], dataHash: 'x' })).toContain('seed');
    expect(replayFile(ctx, 'nope', 'x')).toEqual({ error: 'not a JSON object' });
  });
});
