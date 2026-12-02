import { describe, expect, it } from 'vitest';
import { fixtureCtx, play } from '../__fixtures__/ctx.ts';
import { deltaOf } from './preview.ts';
import type { Command } from './commands.ts';
import { dispatch } from './run.ts';
import type { Run } from './state.ts';

const ctx = fixtureCtx();
const toArea: Command[] = [{ type: 'pickCall', areaId: 'old-mill' }, { type: 'arrive' }, { type: 'park', spotId: 'near' }];

function entriesOf(before: Run, after: Run) {
  return after.log.slice(before.log.length);
}

function step(run: Run, cmd: Command) {
  const next = dispatch(run, cmd, ctx);
  return { next, entries: entriesOf(run, next) };
}

describe('parking and walking', () => {
  it('walking in costs the spot walkSeconds as steps (after the 10 min drive)', () => {
    const run = play(ctx, toArea);
    expect(run.state.clockSec).toBe(600 + 10 * 4);
    expect(run.state.phase).toBe('area');
  });

  it('walking to the van and back costs the same', () => {
    const run = play(ctx, [...toArea, { type: 'walkToVan' }, { type: 'walkToArea' }]);
    expect(run.state.clockSec).toBe(600 + 3 * 40);
  });

  it('a walk that reaches clock.end ends the night at the van, in Sell', () => {
    const run = play(ctx, toArea);
    run.state.clockSec = 25200 - 8;
    const { next } = step(run, { type: 'walkToVan' });
    expect(next.state.phase).toBe('sell');
    expect(next.state.clockSec).toBe(25200);
    expect(next.state.location.kind).toBe('van');
    expect(next.log.some((e) => e.text.includes('the night is over'))).toBe(true);
  });

  it('walks to a signal spot and back, with the spot override or the default', () => {
    let run = play(ctx, toArea);
    const t0 = run.state.clockSec ?? 0;
    run = dispatch(run, { type: 'walkToSpot', where: 'tower' }, ctx);
    expect(run.state.location).toEqual({ kind: 'spot', spot: 'tower' });
    expect((run.state.clockSec ?? 0) - t0).toBe(40 * 4);
    run = dispatch(run, { type: 'walkFromSpot' }, ctx);
    run = dispatch(run, { type: 'walkToSpot', where: 'roof' }, ctx);
    expect((run.state.clockSec ?? 0) - t0).toBe(40 * 4 * 2 + 20 * 4);
    expect(run.log.at(-1)?.src).toContain('game#/signal/spotWalkSeconds');
  });
});

describe('explore', () => {
  it('costs clock time and walking noise only', () => {
    const run = play(ctx, toArea);
    const { next, entries } = step(run, { type: 'explore', minutes: 10 });
    expect((next.state.clockSec ?? 0) - (run.state.clockSec ?? 0)).toBe(600);
    expect(deltaOf(entries)).toEqual({ clock: 600 });
  });

  it('refuses minutes that are not whole steps', () => {
    const { entries } = step(play(ctx, toArea), { type: 'explore', minutes: 0.1 });
    expect(entries[0]?.kind).toBe('error');
  });
});

describe('record', () => {
  it('spends tape, battery and noise and makes a clip', () => {
    const run = play(ctx, toArea);
    const { next, entries } = step(run, { type: 'record', minutes: 2, category: 'ordinary', entityId: null });
    expect(deltaOf(entries)).toMatchObject({ tape: -2, battery: -15, clock: 120 });
    expect(next.state.clips).toEqual([
      { id: 'clip-1', category: 'ordinary', minutes: 2, entityId: null, exposure: 0, cassetteId: 'cassette-1', areaId: 'old-mill', night: 1, tapeId: 'tape-1' },
    ]);
  });

  it('entity-kept footage carries exposure per minute', () => {
    const { next } = step(play(ctx, toArea), { type: 'record', minutes: 3, category: 'entity-kept', entityId: 'shade' });
    expect(next.state.clips[0]).toMatchObject({ category: 'entity-kept', entityId: 'shade', exposure: 3 });
  });

  it('needs an entity of this area for entity-kept footage', () => {
    expect(step(play(ctx, toArea), { type: 'record', minutes: 1, category: 'entity-kept', entityId: 'lurker' }).entries[0]?.kind).toBe('error');
    expect(step(play(ctx, toArea), { type: 'record', minutes: 1, category: 'ordinary', entityId: 'shade' }).entries[0]?.kind).toBe('error');
  });

  it('stops when the battery runs out and keeps what was recorded', () => {
    const run = play(ctx, toArea);
    run.state.packs[0] = 3;
    const { next, entries } = step(run, { type: 'record', minutes: 2, category: 'ordinary', entityId: null });
    expect(next.state.clips[0]?.minutes).toBe(0.4);
    expect(next.state.cassettes[0]?.minutesLeft).toBe(29.6);
    expect(entries.some((e) => e.text.startsWith('recorded 0.4 of 2 min'))).toBe(true);
  });

  it('records only what fits on the cassette', () => {
    const run = play(ctx, toArea);
    run.state.cassettes[0]!.minutesLeft = 0.5;
    const { next } = step(run, { type: 'record', minutes: 2, category: 'ordinary', entityId: null });
    expect(next.state.clips[0]?.minutes).toBeCloseTo(7 / 15, 8);
    expect(next.state.cassettes[0]?.minutesLeft).toBeCloseTo(0.0333, 4);
  });

  it('is refused without a cassette, without tape or without battery', () => {
    for (const mutate of [
      (r: Run) => (r.state.activeCassette = null),
      (r: Run) => (r.state.cassettes[0]!.minutesLeft = 0),
      (r: Run) => (r.state.packs[0] = 0),
    ]) {
      const run = play(ctx, toArea);
      mutate(run);
      expect(step(run, { type: 'record', minutes: 1, category: 'ordinary', entityId: null }).entries[0]?.kind).toBe('error');
    }
  });
});

describe('coffee', () => {
  it('adds the item use.nerve and spends one', () => {
    const run = play(ctx, toArea);
    run.state.inventory['coffee'] = 1;
    run.state.meters.nerve = 5;
    const { next, entries } = step(run, { type: 'useItem', itemId: 'coffee' });
    expect(next.state.meters.nerve).toBe(7);
    expect(next.state.inventory['coffee']).toBe(0);
    expect(entries.find((e) => e.kind === 'meter')?.src).toEqual(['items#/items/0/use/nerve']);
    expect(step(next, { type: 'useItem', itemId: 'coffee' }).entries[0]?.kind).toBe('error');
  });

  it('refuses items without a nerve use', () => {
    const run = play(ctx, toArea);
    run.state.inventory['flare'] = 1;
    expect(step(run, { type: 'useItem', itemId: 'flare' }).entries[0]?.kind).toBe('error');
  });
});
