// Data cross-checks of the farmhouse (spec farmhouse-v2, design §7): rules that span files or that the schemas can't say.
import { beforeAll, describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { areaMapOf, MAIN_SCREEN, switchableRooms, type Area, type KitData } from 'horror-kit';
import { repoRoot } from '../../../tools/scripts/lib/load-game-data.ts';
import { realContext } from './helpers.ts';

let data: KitData;
let farm: Area;
beforeAll(async () => {
  data = (await realContext()).data;
  const call = data.game.explore?.start.call;
  farm = data.area.areas.find((a) => a.id === call) as Area;
});

describe('farmhouse power', () => {
  it('the blown fuse is the one puzzles.json farmhouse-1 replaces', () => {
    const power = farm.power;
    expect(power).toBeDefined();
    const step = data.puzzle.chains.flatMap((c) => c.steps).find((s) => s.solve.startsWith('replace-fuse:'));
    expect(step?.solve).toBe(`replace-fuse:${power?.fuse.blown}`);
    expect(power?.fuse.blown).toBeLessThanOrEqual(power?.fuse.slots ?? 0);
  });

  it('every switch lights a room, and every screen fits its pools in the shader (lights + lit rooms + the cone)', () => {
    const map = areaMapOf(farm, data);
    const rooms = switchableRooms(farm);
    for (const r of rooms) expect(map.rooms.has(r), r).toBe(true);
    const maxPools = (data.game as unknown as { camcorder: { light: { maxPools: number } } }).camcorder.light.maxPools;
    for (const screen of map.screens.keys()) {
      const lights = screen === MAIN_SCREEN ? (farm.lights ?? []).length : 0;
      const lit = rooms.filter((r) => map.rooms.get(r)?.screen === screen).length;
      expect(lights + lit + 1, `screen ${screen}`).toBeLessThanOrEqual(maxPools);
    }
  });

  it('the lit-only patches name rooms and theme colours, and each screen fits them in the shader', async () => {
    const map = areaMapOf(farm, data);
    const theme = JSON.parse(readFileSync(join(repoRoot, 'packages', 'horror-kit', 'themes', `${data.game.theme}.json`), 'utf8')) as { palette: Record<string, string> };
    const max = (data.game as unknown as { camcorder: { light: { maxLitOnly: number } } }).camcorder.light.maxLitOnly;
    const patches = farm.litOnly ?? [];
    expect(patches.length).toBeGreaterThan(0);
    for (const p of patches) {
      expect(map.rooms.has(p.room), p.room).toBe(true);
      for (const k of [...p.colours, p.hidden]) expect(theme.palette[k], k).toBeDefined();
    }
    for (const screen of map.screens.keys()) expect(patches.filter((p) => map.rooms.get(p.room)?.screen === screen).length).toBeLessThanOrEqual(max);
  });

  it('the panel is a hotspot of the area and the fuse is an item', () => {
    const panel = farm.interactables?.find((i) => i.id === farm.power?.panel);
    expect(panel?.rect, 'the panel needs a rect').toBeTruthy();
    expect(data.items.items.some((i) => i.id === farm.power?.fuse.item)).toBe(true);
  });
});
