// The area map (spec exploration, design 4.1): an area's rooms on their screens, the runs of rooms joined by passages
// (one walk span each), and the exits taken with a key. Built once per area; the per-frame lookups allocate nothing.
import { isWalkable } from '../data/references.ts';
import type { Area, ExitKind, KitData, Room } from '../data/types.ts';
import type { Rect } from '../tape/types.ts';

/** The screen of rooms that have no background of their own. */
export const MAIN_SCREEN = 'main';

export interface ExitGeom {
  from: string;
  /** Target room; null for the van exit. */
  to: string | null;
  kind: ExitKind;
  /** Where on the floor the exit is taken; null in a room that can't be walked yet. */
  x: number | null;
  /** Where the player arrives in the target room; null when the target can't be walked yet. */
  landing: number | null;
  prop: string | null;
  requires: string | null;
  /** Item that unlocks 
equires (spec farmhouse-v2); null: no key, the exit stays hidden while locked. */
  key: string | null;
  /** explore.labels key of the prompt (spec farmhouse-v2); null: the kind's. */
  label: string | null;
}

export interface RoomGeom {
  id: string;
  screen: string;
  /** The room's rect, or the screen for a room without one. */
  rect: Rect;
  floor: number;
  walkable: boolean;
  /** Index into `AreaMap.runs`; -1 when the room can't be walked. */
  run: number;
  exits: ExitGeom[];
}

export interface ScreenGeom {
  id: string;
  live: string;
  tape: string | null;
  ambience: string | null;
  rooms: string[];
}

export interface RunGeom {
  screen: string;
  /** Feet x range: the rooms' extent inset by half the figure width. */
  span: readonly [number, number];
  /** Rooms of the run, left to right. */
  rooms: RoomGeom[];
}

export interface AreaMap {
  areaId: string;
  rooms: ReadonlyMap<string, RoomGeom>;
  screens: ReadonlyMap<string, ScreenGeom>;
  runs: readonly RunGeom[];
}

export class AreaMapError extends Error {
  readonly path: string;
  constructor(path: string, message: string) {
    super(`${path}: ${message}`);
    this.name = 'AreaMapError';
    this.path = path;
  }
}

function screenOf(room: Room, area: Area, a: string): { id: string; live: string; tape: string | null; ambience: string | null } {
  const bg = room.background;
  if (typeof bg === 'string') return { id: room.id, live: bg, tape: null, ambience: room.ambience ?? null };
  if (bg) return { id: room.id, live: bg.live, tape: bg.tape ?? null, ambience: room.ambience ?? null };
  const live = area.background.live;
  if (typeof live !== 'string') throw new AreaMapError(`${a}/background/live`, 'an area with rooms needs one live background file');
  return { id: MAIN_SCREEN, live, tape: area.background.tape ?? null, ambience: area.ambience ?? null };
}

/** Builds the map. `inset` is half the player's figure width; `screen` is the background rect (rooms without a rect). */
export function buildAreaMap(area: Area, areaIndex: number, inset: number, screen: Rect): AreaMap {
  const a = `areas[${areaIndex}]`;
  const rooms = new Map<string, RoomGeom>();
  const screens = new Map<string, ScreenGeom>();
  const list = area.rooms ?? [];
  for (const room of list) {
    const s = screenOf(room, area, a);
    const known = screens.get(s.id);
    if (known) known.rooms.push(room.id);
    else screens.set(s.id, { ...s, rooms: [room.id] });
    const walkable = isWalkable(room);
    let rect: Rect = screen;
    if (Array.isArray(room.rect)) {
      const [x = 0, y = 0, w = 0, h = 0] = room.rect;
      rect = [x, y, w, h];
    }
    rooms.set(room.id, { id: room.id, screen: s.id, rect, floor: room.floor ?? rect[1] + rect[3], walkable, run: -1, exits: [] });
  }

  // Runs: rooms joined by passages (exits without a kind), on one screen.
  const parent = new Map<string, string>();
  const find = (id: string): string => {
    let p = parent.get(id) ?? id;
    while (p !== (parent.get(p) ?? p)) p = parent.get(p) ?? p;
    return p;
  };
  list.forEach((room, r) => {
    const geom = rooms.get(room.id) as RoomGeom;
    room.exits.forEach((exit, e) => {
      const at = `${a}/rooms[${r}]/exits[${e}]`;
      if (exit.kind === undefined) {
        const to = exit.to === undefined ? undefined : rooms.get(exit.to);
        if (!to) throw new AreaMapError(`${at}/to`, `unknown room "${exit.to ?? ''}"`);
        if (to.screen !== geom.screen) throw new AreaMapError(at, `a passage joins rooms on one screen ("${room.id}" and "${to.id}" are not)`);
        if (!geom.walkable || !to.walkable) throw new AreaMapError(at, `a passage joins walkable rooms ("${room.id}" to "${to.id}")`);
        parent.set(find(room.id), find(to.id));
        return;
      }
      const to = exit.to === undefined ? null : rooms.get(exit.to);
      if (exit.kind !== 'van' && !to) throw new AreaMapError(`${at}/to`, `unknown room "${exit.to ?? ''}"`);
      if (geom.walkable && exit.x === undefined) throw new AreaMapError(at, `a ${exit.kind} exit of a walkable room needs x`);
      geom.exits.push({
        from: room.id,
        to: to ? to.id : null,
        kind: exit.kind,
        x: exit.x ?? null,
        landing: exit.landing ?? null,
        prop: exit.prop ?? null,
        requires: exit.requires ?? null,
        key: exit.key ?? null,
        label: exit.label ?? null,
      });
    });
  });

  const runs: RunGeom[] = [];
  const runOfRoot = new Map<string, number>();
  for (const room of list) {
    const geom = rooms.get(room.id) as RoomGeom;
    if (!geom.walkable) continue;
    const root = find(room.id);
    let k = runOfRoot.get(root);
    if (k === undefined) {
      k = runs.length;
      runOfRoot.set(root, k);
      runs.push({ screen: geom.screen, span: [0, 0], rooms: [] });
    }
    geom.run = k;
    (runs[k] as RunGeom).rooms.push(geom);
  }
  runs.forEach((run, k) => {
    run.rooms.sort((p, q) => p.rect[0] - q.rect[0]);
    let lo = Infinity;
    let hi = -Infinity;
    for (const room of run.rooms) {
      const src = list.find((x) => x.id === room.id);
      const walk = src && !Array.isArray(src.rect) && Array.isArray(src.walk) ? src.walk : null;
      lo = Math.min(lo, walk ? (walk[0] ?? 0) : room.rect[0]);
      hi = Math.max(hi, walk ? (walk[1] ?? 0) : room.rect[0] + room.rect[2]);
    }
    if (hi - lo < 2 * inset) throw new AreaMapError(`${a}/rooms`, `run ${k} (${run.rooms.map((r) => r.id).join(', ')}) is narrower than the player`);
    run.span = [lo + inset, hi - inset];
  });

  return { areaId: area.id, rooms, screens, runs };
}

const cache = new WeakMap<Area, AreaMap>();

/** The map of an area of the data, built once (the area object is the cache key). */
export function areaMapOf(area: Area, data: KitData): AreaMap {
  const hit = cache.get(area);
  if (hit) return hit;
  const figure = data.game.player?.figure;
  const inset = Math.ceil((figure?.[2] ?? 0) / 2);
  const res = data.game.resolution;
  const w = typeof res['width'] === 'number' ? res['width'] : 0;
  const h = typeof res['height'] === 'number' ? res['height'] : 0;
  const map = buildAreaMap(area, data.area.areas.indexOf(area), inset, [0, 0, w, h]);
  cache.set(area, map);
  return map;
}

export function roomGeom(map: AreaMap, room: string): RoomGeom | undefined {
  return map.rooms.get(room);
}

/** The room of a run under feet x: the last room whose left edge is at or left of x. Allocation-free. */
export function roomAt(map: AreaMap, run: number, x: number): string {
  const rooms = map.runs[run]?.rooms;
  if (!rooms || rooms.length === 0) return '';
  let id = (rooms[0] as RoomGeom).id;
  for (let i = 1; i < rooms.length; i++) {
    const r = rooms[i] as RoomGeom;
    if (r.rect[0] <= x) id = r.id;
  }
  return id;
}

/** The feet x range of the room's run ([0, 0] for a room that can't be walked). */
export function spanOf(map: AreaMap, room: string): readonly [number, number] {
  const run = map.rooms.get(room)?.run ?? -1;
  return map.runs[run]?.span ?? ZERO_SPAN;
}

const ZERO_SPAN: readonly [number, number] = [0, 0];

/** The nearest exit with a key within `reach` of x in the room, if open (no `requires` or unlocked). Allocation-free. */
export function exitInReach(map: AreaMap, room: string, x: number, reach: number, unlocked: readonly string[]): ExitGeom | null {
  const geom = map.rooms.get(room);
  if (!geom) return null;
  let best: ExitGeom | null = null;
  let bestD = Infinity;
  for (const exit of geom.exits) {
    if (exit.x === null) continue;
    if (exit.requires !== null && !unlocked.includes(exit.requires)) continue;
    const d = Math.abs(exit.x - x);
    if (d <= reach && d < bestD) {
      best = exit;
      bestD = d;
    }
  }
  return best;
}

/**
 * The nearest locked exit with a key within `reach` of x in the room (spec farmhouse-v2 D10): it has a `key` and its
 * `requires` is not unlocked yet. Exits locked without a key stay invisible. Allocation-free.
 */
export function lockedExitInReach(map: AreaMap, room: string, x: number, reach: number, unlocked: readonly string[]): ExitGeom | null {
  const geom = map.rooms.get(room);
  if (!geom) return null;
  let best: ExitGeom | null = null;
  let bestD = Infinity;
  for (const exit of geom.exits) {
    if (exit.x === null || exit.key === null || exit.requires === null || unlocked.includes(exit.requires)) continue;
    const d = Math.abs(exit.x - x);
    if (d <= reach && d < bestD) {
      best = exit;
      bestD = d;
    }
  }
  return best;
}
