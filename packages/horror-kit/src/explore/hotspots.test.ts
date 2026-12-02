import { describe, expect, it } from 'vitest';
import { fixtureData } from '../__fixtures__/kit-data.ts';
import { hotspotById, hotspotInReach, hotspotOf, inReach, roomHotspots } from './hotspots.ts';

const mill = fixtureData().area.areas[0]!;

describe('hotspotOf', () => {
  it('gives each kind from the data keys', () => {
    expect(hotspotById(mill, 'flare-box')).toMatchObject({ kind: 'take', pickup: 'flare', room: 'shed', bounds: [560, 200, 20, 20] });
    expect(hotspotById(mill, 'poster')).toMatchObject({ kind: 'look', inspect: { live: 'poster_live.png', tape: 'poster_tape.png' } });
    expect(hotspotById(mill, 'lamp-switch')).toMatchObject({ kind: 'use', uses: { light: 'yard' }, caption: null });
    expect(hotspotById(mill, 'crate')).toMatchObject({ kind: 'look', inspect: null, caption: { live: 'an empty crate', tape: 'a hand inside the crate' } });
    expect(hotspotById(mill, 'wheel')?.bounds).toEqual([370, 170, 60, 60]);
  });

  it('is null without a rect or circle, for tape-only things, and without a room', () => {
    expect(hotspotById(mill, 'stairs')).toBeNull();
    expect(hotspotById(mill, 'note')).toBeNull();
    expect(hotspotOf({ id: 'x', rect: [0, 0, 1, 1], live: 'thing' })).toBeNull();
    expect(hotspotOf({ id: 'x', room: 'yard', rect: [0, 0, 1, 1], live: { count: 2 } })).toBeNull();
    expect(hotspotById(mill, 'nothing')).toBeNull();
  });
});

describe('roomHotspots and reach', () => {
  it('lists a room in data order without the taken ones', () => {
    expect(roomHotspots(mill, 'yard', []).map((h) => h.id)).toEqual(['crate', 'wheel', 'lamp-switch']);
    expect(roomHotspots(mill, 'shed', ['flare-box'])).toEqual([]);
  });

  it('reach is the x span widened by reach; the nearest centre wins', () => {
    const yard = roomHotspots(mill, 'yard', []);
    const crate = yard[0]!;
    expect(inReach(crate, 84, 16)).toBe(true);
    expect(inReach(crate, 83, 16)).toBe(false);
    expect(hotspotInReach(yard, 60, 16)?.id).toBe('lamp-switch');
    expect(hotspotInReach(yard, 110, 16)?.id).toBe('crate');
    expect(hotspotInReach(yard, 250, 16)).toBeNull();
  });
});
