// A rider who knows the road (riders skill.road.foresee): the preview at dusk is the drive's real draw.
import { describe, expect, it } from 'vitest';
import { fixtureCtx, play, roadEvents } from '../__fixtures__/ctx.ts';
import type { KitData } from '../data/types.ts';
import { eligibleEvents, eventHorrors, previewRoad, roadSeer } from './deck.ts';

const seer = (d: KitData): void => {
  roadEvents(2)(d);
  d.riders.riders.push({ id: 'wren', name: 'Wren', role: 'Walker', skill: { road: { foresee: true } }, leavesIf: 'sell-her-tape', line: 'I know it.' });
};
const ctx = fixtureCtx(seer);

describe('a rider who knows the road', () => {
  it('is along only when she rides or is in the party', () => {
    expect(roadSeer(play(ctx, []).state, ctx.data)).toBeNull();
    const riding = play(ctx, [{ type: 'pickRider', id: 'wren' }]).state;
    expect(roadSeer(riding, ctx.data)?.id).toBe('wren');
    const recruited = { ...play(ctx, []).state, recruited: ['wren'] };
    expect(roadSeer(recruited, ctx.data)?.id).toBe('wren');
    expect(roadSeer({ ...recruited, ridersLeft: ['wren'] }, ctx.data)).toBeNull();
  });

  it('the preview at dusk is exactly what the drive draws, for any seed', () => {
    for (const seed of [1, 2, 3, 7, 42, 99]) {
      const dusk = play(ctx, [{ type: 'pickRider', id: 'wren' }], seed);
      const preview = previewRoad(dusk.state, ctx.data, ctx.rng).map((e) => e.id);
      const drive = play(ctx, [{ type: 'pickRider', id: 'wren' }, { type: 'pickCall', areaId: 'old-mill' }], seed);
      expect(preview.length).toBeGreaterThan(0);
      expect(drive.state.drive?.eventIds).toEqual(preview);
      // Peeking changes nothing.
      expect(dusk.state.rngState).toBe(play(ctx, [{ type: 'pickRider', id: 'wren' }], seed).state.rngState);
    }
  });

  it('names the road when the drive starts', () => {
    const run = play(ctx, [{ type: 'pickRider', id: 'wren' }, { type: 'pickCall', areaId: 'old-mill' }]);
    const line = run.log.find((e) => e.numbers['foresee'] !== undefined);
    expect(line?.text.startsWith('Wren knows the road: ')).toBe(true);
    expect(line?.src[0]).toBe('riders#/riders/2/skill/road/foresee');
    expect(play(ctx, [{ type: 'pickCall', areaId: 'old-mill' }]).log.some((e) => e.numbers['foresee'] !== undefined)).toBe(false);
  });

  it('there is nothing to preview once the drive is on', () => {
    const drive = play(ctx, [{ type: 'pickRider', id: 'wren' }, { type: 'pickCall', areaId: 'old-mill' }]);
    expect(previewRoad(drive.state, ctx.data, ctx.rng)).toEqual([]);
  });
});

describe('an exorcised horror is off the road', () => {
  it('its road event is never drawn again', () => {
    const all = (s: ReturnType<typeof play>['state']): string[] => eligibleEvents(s, ctx.data).map((e) => e.id);
    const before = play(ctx, []).state;
    const bringers = ctx.data.events.roadEvents.filter((e) => eventHorrors(e).includes('drifter')).map((e) => e.id);
    expect(bringers.length).toBeGreaterThan(0);
    expect(all(before)).toEqual(expect.arrayContaining(bringers));
    const after = { ...before, exorcised: ['drifter'] };
    for (const id of bringers) expect(all(after)).not.toContain(id);
  });
});
