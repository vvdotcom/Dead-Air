// The farmhouse loot tables are design A.3 (docs/COMBAT_AND_LOOT_DESIGN.md), entry for entry (spec inventory-loot
// task 12): "nothing" is null, the hall key is house-key, the note is cellar-note.
import { describe, expect, it } from 'vitest';
import items from '../data/items.json';

type Table = { fixed?: string[]; rolls: number; entries: { item: string | null; weight: number }[] };
const A3: Record<string, Table> = {
  'kitchen-drawers': { fixed: ['knife'], rolls: 1, entries: [{ item: 'lighter', weight: 3 }, { item: 'bandage', weight: 2 }, { item: 'battery-pack', weight: 1 }, { item: null, weight: 3 }] },
  fridge: { rolls: 1, entries: [{ item: 'coffee', weight: 2 }, { item: null, weight: 5 }, { item: 'cellar-note', weight: 1 }] },
  medicine: { fixed: ['painkillers'], rolls: 1, entries: [{ item: 'bandage', weight: 3 }, { item: 'first-aid', weight: 1 }, { item: null, weight: 2 }] },
  'toilet-tank': { rolls: 1, entries: [{ item: 'cassette', weight: 2 }, { item: 'fuse', weight: 1 }, { item: 'reel', weight: 1 }, { item: null, weight: 2 }] },
  dresser: { rolls: 2, entries: [{ item: 'battery-pack', weight: 2 }, { item: 'lighter', weight: 1 }, { item: 'salt', weight: 2 }, { item: null, weight: 3 }] },
  'tv-cabinet': { fixed: ['cassette'], rolls: 1, entries: [{ item: 'battery-pack', weight: 1 }, { item: null, weight: 3 }] },
  'cellar-shelves': { fixed: ['crowbar', 'fuse'], rolls: 1, entries: [{ item: 'flare', weight: 2 }, { item: 'salt', weight: 2 }, { item: null, weight: 1 }] },
  'the-body': { fixed: ['house-key'], rolls: 1, entries: [{ item: 'painkillers', weight: 1 }, { item: 'lighter', weight: 1 }, { item: null, weight: 2 }] },
};

// The tower's containers (docs/TOWER_DESIGN.md, 12 Nov 2026): the reception desk, the 2F lockers, a 3F filing
// cabinet, a 4F briefcase.
const TOWER = ['reception', 'security-locker', 'filing-cabinet', 'briefcase'];

describe('the loot tables', () => {
  it('are design A.3 (the farmhouse), and the tower has its own', () => {
    const t = items.loot.tables as Record<string, Table>;
    expect(Object.fromEntries(Object.entries(t).filter(([k]) => !TOWER.includes(k)))).toEqual(A3);
    for (const k of TOWER) expect(t[k]?.rolls, k).toBeGreaterThan(0);
  });
  it('the note is a small paper with a weight and a bag image', () => {
    const note = items.items.find((i) => i.id === 'cellar-note');
    expect(note).toMatchObject({ slots: [1, 1], image: 'cellar-note.png' });
    expect(note?.name).toContain("DON'T OPEN THE CELLAR");
    expect(note?.weight).toBeGreaterThan(0);
  });
});
