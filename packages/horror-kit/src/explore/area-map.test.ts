import { describe, expect, it } from 'vitest';
import { fixtureData } from '../__fixtures__/kit-data.ts';
import type { Area } from '../data/types.ts';
import { AreaMapError, areaMapOf, buildAreaMap, exitInReach, MAIN_SCREEN, roomAt, spanOf } from './area-map.ts';

const data = fixtureData();
const mill = data.area.areas[0] as Area;
const map = areaMapOf(mill, data);
const SCREEN = [0, 0, 640, 360] as const;
const copy = (): Area => JSON.parse(JSON.stringify(mill)) as Area;

describe('buildAreaMap', () => {
  it('puts rooms on screens: the area background, or their own', () => {
    expect([...map.screens.keys()]).toEqual([MAIN_SCREEN, 'loft', 'vault']);
    expect(map.screens.get(MAIN_SCREEN)).toMatchObject({ live: 'mill.png', tape: 'mill_tape.png', rooms: ['yard', 'shed', 'cellar'] });
    expect(map.screens.get('loft')).toMatchObject({ live: 'loft.png', tape: 'loft_tape.png', ambience: 'amb_loft' });
    expect(map.screens.get('vault')).toMatchObject({ live: 'vault.png', tape: null });
  });

  it('joins rooms by passages into runs with one walk span, inset by half the figure width', () => {
    const yard = map.rooms.get('yard');
    const shed = map.rooms.get('shed');
    expect(yard?.run).toBe(shed?.run);
    expect(map.runs[yard?.run ?? -1]?.span).toEqual([10, 600]);
    expect(spanOf(map, 'cellar')).toEqual([10, 600]);
    expect(map.rooms.get('cellar')?.run).not.toBe(yard?.run);
    expect(spanOf(map, 'loft')).toEqual([110, 590]);
  });

  it('gives a room without a rect the screen rect; a room with neither rect nor walk span is not walkable', () => {
    expect(map.rooms.get('loft')).toMatchObject({ rect: [0, 0, 640, 360], floor: 340, walkable: true });
    expect(map.rooms.get('vault')).toMatchObject({ walkable: false, run: -1 });
    expect(spanOf(map, 'vault')).toEqual([0, 0]);
  });

  it("keeps an exit's prompt label and its key item (spec farmhouse-v2); null without", () => {
    const a = copy();
    a.rooms![1]!.exits[1] = { to: 'vault', kind: 'door', x: 520, requires: 'vault', key: 'map', label: 'enter' };
    const m = buildAreaMap(a, 0, 10, SCREEN);
    expect(m.rooms.get('shed')?.exits[0]).toMatchObject({ kind: 'door', key: 'map', label: 'enter', requires: 'vault' });
    expect(map.rooms.get('yard')?.exits[0]).toMatchObject({ key: null, label: null });
  });

  it('lists the exits with a key; the van exit has no target', () => {
    expect(map.rooms.get('yard')?.exits.map((e) => [e.kind, e.to, e.x, e.landing])).toEqual([
      ['stairs', 'cellar', 250, 260],
      ['ladder', 'loft', 60, 150],
      ['van', null, 20, null],
    ]);
    expect(map.rooms.get('vault')?.exits[0]).toMatchObject({ kind: 'door', to: 'shed', x: null });
  });

  it('memoises per area object', () => {
    expect(areaMapOf(mill, data)).toBe(map);
  });

  it('names the JSON path of a bad map', () => {
    const across = copy();
    across.rooms![0]!.exits.push({ to: 'loft' });
    expect(() => buildAreaMap(across, 0, 10, SCREEN)).toThrow(AreaMapError);
    expect(() => buildAreaMap(across, 0, 10, SCREEN)).toThrow('areas[0]/rooms[0]/exits[4]: a passage joins rooms on one screen');
    const unknown = copy();
    unknown.rooms![1]!.exits[0]!.to = 'roof';
    expect(() => buildAreaMap(unknown, 0, 10, SCREEN)).toThrow('areas[0]/rooms[1]/exits[0]/to: unknown room "roof"');
    const noX = copy();
    delete noX.rooms![2]!.exits[0]!.x;
    expect(() => buildAreaMap(noX, 0, 10, SCREEN)).toThrow('a stairs exit of a walkable room needs x');
    expect(() => buildAreaMap(copy(), 0, 400, SCREEN)).toThrow('narrower than the player');
  });
});

describe('roomAt', () => {
  const run = map.rooms.get('yard')?.run ?? -1;
  it('splits a run at each next room left edge (the wall gap belongs to the left room)', () => {
    expect(roomAt(map, run, 10)).toBe('yard');
    expect(roomAt(map, run, 305)).toBe('yard');
    expect(roomAt(map, run, 310)).toBe('shed');
    expect(roomAt(map, run, 600)).toBe('shed');
    expect(roomAt(map, 99, 10)).toBe('');
  });
});

describe('exitInReach', () => {
  it('finds the nearest open exit within reach', () => {
    expect(exitInReach(map, 'yard', 245, 16, [])?.to).toBe('cellar');
    expect(exitInReach(map, 'yard', 200, 16, [])).toBeNull();
    expect(exitInReach(map, 'yard', 30, 16, [])?.kind).toBe('van');
    expect(exitInReach(map, 'nowhere', 30, 16, [])).toBeNull();
  });

  it('skips a locked exit until it is unlocked', () => {
    expect(exitInReach(map, 'shed', 520, 16, [])).toBeNull();
    expect(exitInReach(map, 'shed', 520, 16, ['vault'])?.to).toBe('vault');
  });
});
