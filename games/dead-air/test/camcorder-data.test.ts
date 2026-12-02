// The camcorder and Sandbox data agree with the rest of the data (spec camcorder-view, task 1).
import { describe, expect, it } from 'vitest';
import { soundOf, parseAudioManifest } from 'horror-kit';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import areaData from '../data/areas.json';
import gameData from '../data/game.json';
import { repoRoot } from '../../../tools/scripts/lib/load-game-data.ts';

interface AreaBits {
  id: string;
  ambience?: string;
  background: { live: string | string[]; tape?: string };
}
const areas = areaData.areas as unknown as AreaBits[];
const audio = parseAudioManifest(JSON.parse(readFileSync(join(repoRoot, 'games', 'dead-air', 'assets', 'audio', 'audio.json'), 'utf8')) as unknown);

describe('Sandbox backgrounds', () => {
  for (const b of gameData.sandbox.backgrounds) {
    it(`${b.id}: its files are the area's live and tape backgrounds, and its ambience is a loop`, () => {
      const area = areas.find((a) => a.id === b.area);
      expect(area, b.area).toBeDefined();
      const live = area?.background.live;
      expect(Array.isArray(live) ? live : [live]).toContain(b.live);
      expect(b.tape).toBe(area?.background.tape ?? null);
      expect(soundOf(audio, area?.ambience ?? '').loop).toBe(true);
    });

    it(`${b.id}: at most camcorder.light.maxPools pools`, () => {
      expect(b.lights.length).toBeLessThanOrEqual(gameData.camcorder.light.maxPools);
    });
  }

  it('the call area is an area', () => {
    expect(areas.some((a) => a.id === gameData.sandbox.call)).toBe(true);
  });
});

describe('camcorder', () => {
  it('has one static opacity per Static level (no threshold crossed, then one per threshold)', () => {
    expect(gameData.camcorder.tape.static.alphaByLevel).toHaveLength(gameData.meters.static.thresholds.length + 1);
  });

  it('OSD palette keys are in the theme', async () => {
    const theme = JSON.parse(readFileSync(join(repoRoot, 'packages', 'horror-kit', 'themes', `${gameData.theme}.json`), 'utf8')) as { palette: Record<string, string> };
    for (const key of Object.values(gameData.camcorder.osd.colours)) expect(theme.palette[key], key).toBeDefined();
  });
});
