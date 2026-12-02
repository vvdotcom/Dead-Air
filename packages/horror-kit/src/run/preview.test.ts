import { describe, expect, it } from 'vitest';
import { fixtureCtx, play, quietNight } from '../__fixtures__/ctx.ts';
import { deltaOf, preview } from './preview.ts';
import { dispatch } from './run.ts';

const ctx = fixtureCtx();

describe('preview', () => {
  it('shows the meter change a Command will log, without changing the run', () => {
    const twoNights = [...quietNight('old-mill', 'near'), { type: 'nextNight' as const }, ...quietNight('quarry', 'near'), { type: 'nextNight' as const }];
    let run = play(ctx, [...twoNights, ...quietNight('pier', 'mid').slice(0, -1)]);
    run = { ...run, state: { ...run.state, meters: { ...run.state.meters, cash: 70000 } } };
    const p = preview(run.state, { type: 'goToDawn' }, ctx);
    expect(p.accepted).toBe(true);
    expect(p.delta).toEqual({ cash: -50000 });
    expect(run.state.meters.cash).toBe(70000);
    const after = dispatch(run, { type: 'goToDawn' }, ctx);
    expect(after.state.meters.cash - run.state.meters.cash).toBe(p.delta.cash);
  });

  it('gives the reason when the Command would be refused', () => {
    const p = preview(play(ctx, []).state, { type: 'arrive' }, ctx);
    expect(p.accepted).toBe(false);
    expect(p.reason).toContain('not allowed');
  });

  it('never shows the entries of a Command that draws from the RNG', () => {
    const p = preview(play(ctx, []).state, { type: 'pickCall', areaId: 'quarry' }, ctx);
    expect(p).toMatchObject({ accepted: true, rng: true, entries: [], delta: {} });
  });
});

describe('deltaOf', () => {
  it('sums applied amounts per meter and game seconds', () => {
    const base = { night: 1, clock: null, phase: 'area', text: '', src: ['x'] };
    expect(
      deltaOf([
        { ...base, kind: 'meter', numbers: { meter: 'noise', applied: 2 } },
        { ...base, kind: 'meter', numbers: { meter: 'noise', applied: -1.5 } },
        { ...base, kind: 'time', numbers: { gameSeconds: 40 } },
        { ...base, kind: 'info', numbers: { applied: 99 } },
      ]),
    ).toEqual({ noise: 0.5, clock: 40 });
  });
});
