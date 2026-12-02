// A fixture mutation for the grid inventory and looting (spec inventory-loot): a small bag, loot tables and two
// containers in the mill (a chest in the shed, a body in the cellar).
import type { KitData } from '../data/types.ts';

export function withBag(d: KitData): void {
  d.items.bag = {
    containers: [
      { id: 'left-hand', label: 'L', cols: 1, rows: 3, hand: true },
      { id: 'right-hand', label: 'R', cols: 1, rows: 3, hand: true },
      { id: 'pocket', label: 'P', cols: 2, rows: 1, small: true },
      { id: 'pack', label: 'B', cols: 3, rows: 2 },
      { id: 'camera', label: 'CAM', cols: 1, rows: 1, camera: true },
      { id: 'belt', label: 'BT', cols: 3, rows: 1, quick: true },
    ],
    fill: ['pocket', 'pack'],
    carry: { limit: 3, max: 5, slowFactor: 0.75 },
    van: { label: 'VAN', cols: 4, rows: 2 },
  };
  d.items.items.push(
    { id: 'crowbar', name: 'Crowbar', slots: [1, 3], icon: 'bar', weight: 2.5 },
    { id: 'knife', name: 'Knife', slots: [1, 2], icon: 'knife', weight: 0.3 },
    { id: 'anvil', name: 'Anvil', slots: [1, 1], icon: 'anvil', weight: 4 },
  );
  for (const i of d.items.items) if (i.id === 'flare') i.weight = 0.3;
  d.items.loot = {
    tables: {
      chest: { fixed: ['crowbar'], rolls: 2, entries: [{ item: 'flare', weight: 1 }, { item: null, weight: 1 }] },
      body: { fixed: ['knife'], rolls: 0, entries: [] },
      heavy: { fixed: ['anvil', 'anvil'], rolls: 0, entries: [] },
      drawer: { fixed: ['cassette', 'flare'], rolls: 0, entries: [] },
    },
  };
  d.area.areas[0]!.interactables!.push(
    { id: 'chest', room: 'shed', rect: [400, 180, 40, 40], live: 'a chest', search: { minutes: 1, noise: 2, table: 'chest', grid: [3, 3] } },
    { id: 'body', room: 'cellar', rect: [300, 330, 40, 20], search: { minutes: 2, noise: 0, table: 'body', grid: [2, 2], nerve: 1 } },
    { id: 'safe', room: 'yard', rect: [150, 200, 20, 20], live: 'a safe', search: { minutes: 1, noise: 0, table: 'heavy', grid: [2, 1] } },
    { id: 'drawer', room: 'shed', rect: [480, 180, 40, 40], live: 'a drawer', search: { minutes: 1, noise: 0, table: 'drawer', grid: [2, 1] } },
  );
}
