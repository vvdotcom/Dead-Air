// Signal bars by location (Req 5): the highway, the van (with or without an upgrade), the area, its signal spots.
import { srcOf } from '../core/log.ts';
import type { Area, GameConfig, KitData } from '../data/types.ts';
import { effectValue, upgradeIndex } from '../economy/upgrades.ts';
import type { Location, RunState } from '../run/state.ts';
import { areaIndex, callArea } from '../run/lookup.ts';

export interface Bars {
  bars: number;
  src: string[];
}

/** Bars at a location. The motel counts as the van (the van is parked there at dusk). */
export function barsAt(location: Location, state: RunState, data: KitData): Bars {
  const bars = data.game.signal.bars;
  switch (location.kind) {
    case 'road':
    case 'highway':
      return { bars: bars.highway, src: [srcOf('game', 'signal', 'bars', 'highway')] };
    case 'van':
    case 'motel': {
      const up = effectValue(state, data, 'signalAtVan');
      if (up) return { bars: up.value, src: [srcOf('upgrades', 'upgrades', upgradeIndex(data, up.upgradeId), 'effect', 'signalAtVan')] };
      return { bars: bars.vanWithout, src: [srcOf('game', 'signal', 'bars', 'vanWithout')] };
    }
    case 'spot': {
      const area = callArea(state, data);
      const i = area?.signal?.findIndex((s) => s.where === location.spot) ?? -1;
      const spot = i >= 0 ? area?.signal?.[i] : undefined;
      if (area && spot) return { bars: spot.bars, src: [srcOf('area', 'areas', areaIndex(data, area.id), 'signal', i, 'bars')] };
      return { bars: bars.areaDefault, src: [srcOf('game', 'signal', 'bars', 'areaDefault')] };
    }
    case 'area':
      return { bars: bars.areaDefault, src: [srcOf('game', 'signal', 'bars', 'areaDefault')] };
  }
}

/** `where` of the first signal spot of the area whose rect [x, y, w, h] holds pixel (x, y), else null. */
export function spotAt(area: Area, x: number, y: number): string | null {
  for (const s of area.signal ?? []) {
    const r = s.rect;
    if (!r || r.length < 4) continue;
    const [rx = 0, ry = 0, rw = 0, rh = 0] = r;
    if (x >= rx && x < rx + rw && y >= ry && y < ry + rh) return s.where;
  }
  return null;
}

/**
 * `where` of the first signal spot in `room` whose rect spans feet x, else null (exploration Req 7.2). A spot is in a
 * room when its `room` names it, or, without `room`, when its `where` is the room's id. The rect's y is ignored, so a
 * spot drawn high on a wall (a window) holds the player standing under it. Allocation-free.
 */
export function spotInRoom(area: Area, room: string, x: number): string | null {
  for (const s of area.signal ?? []) {
    const r = s.rect;
    if (!r || r.length < 4) continue;
    if ((s.room ?? s.where) !== room) continue;
    const rx = r[0] ?? 0;
    const rw = r[2] ?? 0;
    if (x >= rx && x < rx + rw) return s.where;
  }
  return null;
}

/** Whether `bars` is enough for an action listed in `signal.neededFor` (unknown actions: never). */
export function canDo(action: string, bars: number, game: GameConfig): boolean {
  const needed = game.signal.neededFor[action];
  return needed !== undefined && bars >= needed;
}

/** Reason text for a refused action, naming the bars, the need and the no-service sound (Req 5.4). */
export function noSignalReason(action: string, bars: number, game: GameConfig): string {
  const needed = game.signal.neededFor[action];
  return `no signal: ${bars} bar(s) here, ${needed ?? '?'} needed for ${action} (plays ${game.signal.noServiceSound})`;
}
