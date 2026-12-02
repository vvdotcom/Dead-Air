// The cost of a search before you start (spec inventory-loot task 11): the prompt at each farmhouse container.
import { beforeAll, describe, expect, it } from 'vitest';
import { hotspotOf, type Hotspot, type RunContext } from 'horror-kit';
import gameData from '../data/game.json';
import { searchPrompt } from '../src/scenes/search-prompt.ts';
import { realContext } from './helpers.ts';

let ctx: RunContext;
beforeAll(async () => {
  ctx = await realContext();
});

const labels = gameData.explore.labels as Record<string, string>;
const container = (id: string): Hotspot => {
  const it = ctx.data.area.areas.find((a) => a.id === 'vance-farmhouse')?.interactables?.find((i) => i.id === id);
  const h = it ? hotspotOf(it) : null;
  if (!h) throw new Error(id);
  return h;
};

describe('the search prompt', () => {
  it('names the minutes, the Noise and (the body) the Nerve before the search', () => {
    expect(searchPrompt(container('kitchen-drawers'), false, labels)).toBe('SEARCH 2 MIN NOISE +1');
    expect(searchPrompt(container('fridge'), false, labels)).toBe('SEARCH 1 MIN');
    expect(searchPrompt(container('cellar-shelves'), false, labels)).toBe('SEARCH 2 MIN NOISE +2');
    expect(searchPrompt(container('the-body'), false, labels)).toBe('SEARCH 2 MIN NERVE -1');
  });

  it('a searched container only opens; other hotspots are not its business', () => {
    expect(searchPrompt(container('kitchen-drawers'), true, labels)).toBe('LOOK');
    const notAContainer = ctx.data.area.areas.flatMap((a) => a.interactables ?? []).map(hotspotOf).find((h) => h !== null && h.kind !== 'search');
    expect(notAContainer).toBeDefined();
    expect(searchPrompt(notAContainer as Hotspot, false, labels)).toBeNull();
  });
});
