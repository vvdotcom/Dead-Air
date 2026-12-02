import { describe, expect, it } from 'vitest';
import { fixtureData } from '../__fixtures__/kit-data.ts';
import { areaMapOf, MAIN_SCREEN } from './area-map.ts';
import { placementBounds, screenObjects } from './scene-objects.ts';

const data = fixtureData();
const mill = data.area.areas[0]!;
const map = areaMapOf(mill, data);

describe('screenObjects', () => {
  it('lists the interactables of rooms on the screen and the placed entities', () => {
    const ids = screenObjects(mill, map, MAIN_SCREEN, data, [], []).map((o) => o.id);
    expect(ids).toEqual(['crate', 'stairs', 'wheel', 'lamp-switch', 'flare-box', 'shade-1']);
    expect(screenObjects(mill, map, 'loft', data, [], []).map((o) => o.id)).toEqual(['note', 'radio', 'poster']);
  });

  it('drops taken interactables and reuses the output array', () => {
    const out = [screenObjects(mill, map, 'loft', data, [], [])[0]!];
    expect(screenObjects(mill, map, MAIN_SCREEN, data, ['flare-box', 'crate'], out)).toBe(out);
    expect(out.map((o) => o.id)).toEqual(['stairs', 'wheel', 'lamp-switch', 'shade-1']);
  });

  it('places an entity on its room floor by its figure: invisible live, facing the lens on tape', () => {
    const shade = screenObjects(mill, map, MAIN_SCREEN, data, [], []).find((o) => o.entity);
    expect(shade).toEqual({ id: 'shade-1', of: 'shade', entity: true, bounds: [440, 136, 20, 100], live: null, tape: { facingLens: true } });
  });
});

describe('placementBounds', () => {
  it('needs a figure', () => {
    expect(placementBounds(undefined, 10, 100)).toBeNull();
    expect(placementBounds([-2, -10, 4, 10], 10, 100)).toEqual([8, 90, 4, 10]);
  });
});
