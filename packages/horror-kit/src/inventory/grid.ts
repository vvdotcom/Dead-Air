// The grid inventory (spec inventory-loot, design docs/COMBAT_AND_LOOT_DESIGN.md A): items as shapes on grids. A
// placement is one unit of an item in a container at a cell, maybe rotated 90°. A hand holds any one item whatever its
// shape; a small container (a pocket) takes 1x1 items only. Pure; the run keeps the placements (run/bag.ts).
import type { BagConfig, Item, KitData } from '../data/types.ts';

export interface Stowed {
  item: string;
  /** Container id: a bag container, `loose` (carried, no room), `van`, or a searched world container. */
  c: string;
  x: number;
  y: number;
  rot: boolean;
}

export interface GridSpec {
  id: string;
  cols: number;
  rows: number;
  hand: boolean;
  small: boolean;
  /** The camera slot (its one placement is the run's active cassette, not a bag unit). */
  camera?: boolean;
}

/** Carried but in no grid: items that arrived with no room left (they still weigh). */
export const LOOSE = 'loose';
/** The van stash. */
export const VAN = 'van';

/** The item's footprint [w, h], rotated or not. */
export function shapeOf(item: Pick<Item, 'slots'>, rot: boolean): [number, number] {
  const [w, h] = item.slots;
  return rot ? [h, w] : [w, h];
}

/** The bag config of the data, or null (a game without the grid inventory). */
export function bagConfig(data: KitData): BagConfig | null {
  return data.items.bag ?? null;
}

/** The bag container ids (carried: they count in the inventory and the weight), plus `loose`. */
export function carriedContainers(bag: BagConfig): string[] {
  return [...bag.containers.map((c) => c.id), LOOSE];
}

export function isCarried(bag: BagConfig, c: string): boolean {
  return c === LOOSE || bag.containers.some((x) => x.id === c);
}

/** The grid of a bag container or the van; null for others (world containers come from their hotspot). */
export function bagGrid(bag: BagConfig, c: string): GridSpec | null {
  if (c === VAN) return { id: VAN, cols: bag.van.cols, rows: bag.van.rows, hand: false, small: false };
  const s = bag.containers.find((x) => x.id === c);
  return s ? { id: s.id, cols: s.cols, rows: s.rows, hand: s.hand === true, small: s.small === true, ...(s.camera === true ? { camera: true } : {}) } : null;
}

/** Whether `item` fits in `grid` at (x, y) among `list` (placements of that container), skipping `skip` (the moved one). */
export function fits(list: readonly Stowed[], grid: GridSpec, item: Pick<Item, 'slots'>, x: number, y: number, rot: boolean, shapes: Shapes, skip: Stowed | null = null): boolean {
  // The camera slot holds the run's cassette, never a bag unit (run/bag.ts loads a cassette moved in).
  if (grid.camera === true) return false;
  const others = list.filter((p) => p.c === grid.id && p !== skip);
  if (grid.hand) return x === 0 && y === 0 && others.length === 0;
  const [w, h] = shapeOf(item, rot);
  if (grid.small && (w !== 1 || h !== 1)) return false;
  if (x < 0 || y < 0 || x + w > grid.cols || y + h > grid.rows) return false;
  return others.every((p) => !overlaps(x, y, w, h, p, shapes));
}

/** Item id → its unrotated footprint. */
export type Shapes = ReadonlyMap<string, readonly [number, number]>;

const shapeCache = new WeakMap<object, Shapes>();

/** The data's item footprints (built once per items list). */
export function shapesOf(data: KitData): Shapes {
  const hit = shapeCache.get(data.items.items);
  if (hit) return hit;
  const m = new Map<string, readonly [number, number]>(data.items.items.map((i) => [i.id, [i.slots[0], i.slots[1]] as const]));
  shapeCache.set(data.items.items, m);
  return m;
}

/** A placement's footprint [w, h]. */
export function footprint(p: Stowed, shapes: Shapes): [number, number] {
  const s = shapes.get(p.item) ?? [1, 1];
  return p.rot ? [s[1], s[0]] : [s[0], s[1]];
}

function overlaps(x: number, y: number, w: number, h: number, p: Stowed, shapes: Shapes): boolean {
  const [pw, ph] = footprint(p, shapes);
  return x < p.x + pw && p.x < x + w && y < p.y + ph && p.y < y + h;
}

/** The first cell (row by row) where the item fits, unrotated first; null when it doesn't fit. */
export function firstFit(list: readonly Stowed[], grid: GridSpec, item: Pick<Item, 'slots'>, shapes: Shapes): { x: number; y: number; rot: boolean } | null {
  if (grid.hand) return fits(list, grid, item, 0, 0, false, shapes) ? { x: 0, y: 0, rot: false } : null;
  for (const rot of [false, true]) {
    for (let y = 0; y < grid.rows; y++) for (let x = 0; x < grid.cols; x++) if (fits(list, grid, item, x, y, rot, shapes)) return { x, y, rot };
  }
  return null;
}

/** The placement whose footprint covers cell (x, y) of container c, or null. */
export function placementAt(list: readonly Stowed[], c: string, x: number, y: number, shapes: Shapes): Stowed | null {
  for (const p of list) {
    if (p.c !== c) continue;
    const [w, h] = footprint(p, shapes);
    if (x >= p.x && x < p.x + w && y >= p.y && y < p.y + h) return p;
  }
  return null;
}

/** kg of the placements in carried containers. */
export function carriedKg(list: readonly Stowed[], data: KitData, bag: BagConfig): number {
  let kg = 0;
  for (const p of list) if (isCarried(bag, p.c)) kg += data.items.items.find((i) => i.id === p.item)?.weight ?? 0;
  return Math.round(kg * 1000) / 1000;
}

export type Load = 'light' | 'heavy' | 'full';

/** light: up to the limit; heavy: over it (slower, no running); full: at the max (nothing with weight can arrive). */
export function loadOf(kg: number, bag: BagConfig): Load {
  if (kg >= bag.carry.max) return 'full';
  if (kg > bag.carry.limit) return 'heavy';
  return 'light';
}

/**
 * The one max rule for every arrival (spec inventory-loot Req 3.3, task 13): a pickup, a find taken from a container
 * and a purchase may bring the load up to the max, never over it (so a full load takes nothing with weight). Null when
 * it may arrive, else why not. Debug grants skip it (logged).
 */
export function overMax(kg: number, addKg: number, bag: BagConfig): string | null {
  const after = Math.round((kg + addKg) * 1000) / 1000;
  return after > bag.carry.max ? `too heavy: ${after} kg is over ${bag.carry.max} kg` : null;
}
