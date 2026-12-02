// House power (spec farmhouse-v2, design 4.1): an area's fuse panel, its breaker and the rooms a switch can light.
// Plain data and pure functions; the rules that change the run are in run/house.ts.
import type { Area, AreaPower } from '../data/types.ts';
import type { LightRampId } from '../render/ramps.ts';
import type { AreaMap } from './area-map.ts';

/** A room's light pool, written in place (the scene keeps one per switchable room and reuses them). */
export interface RoomPool {
  ramp: LightRampId;
  strip: number;
  rect: number[];
}

export interface PowerState {
  /** The blown fuse was replaced with the right one. */
  fuseFixed: boolean;
  /** The main breaker is on (needs the fuse). */
  breakerOn: boolean;
  /** Room ids whose light is on, in the order they were switched on. */
  lit: string[];
}

export function newPowerState(): PowerState {
  return { fuseFixed: false, breakerOn: false, lit: [] };
}

/** The area's power block, or null when the area has no house power. */
export function areaPower(area: Area): AreaPower | null {
  return area.power ?? null;
}

/** The rooms a hotspot can light (`light: <room>`), once each, in interactable order. */
export function switchableRooms(area: Area): string[] {
  const out: string[] = [];
  for (const it of area.interactables ?? []) {
    const room = it['light'];
    if (typeof room === 'string' && !out.includes(room)) out.push(room);
  }
  return out;
}

/**
 * Writes one rect pool per lit room on `screen` into `out` (the room's rect, the power block's ramp and strip) and
 * returns how many it wrote. Grows `out` only when it is too short, so a scene can call it on every change.
 */
export function roomLightPools(map: AreaMap, screen: string, lit: readonly string[], cfg: AreaPower['roomLight'], out: RoomPool[]): number {
  let n = 0;
  for (const id of lit) {
    const room = map.rooms.get(id);
    if (!room || room.screen !== screen) continue;
    let pool = out[n];
    if (!pool) {
      pool = { ramp: cfg.ramp as LightRampId, strip: cfg.strip, rect: [0, 0, 0, 0] };
      out[n] = pool;
    }
    pool.ramp = cfg.ramp as LightRampId;
    pool.strip = cfg.strip;
    pool.rect[0] = room.rect[0];
    pool.rect[1] = room.rect[1];
    pool.rect[2] = room.rect[2];
    pool.rect[3] = room.rect[3];
    n++;
  }
  return n;
}

/** The switch hotspots of a room (`light` naming it). */
export function switchesOf(area: Area, room: string): string[] {
  return (area.interactables ?? []).filter((it) => it['light'] === room).map((it) => it.id);
}
