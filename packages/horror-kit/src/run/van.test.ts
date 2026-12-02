import { describe, expect, it } from 'vitest';
import { fixtureCtx, play } from '../__fixtures__/ctx.ts';
import { changeMeter } from '../meters/meters.ts';
import type { Command } from './commands.ts';
import { deltaOf } from './preview.ts';
import { reduce } from './reducer.ts';
import { dispatch } from './run.ts';
import { makeLog, type Run } from './state.ts';

const ctx = fixtureCtx();
const toVan: Command[] = [{ type: 'pickCall', areaId: 'old-mill' }, { type: 'arrive' }, { type: 'park', spotId: 'near' }, { type: 'walkToVan' }];

function step(run: Run, cmd: Command) {
  const next = dispatch(run, cmd, ctx);
  return { next, entries: next.log.slice(run.log.length) };
}

describe('idle', () => {
  it('charges the battery and burns gas, exactly per 10 game minutes', () => {
    const run = play(ctx, toVan);
    run.state.packs[0] = 50;
    const { next, entries } = step(run, { type: 'idle', minutes: 30 });
    expect(next.state.packs[0]).toBe(80);
    // 5 gal at the start, 0.8 for the 8-mile drive, 0.3 for 30 min of idling.
    expect(next.state.meters.gas).toBe(3.9);
    expect(deltaOf(entries)).toEqual({ battery: 30, gas: -0.3, clock: 1800 });
  });

  it('holds the battery at its max', () => {
    const { next } = step(play(ctx, toVan), { type: 'idle', minutes: 10 });
    expect(next.state.packs[0]).toBe(100);
  });

  it('runs out of gas: stranded, the night ends at Dawn', () => {
    const run = play(ctx, toVan);
    run.state.meters.gas = 0.05;
    const { next } = step(run, { type: 'idle', minutes: 60 });
    expect(next.state.meters.gas).toBe(0);
    expect(next.state.phase).toBe('dawn');
    expect(next.log.some((e) => e.text.startsWith('stranded'))).toBe(true);
  });
});

describe('swaps', () => {
  it('puts the fullest other battery pack into the camera', () => {
    const run = play(ctx, toVan);
    run.state.packs = [10, 40, 90, 90];
    const { next } = step(run, { type: 'swapBattery' });
    expect(next.state.activePack).toBe(2);
    expect(next.state.packs).toEqual([10, 40, 90, 90]);
  });

  it('refuses a battery swap with one pack', () => {
    expect(step(play(ctx, toVan), { type: 'swapBattery' }).entries[0]?.kind).toBe('error');
  });

  it('puts the cassette with the most tape left into the camera', () => {
    const run = play(ctx, toVan);
    run.state.cassettes[1]!.minutesLeft = 12;
    run.state.cassettes.push({ id: 'cassette-3', minutesLeft: 25 });
    const { next } = step(run, { type: 'swapCassette' });
    expect(next.state.activeCassette).toBe('cassette-3');
  });
});

describe('tick', () => {
  it('is passive time: clock and noise decay only', () => {
    const run = play(ctx, toVan);
    run.state.meters.noise = 3;
    const { next, entries } = step(run, { type: 'tick', steps: 4 });
    expect(next.state.clockSec).toBe((run.state.clockSec ?? 0) + 16);
    expect(deltaOf(entries)).toEqual({ noise: -3, clock: 16 });
  });

  it('is refused outside Area and Van', () => {
    expect(step(play(ctx, []), { type: 'tick', steps: 1 }).entries[0]?.kind).toBe('error');
  });
});

describe('halts in the middle of a Command', () => {
  it('nerve 0 in the area drops the camera cassette and its clips and runs to the van', () => {
    let run = play(ctx, [...toVan.slice(0, 3), { type: 'record', minutes: 1, category: 'ordinary', entityId: null }]);
    expect(run.state.clips).toHaveLength(1);
    // A scare that takes the last nerve (as a road event or a standoff would).
    const state = run.state;
    const out: Parameters<typeof makeLog>[2] = [];
    changeMeter(state, 'nerve', -10, ['test#/scare'], 'scare', ctx, makeLog(state, ctx, out));
    const result = reduce(state, { type: 'note', text: 'after the scare' }, ctx);
    run = { ...run, state: result.state };
    expect(run.state.phase).toBe('van');
    expect(run.state.clips).toEqual([]);
    expect(run.state.tonight.lost).toHaveLength(1);
    expect(run.state.cassettes.map((c) => c.id)).toEqual(['cassette-2']);
    expect(run.state.activeCassette).toBeNull();
  });

  it('Static at its maximum ends the run with the static ending', () => {
    const run = play(ctx, toVan);
    const state = run.state;
    changeMeter(state, 'static', 100, ['test#/x'], 'test', ctx, makeLog(state, ctx, []));
    const result = reduce(state, { type: 'idle', minutes: 10 }, ctx);
    expect(result.state.phase).toBe('ended');
    expect(result.state.ending?.id).toBe('static');
    expect(result.state.clockSec).toBe(state.clockSec);
    expect(result.entries.find((e) => e.kind === 'time')?.numbers).toMatchObject({ steps: 0, stoppedBy: 'halt' });
  });
});
