import { describe, expect, it } from 'vitest';
import { fixtureCtx, play } from '../__fixtures__/ctx.ts';
import type { Command } from './commands.ts';
import { deltaOf } from './preview.ts';
import { dispatch } from './run.ts';
import type { Run } from './state.ts';

const ctx = fixtureCtx();
const toShot = (areaId: string, spotId: string): Command[] => [
  { type: 'pickCall', areaId },
  { type: 'arrive' },
  { type: 'park', spotId },
  { type: 'setChainComplete', value: true },
  { type: 'confront' },
];

function resolve(run: Run, choice: 'film' | 'banish' | 'escape') {
  const next = dispatch(run, { type: 'resolveConfrontation', choice }, ctx);
  return { next, entries: next.log.slice(run.log.length) };
}

describe('Film it', () => {
  it('adds a main clip of durationSeconds / 60, marks the area done and the entity stronger, then walks to the van', () => {
    const { next, entries } = resolve(play(ctx, toShot('old-mill', 'near')), 'film');
    expect(next.state.clips).toEqual([
      { id: 'clip-1', category: 'main', minutes: 0.75, entityId: 'shade', exposure: 0, cassetteId: 'cassette-1', areaId: 'old-mill', night: 1 },
    ]);
    expect(next.state.areas['old-mill']).toBe('done');
    expect(next.state.flags.stronger).toEqual(['shade']);
    expect(next.state.phase).toBe('van');
    expect(deltaOf(entries)).toEqual({ clock: 40 });
  });
});

describe('Banish', () => {
  it('uses the default Static and adds the named banish clip', () => {
    const { next, entries } = resolve(play(ctx, toShot('old-mill', 'near')), 'banish');
    // Static starts at 0, so the -20 is held at the minimum; the source still names the default.
    const s = entries.find((e) => e.kind === 'meter' && e.numbers['meter'] === 'static');
    expect(s?.src).toContain('game#/confrontation/banishDefault/static');
    expect(s?.numbers).toMatchObject({ requested: -20, applied: 0, clampedBy: 'min' });
    expect(next.state.clips.map((c) => c.category)).toEqual(['banish']);
    expect(next.state.banishes).toBe(1);
  });

  it("uses the entity's own Static and Conscience, and no clip when clip is null", () => {
    const run = play(ctx, toShot('quarry', 'near'));
    run.state.meters.static = 50;
    const { next, entries } = resolve(run, 'banish');
    expect(deltaOf(entries)).toMatchObject({ static: -30, conscience: 1 });
    expect(next.state.clips).toEqual([]);
  });
});

describe('Escape', () => {
  it('adds the escape Static, loses the area and keeps earlier clips', () => {
    const run = play(ctx, [
      { type: 'pickCall', areaId: 'old-mill' },
      { type: 'arrive' },
      { type: 'park', spotId: 'near' },
      { type: 'record', minutes: 1, category: 'ordinary', entityId: null },
      { type: 'setChainComplete', value: true },
      { type: 'confront' },
    ]);
    const { next, entries } = resolve(run, 'escape');
    expect(deltaOf(entries)).toMatchObject({ static: 5 });
    expect(next.state.areas['old-mill']).toBe('lost');
    expect(next.state.clips).toHaveLength(1);
  });
});

describe('lesser horrors and van visits', () => {
  it('a lesser horror with a standoff opens one; one without is refused', () => {
    const run = play(ctx, toShot('old-mill', 'near').slice(0, 3));
    const opened = dispatch(run, { type: 'triggerLesser', entityId: 'drifter' }, ctx);
    expect(opened.state.pendingStandoff).toMatchObject({ entityId: 'drifter', where: 'area', source: 'area' });
    expect(dispatch(run, { type: 'triggerLesser', entityId: 'shade' }, ctx).log.at(-1)?.kind).toBe('error');
  });

  it('the van visit comes from the parking spot', () => {
    const near = play(ctx, [...toShot('old-mill', 'near').slice(0, 3), { type: 'walkToVan' }, { type: 'vanVisit' }]);
    expect(near.state.pendingStandoff).toMatchObject({ entityId: 'drifter', where: 'van', source: 'van' });
    const far = play(ctx, [...toShot('old-mill', 'far').slice(0, 3), { type: 'walkToVan' }, { type: 'vanVisit' }]);
    expect(far.log.at(-1)?.kind).toBe('error');
  });
});
