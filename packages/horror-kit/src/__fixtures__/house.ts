// A fixture mutation for house power, hiding, the body and locked doors (spec farmhouse-v2). Kept out of kit-data.ts so
// the exploration tests keep their fixture as it was.
import type { KitData } from '../data/types.ts';
import type { Command } from '../run/commands.ts';

export function withHouse(d: KitData): void {
  d.game.meters.power = { min: 0, max: 100, scope: 'area', atMin: 'dark' };
  const mill = d.area.areas[0]!;
  mill.power = { panel: 'fuse-panel', fuse: { item: 'fuse', slots: 3, blown: 2 }, start: 50, drainPerLitRoomPerSecond: 0.5, roomLight: { ramp: 'LIGHT', strip: 2 } };
  mill.interactables!.push(
    { id: 'fuse-panel', room: 'cellar', rect: [100, 290, 20, 30], live: 'three good fuses', tape: 'the middle fuse is burned' },
    { id: 'shed-switch', room: 'shed', rect: [330, 100, 8, 14], light: 'shed' },
  );
  d.items.items.push({ id: 'fuse', name: 'Spare fuse', slots: [1, 1], icon: 'bolt' });
  // The body and the locked door (spec farmhouse-v2 D9-D11, inventory-loot task 16): the body in the cellar is a container
  // to search (its loot: the key); the key opens the vault.
  mill.interactables!.push({
    id: 'the-body',
    room: 'cellar',
    rect: [400, 330, 60, 20],
    inspectText: { live: 'A MAN, FACE DOWN.', tape: 'HIS EYES ARE OPEN.' },
    search: { minutes: 2, noise: 0, table: 'the-body', grid: [2, 2], nerve: 1 },
  });
  d.items.items.push({ id: 'house-key', name: 'House key', slots: [1, 1], icon: 'key', weight: 0.1 });
  d.items.loot = { tables: { ...(d.items.loot?.tables ?? {}), 'the-body': { fixed: ['house-key'], rolls: 0, entries: [] } } };
  const shed = mill.rooms!.find((r) => r.id === 'shed')!;
  shed.exits = [{ to: 'yard' }, { to: 'vault', kind: 'door', x: 520, landing: 150, requires: 'vault', key: 'house-key' }];
  const vault = mill.rooms!.find((r) => r.id === 'vault')!;
  Object.assign(vault, { walk: [100, 600], floor: 340, exits: [{ to: 'shed', kind: 'door', x: 150, landing: 520 }] });
}

/** Into the area through park (the house power is set there), with the spare fuse carried. */
export const parkInHouse: Command[] = [
  { type: 'pickCall', areaId: 'old-mill' },
  { type: 'debugJump', phase: 'park' },
  { type: 'park', spotId: 'near' },
  { type: 'debugGrantItem', itemId: 'fuse', qty: 1 },
];
