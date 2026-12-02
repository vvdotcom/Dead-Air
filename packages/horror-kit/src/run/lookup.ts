// Small lookups into the data for the current run.
import type { Area, Entity, KitData, ParkingSpot, Rider } from '../data/types.ts';
import type { RunState } from './state.ts';

export function areaById(data: KitData, id: string): Area | undefined {
  return data.area.areas.find((a) => a.id === id);
}

export function callArea(state: RunState, data: KitData): Area | undefined {
  return state.call === null ? undefined : areaById(data, state.call);
}

export function entityById(data: KitData, id: string): Entity | undefined {
  return data.entity.entities.find((e) => e.id === id);
}

export function parkingSpot(state: RunState, data: KitData): ParkingSpot | undefined {
  return callArea(state, data)?.parking?.find((p) => p.id === state.parking);
}

/** Areas with a call that are neither done nor lost, in data order. */
export function openCalls(state: RunState, data: KitData): Area[] {
  return data.area.areas.filter((a) => a.call !== undefined && state.areas[a.id] === 'open');
}

export function areaIndex(data: KitData, id: string): number {
  return data.area.areas.findIndex((a) => a.id === id);
}

/** Tonight's difficulty factor (`game.nightScaling[night]`, 1 when missing): later nights are harder (GDD §3). */
export function nightScale(state: RunState, data: KitData): number {
  return data.game.nightScaling?.[String(state.night)] ?? 1;
}

/** A whole number scaled by tonight's factor, at least 1. */
export function scaled(n: number, scale: number): number {
  return Math.max(1, Math.round(n * scale));
}

/** The riders with you now: tonight's rider and every freed host (`state.recruited`), none who left, in data order. */
export function ridersAlong(state: RunState, data: KitData): Rider[] {
  const along = new Set([state.rider?.id, ...(state.recruited ?? [])].filter((id): id is string => typeof id === 'string'));
  return data.riders.riders.filter((r) => along.has(r.id) && !state.ridersLeft.includes(r.id));
}
