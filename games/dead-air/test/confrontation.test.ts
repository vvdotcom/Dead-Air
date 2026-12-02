import { beforeAll, describe, expect, it } from 'vitest';
import { deltaOf, dispatch, newRun, type Run, type RunContext } from 'horror-kit';
import { realContext } from './helpers.ts';

let ctx: RunContext;
beforeAll(async () => {
  ctx = await realContext();
});

/** Straight to the confrontation of an area (no road events, chain complete). */
function atShot(areaId: string): Run {
  let run = dispatch(newRun(1, ctx), { type: 'pickCall', areaId }, ctx);
  run.state.drive = { eventIds: [], resolved: {}, driveMinutesCut: 0 };
  for (const cmd of [{ type: 'arrive' }, { type: 'park', spotId: 'near' }, { type: 'setChainComplete', value: true }, { type: 'confront' }] as const) {
    run = dispatch(run, cmd, ctx);
  }
  run.state.meters.static = 50;
  return run;
}

function banish(areaId: string) {
  const run = atShot(areaId);
  const next = dispatch(run, { type: 'resolveConfrontation', choice: 'banish' }, ctx);
  return { next, delta: deltaOf(next.log.slice(run.log.length)) };
}

describe('the three confrontations on the real data', () => {
  it('Hat Man: default Banish -20 and the clip "The Empty Hat"', () => {
    const { next, delta } = banish('vance-farmhouse');
    expect(delta.static).toBe(-20);
    expect(delta.conscience).toBeUndefined();
    expect(next.state.clips.map((c) => c.category)).toEqual(['banish']);
  });

  it('Hunger: its own Banish -30 and Conscience +1, and no clip', () => {
    const { next, delta } = banish('reyes-maze');
    expect(delta.static).toBe(-30);
    expect(delta.conscience).toBe(1);
    expect(next.state.clips).toEqual([]);
  });

  it('Pale Walkers: default Banish -20 and the clip "Matins"', () => {
    const { next, delta } = banish('pine-hollow');
    expect(delta.static).toBe(-20);
    expect(next.state.clips.map((c) => c.category)).toEqual(['banish']);
  });

  it('Film it gives a 45 s main clip of the Hat Man; Escape adds 5 Static', () => {
    const film = dispatch(atShot('vance-farmhouse'), { type: 'resolveConfrontation', choice: 'film' }, ctx);
    expect(film.state.clips[0]).toMatchObject({ category: 'main', minutes: 0.75, entityId: 'hat-man' });
    const run = atShot('vance-farmhouse');
    const escape = dispatch(run, { type: 'resolveConfrontation', choice: 'escape' }, ctx);
    expect(deltaOf(escape.log.slice(run.log.length)).static).toBe(5);
  });
});
