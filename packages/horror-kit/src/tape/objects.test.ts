import { describe, expect, it } from 'vitest';
import { fixtureData } from '../__fixtures__/kit-data.ts';
import { circleBounds, intersects, isRect, sameRect, union } from './geometry.ts';
import { boundsOf, isInteractive, liveView, objectFromInteractable, objectsFromArea, presentAt, tapeState, tapeView, toState } from './objects.ts';
import type { SceneObject } from './types.ts';

const mill = fixtureData().area.areas[0]!;
const byId = (id: string): SceneObject => {
  const o = objectsFromArea(mill).find((x) => x.id === id);
  if (!o) throw new Error(id);
  return o;
};

describe('geometry', () => {
  it('intersects only with a positive overlap', () => {
    expect(intersects([0, 0, 10, 10], [5, 5, 10, 10])).toBe(true);
    expect(intersects([0, 0, 10, 10], [10, 0, 5, 5])).toBe(false);
    expect(intersects([0, 0, 10, 10], [0, 20, 5, 5])).toBe(false);
    expect(intersects([0, 0, 0, 0], [0, 0, 5, 5])).toBe(false);
  });

  it('builds circle boxes and unions', () => {
    expect(circleBounds([10, 20, 5])).toEqual([5, 15, 10, 10]);
    expect(circleBounds([1, 2])).toBeNull();
    expect(union([])).toBeNull();
    expect(union([[0, 0, 10, 10], [20, 5, 5, 20]])).toEqual([0, 0, 25, 25]);
    expect(sameRect([1, 2, 3, 4], [1, 2, 3, 4])).toBe(true);
    expect(sameRect([1, 2, 3, 4], [1, 2, 3, 5])).toBe(false);
  });

  it('recognises rects', () => {
    expect(isRect([1, 2, 3, 4])).toBe(true);
    expect(isRect([1, 2, 3])).toBe(false);
    expect(isRect([1, 2, -3, 4])).toBe(false);
    expect(isRect(null)).toBe(false);
  });
});

describe('dual-state objects from area data', () => {
  it('turns strings into descriptions and copies objects', () => {
    expect(toState('an empty crate')).toEqual({ text: 'an empty crate' });
    const src = { count: 3 };
    const copy = toState(src);
    expect(copy).toEqual({ count: 3 });
    expect(copy).not.toBe(src);
    expect(toState(7)).toEqual({ text: '7' });
  });

  it('keeps live and tape states (Req 1.1)', () => {
    expect(byId('crate')).toEqual({
      id: 'crate',
      of: 'crate',
      entity: false,
      bounds: [100, 100, 40, 40],
      live: { text: 'an empty crate' },
      tape: { text: 'a hand inside the crate' },
    });
  });

  it('uses the live state on tape when there is no tape state (Req 1.2)', () => {
    const sw = byId('lamp-switch');
    expect(sw.live).toEqual({});
    expect(sw.tape).toBeNull();
    expect(tapeState(sw)).toEqual({});
    expect(tapeView([sw], 0).map((v) => v.state)).toEqual([{}]);
  });

  it('makes tape-only objects invisible and not interactive live (Req 1.3)', () => {
    const note = byId('note');
    expect(note.live).toBeNull();
    expect(liveView([note], 0)).toEqual([]);
    expect(isInteractive(note, 0)).toBe(false);
    expect(tapeView([note], 0)).toEqual([{ id: 'note', of: 'note', entity: false, state: { text: 'GET OUT' }, bounds: null }]);
  });

  it('takes bounds from rect, circle, or the union of the state rects', () => {
    expect(byId('wheel').bounds).toEqual([370, 170, 60, 60]);
    expect(byId('stairs').bounds).toEqual([200, 100, 110, 20]);
    expect(byId('note').bounds).toBeNull();
    expect(boundsOf({ id: 'x', rect: null })).toBeNull();
  });

  it('gives the live and tape views at a game time (Req 1.4)', () => {
    const ghost: SceneObject = { id: 'g1', of: 'shade', entity: true, bounds: [0, 0, 5, 5], live: null, tape: { facingLens: true }, window: [10, 20] };
    const crate = byId('crate');
    expect(presentAt(ghost, 9.9)).toBe(false);
    expect(presentAt(ghost, 10)).toBe(true);
    expect(presentAt(ghost, 20)).toBe(false);
    expect(liveView([crate, ghost], 15).map((v) => v.id)).toEqual(['crate']);
    expect(tapeView([crate, ghost], 15).map((v) => [v.id, v.state])).toEqual([
      ['crate', { text: 'a hand inside the crate' }],
      ['g1', { facingLens: true }],
    ]);
    expect(tapeView([crate, ghost], 25).map((v) => v.id)).toEqual(['crate']);
    expect(isInteractive(crate, 15)).toBe(true);
  });

  it('handles an area without interactables', () => {
    expect(objectsFromArea(fixtureData().area.areas[1]!)).toEqual([]);
    expect(objectFromInteractable({ id: 'only-live', live: 'x' }).tape).toBeNull();
  });
});
