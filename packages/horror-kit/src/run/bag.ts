// The grid inventory in the run (spec inventory-loot, design docs/COMBAT_AND_LOOT_DESIGN.md A). `inventory` stays the
// count of what is carried (every older rule reads it); `bag` says where each carried unit sits. After every Command
// the reducer calls `reconcileBag`: new units go to the first free cell in `bag.fill` order (or `loose` with no room),
// used-up units leave. Searching a world container rolls its loot table once (seeded) and keeps what is left in it for
// the night; `moveItem` and `takeAll` move units between the bag, the open container and (in the van) the stash.
import { srcOf } from '../core/log.ts';
import type { BagConfig, BagContainer, Item, KitData } from '../data/types.ts';
import { inReach, hotspotById } from '../explore/hotspots.ts';
import { bagConfig, bagGrid, carriedKg, firstFit, fits, isCarried, LOOSE, overMax, placementAt, shapesOf, VAN, type GridSpec, type Stowed, type Shapes } from '../inventory/grid.ts';
import { rollLoot } from '../inventory/loot.ts';
import { changeMeter } from '../meters/meters.ts';
import { advance } from '../meters/time.ts';
import { hotspotForPose } from './explore.ts';
import type { Handlers } from './handler.ts';
import { applyPose, exploreSetup } from './live-pose.ts';
import { areaIndex } from './lookup.ts';
import type { Log, RunContext, RunState } from './state.ts';
import { minutesToSteps } from './walk.ts';

function itemOf(data: KitData, id: string): Item | undefined {
  return data.items.items.find((i) => i.id === id);
}

/** Where an arriving unit goes: the first bag container in fill order with room, else `loose`. */
function arrive(list: Stowed[], bag: BagConfig, item: Item, shapes: Shapes): Stowed {
  for (const c of bag.fill) {
    const grid = bagGrid(bag, c);
    if (!grid || grid.hand) continue;
    const at = firstFit(list, grid, item, shapes);
    if (at) return { item: item.id, c, x: at.x, y: at.y, rot: at.rot };
  }
  const n = list.filter((p) => p.c === LOOSE).reduce((m, p) => Math.max(m, p.x + 1), 0);
  return { item: item.id, c: LOOSE, x: n, y: 0, rot: false };
}

/**
 * Keeps `bag` in step with `inventory` (deterministic, so replays match): units the counts dropped leave (the last
 * placed first), new units arrive. Fixed items (the van's keys, the phone) are never in the bag.
 */
export function reconcileBag(state: RunState, ctx: RunContext): void {
  const bag = bagConfig(ctx.data);
  if (!bag) return;
  const shapes = shapesOf(ctx.data);
  const known = new Set(ctx.data.items.items.filter((i) => i.fixed !== true).map((i) => i.id));
  state.bag = state.bag.filter((p) => known.has(p.item));
  for (const item of ctx.data.items.items) {
    if (item.fixed === true) continue;
    const want = Math.max(0, Math.floor(state.inventory[item.id] ?? 0));
    let have = 0;
    for (const p of state.bag) if (p.item === item.id) have++;
    while (have > want) {
      for (let i = state.bag.length - 1; i >= 0; i--) {
        if (state.bag[i]?.item === item.id) {
          state.bag.splice(i, 1);
          break;
        }
      }
      have--;
    }
    while (have < want) {
      state.bag.push(arrive(state.bag, bag, item, shapes));
      have++;
    }
  }
}

/** kg carried now. */
export function carriedWeight(state: RunState, data: KitData): number {
  const bag = bagConfig(data);
  return bag ? carriedKg(state.bag, data, bag) : 0;
}


/** The camera slot of the bag (`bag.containers` flagged `camera`), or null (spec inventory-loot Req 1.4). */
export function cameraContainer(bag: BagConfig | null): BagContainer | null {
  return bag?.containers.find((c) => c.camera === true) ?? null;
}

/** The item the shop sells as a blank cassette (its binding `becomes: 'cassette'`), or null. */
export function cassetteItem(ctx: RunContext): string | null {
  for (const b of Object.values(ctx.shop)) if ('item' in b && b.becomes === 'cassette') return b.item;
  return null;
}

/** The camera slot as a placement: the cassette in the camcorder (the run's active cassette), or null when empty. */
export function cameraPlacement(state: RunState, ctx: RunContext): Stowed | null {
  const cam = cameraContainer(bagConfig(ctx.data));
  const item = cassetteItem(ctx);
  if (!cam || !item || state.activeCassette === null) return null;
  return { item, c: cam.id, x: 0, y: 0, rot: false };
}

/**
 * A cassette unit moved into the camera is loaded: it leaves its container (a carried one leaves the inventory), a
 * fresh blank of `start.cassetteMinutes` goes in and records from now on; the one that was in the camera stays in the
 * run's cassettes (a spare, as `swapCassette` leaves it). Null when done, else why not.
 */
function loadCamera(state: RunState, p: Stowed, from: Stowed[], ctx: RunContext, log: Log): string | null {
  const bag = bagConfig(ctx.data) as BagConfig;
  if (p.item !== cassetteItem(ctx)) return 'only a cassette goes in the camera';
  from.splice(from.indexOf(p), 1);
  if (isCarried(bag, p.c)) state.inventory[p.item] = Math.max(0, (state.inventory[p.item] ?? 0) - 1);
  const minutes = ctx.data.game.start.cassetteMinutes;
  const id = `cassette-${state.nextCassetteNo}`;
  state.nextCassetteNo += 1;
  state.cassettes.push({ id, minutesLeft: minutes });
  const out = state.activeCassette;
  state.activeCassette = id;
  log('info', `loaded ${id} into the camera (${minutes} min)${out ? `; ${out} out` : ''}`, { item: p.item, from: p.c, to: id, out, minutesLeft: minutes, loaded: true }, [
    srcOf('game', 'start', 'cassetteMinutes'),
  ]);
  return null;
}

/**
 * Two hands (spec inventory-loot Req 1.5, task 15): a two-handed item (`weapon.twoHanded`) goes into a hand only with
 * the other hand empty, and nothing goes into the other hand while it is held. In a fight the stance decides (combat).
 */
function handsFree(state: RunState, item: Item, to: string, bag: BagConfig, data: KitData): string | null {
  const other = bag.containers.find((c) => c.hand === true && c.id !== to);
  if (!other) return null;
  const held = state.bag.find((q) => q.c === other.id);
  if (!held || held.item === item.id) return null;
  if (item.weapon?.twoHanded === true) return `${item.name} needs both hands: empty the other hand first`;
  const big = itemOf(data, held.item);
  if (big?.weapon?.twoHanded === true) return `both hands are on the ${big.name}`;
  return null;
}

/** The grid of any container the player can reach now, or the reason not. */
function gridFor(state: RunState, c: string, ctx: RunContext): GridSpec | string {
  const bag = bagConfig(ctx.data) as BagConfig;
  if (c === LOOSE) return 'nothing can be put down loose';
  if (c === VAN) return state.phase === 'van' || state.phase === 'dusk' ? (bagGrid(bag, VAN) as GridSpec) : 'the van stash is only open in the van';
  const own = bagGrid(bag, c);
  if (own) return own;
  if (state.phase !== 'area') return `${c} is not open here`;
  const list = state.explore.containers[c];
  if (!list) return `${c} has not been searched`;
  const setup = exploreSetup(state, ctx);
  if (typeof setup === 'string') return setup;
  const h = hotspotById(setup.area, c);
  const at = state.explore.at;
  if (!h || h.search === null) return `${c} is not a container`;
  if (!at || at.room !== h.room || !inReach(h, at.x, setup.explore.reachPx)) return `${c} is out of reach`;
  return { id: c, cols: h.search.grid[0], rows: h.search.grid[1], hand: false, small: false };
}

/** The list a container's placements live in. */
function listOf(state: RunState, c: string, bag: BagConfig): Stowed[] {
  if (isCarried(bag, c)) return state.bag;
  if (c === VAN) return state.stash;
  return (state.explore.containers[c] ??= []);
}

/** Moves one placement to a container cell; counts and weight follow. Null when done, else why not. */
function move(state: RunState, p: Stowed, from: Stowed[], to: string, tx: number, ty: number, rot: boolean, ctx: RunContext, log: Log): string | null {
  const bag = bagConfig(ctx.data) as BagConfig;
  const item = itemOf(ctx.data, p.item);
  if (!item) return `unknown item "${p.item}"`;
  const grid = gridFor(state, to, ctx);
  if (typeof grid === 'string') return grid;
  if (grid.camera === true) return loadCamera(state, p, from, ctx, log);
  if (grid.hand) {
    const why = handsFree(state, item, to, bag, ctx.data);
    if (why !== null) return why;
  }
  const target = listOf(state, to, bag);
  const shapes = shapesOf(ctx.data);
  if (!fits(target, grid, item, tx, ty, rot, shapes, p)) return `${item.name} doesn't fit in ${to} at ${tx},${ty}`;
  const pickUp = !isCarried(bag, p.c) && isCarried(bag, to);
  const putDown = isCarried(bag, p.c) && !isCarried(bag, to);
  if (pickUp) {
    const why = overMax(carriedKg(state.bag, ctx.data, bag), item.weight ?? 0, bag);
    if (why !== null) return why;
  }
  from.splice(from.indexOf(p), 1);
  target.push({ item: p.item, c: to, x: tx, y: ty, rot });
  if (pickUp) state.inventory[item.id] = (state.inventory[item.id] ?? 0) + 1;
  if (putDown) state.inventory[item.id] = Math.max(0, (state.inventory[item.id] ?? 0) - 1);
  const kg = carriedKg(state.bag, ctx.data, bag);
  log('info', `moved ${item.name} from ${p.c} to ${to}${pickUp ? ' (picked up)' : putDown ? ' (put down)' : ''}; carrying ${kg} kg`, {
    item: item.id,
    from: p.c,
    to,
    x: tx,
    y: ty,
    rot,
    kg,
    moved: true,
  });
  return null;
}

export const bagHandlers: Handlers = {
  search(state, cmd, ctx, log) {
    const found = hotspotForPose(state, cmd.id, cmd.at, ctx);
    if (typeof found === 'string') return found;
    const { hotspot, setup } = found;
    const s = hotspot.search;
    if (hotspot.kind !== 'search' || s === null) return `${cmd.id} is not something to search`;
    if (state.explore.containers[cmd.id]) return `${cmd.id} was already searched`;
    const table = ctx.data.items.loot?.tables[s.table];
    if (!table) return `unknown loot table "${s.table}"`;
    const steps = minutesToSteps(state, s.minutes, ctx);
    if (typeof steps === 'string') return steps;
    applyPose(state, cmd.at, ctx, log);
    const a = areaIndex(ctx.data, setup.area.id);
    const i = setup.area.interactables?.findIndex((it) => it.id === cmd.id) ?? -1;
    const src = (k: string): string => srcOf('area', 'areas', a, 'interactables', i, 'search', k);
    advance(state, { steps, activity: 'passive', reason: `search ${cmd.id} ${s.minutes} min`, src: [src('minutes')] }, ctx, log);
    if (s.noise !== 0) changeMeter(state, 'noise', s.noise, [src('noise')], `search ${cmd.id}`, ctx, log);
    if (s.nerve !== 0) changeMeter(state, 'nerve', -s.nerve, [src('nerve')], `search ${cmd.id}`, ctx, log);
    const roll = rollLoot(ctx.rng, state.rngState, table);
    state.rngState = roll.rngState;
    // What was found goes into the container's own grid; it stays there until taken.
    const list: Stowed[] = [];
    const grid: GridSpec = { id: cmd.id, cols: s.grid[0], rows: s.grid[1], hand: false, small: false };
    const shapes = shapesOf(ctx.data);
    for (const id of roll.items) {
      const item = itemOf(ctx.data, id);
      const at = item ? firstFit(list, grid, item, shapes) : null;
      if (item && at) list.push({ item: id, c: cmd.id, x: at.x, y: at.y, rot: at.rot });
    }
    state.explore.containers[cmd.id] = list;
    if (!state.explore.searched.includes(cmd.id)) state.explore.searched.push(cmd.id);
    log('info', `searched ${cmd.id}: ${list.length ? list.map((p) => p.item).join(', ') : 'nothing'}${roll.odds.length ? ` (rolled ${roll.odds.join('; ')})` : ''}`, {
      interactable: cmd.id,
      table: s.table,
      found: list.length,
      searched: true,
      interacted: true,
    }, [srcOf('items', 'loot', 'tables', s.table)]);
    return null;
  },

  moveItem(state, cmd, ctx, log) {
    const bag = bagConfig(ctx.data);
    if (!bag) return 'this game has no bag';
    const fromGrid = cmd.from === LOOSE ? null : gridFor(state, cmd.from, ctx);
    if (typeof fromGrid === 'string') return fromGrid;
    // The cassette in the camera comes out only when another goes in (or by swapCassette).
    if (fromGrid?.camera === true) return 'the tape stays in the camera: put another cassette in, or swap';
    const from = listOf(state, cmd.from, bag);
    const p = cmd.from === LOOSE ? from.find((q) => q.c === LOOSE && q.x === cmd.fx && q.item === cmd.item) : placementAt(from, cmd.from, cmd.fx, cmd.fy, shapesOf(ctx.data));
    if (!p || p.item !== cmd.item) return `no ${cmd.item} in ${cmd.from} at ${cmd.fx},${cmd.fy}`;
    return move(state, p, from, cmd.to, cmd.tx, cmd.ty, cmd.rot, ctx, log);
  },

  takeAll(state, cmd, ctx, log) {
    const bag = bagConfig(ctx.data);
    if (!bag) return 'this game has no bag';
    if (isCarried(bag, cmd.from)) return `${cmd.from} is already carried`;
    const grid = gridFor(state, cmd.from, ctx);
    if (typeof grid === 'string') return grid;
    const from = listOf(state, cmd.from, bag);
    const shapes = shapesOf(ctx.data);
    let taken = 0;
    for (const p of [...from]) {
      const item = itemOf(ctx.data, p.item);
      if (!item) continue;
      let done = false;
      for (const c of bag.fill) {
        const g = bagGrid(bag, c);
        const at = g && !g.hand ? firstFit(state.bag, g, item, shapes) : null;
        if (at && move(state, p, from, c, at.x, at.y, at.rot, ctx, log) === null) {
          done = true;
          break;
        }
      }
      if (done) taken++;
    }
    if (taken === 0 && from.length > 0) return 'no room in the bag (or too heavy)';
    return null;
  },
};
