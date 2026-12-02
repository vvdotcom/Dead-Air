import { describe, expect, it } from 'vitest';
import { fixtureData } from '../__fixtures__/kit-data.ts';
import { parseSpriteManifest } from '../data/sprite-manifest.ts';
import { areaMapOf } from './area-map.ts';
import { areaLoadPlan } from './load-plan.ts';

const data = fixtureData();
data.area.areas[0]!.rooms![0]!.exits[0] = { to: 'shed' };
data.area.areas[0]!.rooms![2]!.exits[0]!.prop = 'door-up';
const mill = data.area.areas[0]!;
const sprites = parseSpriteManifest({
  sheets: {
    'test-sprite': { image: 'test-sprite.png', frameWidth: 10, frameHeight: 10, frames: 1, columns: 1, origin: { x: 0.5, y: 1 } },
    doors: { image: 'doors.png', frameWidth: 10, frameHeight: 10, frames: 1, columns: 1, origin: { x: 0.5, y: 1 } },
  },
  anims: [{ key: 'door-up', sheet: 'doors', frames: [0], frameRate: 1, repeat: -1 }],
});

describe('areaLoadPlan', () => {
  it('lists the walkable screens, entity and prop sheets, close-ups, ambience and item icons once each', () => {
    const plan = areaLoadPlan(mill, areaMapOf(mill, data), data, sprites);
    expect(plan.backgrounds).toEqual(['mill.png', 'mill_tape.png', 'loft.png', 'loft_tape.png']);
    expect(plan.sheets).toEqual(['test-sprite', 'doors']);
    expect(plan.closeUps).toEqual(['poster_live.png', 'poster_tape.png']);
    expect(plan.ambience).toEqual(['amb_loft']);
    expect(plan.icons).toEqual(['cup', 'batt', 'tape', 'flare', 'aid', 'map', 'bell']);
  });

  it('lists the standoff sheets and sounds of the lesser horrors and van visitors, and the knocks (spec standoff)', () => {
    const d = fixtureData();
    const area = d.area.areas[0]!;
    area.parking = [{ id: 'near', walkSeconds: 10, vanVisits: 'drifter', spotlight: null }, { id: 'far', walkSeconds: 60, vanVisits: 'rare', spotlight: null }];
    area.interactables![0]!.knock = { outside: 'yard', sfx: 'knock_knock', caption: 'K' };
    const plan = areaLoadPlan(area, areaMapOf(area, d), d, sprites);
    expect(plan.standoffSheets).toEqual(['test-standoff']);
    expect(plan.sfx).toEqual(['test_knock', 'knock_knock']);
    const bare = fixtureData();
    bare.area.areas[0]!.lesser = [];
    bare.area.areas[0]!.parking = [];
    expect(areaLoadPlan(bare.area.areas[0]!, areaMapOf(bare.area.areas[0]!, bare), bare, sprites)).toMatchObject({ standoffSheets: [], sfx: [] });
  });

  it("adds the area's sounds and a hotspot's (spec farmhouse-v2)", () => {
    const d = fixtureData();
    const area = d.area.areas[0]!;
    area.sfx = { fuseIn: 'fuse_click', hum: 'hum_loop' };
    area.interactables![4]!['sfx'] = 'switch_click';
    expect(areaLoadPlan(area, areaMapOf(area, d), d, sprites).sfx).toEqual(['test_knock', 'switch_click', 'fuse_click', 'hum_loop']);
  });

  it('adds the per-place standoff pictures (spec farmhouse-v2 D13)', () => {
    const d = fixtureData();
    const drifter = d.entity.entities.find((e) => e.id === 'drifter')!;
    drifter.standoffScenes = { van: { sheet: 'test-standoff-van', image: 'test_standoff_van.png', size: [800, 500], sfx: 'test_glass' } };
    const area = d.area.areas[0]!;
    const plan = areaLoadPlan(area, areaMapOf(area, d), d, sprites);
    expect(plan.standoffSheets).toEqual(['test-standoff', 'test-standoff-van']);
    expect(plan.sfx).toContain('test_glass');
  });
});
